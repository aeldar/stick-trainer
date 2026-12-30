import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PRESETS, applyPreset, presetFor } from './presets.ts';
import { DEFAULTS } from './settings.ts';
import { SLIDERS } from './ui/settings.ts';
import type { Settings } from './types.ts';

const KEYS = ['thrust', 'turn', 'reverse', 'lateral'] as const;

test('applyPreset sets the four handling values and leaves the rest alone', () => {
  const base = { ...DEFAULTS, dz: 0.1, gain: 2 };
  const next = applyPreset(base, 'heavy');
  assert.deepEqual(
    KEYS.map((k) => next[k]),
    [1.4, 8, 0.4, 0.4],
  );
  for (const k of (Object.keys(base) as (keyof Settings)[]).filter(
    (k) => !(KEYS as readonly string[]).includes(k),
  ))
    assert.equal(next[k], base[k], k);
});
test('applyPreset does not mutate its input', () => {
  const base = { ...DEFAULTS };
  applyPreset(base, 'nimble');
  assert.deepEqual(base, DEFAULTS);
});
test('presetFor finds each preset from its own values', () => {
  for (const { id } of PRESETS) assert.equal(presetFor(applyPreset(DEFAULTS, id)), id);
});
test('presetFor says custom when the four values match no preset', () => {
  assert.equal(presetFor({ ...DEFAULTS, thrust: 2.1 }), 'custom');
  assert.equal(presetFor({ ...DEFAULTS, turn: 12.5 }), 'custom');
  assert.equal(presetFor({ ...DEFAULTS, reverse: 0.55 }), 'custom');
  assert.equal(presetFor({ ...DEFAULTS, lateral: 0.55 }), 'custom');
});
test('the default settings are the balanced preset', () => {
  assert.equal(presetFor(DEFAULTS), 'balanced');
});
test('presets run from nimble to sluggish: less thrust, slower turn, weaker reverse and strafe', () => {
  assert.deepEqual(
    PRESETS.map((p) => p.id),
    ['nimble', 'balanced', 'heavy', 'sluggish'],
  );
  for (const k of KEYS) {
    const v = PRESETS.map((p) => p[k]);
    assert.deepEqual(
      v,
      [...v].sort((a, b) => b - a),
      k,
    );
    assert.equal(new Set(v).size, v.length, `${k} values are distinct`);
  }
});
test('every preset value is reachable with its slider', () => {
  for (const k of KEYS) {
    const [, , lo, hi, step] = SLIDERS.find((s) => s[0] === k)!;
    for (const p of PRESETS) {
      assert.ok(p[k] >= lo && p[k] <= hi, `${p.id} ${k} is outside ${lo}..${hi}`);
      const steps = (p[k] - lo) / step;
      assert.ok(
        Math.abs(steps - Math.round(steps)) < 1e-9,
        `${p.id} ${k} is not on the ${step} step`,
      );
    }
  }
});
