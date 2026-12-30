import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PAD_AXES, SHIP_AXES, TWIST_AXES } from '../axes.ts';
import { axesView, chanPadFor, liveDetect, mapRows, remapped } from './axes.ts';
import { templateText } from '../../../test/template-text.ts';
import type { AxisName, AxisPair, InputFrame, Settings } from '../types.ts';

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

const on = { map() {}, detect() {}, device() {}, axis() {}, flip() {} };
const pad = { id: 'A', axes: [0, 0] };
const frame = (src: 'pad' | 'key'): InputFrame => ({
  src,
  x: 0.25,
  y: 0,
  z: 0,
  raw: [0, 0],
  rawBy: { A: [0, 0] },
  by: { leftRight: 'A', upDown: 'A' },
  pad: src === 'pad' ? pad : null,
  key: src === 'pad' ? 'A' : null,
  devs: src === 'pad' ? [{ key: 'A', pad }] : [],
  pads: [],
});
const view = (src: 'pad' | 'key', open: AxisName[], maps: Settings['maps'] = {}) =>
  templateText(
    axesView({
      p: frame(src),
      axes: PAD_AXES,
      open: new Set(open),
      detecting: null,
      settings: { maps },
      on,
    }),
  );

// Also the case of a stick unplugged while its panel is open: the name stays in `open`.
test('without a stick there is no Map button or panel, only the keyboard note', () => {
  const t = view('key', ['leftRight']);
  assert.doesNotMatch(t, /aria-expanded|Detect/);
  assert.match(t, /Keyboard demo/);
});
test('an open row shows its panel; one device means no device list', () => {
  const t = view('pad', ['leftRight']);
  assert.equal(t.match(/Detect/g)?.length, 1);
  assert.doesNotMatch(t, /device"/);
});
test('each row shows its value', () => {
  assert.match(view('pad', []), />\s*0\.25\s*</);
});
// Marking no option would leave the browser and live() disagreeing on every frame.
test('a saved axis the stick does not have shows the first one', () => {
  const t = view('pad', ['leftRight'], { A: { leftRight: { axis: 5, inv: false } } });
  assert.match(t, /value="?0"? \.selected="?true/);
});

test('with two devices a row lists both and marks its own, with that device’s axes', () => {
  const devs = [
    { key: 'A', pad },
    { key: 'B', pad: { id: 'B', axes: [0, 0, 0] } },
  ];
  const t = templateText(
    axesView({
      p: { ...frame('pad'), by: { leftRight: 'B', upDown: 'A' }, devs },
      axes: PAD_AXES,
      open: new Set<AxisName>(['leftRight']),
      detecting: null,
      settings: { maps: {} },
      on,
    }),
  );
  assert.match(t, /value="?A"? \.selected="?false[\s\S]*value="?B"? \.selected="?true/);
  assert.match(t, /Axis 2/);
});
test('a picked device is stored for its row, and the main device stores nothing', () => {
  assert.deepEqual(chanPadFor({ chanPad: {} }, 'A', 'leftRight', 'B'), { leftRight: 'B' });
  assert.deepEqual(chanPadFor({ chanPad: { leftRight: 'B' } }, 'A', 'leftRight', 'A'), {});
});
test('Axis and Flip are saved for the row’s device only, keeping the other field', () => {
  const maps = { A: { leftRight: { axis: 1, inv: false } } };
  assert.deepEqual(remapped({ maps }, 'A', 'leftRight', { inv: true }), {
    A: { leftRight: { axis: 1, inv: true } },
  });
  assert.deepEqual(remapped({ maps }, 'B', 'leftRight', { axis: 2 }), {
    ...maps,
    B: { leftRight: { axis: 2, inv: false } },
  });
});
