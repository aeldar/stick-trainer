import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { build, isTest } from './build.js';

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
