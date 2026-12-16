import request from 'supertest';

import { createApp } from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

const samplePayment = {
  eventId: 'evt_pay_1',
  type: 'payment.completed',
  payload: { orderId: 'ORD-1', amountPaise: 50000 },
};

beforeAll(startTestDb, 60000);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('POST /api/events', () => {
  it('stores a new event and answers 201', async () => {
    const res = await request(app).post('/api/events').send(samplePayment);

    expect(res.status).toBe(201);
    expect(res.body.data.duplicate).toBe(false);
    expect(res.body.data.event.status).toBe('pending');
    expect(res.body.data.event.attemptCount).toBe(0);
  });

  it('answers 200 and keeps one record when the same eventId is sent twice', async () => {
    await request(app).post('/api/events').send(samplePayment);
    const second = await request(app).post('/api/events').send(samplePayment);

    expect(second.status).toBe(200);
    expect(second.body.data.duplicate).toBe(true);
    expect(second.body.data.event.duplicateCount).toBe(1);
    expect(await Event.countDocuments({})).toBe(1);
  });

  it('keeps one record when 50 identical ingests arrive at once', async () => {
    const results = await Promise.all(
      Array.from({ length: 50 }, () => request(app).post('/api/events').send(samplePayment))
    );

    const created = results.filter((r) => r.status === 201);
    const duplicates = results.filter((r) => r.status === 200);

    expect(created).toHaveLength(1);
    expect(duplicates).toHaveLength(49);
    expect(await Event.countDocuments({})).toBe(1);
  }, 30000);

  it('rejects a negative amount with a 400 and saves nothing', async () => {
    const res = await request(app)
      .post('/api/events')
      .send({ ...samplePayment, payload: { orderId: 'ORD-1', amountPaise: -500 } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PAYLOAD');
    expect(await Event.countDocuments({})).toBe(0);
  });

  it('rejects a missing field with a 400', async () => {
    const res = await request(app)
      .post('/api/events')
      .send({ ...samplePayment, payload: { orderId: 'ORD-1' } });

    expect(res.status).toBe(400);
    expect(await Event.countDocuments({})).toBe(0);
  });

  it('rejects an unknown event type', async () => {
    const res = await request(app)
      .post('/api/events')
      .send({ ...samplePayment, type: 'payment.refunded' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /api/events', () => {
  it('lists events and filters by status', async () => {
    await request(app).post('/api/events').send(samplePayment);
    await request(app)
      .post('/api/events')
      .send({ ...samplePayment, eventId: 'evt_pay_2' });

    const all = await request(app).get('/api/events');
    expect(all.body.data.total).toBe(2);

    const delivered = await request(app).get('/api/events?status=delivered');
    expect(delivered.body.data.total).toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(app).get('/api/events/evt_missing');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});
