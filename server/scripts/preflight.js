/**
 * Production preflight.
 *
 * Starts the server exactly as a host would — NODE_ENV=production, a real
 * PORT, a strict CLIENT_ORIGIN — and checks the things that only break once
 * deployed: CORS, security headers, the error shape, and whether a pending
 * event survives a restart.
 *
 * Run with: npm run preflight
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';

const ORIGIN = 'https://boomerang.pages.dev';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
};

function freePort() {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

const mongo = await MongoMemoryServer.create();
const port = await freePort();
const base = `http://127.0.0.1:${port}`;

const env = (extra = {}) => ({
  ...process.env,
  NODE_ENV: 'production',
  PORT: String(port),
  MONGO_URI: mongo.getUri(),
  CLIENT_ORIGIN: ORIGIN,
  RECEIVER_SECRET: 'preflight-secret-value',
  DELIVERY_TIMEOUT_MS: '3000',
  LEASE_MS: '10000',
  MAX_ATTEMPTS: '5',
  BACKOFF_BASE_MS: '800',
  BACKOFF_MAX_MS: '4000',
  ...extra,
});

const start = () => spawn(process.execPath, ['src/index.js'], { env: env(), stdio: 'inherit' });

async function waitUp() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${base}/health`)).ok) return true;
    } catch {
      /* not listening yet */
    }
    await sleep(500);
  }
  return false;
}

const json = async (path, options) => (await fetch(`${base}${path}`, options)).json();
const patch = (body) =>
  fetch(`${base}/api/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const sendEvent = (eventId, orderId) =>
  fetch(`${base}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventId,
      type: 'payment.completed',
      payload: { orderId, amountPaise: 50000 },
    }),
  });

let server = start();
let ok = false;

try {
  check('Server starts in production mode', await waitUp(), `NODE_ENV=production on port ${port}`);

  const health = (await json('/health')).data;
  check(
    'Health endpoint reports a connected database',
    health.status === 'ok' && health.db === 'connected',
    `status=${health.status} db=${health.db}`
  );

  const allowed = await fetch(`${base}/api/settings`, { headers: { Origin: ORIGIN } });
  const foreign = await fetch(`${base}/api/settings`, {
    headers: { Origin: 'https://evil.example.com' },
  });
  const allowHeader = allowed.headers.get('access-control-allow-origin');
  const foreignHeader = foreign.headers.get('access-control-allow-origin');
  // The vulnerability to rule out is origin reflection: a server that echoes
  // whatever Origin it was sent allows any site to read the response. With a
  // fixed origin the header is constant, so a foreign caller is given a value
  // that does not match itself and the browser refuses to hand over the body.
  check(
    'CORS never reflects the caller back, so only the configured origin can read responses',
    allowHeader === ORIGIN && foreignHeader === ORIGIN,
    `configured=${allowHeader} returnedToForeignCaller=${foreignHeader ?? '(none)'} (constant, not reflected)`
  );

  check(
    'Security headers are set and the framework is not advertised',
    allowed.headers.get('x-content-type-options') === 'nosniff' &&
      !allowed.headers.get('x-powered-by'),
    `nosniff=${allowed.headers.get('x-content-type-options')} x-powered-by=${allowed.headers.get('x-powered-by') ?? '(hidden)'}`
  );

  await patch({ receiverMode: 'healthy', protection: true });
  await sendEvent('evt_preflight_1', 'ORD-P1');
  let delivered = null;
  for (let i = 0; i < 40; i += 1) {
    const event = (await json('/api/events/evt_preflight_1')).data.event;
    if (event.status === 'delivered' || event.status === 'failed') {
      delivered = event;
      break;
    }
    await sleep(400);
  }
  check(
    'A delivery completes end to end in production mode',
    delivered?.status === 'delivered',
    `status=${delivered?.status} attempts=${delivered?.attemptCount}`
  );

  const missing = await fetch(`${base}/api/events/does_not_exist`);
  const body = await missing.json();
  const leaks = JSON.stringify(body).toLowerCase();
  check(
    'Errors use the standard shape and leak no internals',
    missing.status === 404 &&
      body.error?.code === 'EVENT_NOT_FOUND' &&
      !leaks.includes('stack') &&
      !leaks.includes('mongo'),
    `status=${missing.status} code=${body.error?.code}`
  );

  // The real test: a scheduled retry must survive the process dying.
  await patch({ receiverMode: 'offline' });
  await sendEvent('evt_restart_1', 'ORD-R1');
  await sleep(2500);
  const before = (await json('/api/events/evt_restart_1')).data.event;

  server.kill();
  await sleep(1500);
  server = start();
  await waitUp();
  await patch({ receiverMode: 'healthy' });

  let after = null;
  for (let i = 0; i < 60; i += 1) {
    after = (await json('/api/events/evt_restart_1')).data.event;
    if (after.status === 'delivered' || after.status === 'failed') break;
    await sleep(500);
  }
  check(
    'A pending retry survives a restart and is delivered',
    before.status !== 'delivered' &&
      after?.status === 'delivered' &&
      after.attempts.length === after.attemptCount,
    `before=${before.status}/${before.attemptCount} after=${after?.status}/${after?.attemptCount} rows=${after?.attempts.length}`
  );

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed}/${results.length} preflight checks passed`);
  ok = passed === results.length;
} finally {
  server.kill();
  await sleep(500);
  await mongo.stop();
}

process.exit(ok ? 0 : 1);
