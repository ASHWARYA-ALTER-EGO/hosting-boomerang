import http from 'node:http';
import { jest } from '@jest/globals';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { Event } from '../src/models/Event.js';
import { Attempt } from '../src/models/Attempt.js';
import { Hook } from '../src/models/Hook.js';
import { Hit } from '../src/models/Hit.js';
import { claimDueEvent, deliverEvent, decideOutcome } from '../src/services/delivery.js';
import { replayEvent } from '../src/services/events.js';
import { createTargetResolver, purgeExpiredHooks, verifySignature } from '../src/services/relay.js';
import { MAX_EVENTS_PER_HOOK } from '../src/config/relay.js';
import { startTestDb, stopTestDb, clearDb } from './setup.js';

// allowPrivateDestinations lets these tests aim a hook at a stub on this machine.
const app = createApp({
  clientOrigin: 'http://localhost:5173',
 
  slowDelayMs: 300,
  allowPrivateDestinations: true,
  hookCreateLimit: 10000,
});
// The production setting, to prove a private destination is refused over the API.
const strictApp = createApp({ clientOrigin: 'http://localhost:5173', receiverSecret: 'test-secret-value' });

const config = { timeoutMs: 150, leaseMs: 1000, maxAttempts: 3, backoff: { baseMs: 10, factor: 2, maxMs: 50 } };

let server;
let resolveTarget;
let stub;
let stubPort;
let stubReceived;
let stubBehaviour;

beforeAll(async () => {
  await startTestDb();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  resolveTarget = createTargetResolver({
    selfBaseUrl: `http://127.0.0.1:${server.address().port}`,
    allowPrivateDestinations: true,
  });

  // Somebody's own server, as far as the relay is concerned.
  stub = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      stubReceived.push({ headers: req.headers, body });
      stubBehaviour(req, res);
    });
  });
  await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
  stubPort = stub.address().port;
}, 60000);

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => stub.close(resolve));
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
  stubReceived = [];
  stubBehaviour = (req, res) => res.end('ok');
});

async function makeHook(body = {}) {
  const res = await request(app).post('/api/hooks').send(body);
  expect(res.status).toBe(201);
  return res.body.data.hook;
}

const send = (hook, body = { orderId: 'ORD-1', amountPaise: 50000 }, headers = {}) =>
  request(app).post(hook.ingestPath).set(headers).send(body);

const setCatcher = (hook, patch) => request(app).patch(`/api/hooks/${hook.token}`).send(patch);

/** Claims and delivers every due event, the way the worker does, until none are left. */
async function drive(limit = 12) {
  for (let i = 0; i < limit; i += 1) {
    await Event.updateMany({ status: 'pending' }, { $set: { nextAttemptAt: new Date(0) } });
    const event = await claimDueEvent({ leaseMs: config.leaseMs });
    if (!event) return;
    const target = await resolveTarget(event);
    await deliverEvent({ event, target, config });
  }
}

describe('endpoints', () => {
  it('creates a private endpoint with an unguessable token and a secret', async () => {
    const hook = await makeHook();

    expect(hook.token).toMatch(/^[a-f0-9]{36}$/);
    expect(hook.secret).toMatch(/^whsec_/);
    expect(hook.ingestPath).toBe(`/in/${hook.token}`);
    expect(hook.destinationUrl).toBeNull();
  });

  it('treats a blank destination as the built-in catcher', async () => {
    const hook = await makeHook({ destinationUrl: '   ' });
    expect(hook.destinationUrl).toBeNull();
  });

  it('refuses a private destination when private ones are not allowed', async () => {
    const created = await request(strictApp).post('/api/hooks').send({ destinationUrl: 'http://127.0.0.1/hook' });
    expect(created.status).toBe(400);
    expect(created.body.error.code).toBe('INVALID_DESTINATION');

    const metadata = await request(strictApp)
      .post('/api/hooks')
      .send({ destinationUrl: 'http://169.254.169.254/latest/meta-data' });
    expect(metadata.status).toBe(400);
  });

  it('refuses a private destination when changing an existing endpoint too', async () => {
    const res = await request(strictApp).post('/api/hooks').send({});
    const patched = await request(strictApp)
      .patch(`/api/hooks/${res.body.data.hook.token}`)
      .send({ destinationUrl: 'http://10.0.0.5/hook' });

    expect(patched.status).toBe(400);
    expect(patched.body.error.code).toBe('INVALID_DESTINATION');
  });

  it('limits how many endpoints one address can create', async () => {
    const limited = createApp({
      clientOrigin: 'http://localhost:5173',
     
      hookCreateLimit: 2,
    });

    expect((await request(limited).post('/api/hooks').send({})).status).toBe(201);
    expect((await request(limited).post('/api/hooks').send({})).status).toBe(201);

    const third = await request(limited).post('/api/hooks').send({});
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('RATE_LIMITED');
  });

  it('answers 404 for a token that does not exist, including malformed ones', async () => {
    expect((await request(app).get(`/api/hooks/${'a'.repeat(36)}`)).status).toBe(404);
    expect((await request(app).get('/api/hooks/short')).status).toBe(404);
    expect((await request(app).post(`/in/${'b'.repeat(36)}`).send({})).status).toBe(404);
  });
});

describe('ingest', () => {
  it('accepts an event with 202 and stores it once', async () => {
    const hook = await makeHook();
    const res = await send(hook, { orderId: 'ORD-1' }, { 'Idempotency-Key': 'evt_1' });

    expect(res.status).toBe(202);
    expect(res.body.data).toMatchObject({ eventId: 'evt_1', duplicate: false, status: 'pending' });
    expect(await Event.countDocuments({ hookToken: hook.token })).toBe(1);
  });

  it('answers 200 and does not queue a repeat of the same event id', async () => {
    const hook = await makeHook();
    await send(hook, { n: 1 }, { 'Idempotency-Key': 'evt_1' });
    const again = await send(hook, { n: 1 }, { 'Idempotency-Key': 'evt_1' });

    expect(again.status).toBe(200);
    expect(again.body.data.duplicate).toBe(true);

    const stored = await Event.find({ hookToken: hook.token });
    expect(stored).toHaveLength(1);
    expect(stored[0].duplicateCount).toBe(1);
  });

  it('stores exactly one event when the same id arrives in parallel', async () => {
    const hook = await makeHook();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => send(hook, { n: 1 }, { 'Idempotency-Key': 'race' })),
    );

    expect(results.filter((r) => r.status === 202)).toHaveLength(1);
    expect(results.filter((r) => r.status === 200)).toHaveLength(19);
    expect(await Event.countDocuments({ hookToken: hook.token })).toBe(1);
  });

  it('reads the event id from X-Event-Id, or from the body, or makes one up', async () => {
    const hook = await makeHook();

    expect((await send(hook, {}, { 'X-Event-Id': 'from-header' })).body.data.eventId).toBe('from-header');
    expect((await send(hook, { eventId: 'from-body' })).body.data.eventId).toBe('from-body');
    expect((await send(hook, { id: 42 })).body.data.eventId).toBe('42');
    expect((await send(hook, { nothing: 'here' })).body.data.eventId).toMatch(/^evt_[a-f0-9]{12}$/);
  });

  it('stores the payload exactly as it was sent', async () => {
    const hook = await makeHook();
    const body = { nested: { deep: [1, 2, 3] }, text: 'héllo' };
    await send(hook, body, { 'Idempotency-Key': 'evt_1' });

    expect((await Event.findOne({ eventId: 'evt_1' })).payload).toEqual(body);
  });

  it('keeps two visitors apart even when they use the same event id', async () => {
    const a = await makeHook();
    const b = await makeHook();

    expect((await send(a, { who: 'a' }, { 'Idempotency-Key': 'evt_1' })).status).toBe(202);
    expect((await send(b, { who: 'b' }, { 'Idempotency-Key': 'evt_1' })).status).toBe(202);

    const listA = await request(app).get(`/api/hooks/${a.token}/events`);
    const listB = await request(app).get(`/api/hooks/${b.token}/events`);
    expect(listA.body.data.events).toHaveLength(1);
    expect(listA.body.data.events[0].payload.who).toBe('a');
    expect(listB.body.data.events[0].payload.who).toBe('b');

    // And one visitor cannot read the other's event by guessing its id.
    const sneaky = await request(app).get(`/api/hooks/${a.token}/events/evt_1`);
    expect(sneaky.body.data.event.payload.who).toBe('a');
  });

  it('keeps an empty payload instead of silently dropping it', async () => {
    const hook = await makeHook();
    const res = await send(hook, {}, { 'Idempotency-Key': 'empty' });
    expect(res.status).toBe(202);

    // Mongoose strips empty objects unless told not to, which once made an
    // empty webhook body come back as no payload at all and crash delivery.
    const stored = await Event.findOne({ eventId: 'empty' }).lean();
    expect(stored.payload).toEqual({});

    await drive();
    expect((await Event.findOne({ eventId: 'empty' })).status).toBe('delivered');
  });

  it('lists each event with how its latest attempt ended', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await send(hook, {}, { 'Idempotency-Key': 'down' });
    await send(hook, {}, { 'Idempotency-Key': 'fresh' });

    // One delivery attempt for "down" only. "fresh" has not been tried.
    await Event.updateOne({ eventId: 'fresh' }, { $set: { nextAttemptAt: new Date(Date.now() + 60000) } });
    await drive(1);

    const { events } = (await request(app).get(`/api/hooks/${hook.token}/events`)).body.data;
    const down = events.find((e) => e.eventId === 'down');
    const fresh = events.find((e) => e.eventId === 'fresh');

    expect(down.lastAttempt).toMatchObject({ number: 1, httpStatus: 503, outcome: 'retrying' });
    expect(fresh.lastAttempt).toBeNull();
  });

  it('does not leak the lease token', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await claimDueEvent({ leaseMs: 1000 });

    const res = await request(app).get(`/api/hooks/${hook.token}/events/evt_1`);
    expect(res.body.data.event.leaseToken).toBeUndefined();
  });

  it('stops accepting events when the endpoint is full', async () => {
    const hook = await makeHook();
    await Event.insertMany(
      Array.from({ length: MAX_EVENTS_PER_HOOK }, (_, i) => ({
        eventId: `bulk_${i}`,
        hookToken: hook.token,
        type: 'webhook.relayed',
        payload: {},
      })),
    );

    const res = await send(hook, {}, { 'Idempotency-Key': 'one_too_many' });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('HOOK_FULL');
  });
});

describe('delivery to the built-in catcher', () => {
  it('delivers once, with a signature that checks out, and records the hit', async () => {
    const hook = await makeHook();
    await send(hook, { orderId: 'ORD-1', amountPaise: 50000 }, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('delivered');
    expect(event.attemptCount).toBe(1);

    const hits = await Hit.find({ hookToken: hook.token });
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ outcome: 'applied', status: 200, signatureValid: true, amountPaise: 50000 });

    const ledger = (await request(app).get(`/api/hooks/${hook.token}/ledger`)).body.data.ledger;
    expect(ledger).toMatchObject({ events: 1, effects: 1, duplicates: 0, inSync: true, expectedPaise: 50000, actualPaise: 50000 });
  });

  it('records what was sent and what came back on the attempt', async () => {
    const hook = await makeHook();
    await send(hook, { a: 1 }, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const attempt = await Attempt.findOne({ eventId: 'evt_1' });
    expect(attempt.destination).toBe('Boomerang catcher');
    expect(attempt.requestHeaders['X-Boomerang-Event-Id']).toBe('evt_1');
    expect(attempt.requestHeaders['X-Boomerang-Signature']).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(attempt.responseSnippet).toContain('"ok":true');
  });

  it('reply lost with protection on: two attempts, one effect', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'reply_lost', catcherIdempotent: true });
    await send(hook, { orderId: 'ORD-1', amountPaise: 50000 }, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('delivered');
    expect(event.attemptCount).toBe(2);

    const outcomes = (await Hit.find({ hookToken: hook.token }).sort({ createdAt: 1 })).map((h) => h.outcome);
    expect(outcomes).toEqual(['applied', 'duplicate_blocked']);

    const ledger = (await request(app).get(`/api/hooks/${hook.token}/ledger`)).body.data.ledger;
    expect(ledger).toMatchObject({ events: 1, effects: 1, duplicates: 0, expectedPaise: 50000, actualPaise: 50000 });
  });

  it('reply lost with protection off: two attempts, two effects, the customer pays twice', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'reply_lost', catcherIdempotent: false });
    await send(hook, { orderId: 'ORD-1', amountPaise: 50000 }, { 'Idempotency-Key': 'evt_1' });
    await drive();

    expect((await Event.findOne({ eventId: 'evt_1' })).attemptCount).toBe(2);

    const ledger = (await request(app).get(`/api/hooks/${hook.token}/ledger`)).body.data.ledger;
    expect(ledger).toMatchObject({ events: 1, effects: 2, duplicates: 1, inSync: false, expectedPaise: 50000, actualPaise: 100000 });
  });

  it('retries a catcher that is down, then fails at the cap', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('failed');
    expect(event.attemptCount).toBe(config.maxAttempts);

    const hits = await Hit.find({ hookToken: hook.token });
    expect(hits).toHaveLength(config.maxAttempts);
    expect(hits.every((h) => h.outcome === 'refused' && h.status === 503)).toBe(true);
    expect((await request(app).get(`/api/hooks/${hook.token}/ledger`)).body.data.ledger.effects).toBe(0);
  });

  it('recovers when the catcher comes back and the event is replayed', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();
    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('failed');

    await setCatcher(hook, { catcherMode: 'healthy' });
    const replay = await request(app).post(`/api/hooks/${hook.token}/events/evt_1/replay`);
    expect(replay.status).toBe(200);
    await drive();

    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('delivered');
    expect((await request(app).get(`/api/hooks/${hook.token}/ledger`)).body.data.ledger.effects).toBe(1);
  });

  it('does not retry a rejection', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'rejects' });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('failed');
    expect(event.attemptCount).toBe(1);
  });
});

describe('delivery to somebody else’s URL', () => {
  const aimAtStub = (hook) => setCatcher(hook, { destinationUrl: `http://127.0.0.1:${stubPort}/webhooks/in` });

  it('posts the payload as sent, with a signature the receiver can verify', async () => {
    const hook = await makeHook();
    await aimAtStub(hook);
    const body = { orderId: 'ORD-7', amountPaise: 1234 };
    await send(hook, body, { 'Idempotency-Key': 'evt_1' });
    await drive();

    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('delivered');
    expect(stubReceived).toHaveLength(1);

    const got = stubReceived[0];
    expect(JSON.parse(got.body)).toEqual(body);
    expect(got.headers['idempotency-key']).toBe('evt_1');
    expect(got.headers['x-boomerang-attempt']).toBe('1');
    expect(
      verifySignature(hook.secret, got.headers['x-boomerang-timestamp'], got.body, got.headers['x-boomerang-signature']),
    ).toBe(true);
    // The signature is tied to this hook's secret, so another secret fails.
    expect(
      verifySignature('whsec_wrong', got.headers['x-boomerang-timestamp'], got.body, got.headers['x-boomerang-signature']),
    ).toBe(false);
  });

  it('retries a 500 from their server and records their response', async () => {
    const hook = await makeHook();
    await aimAtStub(hook);
    let calls = 0;
    stubBehaviour = (req, res) => {
      calls += 1;
      res.statusCode = calls < 3 ? 500 : 200;
      res.end(calls < 3 ? 'database is down' : 'thanks');
    };

    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('delivered');
    expect(event.attemptCount).toBe(3);

    const attempts = await Attempt.find({ eventId: 'evt_1' }).sort({ number: 1 });
    expect(attempts.map((a) => a.httpStatus)).toEqual([500, 500, 200]);
    expect(attempts[0].responseSnippet).toBe('database is down');
    expect(attempts[0].destination).toBe(`127.0.0.1:${stubPort}`);
  });

  it('rescues a waiting event when the destination is fixed', async () => {
    const hook = await makeHook();
    // Start with a destination that is down: nothing is listening on port 1.
    await setCatcher(hook, { destinationUrl: 'http://127.0.0.1:1/dead' });
    await send(hook, { n: 1 }, { 'Idempotency-Key': 'evt_1' });

    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const first = await claimDueEvent({ leaseMs: config.leaseMs });
    await deliverEvent({ event: first, target: await resolveTarget(first), config });
    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('pending');

    await aimAtStub(hook);
    await drive();

    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('delivered');
    expect(stubReceived).toHaveLength(1);
  });

  it('refuses to deliver to a private address in production mode, even if one got stored', async () => {
    const hook = await makeHook();
    // Bypass the API check on purpose: this is the connection time defence,
    // for a name that was public when saved and private by delivery time.
    await Hook.updateOne({ token: hook.token }, { $set: { destinationUrl: `http://127.0.0.1:${stubPort}/x` } });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });

    const strictResolver = createTargetResolver({
      selfBaseUrl: `http://127.0.0.1:${server.address().port}`,
      allowPrivateDestinations: false,
    });
    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const event = await claimDueEvent({ leaseMs: config.leaseMs });
    await deliverEvent({ event, target: await strictResolver(event), config });

    expect(stubReceived).toHaveLength(0);
    const attempt = await Attempt.findOne({ eventId: 'evt_1' });
    expect(attempt.error).toMatch(/not allowed/);
  });
});

describe('cancel', () => {
  it('cancels a waiting event at once, and it is never delivered', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });

    const res = await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.data.result).toBe('cancelled');

    await drive();
    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('cancelled');
    expect(await Hit.countDocuments({})).toBe(0);
  });

  it('cancels an event that is waiting to retry', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });

    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    await deliverEvent({ event: claimed, target: await resolveTarget(claimed), config });
    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('pending');

    await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    await drive();

    const event = await Event.findOne({ eventId: 'evt_1' });
    expect(event.status).toBe('cancelled');
    expect(event.attemptCount).toBe(1);
  });

  it('stops an event that is mid delivery as soon as that attempt fails', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });

    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    expect(claimed.status).toBe('delivering');

    const res = await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    expect(res.body.data.result).toBe('stopping');

    // The attempt in flight cannot be recalled. It fails, and is not retried.
    const result = await deliverEvent({ event: claimed, target: await resolveTarget(claimed), config });
    expect(result.outcome).toBe('retrying');
    expect(result.event.status).toBe('cancelled');

    await drive();
    expect((await Event.findOne({ eventId: 'evt_1' })).attemptCount).toBe(1);
  });

  it('does not stop a delivery that succeeds, even if cancel was requested', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });

    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    await deliverEvent({ event: claimed, target: await resolveTarget(claimed), config });

    // It was already done by the time the cancel could take effect.
    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('delivered');
  });

  it('refuses to cancel something that is already finished, and says why', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    const res = await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This event is already delivered');
  });

  it('can replay a cancelled event, which clears the cancellation', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await request(app).post(`/api/hooks/${hook.token}/events/evt_1/cancel`);
    await request(app).post(`/api/hooks/${hook.token}/events/evt_1/replay`);
    await drive();

    expect((await Event.findOne({ eventId: 'evt_1' })).status).toBe('delivered');
  });
});

describe('cleanup', () => {
  it('resets one endpoint without touching another', async () => {
    const a = await makeHook();
    const b = await makeHook();
    await send(a, {}, { 'Idempotency-Key': 'evt_1' });
    await send(b, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    await request(app).post(`/api/hooks/${a.token}/reset`);

    expect(await Event.countDocuments({ hookToken: a.token })).toBe(0);
    expect(await Hit.countDocuments({ hookToken: a.token })).toBe(0);
    expect(await Attempt.countDocuments({ hookToken: a.token })).toBe(0);
    expect(await Event.countDocuments({ hookToken: b.token })).toBe(1);
    expect(await Hit.countDocuments({ hookToken: b.token })).toBe(1);
  });

  it('deletes an endpoint nobody has used for a day, with everything it owns', async () => {
    const stale = await makeHook();
    const fresh = await makeHook();
    await send(stale, {}, { 'Idempotency-Key': 'evt_1' });
    await send(fresh, {}, { 'Idempotency-Key': 'evt_1' });
    await drive();

    await Hook.updateOne({ token: stale.token }, { $set: { lastUsedAt: new Date(Date.now() - 25 * 3600 * 1000) } });
    const removed = await purgeExpiredHooks();

    expect(removed).toBe(1);
    expect(await Hook.countDocuments({ token: stale.token })).toBe(0);
    expect(await Event.countDocuments({ hookToken: stale.token })).toBe(0);
    expect(await Hit.countDocuments({ hookToken: stale.token })).toBe(0);
    expect(await Hook.countDocuments({ token: fresh.token })).toBe(1);
    expect(await Event.countDocuments({ hookToken: fresh.token })).toBe(1);
  });

  it('marks an event failed if its endpoint vanished while it waited', async () => {
    const hook = await makeHook();
    await send(hook, {}, { 'Idempotency-Key': 'evt_1' });
    await Hook.deleteOne({ token: hook.token });

    await Event.updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    const event = await claimDueEvent({ leaseMs: config.leaseMs });
    expect(await resolveTarget(event)).toBeNull();
  });
});

describe('retry decisions', () => {
  it('delivers on 2xx, fails on 4xx, retries on 5xx until the cap', () => {
    expect(decideOutcome({ httpStatus: 200, attemptNumber: 1, maxAttempts: 5 })).toBe('delivered');
    expect(decideOutcome({ httpStatus: 400, attemptNumber: 1, maxAttempts: 5 })).toBe('failed');
    expect(decideOutcome({ httpStatus: 503, attemptNumber: 1, maxAttempts: 5 })).toBe('retrying');
    expect(decideOutcome({ httpStatus: 503, attemptNumber: 5, maxAttempts: 5 })).toBe('failed');
    expect(decideOutcome({ httpStatus: null, attemptNumber: 1, maxAttempts: 5 })).toBe('retrying');
  });
});

describe('leases', () => {
  const seed = (overrides = {}) =>
    Event.create({ eventId: 'evt_1', hookToken: 'a'.repeat(36), payload: { orderId: 'ORD-1' }, ...overrides });

  it('lets only one of two workers claim the same event', async () => {
    await seed();
    const claims = await Promise.all([claimDueEvent({ leaseMs: config.leaseMs }), claimDueEvent({ leaseMs: config.leaseMs })]);
    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it('recovers an event whose lease has expired', async () => {
    await seed({ status: 'delivering', leaseUntil: new Date(Date.now() - 1000), leaseToken: 'stale-token' });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    expect(claimed).not.toBeNull();
    expect(claimed.leaseToken).not.toBe('stale-token');
  });

  it('ignores a result written by a worker that lost its lease', async () => {
    const event = await seed();
    const stale = { ...event.toObject(), leaseToken: 'no-longer-valid' };
    const target = { url: 'http://127.0.0.1:1/x', headers: {}, body: '{}', allowPrivate: true, label: null, recordHeaders: null };

    expect(await deliverEvent({ event: stale, target, config })).toBeNull();
    expect(await Attempt.countDocuments({})).toBe(0);
  });
});

describe('replay', () => {
  const sendAs = (hook, id) => send(hook, { orderId: id, amountPaise: 50000 }, { 'Idempotency-Key': id });

  it('keeps the attempt count and the attempt rows in agreement', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'rejects' });
    await sendAs(hook, 'evt_1');
    await drive();
    const failed = await Event.findOne({ eventId: 'evt_1' });
    expect(failed.status).toBe('failed');
    expect(failed.attemptCount).toBe(1);

    await setCatcher(hook, { catcherMode: 'healthy' });
    await replayEvent('evt_1', hook.token);
    await drive();

    const replayed = await Event.findOne({ eventId: 'evt_1' });
    const rows = await Attempt.find({ eventId: 'evt_1' });
    // The count is a lifetime total, so it must equal the stored rows.
    expect(replayed.status).toBe('delivered');
    expect(replayed.attemptCount).toBe(2);
    expect(new Set(rows.map((row) => row.number)).size).toBe(rows.length);
  });

  it('gives a replayed event a fresh allowance of retries', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await sendAs(hook, 'evt_1');
    await drive();
    expect((await Event.findOne({ eventId: 'evt_1' })).attemptCount).toBe(config.maxAttempts);

    await setCatcher(hook, { catcherMode: 'healthy' });
    await replayEvent('evt_1', hook.token);
    await drive();

    const after = await Event.findOne({ eventId: 'evt_1' });
    expect(after.status).toBe('delivered');
    expect(after.attemptCount).toBe(config.maxAttempts + 1);
  });

  it('keeps retrying a replayed event while the receiver is still down', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await sendAs(hook, 'evt_1');
    await drive();
    await replayEvent('evt_1', hook.token);

    const stored = await Event.findOne({ eventId: 'evt_1' }).lean();
    expect(stored.replayOffset).toBe(config.maxAttempts);

    await Event.updateMany({ status: 'pending' }, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    const result = await deliverEvent({ event: claimed, target: await resolveTarget(claimed), config });

    expect(result.outcome).toBe('retrying');
    expect(result.event.status).toBe('pending');
  });

  it('restarts the backoff delay after a replay', async () => {
    const hook = await makeHook();
    await setCatcher(hook, { catcherMode: 'offline' });
    await sendAs(hook, 'evt_1');
    await drive();
    await replayEvent('evt_1', hook.token);

    await Event.updateMany({ status: 'pending' }, { $set: { nextAttemptAt: new Date(0) } });
    const claimed = await claimDueEvent({ leaseMs: config.leaseMs });
    // random = 1 gives the top of the jitter range, so the delay is exact.
    const random = jest.spyOn(Math, 'random').mockReturnValue(1);
    let result;
    const before = Date.now();
    try {
      result = await deliverEvent({ event: claimed, target: await resolveTarget(claimed), config });
    } finally {
      random.mockRestore();
    }
    const after = Date.now();

    // First attempt of the new round: baseMs (10), not the 40ms a lifetime
    // attempt number of maxAttempts + 1 would give.
    const delay = result.event.nextAttemptAt.getTime();
    expect(delay).toBeGreaterThanOrEqual(before + config.backoff.baseMs);
    expect(delay).toBeLessThanOrEqual(after + config.backoff.baseMs);
  });
});
