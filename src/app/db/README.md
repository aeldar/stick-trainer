# db: saved data and its migrations

The browser's local storage is the app's only database. This folder reads it, upgrades it to the current
format and saves it. The decision and its requirements are in
[ADR 0013](../../../docs/adr/0013-evolve-saved-data-with-migrations.md).

## Specification

- One version number covers all keys.
- A version is a schema of everything saved: one object, property name = storage key.
- A migration turns the previous version's data into the next one, typed at both ends. Forward only.
- Schemas and migrations are added, never edited or removed.
- Every part of a schema has a default that replaces an absent or wrong value. A bad list entry is dropped.
- Migration runs only when the app loads: once, as early as possible, never while the app is working.
- Data of a newer version is never changed, and the app is told that it is outdated.
- All data is upgraded in memory first, then written. If a write fails, the old values are put back, if
  storage allows it.
- No backup copies.

What happens when data is not as expected:

| Case | Meaning | Default |
| --- | --- | --- |
| `unreadable` | a key's text is not JSON | keep |
| `invalid` | data does not fit its own version | keep |
| `failed` | a migration, a schema or the version number is broken, or a later version's key is stored | keep |
| newer version | saved by a newer build | keep, always |
| a key cannot be read | storage is blocked | keep, always |

`onFailure` can choose instead:

| Answer | Effect |
| --- | --- |
| `keep` | nothing is written, and `save` does nothing until the next visit |
| `reset` | defaults replace the bad key (everything, for `failed`) |
| `repair` | for `invalid` only: saves defaults in place of wrong values; bad list entries are gone |

A later version's key is stored with an older version number when an upgrade was cut short. A cut that leaves
no such key is not detected as one.

If a write fails while opening, `save` does nothing until the next visit. `save` also does nothing when the
stored data has another version, written by a newer or older build in another tab. An old build that
writes no version number leaves it unchanged, so its writes are not noticed once a number is stored.

`save` writes only the keys that this tab changed since it last read or wrote them, and those that are no
longer stored. So a tab does not put its old copy of one key over what another tab saved. Two tabs that
change the same key still overwrite each other. A key named in the second argument of `save` is written
even if unchanged, as when the visitor deletes all runs.

With `keep`, the app still gets usable data: what could be read, or else the defaults. `reset` and `repair`
cannot be undone.

## Files

```
db/
  store.ts          the mechanism; knows nothing about this app
  store.test.ts
  fields.ts         schemas with a default for every part
  fields.test.ts
  schemas/          one file per version: NNNN-name.ts
  migrations/       NNNN-name.ts, named after the version it produces
  index.ts          the app's chain of versions and its choices on failure
```

## Newer data

A tab left open on an old build can meet data saved by a newer one. Nothing is written then, neither when
opening nor by `save`, whatever `onFailure` answers. `onOutdated` is called once, so that the app can ask the
visitor to refresh.

## How it works

All the reading and migrating happens inside `openStore`. `save` only writes.

1. `first` and `next` build the chain of versions.
2. `openStore` reads the version number (none means 0) and the keys.
3. The data is checked against the schema of the version it was saved with.
4. The migrations run one by one, and each result is checked against the next schema.
5. If all is well, the new values and the version number are written, and keys that no longer exist are
   removed.

A visitor with nothing saved gets the defaults, and nothing is written until `save`.

## Defaults

The helpers of `fields.ts` make a `Field<T>`, a plain record of two valibot schemas:

- `schema` replaces an absent or wrong value with the default,
- `strict` is the same without the default.

`first` and `next` only accept a field, so a version without defaults does not compile.

| Helper | Default, unless another is given |
| --- | --- |
| `number(value)` | `0`; only finite numbers pass |
| `text(value)` | `''` |
| `flag(value)` | `false` |
| `oneOf(options, value)` | the first option |
| `list(item, value)` | `[]` |
| `record(key, item, value)` | `{}` |
| `object(entries)` | built from its entries, which all need a default |
| `withDefault(schema, value)` | no identity: `value` is required |

- The item of a `list` or `record` may be a field or any valibot schema. An entry that fails it (for a field:
  fails its `strict` schema) is dropped, as it has no reasonable replacement: `list(number())` drops a bad
  entry and does not turn it into `0`. So an item can have strict parts (a run without a score is dropped)
  next to defaulted ones (its note).
- Inside a plain valibot schema use `field.schema`, as in `v.object({ note: text().schema })`.
- A field is not a valibot schema, so `v.pipe` cannot be put around it. To add a check, start from valibot and
  wrap it: `withDefault(v.pipe(v.number(), v.minValue(1)), 5)`.
- A replaced wrong value counts as `invalid`. A filled absent value does not.
- The default you give is not checked against its schema.

## How to use

Call `openStore` **once, first thing at startup**, before anything else reads or writes storage, and never
again. The rest of the app works with `data` and `save`.

An example with made-up keys, where version 1 splits one key into two:

```ts
import * as v from 'valibot';
import { list, number, object, text } from './fields.ts';
import { first, next, openStore } from './store.ts';

// A run is nothing without its score, so that part is strict and a bad run is dropped.
const run = v.object({ score: v.pipe(v.number(), v.finite()), note: text().schema });

const dataV0 = object({ app: object({ rounds: number(10), runs: list(run) }) });
const dataV1 = object({ settings: object({ rounds: number(10) }), history: list(run) });

const versions = next(first(dataV0), dataV1, ({ app }) => ({
  settings: { rounds: app.rounds },
  history: app.runs,
}));

let outdated = false;
const { data, save } = openStore(localStorage, {
  versionKey: 'version',
  versions,
  onFailure: (failure) => (failure.reason === 'unreadable' ? 'reset' : 'keep'),
  // can be called during `openStore`, so only take note; show a "please refresh" banner later
  onOutdated: () => {
    outdated = true;
  },
});

save({ ...data, settings: { rounds: 5 } });
```

Reading `localStorage` can itself throw when cookies are blocked, so the app passes `null` in that case.

## Adding a version

1. Add `schemas/NNNN-name.ts` with the next number.
2. Add `migrations/NNNN-name.ts` from the previous type to the new one.
3. In `index.ts`, add it on top of the chain with `next` and take `Saved` from the new schema.
4. Point the app at the new schema: the types in `../types.ts`, `DEFAULTS` in `../settings.ts` and `RANGES`
   in `../ui/settings.ts`.
5. Test the migration with every field filled in. Move the tests that compare the schema with the app
   (sliders, drill ids, axis names, presets) to the new schema.

A new setting, drill or axis name, or a changed slider range, is a change of format too: an older schema
drops what it does not know or allow.

A split or a join is an ordinary migration: return other keys than you got.

```ts
const split = (old: DataV1): DataV2 => ({
  'sticktrainer.settings': old['sticktrainer.v1'].settings,
  'sticktrainer.history': old['sticktrainer.v1'].history,
});
```

## Take care

- Leave removed fields out explicitly. An extra field makes the migration `failed`.
- TypeScript does not notice a forgotten optional field. Only a test does.
- Use `object` for a version. A migrated top-level key that `parse({})` does not return is `failed`, as it
  would never be written.
- Values must survive JSON: no `NaN`, `Infinity`, `Map` or `Date`.
- The version key must not be one of the data keys.
- A tab closed in the middle of a write can leave a partial upgrade. Local storage has no transactions.
