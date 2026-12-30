import { test } from 'vitest';
import assert from 'node:assert/strict';
import { DEFAULTS, STORE, load, save } from './settings.ts';
import type { StorageLike } from './settings.ts';
import type { Saved, Settings } from './types.ts';
import { presetFor } from './presets.ts';

// In-memory stand-in for localStorage.
const fakeStorage = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => m.set(k, v),
    m,
  };
};

test('missing storage gives defaults and empty history', () => {
  const db = load(null);
  assert.deepEqual(db.settings, DEFAULTS);
  assert.deepEqual(db.history, {});
});
test('corrupt JSON gives defaults', () => {
  assert.deepEqual(load(fakeStorage({ [STORE]: '{nope' })).settings, DEFAULTS);
});
test('saved values override defaults, the rest stay', () => {
  const db = load(
    fakeStorage({ [STORE]: JSON.stringify({ settings: { dz: 0.1 }, history: { track: [] } }) }),
  );
  assert.equal(db.settings.dz, 0.1);
  assert.equal(db.settings.reach, DEFAULTS.reach);
  assert.deepEqual(db.history, { track: [] });
});
test('a save from before lateral thrust loads 0.5 and still shows Balanced', () => {
  const old = { thrust: 2, turn: 12, reverse: 0.5 };
  const { settings } = load(fakeStorage({ [STORE]: JSON.stringify({ settings: old }) }));
  assert.equal(settings.lateral, 0.5);
  assert.equal(presetFor(settings), 'balanced');
});
test('a non-object maps value is reset', () => {
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { maps: 5 } }) }));
  assert.deepEqual(db.settings.maps, {});
});
test('load does not share the maps object with DEFAULTS', () => {
  load(null).settings.maps.a = {};
  assert.deepEqual(DEFAULTS.maps, {});
});
test('chanPad defaults to an empty object', () => {
  assert.deepEqual(load(null).settings.chanPad, {});
  assert.deepEqual(DEFAULTS.chanPad, {});
});
test('a saved chanPad keyed by axis name is kept', () => {
  const db = load(
    fakeStorage({ [STORE]: JSON.stringify({ settings: { chanPad: { upDown: 'B' } } }) }),
  );
  assert.deepEqual(db.settings.chanPad, { upDown: 'B' });
});
test('an old chanPad keyed by channel feeds every axis name that read that channel', () => {
  const db = load(
    fakeStorage({ [STORE]: JSON.stringify({ settings: { chanPad: { y: 'B', z: 'C' } } }) }),
  );
  assert.deepEqual(db.settings.chanPad, { upDown: 'B', forwardBack: 'B', twist: 'C', yaw: 'C' });
});
test('old per-channel maps convert to per-name entries, keeping axes and flips', () => {
  const old = { P: { x: 3, y: 4, z: 5, ix: true, iy: false, iz: true } };
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { maps: old } }) }));
  assert.deepEqual(db.settings.maps, {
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
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { maps } }) }));
  assert.deepEqual(db.settings.maps, maps);
});
test('a malformed chanPad is reset', () => {
  for (const bad of [5, 'x', [1], null, true]) {
    const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { chanPad: bad } }) }));
    assert.deepEqual(db.settings.chanPad, {}, JSON.stringify(bad));
  }
});
test('load does not share the chanPad object with DEFAULTS or between loads', () => {
  load(null).settings.chanPad.upDown = 'B';
  assert.deepEqual(DEFAULTS.chanPad, {});
  assert.deepEqual(load(null).settings.chanPad, {});
});
test('save writes JSON under the store key', () => {
  const s = fakeStorage(),
    db = { settings: { dz: 0.3 } as Settings, history: {} };
  save(db, s);
  assert.deepEqual(JSON.parse(s.m.get(STORE)!), db);
});
test('save survives a throwing or missing storage', () => {
  assert.doesNotThrow(() =>
    save(
      {} as Saved,
      {
        setItem() {
          throw new Error('quota');
        },
      } as unknown as StorageLike,
    ),
  );
  assert.doesNotThrow(() => save({} as Saved, null));
});
test('saved settings from before the mouse options load with their defaults', () => {
  const { settings } = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { dz: 0.1 } }) }));
  assert.deepEqual([settings.mouseMode, settings.mouseDecay, settings.mouseSens], ['rel', 1, 1]);
});
test('a save made before the move loads with the same values', () => {
  const history = { coast: [{ t: 1, score: 900, aux: 'Overshoots 1' }] };
  const maps = { stick: { leftRight: { axis: 3, inv: true } } };
  const saved = JSON.stringify({
    settings: { rounds: 5, shape: 'square', input: 'mouse', maps, chanPad: { yaw: 'pedals' } },
    history,
  });
  const db = load({ getItem: (k) => (k === 'sticktrainer.v1' ? saved : null), setItem() {} });
  assert.deepEqual(
    [db.settings.rounds, db.settings.shape, db.settings.input],
    [5, 'square', 'mouse'],
  );
  assert.deepEqual(db.settings.maps, maps);
  assert.deepEqual(db.settings.chanPad, { yaw: 'pedals' });
  assert.deepEqual(db.history, history);
});
