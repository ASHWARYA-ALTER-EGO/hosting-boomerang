# How AI was used

Boomerang was built with Claude Code as the coding agent, started from the Code0 extension in VS Code. This page records how the work was split, what went wrong, and how each problem was caught. The facts come from the commit history and the working sessions.

## Who did what

I set the brief, the stack and the rules: small commits, no new dependency without asking, never invent data or results, and I enter every secret myself. The agent wrote server and client code in small steps with tests, and I reviewed each step before it was committed.

I made the product decisions. I chose the relay design (a private endpoint per visitor, bring your own URL, cancel, replay) after rejecting the first version as a sealed demo. I rejected the first interface twice, once for being plain and unexplained, and once for a dark hero. The current design follows what I asked for: a light page, the story first, Send, map and Destination side by side, and plain wording.

Code0 helped me through the Railway deploy, including what the service needed and installing its dependencies, and helped me find and fix a bug where the app accepted duplicate entries.

Two design skills (`design-taste-frontend` and `ui-ux-pro-max`) were installed by me from their public repositories. The agent was not allowed to run `npx skills add` or any other install of third-party code, so I ran those commands myself.

## What went wrong, and how it was caught

**The first commit went into the wrong repository.** The project folder had no `.git`, so `git commit` walked up and found the repository in the home directory, which already had 19 unrelated files staged. The commit swept in 21 files. I found it by reading the commit's file list. `git update-ref -d HEAD` removed it, and the home repository was checked back at its original state before running `git init` in the right folder. The rule that came out of it: run `git rev-parse --show-toplevel` before a first commit (bug 1 in [BUGS.md](BUGS.md)).

**Code0 reported "not connected" for three different reasons.** First a stale `PATH` in VS Code, fixed by restarting it. Then the panel said Claude Code was too old, but `claude update` reported it was already the latest, so that diagnosis was wrong. The real cause was the empty repository above. The panel also suggested a global `npm install`, which would have added a second, conflicting copy, so I did not follow it.

**Two bugs that did not exist.** The agent twice reported a problem in the interface that was not real. It said the train marker overlapped the first retry stop, and it called a blank screenshot a crash. The DOM showed the marker at the depot and the page fully rendered; the screenshot had caught a repaint mid-frame. Both were settled by inspecting the DOM instead of the picture.

**A critique I had to weigh, not obey.** An AI review argued that the design implied Boomerang enforces idempotency, which only the receiver can do. I checked the code: `dedupeKey` was written only by the receiver, so the architecture was already right. But the diagram put the check on Boomerang's own track, which did suggest the wrong thing, so I moved it next to the destination and relabelled it. The same review said scheduled retries were drawn as completed attempts. That was not true, and a test already asserted the opposite.

**A failing test that was not about the code.** `npm run smoke` reported a duplicate charge in a scenario that had passed before. A development server already held port 4555, so the spawned server never started and the requests reached a different process with a different database. The script now asks the OS for a free port (bug 6). That script has since been removed along with the old demo code.

**Real bugs in the agent's code.** `replayOffset` was written but never declared on the Mongoose schema, so replays gave up after one attempt; a new failing test found it (bug 9). An empty `{}` body crashed delivery because Mongoose strips empty objects (bug 10). The map's text was drawn at about 7px once scaled to the page, so it looked missing, which I noticed when I said most of the text was not visible. And one test of mine sent three events to three destinations and got one result, because the destination is read when an attempt runs. The behaviour was right and the test was wrong.

## Where Code0 helped

**Railway deploy.** Code0 guided me through the deploy and through which dependencies and settings the service needed.

**The duplicate-entries bug.** Code0 helped me find and fix a bug where the app accepted duplicate entries.

**Explaining the retry logic, which found a bug.** I asked Code0 to explain how a failed attempt is retried. I checked the answer against `delivery.js` and `backoff.js` and it was right. It also pointed out that the backoff delay did not restart after a replay. I confirmed that in the code, then had Code0 fix it with a test. I ran the full suite, and I put the old line back myself to confirm the new test fails. This is bug 11 in [BUGS.md](BUGS.md), and the details are in [CODE0_TASKS.md](CODE0_TASKS.md).

**Correcting the jitter description.** I asked Code0 to fix a comment and a decision that said "full jitter" when the code waits 50% to 100% of the delay. It fixed both and left the logic alone. I read the diff and ran the tests. Details in [CODE0_TASKS.md](CODE0_TASKS.md).

**A change I declined.** Code0 offered a small refactor of `relayLayout.js`. I read it and did not accept it, so that file is unchanged.

## What was checked by running it

120 server tests and 17 client tests pass. The proof run, cancel, replay, the power cut and the double-charge case were each driven through the real interface in a browser. Two example URLs were delivered to over the real internet. See [TEST_REPORT.md](TEST_REPORT.md). The Code0 tasks are in [CODE0_TASKS.md](CODE0_TASKS.md).
