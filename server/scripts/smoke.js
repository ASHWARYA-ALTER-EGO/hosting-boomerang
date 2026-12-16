/**
 * End-to-end smoke test: boots the real server against a temporary database
 * and drives it over HTTP exactly as a browser would.
 *
 * Run with: npm run smoke
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';

const SECRET = 'smoke-secret-value';

/**
 * Asks the operating system for a free port instead of hardcoding one.
 *
 * A fixed port silently ruins this test: if anything else already holds it,
 * the server we spawn cannot bind, and every request below reaches the other
 * process and its different database. The run then reports failures that have
 * nothing to do with the code. Letting the OS choose makes that impossible.
 */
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

let BASE = '';

const api = async (path, options) => {
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDelivery(eventId, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { body } = await api(`/api/events/${eventId}`);
    const status = body?.data?.event?.status;
    if (status === 'delivered' || status === 'failed') return body.data.event;
    await sleep(300);
  }
  throw new Error(`Timed out waiting for ${eventId}`);
}

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function main() {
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
      DELIVERY_TIMEOUT_MS: '1000',
      LEASE_MS: '5000',
      BACKOFF_BASE_MS: '300',
      BACKOFF_MAX_MS: '1000',
      NODE_ENV: 'development',
    },
    stdio: 'inherit',
  });

  try {
    for (let i = 0; i < 40; i += 1) {
      try {
        const { status } = await api('/health');
        if (status === 200) break;
      } catch {
        // not up yet
      }
      await sleep(250);
    }

    // Scenario 1: healthy
    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ receiverMode: 'healthy', protection: true }) });
    const id1 = `evt_healthy_${Date.now().toString(36)}`;
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventId: id1, type: 'payment.completed', payload: { orderId: 'O1', amountPaise: 50000 } }),
    });
    const healthy = await waitForDelivery(id1);
    check('healthy delivers in one attempt', healthy.status === 'delivered' && healthy.attemptCount === 1,
      `status=${healthy.status} attempts=${healthy.attemptCount}`);

    // Scenario 4: rejects, no retry
    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ receiverMode: 'rejects' }) });
    const id2 = `evt_reject_${Date.now().toString(36)}`;
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventId: id2, type: 'payment.completed', payload: { orderId: 'O2', amountPaise: 50000 } }),
    });
    const rejected = await waitForDelivery(id2);
    check('rejects fails without retrying', rejected.status === 'failed' && rejected.attemptCount === 1,
      `status=${rejected.status} attempts=${rejected.attemptCount}`);

    // Scenario 6: reply lost with protection ON
    await api('/api/settings', { method: 'PATCH', body: JSON.stringify({ receiverMode: 'reply_lost', protection: true }) });
    const id3 = `evt_lost_on_${Date.now().toString(36)}`;
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventId: id3, type: 'payment.completed', payload: { orderId: 'O3', amountPaise: 50000 } }),
    });
    const lostOn = await waitForDelivery(id3);
    const ledgerOn = await api('/api/ledger');
    const payRow = ledgerOn.body.data.ledger.find((r) => r.type === 'payment.completed');
    check('reply lost with protection on charges once', lostOn.attemptCount === 2 && payRow.duplicates === 0,
      `attempts=${lostOn.attemptCount} duplicates=${payRow.duplicates}`);

    // Scenario 8: same id twice
    const dup = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventId: id1, type: 'payment.completed', payload: { orderId: 'O1', amountPaise: 50000 } }),
    });
    check('same eventId returns 200 with duplicateCount 1',
      dup.status === 200 && dup.body.data.event.duplicateCount === 1,
      `status=${dup.status} duplicateCount=${dup.body.data.event.duplicateCount}`);

    // Scenario 10: bad input
    const bad = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventId: 'evt_bad', type: 'payment.completed', payload: { orderId: 'O', amountPaise: -500 } }),
    });
    check('negative amount rejected with 400', bad.status === 400, `status=${bad.status} code=${bad.body?.error?.code}`);

    const failures = results.filter((r) => !r.pass);
    console.log(`\n${results.length - failures.length}/${results.length} smoke checks passed`);
    process.exitCode = failures.length === 0 ? 0 : 1;
  } finally {
    server.kill('SIGTERM');
    await sleep(500);
    await mongo.stop();
  }
}

main().catch((error) => {
  console.error('Smoke run failed:', error);
  process.exit(1);
});
