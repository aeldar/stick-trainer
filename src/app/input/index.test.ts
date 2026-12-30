import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createInput } from './index.ts';
import { startDetect, stepDetect } from './gamepad.ts';
import { PAD_AXES, SHIP_AXES } from '../axes.ts';
import type { InputKind, Settings } from '../types.ts';

const state = (input: InputKind = 'stick') => ({
  settings: { dz: 0, expo: 0, padId: null, maps: {}, input } as Settings,
});
const keyboard = { read: () => ({ x: 0.1, y: 0.2, z: 0.3 }) };
const mouse = { read: () => ({ x: 0.4, y: 0.5 }) };

test('no pad: keyboard values and src key', () => {
  const r = createInput(state(), keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.equal(r.src, 'key');
  assert.equal(r.x, 0.1);
  assert.equal(r.pad, null);
});
test('getGamepads throwing falls back to the keyboard', () => {
  const nav = {
    getGamepads() {
      throw new Error('blocked');
    },
  };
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
const two = (chanPad: Settings['chanPad'], extra: Partial<Settings> = {}) => {
  const left = { id: 'Left stick', axes: [0.5, 0.9, 0.9] },
    right = { id: 'Right stick', axes: [0.1, -0.7, 0.3] };
  const st = {
    settings: {
      dz: 0,
      expo: 0,
      padId: null,
      maps: {},
      input: 'stick',
      chanPad,
      ...extra,
    } as Settings,
  };
  return {
    st,
    left,
    right,
    input: createInput(st, keyboard, mouse, { getGamepads: () => [left, null, right] }),
  };
};
test('two pads: channels come from the chosen devices and pad stays the main one', () => {
  const { input, left } = two({ upDown: 'Right stick', twist: 'Right stick' });
  const r = input.read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['pad', 0.5, -0.7, 0.3]);
  assert.equal(r.pad, left);
  assert.equal(r.key, 'Left stick');
  assert.equal(r.pads.length, 2);
  assert.deepEqual(
    r.devs.map((d) => d.key),
    ['Left stick', 'Right stick'],
  );
  assert.deepEqual(r.raw, [0.5, 0.9, 0.9]);
  assert.deepEqual(r.rawBy['Right stick'], [0.1, -0.7, 0.3]);
  assert.deepEqual(r.by, { leftRight: 'Left stick', upDown: 'Right stick', twist: 'Right stick' });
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
  const { input, st, right } = two({ upDown: 'Right stick' });
  assert.equal(input.read(16).y, -0.7);
  const only = createInput(st, keyboard, mouse, {
    getGamepads: () => [{ id: 'Left stick', axes: [0.5, 0.9, 0.9] }],
  });
  assert.equal(only.read(16).y, 0.9);
  assert.ok(right);
});
test('two pads with the same id: the second one is selectable as id#2', () => {
  const a = { id: 'Twin', axes: [0.2, 0.4, 0.6] },
    b = { id: 'Twin', axes: [-0.2, -0.4, -0.6] };
  const st = {
    settings: {
      dz: 0,
      expo: 0,
      padId: null,
      maps: {},
      input: 'stick',
      chanPad: { twist: 'Twin#2' },
    } as Settings,
  };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [a, b] }).read(16);
  assert.deepEqual([r.x, r.y, r.z], [0.2, 0.4, -0.6]);
  assert.deepEqual(
    r.devs.map((d) => d.key),
    ['Twin', 'Twin#2'],
  );
});
test("a drill's axes decide what is read: SHIP_AXES read yaw, strafe and thrust", () => {
  const r = two({}).input.read(16, SHIP_AXES);
  assert.deepEqual([r.x, r.y, r.z], [0.5, 0.9, 0.9]);
  assert.deepEqual(r.by, { yaw: 'Left stick', strafe: 'Left stick', forwardBack: 'Left stick' });
});
test('mouse in a vehicle drill drives yaw only, so it cannot strafe at the same time', () => {
  const r = two({}, { input: 'mouse' }).input.read(16, SHIP_AXES);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['mouse', 0, 0.5, 0.4]);
});
test('mouse in a pad drill keeps x', () => {
  const r = two({}, { input: 'mouse' }).input.read(16, PAD_AXES);
  assert.deepEqual([r.x, r.y], [0.4, 0.5]);
});
test('mouse input ignores chanPad', () => {
  const r = two({ upDown: 'Right stick' }, { input: 'mouse' }).input.read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['mouse', 0.4, 0.5, 0.4]);
});
test('no pad: no devices, and the keyboard ignores chanPad', () => {
  const st = {
    settings: {
      dz: 0,
      expo: 0,
      padId: null,
      maps: {},
      input: 'stick',
      chanPad: { upDown: 'Right stick' },
    } as Settings,
  };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.src, r.y, r.raw, r.rawBy, r.devs, r.key], ['key', 0.2, [], {}, [], null]);
});
test("Detect on the second device reads that device's axes", () => {
  const { input, right } = two({ upDown: 'Right stick' });
  const d = startDetect(right, 'upDown');
  right.axes = [0.1, -0.7, 1];
  const r = input.read(16);
  assert.deepEqual(stepDetect(d, r.rawBy['Right stick'], 16), { detect: null, axis: 2 });
});

test('mouse input passes dt to the mouse and carries rel and locked on', () => {
  const seen: number[] = [];
  const m = {
    read: (dt: number) => {
      seen.push(dt);
      return { x: 0.2, y: 0.1, rel: true, locked: true };
    },
  };
  const r = createInput(state('mouse'), keyboard, m, { getGamepads: () => [] }).read(33);
  assert.deepEqual(seen, [33]);
  assert.deepEqual([r.rel, r.locked, r.src], [true, true, 'mouse']);
});
test('a mouse without rel or locked reads as absolute and free', () => {
  const r = createInput(state('mouse'), keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.rel, r.locked], [false, false]);
});
