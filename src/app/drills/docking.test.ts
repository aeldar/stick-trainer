import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { docking, limitAt, nearLimit, PAD_LIMIT, WARN, ZONE, ZONE_LIMIT } from './docking.ts';
import { DEFAULT, DRILLS, ORDER } from './index.ts';
import { ZERO } from '../math.ts';
import type { DockingState, Settings } from '../types.ts';

// Random pads would make the tests flaky; 0 puts the first pad at a fixed spot.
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
const at = (over: Partial<DockingState>) => ({ ...docking.init(cfg), ...over });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
// Pad at the centre; the vehicle sits `d` to its right, inside the zone, moving right at speed `v`.
const flying = (d: number, v: number, over: Partial<DockingState> = {}) =>
  at({ target: ZERO, cur: { x: d, y: 0 }, vel: { x: v, y: 0 }, ...over });
// A distance inside the zone but off the pad, and the speed limit there.
const d = 0.2,
  limit = limitAt(d, cfg.size);

test('docking strafes: stick right pushes the vehicle sideways', () => {
  const s = docking.step(at({}), { x: 1, y: 0, z: 0 }, 100);
  assert.ok(s.vel.x > 0);
});
test('the vehicle starts at rest at the centre, with no crashes', () => {
  const s = docking.init(cfg);
  assert.deepEqual([s.cur, s.vel, s.head, s.spin, s.crashes, s.n], [ZERO, ZERO, 0, 0, 0, 0]);
  assert.deepEqual(s.home, { cur: ZERO, head: 0 });
});

test('far from the pad there is no speed limit', () => {
  assert.equal(limitAt(ZONE * cfg.size + 0.001, cfg.size), Infinity);
  assert.equal(limitAt(5, cfg.size), Infinity);
});
test('the limit is the zone limit at the zone edge and shrinks toward the pad', () => {
  near(limitAt(ZONE * cfg.size, cfg.size), ZONE_LIMIT);
  let prev = ZONE_LIMIT;
  for (let x = ZONE * cfg.size; x >= cfg.size; x -= 0.01) {
    const l = limitAt(x, cfg.size);
    assert.ok(l <= prev + 1e-9, `limit grows at ${x}`);
    prev = l;
  }
  near(limitAt(cfg.size, cfg.size), PAD_LIMIT);
});
test('on the pad the limit is a low constant, below the zone limit', () => {
  assert.ok(PAD_LIMIT < ZONE_LIMIT);
  near(limitAt(0, cfg.size), PAD_LIMIT);
  near(limitAt(cfg.size / 2, cfg.size), PAD_LIMIT);
});
test('the zone is a few times the pad radius and scales with the ring size', () => {
  assert.ok(ZONE > 2 && ZONE < 3);
  assert.equal(limitAt(0.2, 0.05), Infinity);
  assert.ok(limitAt(0.2, 0.12) < Infinity);
});

test('the warning starts below the limit, and only inside the zone', () => {
  assert.ok(WARN > 0.5 && WARN < 1);
  assert.equal(nearLimit(flying(d, limit * (WARN + 0.05))), true);
  assert.equal(nearLimit(flying(d, limit * (WARN - 0.05))), false);
  assert.equal(nearLimit(flying(0.6, 1)), false);
});

test('going over the limit inside the zone is a crash', () => {
  const s = docking.step(flying(d, limit + 0.1), none, 10);
  assert.equal(s.crashes, 1);
});
test('going under the limit inside the zone is not a crash', () => {
  const s = docking.step(flying(d, limit - 0.1), none, 10);
  assert.equal(s.crashes, 0);
  assert.ok(s.vel.x > 0, 'the vehicle keeps its speed');
});
test('flying fast far from the pad is not a crash', () => {
  const s = docking.step(flying(0.6, 1), none, 10);
  assert.equal(s.crashes, 0);
});
test('crossing the pad too fast is a crash', () => {
  const s = docking.step(flying(0.05, PAD_LIMIT + 0.1), none, 10);
  assert.equal(s.crashes, 1);
});
test('a crash sends the vehicle back to the round start at rest, and the clock keeps running', () => {
  const home = { cur: { x: -0.5, y: 0.2 }, head: 1 };
  const s = docking.step(
    flying(d, limit + 0.1, { home, t: 3000, head: 2, spin: 1.5, hold: 200, inRing: true }),
    none,
    10,
  );
  assert.deepEqual([s.cur, s.vel, s.head, s.spin], [home.cur, ZERO, 1, 0]);
  assert.equal(s.t, 3010);
  assert.equal(s.hold, 0);
  assert.equal(s.inRing, false);
  assert.equal(s.crashes, 1);
  assert.deepEqual(s.target, ZERO, 'the pad stays where it is');
  assert.equal(s.n, 0);
});
test('a crash is not counted as an overshoot, and crashes add up', () => {
  const s = docking.step(flying(d, limit + 0.1, { crashes: 2, over: 1, inRing: true }), none, 10);
  assert.equal(s.crashes, 3);
  assert.equal(s.over, 1);
});
test('after a crash the vehicle is at rest, so it is not a crash again', () => {
  const crashed = docking.step(
    flying(d, limit + 0.1, { home: { cur: { x: d, y: 0 }, head: 0 } }),
    none,
    10,
  );
  const next = docking.step(crashed, none, 10);
  assert.equal(next.crashes, 1);
});

test('stopping on the pad for the settle time docks and finishes the round', () => {
  const s = docking.step(at({ target: ZERO }), none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.times.length, 1);
  assert.equal(s.crashes, 0);
});
test('with a max settle speed set, moving on the pad faster than it does not dock', () => {
  const s = docking.step(
    {
      ...at({ target: ZERO, vel: { x: PAD_LIMIT / 2, y: 0 } }),
      cfg: { ...cfg, settleSpeed: PAD_LIMIT / 4 },
    },
    none,
    SETTLE_MS,
  );
  assert.equal(s.n, 0);
  assert.equal(s.crashes, 0);
});
test('the next round starts where the last one ended, with a new pad, the same heading and its own home', () => {
  const s = docking.step(at({ target: ZERO, head: 1, spin: 0.01 }), none, SETTLE_MS);
  assert.equal(s.n, 1);
  assert.equal(s.head, 1 + (0.01 * SETTLE_MS) / 1000);
  assert.notDeepEqual(s.target, ZERO);
  assert.deepEqual(s.home, { cur: s.cur, head: s.head });
});
test('the round time counts the crashes and leaves out the settle time', () => {
  const home = { cur: { x: -0.5, y: 0 }, head: 0 };
  const crashed = docking.step(flying(d, limit + 0.1, { home, t: 4000 }), none, 10);
  const s = docking.step({ ...crashed, cur: ZERO, target: ZERO }, none, SETTLE_MS);
  assert.equal(s.times[0], 4010);
});
test('the run ends after the last round', () => {
  const s = docking.step(at({ target: ZERO, n: 1 }), none, SETTLE_MS);
  assert.equal(s.done, true);
});
test('the pad stays inside the arena, round after round', () => {
  for (const shape of ['circle', 'square'] as const)
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      vi.spyOn(Math, 'random').mockImplementation(() => r);
      const c = { ...cfg, shape, rounds: 20 };
      let s = docking.init(c);
      for (let i = 0; i < 20; i++) {
        const { x, y } = s.target;
        assert.ok(
          shape === 'circle'
            ? Math.hypot(x, y) <= c.reach + 1e-9
            : Math.max(Math.abs(x), Math.abs(y)) <= c.reach + 1e-9,
          `${shape} ${r}: ${x}, ${y}`,
        );
        s = docking.step({ ...s, cur: s.target, vel: ZERO }, none, SETTLE_MS);
      }
      assert.equal(s.done, true);
    }
});

test('thrust, turning and walls use the Flip and Burn vehicle', () => {
  const up = docking.step(at({ target: { x: 0.7, y: 0.7 } }), { x: 0, y: -1, z: 0 }, 500);
  near(up.vel.y, -1);
  const turn = docking.step(at({ target: { x: 0.7, y: 0.7 } }), { x: 0, y: 0, z: 1 }, 100);
  near(turn.spin, 1);
  const wall = docking.step(
    at({ target: { x: -0.7, y: 0 }, cur: { x: 0.79, y: 0 }, vel: { x: 1, y: 0 } }),
    none,
    100,
  );
  assert.ok(wall.cur.x <= 0.8 + 1e-9 && wall.vel.x < 0);
});

test('the score is the median time per round and the secondary figure counts the crashes', () => {
  const r = docking.summarize(at({ times: [3000, 9000, 5000], crashes: 4 }));
  assert.equal(r.score, 5000);
  assert.match(r.aux, /4/);
  assert.match(r.aux, /rash/);
  assert.equal(docking.summarize(at({ times: [2000, 4000] })).score, 3000);
});
test('the same pads and inputs give the same run', () => {
  const run = () => {
    vi.spyOn(Math, 'random').mockImplementation(() => 0.37);
    let s = docking.init({ ...cfg, rounds: 50 });
    for (let i = 0; i < 1500; i++) s = docking.step(s, { x: 0, y: -0.6, z: Math.sin(i / 40) }, 16);
    return s;
  };
  assert.deepEqual(run(), run());
});

test('docking is registered, Inertia stays the default, and lower is better', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.equal(DRILLS.docking.label, 'Docking');
  assert.equal(docking.id, 'docking');
  assert.equal(DEFAULT, 'coast');
  assert.equal(docking.dir, -1);
  assert.equal(docking.fmt(1234.4), '1234 ms');
});
