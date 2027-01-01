// Reads, upgrades and saves everything the app keeps in browser storage.
//
// Why: local storage is the app's only database. Its data may be old, damaged or written by a newer build.
// Goal: one mechanism for all keys that upgrades all or nothing, and drops nothing unless the app says so.
//
// A version describes all keys at once, as one object: property name = storage key. `first` and `next` build
// the chain of versions; `openStore` reads the data through it. Nothing here is specific to this app.

import * as v from 'valibot';
import type { Field } from './fields.ts';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// The versions of the data, seen from the newest.
// Invariant, or a type with fewer fields would accept it, and saving would drop the rest.
export interface Versions<in out T extends object> {
  readonly latest: number; // the first version is 0
  readonly keys: readonly string[]; // of all versions, so that old ones can be read and removed
  readonly parse: (data: unknown) => T; // of the latest version; never fails, and {} gives the defaults
  // Parses data stored at `version`, before anything is migrated, so the caller can judge what got lost.
  readonly read: (version: number, data: Fields) => Reading<T>;
}
interface Reading<T> {
  readonly lost: readonly string[]; // keys that the stored version's parse did not fully keep
  readonly upgrade: () => T; // throws if a migration cannot be trusted
}
export type Failure =
  | { readonly reason: 'unreadable' | 'invalid'; readonly key: string }
  | { readonly reason: 'failed'; readonly error: unknown };
// `keep` leaves all storage as it is, `reset` writes defaults, `repair` writes what parse could save.
export type Decision = 'keep' | 'reset' | 'repair';

type Fields = Readonly<Record<string, unknown>>;
type Texts = ReadonlyMap<string, string | null>; // null: nothing stored
interface Write {
  readonly key: string;
  readonly old: string | null;
  readonly text: string | null; // null removes the key
}

// Plain objects only: a Promise or Map from buggy code has no entries and would pass for `{}`.
const isFields = (v: unknown): v is Fields =>
  typeof v === 'object' &&
  v !== null &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v));

// Whether all of `before` survived in `after`; added fields lose nothing.
const keeps = (before: unknown, after: unknown): boolean => {
  if (Array.isArray(before))
    return (
      Array.isArray(after) &&
      after.length === before.length &&
      before.every((v, i) => keeps(v, after[i]))
    );
  if (isFields(before))
    return (
      isFields(after) &&
      Object.entries(before).every(
        ([k, v]) => v === undefined || (Object.hasOwn(after, k) && keeps(v, after[k])),
      )
    );
  return before === after;
};

const without = (data: Fields, keys: readonly string[]): Fields =>
  Object.fromEntries(Object.entries(data).filter(([key]) => !keys.includes(key)));

// Cannot fail on missing or wrong data, as every part of a field has a default.
const parser =
  <T extends object>(field: Field<T>) =>
  (data: unknown): T =>
    v.parse(field.schema, data);

// The one check behind both `invalid` data and a distrusted migration.
const fit = <T extends object>(parse: (data: unknown) => T, data: unknown) => {
  if (!isFields(data)) throw new Error('not a plain object');
  const value = parse(data);
  if (!isFields(value)) throw new Error('parse did not return a plain object');
  const lost = Object.keys(data).filter((key) => !keeps({ [key]: data[key] }, value));
  return { value, lost };
};

// Reads data at the version it was stored in; `keys` are those of all versions up to that one.
const asIs = <T extends object>(
  parse: (data: unknown) => T,
  keys: readonly string[],
  data: Fields,
): Reading<T> => {
  // Only a later version has such a key: an upgrade was cut short, and this may be the only copy.
  if (Object.keys(data).some((key) => !keys.includes(key)))
    throw new Error('a key of a later version is stored');
  const { value, lost } = fit(parse, data);
  return { lost, upgrade: () => value };
};

// The oldest version: data stored without a version number.
export const first = <T extends object>(field: Field<T>): Versions<T> => {
  const parse = parser(field);
  const keys = Object.keys(parse({}));
  return { latest: 0, keys, parse, read: (_version, data) => asIs(parse, keys, data) };
};

// `NoInfer` makes `field` alone define the new type, or a migration that forgets a field would widen it.
export const next = <Old extends object, T extends object>(
  previous: Versions<Old>,
  field: Field<T>,
  migrate: (old: NoInfer<Old>) => NoInfer<T>,
): Versions<T> => {
  const latest = previous.latest + 1;
  const parse = parser(field);
  const own = Object.keys(parse({}));
  const keys = [...new Set([...previous.keys, ...own])];
  return {
    latest,
    keys,
    parse,
    read: (version, data) => {
      if (version === latest) return asIs(parse, keys, data);
      const old = previous.read(version, data);
      return {
        lost: old.lost,
        upgrade: () => {
          // checked at every version, or a later migration could build a valid value over a loss
          const { value, lost } = fit(parse, migrate(old.upgrade()));
          // a key that parse({}) does not return would never be written
          if (lost.length || Object.keys(value).some((key) => !own.includes(key)))
            throw new Error(`migration to version ${latest} does not fit it`);
          return value;
        },
      };
    },
  };
};

// Broken text gives undefined, which JSON itself can never produce.
const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

// Missing text is version 0; undefined means the text is not a version.
const versionOf = (text: string | null | undefined): number | undefined => {
  const version = text == null ? 0 : parseJson(text);
  return typeof version === 'number' && Number.isInteger(version) && version >= 0
    ? version
    : undefined;
};

const warn = (key: string, problem: string): void =>
  console.warn(`Saved data under "${key}": ${problem}.`);

// A blocked storage throws on read; then we do not know what it holds and must not write.
const readTexts = (storage: StorageLike, keys: readonly string[]): Texts | undefined => {
  try {
    return new Map(keys.map((key) => [key, storage.getItem(key)]));
  } catch {
    return undefined;
  }
};

const isEmpty = (texts: Texts): boolean => [...texts.values()].every((text) => text === null);

// A key's value as it is stored; null removes the key. Throws on what JSON cannot hold.
const textOf = (data: object, key: string): string | null => {
  const value: unknown = Reflect.get(data, key);
  return value === undefined ? null : JSON.stringify(value);
};

// For storage calls, which throw when blocked or full.
const put = (storage: StorageLike, key: string, text: string | null): boolean => {
  try {
    if (text === null) storage.removeItem(key);
    else storage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
};

// All or nothing: a failed write puts the earlier ones back.
const commit = (storage: StorageLike, writes: readonly Write[]): boolean => {
  const failed = writes.findIndex(({ key, text }) => !put(storage, key, text));
  if (failed < 0) return true;
  warn(writes[failed].key, 'cannot be written');
  // Newest first, so each state did fit before. `every` stops at a failure: new copies then stay.
  const restored = writes
    .slice(0, failed)
    .toReversed()
    .every(({ key, old }) => put(storage, key, old));
  if (!restored) console.warn('Saved data could not be fully restored.');
  return false;
};

// A handler that is missing or broken must not lose data, and only invalid data can be repaired.
const decide = (
  failure: Failure,
  onFailure: ((failure: Failure) => Decision) | undefined,
): Decision => {
  try {
    const decision = onFailure?.(failure) ?? 'keep';
    return decision === 'repair' && failure.reason !== 'invalid' ? 'keep' : decision;
  } catch {
    return 'keep';
  }
};

// Upgrades in memory only. `found` has every stored key, as undefined if its text is not JSON.
const upgradeAll = <T extends object>(
  versions: Versions<T>,
  version: number | undefined,
  found: Fields,
  ask: (failure: Failure) => Decision,
): { readonly data: T; readonly action: 'none' | 'write' | 'block' } => {
  const unreadable = Object.keys(found).filter((key) => found[key] === undefined);
  const answers = unreadable.map((key) => ask({ reason: 'unreadable', key }));
  const readable = without(found, unreadable);
  try {
    if (version === undefined) throw new Error('version is not a non-negative integer');
    const tried = versions.read(version, readable);
    const invalid = new Map(tried.lost.map((key) => [key, ask({ reason: 'invalid', key })]));
    answers.push(...invalid.values());
    const reset = tried.lost.filter((key) => invalid.get(key) === 'reset');
    const final = reset.length ? versions.read(version, without(readable, reset)) : tried;
    // resetting one key can make parse drop something of another, which nobody was asked about
    const unasked = final.lost.filter((key) => !invalid.has(key));
    unasked.forEach((key) => warn(key, 'invalid'));
    const data = final.upgrade();
    const dirty = version !== versions.latest || unreadable.length > 0 || tried.lost.length > 0;
    const kept = unasked.length > 0 || answers.includes('keep');
    return { data, action: kept ? 'block' : dirty ? 'write' : 'none' };
  } catch (error) {
    answers.push(ask({ reason: 'failed', error }));
    // an earlier kept failure outweighs a reset here
    return { data: versions.parse({}), action: answers.includes('keep') ? 'block' : 'write' };
  }
};

// Reads and upgrades once, at start. `save` never migrates, and does nothing if storage has to stay as it is.
export const openStore = <T extends object>(
  storage: StorageLike | null,
  options: {
    readonly versionKey: string;
    readonly versions: Versions<T>;
    readonly onFailure?: (failure: Failure) => Decision;
    // A newer build has saved data, so the app should ask for a refresh. Can be called during `openStore`.
    readonly onOutdated?: () => void;
  },
): {
  readonly data: T;
  // `always` names keys to write even if this tab did not change them.
  readonly save: (data: T, always?: readonly (keyof T)[]) => void;
} => {
  const { versionKey, versions, onFailure, onOutdated } = options;
  const fresh = versions.parse({});
  if (!storage) return { data: fresh, save: () => {} };
  const latestKeys = Object.keys(fresh);
  const allKeys = [...versions.keys, versionKey];

  let told = false;
  // True if a newer build has written; the app is told the first time.
  const isNewer = (version: number | undefined): version is number => {
    if (version === undefined || version <= versions.latest) return false;
    if (!told) {
      told = true;
      warn(versionKey, 'newer');
      try {
        onOutdated?.();
      } catch {
        // the app's own bug must not stop it from starting or saving
      }
    }
    return true;
  };

  // Writes `written` keys of the latest version over `held`. Never throws; false means storage was not
  // changed as asked.
  const write = (
    held: Texts,
    data: T,
    written: readonly string[],
    removed: readonly string[] = [],
  ): boolean => {
    const change = (key: string, text: string | null): Write => ({
      key,
      old: held.get(key) ?? null,
      text,
    });
    const isNew = (key: string) => held.get(key) === null;
    // New keys go first: a tab closed midway then has not yet rewritten where their data came from.
    const keys = [...written.filter(isNew), ...written.filter((key) => !isNew(key))];
    try {
      if (!isFields(data)) return false;
      // Everything is encoded before anything is written. Keys are removed only after the version is written,
      // or a tab closed in between leaves old-version data whose moved parts `repair` would drop.
      return commit(storage, [
        ...keys.map((key) => change(key, textOf(data, key))),
        change(versionKey, String(versions.latest)),
        ...removed.map((key) => change(key, null)),
      ]);
    } catch {
      return false;
    }
  };

  const encode = (data: T) => new Map(latestKeys.map((key) => [key, textOf(data, key)]));

  // `writable` is false when storage has to stay as it is; saving then only watches for a newer build.
  const opened = (data: T, writable: boolean) => {
    // What this tab last read or wrote. As text, because the app changes its data in place.
    let known = writable ? encode(data) : new Map<string, string | null>();
    return {
      data,
      save: (changed: T, always: readonly (keyof T)[] = []): void => {
        const held = readTexts(storage, allKeys);
        if (!held) return;
        const version = versionOf(held.get(versionKey));
        // Another tab may run a newer or an older app and have written since we opened.
        if (isNewer(version) || !writable) return;
        if (!isEmpty(held) && version !== versions.latest) return;
        try {
          const next = encode(changed);
          // Another tab may hold newer values of the keys this one did not change, so they are left alone.
          const named: readonly PropertyKey[] = always;
          const written = latestKeys.filter(
            (key) =>
              named.includes(key) || held.get(key) === null || next.get(key) !== known.get(key),
          );
          if (write(held, changed, written)) known = next;
        } catch {
          // a value that JSON cannot hold must not crash the app
        }
      },
    };
  };

  const texts = readTexts(storage, allKeys);
  if (!texts) {
    console.warn('Saved data cannot be read.');
    return opened(fresh, false);
  }
  // A fresh visitor has nothing to migrate, and nothing is written until they save.
  if (isEmpty(texts)) return opened(fresh, true);

  const found: Fields = Object.fromEntries(
    versions.keys.flatMap((key) => {
      const text = texts.get(key);
      return typeof text === 'string' ? [[key, parseJson(text)]] : [];
    }),
  );
  const version = versionOf(texts.get(versionKey));
  if (isNewer(version)) {
    // Newer data may be beyond this parse, and that must not crash the app.
    try {
      return opened(versions.parse(found), false);
    } catch {
      return opened(fresh, false);
    }
  }

  const { data, action } = upgradeAll(versions, version, found, (failure) => {
    warn(failure.reason === 'failed' ? versionKey : failure.key, failure.reason);
    return decide(failure, onFailure);
  });
  const removed = versions.keys.filter((key) => !latestKeys.includes(key));
  const writable =
    action === 'none' || (action === 'write' && write(texts, data, latestKeys, removed));
  return opened(data, writable);
};
