import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createDevServer } from './server.js';

// A throwaway site per test, so none touches the real src/ or dist/.
const start = async t => {
  const dir = mkdtempSync(join(tmpdir(), 'st-serve-')), src = join(dir, 'src');
  const put = (path, body) => {
    mkdirSync(dirname(join(src, path)), { recursive: true });
    writeFileSync(join(src, path), body);
  };
  put('index.html', 'home'); put('guides/a/index.html', 'guide'); put('js/a.js', 'one'); put('js/a.test.js', 'secret');
  writeFileSync(join(dir, 'outside.txt'), 'secret');
  const server = createDevServer({ src, dist: join(dir, 'dist') });
  await new Promise(ok => server.listen(0, ok));
  t.after(() => server.close());
  const get = async path => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`);
    return [res.status, await res.text()];
  };
  return { src, put, get };
};

test('serves the built site, and a folder from its index.html', async t => {
  const { get } = await start(t);
  assert.deepEqual(await get('/'), [200, 'home']);
  assert.deepEqual(await get('/guides/a/'), [200, 'guide']);
});

test('never serves a test file or a file outside dist', async t => {
  const { get } = await start(t);
  for (const path of ['/js/a.test.js', '/..%2foutside.txt', '/..%2fsrc%2findex.html']) {
    assert.equal((await get(path))[0], 404, path);
  }
});

test('a reload shows edits, saves by rename, new files and removals', async t => {
  const { src, put, get } = await start(t);
  assert.deepEqual(await get('/js/a.js'), [200, 'one']);
  for (const body of ['two!', 'three']) {
    put('js/a.tmp', body);
    renameSync(join(src, 'js/a.tmp'), join(src, 'js/a.js'));
    assert.deepEqual(await get('/js/a.js'), [200, body]);
  }
  put('js/new/b.js', 'b');
  assert.deepEqual(await get('/js/new/b.js'), [200, 'b']);
  rmSync(join(src, 'js/new/b.js'));
  assert.equal((await get('/js/new/b.js'))[0], 404);
});

test('requests that arrive together after a change all get the new files', async t => {
  const { put, get } = await start(t);
  await get('/');
  put('js/a.js', 'changed');
  const results = await Promise.all(Array.from({ length: 20 }, () => get('/js/a.js')));
  for (const r of results) assert.deepEqual(r, [200, 'changed']);
});

test('a failed build does not stop the server', async t => {
  const { src, get } = await start(t);
  await get('/');
  renameSync(src, `${src}-away`);
  await get('/');
  renameSync(`${src}-away`, src);
  assert.deepEqual(await get('/'), [200, 'home']);
});

test('a failed build is retried, even when src goes back to how it was', async t => {
  const { src, put, get } = await start(t);
  await get('/');
  // The copy cannot read this file, so the build fails after dist is already removed.
  put('a-locked', 'x');
  chmodSync(join(src, 'a-locked'), 0);
  await get('/');
  rmSync(join(src, 'a-locked'));
  assert.deepEqual(await get('/'), [200, 'home']);
});
