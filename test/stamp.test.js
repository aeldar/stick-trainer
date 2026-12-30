import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stampHtml, stampJs } from '../scripts/stamp.js';

test('stampJs stamps every relative import and nothing else', () => {
  const src = "import { a } from './a.js';\nimport { b } from '../b/c.js';\nexport const from = (x, from, y) => x;";
  assert.equal(
    stampJs(src, 'abc'),
    "import { a } from './a.js?v=abc';\nimport { b } from '../b/c.js?v=abc';\nexport const from = (x, from, y) => x;"
  );
});

test('stampHtml stamps the stylesheet and the entry script only', () => {
  const src = '<link rel="stylesheet" href="css/style.css"><script type="module" src="js/main.js"></script><img src="img/x.png">';
  assert.equal(
    stampHtml(src, 'abc'),
    '<link rel="stylesheet" href="css/style.css?v=abc"><script type="module" src="js/main.js?v=abc"></script><img src="img/x.png">'
  );
});

// Guide pages sit in subdirectories, so they link the stylesheet from the site root.
test('stampHtml also stamps a root-absolute stylesheet link', () => {
  assert.equal(
    stampHtml('<link rel="stylesheet" href="/css/style.css">', 'abc'),
    '<link rel="stylesheet" href="/css/style.css?v=abc">'
  );
});

test('the real guide pages get a stamped stylesheet', async () => {
  const html = await readFile(new URL('../src/guides/flip-and-burn/index.html', import.meta.url), 'utf8');
  assert.match(stampHtml(html, 'abc'), /href="\/css\/style\.css\?v=abc"/);
});

// Guards the patterns above against drifting from the real files.
test('the real entry points are matched', async () => {
  const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.match(stampHtml(html, 'abc'), /href="css\/style\.css\?v=abc"/);
  assert.match(stampHtml(html, 'abc'), /src="js\/main\.js\?v=abc"/);
  const main = await readFile(new URL('../src/js/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(stampJs(main, 'abc').replace(/\?v=abc/g, ''), /\?v=/);
  assert.match(stampJs(main, 'abc'), /from '\.\/drills\/index\.js\?v=abc'/);
});
