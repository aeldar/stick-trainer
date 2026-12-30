import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('key names are marked up as keys wherever the page names them', () => {
  for (const path of [
    'app/ui/status.ts',
    'app/ui/settings.ts',
    'app/ui/devices.ts',
    'app/ui/axes.ts',
    'index.html',
  ].map((p) => `src/${p}`)) {
    const text = read(path).replace(/<kbd>[^<]*<\/kbd>/g, '');
    assert.doesNotMatch(text, /\bEsc\b(?! to close)/, `${path} has a bare Esc`);
    assert.doesNotMatch(text, /\b(and|for) [QE]\b|\bQ and E\b/, `${path} has a bare Q or E`);
  }
});
test('the stylesheet gives kbd its own look', () => {
  assert.match(read('src/styles/global.css'), /\nkbd\s*\{/);
});
