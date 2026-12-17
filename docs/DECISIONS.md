# Design decisions

Each entry states the decision, the alternatives rejected, and the cost of
being wrong. Where a decision is enforced by a test, the test is named.

---

## 1. At-least-once delivery, never exactly-once

**Decision.** Boomerang guarantees that a stored event is delivered *at least*
once. It does not guarantee exactly-once, and nothing in the UI or docs claims
it does.

**Why.** Exactly-once delivery is not achievable over a network. The sender
cannot distinguish "the receiver never got it" from "the receiver got it and
the reply was lost". Both look identical: no response. Any system claiming
exactly-once is either lying or quietly redefining the term.

What *is* achievable is **at-least-once delivery plus receiver-side
idempotency**, which together produce exactly-once *effects*. That is the
honest claim and it is the one this project demonstrates.

**Consequence.** The receiver must be able to recognise work it has already
done. Boomerang cannot do this for it.

---

## 2. The receiver enforces idempotency, not Boomerang

**Decision.** The duplicate check lives in the receiving application. In this
codebase, `dedupeKey` is written only by `src/receiver/index.js`. The delivery
worker never writes an `Effect`.

**Why.** Boomerang does not know what a business effect *is*. It sees an HTTP
status code. Only the receiver knows that "charge ₹500 for order ORD-1001" is
the same work as a request it processed thirty seconds ago. A gateway that
claimed to prevent duplicate charges would be claiming knowledge it does not
have.

**Rejected alternative: deduplicate at the gateway.** Boomerang could refuse to
send an event it has already sent successfully. This fails exactly when it
matters: if the reply was lost, Boomerang does not know the first delivery
succeeded. That is the whole scenario.

**Consequence.** The UI labels the gate *"Receiver checks id"* and the ledger
states that an effect is *"one row the receiver stored"*. An earlier draft drew
the gate inside Boomerang; that was a labelling error and was corrected.

---

## 3. Deduplicate with a unique index, not a read-then-write check

**Decision.** Ingest attempts the insert and treats MongoDB error `11000` as
"already exists":

```js
try {
  const created = await Event.create({ eventId, type, payload });
  return { event: created, isDuplicate: false };
} catch (error) {
  if (error?.code !== 11000) throw error;
  const existing = await Event.findOneAndUpdate(
    { eventId },
    { $inc: { duplicateCount: 1 } },
    { returnDocument: 'after' }
  );
  return { event: existing, isDuplicate: true };
}
```

**Why.** The obvious approach, `findOne`, and insert if absent, has a gap
between the read and the write. Two concurrent requests both read "absent" and
both insert. The window is small, which makes the bug rare, intermittent, and
very hard to reproduce.

The unique index moves the decision into the database, where it is atomic.
There is no window.

**Enforced by.** `ingest.test.js` → *"keeps one record when 50 identical
ingests arrive at once"*, and `ledger.test.js` → *"makes one payment from 50
concurrent receiver calls with protection on"*.

**Cost of being wrong.** Duplicate charges under load, the exact failure the
product exists to prevent.

---

## 4. The dedupe field is omitted, never set to null

**Decision.** When protection is off, `dedupeKey` is not written at all. It is
never assigned `null`.

**Why.** The index is `unique` **and** `sparse`. A sparse index skips documents
that lack the field, so any number of unprotected effects can coexist. If the
field were set to `null`, those documents would all share the value `null`, the
unique index would apply, and the second unprotected effect would be rejected:
silently making protection look like it was on.

**Consequence.** `effect.dedupeKey = ...` sits inside the `if (settings.protection)`
branch. This is a one-line detail with a large blast radius, which is why it
carries a comment in the model.

**Enforced by.** `delivery.test.js` → *"charges twice when protection is off"*.

---

## 5. Claim work with a lease, and filter every write on the lease token

**Decision.** A worker claims an event with a single atomic `findOneAndUpdate`
that sets `status: 'delivering'`, a random `leaseToken`, and a `leaseUntil`
timestamp. Every later write is filtered on that same token:

```js
await Event.findOneAndUpdate(
  { eventId, leaseToken: event.leaseToken },
  { $set: { ... } }
);
```

**Why.** Two problems, one mechanism.

*A worker that dies mid-delivery* would otherwise leave the event stuck in
`delivering` forever. The claim query also matches events whose lease has
expired, so another worker recovers it.

*A worker that stalls, loses its lease, then wakes up* would otherwise
overwrite the result of whichever worker took over, reporting a stale outcome
over a fresh one. Filtering the write on the token means the stalled worker's
update matches nothing and is discarded. `recordAttempt` returns `null` in that
case rather than pretending it succeeded.

**Enforced by.** `delivery.test.js` → *"lets only one of two workers claim the
same event"*, *"recovers an event whose lease has expired"*, and *"ignores a
result written by a worker that lost its lease"*.

---

## 6. The lease must outlast the delivery timeout, checked at startup

**Decision.** The server refuses to start if `LEASE_MS <= DELIVERY_TIMEOUT_MS`.

**Why.** If the lease expires before a slow delivery times out, a second worker
claims the event and delivers it *while the first delivery is still in flight*.
The result is a duplicate delivery caused by the configuration, not by any
failure, and it would appear only under slow-receiver conditions, which is
precisely when it is hardest to diagnose.

**Why at startup.** This is a misconfiguration, not a runtime condition. Failing
at boot with a readable message costs seconds; failing in production costs a
duplicate charge and a long investigation.

```
LEASE_MS (1000) must be greater than DELIVERY_TIMEOUT_MS (3000)
```

---

## 7. Exponential backoff with full jitter, as a pure function

**Decision.** `backoffDelayMs(attempt, config, random = Math.random)` takes its
randomness as an argument.

**Why jitter.** Plain exponential backoff synchronises retries. If a receiver
goes down and a hundred events fail together, they all retry at the same
moment, hammering a service that is trying to recover. Full jitter spreads them
across the window.

**Why inject `random`.** A function that calls `Math.random()` internally can
only be tested loosely. Passing it in makes the function pure and lets the
tests pin jitter to its minimum and maximum and assert exact numbers.

**Enforced by.** The four tests in `backoff.test.js`.

---

## 8. Retry 5xx and network errors; never retry 4xx

**Decision.** `decideOutcome` retries on timeout, connection failure and 5xx.
A 4xx fails immediately with no retry.

**Why.** A 4xx means the receiver understood the request and rejected it, a
malformed payload, an unknown order. Retrying cannot change the outcome; it
only wastes attempts and delays the failure being surfaced. A 5xx or a timeout
means the receiver could not answer *this time*, which is exactly what retries
are for.

**Enforced by.** `delivery.test.js` → *"fails on the first 4xx and never
retries or charges"*.

---

## 9. The map is derived by a pure function from stored records

**Decision.** `buildRoute(event, attempts, settings, options)` takes stored data
and returns geometry. The component renders its output and computes nothing.

**Why.** A diagram that draws itself from component state can drift from the
data, showing a retry that has not happened, or a status the database does not
hold. Deriving the drawing from the records makes that drift impossible, and
makes the drawing unit-testable without a browser.

**Consequence.** A stop is drawn only for an attempt with outcome `retrying`
that exists in the database. The *next* attempt is a dashed ghost with a
countdown and is never counted as a completed stop.

**Enforced by.** `buildRoute.test.js` → *"draws a detour stop only for attempts
that retried"* and *"shows the next attempt as a ghost stop with a countdown"*.

---

## 10. Polling every second, not WebSockets

**Decision.** The client polls. There is no socket.

**Why.** The brief rules out sockets, and for this problem polling is the right
call anyway: the data changes on the order of seconds, a dropped poll is
self-healing, and there is no connection lifecycle to manage. A socket would
add reconnection logic, heartbeats and a second failure mode to debug, to
deliver data that is at most one second fresher.

**Consequence.** The UI marks itself stale when a poll fails, rather than
showing figures that may be minutes old as if they were current.

---

## 11. The proof run computes from storage, and restores what it found

**Decision.** `runProof` reads every number back from the database after each
scenario, and restores the previous settings in a `finally` block.

**Why read back.** A report that decided "pass" from which code path executed
would be testing the code against itself. Counting stored effects means the
report describes the system's actual output.

**Why `finally`.** The proof run changes the receiver mode and the protection
toggle. If a scenario throws, a restore at the end of the happy path never
runs, and the demo is left in whatever state the failure occurred in, with
protection possibly off. `finally` runs on both paths.

**Enforced by.** `proofRun.test.js` → *"counts effects from stored records, not
from the code path"* and *"restores the settings it found when it started"*.

---

## 12. A single-process deployment, stated as a limitation

**Decision.** One Railway instance runs the API, the delivery worker and the
receiver simulator.

**Why.** It is the smallest thing that demonstrates the engineering honestly
inside the time available, and it keeps the demo reachable at one URL.

**What this costs.** The worker competes with the API for the event loop, and a
restart pauses delivery until the process is back. The lease mechanism means no
event is lost or delivered twice by that restart, an expired lease is simply
reclaimed, but delivery is delayed.

**What would change at scale.** The worker would move to its own process and
scale horizontally. The lease design already supports this; it is tested with
two concurrent workers. Nothing in the data model would need to change.

---

## 13. Each visitor gets a private endpoint, and the token is the whole credential

**Decision.** There is no login. Creating an endpoint returns a 36 character hex token (18 random bytes) and a signing secret. Whoever holds the URL can use it. The token is kept in the browser's local storage.

**Rejected.** Accounts: the brief excludes login, and an evaluator should be sending events within seconds. A shared global receiver: two evaluators would see each other's events and break each other's tests.

**Cost of being wrong.** Anyone who learns the URL can send to it and read it. That is the same trade as a webhook testing site, and the endpoint holds nothing valuable. It is bounded: 24 hours idle, 500 events, 30 creations an hour per IP.

## 14. Event ids are unique per endpoint, not globally

**Decision.** The unique index is `{ hookToken, eventId }`. Two visitors can both send `order-1`.

**Rejected.** A global unique `eventId`: one visitor could block another's ids, and could probe whether an id exists elsewhere. The production database still carried the old global index, so the server runs `syncIndexes()` at startup to drop it.

## 15. Destinations are checked when saved and again on every connection

**Decision.** A service that POSTs to addresses strangers supply can be aimed at its own network. The address is checked when saved (scheme, ports, internal names, every DNS answer must be public) and again inside the connection's own DNS lookup. Redirects are not followed and responses are read to 500 bytes.

**Rejected.** Checking only when saved: a name can be re-pointed at a private address after it passes (DNS rebinding). Following redirects: a public address can redirect to a private one. An allowlist of hosts: it would defeat the point of testing your own server.

**Cost of being wrong.** If the filter had a hole, outbound requests could reach internal services. That is why it has 50 tests and a mutation check.

## 16. The destination is read when an attempt runs, not when the event arrives

**Decision.** Events store which endpoint they belong to, and the worker looks up that endpoint's current destination for each attempt.

**Why.** If an evaluator pastes a wrong URL, events pile up failing. Fixing the URL then rescues every waiting event, which is what a real operator would want.

## 17. Cancelling

**Decision.** A waiting event is cancelled at once. An event mid-delivery cannot have its request recalled, so it is flagged, and when that attempt ends without success it becomes cancelled instead of retrying. A finished event answers 409 with the reason.

**Rejected.** Pretending an in-flight request was stopped. The inspector says "stops when this attempt ends" instead.

## 18. The map is drawn from stored state, and animations come from real attempts

**Decision.** Where a packet sits is a pure function of the event's stored status and attempt count. An attempt animates only when the stored attempt count goes up between two polls, and the outcome (delivered, rejected, no answer, refused) comes from the stored attempt. A packet already present when the page opens appears in place.

**Rejected.** Timed animations that run on a button press regardless of the result, which would make the map a cartoon that could disagree with the data.

