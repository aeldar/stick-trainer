# 8. Build with Vite, with TypeScript and CSS modules

Status: accepted, 2026-12-30. [ADR 0009](0009-adding-dependencies.md) allows new libraries, each with its own ADR. [ADR 0010](0010-format-and-lint-with-oxfmt-and-oxlint.md) adds format and
lint checks before a deploy, and [ADR 0011](0011-render-panels-with-lit-html.md) adds a library to the site.

## Context

[ADR 0006](0006-migrate-to-typescript.md) moves the code to TypeScript and [ADR 0007](0007-source-and-build-folders.md) adds a build step. Both keep the build tools our own:

- The build, the local server and the cache busting are our own code, with our own tests. Each new need adds
  more of it, and a contributor has to learn it before changing anything.
- A local run does not reload the page by itself after a change.
- All styles are in one file, far from the code that creates the styled elements. It is hard to tell which
  rules belong to which part, or which are no longer used.
- Frontend work is usually done with common tools, so our own ones are what a contributor does not expect.

Constraints: the public addresses of the pages do not change. The pages stay readable without JavaScript, by
people and search engines. The site ships no third-party libraries beyond what it ships today.

## Decision

Build the site with Vite, write the code in TypeScript in strict mode, and keep the styles of the parts that
the code creates in CSS modules next to that code. No UI framework.

## How it works

```
src/
  index.html, guides/   the pages; the folder of a page is its address
  app/                  code, with its .test and .module.css files next to it
  styles/               global styles and fonts
public/                 copied to the site as they are
scripts/                deploy and demo scripts, with their tests
test/                   feature tests
dist/                   build output, not in git
```

- **Pages** are written by hand in HTML. `public/` holds what needs no processing: the favicon, images,
  `robots.txt`, `sitemap.xml`, the font licences and the visit counter ([ADR 0004](0004-visit-counting-goatcounter.md)).
- **Styles:** a rule goes into a module when only the code creates or shows the elements that use it: the
  input and drill buttons, the axis rows and their mapping panel, the setting sliders, the progress rows and
  the result card. Everything that hand-written HTML uses stays global. Two small controls that are in the
  HTML today, the Stick and Mouse buttons and the area Shape list, are created by the code instead, so that
  the button and slider styles are not split.
- **Types:** the type check is a separate step. Code for the browser cannot use Node features by mistake.
  TypeScript features that need extra code, such as enums, are still not used ([ADR 0006](0006-migrate-to-typescript.md)).
- **Tests** run with Vitest and stay where [ADR 0007](0007-source-and-build-folders.md) puts them. Tests of the pages check the built site,
  because links and file names exist only after the build.
- **Deploy:** type check, build, tests, then the sitemap dates and the build id on `dist/` ([ADR 0001](0001-versioning-scheme.md)). A
  failing check or test stops the deploy.
- **Local run:** the Vite development server, still started with one command.

## Alternatives considered

- **Only the TypeScript compiler, no bundler** ([ADR 0006](0006-migrate-to-typescript.md)): few dependencies, but the move takes much work and
  leaves us with more tooling of our own.
- **Astro:** keeps the HTML, styles and code of each part together and produces plain HTML. But it brings a
  new file format and means rewriting the pages, which is a lot for a site of this size.
- **A UI framework, such as React:** the pages would need extra work to stay readable without JavaScript, and
  the site would ship a library.
- **All markup created by the code, so that all styles can be modules:** the same problem without JavaScript,
  and search engines would see less.
- **Keep Node's test runner:** no new dependency, but Node cannot load code that imports a CSS module.

## Consequences

- Vite, Vitest, TypeScript and the Node type descriptions are development dependencies. Running tests or the
  site now needs an install step. The site itself still ships no third-party libraries beyond what it ships
  today.
- Our build, local server and cache stamping scripts and their tests are removed.
- Vite puts a hash of the content into file names. A browser that still holds an old page, for up to 10
  minutes, may ask for a file that the new deploy no longer has. A reload fixes it.
- Only a small part of the styles becomes modules. Most of the page is hand-written HTML, so its styles stay
  global.
- The script that records the demo clips works only against the local server.
- This replaces "no bundler" from [ADR 0006](0006-migrate-to-typescript.md), and the build, the local run and the folders inside `src/` from
  [ADR 0007](0007-source-and-build-folders.md). Older ADRs and plans keep the old paths.
