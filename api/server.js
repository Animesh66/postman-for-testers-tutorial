// Paper Plane Parcels: a small practice API for the Postman for Testers course.
// It needs only Node.js. All data is kept in memory: restart it, or call POST /reset, to start fresh.
//   npm start            the correct API
//   npm run start:bugs   the same API with hidden bugs (lectures 8 and 20)
const http = require('http');
const crypto = require('crypto');

const BUGS = process.argv.includes('--bugs');
const PORT = Number(process.env.PORT) || 4000;
const TOKEN_MINUTES = Number(process.env.TOKEN_MINUTES) || 30;
const API_KEY = 'partner-key-123';
const MAX_KG = 20;

const USERS = [
  { id: 'u1', email: 'maya@example.com', password: 'Parcel#1', name: 'Maya', role: 'customer' },
  { id: 'u2', email: 'tom@example.com', password: 'Parcel#2', name: 'Tom', role: 'customer' },
  { id: 'u3', email: 'courier@example.com', password: 'Courier#1', name: 'Nora', role: 'courier' },
];
const ZONES = { Melbourne: 1, Geelong: 1, Sydney: 2, Brisbane: 2, Perth: 3, Darwin: 3 };
const NEXT = { created: ['collected', 'cancelled'], collected: ['in_transit'], in_transit: ['delivered'], delivered: [], cancelled: [] };

let parcels, tokens, labels, hits, nextId;

function reset() {
  parcels = new Map(); tokens = new Map(); labels = new Map(); hits = []; nextId = 1001;
  const seed = [
    ['u1', 'Sydney', 2.5, 'standard', 'delivered', 'Liam Chen'],
    ['u1', 'Perth', 12, 'express', 'in_transit', 'Ava Rossi'],
    ['u1', 'Geelong', 0.4, 'standard', 'created', 'Noah Singh'],
    ['u2', 'Brisbane', 7, 'standard', 'collected', 'Zoe Martin'],
    ['u2', 'Darwin', 19, 'express', 'created', 'Ivan Petrov'],
    ['u1', 'Sydney', 5, 'express', 'created', 'Emma Khan'],
    ['u1', 'Brisbane', 1, 'standard', 'collected', 'Lucas Brown'],
  ];
  for (const [owner, city, weightKg, service, status, name] of seed) {
    const p = addParcel(owner, { recipient: { name, city, email: `${name.split(' ')[0].toLowerCase()}@example.com` }, weightKg, service });
    const path = { created: [], collected: ['collected'], in_transit: ['collected', 'in_transit'], delivered: ['collected', 'in_transit', 'delivered'] }[status];
    for (const s of path) { p.status = s; p.events.push({ status: s, at: p.createdAt }); }
  }
}

function price(city, weightKg, service) {
  const zone = ZONES[city];
  let total = 6 + zone * 2 + weightKg * 1.5;
  // Express costs 50 percent more, in every zone.
  if (service === 'express' && !(BUGS && zone === 3)) total *= 1.5;
  return Math.round(total * 100) / 100;
}

function addParcel(ownerId, body) {
  const id = nextId++;
  const p = {
    id, trackingNumber: `PP${id}AU`, ownerId, status: 'created',
    recipient: body.recipient, weightKg: body.weightKg, service: body.service || 'standard',
    price: price(body.recipient.city, body.weightKg, body.service || 'standard'), currency: 'AUD',
    createdAt: new Date().toISOString(), events: [],
  };
  p.events.push({ status: 'created', at: p.createdAt });
  parcels.set(id, p);
  return p;
}

class ApiError extends Error {
  constructor(status, code, message, details) { super(message); Object.assign(this, { status, code, details }); }
}

function checkParcel(b, partial = false) {
  const details = [];
  const bad = (field, message) => details.push({ field, message });
  if (typeof b !== 'object' || b === null || Array.isArray(b)) throw new ApiError(400, 'VALIDATION', 'The body must be a JSON object');
  if (!partial || b.recipient !== undefined) {
    const r = b.recipient || {};
    if (typeof r.name !== 'string' || !r.name.trim()) bad('recipient.name', 'is required');
    if (!ZONES[r.city]) bad('recipient.city', `must be one of ${Object.keys(ZONES).join(', ')}`);
    if (typeof r.email !== 'string' || !/^\S+@\S+\.\S+$/.test(r.email)) bad('recipient.email', 'must be an email address');
  }
  if (!partial || b.weightKg !== undefined) {
    const w = b.weightKg;
    if (typeof w !== 'number') bad('weightKg', 'must be a number');
    else if (w <= 0 || w > MAX_KG || (BUGS && w === MAX_KG)) bad('weightKg', `must be more than 0 and at most ${MAX_KG}`);
  }
  if (b.service !== undefined && !['standard', 'express'].includes(b.service)) bad('service', 'must be standard or express');
  if (details.length) throw new ApiError(400, 'VALIDATION', 'The parcel is not valid', details);
}

function login(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const t = m && tokens.get(m[1]);
  if (!t) throw new ApiError(401, 'UNAUTHORIZED', 'Send a valid bearer token');
  if (t.expires < Date.now()) throw new ApiError(401, 'TOKEN_EXPIRED', 'The token has expired, please log in again');
  return t.user;
}

function find(id, user) {
  const p = parcels.get(Number(id));
  if (!p) throw new ApiError(404, 'NOT_FOUND', `There is no parcel ${id}`);
  if (user && user.role !== 'courier' && p.ownerId !== user.id && !BUGS) throw new ApiError(403, 'FORBIDDEN', 'This parcel belongs to another customer');
  return p;
}

const view = ({ ownerId, events, ...p }) => p;
const json = (req) => {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the body as application/json');
  try { return JSON.parse(req.raw.toString('utf8')); } catch { throw new ApiError(400, 'BAD_JSON', 'The body is not valid JSON'); }
};

const routes = [
  ['GET', '/health', () => [200, { status: 'ok', service: 'paper-plane-parcels' }]],

  ['POST', '/reset', () => { reset(); return [204]; }],

  ['GET', '/quotes', (req, _, q) => {
    const city = q.get('city'), weightKg = Number(q.get('weightKg')), service = q.get('service') || 'standard';
    const details = [];
    if (!ZONES[city]) details.push({ field: 'city', message: `must be one of ${Object.keys(ZONES).join(', ')}` });
    if (!q.get('weightKg') || !(weightKg > 0 && weightKg <= MAX_KG)) details.push({ field: 'weightKg', message: `must be more than 0 and at most ${MAX_KG}` });
    if (!['standard', 'express'].includes(service)) details.push({ field: 'service', message: 'must be standard or express' });
    if (details.length) throw new ApiError(400, 'VALIDATION', 'The quote request is not valid', details);
    return [200, { city, zone: ZONES[city], weightKg, service, price: price(city, weightKg, service), currency: 'AUD' }];
  }],

  ['POST', '/auth/login', (req) => {
    const b = json(req);
    const user = USERS.find((u) => u.email === b.email && u.password === b.password);
    if (!user) throw new ApiError(401, 'BAD_CREDENTIALS', 'The email or the password is wrong');
    const token = crypto.randomBytes(24).toString('hex');
    tokens.set(token, { user, expires: Date.now() + TOKEN_MINUTES * 60000 });
    return [200, { token, tokenType: 'Bearer', expiresIn: TOKEN_MINUTES * 60, user: { id: user.id, name: user.name, role: user.role } }];
  }],

  ['GET', '/parcels', (req, _, q) => {
    const user = login(req);
    const page = Number(q.get('page') || 1), limit = Number(q.get('limit') || 10), status = q.get('status');
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) throw new ApiError(400, 'VALIDATION', 'page must be 1 or more, and limit must be from 1 to 50');
    if (status && !NEXT[status]) throw new ApiError(400, 'VALIDATION', `status must be one of ${Object.keys(NEXT).join(', ')}`);
    let list = [...parcels.values()].filter((p) => user.role === 'courier' || p.ownerId === user.id);
    if (status) list = list.filter((p) => p.status === status);
    let start = (page - 1) * limit;
    if (BUGS && page > 1) start -= 1;
    return [200, { items: list.slice(start, start + limit).map(view), page, limit, total: list.length }];
  }],

  ['POST', '/parcels', (req) => {
    const user = login(req);
    const b = json(req);
    if (BUGS && b && b.recipient === undefined) throw new Error('Cannot read properties of undefined (reading name)');
    checkParcel(b);
    const p = addParcel(user.id, b);
    return [201, view(p), { Location: `/parcels/${p.id}` }];
  }],

  ['GET', '/parcels/:id', (req, [id]) => [200, view(find(id, login(req)))]],

  ['PATCH', '/parcels/:id', (req, [id]) => {
    const p = find(id, login(req));
    const b = json(req);
    checkParcel(b, true);
    if (p.status !== 'created' && !(BUGS && p.status === 'delivered')) throw new ApiError(409, 'TOO_LATE', `A parcel with the status ${p.status} can't be changed`);
    if (b.recipient) p.recipient = b.recipient;
    if (b.weightKg !== undefined) p.weightKg = b.weightKg;
    if (b.service) p.service = b.service;
    p.price = price(p.recipient.city, p.weightKg, p.service);
    return [200, view(p)];
  }],

  ['DELETE', '/parcels/:id', (req, [id]) => {
    const p = find(id, login(req));
    if (p.status !== 'created') throw new ApiError(409, 'TOO_LATE', `A parcel with the status ${p.status} can't be deleted`);
    parcels.delete(p.id);
    return [204];
  }],

  ['GET', '/parcels/:id/events', (req, [id]) => { const p = find(id, login(req)); return [200, { parcelId: p.id, events: p.events }]; }],

  ['POST', '/parcels/:id/events', (req, [id]) => {
    const user = login(req);
    if (user.role !== 'courier') throw new ApiError(403, 'FORBIDDEN', 'Only a courier can move a parcel');
    const p = find(id, user);
    const { status } = json(req);
    if (!NEXT[p.status].includes(status)) throw new ApiError(409, 'WRONG_STEP', `A parcel can't go from ${p.status} to ${status}`);
    p.status = status;
    const event = { status, at: new Date().toISOString() };
    p.events.push(event);
    return [201, event];
  }],

  // The proof of delivery: a photo sent as form-data, in the field "photo".
  ['POST', '/parcels/:id/proof', (req, [id]) => {
    const user = login(req);
    if (user.role !== 'courier') throw new ApiError(403, 'FORBIDDEN', 'Only a courier can upload a proof');
    const p = find(id, user);
    const type = req.headers['content-type'] || '';
    if (!type.startsWith('multipart/form-data')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the photo as form-data');
    const m = /name="photo"; filename="([^"]+)"[^\r]*\r\n(?:[^\r]+\r\n)*?\r\n/i.exec(req.raw.toString('latin1'));
    if (!m) throw new ApiError(400, 'VALIDATION', 'The field photo is missing');
    if (!/\.(png|jpe?g)$/i.test(m[1])) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'The photo must be a PNG or JPG file');
    return [201, { parcelId: p.id, fileName: m[1] }];
  }],

  // A label takes about two seconds: 202 first, then ask again until it is ready.
  ['POST', '/parcels/:id/label', (req, [id]) => {
    const p = find(id, login(req));
    const labelId = `L${labels.size + 1}`;
    labels.set(labelId, { labelId, parcelId: p.id, readyAt: Date.now() + 2000 });
    return [202, { labelId, status: 'printing' }, { Location: `/labels/${labelId}` }];
  }],
  ['GET', '/labels/:id', (req, [id]) => {
    login(req);
    const l = labels.get(id);
    if (!l) throw new ApiError(404, 'NOT_FOUND', `There is no label ${id}`);
    const ready = Date.now() >= l.readyAt;
    return [200, { labelId: id, parcelId: l.parcelId, status: ready ? 'ready' : 'printing', ...(ready && { url: `/files/${id}.pdf` }) }];
  }],

  // For partner companies: an API key, and at most 5 calls in 10 seconds.
  ['GET', '/track/:number', (req, [number]) => {
    if (req.headers['x-api-key'] !== API_KEY) throw new ApiError(401, 'BAD_API_KEY', 'Send your key in the header X-API-Key');
    const now = Date.now();
    hits = hits.filter((t) => now - t < 10000);
    if (hits.length >= 5) {
      const e = new ApiError(429, 'TOO_MANY_REQUESTS', 'At most 5 calls in 10 seconds');
      e.headers = { 'Retry-After': String(Math.ceil((10000 - (now - hits[0])) / 1000)) };
      throw e;
    }
    hits.push(now);
    const p = [...parcels.values()].find((x) => x.trackingNumber === number);
    if (!p) throw new ApiError(404, 'NOT_FOUND', `There is no parcel ${number}`);
    return [200, { trackingNumber: number, status: p.status, city: p.recipient.city, lastUpdate: p.events.at(-1).at, ...(BUGS && { recipientEmail: p.recipient.email }) }];
  }],
].map(([method, path, run]) => ({ method, run, re: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`) }));

http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    req.raw = Buffer.concat(chunks);
    const started = Date.now();
    const url = new URL(req.url, 'http://localhost');
    let status, body, headers;
    try {
      const matches = routes.filter((r) => r.re.test(url.pathname));
      if (!matches.length) throw new ApiError(404, 'NO_ROUTE', `There is no ${url.pathname}`);
      const route = matches.find((r) => r.method === req.method);
      if (!route) { const e = new ApiError(405, 'METHOD_NOT_ALLOWED', `${req.method} is not allowed here`); e.headers = { Allow: matches.map((r) => r.method).join(', ') }; throw e; }
      [status, body, headers] = route.run(req, route.re.exec(url.pathname).slice(1), url.searchParams);
    } catch (e) {
      status = e.status || 500; headers = e.headers;
      body = { error: { code: e.code || 'INTERNAL', message: e.status ? e.message : 'Something went wrong', ...(e.details && { details: e.details }) } };
    }
    res.writeHead(status, { ...(body && { 'Content-Type': 'application/json; charset=utf-8' }), ...headers });
    res.end(body && JSON.stringify(body));
    console.log(`${req.method} ${req.url} -> ${status} (${Date.now() - started} ms)`);
  });
}).listen(PORT, () => { reset(); console.log(`Paper Plane Parcels is running on http://localhost:${PORT}${BUGS ? '  (with hidden bugs)' : ''}`); });
