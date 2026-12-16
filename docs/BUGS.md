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

## Bug 6 — a hardcoded port made the smoke test report a failure that was not real

**Found:** 16 December 2026, while gathering output for the test report.

**Symptom.** `npm run smoke` reported:

```
FAIL  reply lost with protection on charges once — attempts=2 duplicates=1
4/5 smoke checks passed
```

The same check had passed before, and nothing in the delivery path had
changed. The obvious reading was a regression in duplicate protection.

**Cause.** `scripts/smoke.js` hardcoded `const PORT = 4555`. A development
server started earlier was already listening on 4555. The server the smoke
script spawned therefore failed to bind, and every HTTP request in the script
reached the *other* process, which had a different in-memory database holding
leftovers from an earlier proof run — including a deliberate duplicate.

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
about the code it names — the first question is whether the test measured what
it claims to measure. A fixed port is a shared global: it makes a test depend
on what else happens to be running, which is exactly the hidden coupling the
rest of this project avoids by giving every test its own database.
