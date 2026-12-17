# Style direction prompt

Paste everything below the line into an LLM. It asks for *directions*, not code.

---

You are a senior product designer. I need three distinct visual directions for a
developer tool, and then your recommendation. Do not write code.

## The product

**Boomerang**, tagline: *failed events come back, duplicates don't.*

When an app is down, webhook events like "payment completed" get lost. Retrying
fixes that but creates a worse risk: charging the same customer twice. Boomerang
stores every event, retries safely with exponential backoff, and proves whether
a retry ever charged twice.

The central screen is a **metro map**. Each payment is a journey between three
stations: Sender → Boomerang → Receiver. Every retry adds a stop on a detour
loop. A failed event waits in a depot. When duplicate protection is on, a second
train is turned away at a gate; when off, a second fare is charged and the total
ticks up in red. Everything drawn comes from real stored data, never simulated.

## Who sees it

A technical evaluator reviewing an internship take-home in about ten minutes,
probably on a laptop, possibly on a phone. They are judging engineering
judgement, not decoration. They will be suspicious of anything that looks
generated or templated.

## Hard constraints

- Light background. No dark mode.
- Red and green reserved **exclusively** for failure and success. They may not
  appear decoratively anywhere else.
- Status must be readable without colour: every state needs a word and a shape
  too. Assume a colour-blind reader.
- Flat. No gradients, glows, drop shadows, or boxes nested inside boxes.
- Thin rules instead of cards and borders wherever possible.
- A monospace face for ids, amounts and HTTP statuses; a distinctive sans for
  everything else.
- Dense with real data. Numbers are the content; chrome is not.
- Must hold up at 390px, 768px and 1440px.

## What I want from you

Give me **three** directions. Make them genuinely different in their underlying
idea, not three palettes of the same layout. For each:

1. **The idea in one sentence.** What is the organising metaphor, and why does
   it suit a tool about proof and duplicate safety?
2. **Palette.** 4 to 6 colours with hex values and a stated role for each. Name
   the exact red and green and say where they are forbidden.
3. **Typography.** Two specific typefaces available on Google Fonts, with
   weights, and the rule for when each is used. Say what makes the pairing
   distinctive rather than defaulting to Inter.
4. **The line and the stations.** How the metro line, stops, ghost stops and
   the depot should actually look in this direction.
5. **Motion.** What moves, what must never move, and what happens under
   `prefers-reduced-motion`.
6. **The one detail** a reviewer would remember and describe to a colleague.
7. **Why it could fail.** The honest risk of this direction.

Then state which you would ship and why, in no more than 150 words.

## Avoid

Do not propose: generic SaaS dashboard look, dark terminal aesthetic, neon or
cyberpunk, glassmorphism, purple-blue gradients, Inter + a generic mono,
emoji as status icons, or anything resembling a crypto landing page. If a
direction could belong to any product, it is wrong.

Favour references with real craft: transit wayfinding systems, printed railway
timetables, ledger and accounting stationery, scientific instrument panels,
Swiss information design. Say which reference you are drawing on and what you are taking
from it.
