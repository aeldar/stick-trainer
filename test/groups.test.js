import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT, DRILLS, GROUPS, ORDER, isMomentum } from '../src/js/drills/index.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('drills are grouped as Direct and Momentum, simple ones first', () => {
  assert.deepEqual(GROUPS.map(g => g.label), ['Direct', 'Momentum']);
  assert.deepEqual(GROUPS[0].ids, ['acquire', 'track', 'hold', 'twist']);
  // Inertia leads, with its twist twin beside it; then the vehicle drills, with Orbit the hardest.
  assert.deepEqual(GROUPS[1].ids, ['coast', 'spin', 'flip', 'docking', 'orbit']);
});
test('every drill is in exactly one group, and ORDER is the groups in sequence', () => {
  const all = GROUPS.flatMap(g => g.ids);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), Object.keys(DRILLS).sort());
  assert.deepEqual(ORDER, all);
  assert.deepEqual(ORDER, Object.keys(DRILLS));
});
test('every group has a label and a hint for the tooltip', () => {
  for (const g of GROUPS) assert.ok(g.label && g.hint, g.label);
});
test('Inertia stays the default drill even though it sits in the second group', () => {
  assert.equal(DEFAULT, 'coast');
  assert.ok(GROUPS[1].ids.includes(DEFAULT));
});
test('the practice card renders a labelled group per category, and the page has one container for them', () => {
  assert.match(read('src/js/ui/practice.js'), /GROUPS/);
  assert.match(read('src/index.html'), /<div id="drills"><\/div>/);
});
test('isMomentum is true for the Momentum drills only', () => {
  for (const id of ['coast', 'spin', 'flip', 'docking', 'orbit']) assert.equal(isMomentum(id), true, id);
  for (const id of ['acquire', 'track', 'hold', 'twist', 'nope']) assert.equal(isMomentum(id), false, id);
});
