import request from 'supertest';

import { createApp } from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { Effect } from '../src/models/Effect.js';
import { Attempt } from '../src/models/Attempt.js';
import { Settings, getSettings } from '../src/models/Settings.js';
import { claimDueEvent, deliverEvent, decideOutcome } from '../src/services/delivery.js';
import { replayEvent } from '../src/services/events.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

const SECRET = 'test-secret-value';
const app = createApp({ clientOrigin: 'http://localhost:5173', receiverSecret: SECRET, slowDelayMs: 300 });

let server;
let receiverUrl;

const config = {
  timeoutMs: 150,
  leaseMs: 1000,
  maxAttempts: 5,
  backoff: { baseMs: 10, factor: 2, maxMs: 50 },
};

beforeAll(async () => {
  await startTestDb();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  receiverUrl = `http://127.0.0.1:${server.address().port}/receiver/webhook`;
}, 60000);

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

beforeEach(clearDb);

async function seedEvent(overrides = {}) {
  return Event.create({
    eventId: 'evt_1',
    type: 'payment.completed',
    payload: { orderId: 'ORD-1', amountPaise: 50000 },
    ...overrides,
  });
}

async function setMode(receiverMode, protection = true) {
  await getSettings();
  await Settings.updateOne({ key: 'singleton' }, { $set: { receiverMode, protection } });
}

describe('decideOutcome', () => {
  it('delivers on 2xx, fails on 4xx, retries on 5xx until the cap', () => {
    expect(decideOutcome({ httpStatus: 200, attemptNumber: 1, maxAttempts: 5 })).toBe('delivered');
    expect(decideOutcome({ httpStatus: 400, attemptNumber: 1, maxAttempts: 5 })).toBe('failed');
    expect(decideOutcome({ httpStatus: 503, attemptNumber: 1, maxAttempts: 5 })).toBe('retrying');
    expect(decideOutcome({ httpStatus: 503, attemptNumber: 5, maxAttempts: 5 })).toBe('failed');
    expect(decideOutcome({ httpStatus: null, attemptNumber: 1, maxAttempts: 5 })).toBe('retrying');
  });
});

describe('healthy delivery', () => {
  it('delivers in one attempt and charges once', async () => {
    await setMode('healthy');
    await seedEvent();

    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    const result = await deliverEvent({ event: claimed, receiverUrl, secret: SECRET, config });

    expect(result.outcome).toBe('delivered');
    expect(result.event.status).toBe('delivered');
    expect(result.event.attemptCount).toBe(1);

    const effects = await Effect.find({});
    expect(effects).toHaveLength(1);
    expect(effects[0].quantity).toBe(50000);
  });
});

describe('offline then healthy', () => {
  it('retries while offline, then delivers once healthy', async () => {
    await setMode('offline');
    await seedEvent();

    const first = await claimDueEvent({ leaseMs: config.leaseMs });
    const firstResult = await deliverEvent({ event: first, receiverUrl, secret: SECRET, config });

    expect(firstResult.outcome).toBe('retrying');
    expect(firstResult.event.status).toBe('pending');
    expect(await Effect.countDocuments({})).toBe(0);

    await setMode('healthy');
    await Event.updateOne({ eventId: 'evt_1' }, { $set: { nextAttemptAt: new Date(0) } });

    const second = await claimDueEvent({ leaseMs: config.leaseMs });
    const secondResult = await deliverEvent({ event: second, receiverUrl, secret: SECRET, config });

    expect(secondResult.outcome).toBe('delivered');
    expect(secondResult.event.attemptCount).toBe(2);
    expect(await Effect.countDocuments({})).toBe(1);
  });
});

describe('rejects', () => {
  it('fails on the first 4xx and never retries or charges', async () => {
    await setMode('rejects');
    await seedEvent();

    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    const result = await deliverEvent({ event: claimed, receiverUrl, secret: SECRET, config });

    expect(result.outcome).toBe('failed');
    expect(result.event.status).toBe('failed');
    expect(result.event.attemptCount).toBe(1);
    expect(await Effect.countDocuments({})).toBe(0);
  });
});

describe('slow', () => {
  it('records a timeout and retries', async () => {
    await setMode('slow');
    await seedEvent();

    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    const result = await deliverEvent({ event: claimed, receiverUrl, secret: SECRET, config });

    expect(result.outcome).toBe('retrying');

    const attempt = await Attempt.findOne({ eventId: 'evt_1' });
    expect(attempt.httpStatus).toBeNull();
    expect(attempt.error).toMatch(/timed out/i);
    expect(await Effect.countDocuments({})).toBe(0);
  });
});

describe('reply lost', () => {
  it('charges once when protection is on, despite two attempts', async () => {
    await setMode('reply_lost', true);
    await seedEvent();

    const first = await claimDueEvent({ leaseMs: config.leaseMs });
    const firstResult = await deliverEvent({ event: first, receiverUrl, secret: SECRET, config });
    expect(firstResult.outcome).toBe('retrying');

    await Event.updateOne({ eventId: 'evt_1' }, { $set: { nextAttemptAt: new Date(0) } });
    const second = await claimDueEvent({ leaseMs: config.leaseMs });
    const secondResult = await deliverEvent({ event: second, receiverUrl, secret: SECRET, config });

    expect(secondResult.outcome).toBe('delivered');
    expect(secondResult.event.attemptCount).toBe(2);
    expect(await Effect.countDocuments({})).toBe(1);
  });

  it('charges twice when protection is off', async () => {
    await setMode('reply_lost', false);
    await seedEvent();

    const first = await claimDueEvent({ leaseMs: config.leaseMs });
    await deliverEvent({ event: first, receiverUrl, secret: SECRET, config });

    await Event.updateOne({ eventId: 'evt_1' }, { $set: { nextAttemptAt: new Date(0) } });
    const second = await claimDueEvent({ leaseMs: config.leaseMs });
    await deliverEvent({ event: second, receiverUrl, secret: SECRET, config });

    const effects = await Effect.find({});
    expect(effects).toHaveLength(2);
    expect(effects.reduce((sum, e) => sum + e.quantity, 0)).toBe(100000);
  });
});

describe('leases', () => {
  it('lets only one of two workers claim the same event', async () => {
    await seedEvent();

    const [a, b] = await Promise.all([
      claimDueEvent({ leaseMs: config.leaseMs }),
      claimDueEvent({ leaseMs: config.leaseMs }),
    ]);

    const claimed = [a, b].filter(Boolean);
    expect(claimed).toHaveLength(1);
  });

  it('recovers an event whose lease has expired', async () => {
    await seedEvent({
      status: 'delivering',
      leaseUntil: new Date(Date.now() - 1000),
      leaseToken: 'stale-token',
    });

    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });

    expect(claimed).not.toBeNull();
    expect(claimed.leaseToken).not.toBe('stale-token');
  });

  it('ignores a result written by a worker that lost its lease', async () => {
    await setMode('healthy');
    const event = await seedEvent();

    // Pretend this worker claimed it, then somebody else took it over.
    const stale = { ...event.toObject(), leaseToken: 'no-longer-valid' };
    const result = await deliverEvent({ event: stale, receiverUrl, secret: SECRET, config });

    expect(result).toBeNull();
    expect(await Attempt.countDocuments({})).toBe(0);
  });
});

describe('receiver secret', () => {
  it('rejects a call without the shared secret', async () => {
    const res = await request(app)
      .post('/receiver/webhook')
      .send({ eventId: 'evt_1', type: 'payment.completed', payload: {}, attempt: 1 });

    expect(res.status).toBe(401);
  });
});

/** Claims and delivers until the event reaches a terminal state. */
async function drive(limit = 10) {
  for (let i = 0; i < limit; i += 1) {
    await Event.updateMany({ status: 'pending' }, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    if (!claimed) return;
    await deliverEvent({ event: claimed, receiverUrl, secret: SECRET, config });
  }
}

describe('replay', () => {
  it('keeps the attempt count and the attempt rows in agreement', async () => {
    await setMode('rejects', true);
    await seedEvent();
    await drive();

    const failed = await Event.findOne({ eventId: 'evt_1' });
    expect(failed.status).toBe('failed');
    expect(failed.attemptCount).toBe(1);

    await setMode('healthy', true);
    await replayEvent('evt_1');
    await drive();

    const replayed = await Event.findOne({ eventId: 'evt_1' });
    const rows = await Attempt.find({ eventId: 'evt_1' });

    // attemptCount is the lifetime total, so it must equal the number of
    // stored attempts. Resetting it to zero made the event claim fewer
    // attempts than it had rows for, and gave two attempts the same number.
    expect(replayed.status).toBe('delivered');
    expect(replayed.attemptCount).toBe(2);
    expect(rows).toHaveLength(2);

    const numbers = rows.map((row) => row.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('gives a replayed event a fresh allowance of retries', async () => {
    await setMode('offline', true);
    await seedEvent();
    await drive();

    const exhausted = await Event.findOne({ eventId: 'evt_1' });
    expect(exhausted.status).toBe('failed');
    expect(exhausted.attemptCount).toBe(config.maxAttempts);

    // Without the replay offset this would fail on its first attempt, because
    // the lifetime count already sits at the cap.
    await setMode('healthy', true);
    await replayEvent('evt_1');
    await drive();

    const after = await Event.findOne({ eventId: 'evt_1' });
    expect(after.status).toBe('delivered');
    expect(after.attemptCount).toBe(config.maxAttempts + 1);
  });

  it('keeps retrying a replayed event while the receiver is still down', async () => {
    // The test above replays into a healthy receiver, which succeeds on the
    // first try whether or not the allowance was reset. Replaying into a
    // receiver that is STILL down is the case that actually needs the offset.
    await setMode('offline', true);
    await seedEvent();
    await drive();

    const exhausted = await Event.findOne({ eventId: 'evt_1' });
    expect(exhausted.status).toBe('failed');
    expect(exhausted.attemptCount).toBe(config.maxAttempts);

    await replayEvent('evt_1');

    // The offset has to be stored, not just set on an in-memory document.
    const stored = await Event.findOne({ eventId: 'evt_1' }).lean();
    expect(stored.replayOffset).toBe(config.maxAttempts);

    // One more failed attempt must leave it retrying, not failed.
    await Event.updateMany({ status: 'pending' }, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    const result = await deliverEvent({ event: claimed, receiverUrl, secret: SECRET, config });

    expect(result.outcome).toBe('retrying');
    expect(result.event.status).toBe('pending');
  });
});
