import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as v from 'valibot';
import { dataV1 } from './0001-named-axes.ts';

const KEY = 'sticktrainer.v1';
const parse = (value: unknown) => v.parse(dataV1.schema, { [KEY]: value })[KEY];

test('the channel keys of the first format are read as axis names', () => {
  const read = parse({ settings: { maps: { a: { x: 1 } }, chanPad: { x: 'A' } } });
  assert.deepEqual(read.settings.maps, { a: { leftRight: { axis: 1, inv: false } } });
  assert.deepEqual(read.settings.chanPad, { leftRight: 'A' });
});
