import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the deploy type-checks, lints, tests, builds, dates the sitemap, writes the build id and uploads dist/', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(
    ci,
    /pnpm check\n[\s\S]*pnpm lint\n[\s\S]*pnpm test\n[\s\S]*pnpm build\n[\s\S]*lastmod\.ts dist\/sitemap\.xml\n[\s\S]*--check dist\/sitemap\.xml\n[\s\S]*build-id\.ts dist\n[\s\S]*path: dist\n/,
  );
  assert.doesNotMatch(ci, /stamp\.[jt]s|scripts\/build\.[jt]s/);
  // A step that only reports would let a lint or layout error reach the live site.
  assert.doesNotMatch(ci, /continue-on-error/);
});
