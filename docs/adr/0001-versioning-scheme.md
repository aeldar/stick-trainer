# 1. Versioning scheme: date, commit count and hash (the build id)

Status: accepted, 2026-12-15. The popover in "How it works" was added by [ADR 0002](0002-update-check.md).

## Context

The site deploys to GitHub Pages on every push to `main`. There are no releases, so a hand-bumped version
number in `package.json` (SemVer) would say little and would be forgotten. Calendar versioning (CalVer)
fits better. We want a version on the page, which we call the build id, that helps with bug reports
("which build?"), does not get in the way, needs no manual step, points at the exact commit, and sorts in
time order.

## Decision

The version of the site is a build id of the form `YYYYMMDD.N.hash`: the commit date, the commit count and
the commit hash. CI writes it into the deployed page, which shows it in a small badge next to the title.

## How it works

- `YYYYMMDD` is the commit date in UTC, so it does not depend on anyone's timezone.
- `N` is the number of commits on `main` (`git rev-list --count HEAD`), padded to 4 digits so that it still
  sorts as text after 99 and 999. It breaks ties between builds on the same day.
- `hash` is the first 7 characters of the commit hash. It is the exact identity.
- Example: `20261215.0026.93e3b72`.
- The badge sits next to the title, outside the `<h1>`. It shows `v` and the date only, such as `v20261215`.
  Opening it shows the full id in a popover.
- The deploy step in CI (`scripts/build-id.js`) writes the id into the deployed `index.html`. A local run
  shows `dev`. The version field in `package.json` is not used.

## Alternatives considered

- **SemVer in `package.json`:** needs a manual bump and means little for continuous deployment.
- **Hash only:** exact, but it does not sort and does not say what is newer.
- **Date and a time of day (`HHMM`) instead of the count:** stable under rewritten history, but longer
  and it does not say how many builds came before.
- **A leading "class" number (`0.2026…`):** it would be the same value every time and it looks like
  SemVer. It can be added later in front of the date and still sorts correctly.

## Consequences

- No manual version step. The same commit always gives the same id.
- Rewriting history (amend, rebase, squash) can repeat the date and the number on a different commit.
  The hash stays unique, but then the order of the two is unclear. We accept this, because it is rare
  and the hash still names the code exactly.
- The count needs the full git history. CI already fetches it (`fetch-depth: 0`) for the sitemap dates.
