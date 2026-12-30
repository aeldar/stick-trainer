import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PX, RATE, createMouse, hidesCursor, pointerToStick, relativeStep } from './mouse.ts';
import type { MouseCfg } from './mouse.ts';

const rect = { left: 100, top: 50, width: 200, height: 200 };
test('pointerToStick: centre is zero, positions scale by the pad radius', () => {
  assert.deepEqual(pointerToStick(200, 150, rect, 'circle'), { x: 0, y: 0 });
  const right = pointerToStick(250, 150, rect, 'circle')!;
  assert.ok(Math.abs(right.x - 180 / 310) < 1e-9);
});
test('pointerToStick stays inside the area far outside the canvas', () => {
  const c = pointerToStick(5000, 5000, rect, 'circle')!;
  assert.ok(Math.hypot(c.x, c.y) <= 1 + 1e-9);
  const s = pointerToStick(-5000, 5000, rect, 'square');
  assert.deepEqual(s, { x: -1, y: 1 });
});
test('pointerToStick ignores a zero-width canvas', () =>
  assert.equal(pointerToStick(1, 1, { ...rect, width: 0 }, 'circle'), null));

// Relative mouse: movement pushes the axis, and the axis fades back to zero by itself.
const still = { x: 0, y: 0 };
const opts: Parameters<typeof relativeStep>[2] = { sens: 1, decay: 0, dt: 16, kind: 'circle' };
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
  assert.deepEqual(relativeStep({ x: 0.5, y: -0.25 }, still, { ...opts, dt: 50 }), {
    x: 0.5,
    y: -0.25,
  });
  let a = still;
  for (let i = 0; i < 20; i++) a = relativeStep(a, { x: 400, y: 400 }, opts);
  assert.ok(Math.hypot(a.x, a.y) <= 1 + 1e-9);
  let s = still;
  for (let i = 0; i < 20; i++)
    s = relativeStep(s, { x: -400, y: 400 }, { ...opts, kind: 'square' });
  assert.deepEqual(s, { x: -1, y: 1 });
});
test('relativeStep: dt 0 changes nothing, and the 50 ms cap never flips the sign or gives NaN', () => {
  assert.deepEqual(relativeStep({ x: 0.7, y: 0.1 }, still, { ...opts, decay: 1, dt: 0 }), {
    x: 0.7,
    y: 0.1,
  });
  const r = relativeStep({ x: 0.7, y: -0.1 }, still, { ...opts, decay: 1, dt: 50 });
  assert.ok(r.x > 0 && r.x < 0.7 && r.y < 0 && r.y > -0.1);
});

// createMouse with a fake window, document and canvas.
const rig = (cfg: Partial<MouseCfg> = {}) => {
  const handlers: Record<string, (e: object) => void> = {},
    canvasHandlers: Record<string, () => void> = {};
  const log = { lock: 0, exit: 0 };
  const canvas = {
    getBoundingClientRect: () => rect,
    addEventListener: (n: string, f: () => void) => {
      canvasHandlers[n] = f;
    },
    requestPointerLock: () => {
      log.lock++;
    },
  };
  const doc = {
    pointerLockElement: null as object | null,
    exitPointerLock: () => {
      log.exit++;
      doc.pointerLockElement = null;
    },
  };
  const conf: MouseCfg = { shape: 'circle', sens: 1, decay: 0, relative: true, ...cfg };
  const win = {
    addEventListener: (n: string, f: (e: object) => void) => {
      handlers[n] = f;
    },
  };
  // The fakes hold only what createMouse touches.
  const mouse = createMouse(canvas as unknown as HTMLCanvasElement, () => conf, {
    win: win as unknown as Window,
    doc: doc as unknown as Document,
  });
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
