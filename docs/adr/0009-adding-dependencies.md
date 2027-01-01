# 9. Adding dependencies

Status: accepted, 2026-12-30

## Context

The project has aimed to have no dependencies, and the site to ship no third-party libraries beyond what it
already ships. A strict ban means writing and maintaining ourselves what others already do well.

Constraints: each dependency adds code we do not control, has to be updated, and can bring security problems.
A library that the site ships also makes the pages heavier for visitors.

## Decision

Dependencies are allowed, but we keep as few as we can. Each new one, for development or for the site, needs
an accepted ADR that justifies it, before it is added.

## Alternatives considered

- **Keep the ban:** nothing to update or to trust, but more code of our own.
- **Add dependencies freely:** least work at first, but they pile up and nobody remembers why each is there.

## Consequences

- Adding a dependency takes more work, which is intended.
- The dependencies we have today are covered by earlier ADRs ([0004](0004-visit-counting-goatcounter.md), [0006](0006-migrate-to-typescript.md), [0008](0008-build-with-vite.md)) and need no new ones.
- A rejected dependency is recorded too, so the question is not opened again without a new reason.
