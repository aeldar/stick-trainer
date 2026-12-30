// Mouse input. Absolute: where the pointer sits on the pad is the stick deflection.
// Relative: movement pushes the axis and the axis fades back to zero by itself, as Elite Dangerous does with flight assist off.
import { inArea } from '../drills/area.ts';
import type { InputFrame, Shape, Vec } from '../types.ts';

export interface MouseCfg {
  shape: Shape;
  sens: number;
  decay: number;
  relative: boolean;
}

// Pad size and radius in canvas units; the renderer draws with the same numbers.
export const S = 720,
  R = 310;

// Deflection per pixel of movement, and fade rate per second at full auto-centre (about 80 ms). First guesses, tuned by feel.
export const PX = 1 / 250,
  RATE = 12;

// Null for a zero-size canvas (not laid out yet), so the caller keeps the last value.
export const pointerToStick = (
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  kind: Shape,
) => {
  if (!rect.width) return null;
  const lx = ((clientX - rect.left) / rect.width) * S,
    ly = ((clientY - rect.top) / rect.height) * S;
  return inArea({ x: (lx - S / 2) / R, y: (ly - S / 2) / R }, kind, 1);
};

// The fade is exponential in dt so it feels the same at any frame rate; multiplying by a fixed factor per frame would not.
export const relativeStep = (
  axis: Vec,
  move: Vec,
  { sens, decay, dt, kind }: { sens: number; decay: number; dt: number; kind: Shape },
) => {
  const fade = Math.exp((-decay * RATE * dt) / 1000);
  return inArea(
    { x: axis.x * fade + move.x * PX * sens, y: axis.y * fade + move.y * PX * sens },
    kind,
    1,
  );
};

// The pad draws the cursor itself, so the real one is hidden, except while it is still needed to click the pad and lock it.
export const hidesCursor = (p: Pick<InputFrame, 'src' | 'rel' | 'locked'>) =>
  p.src === 'mouse' && !(p.rel && !p.locked);

const ZERO: Vec = { x: 0, y: 0 };

// getCfg() says what applies right now: { shape, sens, decay, relative }. The window and document are passed in so tests can fake them.
export const createMouse = (
  canvas: HTMLCanvasElement,
  getCfg: () => MouseCfg,
  { win = window, doc = document }: { win?: Window; doc?: Document } = {},
) => {
  let pos = ZERO,
    axis = ZERO,
    pending = ZERO;
  const locked = () => doc.pointerLockElement === canvas;
  win.addEventListener('pointermove', (e) => {
    const cfg = getCfg();
    pos = pointerToStick(e.clientX, e.clientY, canvas.getBoundingClientRect(), cfg.shape) ?? pos;
    // Without the lock the pointer is just hovering, and touch events carry no movement at all.
    if (cfg.relative && locked())
      pending = { x: pending.x + (e.movementX || 0), y: pending.y + (e.movementY || 0) };
  });
  // The lock needs a user gesture, so a click on the pad is where it is asked for. While locked every click lands on the pad, and one click is enough to leave.
  // Using the one click event for both avoids a race: a separate pointerdown could free the lock and this handler then take it again.
  canvas.addEventListener('click', () => {
    if (!getCfg().relative) return;
    if (locked()) doc.exitPointerLock();
    else void canvas.requestPointerLock();
  });
  // A locked mouse has no other way to ask for anything, so any key gives it back. The keyboard plays no part in the mouse input.
  win.addEventListener('keydown', () => {
    if (locked()) doc.exitPointerLock();
  });
  return {
    // A locked pointer cannot click the result card, so a finished run gives it back.
    unlock() {
      if (locked()) doc.exitPointerLock();
    },
    read(dt: number) {
      const cfg = getCfg();
      if (!cfg.relative) {
        axis = ZERO;
        pending = ZERO;
        if (locked()) doc.exitPointerLock();
        return { ...pos, rel: false, locked: false };
      }
      axis = relativeStep(axis, pending, { sens: cfg.sens, decay: cfg.decay, dt, kind: cfg.shape });
      pending = ZERO;
      return { ...axis, rel: true, locked: locked() };
    },
  };
};
