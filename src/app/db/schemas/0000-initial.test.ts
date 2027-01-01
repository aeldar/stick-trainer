import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { first } from '../store.ts';
import { RANGES, dataV0 } from './0000-initial.ts';

const KEY = 'sticktrainer.v1';
const parse = (value: unknown) => v.parse(dataV0.schema, { [KEY]: value })[KEY];
const settings = (value: unknown) => parse({ settings: value }).settings;
const history = (value: unknown) => parse({ history: value }).history;

// What a released build stored must come out as it went in; `lost` is the store's own judgement of that.
const keptWhole = (value: unknown) => {
  const reading = first(dataV0).read(0, { [KEY]: value });
  assert.deepEqual(reading.lost, []);
  return reading.upgrade()[KEY];
};

const run = { t: 1764750000000, score: 812.5, aux: 'Path efficiency 87%' };

test('what the first release stored: a map per channel, few settings, runs with and without src', () => {
  const maps = { 'T.16000M (044f)': { x: 0, y: 1, z: 5, ix: true, iy: false, iz: true } };
  const runs = {
    acquire: [run, { ...run, src: 'mouse' }],
    twist: [{ ...run, src: 'stick' }],
    track: [{ t: 2, score: 0, aux: 'RMS error 31.4% of travel', src: 'stick' }],
    hold: [],
  };
  const stored = {
    settings: {
      padId: 'T.16000M (044f)',
      maps,
      dz: 0.035,
      expo: 0.35,
      size: 0.07,
      rounds: 25,
      duration: 45,
      gain: 2.2,
      speed: 1.3,
      mode: 'rate',
      shape: 'square',
      reach: 0.55,
      input: 'mouse',
    },
    history: runs,
  };
  const read = keptWhole(stored);
  assert.deepEqual(read.settings.maps, maps);
  assert.deepEqual(read.history, runs);
  assert.equal(read.settings.thrust, 2);
});
test('what the multi-device builds stored: chanPad per channel, and a numbered twin', () => {
  const chanPad = { y: 'T.16000M#2', z: 'TFRP Rudder' };
  const read = keptWhole({
    settings: { chanPad, maps: { 'T.16000M#2': { x: 0, y: 1, z: 2, ix: false } } },
    history: { coast: [run], spin: [run], flip: [run], orbit: [run], docking: [run] },
  });
  assert.deepEqual(read.settings.chanPad, chanPad);
});
test('what builds with named axes store, partly mapped', () => {
  const stored = {
    settings: {
      padId: null,
      maps: {
        stick: { leftRight: { axis: 3, inv: true }, strafe: { axis: 0, inv: false } },
        b: {},
      },
      chanPad: { yaw: 'pedals', forwardBack: 'throttle' },
    },
    history: {},
  };
  const read = keptWhole(stored);
  assert.deepEqual(read.settings.maps, stored.settings.maps);
  assert.deepEqual(read.settings.chanPad, stored.settings.chanPad);
});
test('a map that an old tab mixed up from both formats is read whole, in the stored order', () => {
  const maps = { s: { leftRight: { axis: 3, inv: true }, x: 1, ix: false } };
  const chanPad = { leftRight: 'B', x: 'A' };
  const read = keptWhole({ settings: { maps, chanPad } });
  assert.deepEqual(read.settings.maps, maps);
  assert.deepEqual(Object.keys(read.settings.chanPad), ['leftRight', 'x']);
});

test('both ends of every range are accepted, and nothing beyond them', () => {
  for (const [key, [min, max]] of Object.entries(RANGES)) {
    const fallback = Reflect.get(settings({}), key);
    for (const good of [min, max])
      assert.equal(
        Reflect.get(keptWhole({ settings: { [key]: good } }).settings, key),
        good,
        `${key} ${good}`,
      );
    for (const bad of [min - 0.001, max + 0.001, String(min), null])
      assert.equal(Reflect.get(settings({ [key]: bad }), key), fallback, `${key} ${bad}`);
  }
});
test('a wrong setting is replaced alone', () => {
  const bad = { padId: 5, mode: 'x', shape: 1, input: 'key', mouseMode: null, rounds: 1000 };
  assert.deepEqual(settings({ ...bad, dz: 0.1 }), { ...settings({}), dz: 0.1 });
});
test('unknown settings and drill ids are stripped', () => {
  assert.deepEqual(settings({ old: 1 }), settings({}));
  assert.deepEqual(history({ gone: [run], track: [run] }), { track: [run] });
});
test('bad map entries are dropped one by one', () => {
  const maps = {
    a: { x: 'no', y: 2, leftRight: { inv: true }, twist: { axis: 1 }, roll: 3 },
    b: null,
  };
  const chanPad = { x: 'A', y: 5, roll: 'B', twist: null };
  const read = settings({ maps, chanPad });
  assert.deepEqual(JSON.parse(JSON.stringify(read.maps)), {
    a: { y: 2, twist: { axis: 1, inv: false } },
  });
  assert.deepEqual(read.chanPad, { x: 'A' });
});
test('bad runs are dropped one by one; a wrong aux or src does not drop a run', () => {
  const runs = [
    run,
    { ...run, score: null },
    { score: 1 },
    null,
    { t: 3, score: 4 },
    { ...run, aux: 5, src: 'gamepad' },
  ];
  const read = history({ track: runs, hold: 'x' });
  assert.deepEqual(JSON.parse(JSON.stringify(read)), {
    track: [run, { t: 3, score: 4, aux: '' }, { ...run, aux: '' }],
  });
});
test('anything that is not an object gives the defaults', () => {
  const fresh = parse({});
  for (const bad of [null, 5, 'x', []]) {
    assert.deepEqual(parse(bad), fresh);
    assert.deepEqual(parse({ settings: bad, history: bad }), fresh);
  }
});
