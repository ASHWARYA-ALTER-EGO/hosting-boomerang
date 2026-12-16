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
