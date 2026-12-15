import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chanDevs, deviceKey, deviceLabel, getPads, keyPads, mapFor, padLabel, pickPad, readDevs, readPad, setChanPad, shape, startDetect, stepDetect
} from '../js/input/gamepad.js';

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

// Two devices: fake pads, keyed the way createInput keys them.
const pad = (id, axes) => ({ id, axes });
const setup = (pads, settings, padId = null) => {
  const s = S({ dz: 0, chanPad: {}, padId, ...settings }), devs = keyPads(pads);
  const main = devs.find(d => d.pad === pickPad(pads, s.padId));
  return { s, devs, main, read: () => readDevs(devs, main, s) };
};

test('deviceKey is the plain id for a unique id', () => {
  const a = pad('A', []), b = pad('B', []);
  assert.equal(deviceKey(a, [a, b]), 'A');
  assert.equal(deviceKey(b, [a, b]), 'B');
});
test('deviceKey numbers later devices with the same id in list order, the first keeps the plain id', () => {
  const a = pad('S', []), x = pad('X', []), b = pad('S', []), c = pad('S', []);
  const pads = [a, x, b, c];
  assert.deepEqual(pads.map(d => deviceKey(d, pads)), ['S', 'X', 'S#2', 'S#3']);
  // Swapping the list order swaps who is "#2": the key follows the position, not the object.
  assert.deepEqual([c, b].map((d, i, l) => deviceKey(d, l)), ['S', 'S#2']);
});
test('pickPad finds a duplicate-id device by its key, and the plain id still picks the first', () => {
  const a = pad('S', []), b = pad('S', []);
  assert.equal(pickPad([a, b], 'S#2'), b);
  assert.equal(pickPad([a, b], 'S'), a);
  assert.equal(pickPad([a, b], 'S#3'), a);
});
test('chanDevs: a missing or null entry means the main device, a connected choice wins, a gone one falls back', () => {
  const { devs, main } = setup([pad('A', []), pad('B', [])], {});
  const keys = by => Object.fromEntries(Object.entries(by).map(([ch, d]) => [ch, d.key]));
  assert.deepEqual(keys(chanDevs(devs, main, {})), { x: 'A', y: 'A', z: 'A' });
  assert.deepEqual(keys(chanDevs(devs, main, { x: null, y: 'B', z: 'gone' })), { x: 'A', y: 'B', z: 'A' });
});
test('readDevs reads x from one device and y and z from another', () => {
  const { s, read } = setup([pad('A', [0.5, 0.9, 0.9]), pad('B', [0.1, -0.7, 0.3])], { chanPad: { y: 'B', z: 'B' } });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.5, -0.7, 0.3]);
  assert.deepEqual(r.by, { x: 'A', y: 'B', z: 'B' });
  assert.deepEqual(r.rawBy, { A: [0.5, 0.9, 0.9], B: [0.1, -0.7, 0.3] });
  assert.deepEqual(r.raw, [0.5, 0.9, 0.9]);
  assert.equal(s.maps.A.y, 1);
});
test('readDevs uses each device\'s own axis map and flip flags', () => {
  const { s, read } = setup([pad('A', [0.5, 0, 0]), pad('B', [0.1, -0.7, 0.3])], { chanPad: { y: 'B', z: 'B' } });
  mapFor(s, 'A').ix = true;
  mapFor(s, 'B').y = 2;
  mapFor(s, 'B').iz = true;
  mapFor(s, 'B').z = 0;
  const r = read();
  // x: A flipped. y: B axis 2. z: B axis 0 flipped. A's flags never touch B's channels.
  assert.deepEqual([r.x, r.y, r.z], [-0.5, 0.3, -0.1]);
});
test('readDevs keeps two identical sticks apart: separate maps under id and id#2', () => {
  const { s, read } = setup([pad('S', [0.2, 0.4, 0.6]), pad('S', [-0.2, -0.4, -0.6])], { chanPad: { y: 'S#2' } });
  mapFor(s, 'S#2').iy = true;
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.2, 0.4, 0.6]);
  assert.deepEqual(r.by, { x: 'S', y: 'S#2', z: 'S' });
  assert.ok('S#2' in s.maps);
});
test('readDevs: a channel whose device is gone quietly uses the main device', () => {
  const { read } = setup([pad('A', [0.5, 0.25, 0.75])], { chanPad: { y: 'B', z: 'B' } });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.5, 0.25, 0.75]);
  assert.deepEqual(r.by, { x: 'A', y: 'A', z: 'A' });
});
test('readDevs: with a missing main id the first device is the main one', () => {
  const { read } = setup([pad('A', [0.5, 0, 0]), pad('B', [0.9, 0, 0])], {}, 'gone');
  assert.equal(read().x, 0.5);
});
test('readDevs with one device equals readPad', () => {
  const { s, read } = setup([pad('A', [0.5, NaN, 1])], {});
  mapFor(s, 'A').iz = true;
  const one = readPad(pad('A', [0.5, NaN, 1]), s), r = read();
  assert.deepEqual([r.x, r.y, r.z, r.raw], [one.x, one.y, one.z, one.raw]);
});
test('setChanPad sets a channel without touching the old object, and "" clears it', () => {
  const a = { x: 'A' }, b = setChanPad(a, 'y', 'B');
  assert.deepEqual(b, { x: 'A', y: 'B' });
  assert.deepEqual(a, { x: 'A' });
  assert.deepEqual(setChanPad(b, 'x', ''), { y: 'B' });
});
test('deviceLabel cuts the id and keeps the #n suffix', () => {
  const [a, b] = keyPads([pad('0123456789', []), pad('0123456789', [])]);
  assert.equal(deviceLabel(a, 4), '0123');
  assert.equal(deviceLabel(b, 4), '0123#2');
});
test('padLabel is the plain id for one device, and both short names for two', () => {
  const long = 'x'.repeat(100), pads = [pad(long, [0, 0, 0]), pad('Right stick', [0, 0, 0])];
  const label = chan => {
    const { devs, main, s } = setup(pads, { chanPad: chan });
    return padLabel({ devs, by: readDevs(devs, main, s).by });
  };
  assert.equal(label({}), long.slice(0, 70));
  assert.equal(label({ y: 'Right stick', z: 'Right stick' }), `${'x'.repeat(30)} + Right stick`);
  assert.equal(label({ x: 'Right stick', y: 'Right stick', z: 'Right stick' }), 'Right stick');
  assert.ok(label({ y: 'Right stick' }).length <= 70);
});
