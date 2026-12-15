import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeyboard } from '../js/input/keyboard.js';
import { pointerToStick } from '../js/input/mouse.js';
import { createInput } from '../js/input/index.js';
import { startDetect, stepDetect } from '../js/input/gamepad.js';

test('keyboard eases toward the pressed direction', () => {
  const k = createKeyboard();
  k.press('ArrowRight');
  assert.equal(k.read(70).x, 0.5);
  assert.equal(k.read(140).x, 1);
});
test('keyboard: Up is negative y, Q and E drive twist', () => {
  const k = createKeyboard();
  k.press('ArrowUp'); k.press('e');
  const v = k.read(140);
  assert.equal(v.y, -1);
  assert.equal(v.z, 1);
});
test('keyboard decays after release or clear', () => {
  const k = createKeyboard();
  k.press('ArrowLeft'); k.read(140);
  k.clear();
  assert.ok(Math.abs(k.read(140).x) < 1e-9);
});

const rect = { left: 100, top: 50, width: 200, height: 200 };
test('pointerToStick: centre is zero, positions scale by the pad radius', () => {
  assert.deepEqual(pointerToStick(200, 150, rect, 'circle'), { x: 0, y: 0 });
  const right = pointerToStick(250, 150, rect, 'circle');
  assert.ok(Math.abs(right.x - 180 / 310) < 1e-9);
});
test('pointerToStick stays inside the area far outside the canvas', () => {
  const c = pointerToStick(5000, 5000, rect, 'circle');
  assert.ok(Math.hypot(c.x, c.y) <= 1 + 1e-9);
  const s = pointerToStick(-5000, 5000, rect, 'square');
  assert.deepEqual(s, { x: -1, y: 1 });
});
test('pointerToStick ignores a zero-width canvas', () => assert.equal(pointerToStick(1, 1, { ...rect, width: 0 }, 'circle'), null));

const state = (input = 'stick') => ({ settings: { dz: 0, expo: 0, padId: null, maps: {}, input } });
const keyboard = { read: () => ({ x: 0.1, y: 0.2, z: 0.3 }) };
const mouse = { read: () => ({ x: 0.4, y: 0.5 }) };

test('no pad: keyboard values and src key', () => {
  const r = createInput(state(), keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.equal(r.src, 'key');
  assert.equal(r.x, 0.1);
  assert.equal(r.pad, null);
});
test('getGamepads throwing falls back to the keyboard', () => {
  const nav = { getGamepads() { throw new Error('blocked'); } };
  assert.equal(createInput(state(), keyboard, mouse, nav).read(16).src, 'key');
});
test('a pad wins over the keyboard', () => {
  const nav = { getGamepads: () => [{ id: 'p', axes: [1, 0, 0] }] };
  const r = createInput(state(), keyboard, mouse, nav).read(16);
  assert.equal(r.src, 'pad');
  assert.equal(r.x, 1);
});
test('mouse input mirrors x onto z', () => {
  const r = createInput(state('mouse'), keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['mouse', 0.4, 0.5, 0.4]);
});

// Two sticks through createInput: left/right from the left one, forward/back and twist from the right one.
const two = (chanPad, extra = {}) => {
  const left = { id: 'Left stick', axes: [0.5, 0.9, 0.9] }, right = { id: 'Right stick', axes: [0.1, -0.7, 0.3] };
  const st = { settings: { dz: 0, expo: 0, padId: null, maps: {}, input: 'stick', chanPad, ...extra } };
  return { st, left, right, input: createInput(st, keyboard, mouse, { getGamepads: () => [left, null, right] }) };
};
test('two pads: channels come from the chosen devices and pad stays the main one', () => {
  const { input, left } = two({ y: 'Right stick', z: 'Right stick' });
  const r = input.read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['pad', 0.5, -0.7, 0.3]);
  assert.equal(r.pad, left);
  assert.equal(r.key, 'Left stick');
  assert.equal(r.pads.length, 2);
  assert.deepEqual(r.devs.map(d => d.key), ['Left stick', 'Right stick']);
  assert.deepEqual(r.raw, [0.5, 0.9, 0.9]);
  assert.deepEqual(r.rawBy['Right stick'], [0.1, -0.7, 0.3]);
  assert.deepEqual(r.by, { x: 'Left stick', y: 'Right stick', z: 'Right stick' });
});
test('two pads, empty chanPad: everything comes from the main device, as with one stick', () => {
  const r = two({}).input.read(16);
  assert.deepEqual([r.x, r.y, r.z], [0.5, 0.9, 0.9]);
});
test('two pads: padId makes the other one the main device', () => {
  const { input, right } = two({}, { padId: 'Right stick' });
  const r = input.read(16);
  assert.equal(r.pad, right);
  assert.equal(r.x, 0.1);
});
test('two pads: a chosen device that disappears falls back to the main device', () => {
  const { input, st, right } = two({ y: 'Right stick' });
  assert.equal(input.read(16).y, -0.7);
  const only = createInput(st, keyboard, mouse, { getGamepads: () => [{ id: 'Left stick', axes: [0.5, 0.9, 0.9] }] });
  assert.equal(only.read(16).y, 0.9);
  assert.ok(right);
});
test('two pads with the same id: the second one is selectable as id#2', () => {
  const a = { id: 'Twin', axes: [0.2, 0.4, 0.6] }, b = { id: 'Twin', axes: [-0.2, -0.4, -0.6] };
  const st = { settings: { dz: 0, expo: 0, padId: null, maps: {}, input: 'stick', chanPad: { z: 'Twin#2' } } };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [a, b] }).read(16);
  assert.deepEqual([r.x, r.y, r.z], [0.2, 0.4, -0.6]);
  assert.deepEqual(r.devs.map(d => d.key), ['Twin', 'Twin#2']);
});
test('mouse input ignores chanPad', () => {
  const r = two({ y: 'Right stick' }, { input: 'mouse' }).input.read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['mouse', 0.4, 0.5, 0.4]);
});
test('no pad: no devices, and the keyboard ignores chanPad', () => {
  const st = { settings: { dz: 0, expo: 0, padId: null, maps: {}, input: 'stick', chanPad: { y: 'Right stick' } } };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.src, r.y, r.raw, r.rawBy, r.devs, r.key], ['key', 0.2, [], {}, [], null]);
});
test('Detect on the second device reads that device\'s axes', () => {
  const { input, right } = two({ y: 'Right stick' });
  const d = startDetect(right, 'y');
  right.axes = [0.1, -0.7, 1];
  const r = input.read(16);
  assert.deepEqual(stepDetect(d, r.rawBy['Right stick'], 16), { detect: null, axis: 2 });
});
