// Flip and Burn: a top-down vehicle with a heading. Thrust acts along the nose (and weaker to the side), and the turn rate also persists, so to stop
// you twist the vehicle around and burn against your speed, as with flight assist off in a space sim.
import { ZERO } from '../math.ts';
import { SHIP_AXES } from '../axes.ts';
import { bounce, settleRound, summarize } from './coast.ts';
import { newTarget } from './area.ts';
import type { Drill, FlipState, Settings, ShipMotion, Stick } from '../types.ts';

// The vehicle model, shared with Orbit and Docking: one frame of turning, burning, strafing and bouncing off the wall.
export const fly = (s: ShipMotion & { cfg: Settings }, p: Stick, dt: number): ShipMotion => {
  const sec = dt / 1000;
  // Heading 0 is up and grows clockwise, so the nose is (sin, -cos) on a screen whose y points down.
  const spin = s.spin + p.z * s.cfg.turn * sec,
    head = s.head + spin * sec;
  // Stick forward is negative y, so the sign flips to make forward burn along the nose.
  // Reverse thrusters are weaker than the main one, so turning around beats pulling back.
  const burn = -p.y * s.cfg.thrust * (p.y > 0 ? s.cfg.reverse : 1) * sec;
  // The vehicle's right is the nose turned 90 degrees clockwise: (cos, sin) on a screen whose y points down.
  const side = p.x * s.cfg.thrust * s.cfg.lateral * sec;
  const v = {
    x: s.vel.x + Math.sin(head) * burn + Math.cos(head) * side,
    y: s.vel.y - Math.cos(head) * burn + Math.sin(head) * side,
  };
  const { cur, vel } = bounce(
    { x: s.cur.x + v.x * sec, y: s.cur.y + v.y * sec },
    v,
    s.cfg.shape,
    s.cfg.reach,
  );
  return { head, spin, cur, vel };
};

export const flip: Drill<FlipState> = {
  id: 'flip',
  dims: 2,
  label: 'Flip and Burn',
  dir: -1,
  axes: SHIP_AXES,
  desc: 'A vehicle with a nose: twist turns it and the turn keeps going until you twist back, and pushing the stick forward burns along the nose, and pulling back burns weaker. Pushing it sideways strafes, also weaker than forward. To stop, turn the vehicle around and burn against your speed. Stay inside the ring for the settle time; the Max settle speed slider can make fast passes not count. Score is the median time to stop.',
  fmt: (v) => `${Math.round(v)} ms`,
  init: (cfg) => ({
    id: 'flip',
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
    target: newTarget(2, ZERO, 0.35, cfg),
    times: [],
    done: false,
    saved: false,
  }),
  step(s, p, dt) {
    const { head, spin, cur, vel } = fly(s, p, dt);
    return settleRound({ ...s, head, spin }, cur, vel, dt, 2);
  },
  summarize,
};
