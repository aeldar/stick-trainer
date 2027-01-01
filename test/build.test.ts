import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Reads what `vite build` made, which `pnpm test` runs first.
const dir = (name: string) => fileURLToPath(new URL(`../${name}/`, import.meta.url));
const SRC = dir('src'),
  PUBLIC = dir('public'),
  DIST = dir('dist');
// Files without folders, to check a whole tree one file at a time.
const files = (root: string) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
    (p) => !statSync(join(root, p)).isDirectory(),
  );

test('every page in src/ is in dist/', () => {
  const pages = globSync('**/*.html', { cwd: SRC });
  assert.equal(pages.length, 4);
  for (const p of pages) assert.ok(existsSync(join(DIST, p)), p);
});

test('every public file is copied unchanged', () => {
  const all = files(PUBLIC);
  assert.ok(all.length > 0, 'public/ is empty');
  for (const f of all)
    assert.deepEqual(readFileSync(join(DIST, f)), readFileSync(join(PUBLIC, f)), f);
});

// The hash in the name is what keeps a browser from mixing old and new files after a deploy.
test('every script and stylesheet a built page loads has a hashed name', () => {
  for (const p of globSync('**/*.html', { cwd: DIST })) {
    const urls = [...readFileSync(join(DIST, p), 'utf8').matchAll(/<(?:script|link)\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((tag) => tag.startsWith('<script') || tag.includes('rel="stylesheet"'))
      .flatMap((tag) => tag.match(/\s(?:src|href)="([^"]+)"/)?.[1] ?? [])
      // Our vendored copy from public/ (ADR 0004) keeps its name, as before the move.
      .filter((url) => url !== '/js/vendor/count.js');
    assert.ok(urls.length > 0, `${p} loads nothing`);
    for (const url of urls) assert.match(url, /^\/assets\/.+-[\w-]{8}\.(js|css)$/, p);
  }
});

test('dist/ holds no test or source file', () => {
  assert.deepEqual(
    files(DIST).filter((p) => /\.(test\.[^.]+|ts)$/.test(p)),
    [],
  );
});

// BSD-3-Clause asks for the notice to travel with the code.
test('the built script keeps the lit-html licence notice', () => {
  const js = globSync('assets/*.js', { cwd: DIST })
    .map((f) => readFileSync(join(DIST, f), 'utf8'))
    .join('');
  assert.match(js, /BSD-3-Clause/);
});

// The script keeps only short headers, and BSD-3-Clause asks for its conditions and disclaimer too.
test('dist/ ships the full lit-html licence, as the installed package has it', () => {
  assert.deepEqual(
    readFileSync(join(DIST, 'licenses/lit-html.txt')),
    readFileSync(join(dir('node_modules'), 'lit-html/LICENSE')),
  );
});

// MIT asks for the notice to travel with the code; the minified bundle keeps none, so this file is it.
test('dist/ ships the full valibot licence, as the installed package has it', () => {
  assert.deepEqual(
    readFileSync(join(DIST, 'licenses/valibot.txt')),
    readFileSync(join(dir('node_modules'), 'valibot/LICENSE.md')),
  );
});
