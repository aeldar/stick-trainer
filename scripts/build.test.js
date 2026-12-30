import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { SRC, build, isTest } from './build.js';

// Each test gets its own folder, so none touches the real src/ or dist/.
const tmp = () => mkdtempSync(join(tmpdir(), 'st-build-'));
// The path doubles as the body, so a test only has to name the files it needs.
const put = (root, path, body = path) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), body);
};
// Sorted files without folders, to compare a whole tree in one assert.
const files = root => readdirSync(root, { recursive: true }).filter(p => !statSync(join(root, p)).isDirectory()).sort();

test('build copies the whole tree, binary files byte for byte', async () => {
  const src = tmp(), dist = join(tmp(), 'dist'), bytes = Buffer.from([0, 255, 13, 10]);
  put(src, 'index.html'); put(src, 'guides/a/index.html'); put(src, 'img/x.png', bytes);
  await build(src, dist);
  assert.deepEqual(files(dist), ['guides/a/index.html', 'img/x.png', 'index.html']);
  assert.deepEqual(readFileSync(join(dist, 'img/x.png')), bytes);
});

test('build leaves out tests and editor lock files, and keeps names that only look like tests', async () => {
  const src = tmp(), dist = join(tmp(), 'dist');
  put(src, 'a.js'); put(src, 'a.test.js'); put(src, 'js/b.test.mjs'); put(src, 'contest.js');
  // Emacs lock files are dangling symlinks, so their target does not exist.
  symlinkSync('user@host.1:2', join(src, '.#a.js'));
  await build(src, dist);
  assert.deepEqual(files(dist), ['a.js', 'contest.js']);
});

test('build starts dist fresh, so a removed file does not stay', async () => {
  const src = tmp(), dist = join(tmp(), 'dist');
  put(src, 'a.js'); put(src, 'old.js');
  await build(src, dist);
  rmSync(join(src, 'old.js'));
  await build(src, dist);
  assert.deepEqual(files(dist), ['a.js']);
});

test('the real site builds, with its pages and no test file', async () => {
  const dist = tmp();
  await build(SRC, dist);
  for (const f of ['index.html', 'robots.txt', 'sitemap.xml', 'js/main.js', 'guides/flip-and-burn/index.html']) {
    assert.ok(existsSync(join(dist, f)), f);
  }
  assert.deepEqual(files(dist).filter(isTest), []);
});

test('the deploy builds, stamps and uploads dist/', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(ci, /scripts\/build\.js\n[\s\S]*lastmod\.js dist\/sitemap\.xml\n[\s\S]*--check dist\/sitemap\.xml\n[\s\S]*build-id\.js dist\n[\s\S]*stamp\.js dist [\s\S]*path: dist\n/);
  assert.doesNotMatch(ci, /_site/);
});
