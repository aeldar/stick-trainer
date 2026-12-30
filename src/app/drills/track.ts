// Track: keep the cursor inside a ring that moves on its own.
import { inArea, posOf } from './area.ts';
import { PAD_AXES } from '../axes.ts';
import { advance, summarizeTracking, tally, trackInit } from './tracking.ts';
import type { Drill, TrackState, Vec } from '../types.ts';

// Sum of two sines per axis: smooth but hard to predict. Scaled with reach so the path fits the active area.
const tpos = (s: Pick<TrackState, 'cfg' | 'ph'>, ts: number): Vec => {
  const sp = s.cfg.speed,
    q = s.ph,
    k = s.cfg.reach / 0.75;
  return inArea(
    {
      x: k * (0.55 * Math.sin(0.5 * sp * ts + q[0]) + 0.2 * Math.sin(1.3 * sp * ts + q[1])),
      y: k * (0.55 * Math.sin(0.4 * sp * ts + q[2]) + 0.2 * Math.sin(1.1 * sp * ts + q[3])),
    },
    s.cfg.shape,
    s.cfg.reach,
  );
};

export const track: Drill<TrackState> = {
  id: 'track',
  dims: 2,
  label: 'Track',
  dir: 1,
  axes: PAD_AXES,
  desc: 'Keep the cursor inside the moving ring. Score is the percent of time inside it.',
  fmt: (v) => `${v.toFixed(0)}%`,
  init: trackInit('track'),
  step(s, p, dt) {
    const t = s.t + dt,
      pos = posOf(2, p);
    const cur = s.cfg.mode === 'rate' ? advance(s, pos, dt, { x: 0, y: 0 }) : pos;
    return { ...s, ...tally(s, t, cur, tpos(s, t / 1000), dt) };
  },
  summarize: summarizeTracking,
};
