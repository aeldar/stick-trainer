import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { inArea, newTarget, posOf, toDisc } from './area.ts';
import { ZERO } from '../math.ts';
import type { Settings } from '../types.ts';

test('toDisc leaves inside points alone and scales outside points to the radius', () => {
  assert.deepEqual(toDisc({ x: 0.1, y: 0 }, 0.5), { x: 0.1, y: 0 });
  const v = toDisc({ x: 3, y: 4 }, 1);
  assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-12);
});
test('inArea clamps a square per axis', () =>
  assert.deepEqual(inArea({ x: 2, y: -2 }, 'square', 1), { x: 1, y: -1 }));
test('posOf: 2D uses x,y, 1D uses the twist axis', () => {
  assert.deepEqual(posOf(2, { x: 1, y: 2, z: 3 }), { x: 1, y: 2 });
  assert.deepEqual(posOf(1, { x: 9, y: 9, z: 0.4 }), { x: 0.4, y: 0 });
});
test('newTarget in 1D stays on the axis and inside reach', () => {
  const cfg: Pick<Settings, 'reach' | 'shape'> = { reach: 0.8, shape: 'circle' };
  for (let i = 0; i < 50; i++) {
    const t = newTarget(1, ZERO, 0.1, cfg);
    assert.equal(t.y, 0);
    assert.ok(Math.abs(t.x) <= 0.8);
  }
});
test('newTarget falls back when no candidate is far enough', () => {
  vi.spyOn(Math, 'random').mockImplementation(() => 0.5);
  assert.deepEqual(newTarget(1, ZERO, 0.35, { reach: 0.8, shape: 'circle' }), {
    x: 0.55 * 0.8,
    y: 0,
  });
  vi.restoreAllMocks();
});
