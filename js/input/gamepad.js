// Gamepad reading: pad lookup, axis mapping, deadzone and curve, and the "Detect axis" helper.
export const defaultMap = () => ({ x: 0, y: 1, z: 2, ix: false, iy: false, iz: false });

// Each device keeps its own axis map, created on first use.
export const mapFor = (settings, id) => settings.maps[id] ??= defaultMap();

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

// One channel of one device: that device's own axis index and flip flag, then deadzone and curve.
const channel = (raw, m, ch, settings) => shape((raw[m[ch]] ?? 0) * (m[`i${ch}`] ? -1 : 1), settings);

export const readPad = (pad, settings, key = pad.id) => {
  const raw = cleanAxes(pad), m = mapFor(settings, key);
  return { x: channel(raw, m, 'x', settings), y: channel(raw, m, 'y', settings), z: channel(raw, m, 'z', settings), raw };
};

export const CHANNELS = ['x', 'y', 'z'];

// The device behind each channel: the chosen one if it is connected, else the main device.
export const chanDevs = (devs, main, chanPad) =>
  Object.fromEntries(CHANNELS.map(ch => [ch, devs.find(d => d.key === chanPad?.[ch]) ?? main]));

// Reads every channel from its own device. `raw` stays the main device's axes; `rawBy` has all of them for Detect.
export const readDevs = (devs, main, settings) => {
  const rawBy = Object.fromEntries(devs.map(d => [d.key, cleanAxes(d.pad)]));
  const by = chanDevs(devs, main, settings.chanPad);
  const read = ch => channel(rawBy[by[ch].key], mapFor(settings, by[ch].key), ch, settings);
  return {
    x: read('x'), y: read('y'), z: read('z'), raw: rawBy[main.key], rawBy,
    by: Object.fromEntries(CHANNELS.map(ch => [ch, by[ch].key]))
  };
};

// "" is the main device, so it removes the entry instead of storing an empty key.
export const setChanPad = (chanPad, ch, key) => {
  const { [ch]: _, ...rest } = chanPad;
  return key ? { ...rest, [ch]: key } : rest;
};

// Header pill text: one device by its full id, several by their short names in x, y, z order.
export const padLabel = ({ devs, by }) => {
  const used = [...new Set(CHANNELS.map(ch => by[ch]))].map(k => devs.find(d => d.key === k));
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
