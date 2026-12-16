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
  ...overrides,
});

test('draws no stops for an event that has never been tried', () => {
  const route = buildRoute(event(), [], { receiverMode: 'healthy', protection: true });

  assert.equal(route.stops.length, 0);
  assert.equal(route.ghostStop, null);
  assert.equal(route.marker.at, 'sender');
});

test('draws exactly one stop per real attempt', () => {
  const route = buildRoute(
    event({ status: 'delivered', attemptCount: 2 }),
    [attempt(1, 'retrying', { httpStatus: 503 }), attempt(2, 'delivered', { httpStatus: 200 })],
    { receiverMode: 'healthy', protection: true }
  );

  assert.equal(route.stops.length, 2);
  assert.equal(route.stops[0].label, 'Retrying after 503');
  assert.equal(route.stops[1].label, 'Delivered');
  assert.equal(route.marker.at, 'receiver');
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
  // The ghost is never counted as a real stop.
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
  const toReceiver = route.segments.find((s) => s.id === 'boomerang-receiver');

  assert.equal(toReceiver.state, 'closed');
});

test('shows a stop signal for rejects and a slow track for slow', () => {
  const rejects = buildRoute(event(), [], { receiverMode: 'rejects' });
  const slow = buildRoute(event(), [], { receiverMode: 'slow' });

  assert.equal(rejects.segments[1].state, 'signal-stop');
  assert.equal(slow.segments[1].state, 'slow');
});

test('parks a failed event in the depot and offers a replay', () => {
  const route = buildRoute(
    event({ status: 'failed', attemptCount: 5 }),
    [attempt(5, 'failed', { httpStatus: 503 })],
    {}
  );

  assert.equal(route.marker.at, 'depot');
  assert.equal(route.canReplay, true);
});

test('the gate is closed while protection is on', () => {
  assert.equal(buildRoute(event(), [], { protection: true }).gate.open, false);
  assert.equal(buildRoute(event(), [], { protection: false }).gate.open, true);
});

test('announcements describe only what really happened', () => {
  const delivered = event({ status: 'delivered' });
  assert.equal(
    announce(buildRoute(delivered, [attempt(1, 'delivered')], {}), delivered, [attempt(1, 'delivered')]),
    'Event evt_1 was delivered after 1 attempt.'
  );

  const queued = event();
  assert.equal(
    announce(buildRoute(queued, [], {}), queued, []),
    'Event evt_1 is queued and has not been tried yet.'
  );
});

test('lays the map out vertically when asked', () => {
  const route = buildRoute(
    event({ status: 'delivered' }),
    [attempt(1, 'delivered')],
    {},
    { orientation: 'vertical' }
  );

  // Vertical means the stations differ in y, not x.
  const [sender, , receiver] = route.stations;
  assert.equal(sender.x, receiver.x);
  assert.ok(receiver.y > sender.y);
  assert.equal(route.layout.viewBox, '0 0 300 620');
});

test('returns an empty route when there is no event', () => {
  const route = buildRoute(null);
  assert.equal(route.empty, true);
  assert.equal(route.stops.length, 0);
});
