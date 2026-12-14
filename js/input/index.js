// Picks the active input source each frame: mouse if chosen, else a stick, else the keyboard demo.
import { getPads, pickPad, readPad } from './gamepad.js';

export const createInput = (state, keyboard, mouse, nav) => ({
  read(dt) {
    const { settings } = state;
    const pads = getPads(nav), pad = pickPad(pads, settings.padId);
    // The keyboard only eases while it is the active source, as before.
    const base = pad ? { ...readPad(pad, settings), src: 'pad' } : { ...keyboard.read(dt), raw: [], src: 'key' };
    if (settings.input === 'mouse') {
      const { x, y } = mouse.read();
      return { ...base, x, y, z: x, src: 'mouse', pad, pads };
    }
    return { ...base, pad, pads };
  }
});
