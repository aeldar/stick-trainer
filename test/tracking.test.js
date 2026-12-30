import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { advance, summarizeTracking } from '../src/js/drills/tracking.js';
import { track } from '../src/js/drills/track.js';
import { hold } from '../src/js/drills/hold.js';
import { DRILLS, ORDER } from '../src/js/drills/index.js';
import { ZERO } from '../src/js/math.js';

// Phases are random; zero makes the moving target start at the centre.
beforeEach(() => mock.method(Math, 'random', () => 0));
afterEach(() => mock.restoreAll());
const cfg = { size: 0.12, duration: 0.001, gain: 1, speed: 1, reach: 0.8, shape: 'circle', mode: 'abs' };

test('advance moves the cursor by input times gain times seconds', () => {
  const s = { cfg, cur: ZERO };
  assert.deepEqual(advance(s, { x: 1, y: 0 }, 500, ZERO), { x: 0.5, y: 0 });
});
test('advance keeps the cursor inside the full-travel circle', () => {
  const c = advance({ cfg, cur: { x: 0.9, y: 0 } }, { x: 1, y: 0 }, 5000, ZERO);
  assert.ok(Math.hypot(c.x, c.y) <= 1 + 1e-9);
});
test('track in absolute mode scores time spent inside the ring', () => {
  const s = track.step(track.init(cfg), { x: 0, y: 0 }, 1);
  assert.equal(s.done, true);
  assert.equal(s.inside, 1);
  assert.equal(summarizeTracking(s).score, 100);
});
test('track far from the target scores 0 and reports RMS error', () => {
  const s = track.step(track.init(cfg), { x: 0.9, y: 0 }, 1);
  const r = summarizeTracking(s);
  assert.equal(r.score, 0);
  assert.match(r.aux, /^RMS error \d+\.\d% of travel$/);
});
test('track in rate mode integrates the stick', () => {
  const s = track.step(track.init({ ...cfg, mode: 'rate', duration: 10 }), { x: 1, y: 0 }, 500);
  assert.equal(s.cur.x, 0.5);
});
test('hold aims at the centre and finishes after the run length', () => {
  const s = hold.step(hold.init({ ...cfg, duration: 1 }), { x: 0, y: 0 }, 1000);
  assert.deepEqual(s.tg, ZERO);
  assert.equal(s.N, 1000);
  assert.equal(s.done, true);
});
test('summarizeTracking with no samples does not divide by zero', () => {
  assert.deepEqual(summarizeTracking({ inside: 0, sq: 0, N: 0 }), { score: 0, aux: 'RMS error 0.0% of travel' });
});
test('registry order matches the drills', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.equal(DRILLS.hold.fmt(55.4), '55%');
});
