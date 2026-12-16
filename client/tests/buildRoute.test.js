import test from 'node:test';
import assert from 'node:assert/strict';

import { buildRoute, announce } from '../src/map/buildRoute.js';

const event = (overrides = {}) => ({
  eventId: 'evt_1',
  status: 'pending',
  attemptCount: 0,
  nextAttemptAt: null,
  ...overrides,
});

const attempt = (number, outcome, overrides = {}) => ({
  _id: `a${number}`,
  number,
  outcome,
  httpStatus: null,
  error: null,
  durationMs: 12,
  trigger: 'auto',
  startedAt: new Date(1_000_000 + number * 1000).toISOString(),
  ...overrides,
});

test('draws no stops for an event that has never been tried', () => {
  const route = buildRoute(event(), [], { receiverMode: 'healthy', protection: true });

  assert.equal(route.stops.length, 0);
  assert.equal(route.ghostStop, null);
  assert.equal(route.marker.at, 'sender');
});

test('draws a detour stop only for attempts that retried', () => {
  const route = buildRoute(
    event({ status: 'delivered', attemptCount: 3 }),
    [
      attempt(1, 'retrying', { httpStatus: 503 }),
      attempt(2, 'retrying', { httpStatus: 503 }),
      attempt(3, 'delivered', { httpStatus: 200 }),
    ],
    { receiverMode: 'healthy', protection: true }
  );

  // Two retries make two detour stops; the delivery is not a detour stop.
  assert.equal(route.stops.length, 2);
  assert.equal(route.retryCount, 2);
  assert.equal(route.attemptCount, 3);
  assert.equal(route.marker.at, 'receiver');
});

test('measures the delay before each retry from real timestamps', () => {
  const route = buildRoute(
    event({ status: 'pending', attemptCount: 3 }),
    [
      attempt(1, 'retrying', { startedAt: new Date(0).toISOString() }),
      attempt(2, 'retrying', { startedAt: new Date(2000).toISOString() }),
      attempt(3, 'retrying', { startedAt: new Date(6000).toISOString() }),
    ],
    {}
  );

  assert.equal(route.stops[0].delaySeconds, null); // nothing came before it
  assert.equal(route.stops[1].delaySeconds, 2);
  assert.equal(route.stops[2].delaySeconds, 4);
});

test('shows the next attempt as a ghost stop with a countdown', () => {
  const now = 1000;
  const route = buildRoute(
    event({ status: 'pending', attemptCount: 1, nextAttemptAt: new Date(now + 5000) }),
    [attempt(1, 'retrying', { httpStatus: 503 })],
    { receiverMode: 'offline', protection: true },
    { now }
  );

  assert.equal(route.ghostStop.ghost, true);
  assert.equal(route.ghostStop.number, 2);
  assert.equal(route.ghostStop.secondsRemaining, 5);
  assert.equal(route.stops.length, 1);
});

test('never reports a negative countdown once the time has passed', () => {
  const now = 10000;
  const route = buildRoute(
    event({ status: 'pending', attemptCount: 1, nextAttemptAt: new Date(now - 9000) }),
    [attempt(1, 'retrying')],
    {},
    { now }
  );

  assert.equal(route.ghostStop.secondsRemaining, 0);
});

test('closes the track to the receiver when the receiver is offline', () => {
  const route = buildRoute(event(), [], { receiverMode: 'offline', protection: true });

  assert.equal(route.track.toReceiver, 'closed');
});

test('shows a stop signal for rejects and a slow track for slow', () => {
  assert.equal(buildRoute(event(), [], { receiverMode: 'rejects' }).track.toReceiver, 'signal-stop');
  assert.equal(buildRoute(event(), [], { receiverMode: 'slow' }).track.toReceiver, 'slow');
});

test('parks a failed event in the depot and offers a replay', () => {
  const route = buildRoute(
    event({ status: 'failed', attemptCount: 5 }),
    [attempt(5, 'failed', { httpStatus: 503 })],
    {}
  );

  assert.equal(route.marker.at, 'depot');
  assert.equal(route.canReplay, true);
  assert.equal(route.junction.state, 'stopped');
});

test('the gate is closed while protection is on', () => {
  assert.equal(buildRoute(event(), [], { protection: true }).gate.closed, true);
  assert.equal(buildRoute(event(), [], { protection: false }).gate.closed, false);
});

test('lays the map out vertically when asked', () => {
  const route = buildRoute(event(), [], {}, { orientation: 'vertical' });

  assert.equal(route.layout.sender.x, route.layout.receiver.x);
  assert.ok(route.layout.receiver.y > route.layout.sender.y);
  assert.equal(route.layout.viewBox, '0 0 340 640');
});

test('announcements describe only what really happened', () => {
  const delivered = event({ status: 'delivered' });
  assert.equal(
    announce(buildRoute(delivered, [attempt(1, 'delivered')], {}), delivered, [
      attempt(1, 'delivered'),
    ]),
    'Event evt_1 was delivered after 1 attempt.'
  );

  const queued = event();
  assert.equal(
    announce(buildRoute(queued, [], {}), queued, []),
    'Event evt_1 is queued and has not been tried yet.'
  );
});

test('returns an empty route when there is no event', () => {
  assert.equal(buildRoute(null).empty, true);
});
