import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AXES, NAMES, PAD_AXES, SHIP_AXES, TWIST_AXES } from '../src/js/axes.js';
import { liveDetect, mapRows } from '../src/js/ui/axes.js';
import { DRILLS, ORDER } from '../src/js/drills/index.js';

test('the axis names, labels and built-in stick axes', () => {
  assert.deepEqual(Object.entries(AXES).map(([k, a]) => [k, a.label, a.axis, a.like]), [
    ['leftRight', 'Left / Right', 0, 'strafe'],
    ['upDown', 'Up / Down', 1, 'forwardBack'],
    ['forwardBack', 'Thrust', 1, 'upDown'],
    ['twist', 'Twist', 2, 'yaw'],
    ['yaw', 'Yaw', 2, 'twist'],
    ['strafe', 'Strafe', 0, 'leftRight']
  ]);
  assert.deepEqual(NAMES, Object.keys(AXES));
});

test('every drill declares axes: unique x/y/z slots and names from the list', () => {
  for (const id of ORDER) {
    const { axes } = DRILLS[id];
    assert.ok(axes?.length, `${id} has no axes`);
    assert.equal(new Set(axes.map(([s]) => s)).size, axes.length, `${id} repeats a slot`);
    for (const [slot, name] of axes) {
      assert.ok(['x', 'y', 'z'].includes(slot), `${id}: slot ${slot}`);
      assert.ok(name in AXES, `${id}: unknown axis name ${name}`);
    }
  }
  for (const a of Object.values(AXES)) assert.ok(!a.like || a.like in AXES);
});

test('each drill shows the axes it reads, named for what they do there', () => {
  const pad = [['x', 'leftRight'], ['y', 'upDown']], ship = [['z', 'yaw'], ['x', 'strafe'], ['y', 'forwardBack']], twist = [['z', 'twist']];
  const want = { acquire: pad, track: pad, hold: pad, coast: pad, twist, spin: twist, flip: ship, docking: ship, orbit: ship };
  for (const id of ORDER) assert.deepEqual(DRILLS[id].axes, want[id], id);
});

const rows = a => a.map(([, n]) => n);
test('mapRows: only a real stick gets Map buttons, for every name the drill shows', () => {
  assert.deepEqual(mapRows(PAD_AXES, { src: 'pad' }), ['leftRight', 'upDown']);
  assert.deepEqual(mapRows(SHIP_AXES, { src: 'pad' }), ['yaw', 'strafe', 'forwardBack']);
  assert.deepEqual(mapRows(TWIST_AXES, { src: 'pad' }), ['twist']);
  assert.deepEqual(mapRows(PAD_AXES, { src: 'mouse' }), []);
  assert.deepEqual(mapRows(PAD_AXES, { src: 'key' }), []);
});
test('liveDetect keeps Detect only while its row is still shown', () => {
  const d = { ch: 'leftRight', t: 5 };
  assert.equal(liveDetect(d, rows(PAD_AXES)), d);
  assert.equal(liveDetect({ ch: 'yaw' }, rows(PAD_AXES)), null);
  assert.equal(liveDetect(d, []), null);
  assert.equal(liveDetect(null, rows(PAD_AXES)), null);
});
