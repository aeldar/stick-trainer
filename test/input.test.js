import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeyboard } from '../src/js/input/keyboard.js';
import { PX, RATE, createMouse, hidesCursor, pointerToStick, relativeStep } from '../src/js/input/mouse.js';
import { createInput } from '../src/js/input/index.js';
import { startDetect, stepDetect } from '../src/js/input/gamepad.js';
import { PAD_AXES, SHIP_AXES } from '../src/js/axes.js';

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
  const { input, left } = two({ upDown: 'Right stick', twist: 'Right stick' });
  const r = input.read(16);
  assert.deepEqual([r.src, r.x, r.y, r.z], ['pad', 0.5, -0.7, 0.3]);
  assert.equal(r.pad, left);
  assert.equal(r.key, 'Left stick');
  assert.equal(r.pads.length, 2);
  assert.deepEqual(r.devs.map(d => d.key), ['Left stick', 'Right stick']);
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
  const only = createInput(st, keyboard, mouse, { getGamepads: () => [{ id: 'Left stick', axes: [0.5, 0.9, 0.9] }] });
  assert.equal(only.read(16).y, 0.9);
  assert.ok(right);
});
test('two pads with the same id: the second one is selectable as id#2', () => {
  const a = { id: 'Twin', axes: [0.2, 0.4, 0.6] }, b = { id: 'Twin', axes: [-0.2, -0.4, -0.6] };
  const st = { settings: { dz: 0, expo: 0, padId: null, maps: {}, input: 'stick', chanPad: { twist: 'Twin#2' } } };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [a, b] }).read(16);
  assert.deepEqual([r.x, r.y, r.z], [0.2, 0.4, -0.6]);
  assert.deepEqual(r.devs.map(d => d.key), ['Twin', 'Twin#2']);
});
test('a drill\'s axes decide what is read: SHIP_AXES read yaw, strafe and thrust', () => {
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
  const st = { settings: { dz: 0, expo: 0, padId: null, maps: {}, input: 'stick', chanPad: { upDown: 'Right stick' } } };
  const r = createInput(st, keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.src, r.y, r.raw, r.rawBy, r.devs, r.key], ['key', 0.2, [], {}, [], null]);
});
test('Detect on the second device reads that device\'s axes', () => {
  const { input, right } = two({ upDown: 'Right stick' });
  const d = startDetect(right, 'upDown');
  right.axes = [0.1, -0.7, 1];
  const r = input.read(16);
  assert.deepEqual(stepDetect(d, r.rawBy['Right stick'], 16), { detect: null, axis: 2 });
});

// Relative mouse: movement pushes the axis, and the axis fades back to zero by itself.
const still = { x: 0, y: 0 };
const opts = { sens: 1, decay: 0, dt: 16, kind: 'circle' };
test('relativeStep: 250 px of movement is full deflection at sensitivity 1', () => {
  assert.ok(Math.abs(PX * 250 - 1) < 1e-9);
  assert.ok(Math.abs(relativeStep(still, { x: 250, y: 0 }, opts).x - 1) < 1e-9);
});
test('relativeStep: sensitivity scales the added movement', () => {
  assert.ok(Math.abs(relativeStep(still, { x: 50, y: 0 }, { ...opts, sens: 2 }).x - 0.4) < 1e-9);
});
test('relativeStep: full auto-centre fades by e^-1 in 1/RATE seconds', () => {
  const r = relativeStep({ x: 1, y: 0 }, still, { ...opts, decay: 1, dt: 1000 / RATE });
  assert.ok(Math.abs(r.x - Math.exp(-1)) < 1e-9);
});
test('relativeStep: zero auto-centre never fades, yet stays inside the area', () => {
  assert.deepEqual(relativeStep({ x: 0.5, y: -0.25 }, still, { ...opts, dt: 50 }), { x: 0.5, y: -0.25 });
  let a = still;
  for (let i = 0; i < 20; i++) a = relativeStep(a, { x: 400, y: 400 }, opts);
  assert.ok(Math.hypot(a.x, a.y) <= 1 + 1e-9);
  let s = still;
  for (let i = 0; i < 20; i++) s = relativeStep(s, { x: -400, y: 400 }, { ...opts, kind: 'square' });
  assert.deepEqual(s, { x: -1, y: 1 });
});
test('relativeStep: dt 0 changes nothing, and the 50 ms cap never flips the sign or gives NaN', () => {
  assert.deepEqual(relativeStep({ x: 0.7, y: 0.1 }, still, { ...opts, decay: 1, dt: 0 }), { x: 0.7, y: 0.1 });
  const r = relativeStep({ x: 0.7, y: -0.1 }, still, { ...opts, decay: 1, dt: 50 });
  assert.ok(r.x > 0 && r.x < 0.7 && r.y < 0 && r.y > -0.1);
});

// createMouse with a fake window, document and canvas.
const rig = (cfg = {}) => {
  const handlers = {}, canvasHandlers = {};
  const log = { lock: 0, exit: 0 };
  const canvas = {
    getBoundingClientRect: () => rect,
    addEventListener: (n, f) => { canvasHandlers[n] = f; },
    requestPointerLock: () => { log.lock++; }
  };
  const doc = { pointerLockElement: null, exitPointerLock: () => { log.exit++; doc.pointerLockElement = null; } };
  const conf = { shape: 'circle', sens: 1, decay: 0, relative: true, ...cfg };
  const mouse = createMouse(canvas, () => conf, { win: { addEventListener: (n, f) => { handlers[n] = f; } }, doc });
  return { mouse, handlers, canvasHandlers, canvas, doc, conf, log };
};
test('relative and locked: movement pushes the axis', () => {
  const { mouse, handlers, doc, canvas } = rig();
  doc.pointerLockElement = canvas;
  handlers.pointermove({ clientX: 0, clientY: 0, movementX: 250, movementY: 0 });
  const r = mouse.read(16);
  assert.ok(Math.abs(r.x - 1) < 1e-9);
  assert.deepEqual([r.rel, r.locked], [true, true]);
});
test('relative but not locked: movement adds nothing', () => {
  const { mouse, handlers } = rig();
  handlers.pointermove({ clientX: 0, clientY: 0, movementX: 250, movementY: 0 });
  const r = mouse.read(16);
  assert.deepEqual([r.x, r.rel, r.locked], [0, true, false]);
});
test('a pointer event without movement data (touch) adds nothing and gives no NaN', () => {
  const { mouse, handlers, doc, canvas } = rig();
  doc.pointerLockElement = canvas;
  handlers.pointermove({ clientX: 10, clientY: 10 });
  const r = mouse.read(16);
  assert.deepEqual([r.x, r.y], [0, 0]);
});
test('with no more movement the axis fades toward zero', () => {
  const { mouse, handlers, doc, canvas, conf } = rig({ decay: 1 });
  doc.pointerLockElement = canvas;
  handlers.pointermove({ clientX: 0, clientY: 0, movementX: 250, movementY: 0 });
  const first = mouse.read(16).x;
  doc.pointerLockElement = null;
  const later = mouse.read(100).x;
  assert.ok(later < first && later >= 0);
  assert.equal(conf.relative, true);
});
test('leaving relative returns the pointer position, resets the axis and frees the lock', () => {
  const { mouse, handlers, doc, canvas, conf, log } = rig();
  doc.pointerLockElement = canvas;
  handlers.pointermove({ clientX: 250, clientY: 150, movementX: 250, movementY: 0 });
  mouse.read(16);
  conf.relative = false;
  const r = mouse.read(16);
  assert.ok(Math.abs(r.x - 180 / 310) < 1e-9);
  assert.deepEqual([r.rel, log.exit], [false, 1]);
  conf.relative = true;
  assert.equal(mouse.read(16).x, 0);
});
test('a click on the pad asks for the lock only in relative mode and only once', () => {
  const { canvasHandlers, doc, canvas, conf, log } = rig();
  canvasHandlers.click();
  assert.equal(log.lock, 1);
  doc.pointerLockElement = canvas;
  canvasHandlers.click();
  assert.equal(log.lock, 1);
  doc.pointerLockElement = null;
  conf.relative = false;
  canvasHandlers.click();
  assert.equal(log.lock, 1);
});
test('absolute mode still follows the pointer position', () => {
  const { mouse, handlers } = rig({ relative: false });
  handlers.pointermove({ clientX: 250, clientY: 150, movementX: 5, movementY: 5 });
  assert.ok(Math.abs(mouse.read(16).x - 180 / 310) < 1e-9);
});

test('mouse input passes dt to the mouse and carries rel and locked on', () => {
  const seen = [];
  const m = { read: dt => { seen.push(dt); return { x: 0.2, y: 0.1, rel: true, locked: true }; } };
  const r = createInput(state('mouse'), keyboard, m, { getGamepads: () => [] }).read(33);
  assert.deepEqual(seen, [33]);
  assert.deepEqual([r.rel, r.locked, r.src], [true, true, 'mouse']);
});
test('a mouse without rel or locked reads as absolute and free', () => {
  const r = createInput(state('mouse'), keyboard, mouse, { getGamepads: () => [] }).read(16);
  assert.deepEqual([r.rel, r.locked], [false, false]);
});

test('the cursor is hidden for the absolute mouse and the locked one, but shown while relative and not yet locked', () => {
  assert.equal(hidesCursor({ src: 'mouse', rel: false, locked: false }), true);
  assert.equal(hidesCursor({ src: 'mouse', rel: true, locked: true }), true);
  assert.equal(hidesCursor({ src: 'mouse', rel: true, locked: false }), false);
});
test('the cursor is never hidden for the stick or the keyboard', () => {
  assert.equal(hidesCursor({ src: 'pad' }), false);
  assert.equal(hidesCursor({ src: 'key' }), false);
});
test('unlock frees the pointer when the canvas holds it, and does nothing otherwise', () => {
  const { mouse, doc, canvas, log } = rig();
  mouse.unlock();
  assert.equal(log.exit, 0);
  doc.pointerLockElement = canvas;
  mouse.unlock();
  assert.equal(log.exit, 1);
  assert.equal(mouse.read(16).locked, false);
});
test('any key unlocks a locked mouse, and does nothing when it is not locked', () => {
  const { handlers, doc, canvas, log } = rig();
  handlers.keydown({ key: 'a' });
  assert.equal(log.exit, 0);
  doc.pointerLockElement = canvas;
  handlers.keydown({ key: 'Shift' });
  assert.equal(log.exit, 1);
});
test('a click on a locked pad unlocks it instead of asking for the lock again', () => {
  const { canvasHandlers, doc, canvas, log } = rig();
  doc.pointerLockElement = canvas;
  canvasHandlers.click();
  assert.deepEqual([log.exit, log.lock], [1, 0]);
});
