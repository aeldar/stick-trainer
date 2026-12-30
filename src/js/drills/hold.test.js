import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { hold } from './hold.js';
import { ZERO } from '../math.js';

// Phases are random; zero makes the moving target start at the centre.
beforeEach(() => mock.method(Math, 'random', () => 0));
afterEach(() => mock.restoreAll());
const cfg = { size: 0.12, duration: 0.001, gain: 1, speed: 1, reach: 0.8, shape: 'circle', mode: 'abs' };

test('hold aims at the centre and finishes after the run length', () => {
  const s = hold.step(hold.init({ ...cfg, duration: 1 }), { x: 0, y: 0 }, 1000);
  assert.deepEqual(s.tg, ZERO);
  assert.equal(s.N, 1000);
  assert.equal(s.done, true);
});
