import { test } from 'vitest';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../settings.ts';
import { SLIDERS, areaView, settingsHandlers, settingsView } from './settings.ts';
import { templateText } from '../../../test/template-text.ts';

test('the mouse sliders exist and their defaults sit inside their range', () => {
  for (const k of ['mouseDecay', 'mouseSens'] as const) {
    const s = SLIDERS.find(([key]) => key === k);
    assert.ok(s, k);
    assert.ok(DEFAULTS[k] >= s[2] && DEFAULTS[k] <= s[3], k);
  }
});

const none = { slider: () => {}, preset: () => {}, choose: () => {} };
test('a slider gets min, max and step before its value, or the browser rounds the value', () => {
  const t = templateText(settingsView({ ...DEFAULTS, dz: 0.005 }, none));
  assert.match(
    t,
    /id="?st-dz"?[^>]*min="?0"? max="?0\.15"? step="?0\.005"?[^>]*\.value="?0\.005"?/,
  );
  assert.match(t, /id="?so-dz"?\s*>\s*0\.5%/);
});
test('the feel list shows the matching preset, or Custom', () => {
  assert.match(templateText(settingsView(DEFAULTS, none)), /value="?balanced"? \.selected="?true/);
  assert.match(
    templateText(settingsView({ ...DEFAULTS, thrust: 2.7 }, none)),
    /value="?custom"? \.selected="?true/,
  );
});
test('radius and shape are in Active area only', () => {
  assert.match(templateText(areaView(DEFAULTS, none)), /id="?st-reach/);
  assert.doesNotMatch(templateText(settingsView(DEFAULTS, none)), /id="?st-reach/);
});

test('each list marks the saved choice', () => {
  const s = { ...DEFAULTS, shape: 'square', mode: 'rate', mouseMode: 'abs' } as const;
  assert.match(templateText(areaView(s, none)), /value="?square"? \.selected="?true/);
  const t = templateText(settingsView(s, none));
  assert.match(t, /value="?rate"? \.selected="?true/);
  assert.match(t, /value="?abs"? \.selected="?true/);
});

// The handlers over a fresh copy of the defaults, counting how often a change is reported.
const handled = () => {
  const settings = { ...DEFAULTS };
  let changes = 0;
  const on = settingsHandlers({ settings }, () => changes++);
  return { settings, on, changes: () => changes };
};
test('choosing Custom by hand changes nothing', () => {
  const h = handled();
  h.on.preset('custom');
  assert.deepEqual(h.settings, DEFAULTS);
  assert.equal(h.changes(), 0);
});
test('a preset, a slider and a list choice are written and reported', () => {
  const h = handled();
  h.on.preset('heavy');
  assert.equal(h.settings.thrust, 1.4);
  h.on.slider('dz', 0.01);
  assert.equal(h.settings.dz, 0.01);
  h.on.choose('mode', 'rate');
  assert.equal(h.settings.mode, 'rate');
  assert.equal(h.changes(), 3);
});
