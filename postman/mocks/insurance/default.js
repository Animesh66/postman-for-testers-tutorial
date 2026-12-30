// The insurance API is not ready yet. This mock plays its part.
const http = require("http");
const PORT = process.env.PORT || 4500;

const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  // @endpoint GET /insurance
  if (req.method === "GET" && url.pathname === "/insurance") {
    const value = Number(url.searchParams.get("value"));

    if (!(value > 0)) return send(res, 400, { error: { code: "VALIDATION", message: "value must be more than 0" } });
    if (value === 503) return send(res, 503, { error: { code: "DOWN", message: "Insurance is taking a break" } });
    if (value === 504) await new Promise((done) => setTimeout(done, 5000)); // the slow day: a correct answer, but late
    if (value > 5000) return send(res, 422, { error: { code: "TOO_VALUABLE", message: "We insure up to 5000 dollars" } });

    return send(res, 200, { value, fee: Math.max(2, Math.round(value * 0.02 * 100) / 100), currency: "AUD" });
  }

  send(res, 404, { error: { code: "NO_ROUTE", message: "This mock knows only GET /insurance" } });
});

server.listen(PORT, () => console.log(`The insurance mock is running on port ${PORT}`));
