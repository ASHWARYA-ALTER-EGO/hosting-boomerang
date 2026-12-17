# Boomerang

**Failed events come back. Duplicates don't.**

**Live app: https://hosting-boomerang-production.up.railway.app** (no login, open to anyone)

Boomerang is a webhook relay. You POST an event to your own private endpoint and Boomerang delivers it to a destination you choose. If the destination is down, slow or loses the reply, Boomerang keeps the event and tries again. It tags every try with the same event ID, so a receiver that checks the ID can tell a retry from a new payment.

Built for Frigga Cloud Labs by [Ashwarya Pradhan](https://github.com/pradhanashwarya2122).

![The landing page: a letter leaves the shop, is refused at the server, and comes back](docs/screenshots/00-landing.jpg)

## The problem

When a shop takes a payment it tells your server by sending it a webhook, which is an HTTP request. Networks are unreliable, so two things go wrong all the time:

- **Your server is down or slow** when the request arrives. Without a retry, the order is lost.
- **Your server does the work but the reply is lost.** The sender cannot know, so it sends the event again, and the customer is charged twice.

Boomerang covers both. It stores every event before answering, retries failures with a growing delay, and sends the same event ID on every try.

It does not promise exactly-once delivery, and no system can. It promises at-least-once delivery, and it makes the second half possible: your receiver checks the ID and acts once. [docs/DECISIONS.md](docs/DECISIONS.md) explains why.

## Features

- **Private endpoints.** Every visitor gets their own endpoint, with no signup. It is deleted after 24 hours of inactivity.
- **Safe ingest.** `POST /in/:token` returns `202` for a new event and `200` for a repeat. A repeat is never queued twice, even when two copies arrive at the same instant.
- **Retries.** Exponential backoff with random jitter, up to 5 tries. Network errors, timeouts and 5xx answers are retried. A 4xx answer is final.
- **Signed deliveries.** Each request carries an HMAC-SHA256 signature the receiver can verify.
- **Cancel and replay.** Stop an event mid-retry, or bring a failed one back with a fresh allowance of retries.
- **Your own destination.** Deliver to any public URL. Private and internal addresses are refused.
- **A built-in test receiver** you can break on purpose: server down, network drops, very slow, refuses everything, with or without an ID check.
- **A live map** where each dot is a stored event, plus a delivery log, per-try details and a receiver record.
- **A proof run** that runs six scenarios against the real engine and counts what the receiver stored.

## User workflows

**1. Watch a failure and the recovery.** Open the Relay page, pick *Server down*, press *Send 5 at once*. Five events wait below Boomerang for their retry. Switch the receiver to *Working* and they fly through to *delivered*.

![Five payments waiting to retry while the receiver is down](docs/screenshots/01-relay-outage.jpg)

**2. See the double charge, then prevent it.** Pick *Network drops*, untick *Receiver ignores repeats*, send a payment. The receiver did the work, the reply was lost, Boomerang retried, and the page says a customer was charged twice. Tick the box and repeat: the second request is ignored.

![Reply lost with no ID check: charged twice](docs/screenshots/02-double-charge.jpg)

**3. Use it with your own server.** Choose *My own URL*, save your address and press *Send a test event to my server*. You see your server's real status code and reply. From your own code, copy the `curl` command and POST to your endpoint.

**4. Check it for yourself.** The Proof page runs six scenarios and shows what the receiver recorded for each, next to what was expected.

![The proof run: six of six](docs/screenshots/03-proof.jpg)

## Technologies (MERN)

| Layer | What is used | Where |
| --- | --- | --- |
| **M**ongoDB | MongoDB with Mongoose 9. Unique and sparse indexes do the deduplication. | `server/src/models` |
| **E**xpress | Express 5, with helmet, cors and express-rate-limit. | `server/src/app.js`, `server/src/routes` |
| **R**eact | React 19, Vite, Tailwind CSS 4, Framer Motion for the map. | `client/src` |
| **N**ode | Node 24. One process runs the API and the delivery worker. | `server/src/index.js` |
| Validation | Zod for request bodies, queries and environment variables. | `server/src/middleware/validate.js`, `server/src/config/env.js` |
| Testing | Jest, Supertest and mongodb-memory-server on the server. `node --test` on the client. | `server/tests`, `client/tests` |

JavaScript only. No WebSockets (the client polls once a second), no login and no third-party AI service.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>polls once a second]
  end
  subgraph Server[Node process]
    API[Express routes<br/>validate, rate limit]
    SVC[Services<br/>relay, delivery, proof]
    WRK[Worker<br/>claims due events]
    CAT[Built-in catcher<br/>/catch/:token]
  end
  DB[(MongoDB<br/>hooks, events,<br/>attempts, hits)]
  EXT[Your server]

  UI -->|/api/hooks, /api/proof| API
  Sender[Any sender] -->|POST /in/:token| API
  API --> SVC --> DB
  WRK --> DB
  WRK -->|signed POST| CAT
  WRK -->|signed POST| EXT
  CAT --> DB
```

One delivery, including a lost reply:

```mermaid
sequenceDiagram
  participant S as Sender
  participant B as Boomerang
  participant D as Destination
  S->>B: POST /in/:token (Idempotency-Key: order-1)
  B->>B: store once (unique on token + event id)
  B-->>S: 202 Accepted
  B->>D: try 1 (signed, same event id)
  D--xB: reply lost (timeout)
  B->>B: record the attempt, wait with backoff
  B->>D: try 2 (same event id)
  D-->>B: 200 (already handled, ignored the repeat)
  B->>B: mark delivered
```

### Project structure

```
server/
  src/
    app.js               builds the Express app (no listening, so tests can use it)
    index.js             starts the database, the API and the worker
    config/              environment validation, relay limits
    middleware/          Zod validation, rate limits, one error shape
    models/              Hook, Event, Attempt, Hit
    routes/              hooks (endpoints and events), proof
    services/            relay (endpoints, ingest, cancel), delivery, backoff,
                         httpPost, netGuard (SSRF defence), proof
    receiver/catcher.js  the built-in destination you can break
    worker/              polls for due events and delivers them
  tests/                 Jest and Supertest against a real in-memory MongoDB
client/
  src/
    pages/               How it works, Relay, Proof, About
    components/          top nav, hero animation, story, relay/ (map, panels)
    hooks/               polling, the endpoint, flight detection, routing
    map/                 pure layout and animation logic, with tests
    api/                 one small file per API area
docs/                    decisions, bugs, test report, demo guide, AI notes
```

### API

| Method and path | Purpose |
| --- | --- |
| `POST /api/hooks` | Create a private endpoint |
| `GET /api/hooks/:token` | Read it |
| `PATCH /api/hooks/:token` | Change the destination or the test receiver's behaviour |
| `POST /in/:token` | Send an event (`202` new, `200` repeat) |
| `GET /api/hooks/:token/events` | List events with how the latest try ended |
| `GET /api/hooks/:token/events/:eventId` | One event with every attempt |
| `POST /api/hooks/:token/events/:eventId/cancel` | Cancel |
| `POST /api/hooks/:token/events/:eventId/replay` | Replay |
| `GET /api/hooks/:token/hits`, `/ledger` | What the test receiver recorded |
| `POST /api/hooks/:token/reset` | Clear this endpoint |
| `GET /api/proof`, `POST /api/proof/:id` | List and run the proof scenarios |
| `GET /health` | Health and database state |

### Validation and error handling

- Every route validates its input with a Zod schema in one middleware (`validate.js`). A bad request gets `400 VALIDATION_FAILED` with the list of problems and the field each one is about.
- Every error leaves the API in the same shape: `{ "error": { "code", "message", "details" } }`. Malformed JSON, an oversized body (over 32 KB), an unknown route, an unknown token and a refused destination each have their own code.
- Environment variables are validated at startup. The server exits with a readable message when one is missing, and refuses a lease shorter than the delivery timeout.
- Destination URLs are checked when saved and again on every connection, with no redirects followed and the response size capped. See `netGuard.js`.
- Rate limits: endpoint creation, writes and the proof run each have a limit. Each endpoint holds at most 500 events.
- The client shows an error banner when the API cannot be reached, and each action reports its own failure next to the button.

## Run it locally

You need Node 24 or newer. MongoDB is optional: the first option below starts a temporary one for you.

**Quickest (no MongoDB install).**

```bash
cd server
npm install
npm run dev:memory        # API, worker and a temporary MongoDB on port 4555

cd ../client
npm install
npm run dev               # http://localhost:5173, forwards API calls to port 4555
```

**With your own MongoDB.**

```bash
cd server
cp .env.example .env      # set MONGO_URI
npm install
npm run dev               # http://localhost:4000

cd ../client
npm install
API_PROXY=http://127.0.0.1:4000 npm run dev
```

| Server variable | Meaning |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `CLIENT_ORIGIN` | Origin allowed by CORS |
| `DELIVERY_TIMEOUT_MS`, `LEASE_MS` | Delivery timeout, and the lease, which must be longer |
| `MAX_ATTEMPTS`, `BACKOFF_BASE_MS`, `BACKOFF_FACTOR`, `BACKOFF_MAX_MS` | Retry behaviour |
| `ALLOW_PRIVATE_DESTINATIONS` | Local development only. The server will not start with this on in production. |

In development the client calls its own address and Vite forwards `/api`, `/in`, `/catch` and `/health` to the server, so no client settings are needed. Set `API_PROXY` if the server is not on port 4555.

### Tests

```bash
cd server && npm test      # 119 tests, real in-memory MongoDB, nothing mocked at the database
cd client && npm test      # 17 tests for the map layout and the live status line
cd server && npm run lint
cd client && npm run lint
```

[docs/TEST_REPORT.md](docs/TEST_REPORT.md) has the output, the checks that can fail on purpose, and what is not covered.

## Deployment

It is deployed on Railway as a single service, so everyone can use it at https://hosting-boomerang-production.up.railway.app. The root `Dockerfile` builds the client, copies it next to the API, and Express serves both from one origin. MongoDB is hosted separately and reached through `MONGO_URI`. `/health` is the health check.

## Reading the code

If you want to check how it works, read in this order and run the tests as you go:

1. `server/src/services/relay.js`: creating endpoints and the ingest path. The duplicate check is a unique index on `{ hookToken, eventId }`, and a duplicate-key error means "already stored".
2. `server/src/services/delivery.js`: one delivery. `claimDueEvent` takes a lease atomically. `decideOutcome` is a small pure function that says delivered, retrying or failed.
3. `server/src/services/backoff.js`: the retry delay, also pure.
4. `server/src/services/netGuard.js`: which addresses count as public.
5. `client/src/map/relayLayout.js`: where each dot sits, derived from stored data.

To see a test earn its place, break the code on purpose. Make `isPublicAddress` always return `true` and the address tests fail. Remove the unique index and the parallel-ingest test fails.

## AI-assisted development

I built this with AI tools, Claude Code and the Code0 extension, and treated what they wrote as a draft I had to understand and check. The record of what worked, what went wrong and what the tests caught is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md). The real bugs found along the way are in [docs/BUGS.md](docs/BUGS.md).

### Code0 tasks

Five tasks to run in Code0 against this repository. Each has a prompt and something to check the answer against, in [docs/CODE0_TASKS.md](docs/CODE0_TASKS.md).

| Task | What I ask Code0 | What I check |
| --- | --- | --- |
| 1. Explain the retry decision | How a failed attempt is retried | Does it say 4xx is not retried, and that network errors, timeouts and 5xx are? |
| 2. Find a gap in the tests | Behaviours in `relay.js` the tests don't cover | Which gap it names, and whether my new test for it passes |
| 3. Review the SSRF defence | Ways to reach a private address | Which findings are real and which I reject |
| 4. Add a stats route | `GET /api/hooks/:token/stats` | Do the tests pass, does `curl` work, what did I change in the diff |
| 5. Simplify `relayLayout.js` | A simpler version of the file | Do the 17 client tests still pass |

So far I have used Code0 to guide the Railway deploy and to fix the duplicate-entries bug. I have not run these five tasks yet, so their results in `docs/CODE0_TASKS.md` say so. Each one is filled in only after I run it.

### What I did myself

- Worked on simplifying the architecture, so the project is one Node process and one deployed service rather than several pieces.
- Deployed it on Railway with Code0's guidance, and worked out which dependencies and settings Railway needed and installed them through it.
- Fixed a bug where the app accepted duplicate entries, with help from Code0.

## More documentation

- [docs/DECISIONS.md](docs/DECISIONS.md): design decisions and what was rejected
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md): test output and gaps
- [docs/BUGS.md](docs/BUGS.md): real bugs found while building
- [docs/DEMO.md](docs/DEMO.md): a walkthrough for an evaluator
- [docs/CODE0_LOG.md](docs/CODE0_LOG.md) and [docs/CODE0_TASKS.md](docs/CODE0_TASKS.md): AI usage

## Limits

- At-least-once, not exactly-once. Stopping a repeat is the receiver's job.
- One server process runs the API and the worker. Leases make it safe to run more than one worker, but only one has been run.
- The client polls once a second instead of using a socket, which is slightly less instant and much simpler.
- Endpoints are anonymous and expire after 24 hours. There are no accounts.
