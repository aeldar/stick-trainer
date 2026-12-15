// Persisted settings. Storage is passed in so tests can fake it and a blocked localStorage cannot crash the app.
export const STORE = 'sticktrainer.v1';
export const DEFAULTS = { padId: null, maps: {}, chanPad: {}, dz: 0.02, expo: 0, size: 0.12, rounds: 10, duration: 30, gain: 1.6, thrust: 2, turn: 12, reverse: 0.5, speed: 1, mode: 'abs', shape: 'circle', reach: 0.8, input: 'stick', mouseMode: 'rel', mouseDecay: 1, mouseSens: 1 };

// Reading `localStorage` itself can throw (blocked cookies), so it is wrapped.
export const browserStorage = () => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

const readSaved = storage => {
  try { return JSON.parse(storage?.getItem(STORE)) || {}; } catch { return {}; }
};

// Fresh `maps` and `chanPad` per load: mapFor() mutates the first, and neither must leak into DEFAULTS.
const freshObject = v => v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {};

export const load = storage => {
  const saved = readSaved(storage);
  const settings = { ...DEFAULTS, ...saved.settings, maps: freshObject(saved.settings?.maps), chanPad: freshObject(saved.settings?.chanPad) };
  return { settings, history: saved.history ?? {} };
};

export const save = (db, storage) => {
  try { storage?.setItem(STORE, JSON.stringify(db)); } catch { /* storage unavailable or full */ }
};
