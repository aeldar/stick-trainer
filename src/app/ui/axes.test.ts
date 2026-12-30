import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PAD_AXES, SHIP_AXES, TWIST_AXES } from '../axes.ts';
import { liveDetect, mapRows } from './axes.ts';
import type { AxisPair } from '../types.ts';

const rows = (a: readonly AxisPair[]) => a.map(([, n]) => n);
test('mapRows: only a real stick gets Map buttons, for every name the drill shows', () => {
  assert.deepEqual(mapRows(PAD_AXES, { src: 'pad' }), ['leftRight', 'upDown']);
  assert.deepEqual(mapRows(SHIP_AXES, { src: 'pad' }), ['yaw', 'strafe', 'forwardBack']);
  assert.deepEqual(mapRows(TWIST_AXES, { src: 'pad' }), ['twist']);
  assert.deepEqual(mapRows(PAD_AXES, { src: 'mouse' }), []);
  assert.deepEqual(mapRows(PAD_AXES, { src: 'key' }), []);
});
test('liveDetect keeps Detect only while its row is still shown', () => {
  const d = { ch: 'leftRight' as const, t: 5 };
  assert.equal(liveDetect(d, rows(PAD_AXES)), d);
  assert.equal(liveDetect({ ch: 'yaw' }, rows(PAD_AXES)), null);
  assert.equal(liveDetect(d, []), null);
  assert.equal(liveDetect(null, rows(PAD_AXES)), null);
});
