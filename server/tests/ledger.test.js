import request from 'supertest';

import { createApp } from '../src/app.js';
import { Effect } from '../src/models/Effect.js';
import { Settings, getSettings } from '../src/models/Settings.js';
import { buildLedger } from '../src/services/ledger.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

const SECRET = 'test-secret-value';

let server;
let app;
let receiverUrl;

beforeAll(async () => {
  await startTestDb();
  await new Promise((resolve) => {
    const bootstrap = createApp({ clientOrigin: '*', receiverSecret: SECRET });
    server = bootstrap.listen(0, '127.0.0.1', resolve);
  });
  receiverUrl = `http://127.0.0.1:${server.address().port}/receiver/webhook`;
  app = createApp({ clientOrigin: '*', receiverSecret: SECRET, receiverUrl });
}, 60000);

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

beforeEach(clearDb);

async function setProtection(protection) {
  await getSettings();
  await Settings.updateOne({ key: 'singleton' }, { $set: { protection, receiverMode: 'healthy' } });
}

const payment = { eventId: 'evt_storm', type: 'payment.completed', payload: { orderId: 'O', amountPaise: 50000 } };

describe('ledger', () => {
  it('reports in sync when each event produced one effect', async () => {
    await Effect.create({ eventId: 'e1', type: 'payment.completed', quantity: 50000, dedupeKey: 'p:e1' });

    const [payments] = (await buildLedger()).filter((row) => row.type === 'payment.completed');

    expect(payments.expected).toBe(50000);
    expect(payments.actual).toBe(50000);
    expect(payments.duplicates).toBe(0);
    expect(payments.inSync).toBe(true);
    expect(payments.actualLabel).toBe('₹500 charged');
  });

  it('counts a second effect for one event as a duplicate', async () => {
    await Effect.create({ eventId: 'e1', type: 'payment.completed', quantity: 50000 });
    await Effect.create({ eventId: 'e1', type: 'payment.completed', quantity: 50000 });

    const [payments] = (await buildLedger()).filter((row) => row.type === 'payment.completed');

    expect(payments.expected).toBe(50000);
    expect(payments.actual).toBe(100000);
    expect(payments.duplicates).toBe(1);
    expect(payments.inSync).toBe(false);
  });

  it('never adds different types into one total', async () => {
    await Effect.create({ eventId: 'e1', type: 'payment.completed', quantity: 50000 });
    await Effect.create({ eventId: 'e2', type: 'order.placed', quantity: 1 });

    const ledger = await buildLedger();
    const payments = ledger.find((r) => r.type === 'payment.completed');
    const orders = ledger.find((r) => r.type === 'order.placed');

    expect(payments.actual).toBe(50000);
    expect(orders.actual).toBe(1);
    expect(orders.actualLabel).toBe('1 parcel shipped');
  });
});

describe('storm', () => {
  it('makes one payment from 50 concurrent receiver calls with protection on', async () => {
    await setProtection(true);

    const res = await request(app).post('/api/demo/storm/receiver').send({ ...payment, count: 50 });

    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(50);
    expect(res.body.data.effects).toBe(1);
    expect(res.body.data.turnedAway).toBe(49);
    expect(await Effect.countDocuments({ eventId: 'evt_storm' })).toBe(1);
  }, 30000);

  it('makes 50 payments from 50 concurrent receiver calls with protection off', async () => {
    await setProtection(false);

    const res = await request(app).post('/api/demo/storm/receiver').send({ ...payment, count: 50 });

    expect(res.body.data.effects).toBe(50);
    expect(await Effect.countDocuments({ eventId: 'evt_storm' })).toBe(50);
  }, 30000);

  it('stores one event from 50 concurrent ingests', async () => {
    const res = await request(app).post('/api/demo/storm/ingest').send({ ...payment, count: 50 });

    expect(res.body.data.stored).toBe(1);
    expect(res.body.data.duplicates).toBe(49);
  }, 30000);
});

describe('demo reset', () => {
  it('clears data and restores healthy with protection on', async () => {
    await Effect.create({ eventId: 'e1', type: 'payment.completed', quantity: 1 });

    await request(app).post('/api/demo/reset').send({});
    expect(await Effect.countDocuments({})).toBe(0);

    const settings = await request(app).get('/api/settings');
    expect(settings.body.data.settings.receiverMode).toBe('healthy');
    expect(settings.body.data.settings.protection).toBe(true);
  });
});
