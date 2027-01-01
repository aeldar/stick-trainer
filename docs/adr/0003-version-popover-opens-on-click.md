# 3. Version popover opens on click, not on hover

Status: accepted, 2026-12-15

## Context

The version badge opens a popover with the build id and the update status ([ADR 0002](0002-update-check.md)). Hovering would be enough
to read the id, so we considered opening it on hover. The popover also holds an action (Refresh), and it
triggers an update check when it opens.

## Decision

The popover opens only by an explicit act on the badge: a click, or Enter or Space when the badge has
focus. Hovering does nothing.

## How it works

- The badge is a `<button>` with the HTML `popover` attribute, so click, keyboard and light dismiss (Escape,
  click outside) come from the browser and no script opens it.
- The update check on open ([ADR 0002](0002-update-check.md)) runs only because opening is deliberate.

## Alternatives considered

- **Hover and click:** hover opens it on desktop, and click and focus still work for touch and keyboard.
  It needs a hover bridge across the gap to the popover and a short close delay, or the popover closes
  before the mouse reaches the Refresh link. It is about 20 lines of script, and the newer `interestfor`
  attribute is not safe to rely on yet. It was rejected because it saves one click on desktop only.
- **Hover for the id, click for the action:** it keeps the Refresh link out of hover trouble, but it needs
  two surfaces for one small piece of information.

## Consequences

- One extra click on desktop to read the build id.
- Touch, keyboard and mouse all behave the same.
- Nothing opens by accident when the mouse passes the title, and passing it never makes a request.
- Hover can be added later without changing this ADR's mechanics, but a check on hover would need a new
  decision, because opening would no longer be deliberate.
