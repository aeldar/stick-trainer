// Mouse input: where the pointer sits on the pad is the stick deflection.
import { inArea } from '../drills/area.js';

// Pad size and radius in canvas units; the renderer draws with the same numbers.
export const S = 720, R = 310;

// Null for a zero-size canvas (not laid out yet), so the caller keeps the last value.
export const pointerToStick = (clientX, clientY, rect, kind) => {
  if (!rect.width) return null;
  const lx = (clientX - rect.left) / rect.width * S, ly = (clientY - rect.top) / rect.height * S;
  return inArea({ x: (lx - S / 2) / R, y: (ly - S / 2) / R }, kind, 1);
};

export const createMouse = (canvas, getShape) => {
  let pos = { x: 0, y: 0 };
  window.addEventListener('pointermove', e => {
    pos = pointerToStick(e.clientX, e.clientY, canvas.getBoundingClientRect(), getShape()) ?? pos;
  });
  return { read: () => pos };
};
