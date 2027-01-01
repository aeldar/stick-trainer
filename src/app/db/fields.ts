// Schemas that cannot fail: every part of the saved data has a default.
//
// Why: an absent or wrong value must get a reasonable replacement, and nobody should be able to forget one.
// Goal: `first` and `next` accept only a `Field`, and `withDefault` is the only way to make one.

import * as v from 'valibot';

// Not exported, so that only this file can mark a schema as a field. Holds the schema without its default.
const strict: unique symbol = Symbol('strict');

export interface Field<T> extends v.GenericSchema<unknown, T> {
  // The mark sits on `~run` because `v.pipe` redefines it: with a check added a field can fail again.
  readonly '~run': v.GenericSchema<unknown, T>['~run'] & {
    readonly [strict]: v.GenericSchema<unknown, T>;
  };
}

const isField = <T>(schema: v.GenericSchema<unknown, T>): schema is Field<T> =>
  strict in schema['~run'];

// Lists drop what fails this, instead of filling in the entry's default.
const strictOf = <T>(schema: v.GenericSchema<unknown, T>): v.GenericSchema<unknown, T> =>
  isField(schema) ? schema['~run'][strict] : schema;

// Replaces an absent or wrong value with `value`.
export const withDefault = <T>(
  schema: v.GenericSchema<unknown, T>,
  value: NoInfer<T>,
): Field<T> => {
  const core = strictOf(schema);
  // a function, so that no two parses share an array or object
  const lenient = v.fallback(core, () => structuredClone(value));
  const run: v.GenericSchema<unknown, T>['~run'] = (dataset, config) =>
    lenient['~run'](dataset, config);
  return { ...lenient, '~run': Object.assign(run, { [strict]: core }) };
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
export const list = <T>(
  item: v.GenericSchema<unknown, T>,
  value: readonly NoInfer<T>[] = [],
): Field<T[]> => {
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
  item: v.GenericSchema<unknown, T>,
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
  const shape = v.object(entries);
  return withDefault(v.pipe(anObject, shape), v.parse(shape, {}));
};
