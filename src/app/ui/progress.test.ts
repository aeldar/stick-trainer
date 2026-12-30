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
  const t = templateText(progressView({ coast: [run(900), run(700)] }, C));
  assert.match(t, /best 700 ms · last 700 ms/);
  assert.match(t, /<polyline[^>]*points="?1,[\d.]+ 99,[\d.]+/);
});
