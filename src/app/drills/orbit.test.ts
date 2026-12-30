import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { BAND, CONE, inBand, inCone, orbit, targetAt } from './orbit.ts';
import { DEFAULT, DRILLS, ORDER } from './index.ts';
import { dist, ZERO } from '../math.ts';
import type { OrbitState, Settings, Vec } from '../types.ts';

// Random phases would make the tests flaky; 0 puts the target on a fixed path.
beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(() => 0));
afterEach(() => vi.restoreAllMocks());
const cfg = {
  size: 0.12,
  rounds: 2,
  reach: 0.8,
  shape: 'circle',
  thrust: 2,
  turn: 10,
  reverse: 0.5,
  lateral: 0.5,
  duration: 20,
} as Settings;
const none = { x: 0, y: 0, z: 0 };
const at = (over: Partial<OrbitState>) => ({ ...orbit.init(cfg), ...over });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const deg = (d: number) => (d * Math.PI) / 180;
// Where the target will be after the next step of ms, so a test can place the vehicle relative to it.
const tgAfter = (s: OrbitState, ms: number) => targetAt(s.ph, s.cfg.reach, (s.t + ms) / 1000);
// A vehicle `d` below the target with its nose up: the target is dead ahead.
const below = (tg: Vec, d: number) => ({ x: tg.x, y: tg.y + d });
const mid = ((BAND[0] + BAND[1]) / 2) * cfg.reach;

test('orbit strafes: stick right pushes the vehicle sideways', () => {
  const s = orbit.step(at({}), { x: 1, y: 0, z: 0 }, 100);
  assert.ok(s.vel.x > 0);
});
test('the vehicle starts at rest, away from the target', () => {
  const s = orbit.init(cfg);
  assert.deepEqual([s.vel, s.head, s.spin, s.t, s.inside, s.lost], [ZERO, 0, 0, 0, 0, 0]);
  assert.ok(dist(s.cur, s.tg) > BAND[0] * cfg.reach);
});
test('the target stays inside the arena for the whole run, whatever the phase', () => {
  for (const r of [0, 0.3, 0.7, 0.999]) {
    vi.spyOn(Math, 'random').mockImplementation(() => r);
    const s = orbit.init(cfg);
    for (let ts = 0; ts <= 90; ts += 0.5)
      assert.ok(
        Math.hypot(...Object.values(targetAt(s.ph, cfg.reach, ts))) <= cfg.reach,
        `phase ${r}, ${ts} s`,
      );
  }
});
test('the target moves slowly: under a tenth of the arena radius per second', () => {
  const s = orbit.init(cfg);
  for (let ts = 0; ts < 60; ts += 0.1)
    assert.ok(
      dist(targetAt(s.ph, cfg.reach, ts), targetAt(s.ph, cfg.reach, ts + 0.1)) / 0.1 <
        0.1 * cfg.reach,
    );
});
test('the target path scales with the active radius', () => {
  const s = orbit.init(cfg);
  const small = targetAt(s.ph, 0.4, 3),
    big = targetAt(s.ph, 0.8, 3);
  near(big.x, 2 * small.x);
  near(big.y, 2 * small.y);
});

test('the aiming cone is about 15 degrees each side of the nose', () => {
  near(CONE, deg(15));
  const tg = { x: 1, y: 0 };
  assert.equal(inCone({ x: 1, y: 1 }, 0, tg), true);
  assert.equal(inCone({ x: 1 - Math.sin(deg(14)), y: Math.cos(deg(14)) }, 0, tg), true);
  assert.equal(inCone({ x: 1 - Math.sin(deg(16)), y: Math.cos(deg(16)) }, 0, tg), false);
  assert.equal(inCone({ x: 1 + Math.sin(deg(16)), y: Math.cos(deg(16)) }, 0, tg), false);
});
test('the cone follows the heading, also across the wrap from 359 to 1 degree', () => {
  // Target straight up from the vehicle, so the bearing is 0 degrees.
  assert.equal(inCone(ZERO, deg(359), { x: 0, y: -1 }), true);
  assert.equal(inCone(ZERO, deg(-720 + 5), { x: 0, y: -1 }), true);
  assert.equal(inCone(ZERO, deg(180), { x: 0, y: -1 }), false);
  assert.equal(inCone(ZERO, Math.PI / 2, { x: 1, y: 0 }), true);
});
test('the range band has a minimum and a maximum, both scaled with the radius', () => {
  const tg = ZERO,
    lo = BAND[0] * cfg.reach,
    hi = BAND[1] * cfg.reach;
  assert.ok(lo > 0 && hi > lo);
  assert.equal(inBand({ x: 0, y: lo * 0.9 }, tg, cfg.reach), false);
  assert.equal(inBand({ x: 0, y: (lo + hi) / 2 }, tg, cfg.reach), true);
  assert.equal(inBand({ x: hi * 1.1, y: 0 }, tg, cfg.reach), false);
  assert.equal(inBand({ x: 0, y: hi * 0.6 }, tg, 0.4), false, 'a smaller radius shrinks the band');
});

test('time counts when the target is in the cone and in the band', () => {
  const s0 = at({}),
    s = orbit.step({ ...s0, cur: below(tgAfter(s0, 100), mid) }, none, 100);
  assert.equal(s.locked, true);
  assert.equal(s.inside, 100);
});
test('time does not count when only the cone holds (too close)', () => {
  const s0 = at({}),
    s = orbit.step({ ...s0, cur: below(tgAfter(s0, 100), BAND[0] * cfg.reach * 0.5) }, none, 100);
  assert.equal(s.locked, false);
  assert.equal(s.inside, 0);
});
test('time does not count when only the cone holds (too far)', () => {
  const s0 = at({}),
    s = orbit.step({ ...s0, cur: below(tgAfter(s0, 100), BAND[1] * cfg.reach * 1.1) }, none, 100);
  assert.equal(s.inside, 0);
});
test('time does not count when only the band holds (nose pointing away)', () => {
  const s0 = at({}),
    s = orbit.step({ ...s0, head: Math.PI, cur: below(tgAfter(s0, 100), mid) }, none, 100);
  assert.equal(s.locked, false);
  assert.equal(s.inside, 0);
});

test('thrust and turning use the Flip and Burn vehicle', () => {
  const up = orbit.step(at({}), { x: 0, y: -1, z: 0 }, 500);
  near(up.vel.x, 0);
  near(up.vel.y, -1);
  const turn = orbit.step(at({}), { x: 0, y: 0, z: 1 }, 100);
  near(turn.spin, 1);
  const back = orbit.step(at({}), { x: 0, y: 1, z: 0 }, 500);
  near(back.vel.y, 0.5);
});
test('speed and turn rate persist, and the wall bounces the vehicle', () => {
  const s = orbit.step(at({ vel: { x: 0.1, y: 0 }, spin: 2 }), none, 1000);
  assert.equal(s.vel.x, 0.1);
  assert.equal(s.spin, 2);
  const w = orbit.step(at({ cur: { x: 0.79, y: 0 }, vel: { x: 1, y: 0 } }), none, 100);
  assert.ok(w.cur.x <= 0.8 + 1e-9 && w.vel.x < 0);
});

test('the score is the percent of the fixed duration spent on target', () => {
  near(orbit.summarize(at({ t: 20000, inside: 10000 })).score, 50);
  near(orbit.summarize(at({ t: 20000, inside: 20000 })).score, 100);
  assert.equal(orbit.summarize(at({ t: 20000 })).score, 0);
  near(
    orbit.summarize({ ...at({ t: 20000, inside: 5000 }), cfg: { ...cfg, duration: 40 } }).score,
    12.5,
  );
});
test('the round ends at the duration, and the last frame is cut to fit it', () => {
  const s0 = at({}),
    run = orbit.step(at({ t: 19000 }), none, 500);
  assert.equal(run.done, false);
  const end = orbit.step(
    { ...s0, t: 19900, inside: 19900, cur: below(tgAfter(s0, 1000), mid) },
    none,
    1000,
  );
  assert.equal(end.done, true);
  assert.equal(end.t, 20000);
  assert.ok(end.inside <= 20000);
});
test('losing the lock is counted and shown as the secondary figure', () => {
  const s0 = at({}),
    locked = { ...s0, locked: true, lost: 2, head: Math.PI, cur: below(tgAfter(s0, 100), mid) };
  const s = orbit.step(locked, none, 100);
  assert.equal(s.lost, 3);
  assert.match(orbit.summarize(s).aux, /3/);
  // Staying unlocked does not count again, and starting unlocked is not a loss.
  assert.equal(orbit.step(s, none, 100).lost, 3);
  assert.equal(orbit.step(at({ head: Math.PI }), none, 100).lost, 0);
});
test('the same phases and inputs give the same run', () => {
  const run = () => {
    vi.spyOn(Math, 'random').mockImplementation(() => 0.37);
    let s = orbit.init(cfg);
    for (let i = 0; i < 600; i++) s = orbit.step(s, { x: 0, y: -0.4, z: Math.sin(i / 30) }, 16);
    return s;
  };
  assert.deepEqual(run(), run());
});

test('orbit is registered, Inertia stays the default, and higher is better', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.equal(DRILLS.orbit.label, 'Orbit');
  assert.equal(DEFAULT, 'coast');
  assert.equal(orbit.dir, 1);
  assert.equal(orbit.fmt(61.6), '62%');
});
