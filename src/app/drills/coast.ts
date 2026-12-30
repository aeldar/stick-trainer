// Coast (2D) and Spin (1D), shown as Inertia and Inertia Twist. The stick is thrust, not position, so the cursor keeps
// its speed until you thrust back, as with flight assist off in space sims. Reach the ring, then stop inside it. Both share one state machine.
import { dist, median, ZERO } from '../math.ts';
import { PAD_AXES, TWIST_AXES } from '../axes.ts';
import { DEFAULTS } from '../settings.ts';
import { inArea, newTarget, posOf } from './area.ts';
import type {
  CoastState,
  Dims,
  Drill,
  RoundState,
  Settings,
  Shape,
  Summary,
  Vec,
} from '../types.ts';

// How long to stay slow inside the ring is a setting (seconds). Saves from before it existed fall back to the default.
export const settleMs = (cfg: Partial<Pick<Settings, 'settle'>>) =>
  (cfg.settle ?? DEFAULTS.settle) * 1000;
// The top of the Max settle speed slider means no limit, so a fly-through counts as being inside the ring by default.
export const NO_SPEED_LIMIT = 2;
export const settleSpeed = (cfg: Partial<Pick<Settings, 'settleSpeed'>>) => {
  const v = cfg.settleSpeed ?? DEFAULTS.settleSpeed;
  return v >= NO_SPEED_LIMIT ? Infinity : v;
};
// Share of the speed kept after hitting the wall, so the edge is a mistake, not a free brake.
const WALL_KEEP = 0.5;

// Pushes the cursor back inside the area and reflects the outward part of the velocity.
export const bounce = (cur: Vec, vel: Vec, kind: Shape, r: number): { cur: Vec; vel: Vec } => {
  const pos = inArea(cur, kind, r);
  if (pos.x === cur.x && pos.y === cur.y) return { cur, vel };
  if (kind === 'square') {
    return {
      cur: pos,
      vel: {
        x: pos.x !== cur.x ? -WALL_KEEP * vel.x : vel.x,
        y: pos.y !== cur.y ? -WALL_KEEP * vel.y : vel.y,
      },
    };
  }
  const m = Math.hypot(pos.x, pos.y),
    n = { x: pos.x / m, y: pos.y / m },
    vn = vel.x * n.x + vel.y * n.y;
  return vn <= 0
    ? { cur: pos, vel }
    : {
        cur: pos,
        vel: { x: vel.x - (1 + WALL_KEEP) * vn * n.x, y: vel.y - (1 + WALL_KEEP) * vn * n.y },
      };
};

// The round loop shared with Flip and Burn: the ring, the settle timer, overshoots and the next target.
export const settleRound = <S extends RoundState>(
  s: S,
  cur: Vec,
  vel: Vec,
  dt: number,
  dims: Dims,
): S => {
  const inRing = dist(cur, s.target) < s.cfg.size;
  const settled = inRing && Math.hypot(vel.x, vel.y) < settleSpeed(s.cfg);
  const hold = settled ? s.hold + dt : 0;
  // Leaving the ring after being in it means the brake came too late.
  const over = s.over + (s.inRing && !inRing ? 1 : 0),
    t = s.t + dt;
  // Without `settled` a zero settle time would finish the round at once, even outside the ring.
  if (!settled || hold < settleMs(s.cfg)) return { ...s, t, cur, vel, hold, inRing, over };
  const n = s.n + 1;
  return {
    ...s,
    n,
    done: n >= s.cfg.rounds,
    t: 0,
    cur,
    vel,
    hold: 0,
    inRing: false,
    over,
    times: [...s.times, t - hold],
    target: newTarget(dims, cur, 0.35, s.cfg),
  };
};

export const summarize = (s: Pick<RoundState, 'times' | 'over'>): Summary => ({
  score: median(s.times),
  aux: `Overshoots ${s.over}`,
});

// What the two drills do not share.
type Meta = Omit<Drill<CoastState>, 'init' | 'step' | 'summarize'>;

// One factory because spin is coast on a single axis; only dims and the UI text differ.
const makeCoast = (meta: Meta): Drill<CoastState> => ({
  ...meta,
  init: (cfg) => ({
    id: meta.id,
    dims: meta.dims,
    cfg,
    n: 0,
    t: 0,
    hold: 0,
    cur: ZERO,
    vel: ZERO,
    inRing: false,
    over: 0,
    target: newTarget(meta.dims, ZERO, 0.35, cfg),
    times: [],
    done: false,
    saved: false,
  }),
  step(s, p, dt) {
    const sec = dt / 1000,
      push = posOf(meta.dims, p);
    // Velocity first, then position: the new velocity moves the cursor in the same frame.
    const v = {
      x: s.vel.x + push.x * s.cfg.thrust * sec,
      y: s.vel.y + push.y * s.cfg.thrust * sec,
    };
    // A 1D run has no y, so the square wall is enough and keeps y at zero.
    const { cur, vel } = bounce(
      { x: s.cur.x + v.x * sec, y: s.cur.y + v.y * sec },
      v,
      meta.dims === 2 ? s.cfg.shape : 'square',
      s.cfg.reach,
    );
    return settleRound(s, cur, vel, dt, meta.dims);
  },
  summarize,
});

export const coast = makeCoast({
  id: 'coast',
  dims: 2,
  label: 'Inertia',
  dir: -1,
  axes: PAD_AXES,
  desc: 'The stick pushes, it does not steer: the cursor keeps drifting until you push back, like flight assist off in a space sim. Fly into the ring and stay there for the settle time; the Max settle speed slider can make fast passes not count. Score is the median time to stop.',
  fmt: (v) => `${Math.round(v)} ms`,
});
export const spin = makeCoast({
  id: 'spin',
  dims: 1,
  label: 'Inertia Twist',
  dir: -1,
  axes: TWIST_AXES,
  desc: 'Inertia on the twist axis only, like yaw with flight assist off. Turn the marker into the band and stop it there.',
  fmt: (v) => `${Math.round(v)} ms`,
});
