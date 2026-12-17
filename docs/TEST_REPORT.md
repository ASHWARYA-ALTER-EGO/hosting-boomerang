# Test report

Every figure below was produced by running the command shown, on
**16 December 2026**, Node v24.11.0, npm 11.6.1, Windows 11.

Nothing here is estimated. If a command is not listed, it was not run.

---

## Summary

| Suite | Command | Result |
| --- | --- | --- |
| Server unit + integration | `cd server && npm test` | **45 passed, 7 suites** |
| Client unit | `cd client && npm test` | **12 passed** |
| End-to-end smoke | `cd server && npm run smoke` | **5/5 checks passed** |
| Server lint | `cd server && npx eslint src tests` | clean, exit 0 |
| Client lint | `cd client && npx oxlint src` | clean, 0 warnings |
| Production build | `cd client && npm run build` | built, 404 kB (131 kB gzip) |
| Ten demo scenarios | `cd server && npm run verify` | **10/10 verified**, three runs in a row |
| Production preflight | `cd server && npm run preflight` | **7/7 checks passed** |

---

## Server suite, 45 tests

```
Test Suites: 7 passed, 7 total
Tests:       45 passed, 45 total
Snapshots:   0 total
Time:        28.864 s
```

Tests run with `--runInBand` against `mongodb-memory-server`, so each suite
gets a real MongoDB with real indexes. No database call is mocked.

### `backoff.test.js`: the retry delay is a pure function

Randomness is injected as an argument, so jitter is tested instead of hoped for.

- doubles each attempt when jitter is at its maximum
- halves the delay when jitter is at its minimum
- never exceeds the cap, however many attempts have passed
- always lands between half the cap and the cap once saturated

### `ingest.test.js`: storing an event exactly once

- stores a new event and answers 201
- answers 200 and keeps one record when the same eventId is sent twice
- **keeps one record when 50 identical ingests arrive at once**
- rejects a negative amount with a 400 and saves nothing
- rejects a missing field with a 400
- rejects an unknown event type
- lists events and filters by status
- returns 404 for an unknown event

The concurrent test is the one that matters: it fires 50 simultaneous ingests
of the same id and asserts one stored record. A read-then-write check passes
the single-request test and fails this one.

### `delivery.test.js`: retrying without charging twice

- delivers on 2xx, fails on 4xx, retries on 5xx until the cap
- delivers in one attempt and charges once
- retries while offline, then delivers once healthy
- fails on the first 4xx and never retries or charges
- records a timeout and retries
- **charges once when protection is on, despite two attempts**
- **charges twice when protection is off**
- lets only one of two workers claim the same event
- recovers an event whose lease has expired
- ignores a result written by a worker that lost its lease
- rejects a call without the shared secret

The two bolded tests are the product's whole claim, asserted in code.
The three lease tests cover what happens when a worker dies mid-delivery or
two workers race for the same event.

### `delivery.test.js`: replay

- **keeps the attempt count and the attempt rows in agreement**
- gives a replayed event a fresh allowance of retries

Both were written after replay was found to reset `attemptCount` to zero while
the attempt rows stayed, so an event reported fewer attempts than it had
records for, and two different attempts shared a number. Recorded as bug 7 in
[BUGS.md](BUGS.md).

### `ledger.test.js`: counting business effects

- reports in sync when each event produced one effect
- counts a second effect for one event as a duplicate
- never adds different types into one total
- makes one payment from 50 concurrent receiver calls with protection on
- makes 50 payments from 50 concurrent receiver calls with protection off
- stores one event from 50 concurrent ingests
- clears data and restores healthy with protection on

### `proofRun.test.js`: the report cannot lie

- reports one charge when the reply is lost and the receiver is idempotent
- reports two charges when the receiver is not idempotent
- never charges for a 4xx rejection
- restores the settings it found when it started
- **counts effects from stored records, not from the code path**

The last test re-reads every event and effect from the database after a proof
run and asserts the report's numbers equal the stored ones:

```js
expect(result.actualEffects).toBe(stored);
expect(result.status).toBe(event.status);
```

A report that computed its figures from which branch ran would pass the other
four tests and fail this one.

### `health.test.js`

- returns ok with a db state
- returns a 404 in the standard error shape

---

### `static.test.js`: one service serves the UI and the API

- serves index.html at / and refuses to cache it
- falls back to index.html for client-side routes
- caches fingerprinted assets for a year
- keeps unknown API paths as JSON 404s, not the HTML page
- still answers /health as JSON
- stays API-only when there is no built client

## Client suite, 12 tests

```
ℹ tests 12
ℹ pass 12
ℹ fail 0
```

Run with Node's built-in test runner (`node --test`), so the client needs no
extra test dependency. All twelve test `buildRoute`, the pure function that
turns stored records into map geometry.

- draws no stops for an event that has never been tried
- **draws a detour stop only for attempts that retried**
- measures the delay before each retry from real timestamps
- **shows the next attempt as a ghost stop with a countdown**
- never reports a negative countdown once the time has passed
- closes the track to the receiver when the receiver is offline
- shows a stop signal for rejects and a slow track for slow
- parks a failed event in the depot and offers a replay
- the gate is closed while protection is on
- lays the map out vertically when asked
- announcements describe only what really happened
- returns an empty route when there is no event

The two bolded tests guard against the map implying work that has not
happened: a scheduled retry is drawn as a dashed ghost with a countdown and is
never counted as a completed stop.

---

## End-to-end smoke, 5/5

`npm run smoke` boots the **real** server as a child process against a
temporary database and drives it over HTTP, exactly as a browser would.

```
PASS  healthy delivers in one attempt, status=delivered attempts=1
PASS  rejects fails without retrying, status=failed attempts=1
PASS  reply lost with protection on charges once, attempts=2 duplicates=0
PASS  same eventId returns 200 with duplicateCount 1, status=200 duplicateCount=1
PASS  negative amount rejected with 400, status=400 code=INVALID_PAYLOAD

5/5 smoke checks passed
```

**This run first failed, and the failure was real.** The script hardcoded port
4555, which a development server already held, so the spawned server could not
bind and every request reached the other process and its different database:
reporting `duplicates=1` for code that was correct. The script now asks the
operating system for a free port, which makes that class of false result
impossible. Recorded as bug 6 in [BUGS.md](BUGS.md).

---

## Proof run, executed in the browser

Pressing **Run proof** on 16 December 2026 against the running stack produced
**4 of 4 scenarios passed**:

| Scenario | Idempotent | Expected | Charged | Attempts | Result |
| --- | --- | --- | --- | --- | --- |
| Healthy receiver | ON | ₹500 | ₹500 | 1 | Pass |
| Receiver rejects (4xx) | ON | ₹0 | ₹0 | 1 | Pass |
| Reply lost, receiver idempotent | ON | ₹500 | ₹500 | 2 | Pass |
| Reply lost, receiver NOT idempotent | OFF | ₹1,000 | ₹1,000 | 2 | Pass |

Rows 3 and 4 use the same receiver mode and took the same number of delivery
attempts. They differ only in whether the receiver checks the event id, and
that difference is ₹500.

---

## The ten demo scenarios, 10/10

`npm run verify` boots its own server on a free port and drives the scenarios
an evaluator is expected to try, against a real database.

```
PASS  1  Healthy delivery, status=delivered attempts=1 charged=50000 dups=0
PASS  2  Offline, then recovers, whileOffline=1 final=delivered attempts=2 charged=50000
PASS  3  Reply lost, protection ON, attempts=2 charged=50000 dups=0
PASS  4  Reply lost, protection OFF, attempts=2 charged=100000 dups=1
PASS  5  Rejects, never retried, status=failed attempts=1 charged=0
PASS  6  Slow receiver times out and retries, attempts=3 timeoutRecorded=true
PASS  7  Same event id sent twice, first=201 second=200 duplicateCount=1 stored=1
PASS  8  Storms reconcile, ingest=1 stored/49 dup, receiver=1 charged/49 turned away
PASS  9  Replay keeps the original history, before=1 after=2 status=delivered rows=2
PASS  10 Reset restores a known state, events=0 mode=healthy protection=true

10/10 scenarios verified
```

Scenario 2 was flaky at first, passing and failing on identical code. The
script slept four seconds before restoring the receiver, and with a short
backoff the event could spend all five attempts inside that window and be
permanently failed, correct behaviour, but not the scenario under test. It now
waits for a real failed attempt and restores the receiver immediately. Three
consecutive runs then reported 10/10.

---

## Production preflight, 7/7

`npm run preflight` starts the server the way a host would, with
`NODE_ENV=production` and a strict `CLIENT_ORIGIN`.

```
PASS  Server starts in production mode
PASS  Health endpoint reports a connected database, status=ok db=connected
PASS  CORS never reflects the caller back, constant, not reflected
PASS  Security headers are set and the framework is not advertised
PASS  A delivery completes end to end in production mode, delivered, 1 attempt
PASS  Errors use the standard shape and leak no internals, 404 EVENT_NOT_FOUND
PASS  A pending retry survives a restart, before=pending/2 after=delivered/3 rows=3

7/7 preflight checks passed
```

The restart check is the valuable one: the server is killed with an event
mid-retry, started again, and the event still completes, because the schedule
lives in MongoDB, not in process memory.

---

## Browser verification

Run by driving the real interface against the real backend:

- **Receiver mode click → database.** Clicking *Reply Lost* then reading
  `/api/settings` returned `receiverMode = reply_lost`.
- **Protection ON, sent from the UI:** the event recorded **2 attempts** and the
  ledger showed **1 effect**.
- **Protection OFF, sent from the UI:** ledger showed **charged ₹2,000 against
  ₹1,500 expected, 1 duplicate**, rendered in red with *"the customer paid
  twice"*.
- **Proof run from its own page:** *4 of 4 scenarios passed*.
- **Layout:** zero horizontal overflow on all five pages at **390px** and
  **768px**, measured as `scrollWidth - clientWidth`.

---

## Manual checks

Run by hand and observed, not asserted by a test:

- **Environment validation.** Starting with `MONGO_URI` unset exits with
  `MONGO_URI: Invalid input: expected string, received undefined`. Starting
  with `LEASE_MS=1000 DELIVERY_TIMEOUT_MS=3000` exits with
  `LEASE_MS (1000) must be greater than DELIVERY_TIMEOUT_MS (3000)`.
- **Health.** `GET /health` → `200 {"data":{"status":"ok","db":"connected"}}`.
- **Unknown route.** `GET /nope` → `404 {"error":{"code":"NOT_FOUND",...}}`.
- **The core claim, in the browser.** Reply-lost with protection OFF produced
  `expected ₹500 charged / actual ₹1000 charged / duplicates 1`.
- **Secrets are not tracked.** `git check-ignore -v .env` → ignored at
  `.gitignore:5`. `git ls-files | grep -c node_modules` → `0`.

---

## What is not covered

Stated plainly, because an untested area that is claimed as tested is worse
than one that is admitted.

- **No load or performance testing.** The storm endpoints fire 50 concurrent
  requests, which tests correctness under concurrency, not throughput.
- **No browser automation.** The UI is verified by unit-testing the pure
  function behind it and by manual checks. There is no Playwright suite.
- **One process only.** Lease handover is tested with two workers inside one
  process, not two deployed instances.
- **No test for a MongoDB outage mid-delivery.** The lease would expire and the
  event would be retried, but that path is reasoned about, not asserted.
- **`mongodb-memory-server` is not Atlas.** Index behaviour is real, but
  network latency and replica-set failover are not exercised.
