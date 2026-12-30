import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { acquire, twist } from './acquire.ts';
import type { AcquireState, Drill, Settings, Stick } from '../types.ts';

const cfg = { rounds: 2, size: 0.12, reach: 0.8, shape: 'circle' } as Settings;
const origin = { x: 0, y: 0, z: 0 };
beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(() => 0.5));
afterEach(() => vi.restoreAllMocks());

// Each step is what the stick pushes, and for how many ms.
type Step = [Partial<Stick>, number];
const run = (drill: Drill<AcquireState>, s: AcquireState, steps: Step[]) =>
  steps.reduce((st, [p, dt]) => drill.step(st, { ...origin, ...p }, dt), s);
const centre: Step[] = [
  [{}, 100],
  [{}, 100],
  [{}, 100],
];

test('the centre gate needs 250 ms of holding still', () => {
  let s = run(acquire, acquire.init(cfg), centre.slice(0, 2));
  assert.equal(s.phase, 'center');
  s = run(acquire, s, centre.slice(2));
  assert.equal(s.phase, 'go');
  assert.ok(s.target.x < 0);
});
test('a round ends after holding on the target for 400 ms; its time excludes the hold', () => {
  let s = run(acquire, acquire.init(cfg), centre);
  const on = { x: s.target.x, y: s.target.y };
  s = run(acquire, s, [
    [{}, 300],
    [on, 100],
    [on, 400],
  ]);
  assert.equal(s.n, 1);
  assert.equal(s.phase, 'center');
  assert.equal(s.times[0], 300);
  assert.ok(s.effs[0] > 0.99 && s.effs[0] <= 1);
  assert.equal(s.done, false);
});
test('the run is done after cfg.rounds rounds, and summarize reports median time and efficiency', () => {
  let s = acquire.init(cfg);
  for (let i = 0; i < 2; i++) {
    s = run(acquire, s, centre);
    const on = { x: s.target.x, y: s.target.y };
    s = run(acquire, s, [
      [{}, 300],
      [on, 100],
      [on, 400],
    ]);
  }
  assert.equal(s.done, true);
  assert.deepEqual(acquire.summarize(s), { score: 300, aux: 'Path efficiency 100%' });
});
test('twist reads only the twist axis', () => {
  let s = run(twist, twist.init(cfg), centre);
  assert.deepEqual(s.target, { x: 0.55 * 0.8, y: 0 });
  s = run(twist, s, [[{ x: 9, y: 9, z: 0 }, 400]]);
  assert.equal(s.n, 0);
  s = run(twist, s, [[{ x: 9, y: 9, z: 0.55 * 0.8 }, 400]]);
  assert.equal(s.n, 1);
});
test('drill metadata for the UI', () => {
  assert.deepEqual(
    [acquire.id, acquire.dims, acquire.dir, twist.dims, twist.dir],
    ['acquire', 2, -1, 1, -1],
  );
  assert.equal(acquire.fmt(123.4), '123 ms');
});
