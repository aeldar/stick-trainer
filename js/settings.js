// Persisted settings. Storage is passed in so tests can fake it and a blocked localStorage cannot crash the app.
export const STORE = 'sticktrainer.v1';
export const DEFAULTS = { padId: null, maps: {}, chanPad: {}, dz: 0.02, expo: 0, size: 0.12, rounds: 10, duration: 30, gain: 1.6, thrust: 2, turn: 12, reverse: 0.5, lateral: 0.5, settle: 1, settleSpeed: 2, speed: 1, mode: 'abs', shape: 'circle', reach: 0.8, input: 'stick', mouseMode: 'rel', mouseDecay: 1, mouseSens: 1 };

// Reading `localStorage` itself can throw (blocked cookies), so it is wrapped.
export const browserStorage = () => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

const readSaved = storage => {
  try { return JSON.parse(storage?.getItem(STORE)) || {}; } catch { return {}; }
};

// Fresh `maps` and `chanPad` per load, so neither can leak into DEFAULTS.
const freshObject = v => v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {};

// Mappings were once saved per channel (x, y, z); each old channel now feeds the axis names that read it, so nobody has to map again.
const OLD = { x: ['leftRight'], y: ['upDown', 'forwardBack'], z: ['twist', 'yaw'] };
const isOldMap = m => Object.keys(OLD).some(ch => typeof m?.[ch] === 'number');
const migrateMap = m => isOldMap(m)
  ? Object.fromEntries(Object.entries(OLD).filter(([ch]) => typeof m[ch] === 'number')
    .flatMap(([ch, names]) => names.map(n => [n, { axis: m[ch], inv: !!m[`i${ch}`] }])))
  : m;
export const migrate = (maps, chanPad) => ({
  maps: Object.fromEntries(Object.entries(maps).map(([dev, m]) => [dev, migrateMap(m)])),
  chanPad: Object.fromEntries(Object.entries(chanPad).flatMap(([k, dev]) => (OLD[k] ?? [k]).map(n => [n, dev])))
});

export const load = storage => {
  const saved = readSaved(storage);
  const settings = {
    ...DEFAULTS, ...saved.settings,
    ...migrate(freshObject(saved.settings?.maps), freshObject(saved.settings?.chanPad))
  };
  return { settings, history: saved.history ?? {} };
};

export const save = (db, storage) => {
  try { storage?.setItem(STORE, JSON.stringify(db)); } catch { /* storage unavailable or full */ }
};
