// Acquire (2D) and Twist (1D): reach a target, hold it, return to centre. Both share one state machine.
import { clamp, dist, mean, median, ZERO } from '../math.ts';
import { PAD_AXES, TWIST_AXES } from '../axes.ts';
import type { AcquireState, Drill } from '../types.ts';
import { newTarget, posOf } from './area.ts';

export const CENTER_MS = 250;
export const HOLD_MS = 400;

// What the two drills do not share.
type Meta = Omit<Drill<AcquireState>, 'init' | 'step' | 'summarize'>;

// One factory because twist is acquire on a single axis; only dims and the UI text differ.
const makeAcquire = (meta: Meta): Drill<AcquireState> => ({
  ...meta,
  init: (cfg) => ({
    id: meta.id,
    dims: meta.dims,
    cfg,
    n: 0,
    phase: 'center',
    hold: 0,
    t: 0,
    last: ZERO,
    path: 0,
    pe: 0,
    target: ZERO,
    times: [],
    effs: [],
    done: false,
    saved: false,
  }),
  step(s, p, dt) {
    const pos = posOf(meta.dims, p);
    if (s.phase === 'center') {
      const hold = dist(pos, ZERO) < 0.1 ? s.hold + dt : 0;
      return hold >= CENTER_MS
        ? {
            ...s,
            phase: 'go',
            hold: 0,
            t: 0,
            path: 0,
            pe: 0,
            last: pos,
            target: newTarget(meta.dims, ZERO, 0.35, s.cfg),
          }
        : { ...s, hold };
    }
    const t = s.t + dt,
      path = s.path + dist(pos, s.last);
    const hold = dist(pos, s.target) < s.cfg.size ? s.hold + dt : 0;
    // Path length is frozen when the target is first entered, so efficiency ignores the hold wobble.
    const pe = hold > 0 && s.hold === 0 ? path : s.pe;
    if (hold < HOLD_MS) return { ...s, t, path, hold, pe, last: pos };
    const n = s.n + 1,
      direct = dist(ZERO, s.target);
    return {
      ...s,
      n,
      done: n >= s.cfg.rounds,
      phase: 'center',
      hold: 0,
      last: pos,
      times: [...s.times, t - hold],
      effs: [...s.effs, clamp(direct / Math.max(pe, 1e-6), 0, 1)],
    };
  },
  summarize: (s) => ({
    score: median(s.times),
    aux: `Path efficiency ${Math.round(mean(s.effs) * 100)}%`,
  }),
});

export const acquire = makeAcquire({
  id: 'acquire',
  dims: 2,
  label: 'Acquire',
  dir: -1,
  axes: PAD_AXES,
  desc: 'Deflect to the ring, hold it for 0.4 s, then return to centre. Score is the median time to reach the ring.',
  fmt: (v) => `${Math.round(v)} ms`,
});
export const twist = makeAcquire({
  id: 'twist',
  dims: 1,
  label: 'Twist',
  dir: -1,
  axes: TWIST_AXES,
  desc: 'Acquire on the twist axis only: move the marker into the band, hold, return to centre.',
  fmt: (v) => `${Math.round(v)} ms`,
});
