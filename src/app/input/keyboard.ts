// Keyboard demo input, used when no stick is found.
import type { Slot, Stick } from '../types.ts';

const AXES: Record<Slot, readonly [string, string]> = {
  x: ['ArrowRight', 'ArrowLeft'],
  y: ['ArrowDown', 'ArrowUp'],
  z: ['e', 'q'],
};

// State lives in a closure so tests and the page each get their own.
export const createKeyboard = () => {
  const keys = new Set<string>();
  let v: Stick = { x: 0, y: 0, z: 0 };
  return {
    press: (key: string) => keys.add(key),
    release: (key: string) => keys.delete(key),
    clear: () => keys.clear(),
    // Eases toward the target so keys feel like a stick, not a switch.
    read(dt: number): Stick {
      const k = Math.min(1, dt / 140);
      // Object.entries and fromEntries forget that the keys are the three slots.
      v = Object.fromEntries(
        (Object.entries(AXES) as [Slot, readonly [string, string]][]).map(([a, [pos, neg]]) => {
          const target = (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
          return [a, v[a] + (target - v[a]) * k];
        }),
      ) as Record<Slot, number>;
      return v;
    },
  };
};

// Keys the page should forward to the keyboard source.
export const KEYS = Object.values(AXES).flat();
