# 13. Evolve saved data with migrations

Status: accepted, 2027-01-01

## Context

The format of the saved data has to change as the product evolves. Visitors already have data saved in older
formats, and a change made without care can lose it or break the app.

Constraints: visitors do not lose what they saved. The data is only in their browsers, so only the app can
change it, and a visitor may come back after many changes.

## Decision

Saved data carries a version and is upgraded by ordered migrations. Data without a version is the first
version.

## How it works

- One version covers everything the app saves. A schema describes all keys and their values, so a migration
  can split, join or move data between keys.
- Every format change adds a schema and a typed migration from the previous one. Neither is edited or removed
  later.
- Every part of a schema has a default that replaces an absent or wrong value. A bad entry of a list is
  dropped instead.
- Migrations only go forward.
- Migrations run only when the app loads, as early as possible and once, never while it is working.
- All data is upgraded in memory first. The old values are overwritten only if everything succeeds. No backup
  copies are kept.
- Data that cannot be read or upgraded stays unchanged, and nothing is saved over it. The app may choose
  instead to reset it to defaults, or to drop only the bad values.
- Data saved by a newer version of the app stays unchanged, and the app is told it is outdated.

## Alternatives considered

- **Guess the format from the shape of the data:** no version to keep, but the guesses get harder and less
  safe with each change.
- **A new key for each format:** old data stays untouched, but the app has to know every old key, and old
  copies pile up.
- **Reset the saved data when the format changes:** the least work, but visitors lose their data.

## Consequences

- Every change of the format needs a new version and a migration.
- Old schemas and migrations have to stay, for visitors who come back late.
