// Settings panels: the active-area radius and shape, and the other sliders. Every change is saved at once.
import { KEYS, PRESETS, applyPreset, presetFor } from '../presets.ts';
import { NO_SPEED_LIMIT } from '../drills/coast.ts';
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
  ['dz', 'Deadzone', 0, 0.15, 0.005, (v) => `${(v * 100).toFixed(1)}%`],
  ['reach', 'Radius', 0.05, 1, 0.01, (v) => `${Math.round(v * 100)}%`],
  ['expo', 'Curve', 0, 1, 0.05, (v) => v.toFixed(2)],
  ['size', 'Ring size', 0.05, 0.25, 0.01, (v) => `${(v * 100).toFixed(0)}%`],
  ['rounds', 'Rounds', 5, 30, 1, (v) => String(v)],
  ['duration', 'Run length', 15, 90, 5, (v) => `${v} s`],
  ['speed', 'Track speed', 0.5, 2, 0.1, (v) => `${v.toFixed(1)}x`],
  ['gain', 'Rate gain', 0.5, 3, 0.1, (v) => v.toFixed(1)],
  // 0 means touching the ring is enough.
  ['settle', 'Settle time', 0, 5, 0.05, (v) => (v === 0 ? 'off' : `${v.toFixed(2)} s`)],
  // The top of the range means no limit, because a slider cannot hold Infinity (and JSON cannot save it).
  [
    'settleSpeed',
    'Max settle speed',
    0.05,
    NO_SPEED_LIMIT,
    0.05,
    (v) => (v >= NO_SPEED_LIMIT ? 'no limit' : `${v.toFixed(2)}`),
  ],
  ['thrust', 'Thrust', 0.5, 5, 0.1, (v) => v.toFixed(1)],
  // The default of 12 flips the vehicle 180 degrees in about a second at full twist.
  ['turn', 'Turn', 4, 24, 0.5, (v) => v.toFixed(1)],
  ['reverse', 'Reverse thrust', 0.1, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['lateral', 'Strafe thrust', 0.1, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  // Mouse only: a stick centres by its own spring. They get their own block below the main sliders.
  ['mouseDecay', 'Auto-centre', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['mouseSens', 'Mouse sensitivity', 0.25, 3, 0.05, (v) => `${v.toFixed(2)}x`],
];
const MOUSE_KEYS: readonly NumberKey[] = ['mouseDecay', 'mouseSens'];

const sliderRow = ([k, name, lo, hi, step]: Slider) =>
  `<div class="${styles.set}"><label for="st-${k}">${name}</label><input id="st-${k}" type="range" min="${lo}" max="${hi}" step="${step}"><output id="so-${k}"></output></div>`;

export const mountSettings = (state: { settings: Settings }, save: () => void) => {
  const { settings } = state;
  $('#areaSliders').innerHTML =
    `<div class="${styles.set}"><label for="shape">Shape</label><select id="shape" style="grid-column:2 / 4"><option value="circle">Circle</option><option value="square">Square</option></select></div>` +
    SLIDERS.filter(([k]) => k === 'reach')
      .map(sliderRow)
      .join('');
  const feel = [...PRESETS, { id: 'custom', label: 'Custom' }]
    .map((p) => `<option value="${p.id}">${p.label}</option>`)
    .join('');
  $('#settings').innerHTML =
    `<div class="${styles.set}"><label for="st-feel">Vehicle feel</label><select id="st-feel" style="grid-column:2 / 4">${feel}</select></div>
   <p class="note">Vehicle feel sets Thrust, Turn, Reverse thrust and Strafe thrust together, as an approximate feel, and moving one of those sliders by hand switches it to the matching preset or to Custom.</p>` +
    SLIDERS.filter(([k]) => k !== 'reach' && !MOUSE_KEYS.includes(k))
      .map(sliderRow)
      .join('') +
    `<div class="${styles.set}"><label for="st-mode">Track input</label><select id="st-mode" style="grid-column:2 / 4"><option value="abs">Absolute: cursor follows stick</option><option value="rate">Rate: stick moves cursor</option></select></div>
   <p class="note">Deadzone and curve apply to every drill straight away, so you can match the values you use in game. Rate gain is used by Hold, and by Track in rate mode. Thrust is how hard the stick pushes in Inertia, Inertia Twist, Flip and Burn, Orbit and Docking. Turn is how fast twist spins the vehicle in Flip and Burn, Orbit and Docking. Settle time is how long you must stay inside the ring in Inertia, Flip and Burn and Docking (off means touching it is enough). Max settle speed is the fastest you may move and still count as inside, so a lower value makes fly-throughs not count (the top of the slider means no limit). Reverse thrust is how strong pulling back is compared with pushing forward, and Strafe thrust is how strong sideways thrust is compared with forward thrust (100% is equal).</p>
   <div class="${styles.set}"><label for="st-mouseMode">Mouse mode</label><select id="st-mouseMode" style="grid-column:2 / 4"><option value="rel">Relative: fades to centre</option><option value="abs">Absolute: pointer position</option></select></div>` +
    SLIDERS.filter(([k]) => MOUSE_KEYS.includes(k))
      .map(sliderRow)
      .join('') +
    `<p class="note">Relative mouse mode applies in the Momentum drills; the Direct drills stay absolute because they need a held position. Click the pad to lock the mouse. To unlock it, click or press any key. Auto-centre is how fast the deflection fades back to zero, and 100% is the fastest. A stick centres by its own spring, so these three settings are for the mouse only.</p>`;

  const feelSelect = $<HTMLSelectElement>('#st-feel');
  feelSelect.value = presetFor(settings);
  const show = ([k, , , , , format]: Slider) => {
    $<HTMLInputElement>(`#st-${k}`).value = String(settings[k]);
    $(`#so-${k}`).textContent = format(+settings[k]);
  };
  for (const slider of SLIDERS) {
    const [k] = slider;
    show(slider);
    $(`#st-${k}`).addEventListener('input', (e) => {
      settings[k] = +(e.target as HTMLInputElement).value;
      show(slider);
      feelSelect.value = presetFor(settings);
      save();
    });
  }
  // Custom is only a label for "matches no preset", so choosing it by hand changes nothing.
  feelSelect.addEventListener('change', (e) => {
    const { value } = e.target as HTMLSelectElement;
    if (value === 'custom') return;
    Object.assign(settings, applyPreset(settings, value));
    // Widened so any slider key may be asked about.
    SLIDERS.filter(([k]) => (KEYS as readonly string[]).includes(k)).forEach(show);
    save();
  });
  for (const [id, key] of [
    ['#st-mode', 'mode'],
    ['#st-mouseMode', 'mouseMode'],
    ['#shape', 'shape'],
  ] as const) {
    const select = $<HTMLSelectElement>(id);
    select.value = settings[key];
    // The options written above are the only values a select can give, so the key is widened to take a string.
    select.addEventListener('change', (e) => {
      (settings as Record<typeof key, string>)[key] = (e.target as HTMLSelectElement).value;
      save();
    });
  }
};
