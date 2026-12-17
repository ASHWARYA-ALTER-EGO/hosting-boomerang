import request from 'supertest';

import { createApp } from '../src/app.js';
import { Hook } from '../src/models/Hook.js';
import { Event } from '../src/models/Event.js';
import { Hit } from '../src/models/Hit.js';
import { createWorker } from '../src/worker/index.js';
import { createTargetResolver } from '../src/services/relay.js';
import { SCENARIOS, runScenario, describeScenarios } from '../src/services/proof.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

const config = { timeoutMs: 300, leaseMs: 1000, maxAttempts: 5, backoff: { baseMs: 40, factor: 2, maxMs: 200 } };
const app = createApp({ clientOrigin: 'http://localhost:5173', receiverSecret: 'test-secret-value', slowDelayMs: 600 });

let server;
let worker;

beforeAll(async () => {
  await startTestDb();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  // The real worker, delivering over real HTTP to the real catcher.
  worker = createWorker({
    receiverUrl: 'unused',
    secret: 'unused',
    config,
    intervalMs: 40,
    resolveTarget: createTargetResolver({ selfBaseUrl: `http://127.0.0.1:${server.address().port}` }),
  }).start();
}, 60000);

afterAll(async () => {
  await worker.stop();
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

beforeEach(clearDb);

describe('proof scenarios', () => {
  it('lists every scenario with what it expects', () => {
    const list = describeScenarios();
    expect(list.map((s) => s.id)).toEqual(SCENARIOS.map((s) => s.id));
    expect(list.every((s) => s.name && s.why && s.expect)).toBe(true);
  });

  it.each(SCENARIOS.map((s) => [s.id]))('%s passes', async (id) => {
    const result = await runScenario(id, { timeoutMs: 8000 });

    expect(result.failureReason).toBeNull();
    expect(result.pass).toBe(true);
    expect(result.actual).toMatchObject(result.expected);
  }, 20000);

  it('reports the counts it measured, not the ones it expected', async () => {
    const result = await runScenario('reply_lost_unprotected', { timeoutMs: 8000 });

    expect(result.actual).toMatchObject({ status: 'delivered', attempts: 2, effects: 2 });
    // The evidence is the catcher's own rows: both requests, both applied.
    expect(result.evidence.map((e) => e.outcome)).toEqual(['applied', 'applied']);
    expect(result.evidence.every((e) => e.signatureValid)).toBe(true);
  }, 20000);

  it('shows the second delivery being refused when the receiver checks the id', async () => {
    const result = await runScenario('reply_lost_protected', { timeoutMs: 8000 });
    expect(result.evidence.map((e) => e.outcome)).toEqual(['applied', 'duplicate_blocked']);
  }, 20000);

  it('can fail: a wrong expectation is reported as a failure', async () => {
    const scenario = SCENARIOS.find((s) => s.id === 'healthy');
    const original = scenario.expect;
    // Claim two effects for a healthy delivery. A proof that cannot fail
    // would still say it passed.
    scenario.expect = { ...original, effects: 2 };

    try {
      const result = await runScenario('healthy', { timeoutMs: 8000 });
      expect(result.pass).toBe(false);
      expect(result.failureReason).toBe('Differs on: effects');
      expect(result.actual.effects).toBe(1);
    } finally {
      scenario.expect = original;
    }
  }, 20000);

  it('leaves nothing behind: the temporary endpoint and its rows are deleted', async () => {
    await runScenario('healthy', { timeoutMs: 8000 });

    expect(await Hook.countDocuments({})).toBe(0);
    expect(await Event.countDocuments({})).toBe(0);
    expect(await Hit.countDocuments({})).toBe(0);
  }, 20000);

  it('never touches a visitor’s own endpoint', async () => {
    const created = await request(app).post('/api/hooks').send({});
    const mine = created.body.data.hook;
    await request(app).post(mine.ingestPath).set('Idempotency-Key', 'mine').send({ keep: 'me' });

    await runScenario('healthy', { timeoutMs: 8000 });

    expect(await Hook.countDocuments({ token: mine.token })).toBe(1);
    expect(await Event.countDocuments({ hookToken: mine.token })).toBe(1);
  }, 20000);
});

describe('proof routes', () => {
  it('lists scenarios and runs one over HTTP', async () => {
    const list = await request(app).get('/api/proof');
    expect(list.status).toBe(200);
    expect(list.body.data.scenarios).toHaveLength(SCENARIOS.length);

    const run = await request(app).post('/api/proof/healthy');
    expect(run.status).toBe(200);
    expect(run.body.data.result.pass).toBe(true);
  }, 20000);

  it('answers 404 for a scenario that does not exist', async () => {
    const res = await request(app).post('/api/proof/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('UNKNOWN_SCENARIO');
  });
});
