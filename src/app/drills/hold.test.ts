import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { hold } from './hold.ts';
import { ZERO } from '../math.ts';
import type { Settings } from '../types.ts';

// Phases are random; zero makes the drift repeatable.
beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(() => 0));
afterEach(() => vi.restoreAllMocks());
const cfg = {
  size: 0.12,
  duration: 0.001,
  gain: 1,
  speed: 1,
  reach: 0.8,
  shape: 'circle',
  mode: 'abs',
} as Settings;

test('hold aims at the centre and finishes after the run length', () => {
  const s = hold.step(hold.init({ ...cfg, duration: 1 }), { x: 0, y: 0, z: 0 }, 1000);
  assert.deepEqual(s.tg, ZERO);
  assert.equal(s.N, 1000);
  assert.equal(s.done, true);
});
