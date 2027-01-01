# 14. Separate settings and history

Status: accepted, 2027-01-01. Not built yet.

## Context

Settings and history are saved together as one value, but they change for different reasons and at different
rates. One damaged or reset value puts both at risk.

Constraints: visitors do not lose what they saved.

## Decision

Keep settings and history under separate keys.

## Alternatives considered

- **One key for both:** nothing to move, but the risk stays.

## Consequences

- Each part can change or be reset without touching the other.
- Data that visitors already saved has to be moved with a migration ([ADR 0013](0013-evolve-saved-data-with-migrations.md)).
