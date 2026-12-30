import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHECK_GAP, LEAN_GAP, OPEN_GAP, checkGap, dueToCheck, parseVersion, verdict, whileVisible } from '../src/js/ui/update.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const ID = '20261215.0026.93e3b72', NEXT = '20261216.0029.abc1234';

test('parseVersion accepts a build id, also with a trailing newline, and nothing else', () => {
  assert.equal(parseVersion(`${ID}\n`), ID);
  assert.equal(parseVersion('  ' + ID + '  '), ID);
  // Pages can answer a missing file with an HTML page, which must never look like a new version.
  for (const bad of ['', 'dev', '<!doctype html><title>404</title>', '20261215.26.93e3b72', '20261215.0026.93E3B72', `${ID} ${NEXT}`]) {
    assert.equal(parseVersion(bad), null, JSON.stringify(bad));
  }
});
test('dueToCheck: the first time, then not again until the gap has passed', () => {
  assert.equal(dueToCheck(null, 1000), true);
  assert.equal(dueToCheck(1000, 1000 + CHECK_GAP - 1), false);
  assert.equal(dueToCheck(1000, 1000 + CHECK_GAP), true);
});
test('the gap is at least the 10 minutes Pages caches a file', () => {
  assert.ok(CHECK_GAP >= 10 * 60 * 1000);
});

test('the badge is a button that opens a native popover, and the popover holds the reload button', async () => {
  const html = await read('src/index.html');
  assert.match(html, /<button type="button" class="ver" popovertarget="build">/);
  const pop = html.match(/<div id="build" popover[^>]*>([\s\S]*?)<\/div>\s*(?=<|$)/)?.[0] ?? '';
  assert.ok(pop, 'popover element');
  // Reload sits behind the deliberate act of opening the popover, never on the tiny badge itself.
  assert.match(pop, /<button type="button" id="reload"/);
  assert.doesNotMatch(html.match(/<button type="button" class="ver"[^>]*>[^<]*<\/button>/)[0], /reload/i);
  // The update message starts hidden, and no default title tooltip is left on the badge.
  assert.match(pop, /id="build-new" hidden/);
  assert.doesNotMatch(html, /class="ver"[^>]*title=/);
});
test('the update indicator is a dot on the badge, not a second clickable thing', async () => {
  const css = await read('src/css/style.css');
  // The stylesheet nests the rule inside `.ver { … }`.
  assert.match(css, /&\.has-update::after/);
});
test('main.js mounts the update check, and the check has no dev special case', async () => {
  assert.match(await read('src/js/main.js'), /mountUpdate\(\)/);
  assert.doesNotMatch(await read('src/js/ui/update.js'), /['"]dev['"]/);
});

// A fake page and fake timers: the real ones cannot be observed from a test, and what matters is that no timer exists while hidden.
const fakePage = hidden => {
  const doc = Object.assign(new EventTarget(), { hidden });
  const timers = new Map();
  let next = 1;
  // Like the browser's own timers, these refuse to run as a method of another object ("Illegal invocation").
  const api = {
    setTimeout: function (fn, ms) { if (this !== undefined) throw new TypeError('Illegal invocation'); timers.set(next, { fn, ms }); return next++; },
    clearTimeout: function (id) { if (this !== undefined) throw new TypeError('Illegal invocation'); timers.delete(id); }
  };
  const show = hidden_ => { doc.hidden = hidden_; doc.dispatchEvent(new Event('visibilitychange')); };
  return { doc, timers, api, show, fire: () => { const [[id, t]] = [...timers]; timers.delete(id); return t.fn(); } };
};

test('a page that starts hidden has no timer and makes no check', () => {
  const p = fakePage(true), calls = [];
  whileVisible(p.doc, () => calls.push('check'), 3600000, p.api);
  assert.equal(p.timers.size, 0);
  assert.deepEqual(calls, []);
});
test('a page that starts visible schedules one timer for the interval, without checking right away', () => {
  const p = fakePage(false), calls = [];
  whileVisible(p.doc, () => calls.push('check'), 3600000, p.api);
  assert.equal(p.timers.size, 1);
  assert.equal([...p.timers.values()][0].ms, 3600000);
  assert.deepEqual(calls, []);
});
test('hiding the tab cancels the timer, so nothing wakes the page while the user is elsewhere', () => {
  const p = fakePage(false);
  whileVisible(p.doc, () => {}, 3600000, p.api);
  p.show(true);
  assert.equal(p.timers.size, 0);
});
test('showing the tab again checks once and starts a fresh timer, however long it was hidden', () => {
  const p = fakePage(true), calls = [];
  whileVisible(p.doc, () => calls.push('check'), 3600000, p.api);
  p.show(false);
  assert.deepEqual(calls, ['check']);
  assert.equal(p.timers.size, 1);
  p.show(true); p.show(false);
  assert.equal(p.timers.size, 1);
  assert.deepEqual(calls, ['check', 'check']);
});
test('when the timer fires while visible it checks and schedules the next one', async () => {
  const p = fakePage(false), calls = [];
  whileVisible(p.doc, async () => { calls.push('check'); }, 3600000, p.api);
  await p.fire();
  assert.deepEqual(calls, ['check']);
  assert.equal(p.timers.size, 1);
});
test('the update check uses no interval timer', async () => {
  assert.doesNotMatch(await read('src/js/ui/update.js'), /setInterval/);
});

test('checkGap: the normal gap when the connection looks fine or tells nothing', () => {
  // Safari and Firefox have no connection info at all, so undefined must mean normal.
  assert.equal(checkGap(undefined), CHECK_GAP);
  assert.equal(checkGap({}), CHECK_GAP);
  assert.equal(checkGap({ saveData: false, type: 'wifi', effectiveType: '4g' }), CHECK_GAP);
});
test('checkGap: the long gap on data saver, a mobile network or a slow link', () => {
  assert.equal(checkGap({ saveData: true, effectiveType: '4g' }), LEAN_GAP);
  assert.equal(checkGap({ type: 'cellular', effectiveType: '4g' }), LEAN_GAP);
  for (const effectiveType of ['slow-2g', '2g', '3g']) assert.equal(checkGap({ effectiveType }), LEAN_GAP, effectiveType);
});
test('the long gap is much longer than the normal one', () => {
  assert.ok(LEAN_GAP >= 6 * 60 * 60 * 1000);
});
test('dueToCheck takes the gap, so the same last check can be due on wifi and not on mobile data', () => {
  const last = 1000, now = last + CHECK_GAP + 1;
  assert.equal(dueToCheck(last, now, checkGap({ type: 'wifi' })), true);
  assert.equal(dueToCheck(last, now, checkGap({ type: 'cellular' })), false);
  assert.equal(dueToCheck(last, last + LEAN_GAP, LEAN_GAP), true);
});
test('the check reads the connection when it runs, and does nothing while offline', async () => {
  const src = await read('src/js/ui/update.js');
  // Read at check time: a phone can move from wifi to mobile data while the page stays open.
  assert.match(src, /checkGap\(navigator\.connection\)/);
  assert.match(src, /navigator\.onLine === false/);
});

test('verdict: no claim without an answer, up to date on the same id, update on a different one', () => {
  assert.equal(verdict(ID, null), 'unknown');
  assert.equal(verdict(ID, ID), 'current');
  assert.equal(verdict(ID, NEXT), 'update');
  // A local `dev` page that finds no file claims nothing, so it needs no special case.
  assert.equal(verdict('dev', null), 'unknown');
  // Only equality is compared, never order, so amended or rolled-back builds are updates too.
  assert.equal(verdict(NEXT, ID), 'update');
  assert.equal(verdict('dev', ID), 'update');
});
test('opening the popover may check again after a short gap of its own, shorter than the background one', () => {
  assert.ok(OPEN_GAP >= 30 * 1000, 'not so short that rapid opening makes a request each time');
  assert.ok(OPEN_GAP < CHECK_GAP);
  assert.equal(dueToCheck(1000, 1000 + OPEN_GAP - 1, OPEN_GAP), false);
  assert.equal(dueToCheck(1000, 1000 + OPEN_GAP, OPEN_GAP), true);
});
test('the popover has an up-to-date line and a Refresh action that looks like a link, both hidden at start', async () => {
  const html = await read('src/index.html');
  const pop = html.match(/<div id="build" popover[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? '';
  assert.match(pop, /id="build-ok" hidden>Up to date, checked <span id="build-ok-time"><\/span>/);
  assert.match(pop, /<button type="button" id="reload" class="link">Refresh<\/button> the page in the browser/);
  assert.match(pop, /aria-live="polite"/);
  assert.match(await read('src/css/style.css'), /\.link\s*\{[^}]*underline dotted/);
});
test('opening the popover triggers a check, with its own gap and not the background one', async () => {
  const src = await read('src/js/ui/update.js');
  assert.match(src, /addEventListener\('toggle'/);
  assert.match(src, /check\(OPEN_GAP\)/);
});

test('the popover is as wide as its longest line, so a message breaks only where it was broken on purpose', async () => {
  const css = await read('src/css/style.css');
  assert.match(css, /#build\s*\{[^}]*width: max-content/);
  assert.doesNotMatch(css, /#build\s*\{[^}]*max-width: min\(320px/);
  // On a phone it sits against the screen's left margin, not against the badge, so it never touches the right edge.
  assert.match(css, /@media \(width <= 600px\)\s*\{\s*#build\s*\{[^}]*left: 8px/);
  // The update message is two short lines, each its own block, so neither is split mid-sentence on a wide screen.
  assert.match(await read('src/index.html'), /id="build-new" hidden><span>New version available \(<code id="build-new-id"><\/code>\)\.<\/span> <span><button/);
});
