# 7. Separate source and build folders, tests next to the code

Status: accepted, 2026-12-30. [ADR 0008](0008-build-with-vite.md) changes the build, the local run and the folders inside `src/`.

## Context

The files of the site sit in the repository root, mixed with documents, tests, tools and configuration:

- A reader cannot tell which files are part of the site and which only support the project.
- The list of what gets deployed is kept by hand. A new file or folder that is left off the list is missing on
  the live site.
- A local run serves the whole repository, so such a file still works locally and the mistake is not seen.
- Tests sit in one folder, apart from the code. It is not clear which file a test covers, or which files have
  none. Some test files cover several files, and others check a whole feature, under the same kind of name.
- [ADR 0006](0006-migrate-to-typescript.md) adds compiled files. In this layout they would sit next to their sources.

Constraints: the public addresses of the site do not change, because search engines, bookmarks and the visit
counter use them. This change adds no bundler and no dependencies.

## Decision

Separate the source of the site from the rest of the project, and add a build step:

- The site's source lives in `src/`.
- The build writes `dist/`, and only `dist/` is served and deployed.
- Tests sit next to the code they test.

This is done before [ADR 0006](0006-migrate-to-typescript.md).

## How it works

```
src/       the site, with a .test file next to each tested file
dist/      build output, not in git
scripts/   build, deploy and local server, with their tests
test/      feature tests only
docs/
```

- **Source:** `src/` holds everything the site serves, laid out as the site is: the pages, styles, scripts,
  fonts, images, and files such as `robots.txt` and `sitemap.xml`. Every file in it is a file on the site,
  except tests.
- **Build:** for now it only makes `dist/` a fresh copy of `src/`, without the tests. The TypeScript compiler
  is added to it later.
- **Deploy:** the build id, the cache stamps and the sitemap dates stay deploy-only steps that work on `dist/`,
  so a local build still shows `dev` ([ADR 0001](0001-versioning-scheme.md)).
- **Local run:** the server serves `dist/` and rebuilds it when a source file changes. A page reload shows the
  change. The server is a tool and lives in `scripts/`.
- **Tests of one file:** next to it, with the same name and `.test` before the extension: `mouse.js` and
  `mouse.test.js`. This holds in `src/` and in `scripts/`. A test file covers one source file.
- **Tests of a feature** that spans several files: in `test/`, named after the feature. Today these are
  `seo`, `guides`, `wiring`, `update`, `keys` and `groups`.

## Alternatives considered

- **A second folder, `public/`, for files copied as they are**, as Vite and Astro do: without a bundler, pages
  and styles are also copied as they are, so it is unclear what belongs where.
- **Only code in `src/`, the pages and assets stay in the root:** the root stays crowded, and the deploy list
  stays by hand.
- **The local server serves `src/` directly:** no build while working. But it stops working with [ADR 0006](0006-migrate-to-typescript.md), and
  until then a local run is not what gets deployed.
- **All tests in `test/`, as today, or in a copy of the `src/` tree there:** `src/` holds only site files and the
  build has nothing to leave out. But a test is far from its code, and a copied tree has to be kept in step.
- **`.spec` names**, common with other test tools: Node does not look for them. Plain `node --test` would run
  nothing and still report success, so every place that runs the tests would have to name the files.
- **Keep `dist/` in git:** no build at deploy time, but every change appears twice and the two can differ.
- **Keep the current layout:** no work, and the problems above stay.

## Consequences

- The site itself does not change. Paths in tests, scripts, the deploy workflow and the README do.
- The build, and later the TypeScript compiler, have to leave the tests out of `dist/`.
- A local run needs the build step. The server runs it, so starting the project is still one command.
- The sitemap dates come from git, so after the move every page shows the date of the move once, although its
  text did not change.
- Older ADRs and plans keep the old paths. They describe the project as it was.
