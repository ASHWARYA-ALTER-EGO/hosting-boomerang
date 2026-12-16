# Reference image prompts

One prompt per screen. Paste the **shared preamble** first, then one block.
Ask for a flat vector UI mockup, not a photo and not a 3D render.

---

## Shared preamble (always include)

> Design a flat vector UI mockup for **Boomerang**, a webhook delivery tool
> that retries failed events and proves retries never charge twice.
>
> Strict design system, follow exactly:
> - Background `#FAF9F5` (paper). Primary text `#182A36` (ink).
> - Accent `#087F78` (transit teal) for routes and active controls.
> - Secondary `#75818A` (slate) for labels and rules.
> - `#187A45` green **only** for success. `#C62828` red **only** for failure
>   or a duplicate charge. These two colours appear nowhere decoratively.
> - Headings and UI in **Barlow Semi Condensed**. Event ids, amounts, HTTP
>   codes, times and delays in **IBM Plex Mono**.
> - Flat only: no gradients, no glow, no drop shadows, no cards inside cards.
>   Separate sections with 1px hairlines, not boxes.
> - Every status shows an icon **and** a word, never colour alone.
> - Spacing scale 4, 8, 12, 16, 24, 32, 48.
> - The visual metaphor is **transit wayfinding**: a metro line where each
>   payment is a journey between Sender, Boomerang and Receiver.
>
> Render crisp UI at 1440px wide unless told otherwise. Use realistic data,
> never lorem ipsum.

---

## 1. Landing / empty state

> The dashboard before any event exists.
>
> Header: tram icon in a teal rounded square, "Boomerang" wordmark, tagline
> "Failed events come back, duplicates don't." Right side: "Sample data" button.
>
> Centre: an empty metro line, Sender — Boomerang — Receiver, drawn in pale
> grey to show the route exists but nothing has travelled it. Beneath it, one
> line: "No journeys yet. Send a payment to begin."
>
> Below: the send form (Type, Event ID with a New button, Order ID, Amount) and
> a primary dark pill button "Send event".
>
> Make the emptiness feel deliberate and calm, like an out-of-hours station.

---

## 2. Main dashboard, happy path

> Headline as a sentence: "Payment ₹500 delivered after 3 retries." with
> "after 3 retries." highlighted in a pale green block.
>
> To its right, a metadata row with small uppercase slate labels and monospace
> values: EVENT ID `evt_9f3a2b7c`, ORDER ID `ORD-1001`, EXPECTED `₹500`,
> CHARGED `₹500`, DUPLICATES `0`.
>
> The map: Sender (hollow circle, sublabel "Payment service") — a teal line —
> Boomerang (rounded pill, sublabel "Capture · Retry · Replay") — teal line —
> a hatched gate glyph — Receiver (solid green circle with a white tick,
> sublabel "Your app").
>
> A dashed grey detour drops below the line between Boomerang and the gate,
> carrying three small hollow stops labelled "Retry 1 +2s", "Retry 2 +4s",
> "Retry 3 +8s" in monospace.
>
> Below: a segmented control "Receiver mode" with Healthy / Offline / Slow /
> Rejects / Reply Lost, Healthy filled teal. Right: "Duplicate protection"
> with a green toggle switched ON.
>
> Then an attempts table: #, Time (IST), Result, HTTP, Delay, Note.

---

## 3. Delivery states

> One sheet, four stacked rows, each a small metro line with a label chip left.
>
> A. **Success (1 attempt)** — straight line, green tick receiver, no detour.
> B. **Failed with retries, then delivered** — dashed detour with stops R1 +2s
>    and R2 +4s, a red cross node before the receiver, then a green tick.
> C. **Waiting in depot** — the line stops after Boomerang and runs dashed into
>    a depot building icon labelled "Depot — 1 event waiting".
> D. **Rejected** — line ends at a red cross with "No retry: 400".
>
> Keep all four rows on one baseline grid so they read as a comparison.

---

## 4. Duplicate protection, on versus off

> The sheet that explains the whole product. Two stacked comparisons.
>
> A. **Protection ON — second event blocked.** A metro line where a second
>    train is stopped at a hatched gate before the receiver. A red-outlined
>    annotation chip reads "BLOCKED · DUPLICATE — no second charge". Receiver
>    still shows one green tick. Caption: "Charged total: ₹500."
>
> B. **Protection OFF — second event charged.** The same line with the gate
>    open, both trains reaching the receiver. A red annotation chip reads
>    "2nd charge: +₹500". Caption in red: "Charged total: ₹1,000."
>
> Use a pale green tint behind A's heading and a pale red tint behind B's.
> The two rows must be identical in layout so only the outcome differs.

---

## 5. Event details

> Two columns under a heading "Event Journey" and a monospace id.
>
> Left: a definition list with hairline rules — Order ID, Type, Amount,
> Final status (green "Delivered ✓"), Attempts, Duplicates.
>
> Right: "Journey timeline", a vertical line of four nodes top to bottom.
> Node 1 red cross "Attempt 1 · 14:32:10 · HTTP 500 · Internal Server Error".
> Nodes 2 and 3 hollow grey "Retrying · next in 2s" and "next in 4s".
> Node 4 green tick "Attempt 4 · 14:32:24 · HTTP 200 · OK (143 ms)".
>
> Times and codes monospace, descriptions in the sans.

---

## 6. Mobile, 390px

> The same dashboard on a phone. The map turns **vertical**: Sender at the
> top, Boomerang below it, Receiver at the bottom, with retry stops on a
> dashed branch to the right, labels beside each stop rather than beneath.
>
> The headline wraps to two lines. The metadata row becomes three columns:
> Expected, Charged, Duplicates. Receiver mode and protection stack as full
> width rows. Attempts collapse to an expandable "Attempts (4) ›".
>
> Touch targets at least 44px. Show a realistic status bar at 9:41.

---

## 7. Proof run report

> A one-page report produced by pressing "Run proof". A heading "Proof run",
> a timestamp, and a pass/fail summary chip.
>
> A table with columns: Scenario, Protection, Expected charge, Actual charge,
> Attempts, Result. Eight rows covering healthy, offline then recover, offline
> throughout, rejects, slow, reply lost ON, reply lost OFF, duplicate id.
> Result column uses a green tick "Pass" or a red cross "Fail" with the word.
>
> One row must honestly show a failure, to prove the report is not decorative.
> Bottom right: a quiet "Download report" link, not a button.

---

## 8. Component sheet

> A design-system reference sheet, four labelled groups on hairline-separated
> panels.
>
> **Stations**: Sender hollow circle, Boomerang pill, Receiver green tick,
> Depot building icon.
> **Status markers**: Delivered, Failed, Retrying, Blocked — each an icon plus
> its word.
> **Line types**: main route solid teal, retry detour dashed grey, queue dotted,
> duplicate gate hatched.
> **Spacing scale**: stacked bars showing 4, 8, 12, 16, 24, 32, 48px.
>
> Label every element with its name and its meaning in one short phrase.
