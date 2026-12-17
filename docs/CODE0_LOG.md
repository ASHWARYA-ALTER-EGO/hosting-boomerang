# AI usage log

> **This file is written by me, not by the AI.**
>
> Below are the real moments from building Boomerang that are worth recording.
> The headings and the factual anchors are accurate, they come from the git
> history and the session. The reflections marked **[fill in]** are mine to
> write, in my own words, and are deliberately left blank until I do.

**Tools used:** Claude Code as the coding agent. The Code0 extension tasks are listed in [CODE0_TASKS.md](CODE0_TASKS.md), with results to be filled in once they are run.

---

## How I worked

**[fill in: 3 or 4 sentences.]** How did you actually use the AI? Did you ask for
whole features, or small pieces you checked one at a time? What did you do when
you did not understand the code it produced? What was your rule for accepting
something into the repository?

---

## 1. The first commit went into the wrong repository

**What happened.** The project folder had no `.git`. A `git commit` run from
inside it walked up the directory tree and found the repository at
`C:\Users\Hp`, the home directory, which already had 19 unrelated files
staged, including AppData checkpoints and an unrelated submodule. The commit
swept in 21 files.

**How it was found.** By reading the commit's file list instead of trusting
that it had worked.

**How it was fixed.** `git update-ref -d HEAD` removed the commit, the two
project files were unstaged, and the home repository was verified back at its
original 19 staged entries with no commits. Then `git init -b main` in the
right folder.

**The rule that came out of it.** Run `git rev-parse --show-toplevel` before a
first commit. Recorded as bug 1 in [BUGS.md](BUGS.md).

**[fill in]** What did this change about how much you check AI output?

---

## 2. Code0 reported "not connected" for three different reasons

The panel showed one error message; the cause changed three times. First a
stale `PATH` in VS Code, fixed by restarting it. Then the panel claimed Claude
Code was "too old", but `claude update` reported `2.1.348 is already latest`,
so that diagnosis was simply wrong. The real cause was the empty repository
from item 1; the error cleared once a real repository existed.

The panel also advised `npm install -g @anthropic-ai/claude-code`, which would
have installed a second, conflicting copy. That advice was not followed.

**[fill in]** What did you learn about trusting a tool's own diagnosis of its
own failure?

---

## 3. Two things I was told were broken, that were not

Twice the AI reported a bug in the interface that did not exist:

- It claimed the train marker was drawn on top of the first retry stop. The DOM
  showed the marker at the depot and the five stops at their correct positions.
  A cropped screenshot had misled it.
- It called a blank screenshot a crash. The DOM contained
  `Payment ₹500 / evt_9f3a2b7c · ORD-1001 / STATUS ✓ Delivered`. The screenshot
  had caught a repaint mid-frame.

Both were corrected by inspecting the DOM rather than the picture.

**[fill in]** How did this change how you verify a UI bug before fixing it?

---

## 4. A critique I had to evaluate rather than obey

An AI review of the project argued, among other things, that the design
implied Boomerang enforces idempotency, when idempotency must be enforced by
the receiving application.

Checking the code showed `dedupeKey` appears only in `receiver/index.js` and
the `Effect` model, the worker never writes an effect, so the architecture
was already correct. But the *diagram* placed the gate on Boomerang's track,
which did imply the wrong thing. The label was changed to "Receiver checks id".

The same critique claimed scheduled retries were drawn as completed attempts.
That was not true of the running app; a test named *"shows the next attempt as
a ghost stop with a countdown"* already asserted the opposite.

**[fill in]** Which parts of that critique did you accept, which did you reject,
and how did you decide? This is the most useful entry in this log, an
evaluator wants to see you judging AI output, not following it.

---

## 5. A failing test that was not about the code

`npm run smoke` reported a duplicate charge in a scenario that had passed
before. The cause was a hardcoded port: a development server already held
4555, so the spawned server never bound and every request reached a different
process with a different database. The script now asks the OS for a free port.
Recorded as bug 6 in [BUGS.md](BUGS.md).

**[fill in]** What is your first question now when a test fails?

---

## What I would not have learned without building it

**[fill in: the most important section.]** Name two or three things you
understand now that you did not before, for example why a read-then-write
duplicate check is unsafe under concurrency, why a lease has to outlast a
delivery timeout, or why exactly-once delivery is not achievable. Explain each
in your own words, the way you would in an interview. If you cannot explain it
without looking at the code, it is not ready to be in this list.

---

## Where the AI was wrong or unhelpful

**[fill in]** Be specific and honest. Items 1, 3 and 5 above are real examples
you can draw on. An evaluator trusts a log that admits failure far more than
one that reads like an advertisement.

---

## Factual record of the build (added from the real history)

This part states what happened, taken from the commit history and the working sessions. It is not a reflection. The reflections above stay mine to write.

**Tools.** Code0 in VS Code, with Claude Code as the agent, for the whole build. Two design skills, `design-taste-frontend` and `ui-ux-pro-max`, were installed by me from their public repositories and read by the agent late in the build. Their bundled scripts were not run.

**What the AI did, and what I decided.**
- I set the brief, the mandated stack, and the rules: small commits, no new dependency without asking, never invent data or results, I enter all secrets myself.
- The agent wrote the server and client code in small steps with tests, and I reviewed it. I chose the direction for the relay (private endpoint per visitor, bring your own URL, cancel, replay) after rejecting the first version as a sealed demo.
- I rejected the first interface twice: once for being plain and unexplained (no story, jargon like "signing secret" and "idempotency", a map too small to read), and once when the agent used a dark hero. The redesign follows my instructions: light design kept, How it works first, Send, map and Destination side by side, plain wording.

**Real mistakes the AI made, found by testing or by me.**
- `replayOffset` was written but never declared on the Mongoose schema, so replays gave up after one attempt. Found by a new failing test, recorded as bug 9.
- An empty `{}` body crashed delivery because Mongoose removes empty objects. Recorded as bug 10.
- The map's text was drawn at about 7px once scaled to the page, so it looked missing. Found when I said most of the text was not visible.
- A test of mine sent three events to three destinations in a row and got one result, because the destination is read at delivery time. The behaviour was right, the test was wrong.

**What was checked by running it.** 119 server tests and 17 client tests pass. The proof run, cancel, replay, the power cut and the double-charge case were each driven through the real interface in a browser. Two example URLs were delivered to over the real internet. See [TEST_REPORT.md](TEST_REPORT.md).

**Safety limits I set.** The agent was not allowed to run `npx skills add` or any install of third-party code for me, so I ran those commands myself.
