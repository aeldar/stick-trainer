import { test } from 'vitest';
import assert from 'node:assert/strict';
import { AXES, NAMES } from './axes.ts';

test('the axis names, labels and built-in stick axes', () => {
  assert.deepEqual(
    Object.entries(AXES).map(([k, a]) => [k, a.label, a.axis, a.like]),
    [
      ['leftRight', 'Left / Right', 0, 'strafe'],
      ['upDown', 'Up / Down', 1, 'forwardBack'],
      ['forwardBack', 'Thrust', 1, 'upDown'],
      ['twist', 'Twist', 2, 'yaw'],
      ['yaw', 'Yaw', 2, 'twist'],
      ['strafe', 'Strafe', 0, 'leftRight'],
    ],
  );
  assert.deepEqual(NAMES, Object.keys(AXES));
});
