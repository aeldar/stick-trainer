// The "Live axes" card: one row per axis the selected drill reads, with its bar, and a Map panel (device, axis, Flip, Detect) per row.
import { AXES } from '../axes.ts';
import { DRILLS } from '../drills/index.ts';
import {
  axisFor,
  deviceLabel,
  setChanPad,
  startDetect,
  stepDetect,
  withAxis,
} from '../input/gamepad.ts';
import { clamp } from '../math.ts';
import { $ } from './dom.ts';
import { setBar } from './status.ts';
import type { Detect } from '../input/gamepad.ts';
import type { AxisName, AxisPair, DrillId, InputFrame, Settings } from '../types.ts';
import styles from './axis.module.css';

const KEYBOARD_NOTE =
  '<p class="note">Keyboard demo: arrows for left/right (strafe) and up/down (thrust), <kbd>Q</kbd> and <kbd>E</kbd> for twist or yaw.</p>';
const esc = (s: string) => s.replace(/</g, '&lt;');

// Mapping only means something for a real stick; the mouse and the keyboard demo have nothing to map.
export const mapRows = (axes: readonly AxisPair[], p: Pick<InputFrame, 'src'>) =>
  p.src === 'pad' ? axes.map(([, name]) => name) : [];

// Detect watches one row, so it must stop when that row is no longer shown.
export const liveDetect = <D extends Pick<Detect, 'ch'>>(
  detect: D | null,
  rows: readonly AxisName[],
) => (detect && rows.includes(detect.ch) ? detect : null);

export const mountAxes = (state: { settings: Settings }, save: () => void) => {
  const box = $('#live');
  // Names whose Map panel is open. Kept here so a redraw does not close them.
  const open = new Set<AxisName>();
  let detect: Detect | null = null,
    sig = '',
    latest: InputFrame | null = null;

  const panel = (p: InputFrame, name: AxisName) => {
    // A panel is only drawn for a row of a connected stick, so the row has a device.
    const key = p.by[name]!,
      dev = p.devs.find((d) => d.key === key)!,
      e = axisFor(state.settings, key, name),
      label = AXES[name].label;
    const axes = Array.from(
      { length: dev.pad.axes.length },
      (_, k) => `<option value="${k}"${k === e.axis ? ' selected' : ''}>Axis ${k}</option>`,
    ).join('');
    // Each row names the device it really uses; a saved choice that is not connected shows the main device and is kept for when it returns.
    const devs = p.devs
      .map(
        (d) =>
          `<option value="${encodeURIComponent(d.key)}"${d.key === key ? ' selected' : ''}>${esc(deviceLabel(d, 30))}</option>`,
      )
      .join('');
    return `<div class="${styles.map}">${p.devs.length > 1 ? `<select class="${styles.dev}" data-dev="${name}" aria-label="${label} device">${devs}</select>` : ''}<select data-ch="${name}" aria-label="${label} axis">${axes}</select>
     <label class="row" style="gap:4px"><input type="checkbox" data-inv="${name}"${e.inv ? ' checked' : ''}>Flip</label>
     <button class="btn small" type="button" data-detect="${name}">${detect?.ch === name ? 'Move axis...' : 'Detect'}</button></div>`;
  };

  // Rebuilding the card every frame would close open dropdowns, so it is rebuilt only when this signature changes.
  const sync = (p: InputFrame, axes: readonly AxisPair[], mappable: readonly AxisName[]) => {
    const next = [
      axes.map(([, n]) => n).join(','),
      p.src,
      p.devs.map((d) => `${d.key}:${d.pad.axes.length}`).join('|'),
      p.key,
      mappable.map((n) => p.by[n]).join(','),
      mappable
        .filter((n) => open.has(n))
        .sort()
        .join(','),
      detect?.ch ?? '',
    ].join('#');
    if (next === sig) return;
    sig = next;
    box.innerHTML =
      axes
        .map(([slot, name]) => {
          const can = mappable.includes(name),
            shown = can && open.has(name);
          return `<div class="${styles.axis} ${styles.live}"><span>${AXES[name].label}</span><div class="${styles.bar}"><i id="lv-${slot}"></i></div><output id="lo-${slot}">0.00</output>${
            can
              ? `<button class="btn small" type="button" data-map="${name}" aria-expanded="${shown}">Map</button>`
              : ''
          }</div>${shown ? panel(p, name) : ''}`;
        })
        .join('') + (p.src === 'key' ? KEYBOARD_NOTE : '');
  };

  box.addEventListener('click', (e) => {
    const m = (e.target as Element).closest<HTMLElement>('[data-map]'),
      d = (e.target as Element).closest<HTMLElement>('[data-detect]');
    // The data attributes are written above from axis names.
    if (m) {
      const name = m.dataset.map as AxisName;
      open.has(name) ? open.delete(name) : open.add(name);
      sig = '';
    }
    if (d && latest?.pad) {
      const name = d.dataset.detect as AxisName,
        key = latest.by[name]!;
      detect = { ...startDetect(latest.devs.find((v) => v.key === key)!.pad, name), key };
      sig = '';
    }
  });
  box.addEventListener('change', (e) => {
    if (!latest?.pad) return;
    // Either a select or the Flip checkbox; only the checkbox has a meaningful `checked`.
    const t = e.target as HTMLInputElement,
      { dev, ch, inv } = t.dataset,
      s = state.settings;
    // A row set to the main device stores nothing, so it keeps following the main device.
    if (dev) {
      const key = decodeURIComponent(t.value);
      s.chanPad = setChanPad(s.chanPad, dev as AxisName, key === latest.key ? '' : key);
      detect = null;
    } else if (ch || inv) {
      // Axis and Flip belong to the device that supplies this row's axis.
      const name = (ch ?? inv) as AxisName,
        key = latest.by[name]!,
        cur = axisFor(s, key, name);
      s.maps = withAxis(
        s.maps,
        key,
        name,
        ch ? { ...cur, axis: +t.value } : { ...cur, inv: t.checked },
      );
    }
    save();
  });

  // Detect ends on a big enough move (the axis is saved) or after 8 seconds. It watches the row's own device.
  const runDetect = (p: InputFrame, dt: number) => {
    if (!detect) return;
    // The card always adds the device key when it starts a Detect.
    const key = detect.key!,
      r = stepDetect(detect, p.rawBy[key] ?? [], dt),
      s = state.settings;
    if (r.axis !== null) {
      s.maps = withAxis(s.maps, key, detect.ch, { ...axisFor(s, key, detect.ch), axis: r.axis });
      save();
    }
    detect = r.detect;
    if (!detect) sig = '';
  };

  return {
    update(p: InputFrame, dt: number, drillId: DrillId) {
      latest = p;
      const axes = DRILLS[drillId].axes,
        mappable = mapRows(axes, p);
      detect = liveDetect(detect, mappable);
      sync(p, axes, mappable);
      if (detect) runDetect(p, dt);
      for (const [slot] of axes) {
        setBar($(`#lv-${slot}`, box), clamp(p[slot], -1, 1));
        $(`#lo-${slot}`, box).textContent = p[slot].toFixed(2);
      }
    },
  };
};
