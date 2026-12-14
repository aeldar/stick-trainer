// Gamepad reading: pad lookup, axis mapping, deadzone and curve, and the "Detect axis" helper.
export const defaultMap = () => ({ x: 0, y: 1, z: 2, ix: false, iy: false, iz: false });

// Each device keeps its own axis map, created on first use.
export const mapFor = (settings, id) => settings.maps[id] ??= defaultMap();

// The Gamepad API can throw when blocked by a permissions policy.
export const getPads = nav => {
  try { return [...(nav?.getGamepads?.() ?? [])].filter(Boolean); } catch { return []; }
};
export const pickPad = (pads, padId) => pads.find(p => p.id === padId) ?? pads[0] ?? null;

// Deadzone, then a blend of linear and cubic response (expo), so the curve starts at the deadzone edge.
export const shape = (v, { dz, expo }) => {
  const a = Math.abs(v);
  if (a <= dz) return 0;
  const u = (a - dz) / (1 - dz);
  return Math.sign(v) * (expo * u ** 3 + (1 - expo) * u);
};

export const readPad = (pad, settings) => {
  const raw = Array.from(pad.axes, v => Number.isFinite(v) ? v : 0);
  const m = mapFor(settings, pad.id);
  const ax = (i, inv) => shape((raw[i] ?? 0) * (inv ? -1 : 1), settings);
  return { x: ax(m.x, m.ix), y: ax(m.y, m.iy), z: ax(m.z, m.iz), raw };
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
