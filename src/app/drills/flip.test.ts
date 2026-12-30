import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { flip } from './flip.ts';
import { DEFAULT, DRILLS, ORDER } from './index.ts';
import { DEFAULTS } from '../settings.ts';
import { ZERO } from '../math.ts';
import type { FlipState, Settings } from '../types.ts';

// Random targets would make the tests flaky; 0 puts the first target at a fixed spot.
beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(() => 0));
afterEach(() => vi.restoreAllMocks());
const cfg = {
  size: 0.12,
  rounds: 2,
  reach: 0.8,
  shape: 'circle',
  settle: 0.5,
  thrust: 2,
  turn: 10,
  reverse: 0.5,
  lateral: 0.5,
} as Settings;
// The settle time the tests' cfg asks for, in ms.
const SETTLE_MS = 500;
const none = { x: 0, y: 0, z: 0 };
const at = (over: Partial<FlipState>) => ({ ...flip.init(cfg), ...over });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('the vehicle starts at the centre, at rest, heading up', () => {
  const s = flip.init(cfg);
  assert.deepEqual([s.cur, s.vel, s.head, s.spin], [ZERO, ZERO, 0, 0]);
});
test('pushing the stick forward thrusts along the nose', () => {
  const up = flip.step(at({}), { x: 0, y: -1, z: 0 }, 500);
  near(up.vel.x, 0);
  near(up.vel.y, -1);
  const right = flip.step(at({ head: Math.PI / 2 }), { x: 0, y: -1, z: 0 }, 500);
  near(right.vel.x, 1);
  near(right.vel.y, 0);
});
test('pulling the stick back thrusts backward, at the reverse share of forward thrust', () => {
  const s = flip.step(at({}), { x: 0, y: 1, z: 0 }, 500);
  near(s.vel.y, 0.5);
});
test('a reverse setting of 1 brakes as hard as it accelerates', () => {
  const s = flip.step({ ...at({}), cfg: { ...cfg, reverse: 1 } }, { x: 0, y: 1, z: 0 }, 500);
  near(s.vel.y, 1);
});
test('reverse thrust is weaker than forward thrust by default', () => {
  assert.ok(DEFAULTS.reverse > 0 && DEFAULTS.reverse < 1);
});
test('stick right pushes the vehicle to its right', () => {
  const s = flip.step(at({}), { x: 1, y: 0, z: 0 }, 500);
  near(s.vel.x, 0.5);
  near(s.vel.y, 0);
});
test('the sideways push turns with the nose', () => {
  // Nose to the right: the vehicle's right is down the screen.
  const s = flip.step(at({ head: Math.PI / 2 }), { x: 1, y: 0, z: 0 }, 500);
  near(s.vel.x, 0);
  near(s.vel.y, 0.5);
});
test('stick left pushes the other way', () => {
  const s = flip.step(at({}), { x: -1, y: 0, z: 0 }, 500);
  near(s.vel.x, -0.5);
});
test('a lateral setting of 1 strafes as hard as the main engine burns', () => {
  const s = flip.step({ ...at({}), cfg: { ...cfg, lateral: 1 } }, { x: 1, y: 0, z: 0 }, 500);
  near(s.vel.x, 1);
});
test('lateral thrust is weaker than forward thrust by default', () => {
  assert.ok(DEFAULTS.lateral > 0 && DEFAULTS.lateral < 1);
});
test('twist changes the turn rate, not the position', () => {
  const s = flip.step(at({}), { x: 0, y: 0, z: 1 }, 100);
  near(s.spin, 1);
  assert.deepEqual(s.vel, ZERO);
  assert.deepEqual(s.cur, ZERO);
});
test('the vehicle keeps turning after the twist input stops (flight assist off)', () => {
  const s = flip.step(at({ spin: 2, head: 0.5 }), none, 1000);
  assert.equal(s.spin, 2);
  near(s.head, 2.5);
});
test('the velocity carries on in the direction it was gained, whatever the heading', () => {
  const s = flip.step(at({ vel: { x: 0.3, y: 0 }, head: 2 }), none, 1000);
  assert.equal(s.vel.x, 0.3);
  near(s.cur.x, 0.3);
});
test('stopping inside the ring for the settle time finishes a round', () => {
  const s = flip.step(at({ target: ZERO }), none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.times.length, 1);
});
test('the heading, turn rate and velocity carry over into the next round', () => {
  const s = flip.step(at({ target: ZERO, head: 1, spin: 0.01 }), none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.head, 1 + (0.01 * SETTLE_MS) / 1000);
  assert.equal(s.spin, 0.01);
});
test('flying through the ring counts by default, whatever the speed', () => {
  const s = flip.step(at({ target: ZERO, vel: { x: 0.5, y: 0 } }), none, 20);
  assert.equal(s.hold, 20);
});
test('with a max settle speed set, flying through the ring faster than it does not count', () => {
  const s = flip.step(
    { ...at({ target: ZERO, vel: { x: 0.5, y: 0 } }), cfg: { ...cfg, settleSpeed: 0.1 } },
    none,
    20,
  );
  assert.equal(s.hold, 0);
});
test('leaving the ring after entering it counts one overshoot', () => {
  const inside = flip.step(at({ target: ZERO, vel: { x: 1, y: 0 } }), none, 10);
  assert.equal(inside.over, 0);
  const out = flip.step({ ...inside, cur: { x: 0.2, y: 0 } }, none, 10);
  assert.equal(out.over, 1);
});
test('the run ends after the last round and reports the overshoots', () => {
  const s = flip.step(at({ target: ZERO, n: 1, over: 3 }), none, SETTLE_MS);
  assert.equal(s.done, true);
  assert.match(flip.summarize(s).aux, /3/);
});
test('the wall bounces the vehicle like in Inertia', () => {
  const s = flip.step(at({ cur: { x: 0.79, y: 0 }, vel: { x: 1, y: 0 } }), none, 100);
  assert.ok(s.cur.x <= 0.8 + 1e-9 && s.vel.x < 0);
});
test('flip is registered, and Inertia stays the default', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.equal(DRILLS.flip.label, 'Flip and Burn');
  assert.equal(DEFAULT, 'coast');
});
test('the turn setting has a default that takes about a second to flip 180 degrees', () => {
  // Full twist: speed up for half the time, slow down for the other half, so angle = turn * t^2 / 4.
  const t = 2 * Math.sqrt(Math.PI / DEFAULTS.turn);
  assert.ok(t > 0.8 && t < 1.2, `flip takes ${t.toFixed(2)} s`);
});
