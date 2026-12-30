import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// Pages are checked as built; the scripts are checked as written.
const root = new URL('../dist/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const app = (path: string) => readFileSync(new URL(`../src/app/${path}`, import.meta.url), 'utf8');
const ORIGIN = 'https://sticktrainer.eu/';
const GUIDES = ['guides/flight-assist-off/', 'guides/flip-and-burn/', 'guides/joystick-setup/'];
const DISCLAIMER = /Unofficial, not affiliated with Frontier Developments/;

// The sitemap is the source of truth for "every page", so a new page cannot skip these checks.
const sitemapUrls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
// A clean URL ends in a slash and is served from that directory's index.html.
const fileFor = (url: string) => {
  const path = url.slice(ORIGIN.length);
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
};
const pages = sitemapUrls.map((url) => ({ url, file: fileFor(url), html: read(fileFor(url)) }));
const guides = pages.filter((p) => p.url !== ORIGIN);

const meta = (html: string, attr: string, name: string) =>
  html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
const titleOf = (html: string) => html.match(/<title>([^<]*)<\/title>/)?.[1];
const text = (s: string) =>
  s
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const ldBlocks = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1]),
  );

// Every href and src that stays on this site, resolved against the page's own URL.
const internalRefs = ({ url, html }: { url: string; html: string }) =>
  [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((ref) => !/^(mailto:|data:)/.test(ref))
    .map((ref) => new URL(ref, url))
    .filter((u) => u.origin + '/' === ORIGIN);

test('the sitemap lists the trainer and the three guides, once each', () => {
  assert.deepEqual(sitemapUrls, [ORIGIN, ...GUIDES.map((g) => ORIGIN + g)]);
});

test('every sitemap URL is a real file', () => {
  for (const { url, file } of pages)
    assert.ok(existsSync(new URL(file, root)), `${url} has no ${file}`);
});

test('robots.txt does not block any sitemap URL', () => {
  const robots = read('robots.txt');
  assert.doesNotMatch(robots, /^Disallow:\s*\S/m);
  assert.match(robots, new RegExp(`^Sitemap: ${ORIGIN}sitemap\\.xml$`, 'm'));
});

test('titles and descriptions fit search results and are unique', () => {
  for (const { url, html } of pages) {
    const title = titleOf(html),
      d = meta(html, 'name', 'description');
    assert.ok(
      title && title.length >= 20 && title.length <= 60,
      `${url} title is ${title?.length} chars`,
    );
    assert.ok(d && d.length >= 70 && d.length <= 160, `${url} description is ${d?.length} chars`);
  }
  assert.equal(new Set(pages.map((p) => titleOf(p.html))).size, pages.length, 'duplicate title');
  assert.equal(
    new Set(pages.map((p) => meta(p.html, 'name', 'description'))).size,
    pages.length,
    'duplicate description',
  );
});

test('each page has a canonical URL equal to its own sitemap URL', () => {
  for (const { url, html } of pages)
    assert.match(html, new RegExp(`<link rel="canonical" href="${url}">`), url);
});

test('Open Graph and Twitter tags match the page', () => {
  for (const { url, html } of guides) {
    assert.equal(meta(html, 'property', 'og:url'), url);
    assert.equal(meta(html, 'property', 'og:title'), titleOf(html));
    assert.equal(meta(html, 'name', 'twitter:title'), titleOf(html));
    const d = meta(html, 'name', 'description');
    assert.equal(meta(html, 'property', 'og:description'), d);
    assert.equal(meta(html, 'name', 'twitter:description'), d);
    assert.equal(meta(html, 'name', 'twitter:card'), 'summary_large_image');
    assert.equal(meta(html, 'property', 'og:type'), 'article');
    assert.equal(meta(html, 'property', 'og:site_name'), 'Stick Trainer');
    assert.ok(meta(html, 'property', 'og:image')?.startsWith(ORIGIN), url);
    assert.ok(meta(html, 'property', 'og:image:alt'), url);
  }
});

test('each page has exactly one H1', () => {
  for (const { url, html } of pages) assert.equal(html.match(/<h1[\s>]/g)?.length, 1, url);
});

test('each page carries the unofficial disclaimer', () => {
  for (const { url, html } of pages) assert.match(html, DISCLAIMER, url);
});

test('each guide links back to the trainer', () => {
  for (const { url, html } of guides) assert.match(html, /<a [^>]*href="\/"/, url);
});

test('the guides link to each other', () => {
  for (const g of guides) {
    for (const other of GUIDES.map((x) => ORIGIN + x).filter((x) => x !== g.url)) {
      assert.ok(
        internalRefs(g).some((u) => u.href === other),
        `${g.url} does not link to ${other}`,
      );
    }
  }
});

test('JSON-LD parses and matches the visible text', () => {
  for (const { url, html } of guides) {
    const blocks = ldBlocks(html);
    const article = blocks.find((b) => b['@type'] === 'TechArticle');
    assert.ok(article, `${url} has no TechArticle block`);
    assert.equal(article.headline, text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]));
    assert.equal(article.description, meta(html, 'name', 'description'));
    assert.equal(article.mainEntityOfPage, url);
    assert.equal(article.inLanguage, 'en');
  }
});

test('no FAQ structured data and no script on the guides', () => {
  for (const { url, html } of guides) {
    assert.doesNotMatch(html, /FAQPage/, url);
    // Only the JSON-LD block and the visit counter are scripts: the pages stay light.
    assert.equal(html.match(/<script\b/g)?.length, ldBlocks(html).length + 1, url);
  }
});

// ADR 0004: every page is counted, from our own copy of count.js, never from gc.zgo.at.
test('every page loads the visit counter from this site, async, once', () => {
  for (const { url, html } of pages) {
    const tags = html.match(/<script\b[^>]*data-goatcounter=[^>]*>/g) ?? [];
    assert.equal(tags.length, 1, url);
    assert.match(tags[0], /data-goatcounter="https:\/\/[a-z0-9.-]+\/count"/, url);
    assert.match(tags[0], /\sasync[\s>]/, url);
    assert.match(tags[0], /src="\/?js\/vendor\/count\.js"/, url);
  }
  assert.ok(existsSync(new URL('js/vendor/count.js', root)));
});

test('every internal link and asset resolves to a real file', () => {
  for (const page of pages) {
    for (const u of internalRefs(page)) {
      const file = fileFor(u.origin + u.pathname);
      assert.ok(
        existsSync(new URL(file, root)),
        `${page.url} points to ${u.pathname}, which has no file`,
      );
    }
  }
});

test('the guides reuse the site stylesheet', () => {
  for (const { url, html } of guides) {
    const href = html.match(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/)?.[1];
    assert.ok(href && read(href).includes('.guide'), url);
  }
});

test('the guides keep a general tone: vehicle, not ship, and no search or game-accuracy claims', () => {
  for (const { url, html } of guides) {
    const body = text(html.split('<body')[1]);
    assert.doesNotMatch(body, /\bships?\b/i, `${url} says ship`);
    assert.doesNotMatch(body, /rank(s|ing)? (first|higher|#1)|number one|guaranteed/i, url);
    assert.doesNotMatch(body, /exactly (like|match)|matches the game/i, url);
  }
});

test('the joystick page describes two-device support accurately', () => {
  const t = text(guides.find((g) => g.url.endsWith('joystick-setup/'))!.html);
  assert.doesNotMatch(t, /not supported yet/i);
  assert.match(t, /Chrome-based browsers list each stick separately/);
  assert.match(t, /#2/);
  // No hardware claims: the feature is not tested on named devices.
  assert.doesNotMatch(t, /tested (with|on)/i);
});

test('the trainer page links to every guide from the footer, and the Help dialog mentions them', () => {
  const index = read('index.html');
  const footer = index.split('<footer')[1];
  const dialog = index.split('<dialog')[1].split('</dialog>')[0];
  for (const g of GUIDES) assert.match(footer, new RegExp(`href="${g}"`), g);
  assert.match(dialog, /href="guides\/flight-assist-off\/"/);
  // Apart from the header menu, the main page body stays the app: no guide text or guide links before the dialog.
  assert.doesNotMatch(
    index.split('<dialog')[0].replace(/<header[\s\S]*?<\/header>/, ''),
    /guides\//,
  );
});

test('the header has a Guides menu with every guide, and Help is an icon button with a name', () => {
  const index = read('index.html');
  const header = index.split('<header')[1].split('</header>')[0];
  const menu = header.match(/<details class="menu"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
  assert.match(menu, /<summary[^>]*>\s*Guides\s*<\/summary>/);
  for (const g of GUIDES) assert.match(menu, new RegExp(`<a href="${g}"`), g);
  // The button stays #helpBtn so the dialog wiring is unchanged; the "?" has no text of its own, so it needs a label.
  assert.match(header, /<button id="helpBtn"[^>]*aria-label="Help"[^>]*>\s*\?\s*<\/button>/);
});

test('the header has a Feedback menu with the email and the GitHub bug link', () => {
  const header = read('index.html').split('<header')[1].split('</header>')[0];
  const menu =
    [...header.matchAll(/<details class="menu"[^>]*>([\s\S]*?)<\/details>/g)]
      .map((m) => m[1])
      .find((m) => /Feedback/.test(m)) ?? '';
  assert.match(menu, /href="mailto:feedback@sticktrainer\.eu"/);
  assert.match(menu, /id="reportBug"[^>]*>Report a bug on GitHub</);
  assert.match(menu, /href="https:\/\/github\.com\/aeldar\/stick-trainer\/discussions"/);
});

test('the header keeps to Guides, Feedback and Help, and the Support me card closes the side column', () => {
  const index = read('index.html');
  const header = index.split('<header')[1].split('</header>')[0];
  assert.equal([...header.matchAll(/<details class="menu"/g)].length, 2);
  const setup = index.split('<aside class="setup">')[1].split('</aside>')[0];
  assert.match(setup, /<h2>Support me<\/h2>/);
  assert.match(setup, /href="https:\/\/liberapay\.com\/aeldar\/donate"/);
  assert.match(setup, /href="https:\/\/ko-fi\.com\/C2W02CFU9U"/);
});

test('the menu script closes the menu on Escape and on a click outside', () => {
  const js = app('ui/menu.ts');
  assert.match(js, /Escape/);
  assert.match(js, /addEventListener\('click'/);
  assert.match(app('main.ts'), /mountMenu/);
});

test('every guide footer offers the feedback email and Discussions', () => {
  for (const g of GUIDES) {
    const footer = read(g + 'index.html').split('<footer')[1];
    assert.match(footer, /href="mailto:feedback@sticktrainer\.eu"/, g);
    assert.match(footer, /href="https:\/\/github\.com\/aeldar\/stick-trainer\/discussions"/, g);
  }
});
