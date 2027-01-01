import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { dataV0 } from '../schemas/0000-initial.ts';
import { dataV1 } from '../schemas/0001-named-axes.ts';
import { dataV2 } from '../schemas/0002-split-keys.ts';
import { first, next } from '../store.ts';
import { toNamedAxes } from './0001-named-axes.ts';
import { toSplitKeys } from './0002-split-keys.ts';

const KEY = 'sticktrainer.v1';
const versions = next(next(first(dataV0), dataV1, toNamedAxes), dataV2, toSplitKeys);
const entry = { axis: 3, inv: true };

// Every field of version 1 set to something other than its default.
const filled = {
  settings: {
    padId: 'Stick',
    maps: { Stick: { leftRight: entry, upDown: entry, forwardBack: entry } },
    chanPad: { twist: 'Pedals', yaw: 'Pedals', strafe: 'Throttle' },
    dz: 0.1,
    expo: 0.5,
    size: 0.2,
    rounds: 7,
    duration: 60,
    gain: 2,
    thrust: 3,
    turn: 18,
    reverse: 0.6,
    lateral: 0.6,
    settle: 0,
    settleSpeed: 0.5,
    speed: 1.5,
    mode: 'rate',
    shape: 'square',
    reach: 0.5,
    input: 'mouse',
    mouseMode: 'abs',
    mouseDecay: 0.5,
    mouseSens: 2,
  },
  history: {
    acquire: [{ t: 1, score: 500, aux: 'Path efficiency 90%' }],
    coast: [{ t: 2, score: 900, aux: 'Overshoots 1', src: 'mouse' }],
  },
};

test('every field moves to its own key, from either earlier version', () => {
  for (const version of [0, 1]) {
    const reading = versions.read(version, { [KEY]: filled });
    assert.deepEqual(reading.lost, [], `version ${version}`);
    assert.deepEqual(
      reading.upgrade(),
      { 'sticktrainer.settings': filled.settings, 'sticktrainer.history': filled.history },
      `version ${version}`,
    );
  }
});
test('the input is not mutated', () => {
  const data = v.parse(dataV1.schema, { [KEY]: filled });
  const before = structuredClone(data);
  toSplitKeys(data);
  assert.deepEqual(data, before);
});
