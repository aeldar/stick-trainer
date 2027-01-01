// Entry point: owns the state and the frame loop, and wires input, drills, renderer and panels together.
import { openSaved } from './db/index.ts';
import { DEFAULT, DRILLS, isMomentum } from './drills/index.ts';
import { recordRun } from './history.ts';
import { KEYS, createKeyboard } from './input/keyboard.ts';
import { createInput } from './input/index.ts';
import { createMouse, hidesCursor } from './input/mouse.ts';
import { createRenderer, readColors } from './render/canvas.ts';
import { browserStorage } from './settings.ts';
import { mountAxes } from './ui/axes.ts';
import { mountDevices } from './ui/devices.ts';
import { mountFeedback } from './ui/feedback.ts';
import { mountHelp } from './ui/help.ts';
import { mountMenu } from './ui/menu.ts';
import { mountUpdate } from './ui/update.ts';
import { mountPractice } from './ui/practice.ts';
import { renderProgress } from './ui/progress.ts';
import { mountResult } from './ui/result.ts';
import { mountSettings } from './ui/settings.ts';
import { mountStatus } from './ui/status.ts';
import { $ } from './ui/dom.ts';
import type { DrillState, InputFrame } from './types.ts';

// First, so that stored data is upgraded before anything reads or writes it.
const { data: state, save } = openSaved(browserStorage(), () => {
  // A newer build has saved the data, so nothing from this tab is saved. The visitor decides when to reload.
  $('#outdated').hidden = false;
});
$('#outdatedReload').addEventListener('click', () => location.reload());
const colors = readColors();
const canvas = $<HTMLCanvasElement>('#cv');
const renderer = createRenderer(canvas, colors);
const keyboard = createKeyboard();
// Relative mode needs the mouse input, the setting, and a Momentum drill; Direct drills hold a position, so they stay absolute.
const mouse = createMouse(canvas, () => {
  const s = state.settings;
  return {
    shape: s.shape,
    sens: s.mouseSens,
    decay: s.mouseDecay,
    relative: s.input === 'mouse' && s.mouseMode === 'rel' && isMomentum(selected),
  };
});
const input = createInput(state, keyboard, mouse, navigator);
const status = mountStatus();

let run: DrillState | null = null,
  selected = DEFAULT;
const progressBox = $('#prog');
const persist = () => save(state);

const syncInput = () => {
  practice.syncInput();
};
const stopDrill = () => {
  run = null;
  result.hide();
  practice.setGo('Start');
};
// A run copies the settings so changing a slider mid-run cannot alter it.
const startDrill = () => {
  result.hide();
  run = DRILLS[selected].init({ ...state.settings });
  practice.setGo('Stop');
};

const finishRun = (s: DrillState) => {
  mouse.unlock();
  const drill = DRILLS[s.id],
    res = drill.summarize(s);
  const src = s.cfg.input === 'mouse' ? 'mouse' : 'stick',
    who = src === 'mouse' ? 'Mouse' : 'Stick';
  const { history, prevBest } = recordRun(
    state.history,
    s.id,
    { t: Date.now(), score: res.score, aux: res.aux, src },
    drill.dir,
  );
  state.history = history;
  persist();
  renderProgress(progressBox, state.history, colors);
  result.show({
    title: `${drill.label} complete · ${who}`,
    big: drill.fmt(res.score),
    line1:
      prevBest === null
        ? 'First run. This is your baseline.'
        : drill.dir * (res.score - prevBest) > 0
          ? `New best with ${src}. Previous best ${drill.fmt(prevBest)}.`
          : `Best so far with ${src}: ${drill.fmt(prevBest)}.`,
    line2: res.aux,
  });
  practice.setGo('Start');
};

// Local storage is the visitor's own data, so they need a working way to erase it.
$('#reset').addEventListener('click', () => {
  if (!confirm('Delete all saved runs from this browser?')) return;
  state.history = {};
  // not `persist`: another tab may have saved runs that this one never saw
  save(state, ['history']);
  renderProgress(progressBox, state.history, colors);
});

const result = mountResult({ onAgain: startDrill, onClose: stopDrill });
const practice = mountPractice(state, {
  onDrill: (id) => {
    stopDrill();
    selected = id;
    practice.selectDrill(id);
  },
  onInput: (src) => {
    stopDrill();
    state.settings.input = src;
    persist();
    syncInput();
  },
  onGo: () => (run && !run.done ? stopDrill() : startDrill()),
});

mountSettings(state, persist);
mountHelp({ onOpen: stopDrill });
mountMenu();
mountUpdate();
mountFeedback({
  menu: $('#feedbackMenu'),
  issue: $<HTMLAnchorElement>('#reportBug'),
  mail: $<HTMLAnchorElement>('#mailMe'),
  // The page is built with data-build set.
  version: $('#build').dataset.build!,
});
const devices = mountDevices(state, persist);
const axes = mountAxes(state, persist);

// Letter keys arrive in either case; the keyboard source only knows lower case.
const normKey = (key: string) => (key.length === 1 ? key.toLowerCase() : key);
window.addEventListener('keydown', (e) => {
  // Inside the dialog, arrow keys must scroll it instead of driving the keyboard stick.
  // The target may be the window itself, which has no closest().
  if ((e.target as Element).closest?.('input,select,textarea,dialog')) return;
  if (e.key === 'Escape') {
    stopDrill();
    return;
  }
  const k = normKey(e.key);
  if (KEYS.includes(k)) {
    keyboard.press(k);
    if (k.startsWith('Arrow')) e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => keyboard.release(normKey(e.key)));
window.addEventListener('blur', () => keyboard.clear());
window.addEventListener('resize', renderer.fit);

// dt is capped so a background tab does not make the next frame jump.
let last = performance.now(),
  first = true;
// A first-time visitor without a stick needs the device help in view; after that the panel stays as they leave it.
const openDeviceHelp = (p: InputFrame) => {
  if (!p.pad && state.settings.input === 'stick') $<HTMLDetailsElement>('#deviceBox').open = true;
};
const frame = (now: number) => {
  const dt = Math.min(50, now - last);
  last = now;
  const p = input.read(dt, DRILLS[selected].axes);
  if (first) {
    first = false;
    openDeviceHelp(p);
  }
  canvas.classList.toggle('mouse', hidesCursor(p));
  devices.update(p);
  axes.update(p, dt, selected);
  if (run && !run.done) run = DRILLS[run.id].step(run, p, dt);
  if (run?.done && !run.saved) {
    run = { ...run, saved: true };
    finishRun(run);
  }
  renderer.draw(p, run, state.settings, DRILLS[selected].dims);
  status.update(p, run, state.settings);
  requestAnimationFrame(frame);
};

practice.selectDrill(selected);
renderProgress(progressBox, state.history, colors);
syncInput();
renderer.fit();
requestAnimationFrame(frame);
