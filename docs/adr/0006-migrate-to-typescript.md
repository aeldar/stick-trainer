# 6. Migrate to TypeScript

Status: accepted, 2026-12-30. [ADR 0008](0008-build-with-vite.md) replaces "no bundler" and the compiler-only build.

## Context

The code is plain JavaScript, with no types:

- A wrong field name or value type shows up only when that code runs.
- The shape of the app state and of each drill's state is not written down. A reader has to work it out from the code.
- Some tools, such as validators, expect TypeScript or can do much less without it.
- Modern frontend work is mostly typed, so plain JavaScript is what a contributor does not expect.

Constraints: browsers run only JavaScript. Today the project has no dependencies and no build step, and we would
like to keep as much of that as we can.

## Decision

Move the app, tests and scripts to TypeScript, in strict mode and in one go. Vendored code stays as it is.

The TypeScript compiler checks the types and turns each source file into one JavaScript file. There is no
bundler. The compiler is the only new dependency, and only for development.

## Alternatives considered

- **JavaScript with types in comments (JSDoc), checked by the TypeScript compiler:** keeps the no build step
  and gives most of the type safety. But types in comments are long and awkward, and it is not the usual way
  to write typed code.
- **TypeScript with a bundler, such as Vite:** a live-reload server and simple use of libraries. But it brings
  many dependencies that a site of this size does not need.
- **Stay with plain JavaScript:** no work, and the problems above stay.

## Consequences

- We give up "no build step": the browser cannot load the source files, so they are compiled before a local run
  and before a deploy.
- We give up "no dependencies" for development: there is now an install step and a lock file. The site itself
  still ships no third-party libraries beyond what it ships today.
- Node runs the TypeScript tests and scripts directly, but it does not check types. The type check is a
  separate step, and a failing check must stop the deploy.
- TypeScript features that need extra code, such as enums, are not used, so that Node can run the source.
- Types are not checked while the app runs. Data from outside, such as saved settings, still needs its own
  checks. Adding a validator library is a separate decision: it would be the first library the site ships.
