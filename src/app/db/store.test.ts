import { afterEach, beforeEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { list, number, object, withDefault } from './fields.ts';
import type { Field } from './fields.ts';
import { first, next, openStore } from './store.ts';
import type { Decision, Failure, StorageLike, Versions } from './store.ts';

// Warnings are part of the contract, and must not clutter the test output.
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());
const warnings = () => vi.mocked(console.warn).mock.calls.map((call) => call.join(' '));

type Held = Readonly<Record<string, string>>;
interface Fails {
  readonly get?: (key: string) => boolean;
  readonly set?: (key: string, text: string) => boolean;
  readonly remove?: (key: string) => boolean;
}
// In-memory stand-in for localStorage; `fails` makes chosen calls throw like a full or blocked one.
const fakeStorage = (init: Held = {}, fails: Fails = {}) => {
  const m = new Map(Object.entries(init));
  const log: string[] = [];
  return {
    getItem: (k: string) => {
      if (fails.get?.(k)) throw new Error('blocked');
      return m.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (fails.set?.(k, v)) throw new Error('quota');
      log.push(`set ${k}`);
      m.set(k, v);
    },
    removeItem: (k: string) => {
      if (fails.remove?.(k)) throw new Error('blocked');
      log.push(`remove ${k}`);
      m.delete(k);
    },
    all: () => Object.fromEntries(m),
    m,
    log,
  };
};

const field = (data: unknown, k: string): unknown =>
  typeof data === 'object' && data !== null ? Reflect.get(data, k) : undefined;
const boom = (): never => {
  throw new Error('boom');
};

// A schema from a plain function, for what fields alone cannot do.
const custom = <T>(parse: (data: unknown) => T): Field<T> =>
  withDefault(v.pipe(v.unknown(), v.transform(parse)), parse({}));

// Toy data: version 0 keeps the runs inside `app`, version 1 gives them a key, version 2 joins them back.
const runs = list(number());
const joined = object({ app: object({ size: number(1), runs }) });
const split = object({ app: object({ size: number(1) }), runs });
type Joined = v.InferOutput<typeof joined.schema>;
type Split = v.InferOutput<typeof split.schema>;
const toSplit = ({ app }: Joined): Split => ({ app: { size: app.size }, runs: app.runs });
const toJoined = ({ app, runs }: Split): Joined => ({ app: { size: app.size, runs } });
const V0 = first(joined);
const V1 = next(V0, split, toSplit);
const V2 = next(V1, joined, toJoined);
// Version 1, but with the given step from version 0.
const via = (migrate: (old: Joined) => Split) => next(V0, split, migrate);

const fresh: Split = { app: { size: 1 }, runs: [] };
const old: Held = { app: '{"size":4,"runs":[1,2]}' };
const current: Held = { app: '{"size":4}', runs: '[1,2]', ver: '1' };
const other: Split = { app: { size: 9 }, runs: [9] };
const saved: Held = { app: '{"size":9}', runs: '[9]', ver: '1' };

const open = <T extends object = Split>(
  storage: StorageLike | null,
  versions: Versions<T>,
  onFailure?: (failure: Failure) => Decision,
) => openStore(storage, { versionKey: 'ver', versions, onFailure });

// Opens, checks the data, then checks that nothing was or can be written.
const expectKept = <T extends object>(
  init: Held,
  versions: Versions<T>,
  data: T,
  onFailure?: (failure: Failure) => Decision,
) => {
  const s = fakeStorage(init);
  const store = open(s, versions, onFailure);
  assert.deepEqual(store.data, data);
  store.save(data);
  assert.deepEqual(s.all(), init);
  assert.deepEqual(s.log, []);
};
const expectWritten = (
  init: Held,
  versions: Versions<Split>,
  data: Split,
  held: Held,
  onFailure?: (failure: Failure) => Decision,
) => {
  const s = fakeStorage(init);
  const store = open(s, versions, onFailure);
  assert.deepEqual(store.data, data);
  assert.deepEqual(s.all(), held);
  store.save(other);
  assert.deepEqual(s.all(), saved);
};

test('a fresh visitor gets defaults and no writes, then can save and reopen', () => {
  const s = fakeStorage();
  // fresh data is the latest parse of {}, not a migrated one
  const store = open(s, via(boom));
  assert.deepEqual(store.data, fresh);
  assert.deepEqual(s.log, []);
  store.save(other);
  assert.deepEqual(s.all(), saved);
  assert.deepEqual(open(s, via(boom)).data, other);
  assert.deepEqual(warnings(), []);
});
test('current data is read as it is and not rewritten; a missing key gets its default', () => {
  for (const init of [current, { app: '{"size":4}', ver: '1' }]) {
    const s = fakeStorage(init);
    assert.equal(open(s, V1).data.app.size, 4);
    assert.deepEqual(s.log, []);
  }
  assert.deepEqual(warnings(), []);
});
test('data without a version is split into two keys, new keys first and the version last', () => {
  const s = fakeStorage(old);
  assert.deepEqual(open(s, V1).data, { app: { size: 4 }, runs: [1, 2] });
  assert.deepEqual(s.all(), current);
  assert.deepEqual(s.log, ['set runs', 'set app', 'set ver']);
});
test('a join moves the data back and removes the key that is gone, after the version', () => {
  const s = fakeStorage(current);
  assert.deepEqual(open(s, V2).data, { app: { size: 4, runs: [1, 2] } });
  assert.deepEqual(s.all(), { app: '{"size":4,"runs":[1,2]}', ver: '2' });
  assert.deepEqual(s.log, ['set app', 'set ver', 'remove runs']);
});
test('a join cut short right after the version write loses nothing, also under repair', () => {
  // what is stored after each write, as a tab closed there would leave it
  const s = fakeStorage(current);
  const states: Held[] = [];
  open(
    {
      ...s,
      setItem: (k, v) => (s.setItem(k, v), void states.push(s.all())),
      removeItem: (k) => (s.removeItem(k), void states.push(s.all())),
    },
    V2,
  );
  const done = { app: '{"size":4,"runs":[1,2]}', ver: '2' };
  assert.deepEqual(states[1], { ...done, runs: '[1,2]' });
  const data = { app: { size: 4, runs: [1, 2] } };
  expectKept({ ...done, runs: '[1,2]' }, V2, data);
  for (const state of states) {
    const left = fakeStorage(state);
    assert.deepEqual(open(left, V2, () => 'repair').data, data);
    assert.deepEqual(left.all(), done);
  }
});
test('a late visitor goes through every version', () => {
  const s = fakeStorage(old);
  assert.deepEqual(open(s, V2).data, { app: { size: 4, runs: [1, 2] } });
  assert.deepEqual(s.all(), { app: '{"size":4,"runs":[1,2]}', ver: '2' });
});
test('data is parsed by its own version, then migrated one version at a time', () => {
  const seen: string[] = [];
  const spy =
    <A, B>(name: string, f: (a: A) => B) =>
    (a: A): B => (seen.push(name), f(a));
  const spied = <T>(name: string, schema: Field<T>) =>
    custom(spy(name, (d: unknown) => v.parse(schema.schema, d)));
  const a = first(spied('parse 0', joined));
  const b = next(a, spied('parse 1', split), spy('to 1', toSplit));
  const c = next(b, spied('parse 2', joined), spy('to 2', toJoined));
  seen.length = 0; // building the chain parses {} to learn the keys
  open(fakeStorage(current), c);
  assert.deepEqual(seen, ['parse 2', 'parse 1', 'to 2', 'parse 2']);
  assert.equal(c.latest, 2);
});

const unreadable: Held = { app: '{nope', runs: '[1]', ver: '1' };
test('unreadable text: keep, reset, and repair which means keep', () => {
  const data: Split = { app: { size: 1 }, runs: [1] };
  for (const decision of [undefined, 'keep', 'repair'] as const)
    expectKept(unreadable, V1, data, decision && (() => decision));
  const held = { app: '{"size":1}', runs: '[1]', ver: '1' };
  expectWritten(unreadable, V1, data, held, () => 'reset');
});

// Both keys lose something: `size` is not a number, and one run is not either.
const invalid: Held = { app: '{"size":"x"}', runs: '[2,"x"]', ver: '1' };
test('invalid data: keep, reset the key, or repair it', () => {
  const repaired: Split = { app: { size: 1 }, runs: [2] };
  expectKept(invalid, V1, repaired);
  expectKept(invalid, V1, repaired, () => 'keep');
  const held = { app: '{"size":1}', runs: '[2]', ver: '1' };
  expectWritten(invalid, V1, repaired, held, () => 'repair');
  expectWritten(invalid, V1, fresh, { app: '{"size":1}', runs: '[]', ver: '1' }, () => 'reset');
});
test('invalid old data is repaired or reset before it is migrated', () => {
  const init: Held = { app: '{"size":4,"runs":[1,"x"]}' };
  const held = { app: '{"size":4}', runs: '[1]', ver: '1' };
  expectWritten(init, V1, { app: { size: 4 }, runs: [1] }, held, () => 'repair');
  expectWritten(init, V1, fresh, { app: '{"size":1}', runs: '[]', ver: '1' }, () => 'reset');
});
test('a key that only a later version has is a failure, so repair cannot write over it', () => {
  // a split cut short before the version was written: before and after `app` was rewritten
  for (const app of [old.app, current.app]) {
    const init = { app, runs: '[1,2]' };
    const seen: string[] = [];
    expectKept(init, V1, fresh);
    expectKept(init, V1, fresh, (f) => (seen.push(f.reason), 'repair'));
    assert.deepEqual(seen, ['failed']);
  }
});
test('one kept failure stops every write', () => {
  const onFailure = (f: Failure): Decision =>
    f.reason !== 'failed' && f.key === 'app' ? 'reset' : 'keep';
  expectKept(invalid, V1, { app: { size: 1 }, runs: [2] }, onFailure);
  // an invalid key that is kept also outlasts the reset of a failed migration
  expectKept({ app: '{"size":"x"}' }, via(boom), fresh, (f) =>
    f.reason === 'failed' ? 'reset' : 'keep',
  );
});
test('a loss that only shows after another key is reset is not written over', () => {
  // `runs` are only accepted while `app` is there
  const picky = custom((d): Split =>
    field(d, 'app') === undefined
      ? fresh
      : { app: { size: 1 }, runs: v.parse(runs.schema, field(d, 'runs')) },
  );
  const versions = next(V0, picky, toSplit);
  const init = { app: '{"size":"x"}', runs: '[1]', ver: '1' };
  expectKept(init, versions, fresh, () => 'reset');
  assert.match(warnings().join('\n'), /"runs": invalid/);
});

// One way each for the upgrade to fail; `runs` and `app` are fine as version 0.
const leftover = (o: Joined) => {
  // TypeScript lets an extra field through, for example one left over from a spread
  const result = { ...toSplit(o), extra: 1 };
  return result;
};
const FAILING: readonly (readonly [string, Held, Versions<Split>])[] = [
  ['a migration throws', old, via(boom)],
  ['a field the next version drops', old, via(leftover)],
  ['a value the next version changes', old, via(() => ({ app: { size: Number.NaN }, runs: [] }))],
  // @ts-expect-error a Map is not the next version
  ['a Map', old, via(() => new Map())],
  // @ts-expect-error neither is a forgotten `await`
  ['a Promise', old, via(async (o) => toSplit(o))],
  // @ts-expect-error nor nothing at all
  ['nothing', old, via(() => undefined)],
  [
    'a parse throws',
    old,
    next(
      first(custom((d) => (field(d, 'app') === undefined ? v.parse(joined.schema, d) : boom()))),
      split,
      toSplit,
    ),
  ],
  ...['abc', '"1"', '-1', '1.5', 'null', ''].map(
    (ver) => [`version ${ver}`, { ...current, ver }, V1] as const,
  ),
];
test('failed: keep leaves all as it was, reset writes the latest defaults', () => {
  for (const [name, init, versions] of FAILING) {
    for (const decision of ['keep', 'repair'] as const)
      expectKept(init, versions, fresh, () => decision);
    const s = fakeStorage(init);
    assert.deepEqual(open(s, versions, () => 'reset').data, fresh, name);
    assert.deepEqual(s.all(), { app: '{"size":1}', runs: '[]', ver: '1' }, name);
  }
});
test('failed: a split into a key that parse({}) does not return, which would never be written', () => {
  // only possible by going round `object`, whose keys are all fields and so all returned
  const optional = withDefault(
    v.object({
      app: object({ size: number(1) }).schema,
      runs: runs.schema,
      extra: v.optional(runs.schema),
    }),
    fresh,
  );
  const versions = next(V0, optional, ({ app }) => ({
    app: { size: app.size },
    runs: [],
    extra: app.runs,
  }));
  expectKept(old, versions, fresh);
  assert.deepEqual(warnings(), ['Saved data under "ver": failed.']);
});
test('a replaced wrong value is invalid, a filled absent one is not', () => {
  for (const app of ['{}', '{"size":2}']) {
    const s = fakeStorage({ app, ver: '1' });
    open(s, V1);
    assert.deepEqual(s.log, [], app);
  }
  assert.deepEqual(warnings(), []);
  const bad = ['null', '[]', '7', '{"size":null}', '{"size":[]}'];
  for (const app of bad) expectKept({ app, ver: '1' }, V1, fresh);
  assert.deepEqual(
    warnings(),
    bad.map(() => 'Saved data under "app": invalid.'),
  );
});
test('a handler that throws means keep', () => {
  expectKept(unreadable, V1, { app: { size: 1 }, runs: [1] }, boom);
  expectKept(invalid, V1, { app: { size: 1 }, runs: [2] }, boom);
  expectKept(old, via(boom), fresh, boom);
});
test('the handler is told the reason with the key, or what was thrown', () => {
  const seen: Failure[] = [];
  const onFailure = (failure: Failure): Decision => (seen.push(failure), 'keep');
  open(fakeStorage({ app: '{nope', runs: '["x"]', ver: '1' }), V1, onFailure);
  assert.deepEqual(seen, [
    { reason: 'unreadable', key: 'app' },
    { reason: 'invalid', key: 'runs' },
  ]);
  seen.length = 0;
  open(fakeStorage(old), via(boom), onFailure);
  assert.equal(seen.length, 1);
  assert.match(String(seen[0]?.reason === 'failed' && seen[0].error), /boom/);
});

test('newer data is shown as far as it parses, never written, and no failure is asked about', () => {
  const init = { app: '{"size":7,"more":true}', runs: '{nope', ver: '2' };
  expectKept(init, V1, { app: { size: 7 }, runs: [] }, () => {
    throw new assert.AssertionError({ message: 'asked' });
  });
  assert.deepEqual(warnings(), ['Saved data under "ver": newer.']);
  const picky = custom((d) => (field(d, 'app') === undefined ? v.parse(split.schema, d) : boom()));
  const strict = next(V0, picky, toSplit);
  expectKept(init, strict, fresh);
});
// A store that counts how often it says that the app is outdated.
const watched = (storage: StorageLike, onFailure?: () => Decision) => {
  const told = { times: 0 };
  const onOutdated = () => {
    told.times += 1;
  };
  const store = openStore(storage, { versionKey: 'ver', versions: V1, onFailure, onOutdated });
  return { store, told };
};
test('open tells once that the app is outdated, and no decision makes it write', () => {
  const newer: readonly Held[] = [
    { ...current, ver: '2' },
    { app: '{nope', ver: '2' },
    { ver: '2' },
  ];
  for (const decision of ['keep', 'reset', 'repair'] as const)
    for (const init of newer) {
      const s = fakeStorage(init);
      const { store, told } = watched(s, () => decision);
      assert.equal(told.times, 1);
      store.save(other);
      store.save(other);
      assert.equal(told.times, 1);
      assert.deepEqual(s.log, []);
    }
});
test('save tells once when another tab wrote a newer version since, also from a read-only store', () => {
  // empty, current, and one kept as it is because of a failure
  for (const init of [{}, current, { ...current, app: '{nope' }]) {
    const s = fakeStorage(init);
    const { store, told } = watched(s);
    assert.equal(told.times, 0);
    s.m.set('ver', '2');
    const held = s.all();
    store.save(other);
    store.save(other);
    assert.equal(told.times, 1);
    assert.deepEqual(s.all(), held);
    assert.deepEqual(s.log, []);
  }
});
test('a throwing onOutdated does not break the app', () => {
  const options = { versionKey: 'ver', versions: V1, onOutdated: boom };
  assert.doesNotThrow(() => openStore(fakeStorage({ ver: '2' }), options));
  const s = fakeStorage(current);
  const store = openStore(s, options);
  s.m.set('ver', '2');
  assert.doesNotThrow(() => store.save(other));
});
test('save leaves data alone that another tab with a newer app wrote', () => {
  const s = fakeStorage(current);
  const store = open(s, V1);
  s.m.set('ver', '2');
  store.save(other);
  assert.deepEqual(s.all(), { ...current, ver: '2' });
});
test('save leaves data alone that an older build wrote in another tab', () => {
  // opened on empty storage; the other tab then saved without a version, or with a lower one
  const check = <T extends object>(written: Held, versions: Versions<T>) => {
    const s = fakeStorage();
    const store = open(s, versions);
    Object.entries(written).forEach(([k, v]) => s.m.set(k, v));
    store.save(store.data);
    assert.deepEqual(s.all(), written);
  };
  check(old, V1);
  check(current, V2);
  check({ runs: '[1]' }, V2); // only a key that the latest version no longer has
  check({ ver: '0' }, V1);
});
test('data without a version is the first version, so that one can still save over it', () => {
  const s = fakeStorage(old);
  open(s, V0).save({ app: { size: 9, runs: [] } });
  assert.deepEqual(s.all(), { app: '{"size":9,"runs":[]}', ver: '0' });
});
test('save writes the keys of the latest version only, and does not mutate its input', () => {
  const s = fakeStorage();
  const data = { ...other, runs: [9], more: 1 };
  Object.freeze(data.runs);
  Object.freeze(data);
  open(s, V1).save(data);
  assert.deepEqual(s.all(), saved);
});

// Fails the n-th change of storage, once, so that restoring can go through.
const failingAt = (n: number): Fails => {
  let count = 0;
  const hit = () => count++ === n;
  return { set: hit, remove: hit };
};
test('whichever write fails, every key is put back and saving is blocked', () => {
  const check = <T extends object>(init: Held, versions: Versions<T>) => {
    for (const n of [0, 1, 2]) {
      const s = fakeStorage(init, failingAt(n));
      const store = open(s, versions);
      store.save(store.data);
      assert.deepEqual(s.all(), init, `write ${n} of version ${versions.latest}`);
    }
  };
  check(old, V1); // writes: runs, app, version
  check(current, V2); // writes: app, version, removal of runs
});
test('restoring stops at a failure, so that a new copy is not removed with its source gone', () => {
  // `app` can be rewritten but not put back, and the version cannot be written at all
  const s = fakeStorage(old, { set: (k, v) => k === 'ver' || v === old.app });
  open(s, V1);
  assert.equal(s.m.get('runs'), '[1,2]');
  assert.match(warnings().join('\n'), /could not be fully restored/);
});
test('a failing save puts every key back, never throws, and may succeed later', () => {
  let full = true;
  const s = fakeStorage(current, { set: (k) => full && k === 'ver' });
  const store = open(s, V1);
  assert.doesNotThrow(() => store.save(other));
  assert.deepEqual(s.all(), current);
  full = false;
  store.save(other);
  assert.deepEqual(s.all(), saved);
});
test('save writes nothing when a value cannot be encoded or a key cannot be read', () => {
  let blocked = false;
  const s = fakeStorage(current, { get: () => blocked });
  const store = open(s, V1);
  // @ts-expect-error JSON has no BigInt
  assert.doesNotThrow(() => store.save({ ...other, runs: [1n] }));
  blocked = true;
  assert.doesNotThrow(() => store.save(other));
  assert.deepEqual(s.log, []);
});
test('a key that cannot be read, or no storage at all, gives defaults and writes nothing', () => {
  for (const key of ['app', 'runs', 'ver']) {
    const s = fakeStorage(old, { get: (k) => k === key });
    const store = open(s, V1, () => 'reset');
    assert.deepEqual(store.data, fresh);
    store.save(other);
    assert.deepEqual(s.log, []);
  }
  const store = open(null, V1);
  assert.deepEqual(store.data, fresh);
  assert.doesNotThrow(() => store.save(other));
});
test('warnings name the key and the reason, never the data', () => {
  open(fakeStorage({ app: '{secret', runs: '["secret"]', ver: '1' }), V1);
  open(fakeStorage({ app: '{"size":987654}' }), via(boom));
  open(fakeStorage({ ver: '2', app: '"secret"' }), V1);
  open(fakeStorage({}, { get: (k) => k === 'runs' }), V1);
  open(fakeStorage({ app: '{"size":987654}' }, { set: (k) => k === 'ver' }), V1);
  const expected = [
    '"app": unreadable',
    '"runs": invalid',
    '"ver": failed',
    '"ver": newer',
    'cannot be read',
    '"ver": cannot be written',
  ];
  assert.deepEqual(
    warnings(),
    expected.map((e) => (e.startsWith('"') ? `Saved data under ${e}.` : `Saved data ${e}.`)),
  );
});

test('parse and migrations can work on frozen data, so nothing is mutated on the way', () => {
  // any write to a frozen object throws, which would show up as a failure
  const freeze = <T>(v: T): T => {
    if (typeof v === 'object' && v !== null) Object.values(v).forEach(freeze);
    return Object.freeze(v);
  };
  const versions = next(
    first(custom((d) => v.parse(joined.schema, freeze(d)))),
    custom((d) => v.parse(split.schema, freeze(d))),
    (o) => toSplit(freeze(o)),
  );
  assert.deepEqual(open(fakeStorage(old), versions).data, { app: { size: 4 }, runs: [1, 2] });
  assert.deepEqual(warnings(), []);
});

test('types: a migration goes from the previous version to the next, and a chain keeps its type', () => {
  // only compiled: `pnpm check` fails if a line marked as an error is accepted
  next(V1, joined, (o: Split) => toJoined(o));
  // @ts-expect-error a field of the next version is missing
  next(V1, joined, ({ app }) => ({ app: { size: app.size } }));
  // @ts-expect-error a field has the wrong type
  next(V1, joined, () => ({ app: { size: 'x', runs: [] } }));
  // @ts-expect-error written for another version
  next(V1, joined, (o: Joined) => o);
  // @ts-expect-error a chain cannot be passed off as another type
  const wrong: Versions<Joined> = V1;
  assert.equal(wrong.latest, 1);
  const more = object({ app: object({ size: number(1) }), runs, more: number() });
  const wider = next(V0, more, (o) => ({ ...toSplit(o), more: 1 }));
  // @ts-expect-error not even as a type with fewer fields, or saving would drop the rest
  const narrower: Versions<Split> = wider;
  assert.equal(narrower.latest, 1);
  const { data, save } = open(null, V1);
  // @ts-expect-error the data has the latest type only
  assert.equal(data.app.runs, undefined);
  // @ts-expect-error and so does what is saved
  save({ app: { size: 1 } });
});
test('types: a version without defaults does not compile', () => {
  // only compiled: building these would throw
  const rejected = () => {
    // @ts-expect-error a plain schema
    first(v.object({ app: v.string() }));
    // @ts-expect-error as a later version too
    next(V1, v.object({ app: v.string() }), () => ({ app: 'x' }));
    // @ts-expect-error a schema with a default, but not a field
    first(split.schema);
    // @ts-expect-error a field is not a valibot schema, so no check can make it fail again
    v.pipe(split, v.check(Boolean));
  };
  assert.equal(typeof rejected, 'function');
});

// Two tabs share the storage: saving must not put back what this one merely holds.
test('a key that this tab did not change is left to whoever changed it since', () => {
  for (const init of [current, old]) {
    const s = fakeStorage(init);
    const { data, save } = open(s, V1);
    s.m.set('runs', '[1,2,3]');
    save({ ...data, app: { size: 9 } });
    assert.deepEqual(s.all(), { app: '{"size":9}', runs: '[1,2,3]', ver: '1' });
  }
});
test('a change made in place is noticed, and only the first time', () => {
  const s = fakeStorage(current);
  const { data, save } = open(s, V1);
  data.runs.push(3);
  save(data);
  assert.equal(s.m.get('runs'), '[1,2,3]');
  s.m.set('runs', '[4]');
  save(data);
  assert.equal(s.m.get('runs'), '[4]');
});
test('a key that is no longer stored is written again, even if unchanged', () => {
  const s = fakeStorage(current);
  const { data, save } = open(s, V1);
  s.m.clear();
  save(data);
  assert.deepEqual(s.all(), current);
});
test('a change whose write failed is written by the next save', () => {
  let full = true;
  const s = fakeStorage(current, { set: (k) => full && k === 'ver' });
  const { data, save } = open(s, V1);
  const changed = { ...data, runs: [3] };
  save(changed);
  full = false;
  save(changed);
  assert.equal(s.m.get('runs'), '[3]');
});
test('a key named to save is written even if this tab did not change it', () => {
  const s = fakeStorage(current);
  const { data, save } = open(s, V1);
  s.m.set('runs', '[1,2,3]');
  save(data, ['runs']);
  assert.equal(s.m.get('runs'), '[1,2]');
});
