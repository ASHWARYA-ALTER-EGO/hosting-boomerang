# Boomerang

**Failed events come back. Duplicates don't.**

A webhook delivery system that stores every event, retries failed deliveries
with exponential backoff, and proves whether those retries ever caused the same
payment to be charged twice.

---

## The problem

When an application is down or slow, webhook events such as *"payment
completed"* are lost. Retrying fixes that, but creates a new risk: the same
payment gets processed twice.

The hard case is not a receiver that is down. It is a receiver that **succeeds,
and whose reply is lost**:

1. Boomerang delivers the event. The receiver charges ₹500. HTTP 200.
2. The reply never arrives. Boomerang cannot tell "never received" from
   "received, reply lost" — both look like silence.
3. Boomerang retries. This is correct behaviour; it has no other option.
4. The same event reaches the receiver a second time.

What happens next decides whether the customer is charged ₹500 or ₹1,000 — and
it is decided **by the receiver**, not by Boomerang.

### What Boomerang claims, and what it does not

> Boomerang guarantees **at-least-once delivery**.
> It does **not** claim exactly-once delivery, because that is not achievable
> over a network.

Exactly-once *effects* are achievable, by combining at-least-once delivery with
**receiver-side idempotency**. Boomerang demonstrates that combination and
measures the result.

---

## Proof, not assertion

Press **Run proof** in the UI. It clears the ledger, runs four scenarios
against the real backend, then counts the business effects actually stored in
the database. This is a real run from 16 December 2026:

| Scenario | Receiver idempotent | Expected | Charged | Attempts | Result |
| --- | --- | --- | --- | --- | --- |
| Healthy receiver | ON | ₹500 | ₹500 | 1 | ✓ Pass |
| Receiver rejects (4xx) | ON | ₹0 | ₹0 | 1 | ✓ Pass |
| Reply lost, receiver idempotent | ON | **₹500** | **₹500** | **2** | ✓ Pass |
| Reply lost, receiver NOT idempotent | OFF | **₹1,000** | **₹1,000** | **2** | ✓ Pass |

The last two rows use the same receiver mode and took the same number of
delivery attempts. They differ only in whether the receiver checks the event
id. That difference is ₹500.

Every number is read back from MongoDB after the run. A test asserts the report
matches the stored records, so it cannot drift from what actually happened.

---

## Architecture

```
┌────────────────────────┐
│ Browser                │   REST, polls every 1s
│ React + Vite + Tailwind│ ─────────────────────────┐
└────────────────────────┘                          │
                                                    ▼
┌───────────────────────────────────────────────────────────────┐
│ Node + Express            (one instance)                      │
│                                                               │
│  ┌─────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │ API         │   │ Delivery worker  │   │ Receiver       │  │
│  │ /api/events │   │ claims ONE due   │──▶│ simulator      │  │
│  │ /api/ledger │   │ event under a    │   │ /receiver/*    │  │
│  │ /api/proof  │   │ lease, backs off │   │                │  │
│  └─────────────┘   └──────────────────┘   └────────────────┘  │
│                        real HTTP POST over 127.0.0.1          │
│                                                               │
│         Idempotency is enforced HERE, by the receiver,        │
│         using a unique sparse index on dedupeKey.             │
└───────────────────────────────────────────────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │ MongoDB               │
                  │  events    (unique: eventId)
                  │  attempts  (one row per delivery try)
                  │  effects   (unique sparse: dedupeKey)
                  │  settings  (singleton)
                  └───────────────────────┘
```

The worker calls the receiver over real HTTP, not by a function call, so
timeouts, dropped connections and status codes are genuine.

---

## How the guarantees are implemented

| Guarantee | Mechanism | Test |
| --- | --- | --- |
| One record per event id, under concurrency | Unique index; duplicate-key `11000` treated as "exists" | *keeps one record when 50 identical ingests arrive at once* |
| One business effect per event, when protected | Unique **sparse** index on `dedupeKey`, written by the receiver | *charges once when protection is on, despite two attempts* |
| No two workers deliver the same event | Atomic lease claim; every write filtered on `leaseToken` | *lets only one of two workers claim the same event* |
| A dead worker's events are recovered | Claim query also matches expired leases | *recovers an event whose lease has expired* |
| A stalled worker cannot overwrite a fresh result | Writes filtered on the lease token return `null` | *ignores a result written by a worker that lost its lease* |
| Retries do not synchronise | Exponential backoff with full jitter | four tests in `backoff.test.js` |
| A 4xx is never retried | `decideOutcome` treats 4xx as final | *fails on the first 4xx and never retries or charges* |

Reasoning for each is in [docs/DECISIONS.md](docs/DECISIONS.md).

---

## Tech stack

**Backend** — Node 24 LTS, Express 5, MongoDB with Mongoose 9, Zod 4 for
validation, helmet, cors, express-rate-limit, dotenv.
**Frontend** — React 19, Vite 8, Tailwind 4, Framer Motion.
**Tests** — Jest 30, Supertest and mongodb-memory-server on the server; Node's
built-in test runner on the client.

JavaScript throughout, ES modules throughout.

---

## Running it locally

**Requires** Node 24+ and npm 11+. A local MongoDB is optional — see below.

```bash
git clone https://github.com/pradhanashwarya2122/boomerang.git
cd boomerang
```

**Backend**

```bash
cd server
npm install
cp .env.example .env     # then fill in the values
npm run dev
```

No MongoDB installed? Run a server with a temporary in-memory database:

```bash
npm run dev:memory       # data is discarded when it stops
```

**Frontend**

```bash
cd client
npm install
cp .env.example .env     # set VITE_API_URL
npm run dev              # http://localhost:5173
```

### Environment variables

Server (`server/.env`) — all validated by Zod at startup; the process exits
with a readable message if any are missing or inconsistent:

| Variable | Meaning |
| --- | --- |
| `PORT` | Port to listen on |
| `MONGO_URI` | MongoDB connection string |
| `CLIENT_ORIGIN` | Exact origin allowed by CORS |
| `RECEIVER_SECRET` | Shared secret the worker sends to the receiver |
| `DELIVERY_TIMEOUT_MS` | How long one delivery may take |
| `LEASE_MS` | Lease length. **Must exceed `DELIVERY_TIMEOUT_MS`** |
| `MAX_ATTEMPTS` | Attempts before an event is marked failed |
| `BACKOFF_BASE_MS` / `BACKOFF_MAX_MS` | Backoff window |

Client (`client/.env`): `VITE_API_URL` — read at **build** time, not runtime.

`.env` is git-ignored and no secret is committed.

---

## Commands

| Command | What it does |
| --- | --- |
| `cd server && npm run dev` | API + worker + receiver simulator |
| `cd server && npm run dev:memory` | The same, with a temporary database |
| `cd server && npm test` | 37 tests against a real in-memory MongoDB |
| `cd server && npm run smoke` | Boots the real server and drives it over HTTP |
| `cd server && npm run verify` | The ten scenarios an evaluator is expected to try |
| `cd server && npm run preflight` | Production checks: CORS, headers, restart recovery |
| `cd client && npm run dev` | Vite dev server |
| `cd client && npm test` | 12 tests for the map-building function |
| `cd client && npm run build` | Production build into `dist/` |

---

## The interface

Five sections, in a left rail:

- **Overview** — the claim, the live figures, and the duplicate explainer.
- **Event Explorer** — one event's journey, its attempts, and what it cost.
- **Simulation Lab** — receiver modes, the protection switch, sending and storms.
- **Proof run** — four scenarios executed against the backend, with a report.
- **Settings** — which API the client is talking to, and the current mode.

Routing is by URL hash, hand written rather than taken from a library. It needs
no dependency, and because a hash is never sent to the server, refreshing or
deep linking works on any static host without rewrite rules.

A full walkthrough for an evaluator is in [docs/DEMO.md](docs/DEMO.md).

## Screenshots

Every figure in these images was produced by the running application against a
real MongoDB. Nothing is mocked up or drawn.

**The claim.** A retry costs nothing; a second charge costs a customer. The two
panels differ only in whether the receiver checks the event id.

![Overview](docs/screenshots/01-overview.jpg)

**Four scenarios a reviewer can run from the page itself.** Each states what it
expects before it runs, then clears the ledger, configures the receiver, sends a
real payment and reports what was actually stored.

![Guided demo](docs/screenshots/05-guided-demo.jpg)

**One event's journey.** The reply to the first delivery was lost, so the event
was retried. The map shows the detour, and the attempt history shows attempt 1
failing with no reply and attempt 2 returning HTTP 200. The receiver recognised
the id, so the payment was charged once.

![Event Explorer](docs/screenshots/02-event-explorer.jpg)

**Breaking it on purpose.** Receiver modes, the duplicate-protection switch, and
concurrency storms that fire 50 identical sends or 50 concurrent deliveries.

![Simulation Lab](docs/screenshots/03-simulation-lab.jpg)

**The evidence.** Four scenarios run end to end against the real backend, with
expected and actual money compared per scenario and a downloadable report.

![Proof run](docs/screenshots/04-proof-run.jpg)

**At 390px.** This capture shows the unprotected case: ₹1,500 expected against
₹2,000 charged, and one duplicate, in red.

<img src="docs/screenshots/06-mobile.jpg" alt="Mobile view" width="330" />

## Try it yourself

The scenario worth seeing takes about thirty seconds:

1. Set **Receiver mode** to **Reply Lost** and **Duplicate protection** to **OFF**.
2. Send an event. Watch it deliver, then retry, then deliver again.
3. Read the ledger: **expected ₹500, charged ₹1,000, duplicates 1.**
   The customer has been charged twice.
4. Press **Reset**, turn **Duplicate protection ON**, and send it again.
5. Two delivery attempts again — but **charged ₹500, duplicates 0**.

The retry behaviour did not change. The receiver did.

Other things to try: **Offline** then switch to **Healthy** mid-flight to watch
backoff and recovery; **Rejects** to confirm a 4xx is never retried;
**Storm 50** to fire 50 concurrent identical requests and confirm one charge.

---

## Testing

**39 server tests, 12 client tests, 5/5 smoke checks, 10/10 demo scenarios and
7/7 production preflight checks**, with lint clean on both halves. Full breakdown, including what is *not* covered, in
[docs/TEST_REPORT.md](docs/TEST_REPORT.md).

Server tests run against a real MongoDB via `mongodb-memory-server`, so unique
indexes and duplicate-key errors behave exactly as in production. No database
call is mocked.

---

## Known limitations

Stated plainly, because an unstated limitation is a defect.

- **Single process.** API, worker and receiver simulator share one instance. A
  restart delays delivery; the lease mechanism means nothing is lost or
  delivered twice, but delivery pauses until the process returns.
- **The receiver is a simulator.** It is a real HTTP endpoint with real
  idempotency, but it models a payment service rather than being one.
- **No authentication.** There is no login. The brief excludes it.
- **No load testing.** Concurrency is tested; throughput is not.
- **Polling, not push.** The UI can be up to one second stale, and says so when
  a poll fails.
- **Ordering is not guaranteed.** Events are delivered independently; a retried
  event can arrive after a later one.
- **An offline event gives up after 5 attempts.** That is deliberate, but during
  a demo it means leaving the receiver offline for about half a minute marks the
  event failed. Replay recovers it, keeping the original failures on the record.
- **`VITE_API_URL` is read when the client is built**, not when it is served.
  Changing it on the host after a build has no effect; the site must be rebuilt.
  A build made without it says so on screen rather than quietly calling
  localhost.
- **One-service deployment.** The root `Dockerfile` builds the client and copies
  it into the API image, so a single service serves the UI and the API from one
  origin. That build sets `VITE_SAME_ORIGIN=true`, which is why it needs no
  `VITE_API_URL` and no CORS. Locally there is no `server/public` folder, so the
  server stays API-only. The separate `client/` and `server/` Dockerfiles still
  work for hosting the two apart.

---

## Documentation

- [docs/DECISIONS.md](docs/DECISIONS.md) — every significant decision, the
  alternatives rejected, and the cost of being wrong
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — real output, and coverage gaps
- [docs/DEMO.md](docs/DEMO.md) — a walkthrough an evaluator can follow unaided
- [docs/BUGS.md](docs/BUGS.md) — eight real bugs, including two caused by my own
  tooling, one failing test that was not about the code, and one flaky test
- [docs/CODE0_LOG.md](docs/CODE0_LOG.md) — how AI was used, and where it was wrong
- [design/](design/) — the design system and reference-image prompts

---

Built as a take-home for **Frigga Cloud Labs**.
