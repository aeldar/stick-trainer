import { test } from 'vitest';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../settings.ts';
import { SLIDERS, areaView, settingsView } from './settings.ts';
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
