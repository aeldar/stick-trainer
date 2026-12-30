import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createKeyboard } from './keyboard.ts';

test('keyboard eases toward the pressed direction', () => {
  const k = createKeyboard();
  k.press('ArrowRight');
  assert.equal(k.read(70).x, 0.5);
  assert.equal(k.read(140).x, 1);
});
test('keyboard: Up is negative y, Q and E drive twist', () => {
  const k = createKeyboard();
  k.press('ArrowUp');
  k.press('e');
  const v = k.read(140);
  assert.equal(v.y, -1);
  assert.equal(v.z, 1);
});
test('keyboard decays after release or clear', () => {
  const k = createKeyboard();
  k.press('ArrowLeft');
  k.read(140);
  k.clear();
  assert.ok(Math.abs(k.read(140).x) < 1e-9);
});
