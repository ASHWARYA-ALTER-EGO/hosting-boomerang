# Demo guide

Written so you can operate Boomerang without anyone sitting beside you.
Every button writes to the real backend and the real database. Nothing here is
a front-end simulation.

**The fastest way to see the point:** open **Proof run** and press **Run
proof**. It takes about fifteen seconds and does everything below automatically.

---

## The five-minute version

### 1. The headline case, a retry that does not charge twice

1. **Simulation Lab** → Receiver mode **Reply Lost**, Duplicate protection **ON**.
2. Press **New** for a fresh event id, then **Send event**.
3. Wait about five seconds, then open **Event Explorer**.

The receiver did the work and then dropped its reply, so Boomerang could not
tell whether the first delivery succeeded. It retried, correctly.

You should see **2 attempts** and **Charged ₹500**, with *"No duplicate
charge"*.

### 2. The same thing without an idempotent receiver

1. **Simulation Lab** → keep **Reply Lost**, switch protection to **OFF**.
2. Press **New**, then **Send event**.
3. Open **Event Explorer**.

Still **2 attempts**. Now **₹1,000 charged** and **1 duplicate**, in red.

**Nothing about the retry changed. The receiver did.** That is the entire
argument: Boomerang guarantees at-least-once delivery, and only the receiver
can turn that into exactly one charge.

---

## Every scenario

| # | What to do | What you should see |
| --- | --- | --- |
| 1 | **Healthy**, send | Delivered, 1 attempt, ₹500 charged |
| 2 | **Offline**, send, then switch to **Healthy** within ~20s | Retries while offline, then delivers. Attempts > 1 |
| 3 | **Reply Lost** + protection **ON**, send | 2 attempts, ₹500, 0 duplicates |
| 4 | **Reply Lost** + protection **OFF**, send | 2 attempts, ₹1,000, 1 duplicate |
| 5 | **Rejects**, send | Failed on attempt 1. Never retried, nothing charged |
| 6 | **Slow**, send | Attempt 1 times out, then retries |
| 7 | Send, then send **the same event id again** | Still one event stored, duplicate count 1 |
| 8 | **Storm 50 sends** / **Storm 50 deliveries** | `1 stored, 49 duplicates` and `1 charged, 49 turned away` |
| 9 | Make an event fail, then **Replay this event** | A new attempt appears. The failure stays on the record |
| 10 | **Reset demo data** (confirms first) | Everything cleared, Healthy, protection ON |

Scenarios 1 to 10 are also run automatically by `npm run verify`, which boots its
own server and checks each one. It reports **10/10**.

---

## Two things worth knowing

**An offline event gives up after 5 attempts.** If you leave the receiver on
Offline for roughly half a minute, the event exhausts its retries and is marked
**failed**, which is correct, not a bug. To recover it, select it in Event
Explorer and press **Replay this event**. The original failures stay in the
history.

**Protection is a property of the receiver, not of Boomerang.** The toggle
labelled *Duplicate protection* switches idempotency on in the **receiving
application**. Boomerang never refuses to deliver; it cannot know whether the
previous delivery was processed.

---

## If something looks wrong

- **"Backend unreachable"** in the sidebar: the API is not answering. Check
  `/health` on the API host.
- **Figures look stale:** the interface polls once a second and marks itself
  stale when a poll fails, rather than showing old numbers as current.
- **An event sits at "pending":** it is waiting for its next scheduled attempt.
  The Event Explorer map shows the countdown as a dashed stop.
