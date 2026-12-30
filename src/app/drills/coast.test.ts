import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { bounce, coast, NO_SPEED_LIMIT, settleMs, settleSpeed, spin } from './coast.ts';
import { DEFAULT, DRILLS, ORDER } from './index.ts';
import { ZERO } from '../math.ts';
import type { CoastState, Drill, RoundState, Settings } from '../types.ts';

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
} as Settings;
// The settle time the tests' cfg asks for, in ms.
const SETTLE_MS = 500;
const none = { x: 0, y: 0, z: 0 };
const at = (drill: Drill<CoastState>, over: Partial<RoundState>) => ({
  ...drill.init(cfg),
  ...over,
});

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
  const cur = { x: 0.1, y: 0.1 },
    vel = { x: 1, y: 1 };
  assert.deepEqual(bounce(cur, vel, 'circle', 0.8), { cur, vel });
});
test('stopping inside the ring for the settle time finishes a round', () => {
  const s0 = at(coast, { target: ZERO, cur: ZERO });
  const s = coast.step(s0, none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.times.length, 1);
});
test('with a settle time of zero, being slow inside the ring finishes the round at once', () => {
  const s = coast.step(
    { ...at(coast, { target: ZERO, cur: ZERO }), cfg: { ...cfg, settle: 0 } },
    none,
    10,
  );
  assert.equal(s.n, 1);
});
test('with a settle time of zero, being outside the ring does not finish the round', () => {
  const s = coast.step(
    { ...at(coast, { target: { x: 0.5, y: 0 }, cur: ZERO }), cfg: { ...cfg, settle: 0 } },
    none,
    10,
  );
  assert.equal(s.n, 0);
});
test('with a settle time of zero and a max settle speed, flying through the ring too fast does not finish the round', () => {
  const s = coast.step(
    {
      ...at(coast, { target: ZERO, cur: ZERO, vel: { x: 0.5, y: 0 } }),
      cfg: { ...cfg, settle: 0, settleSpeed: 0.1 },
    },
    none,
    10,
  );
  assert.equal(s.n, 0);
});
test('by default a fly-through counts once it has stayed in the ring for the settle time', () => {
  // A short settle time, so the fast cursor is still inside the ring when it ends.
  const s = coast.step(
    {
      ...at(coast, { target: ZERO, cur: ZERO, vel: { x: 0.5, y: 0 } }),
      cfg: { ...cfg, settle: 0.1 },
    },
    none,
    100,
  );
  assert.equal(s.n, 1);
});
test('going over the max settle speed inside the ring restarts the settle time', () => {
  const c = { ...cfg, settleSpeed: 0.3 };
  const slow = coast.step(
    { ...at(coast, { target: ZERO, cur: ZERO, vel: { x: 0.1, y: 0 } }), cfg: c },
    none,
    100,
  );
  assert.equal(slow.hold, 100);
  const fast = coast.step({ ...slow, vel: { x: 0.6, y: 0 } }, none, 10);
  assert.equal(fast.hold, 0);
});
test('the top of the max settle speed slider means no limit', () => {
  assert.equal(settleSpeed({ settleSpeed: NO_SPEED_LIMIT }), Infinity);
  assert.equal(settleSpeed({}), Infinity);
  assert.equal(settleSpeed({ settleSpeed: 0.3 }), 0.3);
});
test('a shorter settle time finishes sooner', () => {
  const s = coast.step(
    { ...at(coast, { target: ZERO, cur: ZERO }), cfg: { ...cfg, settle: 0.1 } },
    none,
    100,
  );
  assert.equal(s.n, 1);
});
test('a config without a settle time uses the default', () => {
  assert.equal(settleMs({}), 1000);
});
test('with a max settle speed set, flying through the ring too fast does not count as stopping', () => {
  const s = coast.step(
    {
      ...at(coast, { target: ZERO, cur: ZERO, vel: { x: 0.5, y: 0 } }),
      cfg: { ...cfg, settleSpeed: 0.1 },
    },
    none,
    20,
  );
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
