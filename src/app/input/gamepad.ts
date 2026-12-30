// Gamepad reading: pad lookup, axis mapping by axis name, deadzone and curve, and the "Detect axis" helper.
import { AXES, NAMES } from '../axes.ts';
import type {
  AxisMap,
  AxisName,
  AxisPair,
  Dev,
  InputFrame,
  PadLike,
  PadSource,
  Settings,
} from '../types.ts';

// Only the curve settings, so a caller need not hold the whole Settings.
type Curve = Pick<Settings, 'dz' | 'expo'>;
// A running Detect; `key` is the watched device, added by the card that started it.
export interface Detect {
  ch: AxisName;
  base: number[];
  maxd: number[];
  t: number;
  key?: string;
}

// What a name means on one device: its saved entry, else the entry of the name it is modelled on, else the built-in axis.
// Reading never writes, so a name that was never set stays visibly unset and keeps following its model.
export const axisFor = (settings: Pick<Settings, 'maps'>, dev: string, name: AxisName): AxisMap => {
  const m = settings.maps[dev] ?? {},
    { axis, like } = AXES[name];
  return m[name] ?? (like && m[like]) ?? { axis, inv: false };
};

// A copy with one entry set, so the old maps object is never edited in place.
export const withAxis = (
  maps: Settings['maps'],
  dev: string,
  name: AxisName,
  entry: AxisMap,
): Settings['maps'] => ({ ...maps, [dev]: { ...maps[dev], [name]: entry } });

// The Gamepad API can throw when blocked by a permissions policy.
export const getPads = (nav: PadSource | null | undefined): PadLike[] => {
  try {
    return [...(nav?.getGamepads?.() ?? [])].filter((p): p is PadLike => !!p);
  } catch {
    return [];
  }
};

// Two identical sticks report the same id, so later ones get "#2", "#3"... in list order. The first keeps the plain id, so saved ids and maps still match.
export const deviceKey = (pad: PadLike, pads: readonly PadLike[]) => {
  const n = pads.filter((d) => d.id === pad.id).indexOf(pad);
  return n > 0 ? `${pad.id}#${n + 1}` : pad.id;
};
export const keyPads = (pads: readonly PadLike[]): Dev[] =>
  pads.map((pad) => ({ key: deviceKey(pad, pads), pad }));
export const pickPad = (pads: readonly PadLike[], padId: string | null): PadLike | null =>
  pads.find((p) => deviceKey(p, pads) === padId) ?? pads[0] ?? null;

// Short name for lists and the header pill; the "#n" suffix stays so twins can be told apart.
export const deviceLabel = ({ pad, key }: Dev, n: number) =>
  pad.id.slice(0, n) + key.slice(pad.id.length);

// Deadzone, then a blend of linear and cubic response (expo), so the curve starts at the deadzone edge.
export const shape = (v: number, { dz, expo }: Curve) => {
  const a = Math.abs(v);
  if (a <= dz) return 0;
  const u = (a - dz) / (1 - dz);
  return Math.sign(v) * (expo * u ** 3 + (1 - expo) * u);
};

const cleanAxes = (pad: PadLike) => Array.from(pad.axes, (v) => (Number.isFinite(v) ? v : 0));

// One axis of one device: that device's own axis index and flip flag, then deadzone and curve.
const channel = (raw: readonly number[], { axis, inv }: AxisMap, settings: Curve) =>
  shape((raw[axis] ?? 0) * (inv ? -1 : 1), settings);

// Without a drill's axes (tests, tools) the three classic slots are read.
const LEGACY: readonly AxisPair[] = [
  ['x', 'leftRight'],
  ['y', 'upDown'],
  ['z', 'twist'],
];

// The device behind each axis name: the chosen one if it is connected, else the main device.
export const chanDevs = (
  devs: readonly Dev[],
  main: Dev,
  chanPad: Settings['chanPad'] | undefined,
  names: readonly AxisName[] = NAMES,
) => Object.fromEntries(names.map((n) => [n, devs.find((d) => d.key === chanPad?.[n]) ?? main]));

// Reads each axis of the drill from its own device into the drill's x, y or z slot; slots the drill does not use read 0.
// `raw` stays the main device's axes; `rawBy` has all of them for Detect.
export const readDevs = (
  devs: readonly Dev[],
  main: Dev,
  settings: Curve & Pick<Settings, 'maps' | 'chanPad'>,
  axes: readonly AxisPair[] = LEGACY,
): Pick<InputFrame, 'x' | 'y' | 'z' | 'raw' | 'rawBy' | 'by'> => {
  const rawBy = Object.fromEntries(devs.map((d) => [d.key, cleanAxes(d.pad)]));
  const by = chanDevs(
    devs,
    main,
    settings.chanPad,
    axes.map(([, n]) => n),
  );
  const read = (n: AxisName) =>
    channel(rawBy[by[n].key], axisFor(settings, by[n].key, n), settings);
  return {
    x: 0,
    y: 0,
    z: 0,
    ...Object.fromEntries(axes.map(([slot, n]) => [slot, read(n)])),
    raw: rawBy[main.key],
    rawBy,
    by: Object.fromEntries(Object.entries(by).map(([n, d]) => [n, d.key])),
  };
};

// "" is the main device, so it removes the entry instead of storing an empty key.
export const setChanPad = (
  chanPad: Settings['chanPad'],
  name: AxisName,
  key: string | undefined,
): Settings['chanPad'] => {
  const { [name]: _, ...rest } = chanPad;
  return key ? { ...rest, [name]: key } : rest;
};

// Header pill text: one device by its full id, several by their short names in the drill's axis order.
export const padLabel = ({ devs, by }: Pick<InputFrame, 'devs' | 'by'>): string => {
  // Every key in `by` was taken from `devs`, so the lookup cannot miss.
  const used = [...new Set(Object.values(by))].map((k) => devs.find((d) => d.key === k)!);
  return (
    used.length > 1 ? used.map((d) => deviceLabel(d, 30)).join(' + ') : deviceLabel(used[0], 70)
  ).slice(0, 70);
};

// Detect: remember the resting values, then pick the axis that moved furthest.
export const startDetect = (pad: Pick<PadLike, 'axes'>, ch: AxisName): Detect => ({
  ch,
  base: Array.from(pad.axes),
  maxd: Array.from(pad.axes, () => 0),
  t: 0,
});

export const stepDetect = (
  d: Detect,
  raw: readonly number[],
  dt: number,
): { detect: Detect | null; axis: number | null } => {
  // No axes means the device is gone. Read as zeros, an axis resting at -1 would look like a move.
  if (!raw.length) return { detect: null, axis: null };
  const maxd = d.maxd.map((m, i) => Math.max(m, Math.abs((raw[i] ?? 0) - d.base[i]))),
    t = d.t + dt;
  const top = Math.max(...maxd);
  if (top > 0.5) return { detect: null, axis: maxd.indexOf(top) };
  if (t > 8000) return { detect: null, axis: null };
  return { detect: { ...d, maxd, t }, axis: null };
};
