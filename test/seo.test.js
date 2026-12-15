import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const html = read('index.html');
const ORIGIN = 'https://sticktrainer.eu/';

// First match of a tag attribute, e.g. meta[name=description] content.
const meta = (attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];

test('title and description fit what search results show', () => {
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.length >= 20 && title.length <= 60, `title is ${title.length} chars`);
  const d = meta('name', 'description');
  assert.ok(d && d.length >= 70 && d.length <= 160, `description is ${d?.length} chars`);
});
test('canonical URL is the custom domain', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${ORIGIN}">`));
});
test('Open Graph and Twitter tags are complete and point to real files', () => {
  for (const p of ['og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:alt', 'og:site_name']) {
    assert.ok(meta('property', p), `missing ${p}`);
  }
  assert.equal(meta('property', 'og:url'), ORIGIN);
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  const image = meta('property', 'og:image');
  assert.ok(image.startsWith(ORIGIN) && existsSync(new URL(image.slice(ORIGIN.length), root)));
});
test('JSON-LD parses and describes a free web app', () => {
  const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(raw, 'no JSON-LD block');
  const data = JSON.parse(raw);
  assert.equal(data['@type'], 'WebApplication');
  assert.equal(data.url, ORIGIN);
  assert.equal(data.offers.price, '0');
});
test('the page has crawlable text without JavaScript', () => {
  assert.match(html, /<h1>/);
  for (const drill of ['Acquire', 'Track', 'Hold', 'Twist', 'Coast', 'Spin']) assert.match(html, new RegExp(`<h3>${drill}</h3>`));
  assert.match(html, /<noscript>/);
});
test('favicon is linked and exists', () => {
  const href = html.match(/<link rel="icon" href="([^"]+)"/)?.[1];
  assert.ok(href && existsSync(new URL(href, root)));
});
test('robots.txt allows crawling and names the sitemap', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${ORIGIN}sitemap\\.xml$`, 'm'));
});
test('sitemap lists the canonical URL', () => {
  assert.match(read('sitemap.xml'), new RegExp(`<loc>${ORIGIN}</loc>`));
});
test('no third-party font requests (speed and GDPR)', () => {
  assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/);
  assert.doesNotMatch(read('css/style.css'), /fonts\.(googleapis|gstatic)\.com|@import url/);
});

test('self-hosted fonts are declared and the files exist', () => {
  const css = read('css/style.css');
  const files = [...css.matchAll(/url\(["']?\.\.\/(fonts\/[^"')]+\.woff2)["']?\)/g)].map(m => m[1]);
  assert.ok(files.length >= 5, `found ${files.length} font files`);
  for (const f of files) assert.ok(existsSync(new URL(f, root)), `${f} is missing`);
  for (const f of html.matchAll(/<link rel="preload" href="([^"]+\.woff2)"/g)) assert.ok(existsSync(new URL(f[1], root)), `${f[1]} is missing`);
});

test('font license texts ship with the fonts', () => {
  for (const f of ['fonts/OFL-Rajdhani.txt', 'fonts/OFL-IBM-Plex.txt']) {
    assert.match(read(f), /SIL OPEN FONT LICENSE Version 1\.1/, `${f} is not the OFL text`);
  }
});

test('a privacy section explains local storage, cookies and hosting, and is linked from the footer', () => {
  assert.match(html, /<h2 id="privacy">Privacy<\/h2>/);
  const section = html.split('id="privacy"')[1].split('</section>')[0];
  for (const word of [/cookies/i, /local storage/i, /Clear history/, /GitHub Pages/]) assert.match(section, word);
  assert.match(html, /<footer[\s\S]*href="#privacy"/);
});

test('the About text lives in a labelled Help dialog', () => {
  assert.match(html, /<dialog id="help" aria-labelledby="about-title">/);
  assert.match(html, /id="helpBtn"/);
  const dialog = html.split('<dialog')[1] ?? '';
  for (const drill of ['Acquire', 'Track', 'Hold', 'Twist', 'Coast', 'Spin']) assert.match(dialog, new RegExp(`<h3>${drill}</h3>`));
});

test('the About text is visible without JavaScript', () => {
  assert.match(html, /<noscript>\s*<style>[^<]*#help/);
});
