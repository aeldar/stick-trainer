// Geometry shared by the drills: where the stick sits, and where targets may appear.
import { clamp, dist, rnd } from '../math.ts';
import type { Dims, Settings, Shape, Stick, Vec } from '../types.ts';

// 1D drills read only the twist axis, laid out on x.
export const posOf = (dims: Dims, p: Stick): Vec =>
  dims === 2 ? { x: p.x, y: p.y } : { x: p.z, y: 0 };

// Active area: a circle or square of radius r (a fraction of full travel). Targets and paths stay inside it.
export const toDisc = (v: Vec, r: number): Vec => {
  const m = Math.hypot(v.x, v.y);
  return m > r ? { x: (v.x * r) / m, y: (v.y * r) / m } : v;
};
export const inArea = (v: Vec, kind: Shape, r: number): Vec =>
  kind === 'square' ? { x: clamp(v.x, -r, r), y: clamp(v.y, -r, r) } : toDisc(v, r);

// Random target at least minD (capped to 60% of reach) from the previous point; fixed fallback after 40 tries.
export const newTarget = (
  dims: Dims,
  from: Vec,
  minD: number,
  cfg: Pick<Settings, 'reach' | 'shape'>,
): Vec => {
  const L = cfg.reach,
    md = Math.min(minD, 0.6 * L);
  for (let i = 0; i < 40; i++) {
    let t: Vec;
    if (dims === 1) t = { x: rnd(-L, L), y: 0 };
    else if (cfg.shape === 'square') t = { x: rnd(-L, L), y: rnd(-L, L) };
    else {
      const a = rnd(0, Math.PI * 2),
        r = rnd(0.2 * L, L);
      t = { x: r * Math.cos(a), y: r * Math.sin(a) };
    }
    if (dist(t, from) >= md) return t;
  }
  return { x: 0.55 * L, y: 0 };
};
