// Schemas that cannot fail: every part of the saved data has a default.
//
// Why: an absent or wrong value must get a reasonable replacement, and nobody should be able to forget one.
// Goal: `first` and `next` accept only a `Field`, and the helpers here are the way to make one.

import * as v from 'valibot';

// Not a valibot schema itself, so that `v.pipe` cannot add a check that lets it fail again.
export interface Field<T> {
  readonly schema: v.GenericSchema<unknown, T>; // replaces an absent or wrong value
  readonly strict: v.GenericSchema<unknown, T>; // rejects it, so that a list can drop the entry
}

type Item<T> = v.GenericSchema<unknown, T> | Field<T>;

// Only a valibot schema has a `kind`.
const strictOf = <T>(item: Item<T>): v.GenericSchema<unknown, T> =>
  'kind' in item ? item : item.strict;

// Replaces an absent or wrong value with `value`.
export const withDefault = <T>(item: Item<T>, value: NoInfer<T>): Field<T> => {
  const strict = strictOf(item);
  // a function, so that no two parses share an array or object
  return { schema: v.fallback(strict, () => structuredClone(value)), strict };
};

export const number = (value = 0): Field<number> =>
  withDefault(v.pipe(v.number(), v.finite()), value);
export const text = (value = ''): Field<string> => withDefault(v.string(), value);
export const flag = (value = false): Field<boolean> => withDefault(v.boolean(), value);
export const oneOf = <const T extends string | number>(
  options: readonly [T, ...T[]],
  value: NoInfer<T> = options[0],
): Field<T> => withDefault(v.picklist(options), value);

// A wrong entry has no reasonable replacement, so `item` may have strict parts: such an entry is dropped.
export const list = <T>(item: Item<T>, value: readonly NoInfer<T>[] = []): Field<T[]> => {
  const entry = strictOf(item);
  const good = v.pipe(
    v.array(v.unknown()),
    v.transform((entries) =>
      entries.flatMap((input) => {
        const result = v.safeParse(entry, input);
        return result.success ? [result.output] : [];
      }),
    ),
  );
  return withDefault(good, [...value]);
};

// valibot alone would take an array for an object.
const anObject = v.custom<object>(
  (input) => typeof input === 'object' && input !== null && !Array.isArray(input),
);

// Like `list`, by name: entries with a bad key or value are dropped.
export const record = <K extends string, T>(
  key: v.GenericSchema<string, K>,
  item: Item<T>,
  value?: v.InferOutput<
    v.RecordSchema<v.GenericSchema<string, K>, v.GenericSchema<unknown, T>, undefined>
  >,
) => {
  const entry = strictOf(item);
  const entries = v.record(key, entry);
  const good = v.pipe(
    anObject,
    v.transform((found) =>
      v.parse(
        entries,
        Object.fromEntries(
          Object.entries(found).filter(([name, input]) => v.is(key, name) && v.is(entry, input)),
        ),
      ),
    ),
  );
  return withDefault(good, value ?? v.parse(entries, {}));
};

// Every entry must be a field, and together their defaults are the object's.
export const object = <const E extends Readonly<Record<string, Field<unknown>>>>(entries: E) => {
  // `fromEntries` forgets which name had which schema
  const schemas = Object.fromEntries(
    Object.entries(entries).map(([name, field]) => [name, field.schema]),
  ) as { -readonly [K in keyof E]: E[K]['schema'] };
  const shape = v.object(schemas);
  return withDefault(v.pipe(anObject, shape), v.parse(shape, {}));
};
