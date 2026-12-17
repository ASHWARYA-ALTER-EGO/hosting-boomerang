# Bugs found and fixed

Only real bugs, each one hit during development and verified fixed.

---

## 1. First commit landed in the home directory, not the project

**Symptom.** The first `git commit` in `Downloads/Boomerang` reported creating
21 files, including `AppData/.../saoudrizwan.claude-dev/checkpoints/...` and a
submodule from an unrelated project.

**Cause.** `Downloads/Boomerang` had no `.git` of its own. The nearest
repository was `C:\Users\Hp`, the whole home folder, which already had files
staged. `git rev-parse --show-toplevel` returned `C:/Users/Hp`.

**Fix.** Removed the commit with `git update-ref -d HEAD`, unstaged the two
files, confirmed the home repository was back to its original 19 staged
entries, then ran `git init -b main` inside the project folder.

**Guard.** `git rev-parse --show-toplevel` is now checked before the first
commit in any unfamiliar folder. A test cannot catch this one; it is a
process habit.

---

## 2. Blank page after installing Framer Motion

**Symptom.** Selecting any event rendered a completely white page. The
production build was fine.

**Cause.** Framer Motion was installed while the Vite dev server was already
running. Vite's pre-bundled dependency cache still held the old graph, so
`framer-motion` resolved a second copy of React. Console showed
`Cannot read properties of null (reading 'useState')` inside `useReducedMotion`,
preceded by React's "Invalid hook call ... more than one copy of React".

**Fix.** Stopped the dev server, deleted `node_modules/.vite`, restarted with
`npm run dev -- --force`.

**Guard.** Dev-only, caused by installing during a running server. Recorded
here because the symptom (white screen, healthy build) points nowhere near the
cause.

---

## 3. Mongoose deprecation noise in test output

**Symptom.** Every test run printed two dozen warnings about the `new` option
for `findOneAndUpdate`.

**Cause.** `{ new: true }` is deprecated in Mongoose 9.

**Fix.** Replaced with `{ returnDocument: 'after' }` in `services/ingest.js`
and `services/delivery.js`.

**Test added.** None needed; the existing suite covers the behaviour. The fix
was verified by the warnings disappearing with 32/32 still passing.

---

## 4. Transit Map unreadable on a phone

**Symptom.** At 390px the map was squashed, station text was illegible and the
Receiver station was cut off the right edge.

**Cause.** The map used one fixed horizontal layout with a `0 0 800 260`
viewBox.

**Fix.** `buildRoute` now takes an orientation and returns coordinates from a
`LAYOUTS` table. Below 768px the line runs top to bottom.

**Test added.** `lays the map out vertically when asked` asserts the stations
share an x and increase in y, and that the viewBox changes.

---

## 5. Demo script ignored backoff overrides

**Symptom.** Starting the dev server with `BACKOFF_BASE_MS=15000` had no
effect; events still burned through all five attempts in seconds, making the
ghost stop impossible to observe.

**Cause.** `scripts/dev-db.js` set the timing variables to literals, which
overwrote anything passed in.

**Fix.** Each timing variable now falls back to `process.env` first.

---

## Bug 6, a hardcoded port made the smoke test report a failure that was not real

**Found:** 16 December 2026, while gathering output for the test report.

**Symptom.** `npm run smoke` reported:

```
FAIL  reply lost with protection on charges once, attempts=2 duplicates=1
4/5 smoke checks passed
```

The same check had passed before, and nothing in the delivery path had
changed. The obvious reading was a regression in duplicate protection.

**Cause.** `scripts/smoke.js` hardcoded `const PORT = 4555`. A development
server started earlier was already listening on 4555. The server the smoke
script spawned therefore failed to bind, and every HTTP request in the script
reached the *other* process, which had a different in-memory database holding
leftovers from an earlier proof run, including a deliberate duplicate.

So the script tested a server it had not started, against data it had not
created, and reported the result as if it were about this code.

**Fix.** Ask the operating system for a free port and pass that to the child:

```js
probe.listen(0, '127.0.0.1', () => {
  const { port } = probe.address();
  probe.close(() => resolve(port));
});
```

After the fix: `5/5 smoke checks passed`, with `duplicates=0`.

**What this cost and what it teaches.** Nearly a wrong entry in the test
report. A failing test is evidence about *something*, but not necessarily
about the code it names, the first question is whether the test measured what
it claims to measure. A fixed port is a shared global: it makes a test depend
on what else happens to be running, which is exactly the hidden coupling the
rest of this project avoids by giving every test its own database.

---

## Bug 7, replay reset the attempt count while the attempt rows stayed

**Found:** 16 December 2026, by `npm run verify` scenario 9.

**Symptom.** After replaying a failed event the verifier reported
`before=1 after=1 status=delivered rows=2`: the event claimed one attempt while
two attempt records existed for it.

**Cause.** `replayEvent` set `attemptCount = 0` so the event could be retried
again, but the `Attempt` rows were deliberately kept to preserve history. The
two then disagreed. Worse, attempt *numbering* restarted, so two different
attempts both called themselves number 1, which also gave the timeline two
React children with the same key.

**Fix.** `attemptCount` is now the lifetime total and never decreases. A new
`replayOffset` field records the count at the moment of replay, and the retry
cap is measured from there:

```js
const attemptInRound = attemptNumber - (event.replayOffset ?? 0);
```

Without the offset a replayed event would sit at its cap and fail on its first
new attempt. Two tests cover both halves: that the count equals the number of
stored rows with no repeated numbers, and that a replayed event gets a fresh
allowance.

**What it teaches.** A derived field and the records it describes are two
copies of one fact, and any write that updates only one of them will eventually
make the system contradict itself. The interface would have shown "1 attempt"
beside a list of two, the kind of small inconsistency that destroys trust in
every other number on the screen.

---

## Bug 8, a four-second sleep made a verification flaky

**Found:** 16 December 2026, running the full gate twice and getting 10/10 then
9/10 from unchanged code.

**Symptom.** Scenario 2 (*offline, then recovers*) failed intermittently with
`whileOffline=5 final=failed`.

**Cause.** The script slept a fixed four seconds with the receiver offline
before restoring it. With a 400 ms base backoff, all five attempts could be
spent inside that window, so the event was already permanently failed when the
receiver came back. The system was behaving correctly; the test was racing it.

**Fix.** Poll until a real failed attempt is recorded, then restore the
receiver immediately. Three consecutive runs reported 10/10.

**What it teaches.** `sleep` in a test is an assumption about timing written in
a way that never gets checked. Waiting for the condition you actually care
about costs one loop and removes the race. An intermittent failure is also
worse than a consistent one: it trains you to re-run until it passes.

---

## Bug 9, replay into a receiver that was still down gave up after one attempt

**Found:** 17 December 2026, writing a test for replaying an event while its destination was still offline.

**Symptom.** A replayed event made one attempt, failed, and was marked permanently failed instead of retrying up to five more times.

**Cause.** Replay raises a per-event `replayOffset` so the five-attempt cap applies to each replay round rather than to the event's whole life. The offset was written by the replay code but never declared on the Mongoose schema, and Mongoose silently drops fields a schema does not list. Every replay therefore behaved as if the offset were zero and the cap had already been spent.

**Why the old test missed it.** The earlier replay test only replayed into a receiver that was already healthy, so the first attempt succeeded and the missing offset never mattered.

**Fix.** Declare `replayOffset` on the schema. The new test failed first (`stored.replayOffset` was `undefined`), then passed.

**What it teaches.** A schema that quietly discards unknown fields turns a typo or an omission into a silent behaviour change. A test has to exercise the unhappy path of a feature to catch it, and a test that only passes through the success path tells you almost nothing about the retry logic.

---

## Bug 10, an empty JSON body crashed delivery

**Found:** 17 December 2026, adding a test that posts `{}` to an endpoint.

**Symptom.** The event was accepted, then the worker threw `TypeError` computing the body length, so the event never delivered.

**Cause.** Mongoose's `minimize` option removes empty objects when saving. The stored payload `{}` came back as `undefined`, and `Buffer.byteLength(undefined)` throws.

**Fix.** Set `minimize: false` on the event schema and default the payload to `{}` where it is read.

**What it teaches.** A database layer can change the shape of data on the way in, so the empty case is worth its own test: it is where "nothing" and "missing" get confused.

---

## Bug 11, backoff did not restart after a replay

**Found:** 17 December 2026, by asking Code0 to explain the retry decision and checking its answer against the code.

**Symptom.** After a replay, the first retry waited as long as a late attempt would, not the short first delay.

**Cause.** The retry cap counted attempts since the replay (`attemptInRound`), but the backoff delay was worked out from the lifetime attempt number (`attemptNumber`). A replayed event kept climbing the delay curve from where it had left off.

**Fix.** One line in `recordAttempt`: the delay now uses `attemptInRound`, so the cap and the delay count the same thing.

**Test added.** `restarts the backoff delay after a replay` drives an event to failure, replays it, and checks the first retry is `baseMs` away. With the old line the test fails.
