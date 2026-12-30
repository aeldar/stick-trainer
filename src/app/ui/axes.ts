// The "Live axes" card: one row per axis the selected drill reads, with its bar, and a Map panel (device, axis, Flip, Detect) per row.
import { html, nothing, render } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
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
import { barStyle } from './bar.ts';
import { $ } from './dom.ts';
import type { Detect } from '../input/gamepad.ts';
import type { AxisMap, AxisName, AxisPair, DrillId, InputFrame, Settings } from '../types.ts';
import styles from './axis.module.css';

// Mapping only means something for a real stick; the mouse and the keyboard demo have nothing to map.
export const mapRows = (axes: readonly AxisPair[], p: Pick<InputFrame, 'src'>) =>
  p.src === 'pad' ? axes.map(([, name]) => name) : [];

// Detect watches one row, so it must stop when that row is no longer shown.
export const liveDetect = <D extends Pick<Detect, 'ch'>>(
  detect: D | null,
  rows: readonly AxisName[],
) => (detect && rows.includes(detect.ch) ? detect : null);

// A row set to the main device stores nothing, so it keeps following the main device.
export const chanPadFor = (
  s: Pick<Settings, 'chanPad'>,
  main: string | null,
  name: AxisName,
  key: string,
) => setChanPad(s.chanPad, name, key === main ? '' : key);

// Axis and Flip belong to the device that supplies the row, so only its entry changes.
export const remapped = (
  s: Pick<Settings, 'maps'>,
  dev: string,
  name: AxisName,
  change: Partial<AxisMap>,
) => withAxis(s.maps, dev, name, { ...axisFor(s, dev, name), ...change });

export interface AxisHandlers {
  map: (name: AxisName) => void;
  detect: (name: AxisName) => void;
  device: (name: AxisName, key: string) => void;
  axis: (name: AxisName, index: number) => void;
  flip: (name: AxisName, inv: boolean) => void;
}

interface AxesModel {
  p: InputFrame;
  axes: readonly AxisPair[];
  open: ReadonlySet<AxisName>;
  detecting: AxisName | null;
  settings: Pick<Settings, 'maps'>;
  on: AxisHandlers;
}

const KEYBOARD_NOTE = html`<p class="note">
  Keyboard demo: arrows for left/right (strafe) and up/down (thrust), <kbd>Q</kbd> and <kbd>E</kbd>
  for twist or yaw.
</p>`;

// live() on the lists and the checkbox because the visitor changes them too: they must follow the settings.
// https://lit.dev/docs/templates/directives/#live
const panelView = ({ p, detecting, settings, on }: AxesModel, name: AxisName) => {
  // A panel is only drawn for a row of a connected stick, so the row has a device.
  const key = p.by[name]!,
    count = p.devs.find((d) => d.key === key)!.pad.axes.length,
    { axis, inv } = axisFor(settings, key, name),
    // A saved axis this stick lacks shows as the first one. Selecting none would make live() rewrite the list every frame.
    chosen = axis < count ? axis : 0,
    label = AXES[name].label;
  // Each row names the device it really uses; a saved choice that is not connected shows the main device and is kept for when it returns.
  const devices = () =>
    html`<select
      class=${styles.dev}
      aria-label="${label} device"
      @change=${(e: Event) => on.device(name, (e.target as HTMLSelectElement).value)}
    >
      ${p.devs.map(
        (d) =>
          html`<option value=${d.key} .selected=${live(d.key === key)}>
            ${deviceLabel(d, 30)}
          </option>`,
      )}
    </select>`;
  return html`<div class=${styles.map}>
    ${p.devs.length > 1 ? devices() : nothing}
    <select
      aria-label="${label} axis"
      @change=${(e: Event) => on.axis(name, +(e.target as HTMLSelectElement).value)}
    >
      ${Array.from(
        { length: count },
        (_, k) => html`<option value=${k} .selected=${live(k === chosen)}>Axis ${k}</option>`,
      )}
    </select>
    <label class="row" style="gap:4px"
      ><input
        type="checkbox"
        .checked=${live(inv)}
        @change=${(e: Event) => on.flip(name, (e.target as HTMLInputElement).checked)}
      />Flip</label
    >
    <button class="btn small" type="button" @click=${() => on.detect(name)}>
      ${detecting === name ? 'Move axis...' : 'Detect'}
    </button>
  </div>`;
};

// The whole card from plain data, so tests can read it without a DOM.
export const axesView = (m: AxesModel) => {
  const { p, axes, open, on } = m,
    mappable = mapRows(axes, p);
  return [
    axes.map(([slot, name]) => {
      const can = mappable.includes(name),
        shown = can && open.has(name);
      const button = () =>
        html`<button
          class="btn small"
          type="button"
          aria-expanded=${shown}
          @click=${() => on.map(name)}
        >
          Map
        </button>`;
      return html`<div class="${styles.axis} ${styles.live}">
          <span>${AXES[name].label}</span>
          <div class=${styles.bar}>
            <i style=${barStyle(clamp(p[slot], -1, 1))}></i>
          </div>
          <output>${p[slot].toFixed(2)}</output>
          ${can ? button() : nothing}
        </div>
        ${shown ? panelView(m, name) : nothing}`;
    }),
    p.src === 'key' ? KEYBOARD_NOTE : nothing,
  ];
};

export const mountAxes = (state: { settings: Settings }, save: () => void) => {
  const box = $('#live');
  // Names whose Map panel is open.
  const open = new Set<AxisName>();
  let detect: Detect | null = null,
    latest: InputFrame | null = null;

  const remap = (name: AxisName, change: Partial<AxisMap>) => {
    if (!latest?.pad) return;
    const s = state.settings;
    s.maps = remapped(s, latest.by[name]!, name, change);
    save();
  };

  // `latest` is the frame the rows were last drawn from, so a row's name always finds its device in it.
  const on: AxisHandlers = {
    map: (name) => {
      if (!open.delete(name)) open.add(name);
    },
    detect: (name) => {
      if (!latest?.pad) return;
      const key = latest.by[name]!;
      detect = { ...startDetect(latest.devs.find((v) => v.key === key)!.pad, name), key };
    },
    device: (name, key) => {
      if (!latest?.pad) return;
      const s = state.settings;
      s.chanPad = chanPadFor(s, latest.key, name, key);
      detect = null;
      save();
    },
    axis: (name, index) => remap(name, { axis: index }),
    flip: (name, inv) => remap(name, { inv }),
  };

  // Detect ends on a big enough move (the axis is saved) or after 8 seconds. It watches the row's own device.
  const runDetect = (p: InputFrame, dt: number) => {
    if (!detect) return;
    // The card always adds the device key when it starts a Detect.
    const key = detect.key!,
      r = stepDetect(detect, p.rawBy[key] ?? [], dt),
      s = state.settings;
    if (r.axis !== null) {
      s.maps = remapped(s, key, detect.ch, { axis: r.axis });
      save();
    }
    detect = r.detect;
  };

  return {
    // Runs every frame: lit-html touches only what changed, so an open dropdown stays open.
    update(p: InputFrame, dt: number, drillId: DrillId) {
      latest = p;
      const axes = DRILLS[drillId].axes;
      detect = liveDetect(detect, mapRows(axes, p));
      if (detect) runDetect(p, dt);
      const detecting = detect?.ch ?? null;
      render(axesView({ p, axes, open, detecting, settings: state.settings, on }), box);
    },
  };
};
