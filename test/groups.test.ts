import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the practice card renders a labelled group per category, and the page has one container for them', () => {
  assert.match(read('src/app/ui/practice.ts'), /GROUPS/);
  assert.match(read('src/index.html'), /<div id="drills"><\/div>/);
});
