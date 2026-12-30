// The "Devices" card: the device picker and the raw axis bars. Mapping lives in the Live axes card.
import { deviceLabel } from '../input/gamepad.ts';
import { $ } from './dom.ts';
import { setBar } from './status.ts';
import type { InputFrame, Settings } from '../types.ts';
import styles from './axis.module.css';

const esc = (s: string) => s.replace(/</g, '&lt;');

export const mountDevices = (state: { settings: Settings }, save: () => void) => {
  const padSel = $<HTMLSelectElement>('#padSel'),
    padLabel = $('#padLabel'),
    padNote = $('#padNote'),
    rawBox = $('#raw');
  let sig = '';

  // Rebuilding the panel every frame would close open dropdowns, so it is rebuilt only when this signature changes.
  const sync = (p: InputFrame) => {
    const n = p.pad?.axes.length ?? 0,
      multi = p.devs.length > 1;
    const next = [p.devs.map((d) => `${d.key}:${d.pad.axes.length}`).join('|'), p.key].join('#');
    if (next === sig) return;
    sig = next;
    // The picker never moves. With two devices it becomes the main device, which is the default for every row.
    padLabel.textContent = multi ? 'Main device' : 'Device';
    padNote.hidden = !multi;
    padSel.innerHTML = p.devs.length
      ? p.devs
          .map(
            (d) =>
              `<option value="${encodeURIComponent(d.key)}"${d.key === p.key ? ' selected' : ''}>${esc(deviceLabel(d, 60))}</option>`,
          )
          .join('')
      : '<option>No stick found</option>';
    padSel.disabled = !p.devs.length;
    rawBox.innerHTML = Array.from(
      { length: n },
      (_, k) =>
        `<div class="${styles.axis}"><span>Axis ${k}</span><div class="${styles.bar}"><i id="rw-${k}"></i></div><output id="ro-${k}">0.00</output></div>`,
    ).join('');
  };

  padSel.addEventListener('change', () => {
    state.settings.padId = decodeURIComponent(padSel.value);
    save();
    sig = '';
  });

  return {
    update(p: InputFrame) {
      sync(p);
      p.raw.forEach((v, i) => {
        const bar = $(`#rw-${i}`);
        if (bar) {
          setBar(bar, Math.max(-1, Math.min(1, v)));
          $(`#ro-${i}`).textContent = v.toFixed(2);
        }
      });
    },
  };
};
