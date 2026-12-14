# Layout and Help Dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Use the whole screen: a fluid three-column layout with a pad sized to the screen height, and the long About text moved into a Help dialog.

**Architecture:** Pure sizing logic (`padSize`) goes in `js/math.js` and is tested in Node. Layout is CSS grid areas in `css/style.css` with three tiers (wide, middle, narrow). The Help dialog is a native `<dialog>` that holds the unchanged About markup, opened by a small module `js/ui/help.js`.

**Tech Stack:** Plain HTML, CSS (nesting, grid areas), ES modules, `node --test`. No dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-layout-and-help-dialog-design.md`

## Global Constraints

- Zero dependencies, no build step, plain ES modules, `node server.js`, pnpm only (`pnpm test` runs `node --test`).
- Fluid layout up to 1600px wide. Below 900px it stays one column and must not get worse.
- Help uses `<dialog>` and CSS only. It closes with Esc and a Close button, traps focus (`showModal()`), and has an accessible label.
- The About text stays in `index.html`, not loaded by JavaScript. Its content does not change.
- No change to drills, scoring, input or storage. No new colours or fonts.
- The footer keeps the Privacy link and the donate buttons. The donate card leaves the sidebar.
- Project style: pure functions where natural, a one-line comment on each function saying why it exists, no extra error handling or features.
- Git: ask the user before every `git add` and `git commit`. The user signs their own commits, so propose the commands and let the user run them. Never run them. Stage by file name, never `git add -A`.
- Browser checks: the user's server runs in terminal tab c1 at `http://localhost:8000` (start it with `node server.js` if it is not running). Use the Browser pane. Do not commit any launch config.

## Review Focus

- Short screen (laptop 1366x768): the pad shrinks to fit the screen but never below 280px (Task 1 tests).
- Narrow column with a tall screen: the pad is as wide as its column and never above 900px (Task 1 tests).
- JavaScript off: the About text is still visible, because a closed `<dialog>` is hidden by default (Task 2 test).
- Opening `/#privacy` directly opens the dialog at the privacy part (Task 2 manual check).
- Arrow keys scroll the open dialog: the keyboard demo must not swallow them (Task 2 manual check).
- A drill running when Help opens: the drill stops, so the score is not spoiled (Task 2 manual check).

---

### Task 1: Pad sized by screen height

**Files:**
- Modify: `js/math.js`, `js/render/canvas.js` (`fit`)
- Test: `test/math.test.js`

**Interfaces:**
- Produces: `padSize(width: number, height: number, lo = 280, hi = 900): number` in `js/math.js`. Returns the pad side in px: the smaller of `width` and `height`, clamped to `[lo, hi]`, rounded down.

- [ ] **Step 1: Write failing tests in `test/math.test.js`** (import `padSize`). Test `padSize fits the smaller side`: `padSize(800, 500) === 500`, `padSize(300, 2000) === 300`. Test `padSize respects the limits`: `padSize(800, 200) === 280`, `padSize(2000, 2000) === 900`, `padSize(800.9, 900) === 800`.
- [ ] **Step 2: Run** `pnpm test`. Expected: FAIL, `padSize` is not exported.
- [ ] **Step 3: Implement `padSize`** in `js/math.js` using `clamp`, with a one-line comment (the pad is square, so it must fit both the column width and the room left on screen).
- [ ] **Step 4: Use it in `fit`** in `js/render/canvas.js`, replacing `Math.max(280, Math.min(canvas.parentElement.clientWidth, 760))`. Width is `canvas.parentElement.clientWidth`. Height is `window.innerHeight` minus the canvas top measured at scroll position 0 (`canvas.getBoundingClientRect().top + window.scrollY`) minus 16px of bottom margin, so the pad fits one screen from the top of the page.
- [ ] **Step 5: Run** `pnpm test`. Expected: all PASS.
- [ ] **Step 6: Check in the browser** at the current layout: the pad still draws sharp at 1024x768 and 1920x1080, and resizing the window refits it.
- [ ] **Step 7: Commit.** Ask the user, then propose `git add js/math.js js/render/canvas.js test/math.test.js docs/superpowers/specs/2026-12-14-layout-and-help-dialog-design.md docs/superpowers/plans/2026-12-14-layout-and-help-dialog.md` and `git commit -m "size the pad by screen height"`.

---

### Task 2: Help dialog

**Files:**
- Create: `js/ui/help.js`
- Modify: `index.html`, `css/style.css`, `js/main.js`, `test/seo.test.js`

**Interfaces:**
- Produces: `mountHelp({ onOpen: () => void }): void` in `js/ui/help.js`. It opens `#help` with `showModal()` when `#helpBtn` or any `a[href="#privacy"]` is clicked, calls `onOpen()` first, and scrolls `#privacy` into view for the privacy link. It also opens the dialog on load when `location.hash === '#privacy'`.

- [ ] **Step 1: Write failing tests in `test/seo.test.js`.**
  - `the About text lives in a labelled Help dialog`: `html` matches `<dialog id="help" aria-labelledby="about-title">`, contains `id="helpBtn"`, and the drill headings `<h3>Acquire</h3>` to `<h3>Twist</h3>` come after `<dialog`.
  - `the About text is visible without JavaScript`: `html` matches `/<noscript>\s*<style>[^<]*#help/` (a rule that shows the dialog).
- [ ] **Step 2: Run** `pnpm test`. Expected: the two new tests FAIL. The existing privacy and crawlable-text tests still pass.
- [ ] **Step 3: Markup in `index.html`.**
  - Move the whole `<section class="about">` into `<dialog id="help" aria-labelledby="about-title">`, placed before the footer. Keep the section tag so the privacy test (it splits on `</section>`) still passes.
  - Add `<form method="dialog"><button class="btn small">Close</button></form>` at the top of the dialog.
  - Add `<button id="helpBtn" class="btn small" type="button">Help</button>` in the header, grouped with `#pill` in a flex wrapper so they sit together on the right.
  - Add `<noscript><style>#help { display: block; position: static; }</style></noscript>` in `<head>`, and change the body noscript note from "The page below explains" to say the explanation is shown below.
  - Leave the footer text and its `#privacy` link unchanged.
- [ ] **Step 4: CSS in `css/style.css`.** Style `#help`: panel background, `--line` border, 12px radius, `max-width: min(820px, 94vw)`, `max-height: 88vh`, 20px padding, scroll inside. `#help::backdrop` is dark with 60% opacity. Remove the dialog's inner `.about` top margin. Reuse `.btn`, no new colours.
- [ ] **Step 5: Implement `mountHelp`** in `js/ui/help.js` as described in Interfaces, with a comment on why `showModal` is used (focus trap and Esc come free). Use `$` from `./dom.js`.
- [ ] **Step 6: Wire it in `js/main.js`.** Call `mountHelp({ onOpen: stopDrill })`. Change the keydown guard to also return when the target is inside a `dialog`, so arrow keys scroll the dialog.
- [ ] **Step 7: Run** `pnpm test`. Expected: all PASS (the wiring test finds `#helpBtn` in `js/ui/help.js`).
- [ ] **Step 8: Check in the browser.** Help opens and closes with the button, with Esc and with the Close button, and returns focus to Help. The footer Privacy link opens the dialog at the privacy part. Loading `/#privacy` opens it. Arrow keys scroll the dialog. Start a drill, open Help: the drill stops. With JavaScript off (or the `<noscript>` rule tested by temporarily removing the `<script>` tag), the text shows below the app.
- [ ] **Step 9: Commit.** Ask the user, then propose `git add index.html css/style.css js/main.js js/ui/help.js test/seo.test.js` and `git commit -m "move About text into a Help dialog"`.

---

### Task 3: Fluid three-column layout

**Files:**
- Modify: `index.html`, `css/style.css`, `js/main.js`

**Interfaces:**
- Consumes: `padSize` through `renderer.fit` (Task 1). `fit` reads `canvas.parentElement.clientWidth`, so the canvas parent must be the sticky pad box.

- [ ] **Step 1: Regroup `index.html`.** Inside `main.grid`, in this order: `section.stage` (contains a `div.padbox` with the strip, canvas and `#result`), `aside.side` (Practice card and Live axes card only), `aside.setup` (the three `<details>`: Device and axes, Active area, Settings), then `section.card.progress` (Progress, with `#prog` and `#reset`). Delete the "Support the project" card; the footer keeps the donate buttons. `<details id="setup">` for Device and axes loses its `open` attribute, and so does Active area. Rename the details id to `deviceBox` to keep `#setup` free for the aside class.
- [ ] **Step 2: Grid in `css/style.css`.** Use one `--page: 1600px` variable for `.top`, `.grid` and `.foot`. Grid areas: `stage`, `side`, `setup`, `prog`.
  - Width 1280px and up: columns `minmax(0, 1fr) 340px 340px`, areas `"stage side setup" "prog prog prog"`.
  - 900px to 1279px: columns `minmax(0, 1fr) 360px`, areas `"stage side" "stage setup" "prog prog"`.
  - Below 900px: one column, areas in the order stage, side, setup, prog.
  - `.stage` stretches to the row height (`align-self: stretch`). From 900px up, `.padbox` is `position: sticky; top: 12px`. Move `position: relative` from `.stage` to `.padbox`, so the result overlay stays centred on the pad.
  - `#prog` lays the four drill groups in columns with `repeat(auto-fit, minmax(280px, 1fr))` (the first-child and border rules on `.pg` need a check).
- [ ] **Step 3: Open the device panel when it is needed.** In the frame loop in `js/main.js`, on the first frame only, if `state.settings.input === 'stick'` and `p.pad` is missing, set `$('#deviceBox').open = true`. A comment says why (a new user needs the device help, and a user who closes it keeps it closed).
- [ ] **Step 4: Run** `pnpm test`. Expected: all PASS.
- [ ] **Step 5: Check in the browser at 1920x1080, 1280x800, 1024x768 and 375x812** (`resize_window`, then set the preset back to desktop). Expect: no horizontal scroll at any size; at 1920 the pad and the main controls fit one screen with no page scroll; the pad stays in view while the setup column is open and long; the result overlay is centred on the pad; mouse mode still follows the pointer after a resize; Progress is full width under the pad and controls.
- [ ] **Step 6: Commit.** Ask the user, then propose `git add index.html css/style.css js/main.js` and `git commit -m "use the full screen with a fluid three-column layout"`.
