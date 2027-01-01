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

## Alternatives considered

- **Guess the format from the shape of the data:** no version to keep, but the guesses get harder and less
  safe with each change.
- **A new key for each format:** old data stays untouched, but the app has to know every old key, and old
  copies pile up.
- **Reset the saved data when the format changes:** the least work, but visitors lose their data.

## Consequences

- Every change of the format needs a new version and a migration.
- Old migrations have to stay, for visitors who come back late.
