# 11. Render the panels with lit-html

Status: accepted, 2026-12-30

## Context

The panels that the code creates are built by joining strings of HTML, which is hard to read and to change:

- After building the HTML, the code looks the elements up again to fill them and to react to them.
- Text from outside, such as a device name, has to be escaped by hand.
- Rebuilding a panel replaces its elements and closes open dropdowns. The code works around this by comparing
  a summary of the panel's content before it rebuilds.

Constraints: the pages stay readable without JavaScript, the site stays light, and each new dependency needs
a reason ([ADR 0009](0009-adding-dependencies.md)).

## Decision

Use lit-html to render the parts of the page that the code creates. This is a template library, not a UI
framework.

## How it works

- Pages stay hand-written HTML. Only what the code creates is rendered with lit-html.
- The drills, the input handling and the canvas drawing do not use it.
- CSS modules stay as they are.

## Alternatives considered

- **Keep building strings:** nothing new to ship or learn, and the problems above stay.
- **Preact:** components would give the code a clearer structure. It is a larger change, and it brings a way of
  working that this small app may not need. It remains a possible next step, with its own ADR.
- **Svelte:** clean templates and small output, but a new file format and its own type check tool.
- **React:** much heavier for visitors, with no gain over Preact here.
- **Lit:** the larger library built on lit-html. Its web components are more than we need.

## Consequences

- The site ships a third-party library that it did not ship before, a few kilobytes. This changes the
  constraint in [ADR 0008](0008-build-with-vite.md).
- The workaround for open dropdowns and the manual escaping go away.
- A later move to Preact would mean writing the templates again.
