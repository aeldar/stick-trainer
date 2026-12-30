import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('key names are marked up as keys wherever the page names them', () => {
  for (const path of ['js/ui/status.js', 'js/ui/settings.js', 'js/ui/devices.js', 'js/ui/axes.js', 'index.html'].map(p => `src/${p}`)) {
    const text = read(path).replace(/<kbd>[^<]*<\/kbd>/g, '');
    assert.doesNotMatch(text, /\bEsc\b(?! to close)/, `${path} has a bare Esc`);
    assert.doesNotMatch(text, /\b(and|for) [QE]\b|\bQ and E\b/, `${path} has a bare Q or E`);
  }
});
test('the stylesheet gives kbd its own look', () => {
  assert.match(read('src/css/style.css'), /\nkbd\s*\{/);
});
