import { test } from 'vitest';
import assert from 'node:assert/strict';
import { advance, summarizeTracking } from './tracking.ts';
import { ZERO } from '../math.ts';
import type { Settings } from '../types.ts';

const cfg = {
  size: 0.12,
  duration: 0.001,
  gain: 1,
  speed: 1,
  reach: 0.8,
  shape: 'circle',
  mode: 'abs',
} as Settings;

test('advance moves the cursor by input times gain times seconds', () => {
  const s = { cfg, cur: ZERO };
  assert.deepEqual(advance(s, { x: 1, y: 0 }, 500, ZERO), { x: 0.5, y: 0 });
});
test('advance keeps the cursor inside the full-travel circle', () => {
  const c = advance({ cfg, cur: { x: 0.9, y: 0 } }, { x: 1, y: 0 }, 5000, ZERO);
  assert.ok(Math.hypot(c.x, c.y) <= 1 + 1e-9);
});
test('summarizeTracking with no samples does not divide by zero', () => {
  assert.deepEqual(summarizeTracking({ inside: 0, sq: 0, N: 0 }), {
    score: 0,
    aux: 'RMS error 0.0% of travel',
  });
});
