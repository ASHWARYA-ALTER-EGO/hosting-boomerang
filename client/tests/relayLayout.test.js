import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LAYOUTS,
  LANE_CAPACITY,
  classifyAttempt,
  laneFor,
  placePackets,
  detectFlights,
  snapshotAttempts,
  flightPath,
  trackState,
} from '../src/map/relayLayout.js';

const event = (overrides = {}) => ({
  eventId: 'evt',
  status: 'pending',
  attemptCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  lastAttempt: null,
  ...overrides,
});

test('classifyAttempt tells a delivery, a rejection and a failure apart', () => {
  assert.equal(classifyAttempt({ httpStatus: 200, error: null }), 'delivered');
  assert.equal(classifyAttempt({ httpStatus: 204, error: null }), 'delivered');
  assert.equal(classifyAttempt({ httpStatus: 400, error: null }), 'rejected');
  assert.equal(classifyAttempt({ httpStatus: 404, error: null }), 'rejected');
  assert.equal(classifyAttempt({ httpStatus: 503, error: null }), 'server_error');
  assert.equal(classifyAttempt(null), null);
});

test('classifyAttempt separates "no answer" from "nothing there"', () => {
  assert.equal(classifyAttempt({ httpStatus: null, error: 'socket hang up' }), 'no_reply');
  assert.equal(classifyAttempt({ httpStatus: null, error: 'Timed out waiting for the receiver' }), 'no_reply');
  assert.equal(classifyAttempt({ httpStatus: null, error: 'connect ECONNREFUSED 127.0.0.1:1' }), 'refused');
  assert.equal(classifyAttempt({ httpStatus: null, error: 'Destination is not allowed: it points at a private network' }), 'refused');
});

test('laneFor puts each state in its lane, and waiting events by whether they have tried', () => {
  assert.equal(laneFor(event({ status: 'pending', attemptCount: 0 })), 'queue');
  assert.equal(laneFor(event({ status: 'pending', attemptCount: 2 })), 'retry');
  assert.equal(laneFor(event({ status: 'delivering' })), 'flying');
  assert.equal(laneFor(event({ status: 'delivered' })), 'delivered');
  assert.equal(laneFor(event({ status: 'failed' })), 'failed');
  assert.equal(laneFor(event({ status: 'cancelled' })), 'cancelled');
});

test('placePackets stacks oldest first and never draws two in one spot', () => {
  const events = [
    event({ eventId: 'c', createdAt: '2026-01-01T00:00:03Z' }),
    event({ eventId: 'a', createdAt: '2026-01-01T00:00:01Z' }),
    event({ eventId: 'b', createdAt: '2026-01-01T00:00:02Z' }),
  ];
  const { packets } = placePackets(events, LAYOUTS.horizontal);

  assert.deepEqual(packets.map((p) => p.eventId), ['a', 'b', 'c']);
  assert.deepEqual(packets.map((p) => p.index), [0, 1, 2]);
  assert.equal(new Set(packets.map((p) => `${p.x},${p.y}`)).size, 3);
});

test('placePackets summarises a lane that is full instead of overdrawing it', () => {
  const many = Array.from({ length: LANE_CAPACITY.queue + 5 }, (_, i) =>
    event({ eventId: `e${i}`, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` }),
  );
  const { packets, overflow } = placePackets(many, LAYOUTS.horizontal);

  assert.equal(packets.length, LANE_CAPACITY.queue);
  assert.equal(overflow.queue, 5);
});

test('placePackets works for the vertical layout too', () => {
  const { packets } = placePackets([event({ status: 'delivered' })], LAYOUTS.vertical);
  assert.equal(packets[0].lane, 'delivered');
  assert.equal(packets[0].y, LAYOUTS.vertical.delivered(0).y);
});

test('detectFlights fires only when an event made a new attempt', () => {
  const before = snapshotAttempts([event({ eventId: 'a', attemptCount: 1 }), event({ eventId: 'b', attemptCount: 0 })]);
  const now = [
    event({ eventId: 'a', attemptCount: 2, lastAttempt: { httpStatus: 200 } }),
    event({ eventId: 'b', attemptCount: 0 }),
  ];

  const flights = detectFlights(before, now);
  assert.equal(flights.length, 1);
  assert.deepEqual(flights[0], { eventId: 'a', id: 'a#2', kind: 'delivered' });
});

test('detectFlights treats an event it has not seen as new, not as flying', () => {
  const flights = detectFlights(new Map(), [event({ eventId: 'fresh', attemptCount: 1, lastAttempt: { httpStatus: 200 } })]);
  assert.equal(flights.length, 0);
});

test('detectFlights gives two identical outcomes different ids so both replay', () => {
  const a = detectFlights(new Map([['x', 0]]), [event({ eventId: 'x', attemptCount: 1, lastAttempt: { httpStatus: 503 } })]);
  const b = detectFlights(new Map([['x', 1]]), [event({ eventId: 'x', attemptCount: 2, lastAttempt: { httpStatus: 503 } })]);
  assert.notEqual(a[0].id, b[0].id);
});

test('flightPath ends where the packet lands and starts from where it is', () => {
  const landing = { x: 828, y: 206 };
  const path = flightPath('delivered', LAYOUTS.horizontal, landing);

  assert.equal(path.x[0], null);
  assert.equal(path.x.at(-1), 828);
  assert.equal(path.y.at(-1), 206);
  assert.equal(path.x.length, path.y.length);
});

test('flightPath: only a delivery, a rejection and an unanswered request reach the destination', () => {
  const layout = LAYOUTS.horizontal;
  const reaches = (kind) => flightPath(kind, layout, { x: 0, y: 0 }).x.some((x) => x !== null && x > layout.gate.x);

  assert.equal(reaches('delivered'), true);
  assert.equal(reaches('rejected'), true);
  assert.equal(reaches('no_reply'), true);
  assert.equal(reaches('server_error'), false);
  assert.equal(reaches('refused'), false);
});

test('trackState follows the catcher mode the visitor chose', () => {
  const state = (catcherMode) => trackState({ destinationUrl: null, catcherMode }, []);
  assert.equal(state('healthy'), 'open');
  assert.equal(state('offline'), 'closed');
  assert.equal(state('slow'), 'slow');
  assert.equal(state('rejects'), 'stop');
  assert.equal(state('reply_lost'), 'lossy');
});

test('trackState for their own URL comes from the latest attempt, and admits when it does not know', () => {
  const own = { destinationUrl: 'https://example.com/hook', catcherMode: 'offline' };

  assert.equal(trackState(own, []), 'unknown');
  assert.equal(
    trackState(own, [event({ updatedAt: '2026-01-01T00:00:05Z', lastAttempt: { httpStatus: 200 } })]),
    'open',
  );
  assert.equal(
    trackState(own, [
      event({ eventId: 'old', updatedAt: '2026-01-01T00:00:01Z', lastAttempt: { httpStatus: 200 } }),
      event({ eventId: 'new', updatedAt: '2026-01-01T00:00:09Z', lastAttempt: { httpStatus: 503 } }),
    ]),
    'closed',
  );
});
