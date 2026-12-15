import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { bounce, coast, spin, SETTLE_MS } from '../js/drills/coast.js';
import { DEFAULT, DRILLS, ORDER } from '../js/drills/index.js';
import { ZERO } from '../js/math.js';

// Random targets would make the tests flaky; 0 puts the first target at a fixed spot.
beforeEach(() => mock.method(Math, 'random', () => 0));
afterEach(() => mock.restoreAll());
const cfg = { size: 0.12, rounds: 2, reach: 0.8, shape: 'circle', thrust: 2 };
const none = { x: 0, y: 0, z: 0 };
const at = (drill, over) => ({ ...drill.init(cfg), ...over });

test('thrust changes velocity, and velocity moves the cursor', () => {
  const s = coast.step(coast.init(cfg), { x: 1, y: 0, z: 0 }, 500);
  assert.equal(s.vel.x, 1);
  assert.equal(s.cur.x, 0.5);
});
test('with the stick released the cursor keeps its velocity (flight assist off)', () => {
  const s = coast.step(at(coast, { vel: { x: 0.3, y: 0 } }), none, 1000);
  assert.equal(s.vel.x, 0.3);
  assert.ok(Math.abs(s.cur.x - 0.3) < 1e-9);
});
test('the wall sends the cursor back with less speed', () => {
  const r = bounce({ x: 0.9, y: 0 }, { x: 1, y: 0 }, 'circle', 0.8);
  assert.ok(Math.abs(r.cur.x - 0.8) < 1e-9);
  assert.ok(r.vel.x < 0 && r.vel.x > -1);
});
test('a square wall only reverses the axis that hit it', () => {
  const r = bounce({ x: 0.9, y: 0.2 }, { x: 1, y: 0.5 }, 'square', 0.8);
  assert.ok(r.vel.x < 0);
  assert.equal(r.vel.y, 0.5);
});
test('inside the wall nothing changes', () => {
  const cur = { x: 0.1, y: 0.1 }, vel = { x: 1, y: 1 };
  assert.deepEqual(bounce(cur, vel, 'circle', 0.8), { cur, vel });
});
test('stopping inside the ring for the settle time finishes a round', () => {
  const s0 = at(coast, { target: ZERO, cur: ZERO });
  const s = coast.step(s0, none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.times.length, 1);
});
test('flying through the ring too fast does not count as stopping', () => {
  const s = coast.step(at(coast, { target: ZERO, cur: ZERO, vel: { x: 0.5, y: 0 } }), none, 20);
  assert.equal(s.hold, 0);
});
test('leaving the ring after entering it counts one overshoot', () => {
  const inside = coast.step(at(coast, { target: ZERO, cur: ZERO, vel: { x: 1, y: 0 } }), none, 10);
  assert.equal(inside.over, 0);
  const out = coast.step({ ...inside, cur: { x: 0.2, y: 0 } }, none, 10);
  assert.equal(out.over, 1);
});
test('the run ends after the last round and reports the overshoots', () => {
  const s = coast.step(at(coast, { target: ZERO, cur: ZERO, n: 1, over: 3 }), none, SETTLE_MS);
  assert.equal(s.done, true);
  assert.match(coast.summarize(s).aux, /3/);
});
test('spin uses only the twist axis', () => {
  const s = spin.step(spin.init(cfg), { x: 1, y: 1, z: 0.5 }, 100);
  assert.equal(s.vel.x, 0.1);
  assert.equal(s.cur.y, 0);
});
test('coast and spin are registered', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.ok(ORDER.includes('coast') && ORDER.includes('spin'));
});
test('Inertia is the default drill, and the chips use the new labels with the old ids', () => {
  assert.equal(DEFAULT, 'coast');
  assert.equal(DRILLS.coast.label, 'Inertia');
  assert.equal(DRILLS.spin.label, 'Inertia Twist');
});
