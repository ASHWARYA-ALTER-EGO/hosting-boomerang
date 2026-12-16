import request from 'supertest';

import { createApp } from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { Effect } from '../src/models/Effect.js';
import { Settings, getSettings } from '../src/models/Settings.js';
import { createWorker } from '../src/worker/index.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

const SECRET = 'test-secret-value';

let server;
let app;
let worker;

const config = {
  timeoutMs: 300,
  leaseMs: 2000,
  maxAttempts: 3,
  backoff: { baseMs: 50, factor: 2, maxMs: 200 },
};

beforeAll(async () => {
  await startTestDb();

  const bootstrap = createApp({ clientOrigin: '*', receiverSecret: SECRET, slowDelayMs: 600 });
  await new Promise((resolve) => {
    server = bootstrap.listen(0, '127.0.0.1', resolve);
  });

  const receiverUrl = `http://127.0.0.1:${server.address().port}/receiver/webhook`;
  app = createApp({ clientOrigin: '*', receiverSecret: SECRET, receiverUrl });

  // A real worker, so the proof run exercises the real delivery path.
  worker = createWorker({ receiverUrl, secret: SECRET, config, intervalMs: 100 }).start();
}, 60000);

afterAll(async () => {
  await worker.stop();
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

beforeEach(clearDb);

describe('POST /api/proof/run', () => {
  it('reports one charge when the reply is lost and the receiver is idempotent', async () => {
    const res = await request(app).post('/api/proof/run').send({});
    const { report } = res.body.data;

    expect(res.status).toBe(200);
    expect(report.results).toHaveLength(4);

    const protectedRun = report.results.find((r) => r.id === 'reply_lost_protected');
    expect(protectedRun.attempts).toBe(2);
    expect(protectedRun.actualEffects).toBe(1);
    expect(protectedRun.actualCharge).toBe(50000);
    expect(protectedRun.pass).toBe(true);
  }, 60000);

  it('reports two charges when the receiver is not idempotent', async () => {
    const res = await request(app).post('/api/proof/run').send({});
    const unprotected = res.body.data.report.results.find(
      (r) => r.id === 'reply_lost_unprotected'
    );

    // The duplicate charge is the bug being demonstrated, so it is a pass.
    expect(unprotected.actualEffects).toBe(2);
    expect(unprotected.actualCharge).toBe(100000);
    expect(unprotected.pass).toBe(true);
  }, 60000);

  it('never charges for a 4xx rejection', async () => {
    const res = await request(app).post('/api/proof/run').send({});
    const rejects = res.body.data.report.results.find((r) => r.id === 'rejects');

    expect(rejects.attempts).toBe(1);
    expect(rejects.actualCharge).toBe(0);
    expect(rejects.status).toBe('failed');
  }, 60000);

  it('restores the settings it found when it started', async () => {
    await getSettings();
    await Settings.updateOne(
      { key: 'singleton' },
      { $set: { receiverMode: 'slow', protection: false } }
    );

    await request(app).post('/api/proof/run').send({});

    const after = await Settings.findOne({ key: 'singleton' });
    expect(after.receiverMode).toBe('slow');
    expect(after.protection).toBe(false);
  }, 60000);

  it('counts effects from stored records, not from the code path', async () => {
    await request(app).post('/api/proof/run').send({});

    const report = (await request(app).get('/api/proof')).body.data.report;
    for (const result of report.results) {
      const stored = await Effect.countDocuments({ eventId: result.eventId });
      expect(result.actualEffects).toBe(stored);

      const event = await Event.findOne({ eventId: result.eventId });
      expect(result.status).toBe(event.status);
    }
  }, 60000);
});
