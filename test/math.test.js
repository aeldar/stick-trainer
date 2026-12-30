import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, dist, mean, median, padSize } from '../src/js/math.js';

test('clamp limits both ends', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
});
test('dist is euclidean', () => assert.equal(dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5));
test('mean', () => {
  assert.equal(mean([]), 0);
  assert.equal(mean([1, 2, 3]), 2);
});
test('median', () => {
  assert.equal(median([]), 0);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
});
test('padSize fits the smaller side', () => {
  assert.equal(padSize(800, 500), 500);
  assert.equal(padSize(300, 2000), 300);
});
test('padSize respects the limits', () => {
  assert.equal(padSize(800, 200), 280);
  assert.equal(padSize(2000, 2000), 900);
  assert.equal(padSize(800.9, 900), 800);
});
