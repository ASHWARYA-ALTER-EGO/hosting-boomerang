# Test report

Everything below was run on 17 December 2026 on the code in this repository. Output is copied from the real runs, not summarised from memory.

## Summary

| Check | Result |
| --- | --- |
| Server tests (Jest 30, Supertest, mongodb-memory-server) | **141 passed**, 9 suites, 17 s |
| Client tests (`node --test`) | **13 passed**, 0 failed |
| Server lint (`eslint src tests scripts`) | clean |
| Client lint (`oxlint src`) | clean |
| Client production build | succeeds |
| Proof run in a real browser | 6 of 6 scenarios passed |

```
Test Suites: 9 passed, 9 total
Tests:       141 passed, 141 total
Time:        17.222 s
```

```
ℹ tests 13
ℹ pass 13
ℹ fail 0
```

No database call is mocked. The server suites use a real MongoDB process, so unique indexes, duplicate-key errors, `findOneAndUpdate` atomicity and sparse indexes behave as in production.

## What the server suites cover

| Suite | What it proves |
| --- | --- |
| `netGuard.test.js` (50) | Which addresses count as public: private, loopback, link-local, metadata, CGNAT, ULA, multicast and NAT64 ranges; IPv4 written as decimal, hex, or mapped into IPv6; URL rules (scheme, credentials, ports, internal names); DNS answers where any one private address refuses the whole name. |
| `relay.test.js` (36) | Private endpoints, ingest (202 new, 200 duplicate), per-endpoint uniqueness, empty bodies, cancel in every state, replay, bring-your-own destination read at delivery time, ledger counts, hit log, creation and size limits, how the latest attempt is listed. |
| `proof.test.js` (14) | All six proof scenarios against the real worker and catcher, that the numbers come from stored rows, that a wrong expectation is reported as a failure, that nothing is left behind, that a visitor's own endpoint is untouched. |
| `delivery.test.js` | Retry rules (5xx, timeout, network error retry; 4xx does not), backoff cap, leases, replay into a receiver that is still down. |
| Others | Ingest idempotency, backoff function, health, the legacy ledger, and static serving of the built client. |

## Checks that can actually fail

- **Mutation check.** Changing `isPublicAddress` to `return true` made 27 of its 50 tests fail. Restored, all pass.
- **Failing-expectation test.** `proof.test.js` changes a scenario to expect two effects from a healthy delivery and asserts the run reports `Differs on: effects`. A proof that cannot fail would still say it passed.
- **Repeat runs.** The proof suite ran four times in a row, 14 of 14 each time, to rule out timing flakiness.

## Real network and browser checks

Run by hand against the real server and recorded here because they are not in the automated suite:

- Delivery to `https://httpbin.org/post` succeeded (HTTP 200, 812 ms). httpbin echoed back the `X-Boomerang-Signature` header, confirming it left the machine.
- Eight destinations were refused with `INVALID_DESTINATION`: `127.0.0.1:4600`, `localhost:4600`, `169.254.169.254`, `[::1]`, `10.0.0.5`, `2130706433`, `example.com:22`, `ftp://...`. A public hostname resolving to `127.0.0.1` (`localtest.me`) was refused too.
- Cancelling a retrying event stopped it at 3 attempts for the following 12 seconds; a second cancel answered "This event is already cancelled".
- In the browser: five events against a Down catcher showed five packets waiting to retry; replaying a failed one against a Healthy catcher moved it through the gate to the delivered lane; Cancel moved a waiting packet to the cancelled lane; Reply lost with the id check off produced ₹1,000 charged against ₹500 expected; the mobile layout of the map showed no horizontal overflow.

## What is not covered

- **No automated browser test.** The animation was checked by reading transforms and screenshots, not by a test that fails when it breaks.
- **The Docker image build was not run locally.** Docker Desktop crashed on the development machine, so the first real build is on the host.
- **Load.** Concurrency is tested, throughput is not.
- **A real third-party destination under failure.** Delivery to httpbin was tried once; failure modes were exercised against the built-in catcher.
- **The older demo code** (single receiver, its routes) still has its own tests but is no longer what the interface uses.
