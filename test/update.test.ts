import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('the badge is a button that opens a native popover, and the popover holds the reload button', async () => {
  const html = await read('src/index.html');
  assert.match(html, /<button type="button" class="ver" popovertarget="build">/);
  const pop = html.match(/<div id="build" popover[^>]*>([\s\S]*?)<\/div>\s*(?=<|$)/)?.[0] ?? '';
  assert.ok(pop, 'popover element');
  // Reload sits behind the deliberate act of opening the popover, never on the tiny badge itself.
  assert.match(pop, /<button type="button" id="reload"/);
  assert.doesNotMatch(
    html.match(/<button type="button" class="ver"[^>]*>[^<]*<\/button>/)![0],
    /reload/i,
  );
  // The update message starts hidden, and no default title tooltip is left on the badge.
  assert.match(pop, /id="build-new" hidden/);
  assert.doesNotMatch(html, /class="ver"[^>]*title=/);
});
test('the update indicator is a dot on the badge, not a second clickable thing', async () => {
  const css = await read('src/styles/global.css');
  // The stylesheet nests the rule inside `.ver { … }`.
  assert.match(css, /&\.has-update::after/);
});
test('main.ts mounts the update check, and the check has no dev special case', async () => {
  assert.match(await read('src/app/main.ts'), /mountUpdate\(\)/);
  assert.doesNotMatch(await read('src/app/ui/update.ts'), /['"]dev['"]/);
});
test('the popover has an up-to-date line and a Refresh action that looks like a link, both hidden at start', async () => {
  const html = await read('src/index.html');
  const pop = html.match(/<div id="build" popover[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? '';
  assert.match(pop, /id="build-ok" hidden>Up to date, checked <span id="build-ok-time"><\/span>/);
  assert.match(
    pop,
    /<button type="button" id="reload" class="link">Refresh<\/button> the page in the browser/,
  );
  assert.match(pop, /aria-live="polite"/);
  assert.match(await read('src/styles/global.css'), /\.link\s*\{[^}]*underline dotted/);
});

test('the popover is as wide as its longest line, so a message breaks only where it was broken on purpose', async () => {
  const css = await read('src/styles/global.css');
  assert.match(css, /#build\s*\{[^}]*width: max-content/);
  assert.doesNotMatch(css, /#build\s*\{[^}]*max-width: min\(320px/);
  // On a phone it sits against the screen's left margin, not against the badge, so it never touches the right edge.
  assert.match(css, /@media \(width <= 600px\)\s*\{\s*#build\s*\{[^}]*left: 8px/);
  // The update message is two short lines, each its own block, so neither is split mid-sentence on a wide screen.
  assert.match(
    await read('src/index.html'),
    /id="build-new" hidden><span>New version available \(<code id="build-new-id"><\/code>\)\.<\/span> <span><button/,
  );
});
