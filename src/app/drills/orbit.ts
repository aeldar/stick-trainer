// Orbit: circle strafing. Keep a slowly moving target in front of the nose while you drift around it, as with flight
// assist off in a space sim. It flies like Flip and Burn; time counts only with the target in the cone and inside the band.
import { dist, rnd } from '../math.ts';
import { SHIP_AXES } from '../axes.ts';
import { fly } from './flip.ts';
import type { Drill, OrbitState, Vec } from '../types.ts';

// Half the width of the aiming cone, in radians (15 degrees).
export const CONE = Math.PI / 12;
// Nearest and farthest range that count, as shares of the active radius, so the band scales with the arena.
export const BAND = [0.25, 0.6];
// The target circles the centre at about 30% of the radius, so the vehicle always has room on every side of it.
const LAP = 0.25;

// Slow circle with a gentle breathing radius: smooth, and under a tenth of the radius per second.
export const targetAt = (ph: readonly number[], reach: number, ts: number): Vec => {
  const a = ph[0] + LAP * ts,
    r = reach * (0.3 + 0.06 * Math.sin(0.5 * ts + ph[1]));
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
};

// Bearing is measured like the heading (0 is up, clockwise is positive); atan2 of the sine and cosine wraps the gap to -pi..pi.
export const inCone = (cur: Vec, head: number, tg: Vec) => {
  const gap = Math.atan2(tg.x - cur.x, cur.y - tg.y) - head;
  return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) <= CONE;
};
export const inBand = (cur: Vec, tg: Vec, reach: number) => {
  const d = dist(cur, tg);
  return d >= BAND[0] * reach && d <= BAND[1] * reach;
};

export const orbit: Drill<OrbitState> = {
  id: 'orbit',
  dims: 2,
  label: 'Orbit',
  dir: 1,
  axes: SHIP_AXES,
  desc: 'Circle strafing: keep the moving target in front of the nose while you stay between the two rings around it. The vehicle flies like in Flip and Burn, so you drift around the target instead of turning on the spot, and strafing sideways is what keeps you circling it. Score is the percent of time on target.',
  fmt: (v) => `${v.toFixed(0)}%`,
  init: (cfg) => {
    const ph = [0, 1].map(() => rnd(0, 6.28)),
      tg = targetAt(ph, cfg.reach, 0);
    // Start at rest on the far side of the centre, so the first job is to turn and close in.
    return {
      id: 'orbit',
      dims: 2,
      cfg,
      t: 0,
      cur: { x: -tg.x, y: -tg.y },
      vel: { x: 0, y: 0 },
      head: 0,
      spin: 0,
      ph,
      tg,
      locked: false,
      lost: 0,
      inside: 0,
      done: false,
      saved: false,
    };
  },
  step(s, p, dt) {
    const f = fly(s, p, dt),
      total = s.cfg.duration * 1000;
    // The last frame is cut to the run length, so the score never passes 100%.
    const slice = Math.min(dt, total - s.t),
      t = s.t + slice,
      tg = targetAt(s.ph, s.cfg.reach, t / 1000);
    const locked = inCone(f.cur, f.head, tg) && inBand(f.cur, tg, s.cfg.reach);
    return {
      ...s,
      ...f,
      t,
      tg,
      locked,
      inside: s.inside + (locked ? slice : 0),
      lost: s.lost + (s.locked && !locked ? 1 : 0),
      done: t >= total,
    };
  },
  summarize: (s) => ({
    score: (s.inside / (s.cfg.duration * 1000)) * 100,
    aux: `Lock lost ${s.lost} times`,
  }),
};
