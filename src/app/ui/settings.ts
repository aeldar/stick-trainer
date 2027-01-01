// Settings panels: the active-area radius and shape, and the other sliders. Every change is saved at once.
import { html, render } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import { PRESETS, applyPreset, presetFor } from '../presets.ts';
import { NO_SPEED_LIMIT } from '../drills/coast.ts';
import { RANGES } from '../db/schemas/0001-named-axes.ts';
import { $ } from './dom.ts';
import type { Settings } from '../types.ts';
import styles from './settings.module.css';

// Only numeric settings can sit on a slider.
type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type Slider = [
  key: NumberKey,
  label: string,
  min: number,
  max: number,
  step: number,
  format: (v: number) => string,
];

// [key, label, min, max, step, format]. Exported so tests can check that preset values sit on the slider grid.
export const SLIDERS: readonly Slider[] = [
  ['dz', 'Deadzone', ...RANGES.dz, 0.005, (v) => `${(v * 100).toFixed(1)}%`],
  ['reach', 'Radius', ...RANGES.reach, 0.01, (v) => `${Math.round(v * 100)}%`],
  ['expo', 'Curve', ...RANGES.expo, 0.05, (v) => v.toFixed(2)],
  ['size', 'Ring size', ...RANGES.size, 0.01, (v) => `${(v * 100).toFixed(0)}%`],
  ['rounds', 'Rounds', ...RANGES.rounds, 1, (v) => String(v)],
  ['duration', 'Run length', ...RANGES.duration, 5, (v) => `${v} s`],
  ['speed', 'Track speed', ...RANGES.speed, 0.1, (v) => `${v.toFixed(1)}x`],
  ['gain', 'Rate gain', ...RANGES.gain, 0.1, (v) => v.toFixed(1)],
  // 0 means touching the ring is enough.
  ['settle', 'Settle time', ...RANGES.settle, 0.05, (v) => (v === 0 ? 'off' : `${v.toFixed(2)} s`)],
  // The top of the range means no limit, because a slider cannot hold Infinity (and JSON cannot save it).
  [
    'settleSpeed',
    'Max settle speed',
    ...RANGES.settleSpeed,
    0.05,
    (v) => (v >= NO_SPEED_LIMIT ? 'no limit' : `${v.toFixed(2)}`),
  ],
  ['thrust', 'Thrust', ...RANGES.thrust, 0.1, (v) => v.toFixed(1)],
  // The default of 12 flips the vehicle 180 degrees in about a second at full twist.
  ['turn', 'Turn', ...RANGES.turn, 0.5, (v) => v.toFixed(1)],
  ['reverse', 'Reverse thrust', ...RANGES.reverse, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['lateral', 'Strafe thrust', ...RANGES.lateral, 0.05, (v) => `${Math.round(v * 100)}%`],
  // Mouse only: a stick centres by its own spring. They get their own block below the main sliders.
  ['mouseDecay', 'Auto-centre', ...RANGES.mouseDecay, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['mouseSens', 'Mouse sensitivity', ...RANGES.mouseSens, 0.05, (v) => `${v.toFixed(2)}x`],
];
const MOUSE_KEYS: readonly NumberKey[] = ['mouseDecay', 'mouseSens'];

export interface SettingsHandlers {
  slider: (key: NumberKey, value: number) => void;
  preset: (id: string) => void;
  choose: (key: 'mode' | 'mouseMode' | 'shape', value: string) => void;
}

type Options = readonly (readonly [value: string, label: string])[];

const SHAPES: Options = [
  ['circle', 'Circle'],
  ['square', 'Square'],
];
const FEELS: Options = [...PRESETS.map((p) => [p.id, p.label] as const), ['custom', 'Custom']];
const TRACK_INPUTS: Options = [
  ['abs', 'Absolute: cursor follows stick'],
  ['rate', 'Rate: stick moves cursor'],
];
const MOUSE_MODES: Options = [
  ['rel', 'Relative: fades to centre'],
  ['abs', 'Absolute: pointer position'],
];

// live() because the visitor changes the list too: it must follow the settings even if the last render said the same.
// https://lit.dev/docs/templates/directives/#live
const selectRow = (
  id: string,
  name: string,
  options: Options,
  chosen: string,
  onChange: (value: string) => void,
) =>
  html`<div class=${styles.set}>
    <label for=${id}>${name}</label>
    <select
      id=${id}
      style="grid-column:2 / 4"
      @change=${(e: Event) => onChange((e.target as HTMLSelectElement).value)}
    >
      ${options.map(
        ([value, label]) =>
          html`<option value=${value} .selected=${live(value === chosen)}>${label}</option>`,
      )}
    </select>
  </div>`;

// min, max and step must stay ahead of .value, or the browser rounds the value to the default grid.
const sliderRows = (keep: (key: NumberKey) => boolean, s: Settings, { slider }: SettingsHandlers) =>
  SLIDERS.filter(([k]) => keep(k)).map(
    ([k, name, lo, hi, step, format]) =>
      html`<div class=${styles.set}>
        <label for="st-${k}">${name}</label>
        <input
          id="st-${k}"
          type="range"
          min=${lo}
          max=${hi}
          step=${step}
          .value=${live(String(s[k]))}
          @input=${(e: Event) => slider(k, +(e.target as HTMLInputElement).value)}
        />
        <output id="so-${k}">${format(s[k])}</output>
      </div>`,
  );

export const areaView = (s: Settings, on: SettingsHandlers) => [
  selectRow('shape', 'Shape', SHAPES, s.shape, (v) => on.choose('shape', v)),
  sliderRows((k) => k === 'reach', s, on),
];

export const settingsView = (s: Settings, on: SettingsHandlers) =>
  html`${selectRow('st-feel', 'Vehicle feel', FEELS, presetFor(s), on.preset)}
    <p class="note">
      Vehicle feel sets Thrust, Turn, Reverse thrust and Strafe thrust together, as an approximate
      feel, and moving one of those sliders by hand switches it to the matching preset or to Custom.
    </p>
    ${sliderRows((k) => k !== 'reach' && !MOUSE_KEYS.includes(k), s, on)}
    ${selectRow('st-mode', 'Track input', TRACK_INPUTS, s.mode, (v) => on.choose('mode', v))}
    <p class="note">
      Deadzone and curve apply to every drill straight away, so you can match the values you use in
      game. Rate gain is used by Hold, and by Track in rate mode. Thrust is how hard the stick
      pushes in Inertia, Inertia Twist, Flip and Burn, Orbit and Docking. Turn is how fast twist
      spins the vehicle in Flip and Burn, Orbit and Docking. Settle time is how long you must stay
      inside the ring in Inertia, Flip and Burn and Docking (off means touching it is enough). Max
      settle speed is the fastest you may move and still count as inside, so a lower value makes
      fly-throughs not count (the top of the slider means no limit). Reverse thrust is how strong
      pulling back is compared with pushing forward, and Strafe thrust is how strong sideways thrust
      is compared with forward thrust (100% is equal).
    </p>
    ${selectRow('st-mouseMode', 'Mouse mode', MOUSE_MODES, s.mouseMode, (v) =>
      on.choose('mouseMode', v),
    )}
    ${sliderRows((k) => MOUSE_KEYS.includes(k), s, on)}
    <p class="note">
      Relative mouse mode applies in the Momentum drills; the Direct drills stay absolute because
      they need a held position. Click the pad to lock the mouse. To unlock it, click or press any
      key. Auto-centre is how fast the deflection fades back to zero, and 100% is the fastest. A
      stick centres by its own spring, so these three settings are for the mouse only.
    </p>`;

// What each control writes; `changed` is called only when something was written.
export const settingsHandlers = (
  state: { settings: Settings },
  changed: () => void,
): SettingsHandlers => ({
  slider: (key, value) => {
    state.settings[key] = value;
    changed();
  },
  // Custom is only a label for "matches no preset", so choosing it by hand changes nothing.
  preset: (id) => {
    if (id === 'custom') return;
    Object.assign(state.settings, applyPreset(state.settings, id));
    changed();
  },
  // The options above are the only values a select can give, so the key is widened to take a string.
  choose: (key, value) => {
    (state.settings as Record<typeof key, string>)[key] = value;
    changed();
  },
});

export const mountSettings = (state: { settings: Settings }, save: () => void) => {
  const areaBox = $('#areaSliders'),
    settingsBox = $('#settings');
  const draw = () => {
    render(areaView(state.settings, on), areaBox);
    render(settingsView(state.settings, on), settingsBox);
  };
  // Every change redraws: a slider also moves its number and the feel list, and a preset moves sliders.
  const changed = () => {
    draw();
    save();
  };
  const on = settingsHandlers(state, changed);
  draw();
};
