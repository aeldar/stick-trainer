import { test } from 'vitest';
import assert from 'node:assert/strict';
import { drillsView, inputView } from './practice.ts';
import { GROUPS } from '../drills/index.ts';
import { templateText } from '../../../test/template-text.ts';

test('only the chosen input is pressed', () => {
  const t = templateText(inputView('mouse', () => {}));
  assert.match(t, /aria-pressed="?false"?[^>]*>\s*Stick\s*</);
  assert.match(t, /aria-pressed="?true"?[^>]*>\s*Mouse\s*</);
});
test('each group is labelled and only the chosen drill is pressed', () => {
  const t = templateText(drillsView('coast', () => {}));
  for (const g of GROUPS) assert.ok(t.includes(`${g.label} drills`), g.label);
  assert.equal(t.match(/aria-pressed="?true/g)?.length, 1);
  assert.match(t, /aria-pressed="?true"?[^>]*>\s*Inertia\s*</);
});
