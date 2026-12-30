// Makes the demo clips in public/img/ so they can be redone when the drills change. Not part of the site or the tests.
// An autopilot flies a drill through a fake stick in headless Firefox, and the page runs on a virtual clock,
// so every screenshot is an exact 60 Hz frame whatever the capture speed. Firefox, not Chromium: Chromium cannot start in the sandbox.
// Needs Firefox and ffmpeg. Start the app with `PORT=8123 pnpm start`, then run this script and encode its frames:
// then crop to the pad, scale and encode (GIF shown; for MP4 use `-c:v libx264 -crf 26 -pix_fmt yuv420p`):
//   VF="crop=540:540:39:120,scale=480:480:flags=lanczos"
//   ffmpeg -framerate 20 -i <frameDir>/f%05d.png -t 12 -vf "$VF,palettegen=max_colors=64:stats_mode=diff" pal.png
//   ffmpeg -framerate 20 -i <frameDir>/f%05d.png -i pal.png -t 12 -lavfi "$VF[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5" -loop 0 out.gif
// Usage: node record-demo.ts <drill: coast|flip> <rounds> <outDir> [width height]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PROFILE = `${process.env.TMPDIR}/ffprof-${Date.now()}`;
mkdirSync(PROFILE, { recursive: true }); // Firefox refuses a profile folder that does not exist

const [drill = 'coast', rounds = '4', out = './out', W = '1000', H = '700'] = process.argv.slice(2);
const PORT = process.env.APP_PORT || '8123',
  BIDI = 9334,
  TICKS_PER_FRAME = 3; // 60 Hz physics, 20 fps capture
mkdirSync(out, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const INIT = `() => {
  let vt = 0; const q = [];
  performance.now = () => vt;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__step = n => { for (let i = 0; i < n; i++) { vt += 1000 / 60; q.splice(0).forEach(cb => cb(vt)); } };

  const axes = [0, 0, 0, 0];
  const pad = { id: 'Demo stick (scripted)', index: 0, connected: true, mapping: '', buttons: [], axes, timestamp: 0 };
  navigator.getGamepads = () => [pad];
  window.__done = false;
  const clip = (v, m = 1) => Math.max(-m, Math.min(m, v));
  // Hand-like lag: the stick follows the wanted push through a short low-pass instead of jumping.
  const smooth = (i, want, dt, tau) => { axes[i] += (want - axes[i]) * (1 - Math.exp(-dt / tau)); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // Wanted velocity: fast far away, slowing so the brake can always stop in time.
  const wantVel = (s, vmax, brake, stop = 0.02) => {
    const dx = s.target.x - s.cur.x, dy = s.target.y - s.cur.y, d = Math.hypot(dx, dy) || 1e-6;
    const sp = Math.min(vmax, Math.sqrt(2 * brake * Math.max(d - stop, 0)));
    return { x: dx / d * sp, y: dy / d * sp };
  };
  const pilots = {
    coast(s, dt) {
      const w = wantVel(s, 0.6, 0.45), th = s.cfg.thrust;
      const ax = 4 * (w.x - s.vel.x), ay = 4 * (w.y - s.vel.y), m = Math.hypot(ax, ay) / th, k = m > 1 ? 1 / m : 1;
      smooth(0, ax / th * k, dt, 110); smooth(1, ay / th * k, dt, 110);
    },
    flip(s, dt) {
      const w = wantVel(s, 0.55, 0.4, 0.06), th = s.cfg.thrust;
      const ax = 4 * (w.x - s.vel.x), ay = 4 * (w.y - s.vel.y), a = Math.hypot(ax, ay);
      // Close to the wanted velocity: stop turning and burning, or the nose would hunt around a vector that is almost zero.
      if (a < 0.06) { smooth(2, clip(-8 * s.spin / s.cfg.turn), dt, 60); smooth(1, 0, dt, 90); return; }
      const err = wrap(Math.atan2(ax, -ay) - s.head);
      // Turn first, burn only once the nose is roughly on the wanted direction.
      smooth(2, clip((16 * err - 6.5 * s.spin) / s.cfg.turn), dt, 60);
      smooth(1, -(Math.abs(err) < 0.35 ? clip(a / th) : 0), dt, 90);
    }
  };
  addEventListener('load', async () => {
    const { DRILLS } = await import('/app/drills/index.ts');
    const orig = DRILLS['${drill}'].step;
    DRILLS['${drill}'].step = (s, p, dt) => {
      window.__n = s.n;
      if (s.n >= ${rounds}) { window.__done = true; axes.fill(0); }
      else pilots['${drill}'](s, dt);
      return orig(s, p, dt);
    };
    window.__ready = true;
  });
}`;

const ff = spawn(
  'firefox',
  [
    '--headless',
    '--no-remote',
    '--profile',
    PROFILE,
    '--remote-debugging-port',
    String(BIDI),
    'about:blank',
  ],
  { stdio: 'ignore', env: { ...process.env, MOZ_HEADLESS: '1' } },
);

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const w = new WebSocket(`ws://127.0.0.1:${BIDI}/session`);
    await new Promise((ok, no) => {
      w.onopen = ok;
      w.onerror = no;
    });
    ws = w;
  } catch {
    await sleep(500);
  }
}
if (!ws) throw new Error('no BiDi');
// Only the parts of a BiDi answer that are read here; `result` differs per method, so the caller names it.
interface Reply {
  id?: number;
  type: string;
  message?: string;
  result: unknown;
}
let id = 0;
const waits = new Map<number, (m: Reply) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data) as Reply;
  if (m.id) {
    waits.get(m.id)?.(m);
    waits.delete(m.id);
  }
};
const send = <R = unknown>(method: string, params: object = {}) =>
  new Promise<R>((ok, no) => {
    const i = ++id;
    waits.set(i, (m) =>
      m.type === 'error' ? no(new Error(`${method}: ${m.message}`)) : ok(m.result as R),
    );
    ws.send(JSON.stringify({ id: i, method, params }));
  });

await send('session.new', { capabilities: {} });
const ctx = (await send<{ contexts: { context: string }[] }>('browsingContext.getTree', {}))
  .contexts[0].context;
const evalJs = async (expression: string) =>
  (
    await send<{ result?: { value?: unknown } }>('script.evaluate', {
      expression,
      target: { context: ctx },
      awaitPromise: true,
    })
  ).result?.value;
const shot = async () =>
  Buffer.from(
    (
      await send<{ data: string }>('browsingContext.captureScreenshot', {
        context: ctx,
        origin: 'viewport',
      })
    ).data,
    'base64',
  );

await send('browsingContext.setViewport', {
  context: ctx,
  viewport: { width: +W, height: +H },
  devicePixelRatio: 1,
});
await send('script.addPreloadScript', { functionDeclaration: INIT });
await send('browsingContext.navigate', {
  context: ctx,
  url: `http://localhost:${PORT}/`,
  wait: 'complete',
});
for (let i = 0; i < 60 && !(await evalJs('window.__ready === true')); i++) await sleep(200);

const label = { coast: 'Inertia', flip: 'Flip and Burn' }[drill];
await evalJs(
  `[...document.querySelectorAll('#drills button')].find(b => b.textContent.trim().startsWith(${JSON.stringify(label)}))?.click()`,
);
await evalJs('__step(5)');
if (process.env.SHOT) {
  writeFileSync(`${out}/shot.png`, await shot());
} else {
  const name = (n: number) => `${out}/f${String(n).padStart(5, '0')}.png`;
  let n = 0;
  // A short still lead-in, then Start.
  for (let i = 0; i < 6; i++) {
    await evalJs(`__step(${TICKS_PER_FRAME})`);
    writeFileSync(name(n++), await shot());
  }
  await evalJs(`document.querySelector('#go').click()`);
  for (let i = 0; i < 1500 && !(await evalJs('window.__done === true')); i++) {
    await evalJs(`__step(${TICKS_PER_FRAME})`);
    writeFileSync(name(n++), await shot());
  }
  // Hold the last frame a moment so the loop does not cut off mid-stop.
  for (let i = 0; i < 12; i++) {
    await evalJs(`__step(${TICKS_PER_FRAME})`);
    writeFileSync(name(n++), await shot());
  }
  console.log('frames', n, 'seconds at 20fps', (n / 20).toFixed(1));
}
ws.close();
ff.kill();
process.exit(0);
