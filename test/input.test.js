import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeyboard } from '../js/input/keyboard.js';
import { pointerToStick } from '../js/input/mouse.js';
import { createInput } from '../js/input/index.js';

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
