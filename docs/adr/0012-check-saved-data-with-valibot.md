# 12. Check saved data with valibot

Status: accepted, 2027-01-01

## Context

The browser's local storage holds all the data the app keeps for a visitor, such as settings and history. It
is the app's only database.

- The app uses what it reads without checking it, so one bad value can break the app.
- The types of the data are written by hand and can drift from what is really stored.

Constraints: visitors do not lose what they saved, the site stays light, and each new dependency needs a
reason ([ADR 0009](0009-adding-dependencies.md)).

## Decision

Describe the saved data once, and check it with valibot.

## Alternatives considered

- **Hand-written checks:** nothing new to ship, but more code of our own, and the checks and the types can
  still drift apart.
- **Zod:** well known and does the same job, but it makes the site heavier.
- **Keep trusting the saved data:** no work, and the problems above stay.

## Consequences

- The site ships one more third-party library. This changes the constraint in [ADR 0008](0008-build-with-vite.md).
- A change to the saved data is described in one place.
