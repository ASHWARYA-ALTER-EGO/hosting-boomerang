# Boomerang

**Failed events come back. Duplicates don't.**

**Try it live: https://hosting-boomerang-production.up.railway.app** (no login needed)

**Demo videos:** [Demo video 1](https://www.youtube.com/watch?v=81in1AyrXZs) · [Demo video 2](https://www.youtube.com/watch?v=ZiAoobwcpzw)

I'm Ashwarya Pradhan, a student at Manipal University Jaipur. Boomerang is the project I built for the Frigga Cloud Labs Software Developer Intern assessment, using the MERN stack.

![The home page: a letter leaves the shop, is refused at the server, and comes back](docs/screenshots/00-landing.jpg)

## What problem does it solve?

When someone pays in an online shop, the payment company sends a message to the shop's server to say so. Two things often go wrong:

- **The server is down or slow** at that moment. The message is lost and the order never happens.
- **The server does the work but its reply gets lost.** The sender thinks it failed and sends the message again, so the customer is charged twice.

Boomerang sits in the middle. It saves every message first, delivers it, and if delivery fails it waits and tries again. Every try carries the same ID, so the receiving side can tell a retry from a brand new payment and act only once.

I'm also clear about what it doesn't do: no system can guarantee a message arrives exactly once. Boomerang guarantees it arrives at least once, and gives the receiver what it needs to ignore repeats. [docs/DECISIONS.md](docs/DECISIONS.md) explains why.

## What you can do with it

- Get your own private address in one click, with no signup.
- Send test payments and watch them travel from your system, through Boomerang, to a destination.
- Break the destination on purpose (server down, network drops, very slow, refuses everything) and watch Boomerang retry.
- Cancel a payment halfway, or replay one that gave up.
- Point it at your own server and see its real replies.
- Run a proof page that tests six real-life situations and shows the results.

Every payment on the page is a real stored record and every try is a real request. Nothing is pretend.

## Walkthrough

**1. An outage and the recovery.** On the Relay page pick *Server down* and press *Send 5 at once*. The payments wait for their retry. Switch to *Working* and they go through.

![Five payments waiting to retry while the receiver is down](docs/screenshots/01-relay-outage.jpg)

**2. The double charge.** Pick *Network drops* and untick *Receiver ignores repeats*. The receiver does the work, the reply is lost, Boomerang retries, and the page says a customer was charged twice. Tick the box again and the second request is ignored.

![A customer charged twice when the receiver does not check IDs](docs/screenshots/02-double-charge.jpg)

**3. Your own server.** Choose *My own URL*, save your address and send a test event. You see your server's real status code and reply.

**4. The proof page.** Six scenarios, each on a fresh receiver, with the recorded numbers next to the expected ones.

![The proof page: six of six scenarios pass](docs/screenshots/03-proof.jpg)

## Technologies

This is a MERN project:

- **MongoDB** with Mongoose stores endpoints, events and every delivery attempt.
- **Express** (on **Node**) runs the API and the background worker that delivers events.
- **React** with Vite and Tailwind CSS is the interface. It checks for updates once a second.
- **Zod** checks every request, and **Jest** and **Supertest** test the server.

JavaScript only, with no login, no WebSockets and no AI service inside the app.

## How it fits together

```mermaid
flowchart LR
  UI[React app] -->|asks for updates| API[Express API]
  Sender[Any sender] -->|sends an event| API
  API --> DB[(MongoDB)]
  Worker[Worker] -->|reads due events| DB
  Worker -->|signed request| Test[Built-in test receiver]
  Worker -->|signed request| Yours[Your server]
```

The API saves each event and answers straight away. A background worker then delivers it, records the result of every try, and schedules the next try if one is needed.

### Folders

```
server/   the API, the worker and the tests
  src/routes/       the API endpoints
  src/services/     the main logic: saving events, delivery, retries
  src/models/       the MongoDB data shapes
  src/middleware/   input checks and error handling
  src/worker/       the delivery worker
  tests/            the server tests
client/   the React app
  src/pages/        How it works, Relay, Proof, About
  src/components/   the map, panels and navigation
docs/     design decisions, bugs, test report, screenshots
```

### Checking input and handling errors

Every request is checked before anything happens. A bad request gets a clear 400 answer that names the field that was wrong. Every error comes back in the same shape, whether it is bad JSON, a body that is too big, an unknown address or a blocked destination. Settings are checked when the server starts, so a missing one stops it with a readable message. Private and internal addresses are refused as destinations, and sensitive actions are rate-limited.

## Run it on your computer

You need Node 24 or newer. You don't need to install MongoDB for the first option.

```bash
cd server
npm install
npm run dev:memory     # starts the API with a temporary database

cd ../client
npm install
npm run dev            # then open http://localhost:5173
```

To use your own MongoDB, copy `server/.env.example` to `server/.env`, set `MONGO_URI`, and run `npm run dev` in the server folder instead.

### Tests

```bash
cd server && npm test     # 120 tests against a real in-memory MongoDB
cd client && npm test     # 23 tests
```

[docs/TEST_REPORT.md](docs/TEST_REPORT.md) has the results and what is not covered.

## Deployment

It runs on Railway as one service, open to anyone: https://hosting-boomerang-production.up.railway.app. One Docker image builds the React app, and the same server serves both the page and the API. MongoDB is hosted separately.

## If you want to check how it works

Read these in order and run the tests as you go:

1. `server/src/services/relay.js`: how an event is saved. A unique index stops the same event being saved twice.
2. `server/src/services/delivery.js`: one delivery, and the rule for retry or give up.
3. `server/src/services/backoff.js`: how long to wait between tries.
4. `server/src/services/netGuard.js`: which destination addresses are allowed.

To see the tests are real, break something on purpose. Remove the unique index and a test fails.

## How I used AI

I built this with AI tools, Claude Code and the Code0 extension, and treated what they wrote as a draft to read, run and check. These are the Code0 tasks I did. The full notes, with the prompts and what I checked each time, are in [docs/CODE0_TASKS.md](docs/CODE0_TASKS.md).

| Task | What happened |
| --- | --- |
| Railway deploy | Code0 guided me through deploying and which settings and dependencies Railway needed. |
| Duplicate entries bug | Code0 helped me find and fix a bug where the app accepted duplicates. |
| Explaining the retry logic | Its explanation matched the code, and it pointed out that the retry delay didn't restart after a replay. |
| Fixing the replay delay | A one-line fix plus a test that fails without it. I ran the full suite and checked the test fails on the old code. |
| Correcting the jitter note | A comment and a design note described the wait wrongly. Code0 fixed both, with no logic changed. |

I also read a refactor Code0 suggested for one file and decided not to accept it.

![Code0 fixing the replay delay, with the one-line change waiting for my approval](docs/screenshots/04-code0-replay-fix.png)

The mistakes found along the way, by me, by tests, or from reading Code0's answers, are in [docs/BUGS.md](docs/BUGS.md), and the story of how the work was split is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

## Known limits

- Messages arrive at least once, not exactly once. Ignoring a repeat is the receiver's job.
- One server process runs both the API and the worker.
- The page checks for updates every second instead of using a live connection. It is simpler and a little less instant.
- Addresses are anonymous and expire after 24 hours. There are no accounts.

## More documentation

[Design decisions](docs/DECISIONS.md) · [Test report](docs/TEST_REPORT.md) · [Bugs](docs/BUGS.md) · [Demo guide](docs/DEMO.md) · [AI notes](docs/CODE0_LOG.md)
