import test from 'node:test';
import assert from 'node:assert/strict';

import { letterAt, letterOpacity, stampLook, quint } from '../src/components/mailMotion.js';

const layout = { A: [205, 228], B: [985, 228], C: [600, 228], bend: [800, 410] };

// 60 frames a second for a 14 second loop.
const FRAMES = 14 * 60;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('the letter never jumps between two frames', () => {
  let previous = letterAt(0, layout).at;
  let fastest = 0;
  for (let i = 1; i <= FRAMES; i += 1) {
    const now = letterAt(i / FRAMES, layout).at;
    fastest = Math.max(fastest, gap(previous, now));
    previous = now;
  }
  // The longest leg is 780 units over about 3.6 seconds, so a frame should move far less than 12.
  assert.ok(fastest < 12, `moved ${fastest.toFixed(1)} units in one frame`);
});

test('the turn only ever changes a little between two frames', () => {
  let previous = letterAt(0, layout).lean;
  let biggest = 0;
  for (let i = 1; i <= FRAMES; i += 1) {
    const now = letterAt(i / FRAMES, layout).lean;
    // A full spin is -360, which looks the same as 0, so compare the turn modulo 360.
    const change = Math.abs((((now - previous) % 360) + 540) % 360 - 180);
    biggest = Math.max(biggest, change);
    previous = now;
  }
  assert.ok(biggest < 12, `turned ${biggest.toFixed(1)} degrees in one frame`);
});

test('the letter starts at the shop, bounces off the server and ends at the server', () => {
  assert.deepEqual(letterAt(0, layout).at, layout.A);
  assert.deepEqual(letterAt(0.3, layout).at, layout.B);
  assert.deepEqual(letterAt(0.62, layout).at, layout.C);
  assert.deepEqual(letterAt(0.9, layout).at, layout.B);
});

test('the letter fades in at the start and out at the end', () => {
  assert.equal(letterOpacity(0), 0);
  assert.equal(letterOpacity(0.5), 1);
  assert.equal(letterOpacity(1), 0);
});

test('a stamp lands a little large, settles, then fades out', () => {
  assert.equal(stampLook(0.1, 0.3, 0.6).opacity, 0);
  assert.ok(stampLook(0.3, 0.3, 0.6).scale > 1.3);
  assert.equal(stampLook(0.5, 0.3, 0.6).scale, 1);
  assert.equal(stampLook(0.5, 0.3, 0.6).opacity, 1);
  assert.equal(stampLook(0.7, 0.3, 0.6).opacity, 0);
});

test('the easing starts and ends gently', () => {
  assert.equal(quint(0), 0);
  assert.equal(quint(1), 1);
  assert.ok(quint(0.05) < 0.01);
});
