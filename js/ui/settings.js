// Settings panels: the active-area radius and shape, and the other sliders. Every change is saved at once.
import { $ } from './dom.js';

// [key, label, min, max, step, format]
const SLIDERS = [
  ['dz', 'Deadzone', 0, 0.15, 0.005, v => `${(v * 100).toFixed(1)}%`],
  ['reach', 'Radius', 0.05, 1, 0.01, v => `${Math.round(v * 100)}%`],
  ['expo', 'Curve', 0, 1, 0.05, v => v.toFixed(2)],
  ['size', 'Ring size', 0.05, 0.25, 0.01, v => `${(v * 100).toFixed(0)}%`],
  ['rounds', 'Rounds', 5, 30, 1, v => String(v)],
  ['duration', 'Run length', 15, 90, 5, v => `${v} s`],
  ['speed', 'Track speed', 0.5, 2, 0.1, v => `${v.toFixed(1)}x`],
  ['gain', 'Rate gain', 0.5, 3, 0.1, v => v.toFixed(1)],
  ['thrust', 'Thrust', 0.5, 5, 0.1, v => v.toFixed(1)],
  // The default of 12 flips the ship 180 degrees in about a second at full twist.
  ['turn', 'Turn', 4, 24, 0.5, v => v.toFixed(1)],
  ['reverse', 'Reverse thrust', 0.1, 1, 0.05, v => `${Math.round(v * 100)}%`]
];

const sliderRow = ([k, name, lo, hi, step]) =>
  `<div class="set"><label for="st-${k}">${name}</label><input id="st-${k}" type="range" min="${lo}" max="${hi}" step="${step}"><output id="so-${k}"></output></div>`;

export const mountSettings = (state, save) => {
  const { settings } = state;
  $('#areaSliders').innerHTML = SLIDERS.filter(([k]) => k === 'reach').map(sliderRow).join('');
  $('#settings').innerHTML = SLIDERS.filter(([k]) => k !== 'reach').map(sliderRow).join('') +
    `<div class="set"><label for="st-mode">Track input</label><select id="st-mode" style="grid-column:2 / 4"><option value="abs">Absolute: cursor follows stick</option><option value="rate">Rate: stick moves cursor</option></select></div>
   <p class="note">Deadzone and curve apply to every drill straight away, so you can match the values you use in game. Rate gain is used by Hold, and by Track in rate mode. Thrust is how hard the stick pushes in Inertia, Inertia Twist and Flip and Burn. Turn is how fast twist spins the ship in Flip and Burn, and Reverse thrust is how strong pulling back is compared with pushing forward (100% is equal).</p>`;

  for (const [k, , , , , format] of SLIDERS) {
    const input = $(`#st-${k}`), out = $(`#so-${k}`);
    input.value = settings[k]; out.textContent = format(+settings[k]);
    input.addEventListener('input', () => { settings[k] = +input.value; out.textContent = format(+input.value); save(); });
  }
  for (const [id, key] of [['#st-mode', 'mode'], ['#shape', 'shape']]) {
    const select = $(id);
    select.value = settings[key];
    select.addEventListener('change', e => { settings[key] = e.target.value; save(); });
  }
};
