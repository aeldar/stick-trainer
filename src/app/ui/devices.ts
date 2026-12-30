// The "Devices" card: the device picker and the raw axis bars. Mapping lives in the Live axes card.
import { html, render } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import { deviceLabel } from '../input/gamepad.ts';
import { clamp } from '../math.ts';
import { barStyle } from './bar.ts';
import { $ } from './dom.ts';
import type { InputFrame, Settings } from '../types.ts';
import styles from './axis.module.css';

// live() compares with what the list shows, not with the last render, so the user's own pick cannot drift from ours.
export const deviceOptions = ({ devs, key }: Pick<InputFrame, 'devs' | 'key'>) =>
  devs.length
    ? devs.map(
        (d) =>
          html`<option value=${d.key} .selected=${live(d.key === key)}>
            ${deviceLabel(d, 60)}
          </option>`,
      )
    : html`<option>No stick found</option>`;

// The bar stops at its ends; the number still shows what the device really sends.
export const rawRows = (raw: readonly number[]) =>
  raw.map(
    (v, k) =>
      html`<div class=${styles.axis}>
        <span>Axis ${k}</span>
        <div class=${styles.bar}><i style=${barStyle(clamp(v, -1, 1))}></i></div>
        <output>${v.toFixed(2)}</output>
      </div>`,
  );

export const mountDevices = (state: { settings: Settings }, save: () => void) => {
  const padSel = $<HTMLSelectElement>('#padSel'),
    padLabel = $('#padLabel'),
    padNote = $('#padNote'),
    rawBox = $('#raw');

  padSel.addEventListener('change', () => {
    state.settings.padId = padSel.value;
    save();
  });

  return {
    // Runs every frame: lit-html touches only what changed, so an open dropdown stays open.
    update(p: InputFrame) {
      const multi = p.devs.length > 1;
      // The picker never moves. With two devices it becomes the main device, which is the default for every row.
      // Written only on a change, so the page is not mutated on every frame.
      const label = multi ? 'Main device' : 'Device';
      if (padLabel.textContent !== label) padLabel.textContent = label;
      if (padNote.hidden !== !multi) padNote.hidden = !multi;
      render(deviceOptions(p), padSel);
      padSel.disabled = !p.devs.length;
      render(rawRows(p.raw), rawBox);
    },
  };
};
