# Code0 tasks

Tasks I gave the Code0 extension, with what it did and what I checked myself. Code0 was also used for the Railway deploy and the duplicate-entries bug, described in [CODE0_LOG.md](CODE0_LOG.md).

| # | Task | Status |
| --- | --- | --- |
| 1 | Explain the retry decision | Done, two real findings |
| 2 | Fix the replay backoff and add a test | Done, committed |
| 3 | Simplify `relayLayout.js` | Suggestions reviewed, edit declined |
| 4 | Find a gap in the tests | Not run |
| 5 | Review the SSRF defence | Not run |

## 1. Explain the retry decision

**Prompt:** "Read `server/src/services/delivery.js` and `server/src/services/backoff.js`. Explain, step by step, how a failed attempt is retried, and when it is not."

**What Code0 did.** It walked through the whole path: a worker claims an event with a lease, calls the destination, numbers the attempt, decides the outcome (2xx delivered, 4xx failed, anything else retried until the cap), schedules the next try with backoff, and writes an `Attempt` row. It also listed when an event is not retried: any 4xx, the attempt cap, a cancel mid-flight, a lost lease.

**What I checked.** I compared the answer with `delivery.js` and `backoff.js` line by line. It matched, including the rule that a 4xx is final and that network errors, timeouts and 5xx retry. Two of its side notes turned out to be real:
- The comment in `backoff.js` says "Full jitter", but the code waits 50% to 100% of the delay, which is equal jitter.
- After a replay, the cap used the attempts since the replay but the delay used the lifetime attempt number, so the delay did not restart.

**Outcome.** The second finding became task 2. The jitter comment is still to correct.

## 2. Fix the replay backoff and add a test

**Prompt:** "In `server/src/services/delivery.js`, the retry delay uses `attemptNumber` but the cap uses `attemptInRound`. After a replay the delay doesn't reset. Fix it so backoff restarts after a replay, and add a test in `server/tests/relay.test.js`."

**What Code0 did.** It changed one line in `recordAttempt` so the delay uses `attemptInRound`. It added a test, `restarts the backoff delay after a replay`, next to the existing replay tests. It pins `Math.random` so the delay is exact, and it added `import { jest } from '@jest/globals'` because `jest` is not a global under `--experimental-vm-modules`. It ran `relay.test.js` and also checked that the test fails with the old line.

![Code0 asking permission to change the backoff line in delivery.js](screenshots/04-code0-replay-fix.png)

**What I checked.** I read the diff before allowing the edit: one line changed in the source, one test added. I ran the whole server suite, not just `relay.test.js`: 120 tests pass and lint is clean. I put the old line back myself and confirmed the new test fails, then restored the fix.

**Outcome.** Committed. Recorded as bug 11 in [BUGS.md](BUGS.md). The server suite went from 119 to 120 tests.

## 3. Simplify `relayLayout.js`

**Prompt:** "Simplify `client/src/map/relayLayout.js` without changing its behaviour."

**What Code0 did.** It proposed removing a repeated expression in `flightPath`: the point where a packet arrives at the destination was written out twice, each with two nested orientation checks. Its change computed a `horizontal` flag and one `arrival` point and reused them.

**What I checked.** I read the proposed change and declined it, so nothing was edited. Its other two suggestions (a lookup table in `laneFor` and in `trackState`) it rated as marginal itself, and I agree.

**Outcome.** No change. The file is unchanged and the 17 client tests were not affected.

## 4. Find a gap in the tests

**Prompt:** "List the behaviours of `server/src/services/relay.js` that `server/tests` does not cover. Rank them by risk."

**Status:** not run.

## 5. Review the SSRF defence

**Prompt:** "Review `server/src/services/netGuard.js` and `httpPost.js` for ways a user could make the server call a private address. Do not change any code, only report."

**Status:** not run.
