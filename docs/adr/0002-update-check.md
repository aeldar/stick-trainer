# 2. Update check: poll a version file and show a quiet indicator

Status: accepted, 2026-12-15. [ADR 0003](0003-version-popover-opens-on-click.md) says why the popover opens on click.

## Context

The site is static, on GitHub Pages, and deploys on every push. Pages caches every file for 10 minutes and
we cannot change that. A tab can stay open for hours, so a user may run an old build without knowing it.
We want them to find out about a newer build without surprise reloads and without a heavy mechanism.

## Decision

The page checks a `version.txt` file on the server for a newer build and, when it finds one, shows a small
amber dot on the version badge. The user reloads when they want to. The page never reloads itself.

## How it works

- The deploy writes `version.txt` next to `index.html`. It holds only the build id from [ADR 0001](0001-versioning-scheme.md).
- The page knows its own build id (`data-build` on the popover) and compares it with `version.txt`.
  Any different id counts as an update. Order is not compared, so amended commits and rollbacks work too.
- It checks when the tab becomes visible again and once an hour while visible, never more often than every
  10 minutes. While the tab is hidden there is no timer and no request: the Page Visibility API cancels the
  hourly timer when the tab is hidden and sets it again when the tab is visible. The request uses
  `cache: 'no-store'`. An answer that does not look like a build id (an HTML
  error page, an empty file) is ignored, and so is any failed request.
- On data saver, a mobile network or a slow link (`saveData`, `type: cellular`, `effectiveType` 3g or slower
  from the Network Information API) the gap between checks grows from 10 minutes to 6 hours. The connection
  is read at each check, because a phone can change network while the page is open. Nothing is requested
  while the browser reports it is offline.
- There is no special case for local development. A local run has no `version.txt`, so it finds nothing.
  To try the indicator, put a file `version.txt` with a different build id next to `index.html`.
- The dot is the only indicator on the page. Nothing else appears and nothing new is clickable.
- The version badge is a button that opens a native popover (the HTML `popover` attribute, no script
  needed). It shows the build id and what the last check found:
  - no answer (no check yet, failed or offline): nothing more, because the page does not know;
  - same id: "Up to date, checked 14:05". The time is shown because on a phone the check can be hours old;
  - different id: "New version available" and a Refresh action that looks like a link (dotted underline) and
    reloads the page. It is in the popover only, so it cannot be clicked by accident.

  Opening the popover also checks, if the last check is older than a minute, on any connection, because
  opening it is a deliberate act. It is placed under the badge with CSS anchor positioning where available.

## Alternatives considered

- **Service worker:** heavy, and a bug in it can pin users to an old build.
- **Automatic reload:** it would end a run in progress.
- **A tiny always-visible refresh button:** easy to click by accident.
- **A toast or banner:** more intrusive than a dot.
- **A title tooltip:** it cannot hold a button, and the default look is poor.

## Consequences

- One tiny same-origin request at most every 10 minutes while the page is visible. No data is sent.
- Because of the Pages cache, an update may show up a few minutes after a deploy, and one reload may still
  return the old page. The dot then stays or comes back. It does no harm.
- The Network Information API exists only in Chromium browsers (Chrome and Edge, including Android).
  Safari and Firefox give no signal, so there the normal gap is kept. The request is under a kilobyte, and
  on a phone a hidden tab makes none, so this is accepted.
- It relies on the Popover API, which current browsers have. Without CSS anchor positioning the popover
  appears in the centre of the page instead of under the badge, which still works.
