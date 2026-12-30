// Quiet update check (see docs/adr/0002-update-check.md): compare the build this page runs with `version.txt` on the server.
// A newer build only puts a dot on the version badge and a message in its popover. The page is never reloaded for the user.
// "Up to date" is said only after a check that really matched, with its time; without an answer the page claims nothing.
import { $ } from './dom.ts';

// The Network Information API is missing from TypeScript's DOM types, so only the parts read here are declared.
interface Connection {
  readonly saveData?: boolean;
  readonly type?: string;
  readonly effectiveType?: string;
}
declare global {
  interface Navigator {
    readonly connection?: Connection;
  }
}
// The handle's type differs between browser and Node, and nothing here looks inside it.
export interface Timers {
  setTimeout(this: void, fn: () => void, ms: number): unknown;
  clearTimeout(this: void, id: unknown): void;
}

const BUILD_ID = /^\d{8}\.\d{4}\.[0-9a-f]{7}$/;
// GitHub Pages caches every file for 10 minutes, so asking more often cannot find anything new.
export const CHECK_GAP = 10 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// Anything that is not a build id (an HTML error page, an empty file) counts as no answer.
export const parseVersion = (text: string) => (BUILD_ID.test(text.trim()) ? text.trim() : null);
// Only equality is compared, never order, so an amended commit or a rollback is an update too. A local `dev` page
// takes this same path: it simply never finds a version.txt, or finds one that differs.
// 'unknown' means no answer, so no claim either way.
export const verdict = (current: string, remote: string | null) =>
  remote === null ? 'unknown' : remote === current ? 'current' : 'update';
export const dueToCheck = (last: number | null, now: number, gap = CHECK_GAP) =>
  last === null || now - last >= gap;

// On data saver, a mobile network or a slow link the gap grows, so a phone is not woken for a 20-byte file more than a few
// times a day. The Network Information API only exists in Chromium browsers; where it is missing the normal gap is kept.
// https://developer.mozilla.org/en-US/docs/Web/API/Network_Information_API
export const LEAN_GAP = 6 * 60 * 60 * 1000;
// Opening the popover is a deliberate act, so it may check on any connection; the short gap only stops a request per click.
export const OPEN_GAP = 60 * 1000;
export const checkGap = (conn: Connection | undefined) =>
  // A missing effectiveType is simply not in the list.
  conn?.saveData ||
  conn?.type === 'cellular' ||
  ['slow-2g', '2g', '3g'].includes(conn?.effectiveType ?? '')
    ? LEAN_GAP
    : CHECK_GAP;

// Runs `run` every `every` ms, but only while the tab is visible. A hidden tab has no timer at all, so it is not woken up,
// and coming back to it checks right away. The Page Visibility API: https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
// `timers` is a parameter so a test can watch which timers exist.
export const whileVisible = (
  doc: Document,
  run: () => unknown,
  every: number,
  timers: Timers = { setTimeout, clearTimeout },
): void => {
  // Taken out of the object: the browser's timers throw "Illegal invocation" when called as methods of anything but window.
  const { setTimeout: set, clearTimeout: clear } = timers;
  let id: unknown = null;
  const schedule = () => {
    id = set(async () => {
      await run();
      schedule();
    }, every);
  };
  const stop = () => {
    clear(id);
    id = null;
  };
  doc.addEventListener('visibilitychange', () => {
    stop();
    if (!doc.hidden) {
      run();
      schedule();
    }
  });
  if (!doc.hidden) schedule();
};

export const mountUpdate = () => {
  const pop = $('#build'),
    badge = $('.ver'),
    current = pop.dataset.build!;
  let last: number | null = null,
    found = false;

  const clock = new Intl.DateTimeFormat([], { timeStyle: 'short' });

  const show = (kind: 'current' | 'update', remote: string | null, at: number) => {
    if (kind === 'current') {
      $('#build-ok-time').textContent = clock.format(at);
      $('#build-ok').hidden = false;
      return;
    }
    found = true;
    badge.classList.add('has-update');
    badge.setAttribute('aria-label', `${badge.textContent}, new version available`);
    $('#build-ok').hidden = true;
    $('#build-new-id').textContent = remote;
    $('#build-new').hidden = false;
  };

  // The connection is read here, not once at start: a phone can move from wifi to mobile data while the page stays open.
  const check = async (gap = checkGap(navigator.connection)) => {
    const now = Date.now();
    if (found || document.hidden || navigator.onLine === false || !dueToCheck(last, now, gap))
      return;
    last = now;
    try {
      // no-store skips the browser cache; the server side can still lag a few minutes behind a deploy.
      const res = await fetch('version.txt', { cache: 'no-store' });
      const remote = res.ok ? parseVersion(await res.text()) : null;
      const kind = verdict(current, remote);
      if (kind !== 'unknown') show(kind, remote, now);
    } catch {
      /* offline: the next visit or hour tries again */
    }
  };

  $('#reload').addEventListener('click', () => location.reload());
  pop.addEventListener('toggle', (e) => {
    if (e.newState === 'open') void check(OPEN_GAP);
  });
  whileVisible(document, check, HOUR);
};
