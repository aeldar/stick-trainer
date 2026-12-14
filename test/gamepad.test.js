import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPads, mapFor, pickPad, readPad, shape, startDetect, stepDetect } from '../js/input/gamepad.js';

const S = (o = {}) => ({ dz: 0.02, expo: 0, padId: null, maps: {}, ...o });

test('shape applies the deadzone, keeps sign and full travel', () => {
  assert.equal(shape(0.01, S()), 0);
  assert.equal(shape(-1, S()), -1);
  assert.equal(shape(1, S()), 1);
});
test('shape with full expo is cubic', () => assert.equal(shape(0.5, S({ dz: 0, expo: 1 })), 0.125));
test('mapFor creates a default map once', () => {
  const s = S(), m = mapFor(s, 'pad');
  assert.deepEqual(m, { x: 0, y: 1, z: 2, ix: false, iy: false, iz: false });
  assert.equal(mapFor(s, 'pad'), m);
});
test('pickPad prefers the saved id, then the first pad, then null', () => {
  const a = { id: 'a' }, b = { id: 'b' };
  assert.equal(pickPad([a, b], 'b'), b);
  assert.equal(pickPad([a, b], 'zzz'), a);
  assert.equal(pickPad([], null), null);
});
test('getPads drops nulls and survives a missing or throwing API', () => {
  assert.deepEqual(getPads({ getGamepads: () => [null, { id: 'a' }] }), [{ id: 'a' }]);
  assert.deepEqual(getPads({}), []);
  assert.deepEqual(getPads({ getGamepads() { throw new Error('blocked'); } }), []);
});
test('readPad maps, flips and cleans NaN axes', () => {
  const s = S(), m = mapFor(s, 'p');
  m.iz = true;
  const r = readPad({ id: 'p', axes: [0.5, NaN, 1] }, s);
  assert.equal(r.y, 0);
  assert.equal(r.z, -1);
  assert.deepEqual(r.raw, [0.5, 0, 1]);
});
test('readPad reads 0 for a mapped axis the pad does not have', () => {
  const s = S();
  mapFor(s, 'p').x = 5;
  assert.equal(readPad({ id: 'p', axes: [1, 1, 1] }, s).x, 0);
});
test('stepDetect finds the axis that moved more than 0.5', () => {
  const d = startDetect({ axes: [0, 0, 0] }, 'z');
  assert.deepEqual(stepDetect(d, [0, 0.1, 0], 16).detect.maxd, [0, 0.1, 0]);
  assert.deepEqual(stepDetect(d, [0, 0, 0.9], 16), { detect: null, axis: 2 });
});
test('stepDetect gives up after 8 seconds', () => {
  const d = { ...startDetect({ axes: [0] }, 'x'), t: 7990 };
  assert.deepEqual(stepDetect(d, [0], 20), { detect: null, axis: null });
});
