import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mousePill, padHint } from '../src/js/ui/status.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('relative and not captured: a warning that says to click the pad', () => {
  assert.deepEqual(mousePill({ rel: true, locked: false }, { mouseMode: 'rel', mouseDecay: 1 }),
    { cls: 'pill warn', text: 'Mouse relative: click the pad to lock' });
});
test('relative and captured: shows the auto-centre percentage', () => {
  assert.deepEqual(mousePill({ rel: true, locked: true }, { mouseMode: 'rel', mouseDecay: 0.5 }),
    { cls: 'pill ok', text: 'Mouse relative: auto-centre 50%' });
});
test('relative mode chosen but this drill is Direct: says it holds a position', () => {
  assert.equal(mousePill({ rel: false, locked: false }, { mouseMode: 'rel', mouseDecay: 1 }).text,
    'Mouse absolute: this drill holds a position');
});
test('absolute mode chosen: the original text', () => {
  assert.deepEqual(mousePill({ rel: false, locked: false }, { mouseMode: 'abs', mouseDecay: 1 }),
    { cls: 'pill ok', text: 'Mouse input: position on the pad is the deflection' });
});

test('padHint tells how to lock the mouse, then how to unlock it', () => {
  assert.equal(padHint({ src: 'mouse', rel: true, locked: false }), 'Click the pad to lock the mouse. Click or press any key to unlock.');
  assert.equal(padHint({ src: 'mouse', rel: true, locked: true }), 'Mouse locked. Click or press any key to unlock.');
});
test('padHint is empty unless the relative mouse is in use', () => {
  assert.equal(padHint({ src: 'mouse', rel: false, locked: false }), '');
  assert.equal(padHint({ src: 'pad', rel: true, locked: true }), '');
  assert.equal(padHint({ src: 'key' }), '');
});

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
