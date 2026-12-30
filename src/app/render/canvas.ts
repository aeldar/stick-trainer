// Canvas drawing for the pad, targets and cursor. All sizes are in a fixed 720-unit space, scaled to the screen.
import { CENTER_MS, HOLD_MS } from '../drills/acquire.ts';
import { settleMs } from '../drills/coast.ts';
import { nearLimit, ZONE } from '../drills/docking.ts';
import { BAND, CONE } from '../drills/orbit.ts';
import { posOf } from '../drills/area.ts';
import { R, S } from '../input/mouse.ts';
import { padSize } from '../math.ts';
import type {
  Dims,
  DockingState,
  DrillState,
  OrbitState,
  Settings,
  Shape,
  Stick,
  Vec,
} from '../types.ts';

// Canvas cannot read CSS variables directly, so they are read once and passed in.
export const readColors = (root: Element = document.documentElement) => {
  const css = (n: string) => getComputedStyle(root).getPropertyValue(n).trim();
  return Object.fromEntries(
    ['panel', 'line', 'text', 'mute', 'amber', 'teal', 'bad', 'mono'].map((k) => [
      k,
      css(`--${k}`),
    ]),
  );
};

export type Colors = ReturnType<typeof readColors>;

export const createRenderer = (canvas: HTMLCanvasElement, C: Colors) => {
  // Null only if the canvas already holds another kind of context, and nothing else draws on it.
  const g = canvas.getContext('2d')!;
  const trail: Vec[] = [];
  let scale = 1;

  // Square canvas sized to its column, the screen height and the pixel density, so it fits one screen and lines stay sharp.
  // Height counts from the canvas top at scroll 0, so the pad fits the first screen however far the page is scrolled.
  const fit = () => {
    const top = canvas.getBoundingClientRect().top + window.scrollY;
    // The page always wraps the canvas in its pad box.
    const w = padSize(canvas.parentElement!.clientWidth, window.innerHeight - top - 16),
      dpr = window.devicePixelRatio || 1;
    canvas.style.width = canvas.style.height = `${w}px`;
    canvas.parentElement!.style.setProperty('--pad', `${w}px`);
    canvas.width = canvas.height = Math.round(w * dpr);
    scale = canvas.width / S;
  };

  const PX = (v: number) => S / 2 + v * R;
  const circle = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
  };
  const label = (
    txt: string,
    x: number,
    y: number,
    color = C.mute,
    size = 14,
    align: CanvasTextAlign = 'center',
  ) => {
    g.fillStyle = color;
    g.font = `${size}px ${C.mono}`;
    g.textAlign = align;
    g.fillText(txt, x, y);
  };

  const shapeAt = (kind: Shape, r: number) => {
    g.beginPath();
    if (kind === 'square') g.rect(PX(-r), PX(-r), 2 * r * R, 2 * r * R);
    else g.arc(S / 2, S / 2, r * R, 0, Math.PI * 2);
  };

  const drawPad = (dims: Dims, area: Pick<Settings, 'shape' | 'reach'>) => {
    g.strokeStyle = C.line;
    g.lineWidth = 1.5;
    if (dims === 2) {
      for (const r of [0.25, 0.5, 0.75, 1]) {
        shapeAt(area.shape, r);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(PX(-1) - 12, S / 2);
      g.lineTo(PX(1) + 12, S / 2);
      g.moveTo(S / 2, PX(-1) - 12);
      g.lineTo(S / 2, PX(1) + 12);
      g.stroke();
      for (const r of [0.25, 0.5, 0.75])
        label(`${Math.round(r * 100)}%`, S / 2 + r * R + 2, S / 2 - 6, C.mute, 12, 'left');
      shapeAt(area.shape, area.reach);
      g.fillStyle = 'rgb(255 138 31 / 0.05)';
      g.fill();
      g.setLineDash([8, 6]);
      g.strokeStyle = C.amber;
      g.lineWidth = 2;
      g.stroke();
      g.setLineDash([]);
      label(
        `active ${Math.round(area.reach * 100)}%`,
        S / 2 + area.reach * R + 4,
        S / 2 + 18,
        C.amber,
        12,
        'left',
      );
    } else {
      g.fillStyle = 'rgb(255 138 31 / 0.05)';
      g.fillRect(PX(-area.reach), S / 2 - 70, 2 * area.reach * R, 140);
      g.strokeRect(PX(-1), S / 2 - 70, 2 * R, 140);
      g.save();
      g.setLineDash([8, 6]);
      g.strokeStyle = C.amber;
      g.lineWidth = 2;
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(PX(s * area.reach), S / 2 - 70);
        g.lineTo(PX(s * area.reach), S / 2 + 70);
      }
      g.stroke();
      g.restore();
      g.strokeStyle = C.line;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let v = -1; v <= 1.001; v += 0.25) {
        g.moveTo(PX(v), S / 2 - 70);
        g.lineTo(PX(v), S / 2 + 70);
      }
      g.stroke();
      for (const v of [-1, -0.5, 0, 0.5, 1])
        label(`${Math.round(v * 100)}%`, PX(v), S / 2 + 96, C.mute, 12);
    }
  };

  // prog (0..1) draws the hold-progress arc or bar; the `22` suffix makes the fill a faint copy of the colour.
  const drawTarget = (pos: Vec, r: number, dims: Dims, color: string, prog: number) => {
    g.lineWidth = 3;
    g.strokeStyle = color;
    g.fillStyle = `${color}22`;
    if (dims === 2) {
      circle(PX(pos.x), PX(pos.y), r * R);
      g.fill();
      g.stroke();
      if (prog > 0) {
        g.lineWidth = 7;
        g.beginPath();
        g.arc(PX(pos.x), PX(pos.y), r * R + 9, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        g.stroke();
      }
    } else {
      g.fillRect(PX(pos.x - r), S / 2 - 70, 2 * r * R, 140);
      g.strokeRect(PX(pos.x - r), S / 2 - 70, 2 * r * R, 140);
      if (prog > 0) {
        g.fillStyle = color;
        g.fillRect(PX(pos.x - r), S / 2 + 74, 2 * r * R * prog, 6);
      }
    }
  };

  const drawCursor = (pos: Vec, dims: Dims) => {
    g.strokeStyle = C.amber;
    g.fillStyle = C.amber;
    g.lineWidth = 2;
    if (dims === 2) {
      circle(PX(pos.x), PX(pos.y), 9);
      g.fill();
      g.beginPath();
      g.moveTo(PX(pos.x) - 18, PX(pos.y));
      g.lineTo(PX(pos.x) + 18, PX(pos.y));
      g.moveTo(PX(pos.x), PX(pos.y) - 18);
      g.lineTo(PX(pos.x), PX(pos.y) + 18);
      g.stroke();
    } else {
      g.fillRect(PX(pos.x) - 3, S / 2 - 78, 6, 156);
    }
  };

  // The vehicle points along its heading (0 is up, clockwise is positive), so the canvas is rotated by that angle around it.
  const drawShip = (pos: Vec, head: number) => {
    g.save();
    g.translate(PX(pos.x), PX(pos.y));
    g.rotate(head);
    g.fillStyle = C.amber;
    g.beginPath();
    g.moveTo(0, -18);
    g.lineTo(12, 13);
    g.lineTo(0, 7);
    g.lineTo(-12, 13);
    g.closePath();
    g.fill();
    g.restore();
  };

  // Dashed line to where the cursor will be in half a second if you stop thrusting: it makes the drift readable.
  const drawVelocity = (cur: Vec, vel: Vec, dims: Dims, color = C.amber) => {
    const Y = (v: number) => (dims === 2 ? PX(v) : S / 2);
    g.save();
    g.setLineDash([6, 5]);
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(PX(cur.x), Y(cur.y));
    g.lineTo(PX(cur.x + vel.x * 0.5), Y(cur.y + vel.y * 0.5));
    g.stroke();
    g.restore();
  };

  // Orbit: the target, the two range rings around it and the aiming cone from the nose. The cone turns teal while locked.
  const drawOrbit = (run: OrbitState) => {
    const { tg, cur, head, locked, cfg } = run,
      color = locked ? C.teal : C.amber,
      len = BAND[1] * cfg.reach * R;
    g.save();
    g.translate(PX(cur.x), PX(cur.y));
    g.rotate(head);
    g.fillStyle = `${color}${locked ? '55' : '22'}`;
    g.strokeStyle = `${color}88`;
    g.lineWidth = 1.5;
    // The nose points to canvas angle -pi/2 once rotated, so the wedge spans that angle plus and minus the cone.
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, len, -Math.PI / 2 - CONE, -Math.PI / 2 + CONE);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.save();
    g.setLineDash([8, 6]);
    g.strokeStyle = C.teal;
    g.lineWidth = 2;
    for (const f of BAND) {
      circle(PX(tg.x), PX(tg.y), f * cfg.reach * R);
      g.stroke();
    }
    g.restore();
    g.fillStyle = C.teal;
    circle(PX(tg.x), PX(tg.y), 9);
    g.fill();
  };

  // Docking: the pad and a faint ring for the docking zone around it; the pad ring turns red near the speed limit.
  const drawDocking = (run: DockingState, hot: boolean) => {
    const { target, cfg } = run;
    g.save();
    g.setLineDash([4, 8]);
    g.strokeStyle = `${C.teal}88`;
    g.lineWidth = 2;
    circle(PX(target.x), PX(target.y), ZONE * cfg.size * R);
    g.stroke();
    g.restore();
    drawTarget(
      target,
      cfg.size,
      2,
      hot ? C.bad : C.teal,
      settleMs(run.cfg) ? run.hold / settleMs(run.cfg) : 0,
    );
  };

  // run is null in free move; its cfg then supplies the area, otherwise the live settings do.
  // idleDims is the selected drill's pad, so a one-axis drill shows its 1-D pad before START, not only after.
  const draw = (p: Stick, run: DrillState | null, settings: Settings, idleDims: Dims) => {
    trail.push(posOf(2, p));
    if (trail.length > 26) trail.shift();
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, S, S);
    const dims = run ? run.dims : idleDims;
    drawPad(dims, run ? run.cfg : settings);
    const pos = posOf(dims, p);
    if (run && !run.done) {
      const size = run.cfg.size;
      if (run.id === 'acquire' || run.id === 'twist') {
        if (run.phase === 'center') {
          drawTarget({ x: 0, y: 0 }, 0.1, dims, C.amber, run.hold / CENTER_MS);
          label('Return to centre', S / 2, dims === 2 ? PX(-1) - 18 : S / 2 - 100, C.amber, 16);
        } else drawTarget(run.target, size, dims, C.teal, run.hold / HOLD_MS);
      } else if (run.id === 'coast' || run.id === 'spin' || run.id === 'flip') {
        drawTarget(
          run.target,
          size,
          dims,
          C.teal,
          settleMs(run.cfg) ? run.hold / settleMs(run.cfg) : 0,
        );
      } else if (run.id === 'orbit') {
        drawOrbit(run);
      } else if (run.id === 'docking') {
        drawDocking(run, nearLimit(run));
      } else {
        drawTarget(run.tg, size, 2, C.teal, 0);
      }
    }
    // Drills that integrate their own cursor (track, hold, coast, spin, flip, orbit, docking) carry it in the run; the last three draw a vehicle instead.
    if (run && 'cur' in run && !run.done) {
      if ('vel' in run)
        drawVelocity(
          run.cur,
          run.vel,
          dims,
          run.id === 'docking' && nearLimit(run) ? C.bad : C.amber,
        );
      if ('head' in run) drawShip(run.cur, run.head);
      else drawCursor(run.cur, dims);
      return;
    }
    if (dims === 2) {
      trail.forEach((q, i) => {
        g.fillStyle = `rgb(255 138 31 / ${((i / trail.length) * 0.35).toFixed(3)})`;
        circle(PX(q.x), PX(q.y), 5);
        g.fill();
      });
    }
    drawCursor(pos, dims);
  };

  return { fit, draw };
};
