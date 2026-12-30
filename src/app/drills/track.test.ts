import { test, beforeEach, afterEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { summarizeTracking } from './tracking.ts';
import { track } from './track.ts';
import type { Settings } from '../types.ts';

// Phases are random; zero makes the moving target start at the centre.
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

test('track in absolute mode scores time spent inside the ring', () => {
  const s = track.step(track.init(cfg), { x: 0, y: 0, z: 0 }, 1);
  assert.equal(s.done, true);
  assert.equal(s.inside, 1);
  assert.equal(summarizeTracking(s).score, 100);
});
test('track far from the target scores 0 and reports RMS error', () => {
  const s = track.step(track.init(cfg), { x: 0.9, y: 0, z: 0 }, 1);
  const r = summarizeTracking(s);
  assert.equal(r.score, 0);
  assert.match(r.aux, /^RMS error \d+\.\d% of travel$/);
});
test('track in rate mode integrates the stick', () => {
  const s = track.step(
    track.init({ ...cfg, mode: 'rate', duration: 10 }),
    { x: 1, y: 0, z: 0 },
    500,
  );
  assert.equal(s.cur.x, 0.5);
});
