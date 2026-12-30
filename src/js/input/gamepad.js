// Gamepad reading: pad lookup, axis mapping by axis name, deadzone and curve, and the "Detect axis" helper.
import { AXES, NAMES } from '../axes.js';

// What a name means on one device: its saved entry, else the entry of the name it is modelled on, else the built-in axis.
// Reading never writes, so a name that was never set stays visibly unset and keeps following its model.
export const axisFor = (settings, dev, name) => {
  const m = settings.maps[dev] ?? {}, { axis, like } = AXES[name];
  return m[name] ?? (like && m[like]) ?? { axis, inv: false };
};

// A copy with one entry set, so the old maps object is never edited in place.
export const withAxis = (maps, dev, name, entry) => ({ ...maps, [dev]: { ...maps[dev], [name]: entry } });

// The Gamepad API can throw when blocked by a permissions policy.
export const getPads = nav => {
  try { return [...(nav?.getGamepads?.() ?? [])].filter(Boolean); } catch { return []; }
};

// Two identical sticks report the same id, so later ones get "#2", "#3"... in list order. The first keeps the plain id, so saved ids and maps still match.
export const deviceKey = (pad, pads) => {
  const n = pads.filter(d => d.id === pad.id).indexOf(pad);
  return n > 0 ? `${pad.id}#${n + 1}` : pad.id;
};
export const keyPads = pads => pads.map(pad => ({ key: deviceKey(pad, pads), pad }));
export const pickPad = (pads, padId) => pads.find(p => deviceKey(p, pads) === padId) ?? pads[0] ?? null;

// Short name for lists and the header pill; the "#n" suffix stays so twins can be told apart.
export const deviceLabel = ({ pad, key }, n) => pad.id.slice(0, n) + key.slice(pad.id.length);

// Deadzone, then a blend of linear and cubic response (expo), so the curve starts at the deadzone edge.
export const shape = (v, { dz, expo }) => {
  const a = Math.abs(v);
  if (a <= dz) return 0;
  const u = (a - dz) / (1 - dz);
  return Math.sign(v) * (expo * u ** 3 + (1 - expo) * u);
};

const cleanAxes = pad => Array.from(pad.axes, v => Number.isFinite(v) ? v : 0);

// One axis of one device: that device's own axis index and flip flag, then deadzone and curve.
const channel = (raw, { axis, inv }, settings) => shape((raw[axis] ?? 0) * (inv ? -1 : 1), settings);

// Without a drill's axes (tests, tools) the three classic slots are read.
const LEGACY = [['x', 'leftRight'], ['y', 'upDown'], ['z', 'twist']];

// The device behind each axis name: the chosen one if it is connected, else the main device.
export const chanDevs = (devs, main, chanPad, names = NAMES) =>
  Object.fromEntries(names.map(n => [n, devs.find(d => d.key === chanPad?.[n]) ?? main]));

// Reads each axis of the drill from its own device into the drill's x, y or z slot; slots the drill does not use read 0.
// `raw` stays the main device's axes; `rawBy` has all of them for Detect.
export const readDevs = (devs, main, settings, axes = LEGACY) => {
  const rawBy = Object.fromEntries(devs.map(d => [d.key, cleanAxes(d.pad)]));
  const by = chanDevs(devs, main, settings.chanPad, axes.map(([, n]) => n));
  const read = n => channel(rawBy[by[n].key], axisFor(settings, by[n].key, n), settings);
  return {
    x: 0, y: 0, z: 0, ...Object.fromEntries(axes.map(([slot, n]) => [slot, read(n)])), raw: rawBy[main.key], rawBy,
    by: Object.fromEntries(Object.entries(by).map(([n, d]) => [n, d.key]))
  };
};

// "" is the main device, so it removes the entry instead of storing an empty key.
export const setChanPad = (chanPad, name, key) => {
  const { [name]: _, ...rest } = chanPad;
  return key ? { ...rest, [name]: key } : rest;
};

// Header pill text: one device by its full id, several by their short names in the drill's axis order.
export const padLabel = ({ devs, by }) => {
  const used = [...new Set(Object.values(by))].map(k => devs.find(d => d.key === k));
  return (used.length > 1 ? used.map(d => deviceLabel(d, 30)).join(' + ') : deviceLabel(used[0], 70)).slice(0, 70);
};

// Detect: remember the resting values, then pick the axis that moved furthest.
export const startDetect = (pad, ch) => ({ ch, base: Array.from(pad.axes), maxd: Array.from(pad.axes, () => 0), t: 0 });

export const stepDetect = (d, raw, dt) => {
  const maxd = d.maxd.map((m, i) => Math.max(m, Math.abs((raw[i] ?? 0) - d.base[i]))), t = d.t + dt;
  const top = Math.max(...maxd);
  if (top > 0.5) return { detect: null, axis: maxd.indexOf(top) };
  if (t > 8000) return { detect: null, axis: null };
  return { detect: { ...d, maxd, t }, axis: null };
};
