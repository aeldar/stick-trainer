import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { NAMES } from '../../axes.ts';
import { NO_SPEED_LIMIT } from '../../drills/coast.ts';
import { DRILLS } from '../../drills/index.ts';
import { PRESETS } from '../../presets.ts';
import { SLIDERS } from '../../ui/settings.ts';
import type { AxisName, DrillId, InputKind, Shape } from '../../types.ts';
import { DEFAULTS, RANGES, dataV1 } from './0001-named-axes.ts';
import type { RunEntry, RunHistory, Settings } from './0001-named-axes.ts';

const KEY = 'sticktrainer.v1';
const parse = (value: unknown) => v.parse(dataV1.schema, { [KEY]: value })[KEY];

test('the defaults are the values the app has always started with', () => {
  assert.deepEqual(DEFAULTS, {
    padId: null,
    maps: {},
    chanPad: {},
    dz: 0.02,
    expo: 0,
    size: 0.12,
    rounds: 10,
    duration: 30,
    gain: 1.6,
    thrust: 2,
    turn: 12,
    reverse: 0.5,
    lateral: 0.5,
    settle: 1,
    settleSpeed: 2,
    speed: 1,
    mode: 'abs',
    shape: 'circle',
    reach: 0.8,
    input: 'stick',
    mouseMode: 'rel',
    mouseDecay: 1,
    mouseSens: 1,
  });
  assert.deepEqual(parse({}), { settings: DEFAULTS, history: {} });
});
test('the channel keys of the first format are read as axis names', () => {
  const read = parse({ settings: { maps: { a: { x: 1 } }, chanPad: { x: 'A' } } });
  assert.deepEqual(read.settings.maps, { a: { leftRight: { axis: 1, inv: false } } });
  assert.deepEqual(read.settings.chanPad, { leftRight: 'A' });
});

// The schema cannot import the app, so these keep the two from drifting apart.
test('every axis name of the app can be saved', () => {
  const entries = Object.fromEntries(NAMES.map((n) => [n, { axis: 1, inv: true }]));
  const chanPad = Object.fromEntries(NAMES.map((n) => [n, 'pad']));
  const { settings } = parse({ settings: { maps: { a: entries }, chanPad } });
  assert.deepEqual(settings.maps, { a: entries });
  assert.deepEqual(settings.chanPad, chanPad);
});
test('every drill of the app can keep its history', () => {
  const history = Object.fromEntries(
    Object.keys(DRILLS).map((id) => [id, [{ t: 1, score: 2, aux: '' }]]),
  );
  assert.deepEqual(parse({ history }).history, history);
});
test('every slider takes its ends from RANGES, and every range has a slider', () => {
  assert.deepEqual(SLIDERS.map(([key]) => key).toSorted(), Object.keys(RANGES).toSorted());
  for (const [key, , min, max] of SLIDERS) assert.deepEqual([min, max], RANGES[key], key);
  assert.equal(RANGES.settleSpeed[1], NO_SPEED_LIMIT);
});
test('every preset can be saved', () => {
  for (const { id: _, label: __, ...handling } of PRESETS)
    assert.deepEqual(parse({ settings: handling }).settings, { ...DEFAULTS, ...handling });
});

// `pnpm check` fails if the types inferred from the schema drift from the app's own.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
test('types: inferred types match the app', () => {
  const same: [
    Same<keyof RunHistory, DrillId>,
    Same<keyof Settings['chanPad'], AxisName>,
    Same<keyof Settings['maps'][string], AxisName>,
    Same<Settings['shape'], Shape>,
    Same<Settings['input'], InputKind>,
    Same<RunEntry['src'], InputKind | undefined>,
  ] = [true, true, true, true, true, true];
  assert.ok(same.every(Boolean));
});
