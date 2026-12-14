# Layout and Help dialog: design

## Intent
The app wastes screen space. On a 1920x1080 screen about 370px on each side is empty, the control column is 1544px tall so Progress is far below the fold, and a 1370px About text sits under the app. Goal: the pad and the controls fit one screen on a desktop, and the explanation text stops pushing the page down.

## Goals
- Fluid layout up to about 1600px wide, with the pad sized by screen height as well as width.
- Controls split in two columns: main (input, drill, Start, live axes) and set-once (device and axes, active area, settings), the second collapsed by default.
- Pad stays in view (sticky) while the side panels scroll.
- Progress moves under the pad.
- The About text moves into a Help dialog opened from a Help button in the header.
- The footer keeps a Privacy link that opens the dialog at the privacy part. `#privacy` links keep working.
- The donate card leaves the sidebar. The footer keeps the buttons.

## Non-goals
- No change to the drills, scoring, input or storage.
- No new dependency, no build step, no new page.
- No light theme, no redesign of colours or fonts.

## Anti-goals
- The About text must stay in `index.html` (crawlers and screen readers still read it). Do not load it with JavaScript.
- Mobile (single column below 900px) must not get worse.

## Constraints
- Zero dependencies, plain ES modules, `node server.js`, pnpm only (project rule).
- `<dialog>` and CSS only for the Help dialog. It must close with Esc and the close button, trap focus (built in with `showModal()`), and have a label.

## Approaches
Layout: (a) fluid wide grid with two side columns and a sticky pad, (b) keep one sidebar and only widen it, (c) tabs for the setup panels. Picked (a): it uses the empty sides and removes most scrolling. (b) still scrolls. (c) hides settings that people change often.

About text: (a) Help dialog, (b) collapsed block at the bottom, (c) separate `about.html`. You picked (a). Risk: search engines may weigh hidden text a little less.

## Calls I made (change any)
- Desktop-first fluid layout; you have not said which screens you use most.
- Max width 1600px; breakpoints left to the builder.
- Setup column collapsed by default, but the Device panel opens by itself when no stick is found, so a new user is not stuck.
- The Help dialog holds all current About content, including the questions and privacy, unchanged.

## Left to the builder
- Exact column widths and the pad size formula (the pad is drawn on a canvas, so check how `js/render` sizes it).
- Where the Help and Privacy triggers sit on small screens.
- Tests for anything that has logic. Pure CSS and markup changes need only a visual check at 1920, 1280, 1024 and 375 wide.
