// Docking: approach a pad and stop on it under a speed limit, as when docking at a station in a space sim. It flies like
// Flip and Burn; the limit shrinks as you near the pad, and going over it inside the docking zone is a crash.
import { clamp, dist, ZERO } from '../math.ts';
import { SHIP_AXES } from '../axes.ts';
import { settleRound, summarize as settleSummary } from './coast.ts';
import { fly } from './flip.ts';
import { newTarget } from './area.ts';
import type { DockingState, Drill } from '../types.ts';

// The docking zone is this many pad radii around the pad centre, so a bigger ring also gets a wider funnel.
export const ZONE = 2.5;
// Speed limit at the zone edge and on the pad (arena radii per second). Going over the limit is a crash
// whatever the settle speed is, so by default the pad limit is what decides how slow you must be.
export const ZONE_LIMIT = 0.6;
export const PAD_LIMIT = 0.25;

// The funnel: no limit outside the zone, then a straight slope down to the pad limit at the pad edge.
export const limitAt = (d: number, size: number) =>
  d > ZONE * size
    ? Infinity
    : PAD_LIMIT + (ZONE_LIMIT - PAD_LIMIT) * clamp((d - size) / ((ZONE - 1) * size), 0, 1);

// The drawing turns red from this share of the limit, because at the limit itself the round is already lost.
export const WARN = 0.8;
export const nearLimit = (s: Pick<DockingState, 'cfg' | 'cur' | 'vel' | 'target'>) =>
  Math.hypot(s.vel.x, s.vel.y) > WARN * limitAt(dist(s.cur, s.target), s.cfg.size);

export const docking: Drill<DockingState> = {
  id: 'docking',
  dims: 2,
  label: 'Docking',
  dir: -1,
  axes: SHIP_AXES,
  desc: 'Approach the pad and stop on it, like docking at a station. The vehicle flies like in Flip and Burn, and you can strafe to line up with the pad, but a speed limit shrinks as you near the pad: inside the outer ring, going too fast is a crash and sends you back to the start of the round while the clock keeps running. The ring and the speed line turn red when you get close to the limit. Stay on the pad for the settle time; the Max settle speed slider can make fast passes not count. Score is the median time per round.',
  fmt: (v) => `${Math.round(v)} ms`,
  init: (cfg) => ({
    id: 'docking',
    dims: 2,
    cfg,
    n: 0,
    t: 0,
    hold: 0,
    cur: ZERO,
    vel: ZERO,
    head: 0,
    spin: 0,
    inRing: false,
    over: 0,
    crashes: 0,
    // Where a crash puts the vehicle back: the place and heading it had when the round began.
    home: { cur: ZERO, head: 0 },
    target: newTarget(2, ZERO, 0.35, cfg),
    times: [],
    done: false,
    saved: false,
  }),
  step(s, p, dt) {
    const { head, spin, cur, vel } = fly(s, p, dt);
    if (Math.hypot(vel.x, vel.y) > limitAt(dist(cur, s.target), s.cfg.size)) {
      // The round clock keeps running, so a crash costs the time already spent plus the way back.
      return {
        ...s,
        t: s.t + dt,
        cur: s.home.cur,
        vel: ZERO,
        head: s.home.head,
        spin: 0,
        hold: 0,
        inRing: false,
        crashes: s.crashes + 1,
      };
    }
    const next = settleRound({ ...s, head, spin }, cur, vel, dt, 2);
    // A finished round starts where this one ended.
    return next.n > s.n ? { ...next, home: { cur: next.cur, head: next.head } } : next;
  },
  summarize: (s) => ({ score: settleSummary(s).score, aux: `Crashes ${s.crashes}` }),
};
