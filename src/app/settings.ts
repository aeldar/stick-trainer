// Persisted settings. Storage is passed in so tests can fake it and a blocked localStorage cannot crash the app.
import type { AxisName, RunHistory, Saved, Settings, Slot } from './types.ts';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
type DevMap = Settings['maps'][string];
// The per-channel format of early saves.
type OldMap = Partial<Record<Slot, number> & Record<`i${Slot}`, boolean>>;
// A saved device entry may be in either format; its keys tell which.
type SavedMap = DevMap & OldMap;

export const STORE = 'sticktrainer.v1';
export const DEFAULTS: Settings = {
  padId: null,
  maps: {},
  chanPad: {},
  dz: 0.02,
  expo: 0,
  size: 0.12,
  rounds: 10,
  duration: 30,
  gain: 1.6,
  thrust: 2,
  turn: 12,
  reverse: 0.5,
  lateral: 0.5,
  settle: 1,
  settleSpeed: 2,
  speed: 1,
  mode: 'abs',
  shape: 'circle',
  reach: 0.8,
  input: 'stick',
  mouseMode: 'rel',
  mouseDecay: 1,
  mouseSens: 1,
};

// Reading `localStorage` itself can throw (blocked cookies), so it is wrapped.
export const browserStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

// Storage is trusted to hold our own shape, so the parsed value is typed here and not checked further.
const readSaved = (
  storage: StorageLike | null | undefined,
): { settings?: Partial<Settings>; history?: RunHistory } => {
  // A missing value makes JSON.parse return null or throw, and both end as {}.
  try {
    return JSON.parse(storage?.getItem(STORE) as string) || {};
  } catch {
    return {};
  }
};

// Fresh `maps` and `chanPad` per load, so neither can leak into DEFAULTS.
const freshObject = <T>(v: unknown): Record<string, T> =>
  v && typeof v === 'object' && !Array.isArray(v) ? { ...(v as Record<string, T>) } : {};

// Mappings were once saved per channel (x, y, z); each old channel now feeds the axis names that read it, so nobody has to map again.
const OLD: Record<Slot, AxisName[]> = {
  x: ['leftRight'],
  y: ['upDown', 'forwardBack'],
  z: ['twist', 'yaw'],
};
const isOldMap = (m: OldMap) => Object.keys(OLD).some((ch) => typeof m?.[ch as Slot] === 'number');
const migrateMap = (m: SavedMap): DevMap =>
  isOldMap(m)
    ? Object.fromEntries(
        (Object.entries(OLD) as [Slot, AxisName[]][])
          .filter(([ch]) => typeof m[ch] === 'number')
          .flatMap(([ch, names]) => names.map((n) => [n, { axis: m[ch]!, inv: !!m[`i${ch}`] }])),
      )
    : m;
export const migrate = (
  maps: Record<string, SavedMap>,
  chanPad: Record<string, string>,
): Pick<Settings, 'maps' | 'chanPad'> => ({
  maps: Object.fromEntries(Object.entries(maps).map(([dev, m]) => [dev, migrateMap(m)])),
  chanPad: Object.fromEntries(
    Object.entries(chanPad).flatMap(([k, dev]) => (OLD[k as Slot] ?? [k]).map((n) => [n, dev])),
  ),
});

export const load = (storage: StorageLike | null | undefined): Saved => {
  const saved = readSaved(storage);
  const settings = {
    ...DEFAULTS,
    ...saved.settings,
    ...migrate(freshObject(saved.settings?.maps), freshObject(saved.settings?.chanPad)),
  };
  return { settings, history: saved.history ?? {} };
};

export const save = (db: Saved, storage: StorageLike | null | undefined): void => {
  try {
    storage?.setItem(STORE, JSON.stringify(db));
  } catch {
    /* storage unavailable or full */
  }
};
