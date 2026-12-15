// The "Devices" card (device picker and raw axis bars) and the "Axis mapping" card (per-channel device and axis with Detect and Flip).
import { CHANNELS, deviceLabel, mapFor, setChanPad, startDetect, stepDetect } from '../input/gamepad.js';
import { $ } from './dom.js';
import { setBar } from './status.js';

const NAMES = { x: 'X left/right', y: 'Y forward/back', z: 'Z twist' };
const KEYBOARD_NOTE = '<p class="note">Keyboard demo: arrows for X and Y, <kbd>Q</kbd> and <kbd>E</kbd> for twist.</p>';
const esc = s => s.replace(/</g, '&lt;');

export const mountDevices = (state, save) => {
  const padSel = $('#padSel'), padLabel = $('#padLabel'), padNote = $('#padNote'), maps = $('#maps'), rawBox = $('#raw');
  let detect = null, sig = '', latest = null;

  // Rebuilding the panel every frame would close open dropdowns, so it is rebuilt only when this signature changes.
  const sync = p => {
    const n = p.pad?.axes.length ?? 0, multi = p.devs.length > 1;
    const next = [p.devs.map(d => `${d.key}:${d.pad.axes.length}`).join('|'), p.key, CHANNELS.map(ch => p.by[ch]).join(','), detect?.ch ?? ''].join('#');
    if (next === sig) return;
    sig = next;
    // The picker never moves. With two devices it becomes the main device, which is the default for every row.
    padLabel.textContent = multi ? 'Main device' : 'Device';
    padNote.hidden = !multi;
    padSel.innerHTML = p.devs.length
      ? p.devs.map(d => `<option value="${encodeURIComponent(d.key)}"${d.key === p.key ? ' selected' : ''}>${esc(deviceLabel(d, 60))}</option>`).join('')
      : '<option>No stick found</option>';
    padSel.disabled = !p.devs.length;
    if (!p.pad) { maps.innerHTML = KEYBOARD_NOTE; rawBox.innerHTML = ''; return; }
    const opts = (count, i) => Array.from({ length: count }, (_, k) => `<option value="${k}"${k === i ? ' selected' : ''}>Axis ${k}</option>`).join('');
    // Each row names the device it really uses; a saved choice that is not connected shows the main device and is kept for when it returns.
    const devOpts = ch => p.devs.map(d =>
      `<option value="${encodeURIComponent(d.key)}"${d.key === p.by[ch] ? ' selected' : ''}>${esc(deviceLabel(d, 30))}</option>`).join('');
    maps.innerHTML = CHANNELS.map(k => {
      const dev = p.devs.find(d => d.key === p.by[k]), m = mapFor(state.settings, dev.key);
      return `<div class="map">
     <span>${NAMES[k]}</span>${multi ? `<select class="dev" data-dev="${k}" aria-label="${NAMES[k]} device">${devOpts(k)}</select>` : ''}<select data-ch="${k}" aria-label="${NAMES[k]} axis">${opts(dev.pad.axes.length, m[k])}</select>
     <label class="row" style="gap:4px"><input type="checkbox" data-inv="${k}"${m[`i${k}`] ? ' checked' : ''}>Flip</label>
     <button class="btn small" type="button" data-detect="${k}">${detect?.ch === k ? 'Move axis...' : 'Detect'}</button></div>`;
    }).join('');
    rawBox.innerHTML = Array.from({ length: n }, (_, k) => `<div class="axis"><span>Axis ${k}</span><div class="bar"><i id="rw-${k}"></i></div><output id="ro-${k}">0.00</output></div>`).join('');
  };

  padSel.addEventListener('change', () => { state.settings.padId = decodeURIComponent(padSel.value); save(); sig = ''; });
  maps.addEventListener('change', e => {
    if (!latest?.pad) return;
    const { dev, ch, inv } = e.target.dataset;
    // A row set to the main device stores nothing, so it keeps following the main device.
    if (dev) { const key = decodeURIComponent(e.target.value); state.settings.chanPad = setChanPad(state.settings.chanPad, dev, key === latest.key ? '' : key); detect = null; }
    // Axis and Flip belong to the device that supplies the row's channel.
    const m = (ch || inv) && mapFor(state.settings, latest.by[ch ?? inv]);
    if (ch) m[ch] = +e.target.value;
    if (inv) m[`i${inv}`] = e.target.checked;
    save();
  });
  maps.addEventListener('click', e => {
    const b = e.target.closest('[data-detect]');
    if (!b || !latest?.pad) return;
    const key = latest.by[b.dataset.detect];
    detect = { ...startDetect(latest.devs.find(d => d.key === key).pad, b.dataset.detect), key };
    sig = '';
  });

  // Detect ends on a big enough move (the axis is saved) or after 8 seconds. It watches the row's own device.
  const runDetect = (p, dt) => {
    if (!detect || !p.pad) return;
    const r = stepDetect(detect, p.rawBy[detect.key] ?? [], dt);
    if (r.axis !== null) { mapFor(state.settings, detect.key)[detect.ch] = r.axis; save(); }
    detect = r.detect;
    if (!detect) sig = '';
  };

  return {
    update(p, dt) {
      latest = p;
      sync(p); runDetect(p, dt);
      p.raw.forEach((v, i) => {
        const bar = $(`#rw-${i}`);
        if (bar) { setBar(bar, Math.max(-1, Math.min(1, v))); $(`#ro-${i}`).textContent = v.toFixed(2); }
      });
    }
  };
};
