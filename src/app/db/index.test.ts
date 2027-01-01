import { afterEach, beforeEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { recordRun } from '../history.ts';
import { DEFAULTS } from '../settings.ts';
import { chanPadFor, remapped } from '../ui/axes.ts';
import { settingsHandlers } from '../ui/settings.ts';
import { STORE, VERSION_KEY, openSaved } from './index.ts';

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

// In-memory stand-in for localStorage; `held` shows everything stored.
const fakeStorage = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    held: () => Object.fromEntries(m),
  };
};
const run = { t: 1, score: 900, aux: 'Overshoots 1' };

test('a fresh visitor gets nothing written until they save', () => {
  const storage = fakeStorage();
  openSaved(storage);
  assert.deepEqual(storage.held(), {});
});
test('unversioned data is upgraded and numbered on open', () => {
  const storage = fakeStorage({ [STORE]: JSON.stringify({ settings: { dz: 0.1 } }) });
  const { data } = openSaved(storage);
  assert.equal(storage.held()[VERSION_KEY], '1');
  assert.deepEqual(JSON.parse(storage.held()[STORE]), data);
});
test('unreadable data is reset to defaults', () => {
  const storage = fakeStorage({ [STORE]: '{nope' });
  openSaved(storage);
  assert.deepEqual(JSON.parse(storage.held()[STORE]), { settings: DEFAULTS, history: {} });
});
test('one bad setting and one bad run are repaired, and only they are lost', () => {
  const storage = fakeStorage({
    [STORE]: JSON.stringify({
      settings: { dz: 7, rounds: 20 },
      history: { coast: [run, { t: 2 }] },
    }),
  });
  openSaved(storage);
  assert.deepEqual(JSON.parse(storage.held()[STORE]), {
    settings: { ...DEFAULTS, rounds: 20 },
    history: { coast: [run] },
  });
});
// A tab on a very old build writes channel keys and leaves the version number as it is.
test('channel keys written over version 1 keep the mappings', () => {
  const settings = {
    maps: { Stick: { x: 3, y: 4, z: 5, ix: true, iy: false, iz: false } },
    chanPad: { y: 'Throttle' },
  };
  const storage = fakeStorage({ [STORE]: JSON.stringify({ settings }), [VERSION_KEY]: '1' });
  const { data } = openSaved(storage);
  assert.deepEqual(data.settings.maps, {
    Stick: {
      leftRight: { axis: 3, inv: true },
      upDown: { axis: 4, inv: false },
      forwardBack: { axis: 4, inv: false },
      twist: { axis: 5, inv: false },
      yaw: { axis: 5, inv: false },
    },
  });
  assert.deepEqual(data.settings.chanPad, { upDown: 'Throttle', forwardBack: 'Throttle' });
  assert.deepEqual(JSON.parse(storage.held()[STORE]), data);
});
test('a failed upgrade keeps storage as it is, and saving does nothing', () => {
  const init = { [STORE]: JSON.stringify({ settings: { dz: 0.1 } }), [VERSION_KEY]: '"x"' };
  const storage = fakeStorage(init);
  const { data, save } = openSaved(storage);
  save(data);
  assert.deepEqual(storage.held(), init);
});
test('data of a newer build is reported to the caller and left alone', () => {
  const init = { [STORE]: JSON.stringify({ settings: { dz: 0.1 } }), [VERSION_KEY]: '2' };
  const storage = fakeStorage(init);
  const onOutdated = vi.fn();
  const { data, save } = openSaved(storage, onOutdated);
  save(data);
  assert.equal(onOutdated.mock.calls.length, 1);
  assert.equal(data.settings.dz, 0.1);
  assert.deepEqual(storage.held(), init);
});

// The number was first stored under this name, so browsers hold it.
const OLD_KEY = 'sticktrainer.version';
const saved = JSON.stringify({ settings: { ...DEFAULTS, dz: 0.1 }, history: {} });

test('the version number moves from its old key', () => {
  const storage = fakeStorage({ [STORE]: saved, [OLD_KEY]: '1' });
  openSaved(storage);
  // the new name is spelt out: it is what browsers will hold from now on
  assert.deepEqual(storage.held(), { [STORE]: saved, 'sticktrainer.schemaVersion': '1' });
});
test('a number under the old key still counts, so newer data stays protected', () => {
  const storage = fakeStorage({ [STORE]: saved, [OLD_KEY]: '2' });
  const onOutdated = vi.fn();
  const { data, save } = openSaved(storage, onOutdated);
  save(data);
  assert.equal(onOutdated.mock.calls.length, 1);
  assert.deepEqual(storage.held(), { [STORE]: saved, [VERSION_KEY]: '2' });
});
test('a leftover old key does not replace the new one', () => {
  const storage = fakeStorage({ [STORE]: saved, [VERSION_KEY]: '1', [OLD_KEY]: '0' });
  openSaved(storage);
  assert.deepEqual(storage.held(), { [STORE]: saved, [VERSION_KEY]: '1' });
});
test('the old key stays if the new one cannot be written', () => {
  const init = { [STORE]: saved, [OLD_KEY]: '1' };
  const full = {
    ...fakeStorage(init),
    setItem: () => {
      throw new Error('full');
    },
  };
  openSaved(full);
  assert.deepEqual(full.held(), init);
});

// The app changes one state object in place and saves all of it, so each kind of change has to come back whole.
test('every change the app makes to the state is saved and read back', () => {
  const storage = fakeStorage({
    [STORE]: JSON.stringify({ settings: { maps: { Stick: { x: 3 } }, chanPad: { y: 'B' } } }),
  });
  const { data: state, save } = openSaved(storage);
  const persist = () => save(state);
  const on = settingsHandlers(state, persist);
  const entry = { ...run, src: 'mouse' as const };
  const changes: (() => void)[] = [
    () => on.slider('dz', 0.1),
    () => on.preset('heavy'),
    () => on.choose('mode', 'rate'),
    () => on.choose('mouseMode', 'abs'),
    () => on.choose('shape', 'square'),
    // main.ts and ui/devices.ts assign these directly
    () => {
      state.settings.input = 'mouse';
      persist();
    },
    () => {
      state.settings.padId = 'Stick';
      persist();
    },
    // ui/axes.ts replaces the whole maps and chanPad objects
    () => {
      state.settings.maps = remapped(state.settings, 'Stick', 'strafe', { axis: 2 });
      persist();
    },
    () => {
      state.settings.chanPad = chanPadFor(state.settings, 'Stick', 'twist', 'Pedals');
      persist();
    },
    () => {
      state.settings.chanPad = chanPadFor(state.settings, 'Stick', 'twist', 'Stick');
      persist();
    },
    // main.ts replaces the history after a run and on reset
    () => {
      state.history = recordRun(state.history, 'coast', entry, -1).history;
      persist();
    },
    () => {
      state.history = {};
      persist();
    },
  ];
  changes.forEach((change, i) => {
    const before = structuredClone(state);
    change();
    assert.notDeepEqual(state, before, `change ${i} did nothing`);
    assert.deepEqual(openSaved(storage).data, state, `change ${i}`);
  });
  // a warning would mean a value did not fit the schema and was repaired
  assert.equal(vi.mocked(console.warn).mock.calls.length, 0);
});
