import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { flag, list, number, object, oneOf, record, text, withDefault } from './fields.ts';
import type { Field } from './fields.ts';

// What a field makes of a wrong value, and of a key that is not there at all.
const wrong = <T>(field: Field<T>, input: unknown) => v.parse(field.schema, input);
const absent = <T>(field: Field<T>) => v.parse(v.object({ key: field.schema }), {}).key;

const check = <T>(field: Field<T>, expected: T, ...bad: readonly unknown[]) => {
  assert.deepEqual(absent(field), expected);
  for (const input of [undefined, null, ...bad])
    assert.deepEqual(wrong(field, input), expected, String(input));
};

test('absent and wrong values become the identity', () => {
  check(number(), 0, '1', Number.NaN, Number.POSITIVE_INFINITY, {});
  check(text(), '', 1, ['a']);
  check(flag(), false, 'true', 1);
  check(list(number()), [], {}, 'a', 1);
  check(record(v.string(), number()), {}, [1], 'a', 1);
  check(object({ n: number(), s: text() }), { n: 0, s: '' }, [], 'a', 1);
  check(oneOf(['b', 'a']), 'b', 'c', 1);
});
test('or the default the programmer gives', () => {
  check(number(5), 5, 'x');
  check(text('x'), 'x', 1);
  check(flag(true), true, 0);
  check(list(number(), [1]), [1], 'x');
  check(record(v.string(), number(), { a: 1 }), { a: 1 }, 'x');
  check(oneOf(['b', 'a'], 'a'), 'a', 'c');
  check(withDefault(v.pipe(v.number(), v.minValue(1)), 3), 3, 0, 'x');
});
test('good values are kept', () => {
  assert.equal(wrong(number(5), 0), 0);
  assert.equal(wrong(text('x'), ''), '');
  assert.equal(wrong(flag(true), false), false);
  assert.deepEqual(wrong(list(number(), [1]), []), []);
});
test('an object builds its default from its entries, and fills and strips part by part', () => {
  const field = object({ size: number(1), inner: object({ on: flag(true), tags: list(text()) }) });
  check(field, { size: 1, inner: { on: true, tags: [] } }, 'x');
  assert.deepEqual(wrong(field, { size: 'x', inner: { on: false }, more: 1 }), {
    size: 1,
    inner: { on: false, tags: [] },
  });
});

// A run is nothing without its score, and gets an empty note if it has none.
const run = v.object({ score: v.pipe(v.number(), v.finite()), note: text().schema });

test('a list drops bad entries, so a strict part is never made up', () => {
  assert.deepEqual(wrong(list(run), [{ score: 1 }, { score: 'x' }, {}, 5, { score: 2, note: 3 }]), [
    { score: 1, note: '' },
    { score: 2, note: '' },
  ]);
  // the entry's own default is not used, even if it has one
  assert.deepEqual(wrong(list(number(7)), [1, 'x', null, 2]), [1, 2]);
  assert.deepEqual(wrong(list(object({ n: number() })), [{}, [], 5]), [{ n: 0 }]);
  assert.deepEqual(wrong(list(list(number())), [[1, 'x'], 'y']), [[1]]);
});
test('a record drops entries with a bad key or value', () => {
  assert.deepEqual(wrong(record(v.picklist(['a', 'b']), number()), { a: 1, b: 'x', c: 2 }), {
    a: 1,
  });
  assert.deepEqual(wrong(record(v.string(), run), { p: { score: 1 }, q: {} }), {
    p: { score: 1, note: '' },
  });
});
test('the strict schema of a field rejects what the default would replace', () => {
  for (const input of [undefined, 'x']) assert.equal(v.is(number(5).strict, input), false);
  assert.equal(v.is(number(5).strict, 1), true);
});
test('a field can be given another default', () => {
  check(withDefault(number(1), 2), 2, 'x');
});
test('defaults are never shared between two parses', () => {
  const field = object({
    tags: list(text()),
    by: record(v.string(), number()),
    given: list(number(), [1]),
  });
  const a = v.parse(field.schema, {});
  a.tags.push('x');
  a.by.k = 1;
  a.given.push(2);
  assert.deepEqual(v.parse(field.schema, {}), { tags: [], by: {}, given: [1] });
  const b = wrong(field, 'x');
  b.tags.push('x');
  assert.deepEqual(wrong(field, 'x').tags, []);
});

test('types: only a schema with a default is a field', () => {
  const strict = v.pipe(v.number(), v.finite());
  // only compiled: `pnpm check` fails if a line marked as an error is accepted
  const rejected = () => {
    // @ts-expect-error a strict part in `object`
    object({ score: strict });
    // @ts-expect-error a plain schema is not a field
    const plain: Field<number> = v.number();
    // @ts-expect-error nor is a valibot fallback of the programmer's own
    const own: Field<number> = v.fallback(v.number(), 0);
    // @ts-expect-error a field is not a valibot schema, so no check can make it fail again
    const checked: Field<number> = v.pipe(number(), v.minValue(1));
    // @ts-expect-error a default is required
    withDefault(v.string());
    // @ts-expect-error of the right type
    withDefault(v.string(), 1);
    // @ts-expect-error and one of the options
    oneOf(['a', 'b'], 'c');
    return [plain, own, checked];
  };
  assert.equal(typeof rejected, 'function');
});
