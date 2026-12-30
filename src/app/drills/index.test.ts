import { test } from 'vitest';
import assert from 'node:assert/strict';
import { AXES } from '../axes.ts';
import { DEFAULT, DRILLS, GROUPS, ORDER, isMomentum } from './index.ts';

test('every drill declares axes: unique x/y/z slots and names from the list', () => {
  for (const id of ORDER) {
    const { axes } = DRILLS[id];
    assert.ok(axes?.length, `${id} has no axes`);
    assert.equal(new Set(axes.map(([s]) => s)).size, axes.length, `${id} repeats a slot`);
    for (const [slot, name] of axes) {
      assert.ok(['x', 'y', 'z'].includes(slot), `${id}: slot ${slot}`);
      assert.ok(name in AXES, `${id}: unknown axis name ${name}`);
    }
  }
  for (const a of Object.values(AXES)) assert.ok(!a.like || a.like in AXES);
});

test('each drill shows the axes it reads, named for what they do there', () => {
  const pad = [
      ['x', 'leftRight'],
      ['y', 'upDown'],
    ],
    ship = [
      ['z', 'yaw'],
      ['x', 'strafe'],
      ['y', 'forwardBack'],
    ],
    twist = [['z', 'twist']];
  const want = {
    acquire: pad,
    track: pad,
    hold: pad,
    coast: pad,
    twist,
    spin: twist,
    flip: ship,
    docking: ship,
    orbit: ship,
  };
  for (const id of ORDER) assert.deepEqual(DRILLS[id].axes, want[id], id);
});

test('drills are grouped as Direct and Momentum, simple ones first', () => {
  assert.deepEqual(
    GROUPS.map((g) => g.label),
    ['Direct', 'Momentum'],
  );
  assert.deepEqual(GROUPS[0].ids, ['acquire', 'track', 'hold', 'twist']);
  // Inertia leads, with its twist twin beside it; then the vehicle drills, with Orbit the hardest.
  assert.deepEqual(GROUPS[1].ids, ['coast', 'spin', 'flip', 'docking', 'orbit']);
});
test('every drill is in exactly one group, and ORDER is the groups in sequence', () => {
  const all = GROUPS.flatMap((g) => g.ids);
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
test('isMomentum is true for the Momentum drills only', () => {
  for (const id of ['coast', 'spin', 'flip', 'docking', 'orbit'])
    assert.equal(isMomentum(id), true, id);
  for (const id of ['acquire', 'track', 'hold', 'twist', 'nope'])
    assert.equal(isMomentum(id), false, id);
});

test('registry order matches the drills', () => {
  assert.deepEqual(ORDER, Object.keys(DRILLS));
  assert.equal(DRILLS.hold.fmt(55.4), '55%');
});
