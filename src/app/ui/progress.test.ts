import { test } from 'vitest';
import assert from 'node:assert/strict';
import { progressView } from './progress.ts';
import type { Colors } from '../render/canvas.ts';
import { templateText } from '../../../test/template-text.ts';

const C = { mute: 'grey', amber: 'orange', teal: 'cyan' } as unknown as Colors;
test('a drill without runs says so for both inputs', () => {
  assert.match(templateText(progressView({}, C)), /no runs yet[\s\S]*no runs yet/);
});
test('two runs draw a line with the latest and the best dot', () => {
  const run = (score: number) => ({ t: 0, score, aux: '', src: 'stick' as const });
  // The best run is not the latest one, so the two dots sit apart.
  const t = templateText(progressView({ coast: [run(700), run(900)] }, C));
  assert.match(t, /best 700 ms · last 900 ms/);
  assert.match(t, /<polyline[^>]*points="?1,23 99,1/);
  assert.match(t, /cx="?99"? cy="?1"? r="?3"? fill="?orange/);
  assert.match(t, /cx="?1"? cy="?23"? r="?2\.5"? fill="?cyan/);
});
