# Reference image prompts

Paste the **shared preamble**, then one screen block. Ask for a flat vector UI
mockup, not a photo or 3D render.

Numbers in these prompts are taken from a real proof run on 16 Dec 2026, so a
generated mockup can be compared against the running app.

---

## Shared preamble (always include)

> Design a flat vector UI mockup for **Boomerang**, a webhook delivery tool.
>
> What it does: it stores every incoming event, retries failed deliveries with
> exponential backoff, and proves whether those retries ever caused the same
> payment to be charged twice.
>
> **Critical, do not get this wrong:** Boomerang guarantees *at-least-once*
> delivery, never exactly-once. The duplicate check is performed by the
> **receiving application**, not by Boomerang. Any gate, id check or
> "duplicate blocked" marker must be drawn **at the receiver**, labelled as the
> receiver's check. Never place it inside Boomerang, and never imply Boomerang
> prevents duplicates by itself.
>
> Design system, follow exactly:
> - Background `#FAF9F5` paper. Text `#182A36` ink.
> - `#087F78` transit teal for routes and active controls.
> - `#75818A` slate for labels and hairlines.
> - `#187A45` green **only** for success. `#C62828` red **only** for failure or
>   a duplicate charge. Never decorative.
> - **Barlow Semi Condensed** for headings and UI. **IBM Plex Mono** for event
>   ids, amounts, HTTP codes, times and delays.
> - Flat: no gradients, glows, shadows, or cards inside cards. 1px hairlines
>   separate sections.
> - Every status shows an icon **and** a word. Never colour alone.
> - Spacing scale 4, 8, 12, 16, 24, 32, 48.
> - Dense with real data. The numbers are the content.
>
> Render at 1440px wide unless told otherwise. Never use lorem ipsum.

---

## 1. Delivery Proof — THE hero screen

Design this one first. It is the whole argument.

> A report screen titled "Proof run", with a one-line explanation: "Clears the
> ledger, runs four delivery scenarios against the real backend, then counts
> the business effects actually stored."
>
> A green chip reads "✓ 4 of 4 scenarios passed". A quiet "Download report"
> text link sits to the right, not a button.
>
> A table, columns: Scenario, Idempotent, Expected, Charged, Attempts, Result.
> Rows, using exactly these values:
> 1. "Healthy receiver" — ON — ₹500 — ₹500 — 1 — green ✓ Pass
> 2. "Receiver rejects (4xx)" — ON — ₹0 — ₹0 — 1 — green ✓ Pass
> 3. "Reply lost, receiver idempotent" — ON — ₹500 — ₹500 — **2** — ✓ Pass
> 4. "Reply lost, receiver NOT idempotent" — OFF — ₹1,000 — ₹1,000 — **2** — ✓ Pass
>
> Each scenario name has a small slate sub-line explaining it, e.g. "Two
> deliveries, but the receiver refuses the second, so one charge."
>
> **Make rows 3 and 4 visually rhyme**, because they differ only in the
> Idempotent column: same mode, same 2 attempts, double the money. Draw the eye
> to that contrast — it is the point of the product. Row 4's ₹1,000 in red.

---

## 2. The duplicate explainer

A teaching graphic, not a screen. This is what you show first in a demo.

> One sheet, two stacked rows, identical layout so only the outcome differs.
>
> Each row is a short metro line: Sender → Boomerang (rounded pill) → Receiver.
> A small hatched gate sits **at the receiver**, labelled "Receiver checks
> event id".
>
> **Row A — receiver is idempotent.** Two trains travel the line. The first
> reaches the receiver and a green tick appears. The second is stopped at the
> receiver's gate with a red-outlined chip "Already processed — no second
> charge". Caption: "2 delivery attempts · 1 charge · ₹500".
>
> **Row B — receiver is not idempotent.** The same two trains both reach the
> receiver. A red chip reads "Charged again: +₹500". Caption in red:
> "2 delivery attempts · 2 charges · ₹1,000".
>
> Above both, one line of explanation: "The reply was lost, so Boomerang could
> not know the first delivery succeeded. It retried, correctly."
>
> Pale green tint behind row A's heading, pale red behind row B's.

---

## 3. Event Explorer — the main working screen

> A three-part working screen.
>
> Top: headline as a sentence, "Payment ₹500 delivered after 4 retries." with
> "after 4 retries." highlighted in pale green. To its right a metadata row of
> small uppercase slate labels over monospace values: EVENT ID `evt_9f3a2b7c`,
> ORDER ID `ORD-1001`, EXPECTED `₹500`, CHARGED `₹500`, DUPLICATES `0`.
>
> Middle, split in two. **Left (55%)**: a compact metro map — Sender (hollow
> circle, sublabel "Payment service") → teal line → Boomerang (pill, sublabel
> "Capture · Retry · Replay") → line → hatched gate labelled "Receiver checks
> id" → Receiver (solid green circle, white tick, sublabel "Your app"). A
> dashed grey detour below carries four small hollow stops labelled
> "Retry 1 +1s", "Retry 2 +2s", "Retry 3 +3s", "Retry 4 +4s" in monospace.
> **Right (45%)**: the "Expected against charged" table with a slate note
> explaining that a business effect is one row the receiver stored.
>
> Bottom: an event list on the left and, on the right, a vertical journey
> timeline with one node per attempt, times and HTTP codes in monospace.
>
> The map must not dominate. It explains the data; it is not the product.

---

## 4. Simulation Lab — the controls

> A control strip and form for provoking failures.
>
> A segmented control labelled "Receiver mode" with five options: Healthy,
> Offline, Slow, Rejects, Reply Lost. "Reply Lost" is selected and filled teal.
> Below it a slate line: "Does the work, then drops the reply."
>
> On the right, "Duplicate protection" with a green toggle switch set to ON and
> a monospace "ON". Beneath, a slate note: "The receiver stores a dedupe key
> and refuses the same work twice."
>
> Below, a form: Type (select, `payment.completed`), Event ID (monospace, with
> a small "New" button), Order ID, Amount. A dark pill button "Send event".
> Under the id field a hint: "Send the same id twice to see deduplication."
>
> To the right, three quiet outline buttons: "Storm 50 sends",
> "Storm 50 deliveries", "Reset". A monospace result line reads
> "1 charged, 49 turned away".

---

## 5. Depot and failure states

> A sheet of four small states, stacked, each one short metro line with a label
> chip on the left.
>
> A. **Delivered first time** — straight line, green tick, no detour.
> B. **Retried then delivered** — dashed detour with two stops "R1 +2s",
>    "R2 +4s", then a green tick.
> C. **Waiting in the depot** — line stops after Boomerang and runs dashed into
>    a depot building icon labelled "Depot — 1 event waiting". A small dashed
>    circle with "in 6s" shows the next scheduled attempt.
> D. **Rejected, not retried** — line ends at a red cross at the receiver, with
>    "HTTP 400 · final, no retry · nothing charged".
>
> State C must make clear the next attempt has **not happened yet**: dashed
> outline and a countdown, never a solid completed stop.

---

## 6. Mobile, 390px

> The Event Explorer on a phone, 390px wide.
>
> The map turns **vertical**: Sender at top, Boomerang below, Receiver at the
> bottom, retry stops on a dashed branch to the right with labels beside each
> stop, not beneath. The headline wraps to two lines. Metadata collapses to
> three columns: Expected, Charged, Duplicates. Receiver mode and the
> protection toggle stack full width. The attempt table collapses to
> "Attempts (5) ›".
>
> Touch targets at least 44px. Status bar at 9:41.

---

## 7. Architecture diagram — for the README

Not a UI mockup. A technical diagram, same palette and type.

> A system diagram on paper background.
>
> Left: "Browser — Cloudflare Pages" box. An arrow labelled "REST, polls every
> 1s" points right to a large rounded container labelled "Railway, one
> instance" holding three stacked boxes: "Express API", "Delivery worker
> (claims one due event, leased)", and "Receiver simulator".
>
> A curved arrow from the worker to the receiver simulator, labelled
> "HTTP POST /receiver/webhook — real network call over 127.0.0.1".
>
> From the container, an arrow down to a cylinder labelled "MongoDB" listing
> four collections: events, attempts, effects, settings. Mark `events.eventId`
> and `effects.dedupeKey` as "unique index".
>
> Annotate the receiver simulator box: "Idempotency is enforced here, by the
> receiver, using a unique index on dedupeKey."
>
> Add a small legend: "Boomerang guarantees at-least-once delivery. Exactly-once
> is not claimed."
