// Small numeric helpers shared by input, drills and progress.
export const ZERO = { x: 0, y: 0 };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
export const median = xs => {
  if (!xs.length) return 0;
  const s = xs.toSorted((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
// The pad is square, so it must fit both its column width and the screen height left for it.
export const padSize = (width, height, lo = 280, hi = 900) => Math.floor(clamp(Math.min(width, height), lo, hi));
export const rnd =(a, b) => a + Math.random() * (b - a);
