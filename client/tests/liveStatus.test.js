import test from 'node:test';
import assert from 'node:assert/strict';

import { liveStatus } from '../src/map/liveStatus.js';

const catcher = (catcherMode) => ({ destinationUrl: null, catcherMode });
const event = (overrides) => ({ eventId: 'e', status: 'pending', attemptCount: 0, updatedAt: '2026-01-01T00:00:00Z', lastAttempt: null, ...overrides });

test('says nothing has been sent when there are no events', () => {
  assert.match(liveStatus(catcher('healthy'), []), /Nothing sent yet/);
});

test('counts what is waiting, delivered and given up, and names the receiver state', () => {
  const events = [
    event({ attemptCount: 2 }),
    event({ attemptCount: 1 }),
    event({ status: 'delivered', attemptCount: 1 }),
    event({ status: 'failed', attemptCount: 5 }),
  ];
  assert.equal(
    liveStatus(catcher('offline'), events),
    '2 payments waiting to retry, 1 delivered, 1 gave up. The receiver is refusing connections.',
  );
});

test('uses the singular for one payment', () => {
  assert.match(liveStatus(catcher('healthy'), [event({})]), /^1 payment waiting for a first try/);
});

test('for the visitor\'s own URL it says nothing about the receiver until an attempt happened', () => {
  const own = { destinationUrl: 'https://example.com/hook', catcherMode: 'offline' };
  assert.equal(liveStatus(own, [event({})]), '1 payment waiting for a first try.');
});
