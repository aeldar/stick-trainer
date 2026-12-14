// "Device and axes" panel: device picker, per-axis mapping with Detect and Flip, and the raw axis bars.
import { getPads, mapFor, pickPad, startDetect, stepDetect } from '../input/gamepad.js';
import { $ } from './dom.js';
import { setBar } from './status.js';

const CHANNELS = [['x', 'X roll'], ['y', 'Y pitch'], ['z', 'Z twist']];
const KEYBOARD_NOTE = '<p class="note">Keyboard demo: arrows for X and Y, Q and E for twist.</p>';

export const mountDevices = (state, save) => {
  const padSel = $('#padSel'), maps = $('#maps'), rawBox = $('#raw');
  let detect = null, sig = '', latest = null;

  // Rebuilding the panel every frame would close open dropdowns, so it is rebuilt only when this signature changes.
  const sync = p => {
    const id = p.pad?.id ?? '', n = p.pad?.axes.length ?? 0;
    const next = `${p.pads.map(d => d.id).join('|')}#${id}#${n}#${detect?.ch ?? ''}`;
    if (next === sig) return;
    sig = next;
    padSel.innerHTML = p.pads.length
      ? p.pads.map(d => `<option value="${encodeURIComponent(d.id)}"${d.id === id ? ' selected' : ''}>${d.id.slice(0, 60).replace(/</g, '&lt;')}</option>`).join('')
      : '<option>No stick found</option>';
    padSel.disabled = !p.pads.length;
    if (!p.pad) { maps.innerHTML = KEYBOARD_NOTE; rawBox.innerHTML = ''; return; }
    const m = mapFor(state.settings, id);
    const opts = i => Array.from({ length: n }, (_, k) => `<option value="${k}"${k === i ? ' selected' : ''}>Axis ${k}</option>`).join('');
    maps.innerHTML = CHANNELS.map(([k, name]) =>
      `<div class="map"><span>${name}</span><select data-ch="${k}" aria-label="${name} axis">${opts(m[k])}</select>
     <label class="row" style="gap:4px"><input type="checkbox" data-inv="${k}"${m[`i${k}`] ? ' checked' : ''}>Flip</label>
     <button class="btn small" type="button" data-detect="${k}">${detect?.ch === k ? 'Move axis...' : 'Detect'}</button></div>`).join('');
    rawBox.innerHTML = Array.from({ length: n }, (_, k) => `<div class="axis"><span>Axis ${k}</span><div class="bar"><i id="rw-${k}"></i></div><output id="ro-${k}">0.00</output></div>`).join('');
  };

  padSel.addEventListener('change', () => { state.settings.padId = decodeURIComponent(padSel.value); save(); sig = ''; });
  maps.addEventListener('change', e => {
    if (!latest?.pad) return;
    const m = mapFor(state.settings, latest.pad.id);
    if (e.target.dataset.ch) m[e.target.dataset.ch] = +e.target.value;
    if (e.target.dataset.inv) m[`i${e.target.dataset.inv}`] = e.target.checked;
    save();
  });
  maps.addEventListener('click', e => {
    const b = e.target.closest('[data-detect]');
    if (!b || !latest?.pad) return;
    detect = startDetect(latest.pad, b.dataset.detect);
    sig = '';
  });

  // Detect ends on a big enough move (the axis is saved) or after 8 seconds.
  const runDetect = (p, dt) => {
    if (!detect || !p.pad) return;
    const r = stepDetect(detect, p.raw, dt);
    if (r.axis !== null) { mapFor(state.settings, p.pad.id)[detect.ch] = r.axis; save(); }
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
