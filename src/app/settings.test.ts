import { afterEach, beforeEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { openSaved } from './db/index.ts';
import type { StorageLike } from './db/store.ts';
import { DEFAULTS } from './settings.ts';
import { presetFor } from './presets.ts';

// Bad data is reported on the console, which is expected here and would only be noise.
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

// What released builds wrote before the data had two keys.
const STORE = 'sticktrainer.v1';
// In-memory stand-in for localStorage.
const fakeStorage = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
};
// The state the app starts with, over what an unversioned build left in storage.
const load = (saved?: unknown) =>
  openSaved(fakeStorage(saved === undefined ? {} : { [STORE]: JSON.stringify(saved) })).data;

test('missing storage gives defaults and empty history', () => {
  const db = openSaved(null).data;
  assert.deepEqual(db.settings, DEFAULTS);
  assert.deepEqual(db.history, {});
});
test('corrupt JSON gives defaults', () => {
  assert.deepEqual(openSaved(fakeStorage({ [STORE]: '{nope' })).data.settings, DEFAULTS);
});
test('saved values override defaults, the rest stay', () => {
  const db = load({ settings: { dz: 0.1 }, history: { track: [] } });
  assert.equal(db.settings.dz, 0.1);
  assert.equal(db.settings.reach, DEFAULTS.reach);
  assert.deepEqual(db.history, { track: [] });
});
test('a save from before lateral thrust loads 0.5 and still shows Balanced', () => {
  const { settings } = load({ settings: { thrust: 2, turn: 12, reverse: 0.5 } });
  assert.equal(settings.lateral, 0.5);
  assert.equal(presetFor(settings), 'balanced');
});
test('a non-object maps value is reset', () => {
  assert.deepEqual(load({ settings: { maps: 5 } }).settings.maps, {});
});
test('load does not share the maps object with DEFAULTS', () => {
  load().settings.maps.a = {};
  assert.deepEqual(DEFAULTS.maps, {});
});
test('chanPad defaults to an empty object', () => {
  assert.deepEqual(load().settings.chanPad, {});
  assert.deepEqual(DEFAULTS.chanPad, {});
});
test('a saved chanPad keyed by axis name is kept', () => {
  const db = load({ settings: { chanPad: { upDown: 'B' } } });
  assert.deepEqual(db.settings.chanPad, { upDown: 'B' });
});
test('an old chanPad keyed by channel feeds every axis name that read that channel', () => {
  const db = load({ settings: { chanPad: { y: 'B', z: 'C' } } });
  assert.deepEqual(db.settings.chanPad, { upDown: 'B', forwardBack: 'B', twist: 'C', yaw: 'C' });
});
test('old per-channel maps convert to per-name entries, keeping axes and flips', () => {
  const maps = { P: { x: 3, y: 4, z: 5, ix: true, iy: false, iz: true } };
  assert.deepEqual(load({ settings: { maps } }).settings.maps, {
    P: {
      leftRight: { axis: 3, inv: true },
      upDown: { axis: 4, inv: false },
      forwardBack: { axis: 4, inv: false },
      twist: { axis: 5, inv: true },
      yaw: { axis: 5, inv: true },
    },
  });
});
test('maps already keyed by axis name are left as they are', () => {
  const maps = { P: { twist: { axis: 5, inv: false } } };
  assert.deepEqual(load({ settings: { maps } }).settings.maps, maps);
});
test('a malformed chanPad is reset', () => {
  for (const bad of [5, 'x', [1], null, true]) {
    const db = load({ settings: { chanPad: bad } });
    assert.deepEqual(db.settings.chanPad, {}, JSON.stringify(bad));
  }
});
test('load does not share the chanPad object with DEFAULTS or between loads', () => {
  load().settings.chanPad.upDown = 'B';
  assert.deepEqual(DEFAULTS.chanPad, {});
  assert.deepEqual(load().settings.chanPad, {});
});
test('save writes JSON under one key each', () => {
  const s = fakeStorage();
  const { data, save } = openSaved(s);
  const db = { ...data, settings: { ...data.settings, dz: 0.03 } };
  save(db);
  assert.deepEqual(JSON.parse(s.m.get('sticktrainer.settings')!), db.settings);
  assert.deepEqual(JSON.parse(s.m.get('sticktrainer.history')!), db.history);
});
test('save survives a throwing or missing storage', () => {
  const full: StorageLike = {
    ...fakeStorage(),
    setItem() {
      throw new Error('quota');
    },
  };
  for (const storage of [full, null]) {
    const { data, save } = openSaved(storage);
    assert.doesNotThrow(() => save(data));
  }
});
test('saved settings from before the mouse options load with their defaults', () => {
  const { settings } = load({ settings: { dz: 0.1 } });
  assert.deepEqual([settings.mouseMode, settings.mouseDecay, settings.mouseSens], ['rel', 1, 1]);
});
test('a save made before the move loads with the same values', () => {
  const history = { coast: [{ t: 1, score: 900, aux: 'Overshoots 1' }] };
  const maps = { stick: { leftRight: { axis: 3, inv: true } } };
  const saved = JSON.stringify({
    settings: { rounds: 5, shape: 'square', input: 'mouse', maps, chanPad: { yaw: 'pedals' } },
    history,
  });
  const db = openSaved(fakeStorage({ 'sticktrainer.v1': saved })).data;
  assert.deepEqual(
    [db.settings.rounds, db.settings.shape, db.settings.input],
    [5, 'square', 'mouse'],
  );
  assert.deepEqual(db.settings.maps, maps);
  assert.deepEqual(db.settings.chanPad, { yaw: 'pedals' });
  assert.deepEqual(db.history, history);
});
