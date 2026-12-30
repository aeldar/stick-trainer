// Parts shared by Track and Hold: both keep a cursor and score how close it stays to a target.
import { rnd, ZERO } from '../math.ts';
import { inArea } from './area.ts';
import type { Settings, Summary, TrackState, Vec } from '../types.ts';

// Random phases make each run's motion different; four are enough for two sine pairs.
export const trackInit =
  (id: TrackState['id']) =>
  (cfg: Settings): TrackState => ({
    id,
    dims: 2,
    cfg,
    t: 0,
    cur: ZERO,
    tg: ZERO,
    inside: 0,
    sq: 0,
    N: 0,
    ph: [0, 1, 2, 3].map(() => rnd(0, 6.28)),
    done: false,
    saved: false,
  });

// Rate mode: the stick moves the cursor; d is the drift Hold adds on top.
export const advance = (s: Pick<TrackState, 'cfg' | 'cur'>, pos: Vec, dt: number, d: Vec): Vec => {
  const g = (s.cfg.gain * dt) / 1000;
  return inArea(
    { x: s.cur.x + pos.x * g + (d.x * dt) / 1000, y: s.cur.y + pos.y * g + (d.y * dt) / 1000 },
    s.cfg.shape,
    1,
  );
};

export const tally = (
  s: Pick<TrackState, 'cfg' | 'inside' | 'sq' | 'N'>,
  t: number,
  cur: Vec,
  tg: Vec,
  dt: number,
) => {
  const e = Math.hypot(cur.x - tg.x, cur.y - tg.y);
  return {
    t,
    cur,
    tg,
    inside: s.inside + (e < s.cfg.size ? dt : 0),
    sq: s.sq + e * e * dt,
    N: s.N + dt,
    done: t >= s.cfg.duration * 1000,
  };
};

// Max(N, 1) keeps an empty run from dividing by zero.
export const summarizeTracking = (s: Pick<TrackState, 'inside' | 'sq' | 'N'>): Summary => ({
  score: (s.inside / Math.max(s.N, 1)) * 100,
  aux: `RMS error ${(Math.sqrt(s.sq / Math.max(s.N, 1)) * 100).toFixed(1)}% of travel`,
});
