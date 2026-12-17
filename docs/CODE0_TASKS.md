# Code0 tasks

Five tasks to give the Code0 extension, each with a prompt and a way to judge the answer. They target the parts of Boomerang that are easiest to get subtly wrong.

Code0 has been used for two real jobs on this project, the Railway deploy and the duplicate-entries bug, described in [CODE0_LOG.md](CODE0_LOG.md). Tasks 1 to 5 below have not been run yet, and each one says so.

| # | Task | Prompt | The answer is right if |
| --- | --- | --- | --- |
| 1 | Explain the retry decision | Read `server/src/services/delivery.js` and `backoff.js`. Explain step by step how Boomerang decides whether a failed attempt is retried, and when. | A 4xx is final. Network errors, timeouts and 5xx are retried, with a growing wait and jitter, up to 5 tries. It matches [DECISIONS.md](DECISIONS.md). |
| 2 | Find a gap in the tests | List the behaviours of `server/src/services/relay.js` that `server/tests` does not cover, ranked by risk. | The gap is real (check against [TEST_REPORT.md](TEST_REPORT.md)). Write one test for the top item and run `npm test` in `server`. |
| 3 | Review the SSRF defence | Review `netGuard.js` and `httpPost.js` for ways a user could make the server call a private address. Report only, change nothing. | Each finding is one I can reproduce or rule out by reading the code. |
| 4 | Add a stats route | Add `GET /api/hooks/:token/stats` returning how many events are pending, delivered, failed and cancelled. Follow the existing routes and add tests. | Tests pass, `curl` returns the counts, and I can explain every line of the diff. |
| 5 | Simplify a file | Simplify `client/src/map/relayLayout.js` without changing behaviour. | The 17 client tests still pass and I can still explain every function. |

## Results

| # | Status |
| --- | --- |
| 1 | Not run |
| 2 | Not run |
| 3 | Not run |
| 4 | Not run |
| 5 | Not run |
