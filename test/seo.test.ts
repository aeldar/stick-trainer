import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// The built site: this is what a visitor and a search engine get.
const root = new URL('../dist/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const stylesheet = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const html = read('index.html');
const ORIGIN = 'https://sticktrainer.eu/';

// First match of a tag attribute, e.g. meta[name=description] content.
const meta = (attr: string, name: string) =>
  html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
// Every JSON-LD block on the page, parsed, so each schema type can be checked on its own.
const ldBlocks = () =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1]),
  );
const ldOf = (type: string) => ldBlocks().find((b) => b['@type'] === type);
// Everything before the Help dialog: the app itself.
const page = html.split('<dialog')[0];
const dialog = html.split('<dialog')[1].split('</dialog>')[0];
const footer = html.split('<footer')[1];
const text = (s: string) =>
  s
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const DRILL_HEADINGS = [
  'Inertia',
  'Inertia Twist',
  'Flip and Burn',
  'Orbit',
  'Docking',
  'Acquire',
  'Track',
  'Hold',
  'Twist',
];
const DISCLAIMER = /Unofficial, not affiliated with Frontier Developments/;

test('title and description fit what search results show', () => {
  const title = html.match(/<title>([^<]*)<\/title>/)![1];
  assert.ok(title.length >= 20 && title.length <= 60, `title is ${title.length} chars`);
  const d = meta('name', 'description');
  assert.ok(d && d.length >= 70 && d.length <= 160, `description is ${d?.length} chars`);
});
test('title, description and social tags are general, with Elite Dangerous and flight assist off as examples', () => {
  assert.match(html.match(/<title>([^<]*)<\/title>/)![1], /Joystick Practice for Space Sims/);
  assert.match(meta('name', 'description')!, /Elite Dangerous/);
  assert.match(meta('name', 'description')!, /flight assist off/i);
  const social = (t: string) => meta(t.startsWith('og') ? 'property' : 'name', t);
  for (const t of ['og:title', 'twitter:title']) assert.match(social(t)!, /Space Sims/, t);
  for (const t of ['og:description', 'twitter:description'])
    assert.match(social(t)!, /Elite Dangerous/, t);
  assert.match(ldOf('WebApplication').description, /Elite Dangerous/);
});
test('the title has a visible tagline next to it', () => {
  const header = html.split('<header')[1].split('</header>')[0];
  assert.match(
    text(header.match(/<p class="tagline">([\s\S]*?)<\/p>/)?.[1] ?? ''),
    /^Joystick precision and inertia practice, for space sims like Elite Dangerous$/,
  );
});
test('canonical URL is the custom domain', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${ORIGIN}">`));
});
test('Open Graph and Twitter tags are complete and point to real files', () => {
  for (const p of [
    'og:title',
    'og:description',
    'og:url',
    'og:type',
    'og:image',
    'og:image:alt',
    'og:site_name',
  ]) {
    assert.ok(meta('property', p), `missing ${p}`);
  }
  assert.equal(meta('property', 'og:url'), ORIGIN);
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  const image = meta('property', 'og:image')!;
  assert.ok(image.startsWith(ORIGIN) && existsSync(new URL(image.slice(ORIGIN.length), root)));
});
test('JSON-LD parses and describes a free web app', () => {
  const data = ldOf('WebApplication');
  assert.ok(data, 'no WebApplication JSON-LD block');
  assert.equal(data.url, ORIGIN);
  assert.equal(data.offers.price, '0');
});
test('the page has crawlable text without JavaScript', () => {
  assert.match(html, /<h1>/);
  for (const drill of DRILL_HEADINGS) assert.match(html, new RegExp(`<h3>${drill}</h3>`));
  assert.match(html, /<noscript>/);
});
test('favicon is linked and exists', () => {
  const href = html.match(/<link rel="icon" href="([^"]+)"/)?.[1];
  assert.ok(href && existsSync(new URL(href.replace(/^\//, ''), root)));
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
  assert.doesNotMatch(stylesheet, /fonts\.(googleapis|gstatic)\.com|@import url/);
});

test('self-hosted fonts are declared and the files exist', () => {
  const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/g)]
    .map((m) => read(m[1]))
    .join('');
  const fonts = [...css.matchAll(/url\(["']?\/(assets\/[^"')]+\.woff2)["']?\)/g)].map((m) => m[1]);
  assert.equal(new Set(fonts).size, 5);
  for (const f of fonts) assert.ok(existsSync(new URL(f, root)), f);
  // A preload of another address than the stylesheet's would load the font twice.
  const preloads = [...html.matchAll(/<link rel="preload" href="\/([^"]+\.woff2)"/g)].map(
    (m) => m[1],
  );
  assert.equal(preloads.length, 2);
  for (const f of preloads) assert.ok(fonts.includes(f), `${f} is preloaded but not used`);
});

test('font license texts ship with the fonts', () => {
  for (const f of ['fonts/OFL-Rajdhani.txt', 'fonts/OFL-IBM-Plex.txt']) {
    assert.match(read(f), /SIL OPEN FONT LICENSE Version 1\.1/, `${f} is not the OFL text`);
  }
});

test('a privacy section explains local storage, cookies and hosting, and is linked from the footer', () => {
  assert.match(html, /<h2 id="privacy">Privacy<\/h2>/);
  const section = html.split('id="privacy"')[1].split('</section>')[0];
  for (const word of [/cookies/i, /local storage/i, /Clear history/, /GitHub Pages/])
    assert.match(section, word);
  assert.match(html, /<footer[\s\S]*href="#privacy"/);
});

test('the privacy section names GoatCounter as the one request to another site', () => {
  const section = html.split('id="privacy"')[1].split('</section>')[0];
  assert.match(section, /GoatCounter/);
  assert.doesNotMatch(section, /no analytics|no requests to other sites/i);
});

test('the About text lives in a labelled Help dialog', () => {
  assert.match(html, /<dialog id="help" aria-labelledby="about-title">/);
  assert.match(html, /id="helpBtn"/);
  for (const drill of DRILL_HEADINGS) assert.match(dialog, new RegExp(`<h3>${drill}</h3>`));
});

test('the About text is visible without JavaScript', () => {
  assert.match(html, /<noscript>\s*<style>[^<]*#help/);
});

// The build moves the stylesheet below this style, so it has to win by weight and not by order.
test('the no-JavaScript Help style outweighs the stylesheet', () => {
  assert.match(html, /<noscript><style>dialog#help\b/);
});

test('the Help dialog explains flight assist off and keeps it off the main page', () => {
  for (const word of [/Inertia and flight assist off/, /Elite Dangerous/, /FA off/])
    assert.match(dialog, word);
  assert.doesNotMatch(page, /id="fa-off"/);
});
test('the unofficial disclaimer is in the footer and the Help dialog', () => {
  assert.match(footer, DISCLAIMER);
  assert.match(dialog, DISCLAIMER);
});
