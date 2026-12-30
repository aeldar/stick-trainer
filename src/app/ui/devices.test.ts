import { test } from 'vitest';
import assert from 'node:assert/strict';
import { deviceOptions, rawRows } from './devices.ts';
import { templateText } from '../../../test/template-text.ts';

const dev = (id: string) => ({ key: id, pad: { id, axes: [0, 0] } });

test('the device list marks the main device', () => {
  const t = templateText(deviceOptions({ devs: [dev('A'), dev('B')], key: 'B' }));
  assert.match(t, /value="?A"? \.selected="?false"?\s*>\s*A\s*</);
  assert.match(t, /value="?B"? \.selected="?true"?\s*>\s*B\s*</);
});
// Two sticks of one model share an id, so only the key tells them apart.
test('a twin is listed by its key, not by its id', () => {
  const twin = { ...dev('A'), key: 'A#2' };
  const t = templateText(deviceOptions({ devs: [dev('A'), twin], key: 'A#2' }));
  assert.match(t, /value="?A#2"? \.selected="?true"?\s*>\s*A#2\s*</);
});
test('with no stick the list says so', () => {
  assert.match(templateText(deviceOptions({ devs: [], key: null })), /No stick found/);
});
test('raw rows show each axis, clamped on the bar and not in the number', () => {
  const t = templateText(rawRows([1.5]));
  assert.match(t, /Axis 0/);
  assert.match(t, /left: 50%; width: 50%/);
  assert.match(t, /1\.50/);
});
