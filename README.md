# Boomerang

**Failed events come back. Duplicates don't.**

Boomerang is a webhook relay. You POST an event to your own private endpoint, and it delivers that event to a destination you choose, retrying when the destination fails and refusing to deliver the same event twice to the same place by mistake. Nothing on the page is staged: every packet on the map is a stored event, every attempt is a real HTTP request, and you can point it at your own server.

Built as a 72 hour take-home for Frigga Cloud Labs by [Ashwarya Pradhan](https://github.com/pradhanashwarya2122).

![A packet mid-attempt at a destination that is down, with the real signed attempts in the inspector](docs/screenshots/01-outage-and-inspector.jpg)

## Try it

Open the app. You get a private endpoint straight away, kept in your browser for 24 hours after you last use it. No login.

1. **Send.** Press *Send 1 payment*, *Send 5 at once* or *Send a duplicate*. Or copy the `curl` command under *Send from your own code*.
2. **Break the receiver.** In *Destination*, pick Server down, Network drops, Very slow or Refuses. *Simulate a power cut* switches the receiver off for 10 seconds and back on, so you can watch the recovery. Or choose *My own URL* and paste a public address (three working examples are one click away).
3. **Watch.** Dots travel from your system, through Boomerang, to the destination, and back for a retry when a try fails. Click a dot to see each try in plain words, with the technical details one click further.
4. **Cancel, replay, repeat.** Cancel a payment mid-retry, replay one that gave up, or send a duplicate.

### See the bug this exists to prevent

Pick **Network drops**, untick **Receiver ignores repeats**, and send a payment. The receiver did the work, the reply never arrived, so Boomerang sent it again. The page says "A customer was charged twice" and shows the amounts.

![Reply lost with no id check: charged twice](docs/screenshots/02-double-charge.jpg)

Tick the box again and repeat. Two requests still arrive, but the second is ignored and the receiver acts once.

## How an event moves

```mermaid
sequenceDiagram
    autonumber
    participant S as Your system
    participant B as Boomerang
    participant W as Worker
    participant D as Destination

    S->>B: POST /in/{token}  (Idempotency-Key: order-1)
    B->>B: store once per key (unique index)
    B-->>S: 202 Accepted
    S->>B: same POST again
    B-->>S: 200 duplicate: true (not queued again)

    W->>B: claim the event (atomic lease)
    W->>D: POST with signature and Idempotency-Key
    D--xW: no answer, or 5xx
    W->>W: back off with jitter, wait
    W->>D: attempt 2, same Idempotency-Key
    D-->>W: 200
    W->>B: delivered
```

Retries happen on a network error, a timeout or a 5xx. A 4xx is a final answer and is not retried. After five attempts an event is marked failed and kept, so it can be replayed.

## What it promises, and what it does not

Boomerang gives you **at-least-once delivery**. It does not claim exactly-once, because no system can promise that over a network: if the destination does the work and the reply is lost, the sender cannot tell that from silence and has to try again.

What makes the customer pay once is the destination checking the `Idempotency-Key` on every delivery, and Boomerang sends the same key on every retry so it can. The Proof run shows both outcomes side by side.

## Using your own server

Choose **My own URL** and paste any public `https` address. Each delivery carries:

| Header | Meaning |
| --- | --- |
| `Idempotency-Key` | The event id. Identical on every retry. Act once per value. |
| `X-Boomerang-Signature` | `sha256=` HMAC of `<timestamp>.<body>` using your endpoint's secret |
| `X-Boomerang-Timestamp` | Used in the signature, so old captures can be rejected |
| `X-Boomerang-Attempt` | 1 for the first try, 2 for the first retry, and so on |

Destination checks, because a service that makes outbound requests for strangers is an SSRF risk:

- Private, loopback, link-local, cloud-metadata and other internal addresses are refused, including IPv4 written in hex, decimal or mapped into IPv6.
- The check runs when you save the URL **and again on every connection**, so a name that later points somewhere private is still refused.
- Only http(s), no credentials in the URL, ports 80, 443, 8080 and 8443, no redirects followed, responses read to 500 bytes only.
- The destination is read when each attempt runs, not when the event arrives. Fix a broken URL and the events waiting on it recover.

## Proof run

Six scenarios, each explained in plain words on the page, each on a throwaway endpoint, through the real worker and over real HTTP. The expected numbers are written in the code before the run, and the page counts the requests the receiver actually stored.

![Proof run: expected against measured](docs/screenshots/03-proof.jpg)

The same scenarios run as automated tests, including one that edits an expectation to something wrong and checks the run reports a failure.

## Architecture

```
client/   React 19, Vite, Tailwind 4, Framer Motion      the interface and the live map
server/   Express 5, Mongoose 9, Zod 4                   API, ingest, worker, built-in catcher
          src/services/relay.js     hooks, ingest, cancel, ledger
          src/services/delivery.js  one delivery attempt, lease handling, retry decision
          src/services/netGuard.js  which addresses are public
          src/services/httpPost.js  outbound POST with a guarded DNS lookup
          src/worker/               polls for due events and delivers them
          src/receiver/catcher.js   the built-in destination that can misbehave on purpose
```

- **One unique index does the deduplication.** `{ hookToken, eventId }` is unique, and a duplicate-key error is the signal. There is no read-then-write, so two simultaneous copies cannot both get in.
- **A lease claims each event.** The worker claims with one `findOneAndUpdate`, and result writes are filtered on the lease token, so a slow worker cannot overwrite a newer one. The lease is longer than the delivery timeout.
- **The map is drawn from data.** The page polls once a second. Where a packet sits comes from the event's stored state, and an attempt animates when the stored attempt count goes up. No sockets.

More detail and rejected alternatives: [docs/DECISIONS.md](docs/DECISIONS.md).

## Run it locally

Needs Node 24+.

```bash
cd server
npm install
npm run dev:memory     # API, worker and a temporary in-memory MongoDB

cd client
npm install
npm run dev            # http://localhost:5173
```

With a real MongoDB, copy `server/.env.example` to `server/.env` and run `npm run dev`. Server variables are validated at startup and the process exits with a readable message if one is missing.

| Variable | Meaning |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `CLIENT_ORIGIN` | Origin allowed by CORS |
| `RECEIVER_SECRET` | Secret for the legacy receiver |
| `DELIVERY_TIMEOUT_MS`, `LEASE_MS` | Delivery timeout, and the lease, which must be longer |
| `MAX_ATTEMPTS`, `BACKOFF_BASE_MS`, `BACKOFF_MAX_MS` | Retry behaviour |
| `ALLOW_PRIVATE_DESTINATIONS` | Local development only. The server refuses to start with this on in production. |

`VITE_API_URL` is read when the client is **built**, not when it is served.

**One service.** The root `Dockerfile` builds the client and the server into one image, and Express serves the interface and the API from one origin.

## Tests

```bash
cd server && npm test     # 141 tests, real in-memory MongoDB, nothing mocked at the database
cd client && npm test     # 13 tests for the map's layout and animation logic
```

Includes a mutation check on the address filter: making it allow everything fails 27 of its 50 tests. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Limits

- **One process** runs the API, the worker and the catcher. A restart pauses delivery; leases mean nothing is lost or delivered twice.
- **No accounts.** An endpoint is private because its token is long and random (18 random bytes), and anyone holding the URL can use it. Endpoints and their events are deleted after 24 hours idle, 500 events at most, 30 new endpoints an hour per IP.
- **Ordering is not guaranteed.** A retried event can arrive after a later one.
- **No load testing.** Concurrency is tested; throughput is not.
- **Polling, not push.** The map can be up to a second behind.
- **Cancelling a delivery already in flight** cannot recall that request. The event stops after it, and the inspector says so.
- **Some older demo code is still in `server/`** (the original single-receiver simulator and its routes). The relay does not use it. It still has its own tests and has not been removed yet.

## AI and Code0

Boomerang was built with an AI coding agent working inside the Code0 extension in VS Code. The honest record of how, including the mistakes it made and what was caught, is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md). Reflections in that file are written by me.

Three to five tasks to run in Code0 against this repository, with what to check each result against, are in [docs/CODE0_TASKS.md](docs/CODE0_TASKS.md).

## Documentation

- [docs/DECISIONS.md](docs/DECISIONS.md): decisions and what was rejected
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md): test output and gaps
- [docs/BUGS.md](docs/BUGS.md): real bugs found while building, and what each taught
- [docs/DEMO.md](docs/DEMO.md): a walkthrough
- [docs/CODE0_LOG.md](docs/CODE0_LOG.md): how AI was used
