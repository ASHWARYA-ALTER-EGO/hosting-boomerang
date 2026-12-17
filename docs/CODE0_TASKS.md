# Code0 tasks

Five small tasks to run in the Code0 extension (`frigga.code0`) inside VS Code, against this repository.
Run each one yourself, then write down what Code0 actually did in the Result lines. Leave a Result blank
until you have run the task.

## 1. Explain the retry decision

**Prompt:** "Read `server/src/services/delivery.js` and `server/src/services/backoff.js`. Explain, step by step, how Boomerang decides whether a failed attempt is retried, and when."

**Check it against:** the table in `docs/DECISIONS.md`. A 4xx must not be retried; network errors, timeouts and 5xx must.

**Result:** _(fill in)_

## 2. Find a gap in the tests

**Prompt:** "List the behaviours of `server/src/services/relay.js` that `server/tests` does not cover. Rank them by risk."

**Check it against:** `docs/TEST_REPORT.md`. Write one test for the top item and run `npm test` in `server`.

**Result:** _(fill in)_

## 3. Review the SSRF defence

**Prompt:** "Review `server/src/services/netGuard.js` and `httpPost.js` for ways a user could make the server call a private address. Do not change any code, only report."

**Check it against:** the notes in the README. Decide for yourself whether each finding is real.

**Result:** _(fill in)_

## 4. Add a small feature

**Prompt:** "Add a `GET /api/hooks/:token/stats` route that returns how many events are pending, delivered, failed and cancelled. Follow the style of the existing routes and add tests."

**Check it against:** run the tests, call the route with curl, read every line of the diff before accepting it.

**Result:** _(fill in)_

## 5. Simplify a file

**Prompt:** "Simplify `client/src/map/relayLayout.js` without changing behaviour. Keep `client/tests/relayLayout.test.js` passing."

**Check it against:** `npm test` in `client`, and whether you can still explain every function.

**Result:** _(fill in)_
