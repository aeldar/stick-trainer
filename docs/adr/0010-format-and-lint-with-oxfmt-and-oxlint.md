# 10. Format and lint with Oxfmt and Oxlint

Status: accepted, 2026-12-30

## Context

Nothing sets how the code is laid out or checks it beyond types:

- Layout depends on who wrote the code. About one line in ten of the app code is longer than 120 characters,
  which makes it hard to read and review.
- Some likely mistakes pass the type check, such as a promise that nothing waits for.

We want formatting that is predictable, tools that run fast and tooling that is current. The project is tiny,
so a problem with a young tool is cheap to work around or undo.

Constraints: we keep as few dependencies as we can ([ADR 0009](0009-adding-dependencies.md)), and the site must not get heavier for visitors.

## Decision

Format the code with Oxfmt and lint it with Oxlint, including the rules that need types. Unformatted code or a
lint error stops the deploy. We accept that Oxfmt is not stable yet.

## How it works

- Oxfmt formats the TypeScript and CSS, including HTML templates inside the code. Hand-written HTML pages and
  Markdown are left as they are.
- Oxfmt keeps its default settings, except that strings stay in single quotes.
- The development dependencies are `oxfmt`, `oxlint` and `oxlint-tsgolint`, the last one for the rules that
  need types. Their versions are exact, so the output changes only when we update them.
- One command checks both. CI runs it next to the type check.

## Alternatives considered

- **Prettier and ESLint:** the most used and the most stable. They are slower, and the TypeScript plugin for
  ESLint does not support the TypeScript version we use (it stops below 6.1).
- **Biome:** one stable tool for both jobs. It works out types by itself instead of asking the TypeScript
  compiler, so its rules that need types cover less.
- **dprint:** a fast formatter, but no linter, and few projects use it.
- **Neither:** no new dependencies, and the problems above stay.

## Consequences

- All code is reformatted once, in a commit of its own that `git blame` is set to skip.
- Files get longer.
- An Oxfmt update may change the layout of files that nobody edited.
- The site itself does not change.
