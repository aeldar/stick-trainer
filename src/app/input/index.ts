// Picks the active input source each frame: mouse if chosen, else a stick (or two), else the keyboard demo.
import { getPads, keyPads, pickPad, readDevs } from './gamepad.ts';
import type { AxisPair, InputFrame, PadSource, Settings, Stick, Vec } from '../types.ts';

export const createInput = (
  state: { settings: Settings },
  keyboard: { read(dt: number): Stick },
  mouse: { read(dt: number): Vec & { rel?: boolean; locked?: boolean } },
  nav: PadSource,
): { read(dt: number, axes?: readonly AxisPair[]): InputFrame } => ({
  // `axes` is the drill's [slot, name] list, so only the axes it shows are read from the stick.
  read(dt, axes) {
    const { settings } = state;
    const pads = getPads(nav),
      devs = keyPads(pads),
      main = devs.find((d) => d.pad === pickPad(pads, settings.padId)) ?? null;
    // The keyboard only eases while it is the active source, as before.
    const base: Pick<InputFrame, 'x' | 'y' | 'z' | 'src' | 'raw' | 'rawBy' | 'by'> = main
      ? { ...readDevs(devs, main, settings, axes), src: 'pad' }
      : { ...keyboard.read(dt), raw: [], rawBy: {}, by: {}, src: 'key' };
    const out: InputFrame = { ...base, pad: main?.pad ?? null, key: main?.key ?? null, devs, pads };
    if (settings.input === 'mouse') {
      const { x, y, rel, locked } = mouse.read(dt);
      // The mouse has one horizontal axis and yaw already uses it, so a drill that also strafes gets no strafe from it.
      const strafes = ['x', 'z'].every((slot) => axes?.some(([s]) => s === slot));
      return { ...out, x: strafes ? 0 : x, y, z: x, src: 'mouse', rel: !!rel, locked: !!locked };
    }
    return out;
  },
});
