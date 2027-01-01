import { afterEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { DEFAULTS, dataV1 } from '../schemas/0001-named-axes.ts';
import { dataV0 } from '../schemas/0000-initial.ts';
import { first, next, openStore } from '../store.ts';
import type { Failure } from '../store.ts';
import { toNamedAxes } from './0001-named-axes.ts';

afterEach(() => vi.restoreAllMocks());

const KEY = 'sticktrainer.v1';
const versions = next(first(dataV0), dataV1, toNamedAxes);
// Throws if the migration result does not fit version 1.
const upgrade = (value: unknown) => {
  const reading = versions.read(0, { [KEY]: value });
  assert.deepEqual(reading.lost, []);
  return reading.upgrade()[KEY];
};
const entry = (axis: number, inv = false) => ({ axis, inv });

// Every field of version 0 set to something other than its default.
const filled = {
  settings: {
    padId: 'Stick',
    maps: { Stick: { x: 3, y: 4, z: 5, ix: true, iy: false, iz: true } },
    chanPad: { x: 'Stick', y: 'Throttle', z: 'Pedals' },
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

test('every field is carried over, and maps and chanPad are keyed by axis name', () => {
  assert.deepEqual(upgrade(filled), {
    settings: {
      ...filled.settings,
      maps: {
        Stick: {
          leftRight: entry(3, true),
          upDown: entry(4),
          forwardBack: entry(4),
          twist: entry(5, true),
          yaw: entry(5, true),
        },
      },
      chanPad: {
        leftRight: 'Stick',
        upDown: 'Throttle',
        forwardBack: 'Throttle',
        twist: 'Pedals',
        yaw: 'Pedals',
      },
    },
    history: filled.history,
  });
});
test('maps already keyed by axis name stay', () => {
  const settings = {
    maps: { s: { twist: entry(5, true), strafe: entry(1) } },
    chanPad: { upDown: 'B' },
  };
  const result = upgrade({ settings }).settings;
  assert.deepEqual(result.maps, settings.maps);
  assert.deepEqual(result.chanPad, settings.chanPad);
});
test('partial and empty channel maps', () => {
  const maps = { a: { y: 2 }, b: { ix: true }, c: {} };
  assert.deepEqual(upgrade({ settings: { maps } }).settings.maps, {
    a: { upDown: entry(2), forwardBack: entry(2) },
    b: {},
    c: {},
  });
});
// As before this migration: channel numbers decide the format, and the later of two chanPad keys wins.
test('a mix of both formats still fits version 1', () => {
  const maps = {
    a: { strafe: entry(1), x: 2 },
    b: { twist: entry(5), iz: true },
  };
  const chanPad = { leftRight: 'B', x: 'A' };
  const result = upgrade({ settings: { maps, chanPad } }).settings;
  assert.deepEqual(result.maps, { a: { leftRight: entry(2) }, b: { twist: entry(5) } });
  assert.deepEqual(result.chanPad, { leftRight: 'A' });
});
test('the input is not mutated', () => {
  const data = v.parse(dataV0.schema, { [KEY]: filled });
  const before = structuredClone(data);
  toNamedAxes(data);
  assert.deepEqual(data, before);
});

// The store as the app will open it, over text as a first-release browser holds it.
test('stored data without a version number upgrades with nothing asked and nothing lost', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const held = new Map([[KEY, JSON.stringify(filled)]]);
  const asked: Failure[] = [];
  const open = () =>
    openStore(
      {
        getItem: (k) => held.get(k) ?? null,
        setItem: (k, text) => void held.set(k, text),
        removeItem: (k) => void held.delete(k),
      },
      {
        versionKey: 'sticktrainer.schemaVersion',
        versions,
        onFailure: (failure) => (asked.push(failure), 'keep'),
      },
    );
  const { data } = open();
  assert.equal(held.get('sticktrainer.schemaVersion'), '1');
  assert.deepEqual(JSON.parse(held.get(KEY)!), data[KEY]);
  assert.deepEqual(open().data, data);
  assert.deepEqual(asked, []);
  assert.deepEqual(DEFAULTS.maps, {});
});
