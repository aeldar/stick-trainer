# Stick Trainer: guide for AI agents

A static web app for joystick practice. Strict TypeScript, Vite, lit-html, valibot. No server.

## Commands

Use pnpm only.

- `pnpm start`: run locally
- `pnpm test`: build and test
- `pnpm check`: type check
- `pnpm lint`: format and lint check (`pnpm format` fixes formatting)

All of `test`, `check` and `lint` must pass.

## Code

- Functional style and strict static types. No classes or other object-oriented code.
- As few dependencies as possible. A new one needs an accepted ADR first
  ([ADR 0009](docs/adr/0009-adding-dependencies.md)).
- Tests sit next to the code.

## Saved data: read before changing what the app stores

Visitors' settings and history exist only in their browsers. A mistake here loses them for good.

**Any change of the stored format needs a new schema version and a migration**, including:

- a new, renamed or removed setting, drill, axis or option value
- a changed slider range
- a changed shape of a run or mapping, or a new or moved storage key

Never edit a released schema or migration. How to add a version:
[src/app/db/README.md](src/app/db/README.md#adding-a-version).

## Decisions

`docs/adr/` records why things are as they are. Read the related ones before changing a design.

When writing an ADR:

- Context states only the problem and constraints. Decision is short. No implementation details.
- Rejected proposals are recorded too.
- Link every mention of another ADR.
- Do not edit an accepted ADR, except to fix a mistake.
