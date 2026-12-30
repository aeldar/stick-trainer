// Hold: the cursor drifts by itself; counter it to stay in the centre ring.
import { ZERO } from '../math.ts';
import { PAD_AXES } from '../axes.ts';
import { posOf } from './area.ts';
import { advance, summarizeTracking, tally, trackInit } from './tracking.ts';
import type { Drill, TrackState } from '../types.ts';

export const hold: Drill<TrackState> = {
  id: 'hold',
  dims: 2,
  label: 'Hold',
  dir: 1,
  axes: PAD_AXES,
  desc: 'The cursor drifts on its own. Counter it with small inputs to stay in the centre ring. Drift grows during the run.',
  fmt: (v) => `${v.toFixed(0)}%`,
  init: trackInit('hold'),
  step(s, p, dt) {
    const t = s.t + dt,
      ts = t / 1000,
      q = s.ph;
    // Drift strength ramps from 25% to 60% of travel over the run.
    const A = 0.25 + 0.35 * Math.min(1, t / (s.cfg.duration * 1000));
    const d = {
      x: A * (0.6 * Math.sin(0.9 * ts + q[0]) + 0.4 * Math.sin(2.3 * ts + q[1])),
      y: A * (0.6 * Math.sin(0.7 * ts + q[2]) + 0.4 * Math.sin(2.9 * ts + q[3])),
    };
    return { ...s, ...tally(s, t, advance(s, posOf(2, p), dt, d), ZERO, dt) };
  },
  summarize: summarizeTracking,
};
