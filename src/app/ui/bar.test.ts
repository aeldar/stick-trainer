import { test } from 'vitest';
import assert from 'node:assert/strict';
import { barStyle } from './bar.ts';

test('a bar grows from the centre toward the sign of the value', () => {
  assert.equal(barStyle(0.5), 'left: 50%; width: 25%');
  assert.equal(barStyle(-0.5), 'left: 25%; width: 25%');
});
