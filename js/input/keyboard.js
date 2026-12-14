// Keyboard demo input, used when no stick is found.
const AXES = { x: ['ArrowRight', 'ArrowLeft'], y: ['ArrowDown', 'ArrowUp'], z: ['e', 'q'] };

// State lives in a closure so tests and the page each get their own.
export const createKeyboard = () => {
  const keys = new Set();
  let v = { x: 0, y: 0, z: 0 };
  return {
    press: key => keys.add(key),
    release: key => keys.delete(key),
    clear: () => keys.clear(),
    // Eases toward the target so keys feel like a stick, not a switch.
    read(dt) {
      const k = Math.min(1, dt / 140);
      v = Object.fromEntries(Object.entries(AXES).map(([a, [pos, neg]]) => {
        const target = (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
        return [a, v[a] + (target - v[a]) * k];
      }));
      return v;
    }
  };
};

// Keys the page should forward to the keyboard source.
export const KEYS = Object.values(AXES).flat();
