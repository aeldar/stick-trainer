import { test } from 'vitest';
import assert from 'node:assert/strict';
import { MAX_RUNS, bestOf, compareBests, recordRun, scoresFor, srcOf } from './history.ts';
import type { RunEntry, RunHistory } from './types.ts';

test('an entry without src counts as stick', () => {
  assert.equal(srcOf({ score: 1 } as RunEntry), 'stick');
  assert.deepEqual(
    scoresFor([{ score: 1 }, { score: 2, src: 'mouse' }] as RunEntry[], 'stick'),
    [1],
  );
});
test('bestOf picks min for dir -1, max for dir 1, null when empty', () => {
  assert.equal(bestOf([3, 1, 2], -1), 1);
  assert.equal(bestOf([3, 1, 2], 1), 3);
  assert.equal(bestOf([], 1), null);
});
test('recordRun keeps the last MAX_RUNS and does not mutate', () => {
  const old = Array.from({ length: MAX_RUNS }, (_, i) => ({ score: i, src: 'stick' }) as RunEntry);
  const before = { acquire: old };
  const { history } = recordRun(before, 'acquire', { score: 999, src: 'stick' } as RunEntry, -1);
  assert.equal(history.acquire!.length, MAX_RUNS);
  assert.equal(history.acquire!.at(-1)!.score, 999);
  assert.equal(history.acquire![0].score, 1);
  assert.equal(before.acquire.length, MAX_RUNS);
});
test('prevBest only looks at the same src', () => {
  const h = {
    track: [
      { score: 90, src: 'mouse' },
      { score: 50, src: 'stick' },
    ],
  } as RunHistory;
  assert.equal(recordRun(h, 'track', { score: 60, src: 'stick' } as RunEntry, 1).prevBest, 50);
  assert.equal(recordRun({}, 'track', { score: 60, src: 'stick' } as RunEntry, 1).prevBest, null);
});
test('compareBests', () => {
  const a = { name: 'Stick', best: 100 };
  assert.equal(compareBests(a, { name: 'Mouse', best: null }, -1), '');
  assert.equal(compareBests(a, { name: 'Mouse', best: 100.1 }, -1), 'tied');
  assert.equal(compareBests(a, { name: 'Mouse', best: 200 }, -1), 'Stick ahead 50%');
  assert.equal(compareBests(a, { name: 'Mouse', best: 200 }, 1), 'Mouse ahead 100%');
});
