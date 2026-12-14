import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, dist, mean, median } from '../js/math.js';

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
