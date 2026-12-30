import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../settings.js';
import { SLIDERS } from './settings.js';

test('the mouse sliders exist and their defaults sit inside their range', () => {
  for (const k of ['mouseDecay', 'mouseSens']) {
    const s = SLIDERS.find(([key]) => key === k);
    assert.ok(s, k);
    assert.ok(DEFAULTS[k] >= s[2] && DEFAULTS[k] <= s[3], k);
  }
});
