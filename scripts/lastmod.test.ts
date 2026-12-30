import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { addLastmod, checkSitemap, fileFor, locs, sourceFor } from './lastmod.ts';

const ORIGIN = 'https://sticktrainer.eu/';
const TODAY = '2026-12-15';
const entry = (url: string, ...dates: string[]) =>
  `<url><loc>${url}</loc>${dates.map((d) => `<lastmod>${d}</lastmod>`).join('')}</url>`;
const sitemap = (...entries: string[]) => `<urlset>${entries.join('')}</urlset>`;

test('fileFor maps a clean URL to its index.html', () => {
  assert.equal(fileFor(ORIGIN), 'index.html');
  assert.equal(fileFor(`${ORIGIN}guides/flip-and-burn/`), 'guides/flip-and-burn/index.html');
});

test('addLastmod puts each date under its own URL, keeping the indentation', () => {
  const xml = `<urlset>\n  <url>\n    <loc>${ORIGIN}</loc>\n  </url>\n  <url>\n    <loc>${ORIGIN}a/</loc>\n  </url>\n</urlset>`;
  assert.equal(
    addLastmod(xml, { [ORIGIN]: '2026-01-02', [`${ORIGIN}a/`]: '2026-03-04' }),
    `<urlset>\n  <url>\n    <loc>${ORIGIN}</loc>\n    <lastmod>2026-01-02</lastmod>\n  </url>\n  <url>\n    <loc>${ORIGIN}a/</loc>\n    <lastmod>2026-03-04</lastmod>\n  </url>\n</urlset>`,
  );
});

test('checkSitemap accepts a sitemap where every entry has one real, past date', () => {
  assert.deepEqual(
    checkSitemap(sitemap(entry(ORIGIN, '2026-12-15'), entry(`${ORIGIN}a/`, '2026-01-31')), TODAY),
    [],
  );
});

test('checkSitemap reports a missing or repeated lastmod', () => {
  const problems = checkSitemap(
    sitemap(entry(ORIGIN), entry(`${ORIGIN}a/`, '2026-01-01', '2026-01-02')),
    TODAY,
  );
  assert.equal(problems.length, 2);
  assert.match(problems[0], /found 0/);
  assert.match(problems[1], /found 2/);
});

test('checkSitemap reports a malformed date, a date that does not exist, and a future date', () => {
  for (const [date, message] of [
    ['15/12/2026', /not a real/],
    ['2026-12-15T10:00:00Z', /not a real/],
    ['2026-02-30', /not a real/],
    ['2026-12-16', /in the future/],
  ] as const) {
    const problems = checkSitemap(sitemap(entry(ORIGIN, date)), TODAY);
    assert.equal(problems.length, 1, date);
    assert.match(problems[0], message, date);
  }
});

test('checkSitemap reports a sitemap with no entries', () => {
  assert.equal(checkSitemap('<urlset></urlset>', TODAY).length, 1);
});

// Guards the patterns above against drifting from the real file's layout.
test('the real sitemap passes the check once every URL has a date', () => {
  const xml = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
  const dates = Object.fromEntries(locs(xml).map((url) => [url, '2026-01-01']));
  assert.ok(Object.keys(dates).length >= 4);
  assert.deepEqual(checkSitemap(addLastmod(xml, dates), TODAY), []);
});

test('every sitemap URL has its source under src/, where git finds its date', () => {
  assert.equal(sourceFor(ORIGIN), 'src/index.html');
  for (const url of locs(readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8'))) {
    assert.ok(existsSync(new URL(`../${sourceFor(url)}`, import.meta.url)), url);
  }
});
