import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { badgeText, buildId, stampBadge } from './build-id.ts';

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const SHA = '93e3b726ef31ed7cb9739b6b38b89757c56803f6';

test('the id is the UTC commit date, the commit count and the short hash', () => {
  // 2026-12-15T20:36:19+01:00
  assert.equal(buildId({ ts: 1797363379, count: 26, sha: SHA }), '20261215.0026.93e3b72');
});
test('the date is taken in UTC, not in the local timezone', () => {
  // 23:30 UTC and 00:30 on the next day in Oslo: still the earlier date.
  assert.equal(
    buildId({ ts: Date.UTC(2026, 11, 15, 23, 30) / 1000, count: 1, sha: SHA }).split('.')[0],
    '20261215',
  );
});
test('ids sort in time order as plain text, also when the count passes 99 and 999 on the same day', () => {
  const day = Date.UTC(2026, 11, 15) / 1000;
  const ids = [
    buildId({ ts: day + 86400, count: 101, sha: SHA }),
    buildId({ ts: day, count: 100, sha: SHA }),
    buildId({ ts: day, count: 99, sha: SHA }),
    buildId({ ts: Date.UTC(2026, 0, 2) / 1000, count: 10, sha: SHA }),
  ];
  assert.deepEqual([...ids].sort(), [ids[3], ids[2], ids[1], ids[0]]);
});
test('the badge shows only the date, with a v in front', () => {
  assert.equal(badgeText('20261215.0026.93e3b72'), 'v20261215');
});
test('stampBadge writes the badge text and the full id into the popover, and nothing else', () => {
  const src =
    '<h1>Stick Trainer</h1><button type="button" class="ver" popovertarget="build">dev</button><div id="build" popover data-build="dev"><p>Build <code id="build-id">dev</code></p></div>';
  assert.equal(
    stampBadge(src, '20261215.0026.93e3b72'),
    '<h1>Stick Trainer</h1><button type="button" class="ver" popovertarget="build">v20261215</button><div id="build" popover data-build="20261215.0026.93e3b72"><p>Build <code id="build-id">20261215.0026.93e3b72</code></p></div>',
  );
});
test('the real page has exactly one of each marker for the stamp to find, showing dev, outside the h1', async () => {
  // The built page, because the build rewrites the HTML before the stamp runs.
  const html = await read('dist/index.html');
  assert.equal(
    html.match(/<button type="button" class="ver" popovertarget="build">dev<\/button>/g)?.length,
    1,
  );
  assert.equal(html.match(/data-build="dev"/g)?.length, 1);
  assert.equal(html.match(/<code id="build-id">dev<\/code>/g)?.length, 1);
  // The badge stays out of the heading, so the page title and its accessible name stay "Stick Trainer".
  assert.doesNotMatch(html.match(/<h1>[\s\S]*?<\/h1>/)![0], /ver/);
  assert.match(await read('src/styles/global.css'), /\.ver\s*\{/);
});
test('the deploy writes the build id into the deployed page and into version.txt', async () => {
  assert.match(await read('.github/workflows/ci.yml'), /node scripts\/build-id\.ts dist/);
  assert.match(await read('scripts/build-id.ts'), /version\.txt/);
});
