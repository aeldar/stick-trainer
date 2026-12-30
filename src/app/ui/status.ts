// Header pill, the strip above the pad and the hint under it. Written every frame; the DOM is cheap here.
import { padLabel } from '../input/gamepad.ts';
import { DRILLS } from '../drills/index.ts';
import { $ } from './dom.ts';
import type { DrillState, InputFrame, Settings } from '../types.ts';

// Bars (live and raw) grow from the centre line toward the sign of the value.
export const setBar = (el: HTMLElement, v: number) => {
  el.style.left = `${v < 0 ? 50 + v * 50 : 50}%`;
  el.style.width = `${Math.abs(v) * 50}%`;
};

const stripText = (run: DrillState | null): [string, string] => {
  if (!run || run.done) return ['Free move', ''];
  const d = DRILLS[run.id],
    who = run.cfg.input === 'mouse' ? 'Mouse' : 'Stick';
  if (run.id === 'track' || run.id === 'hold') {
    return [
      `${d.label} · ${who} · ${Math.max(0, Math.ceil(run.cfg.duration - run.t / 1000))} s left`,
      `Inside ${((run.inside / Math.max(run.N, 1)) * 100).toFixed(0)}%`,
    ];
  }
  if (run.id === 'orbit') {
    return [
      `${d.label} · ${who} · ${Math.max(0, Math.ceil(run.cfg.duration - run.t / 1000))} s left`,
      `On target ${((run.inside / Math.max(run.t, 1)) * 100).toFixed(0)}%`,
    ];
  }
  if (run.id === 'docking') {
    return [
      `${d.label} · ${who} · ${Math.min(run.n + 1, run.cfg.rounds)} of ${run.cfg.rounds}`,
      [run.times.length && `Last ${Math.round(run.times.at(-1)!)} ms`, `Crashes ${run.crashes}`]
        .filter(Boolean)
        .join(' · '),
    ];
  }
  return [
    `${d.label} · ${who} · ${Math.min(run.n + 1, run.cfg.rounds)} of ${run.cfg.rounds}`,
    run.times.length ? `Last ${Math.round(run.times.at(-1)!)} ms` : '',
  ];
};

// Says which mouse mode is in force, so a Direct drill under "relative" does not look like a bug.
export const mousePill = (
  p: Pick<InputFrame, 'rel' | 'locked'>,
  settings: Pick<Settings, 'mouseMode' | 'mouseDecay'>,
): { cls: string; text: string } => {
  if (p.rel)
    return p.locked
      ? {
          cls: 'pill ok',
          text: `Mouse relative: auto-centre ${Math.round(settings.mouseDecay * 100)}%`,
        }
      : { cls: 'pill warn', text: 'Mouse relative: click the pad to lock' };
  return settings.mouseMode === 'rel'
    ? { cls: 'pill ok', text: 'Mouse absolute: this drill holds a position' }
    : { cls: 'pill ok', text: 'Mouse input: position on the pad is the deflection' };
};

// The hint under the pad: how to lock the mouse, and how to get it back. Empty when the relative mouse is not in use.
export const padHint = (p: Pick<InputFrame, 'src' | 'rel' | 'locked'>): string => {
  if (p.src !== 'mouse' || !p.rel) return '';
  return p.locked
    ? 'Mouse locked. Click or press any key to unlock.'
    : 'Click the pad to lock the mouse. Click or press any key to unlock.';
};

export const mountStatus = () => {
  const pill = $('#pill');
  const strip = $('.strip');
  const hint = $('#padHint');
  return {
    update(p: InputFrame, run: DrillState | null, settings: Settings) {
      if (settings.input === 'mouse') {
        const m = mousePill(p, settings);
        pill.className = m.cls;
        pill.textContent = m.text;
      } else if (p.pad) {
        pill.className = 'pill ok';
        pill.textContent = padLabel(p);
      } else {
        pill.className = 'pill warn';
        pill.textContent = 'No stick found. Move it or press a button. Keyboard demo is active.';
      }
      hint.textContent = padHint(p);
      hint.hidden = !hint.textContent;
      [$('#sLeft').textContent, $('#sRight').textContent] = stripText(run);
      // The readout lights up amber while a drill runs, so it reads as live at a glance.
      strip.classList.toggle('live', !!run && !run.done);
    },
  };
};
