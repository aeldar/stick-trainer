import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, STORE, load, save } from '../js/settings.js';

// In-memory stand-in for localStorage.
const fakeStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m };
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
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { dz: 0.1 }, history: { track: [] } }) }));
  assert.equal(db.settings.dz, 0.1);
  assert.equal(db.settings.reach, DEFAULTS.reach);
  assert.deepEqual(db.history, { track: [] });
});
test('a non-object maps value is reset', () => {
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { maps: 5 } }) }));
  assert.deepEqual(db.settings.maps, {});
});
test('load does not share the maps object with DEFAULTS', () => {
  load(null).settings.maps.a = 1;
  assert.deepEqual(DEFAULTS.maps, {});
});
test('chanPad defaults to an empty object', () => {
  assert.deepEqual(load(null).settings.chanPad, {});
  assert.deepEqual(DEFAULTS.chanPad, {});
});
test('a saved chanPad is kept', () => {
  const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { chanPad: { y: 'B' } } }) }));
  assert.deepEqual(db.settings.chanPad, { y: 'B' });
});
test('a malformed chanPad is reset', () => {
  for (const bad of [5, 'x', [1], null, true]) {
    const db = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { chanPad: bad } }) }));
    assert.deepEqual(db.settings.chanPad, {}, JSON.stringify(bad));
  }
});
test('load does not share the chanPad object with DEFAULTS or between loads', () => {
  load(null).settings.chanPad.y = 'B';
  assert.deepEqual(DEFAULTS.chanPad, {});
  assert.deepEqual(load(null).settings.chanPad, {});
});
test('save writes JSON under the store key', () => {
  const s = fakeStorage(), db = { settings: { dz: 0.3 }, history: {} };
  save(db, s);
  assert.deepEqual(JSON.parse(s.m.get(STORE)), db);
});
test('save survives a throwing or missing storage', () => {
  assert.doesNotThrow(() => save({}, { setItem() { throw new Error('quota'); } }));
  assert.doesNotThrow(() => save({}, null));
});
test('saved settings from before the mouse options load with their defaults', () => {
  const { settings } = load(fakeStorage({ [STORE]: JSON.stringify({ settings: { dz: 0.1 } }) }));
  assert.deepEqual([settings.mouseMode, settings.mouseDecay, settings.mouseSens], ['rel', 1, 1]);
});
