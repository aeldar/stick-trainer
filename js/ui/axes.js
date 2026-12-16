// The "Live axes" card: one row per axis the selected drill reads, with its bar, and a Map panel (device, axis, Flip, Detect) per row.
import { AXES } from '../axes.js';
import { DRILLS } from '../drills/index.js';
import { axisFor, deviceLabel, setChanPad, startDetect, stepDetect, withAxis } from '../input/gamepad.js';
import { clamp } from '../math.js';
import { $ } from './dom.js';
import { setBar } from './status.js';

const KEYBOARD_NOTE = '<p class="note">Keyboard demo: arrows for left/right (strafe) and up/down (thrust), <kbd>Q</kbd> and <kbd>E</kbd> for twist or yaw.</p>';
const esc = s => s.replace(/</g, '&lt;');

// Mapping only means something for a real stick; the mouse and the keyboard demo have nothing to map.
export const mapRows = (axes, p) => p.src === 'pad' ? axes.map(([, name]) => name) : [];

// Detect watches one row, so it must stop when that row is no longer shown.
export const liveDetect = (detect, rows) => detect && rows.includes(detect.ch) ? detect : null;

export const mountAxes = (state, save) => {
  const box = $('#live');
  // Names whose Map panel is open. Kept here so a redraw does not close them.
  const open = new Set();
  let detect = null, sig = '', latest = null;

  const panel = (p, name) => {
    const key = p.by[name], dev = p.devs.find(d => d.key === key), e = axisFor(state.settings, key, name), label = AXES[name].label;
    const axes = Array.from({ length: dev.pad.axes.length }, (_, k) => `<option value="${k}"${k === e.axis ? ' selected' : ''}>Axis ${k}</option>`).join('');
    // Each row names the device it really uses; a saved choice that is not connected shows the main device and is kept for when it returns.
    const devs = p.devs.map(d => `<option value="${encodeURIComponent(d.key)}"${d.key === key ? ' selected' : ''}>${esc(deviceLabel(d, 30))}</option>`).join('');
    return `<div class="map">${p.devs.length > 1 ? `<select class="dev" data-dev="${name}" aria-label="${label} device">${devs}</select>` : ''}<select data-ch="${name}" aria-label="${label} axis">${axes}</select>
     <label class="row" style="gap:4px"><input type="checkbox" data-inv="${name}"${e.inv ? ' checked' : ''}>Flip</label>
     <button class="btn small" type="button" data-detect="${name}">${detect?.ch === name ? 'Move axis...' : 'Detect'}</button></div>`;
  };

  // Rebuilding the card every frame would close open dropdowns, so it is rebuilt only when this signature changes.
  const sync = (p, axes, mappable) => {
    const next = [axes.map(([, n]) => n).join(','), p.src, p.devs.map(d => `${d.key}:${d.pad.axes.length}`).join('|'), p.key,
      mappable.map(n => p.by[n]).join(','), mappable.filter(n => open.has(n)).sort().join(','), detect?.ch ?? ''].join('#');
    if (next === sig) return;
    sig = next;
    box.innerHTML = axes.map(([slot, name]) => {
      const can = mappable.includes(name), shown = can && open.has(name);
      return `<div class="axis"><span>${AXES[name].label}</span><div class="bar"><i id="lv-${slot}"></i></div><output id="lo-${slot}">0.00</output>${
        can ? `<button class="btn small" type="button" data-map="${name}" aria-expanded="${shown}">Map</button>` : ''}</div>${shown ? panel(p, name) : ''}`;
    }).join('') + (p.src === 'key' ? KEYBOARD_NOTE : '');
  };

  box.addEventListener('click', e => {
    const m = e.target.closest('[data-map]'), d = e.target.closest('[data-detect]');
    if (m) { open.has(m.dataset.map) ? open.delete(m.dataset.map) : open.add(m.dataset.map); sig = ''; }
    if (d && latest?.pad) {
      const key = latest.by[d.dataset.detect];
      detect = { ...startDetect(latest.devs.find(v => v.key === key).pad, d.dataset.detect), key };
      sig = '';
    }
  });
  box.addEventListener('change', e => {
    if (!latest?.pad) return;
    const { dev, ch, inv } = e.target.dataset, s = state.settings;
    // A row set to the main device stores nothing, so it keeps following the main device.
    if (dev) {
      const key = decodeURIComponent(e.target.value);
      s.chanPad = setChanPad(s.chanPad, dev, key === latest.key ? '' : key);
      detect = null;
    } else if (ch || inv) {
      // Axis and Flip belong to the device that supplies this row's axis.
      const name = ch ?? inv, key = latest.by[name], cur = axisFor(s, key, name);
      s.maps = withAxis(s.maps, key, name, ch ? { ...cur, axis: +e.target.value } : { ...cur, inv: e.target.checked });
    }
    save();
  });

  // Detect ends on a big enough move (the axis is saved) or after 8 seconds. It watches the row's own device.
  const runDetect = (p, dt) => {
    if (!detect) return;
    const r = stepDetect(detect, p.rawBy[detect.key] ?? [], dt), s = state.settings;
    if (r.axis !== null) { s.maps = withAxis(s.maps, detect.key, detect.ch, { ...axisFor(s, detect.key, detect.ch), axis: r.axis }); save(); }
    detect = r.detect;
    if (!detect) sig = '';
  };

  return {
    update(p, dt, drillId) {
      latest = p;
      const axes = DRILLS[drillId].axes, mappable = mapRows(axes, p);
      detect = liveDetect(detect, mappable);
      sync(p, axes, mappable);
      if (detect) runDetect(p, dt);
      for (const [slot] of axes) { setBar($(`#lv-${slot}`, box), clamp(p[slot], -1, 1)); $(`#lo-${slot}`, box).textContent = p[slot].toFixed(2); }
    }
  };
};
