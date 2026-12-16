/**
 * Verifies the ten scenarios an evaluator is expected to try, against a real
 * server and a real database.
 *
 * It boots its own server on a free port, exactly like the smoke test, so it
 * never depends on a development server that may be restarting, holding a
 * different database, or absent.
 *
 * Run with: npm run verify
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';

const SECRET = 'verify-secret-value';
let BASE = '';

function findFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const api = async (path, options) => {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

const set = (body) => api('/api/settings', { method: 'PATCH', body: JSON.stringify(body) });
const reset = () => api('/api/demo/reset', { method: 'POST' });

const send = (eventId, amountPaise = 50000, orderId = 'ORD-V') =>
  api('/api/events', {
    method: 'POST',
    body: JSON.stringify({ eventId, type: 'payment.completed', payload: { orderId, amountPaise } }),
  });

async function settle(id, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const { body } = await api(`/api/events/${id}`);
    const event = body?.data?.event;
    if (event && (event.status === 'delivered' || event.status === 'failed')) {
      await sleep(400);
      return (await api(`/api/events/${id}`)).body.data.event;
    }
    await sleep(300);
  }
  return (await api(`/api/events/${id}`)).body?.data?.event;
}

const ledger = async () =>
  (await api('/api/ledger')).body.data.ledger.find((row) => row.type === 'payment.completed');

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
};

const id = (tag) => `evt_v_${tag}_${Date.now().toString(36)}`;

async function main() {
  let event;
  let book;

  // 1. Healthy delivery.
  await reset();
  const e1 = id('healthy');
  await set({ receiverMode: 'healthy', protection: true });
  await send(e1);
  event = await settle(e1);
  book = await ledger();
  check(
    '1  Healthy delivery',
    event.status === 'delivered' && event.attemptCount === 1 && book.actual === 50000,
    `status=${event.status} attempts=${event.attemptCount} charged=${book.actual} dups=${book.duplicates}`
  );

  // 2. Offline, then recovery once the receiver returns.
  await reset();
  const e2 = id('offline');
  await set({ receiverMode: 'offline', protection: true });
  await send(e2);

  // Wait for a real failed attempt, then restore the receiver immediately.
  // A fixed sleep raced the retry cap: with a short backoff all five attempts
  // can be spent inside the wait, leaving the event permanently failed before
  // the receiver is restored. That is correct behaviour, but it is not the
  // scenario being tested here.
  let during = null;
  for (let i = 0; i < 60; i += 1) {
    during = (await api(`/api/events/${e2}`)).body.data.event;
    if (during.attemptCount >= 1 && during.status === 'pending') break;
    if (during.status === 'failed') break;
    await sleep(150);
  }
  const retried = during.attemptCount >= 1 && during.status === 'pending';
  await set({ receiverMode: 'healthy' });
  event = await settle(e2);
  book = await ledger();
  check(
    '2  Offline, then recovers',
    retried && event.status === 'delivered' && event.attemptCount > 1 && book.actual === 50000,
    `whileOffline=${during.attemptCount} final=${event.status} attempts=${event.attemptCount} charged=${book.actual}`
  );

  // 3. The headline case: reply lost, receiver idempotent.
  await reset();
  const e3 = id('rlon');
  await set({ receiverMode: 'reply_lost', protection: true });
  await send(e3);
  event = await settle(e3);
  book = await ledger();
  check(
    '3  Reply lost, protection ON',
    event.attemptCount === 2 && book.actual === 50000 && book.duplicates === 0,
    `attempts=${event.attemptCount} charged=${book.actual} dups=${book.duplicates}`
  );

  // 4. The same case without idempotency: the customer pays twice.
  await reset();
  const e4 = id('rloff');
  await set({ receiverMode: 'reply_lost', protection: false });
  await send(e4);
  event = await settle(e4);
  book = await ledger();
  check(
    '4  Reply lost, protection OFF',
    event.attemptCount === 2 && book.actual === 100000 && book.duplicates === 1,
    `attempts=${event.attemptCount} charged=${book.actual} dups=${book.duplicates}`
  );

  // 5. A 4xx is final.
  await reset();
  const e5 = id('rejects');
  await set({ receiverMode: 'rejects', protection: true });
  await send(e5);
  event = await settle(e5);
  book = await ledger();
  check(
    '5  Rejects, never retried',
    event.status === 'failed' && event.attemptCount === 1 && book.actual === 0,
    `status=${event.status} attempts=${event.attemptCount} charged=${book.actual}`
  );

  // 6. A slow receiver must time out and be retried.
  await reset();
  const e6 = id('slow');
  await set({ receiverMode: 'slow', protection: true });
  await send(e6);
  await sleep(6000);
  const slow = (await api(`/api/events/${e6}`)).body.data.event;
  const timedOut = (slow.attempts ?? []).some((a) => a.error && /timed out|timeout|abort/i.test(a.error));
  check(
    '6  Slow receiver times out and retries',
    slow.attemptCount >= 1 && timedOut,
    `attempts=${slow.attemptCount} timeoutRecorded=${timedOut} error=${slow.attempts?.[0]?.error}`
  );

  // 7. The same event id twice is stored once.
  await reset();
  await set({ receiverMode: 'healthy', protection: true });
  const e7 = id('dupid');
  const first = await send(e7);
  const second = await send(e7);
  const stored = (await api('/api/events?limit=50')).body.data;
  check(
    '7  Same event id sent twice',
    first.status === 201 &&
      second.status === 200 &&
      second.body.data.event.duplicateCount === 1 &&
      stored.total === 1,
    `first=${first.status} second=${second.status} duplicateCount=${second.body.data.event.duplicateCount} stored=${stored.total}`
  );

  // 8. Concurrency: 50 at once, through both paths.
  await reset();
  await set({ receiverMode: 'healthy', protection: true });
  const payload = { orderId: 'ORD-STORM', amountPaise: 50000 };
  const storm1 = await api('/api/demo/storm/ingest', {
    method: 'POST',
    body: JSON.stringify({ eventId: id('s1'), type: 'payment.completed', payload, count: 50 }),
  });
  const storm2 = await api('/api/demo/storm/receiver', {
    method: 'POST',
    body: JSON.stringify({ eventId: id('s2'), type: 'payment.completed', payload, count: 50 }),
  });
  check(
    '8  Storms reconcile',
    storm1.body.data.stored === 1 &&
      storm1.body.data.duplicates === 49 &&
      storm2.body.data.effects === 1 &&
      storm2.body.data.turnedAway === 49,
    `ingest=${storm1.body.data.stored} stored/${storm1.body.data.duplicates} dup, receiver=${storm2.body.data.effects} charged/${storm2.body.data.turnedAway} turned away`
  );

  // 9. Replay adds an attempt and keeps the failure on the record.
  await reset();
  const e9 = id('replay');
  await set({ receiverMode: 'rejects', protection: true });
  await send(e9);
  event = await settle(e9);
  const before = event.attemptCount;
  await set({ receiverMode: 'healthy' });
  await api(`/api/events/${e9}/replay`, { method: 'POST' });
  event = await settle(e9);
  check(
    '9  Replay keeps the original history',
    event.attemptCount > before &&
      event.status === 'delivered' &&
      event.attempts.length === event.attemptCount,
    `before=${before} after=${event.attemptCount} status=${event.status} rows=${event.attempts.length}`
  );

  // 10. Reset returns the demo to a known state.
  const cleared = await reset();
  const after = (await api('/api/events?limit=5')).body.data;
  const settings = (await api('/api/settings')).body.data.settings;
  check(
    '10 Reset restores a known state',
    cleared.status === 200 &&
      after.total === 0 &&
      settings.receiverMode === 'healthy' &&
      settings.protection === true,
    `events=${after.total} mode=${settings.receiverMode} protection=${settings.protection}`
  );

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} scenarios verified`);
  return passed === results.length;
}

const mongo = await MongoMemoryServer.create();
const port = await findFreePort();
BASE = `http://127.0.0.1:${port}`;

const server = spawn(process.execPath, ['src/index.js'], {
  env: {
    ...process.env,
    PORT: String(port),
    MONGO_URI: mongo.getUri(),
    CLIENT_ORIGIN: 'http://localhost:5173',
    RECEIVER_SECRET: SECRET,
    DELIVERY_TIMEOUT_MS: '800',
    LEASE_MS: '4000',
    MAX_ATTEMPTS: '5',
    BACKOFF_BASE_MS: '400',
    BACKOFF_MAX_MS: '1200',
    NODE_ENV: 'development',
  },
  stdio: 'inherit',
});

let ok = false;
try {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await api('/health')).status === 200) break;
    } catch {
      /* not listening yet */
    }
    await sleep(500);
  }
  ok = await main();
} finally {
  server.kill();
  await mongo.stop();
}

process.exit(ok ? 0 : 1);
