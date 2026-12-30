// Small numeric helpers shared by input, drills and progress.
import type { Vec } from './types.ts';

export const ZERO: Vec = { x: 0, y: 0 };
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
export const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
export const median = (xs: readonly number[]) => {
  if (!xs.length) return 0;
  const s = xs.toSorted((a, b) => a - b),
    m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
// The pad is square, so it must fit both its column width and the screen height left for it.
export const padSize = (width: number, height: number, lo = 280, hi = 900) =>
  Math.floor(clamp(Math.min(width, height), lo, hi));
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
