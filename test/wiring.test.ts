import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
// All app TypeScript concatenated, tests left out, so a handler may live in any module.
const js = readdirSync(new URL('app/', root), { recursive: true, encoding: 'utf8' })
  .filter((p) => p.endsWith('.ts') && !p.endsWith('.test.ts'))
  .map((p) => readFileSync(new URL(`app/${p}`, root), 'utf8'))
  .join('\n');

test('every button with an id is wired up in the JavaScript', () => {
  const ids = [...html.matchAll(/<button[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 4);
  assert.ok(!js.includes("'vitest'"), 'test files are counted as app code');
  for (const id of ids) assert.ok(js.includes(`#${id}`), `button #${id} has no handler`);
});

test('the app starts on the default drill, which is Inertia', () => {
  assert.match(readFileSync(new URL('app/main.ts', root), 'utf8'), /selected = DEFAULT/);
});

test('a finished run unlocks the mouse, so the result card can be clicked', () => {
  assert.match(
    readFileSync(new URL('app/main.ts', root), 'utf8'),
    /const finishRun = [\s\S]*?mouse\.unlock\(\)/,
  );
});

test('the app opens the saved data once, and asks for a refresh if a newer build has saved', () => {
  const main = readFileSync(new URL('app/main.ts', root), 'utf8');
  assert.equal(main.match(/openSaved\(/g)?.length, 1);
  assert.match(
    main,
    /openSaved\(browserStorage\(\), \(\) => \{[^}]*\$\('#outdated'\)\.hidden = false/,
  );
  assert.match(
    main,
    /\$\('#outdatedReload'\)\.addEventListener\('click', \(\) => location\.reload\(\)\)/,
  );
  // Hidden until then, and read out by screen readers when it appears.
  assert.match(html, /<div id="outdated" class="outdated" role="alert" hidden>/);
});
