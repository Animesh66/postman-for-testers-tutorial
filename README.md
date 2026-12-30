# Postman for Testers: Paper Plane Parcels

The practice API and the Postman collections of the YouTube course **Postman for Testers** by [Learn with Animesh](https://www.youtube.com/@learn_with_animesh). Every lecture has its own branch, with the files as they are at the end of the video.

## Start the API

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```bash
npm start              # the API, on http://localhost:4000
npm run start:bugs     # the same API with hidden bugs
```

Is port 4000 taken? Use another one, and change the address in Postman too:

```bash
PORT=4001 npm start                  # macOS and Linux
$env:PORT=4001; npm start            # Windows PowerShell
```

All data is kept in memory. Restart the API, or send `POST /reset`, to start fresh.

| User | Email | Password |
| --- | --- | --- |
| Customer Maya | maya@example.com | Parcel#1 |
| Customer Tom | tom@example.com | Parcel#2 |
| Courier Nora | courier@example.com | Courier#1 |

These users exist only in this practice API. The partner API key is `partner-key-123`.

## Use the collections

In Postman, click **Import** and choose the files in the folder `postman`. Then choose the environment **Local**.

Or run them in the terminal:

```bash
npx newman@6 run postman/paper-plane-parcels.postman_collection.json -e postman/local.postman_environment.json --working-dir .
```

## Branches

| Lecture | Branch |
| --- | --- |
| 1 | `lecture-01-follow-one-parcel` |
| 2 | `lecture-02-first-request` |
| 3 | `lecture-03-methods-and-status-codes` |
| 4 | `lecture-04-anatomy-of-a-request` |
| 5 | `lecture-05-variables` |
| 6 | `lecture-06-first-tests` |
| 7 | `lecture-07-json-recipes` |
| 8 | `lecture-08-bug-hunt` |
| 9 | `lecture-09-access-control` |
| 10 | `lecture-10-chain-requests` |
| 11 | `lecture-11-exploratory-testing` |
| 12 | `lecture-12-case-12` |
| 13 | `lecture-13-data-driven` |
| 14 | `lecture-14-performance` |
| 15 | `lecture-15-uploads-labels-limits` |
| 16 | `lecture-16-mock-server` |
| 17 | `lecture-17-openapi-contract` |
| 18 | `lecture-18-newman-and-postman-cli` |
| 19 | `lecture-19-review-ai-tests` |
| 20 | `lecture-20-release-day` |
