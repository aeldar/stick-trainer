import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
// All JS source concatenated, so a handler may live in any module.
const js = readdirSync(new URL('js/', root), { recursive: true })
  .filter(p => p.endsWith('.js') && !p.endsWith('.test.js'))
  .map(p => readFileSync(new URL(`js/${p}`, root), 'utf8'))
  .join('\n');

test('every button with an id is wired up in the JavaScript', () => {
  const ids = [...html.matchAll(/<button[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids.length >= 4);
  assert.ok(!js.includes("'node:test'"), 'test files are counted as app code');
  for (const id of ids) assert.ok(js.includes(`#${id}`), `button #${id} has no handler`);
});

test('the app starts on the default drill, which is Inertia', () => {
  assert.match(readFileSync(new URL('js/main.js', root), 'utf8'), /selected = DEFAULT/);
});

test('a finished run unlocks the mouse, so the result card can be clicked', () => {
  assert.match(readFileSync(new URL('js/main.js', root), 'utf8'), /const finishRun = [\s\S]*?mouse\.unlock\(\)/);
});
