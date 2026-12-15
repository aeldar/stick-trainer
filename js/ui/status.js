// Header pill, live axis bars and the strip above the pad. Written every frame; the DOM is cheap here.
import { padLabel } from '../input/gamepad.js';
import { clamp } from '../math.js';
import { DRILLS } from '../drills/index.js';
import { $ } from './dom.js';

const AXES = [['x', 'X left/right'], ['y', 'Y forward/back'], ['z', 'Z twist']];

// Bars grow from the centre line toward the sign of the value.
export const setBar = (el, v) => {
  el.style.left = `${v < 0 ? 50 + v * 50 : 50}%`;
  el.style.width = `${Math.abs(v) * 50}%`;
};

const stripText = run => {
  if (!run || run.done) return ['Free move', ''];
  const d = DRILLS[run.id], who = run.cfg.input === 'mouse' ? 'Mouse' : 'Stick';
  if (run.id === 'track' || run.id === 'hold') {
    return [`${d.label} · ${who} · ${Math.max(0, Math.ceil(run.cfg.duration - run.t / 1000))} s left`,
      `Inside ${(run.inside / Math.max(run.N, 1) * 100).toFixed(0)}%`];
  }
  if (run.id === 'orbit') {
    return [`${d.label} · ${who} · ${Math.max(0, Math.ceil(run.cfg.duration - run.t / 1000))} s left`,
      `On target ${(run.inside / Math.max(run.t, 1) * 100).toFixed(0)}%`];
  }
  if (run.id === 'docking') {
    return [`${d.label} · ${who} · ${Math.min(run.n + 1, run.cfg.rounds)} of ${run.cfg.rounds}`,
      [run.times.length && `Last ${Math.round(run.times.at(-1))} ms`, `Crashes ${run.crashes}`].filter(Boolean).join(' · ')];
  }
  return [`${d.label} · ${who} · ${Math.min(run.n + 1, run.cfg.rounds)} of ${run.cfg.rounds}`,
    run.times.length ? `Last ${Math.round(run.times.at(-1))} ms` : ''];
};

export const mountStatus = () => {
  $('#live').innerHTML = AXES.map(([k, n]) =>
    `<div class="axis"><span>${n}</span><div class="bar"><i id="lv-${k}"></i></div><output id="lo-${k}">0.00</output></div>`).join('');
  const pill = $('#pill');
  const strip = $('.strip');
  return {
    update(p, run, settings) {
      if (settings.input === 'mouse') { pill.className = 'pill ok'; pill.textContent = 'Mouse input: position on the pad is the deflection'; }
      else if (p.pad) { pill.className = 'pill ok'; pill.textContent = padLabel(p); }
      else { pill.className = 'pill warn'; pill.textContent = 'No stick found. Move it or press a button. Keyboard demo is active.'; }
      for (const [k] of AXES) { setBar($(`#lv-${k}`), clamp(p[k], -1, 1)); $(`#lo-${k}`).textContent = p[k].toFixed(2); }
      [$('#sLeft').textContent, $('#sRight').textContent] = stripText(run);
      // The readout lights up amber while a drill runs, so it reads as live at a glance.
      strip.classList.toggle('live', !!run && !run.done);
    }
  };
};
