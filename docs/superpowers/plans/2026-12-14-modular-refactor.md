# Stick Trainer Modular Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the single-file `stick-trainer.html` into native ES modules with tests, with no change in behaviour.

**Architecture:** Pure logic (math, settings, history, input shaping, drills) lives in DOM-free modules that Node can import and test. The DOM and canvas code sits in `render/` and `ui/`, each mounted from `main.js`, which owns the one state object `{settings, history}` and the frame loop. The old `stick-trainer.html` stays untouched as the reference until the last task.

**Tech Stack:** Browser ES modules, vanilla JS, a tiny Node static server (`server.js`), `node --test` (built into Node), pnpm for `package.json` and scripts. No dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-modular-refactor-design.md`

## Global Constraints

- No build step, no bundler, no runtime dependencies, no `npm install`.
- `package.json` is created with `pnpm init` (pnpm only, never npm or yarn). It sets `"type":"module"` and has scripts `start` (`node server.js`) and `test` (`node --test`). It has no dependencies, and nothing is installed.
- Use modern, widely available ("baseline") JavaScript, HTML and CSS (optional chaining, `??`, `.at()`, CSS nesting, logical properties, `inset`), as long as look and behaviour stay identical.
- Behaviour, look and the `localStorage` key `sticktrainer.v1` do not change.
- Modules must not touch the DOM, `localStorage` or `navigator` at import time.
- The app is served by `server.js` with `pnpm start` (ES modules do not load from `file://`).
- The Google Fonts link stays as is.
- Move code verbatim from `stick-trainer.html` unless a task says otherwise. Line numbers below refer to that file.
- Project style: pure functions over mutation where natural, a one-line comment on each function saying why it exists, no extra error handling or features.
- Git: ask the user before every `git add` and `git commit`. Stage files by name (never `git add -A`). Commit with `--no-gpg-sign` and say the commit is unsigned.
- Browser checks: run `pnpm start` and open `http://localhost:8000` (use `preview_start`, or ask the user to run the server). Do not commit any launch config.

## Review Focus

- `localStorage` missing, throwing or holding corrupt JSON: defaults load, nothing throws (Task 2).
- Old history entries without `src`, and history over 60 runs: they count as stick, and old runs are trimmed (Task 2).
- A mapped axis index beyond the pad's axis count, or a NaN axis value: reads as 0 (Task 3).
- No gamepad, or `getGamepads` throwing: input falls back to the keyboard (Task 4).
- Pointer far outside the canvas, or a canvas with zero width: the value stays inside the active area, and a zero-width rect is ignored (Task 4).

---

### Task 1: Scaffold and math

**Files:**
- Create: `package.json` (via `pnpm init`), `server.js`, `js/math.js`, `test/math.test.js`
- Commit with them: `docs/superpowers/specs/2026-12-14-modular-refactor-design.md`, this plan

**Interfaces:**
- Produces: `js/math.js` exports `ZERO`, `clamp(v,a,b)`, `dist(a,b)`, `mean(xs)`, `median(xs)`, `rnd(a,b)` (lines 156-162, verbatim).

- [ ] **Step 1: Write `test/math.test.js`.** Tests: `clamp(5,0,1)===1`; `clamp(-5,0,1)===0`; `dist({x:0,y:0},{x:3,y:4})===5`; `mean([])===0`; `mean([1,2,3])===2`; `median([])===0`; `median([3,1,2])===2`; `median([1,2,3,4])===2.5`.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL, cannot find `js/math.js`.
- [ ] **Step 3: Create `package.json` and `js/math.js`.** Run `pnpm init`, then edit it: add `"type":"module"` and the `start` and `test` scripts, and remove fields that do not matter (`main`, `keywords`, `author`, `license` if it contradicts `LICENSE`, which is MIT). Create `server.js`: `node:http` and `node:fs/promises`, serves files under the repo root, `/` maps to `index.html`, port from `PORT` or 8000, content types for html, css, js, svg and ico, a 404 for missing files, and a check that the resolved path stays inside the root. One comment per function on why it exists.
- [ ] **Step 3b: Check the server.** In one command: start `node server.js` in the background, `curl -s -o /dev/null -w "%{http_code}"` for `/js/math.js` (Expected: 200), `/../package.json` and `/nope` (Expected: 404 for both), then stop the server.
- [ ] **Step 4: Run `pnpm test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): `package.json server.js js/math.js test/math.test.js` plus the two docs, message "add module scaffold, server and math".

### Task 2: Settings and history

**Files:**
- Create: `js/settings.js`, `js/history.js`, `test/settings.test.js`, `test/history.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces, in `js/settings.js`: `STORE`, `DEFAULTS` (line 167 verbatim), `browserStorage() -> Storage|null` (returns `globalThis.localStorage`, or null if missing or throwing), `load(storage) -> {settings, history}`, `save(db, storage) -> void`.
- Produces, in `js/history.js`: `MAX_RUNS = 60`, `srcOf(entry) -> 'stick'|'mouse'` (missing `src` means stick), `scoresFor(entries, src) -> number[]`, `bestOf(scores, dir) -> number|null` (dir -1 is min, 1 is max), `recordRun(history, id, entry) -> {history, prevBest}` (pure: returns a new history, `prevBest` is the best of the same `src` before this run), `compareBests(a, b, dir) -> string` where `a` and `b` are `{name, best}`. It returns `''` if either best is null, `'tied'` if the gap is under 0.5%, else `'<name> ahead <n>%'` (logic from lines 513-518).

- [ ] **Step 1: Write the settings tests.** `load(null)` returns `DEFAULTS` and `{}` history. `load` with a fake storage holding invalid JSON returns defaults. Saved `{settings:{dz:0.1}}` gives `dz===0.1` and `reach===DEFAULTS.reach`. Saved `maps:5` gives `maps` equal to `{}`. `save` writes JSON under `sticktrainer.v1`. `save` with a storage whose `setItem` throws does not throw. `save(db, null)` does not throw.
- [ ] **Step 2: Write the history tests.** An entry without `src` counts as stick in `scoresFor`. `bestOf([3,1,2], -1)===1`, `bestOf([3,1,2], 1)===3`, `bestOf([], 1)===null`. `recordRun` on 61 entries keeps 60 and drops the oldest. `prevBest` ignores the other `src`. `recordRun` does not mutate its input. `compareBests` covers null, tied, and a lead for both dir values.
- [ ] **Step 3: Run `node --test`.** Expected: FAIL.
- [ ] **Step 4: Implement both modules** (lines 166-171 and 523-528).
- [ ] **Step 5: Run `node --test`.** Expected: all pass.
- [ ] **Step 6: Commit** (ask first): "add settings and history modules".

### Task 3: Gamepad input

**Files:**
- Create: `js/input/gamepad.js`, `test/gamepad.test.js`

**Interfaces:**
- Consumes: `settings` objects shaped like `DEFAULTS` (`dz`, `expo`, `padId`, `maps`).
- Produces: `shape(v, settings) -> number`, `mapFor(settings, id) -> {x,y,z,ix,iy,iz}` (creates the default map `{x:0,y:1,z:2,...false}` in `settings.maps` if missing, as line 178), `getPads(nav) -> Gamepad[]` (empty array if `nav` lacks `getGamepads` or it throws), `pickPad(pads, padId) -> pad|null`, `readPad(pad, settings) -> {x,y,z,raw}`, `startDetect(pad, ch) -> detect`, `stepDetect(detect, raw, dt) -> {detect: detect|null, axis: number|null}`.

- [ ] **Step 1: Write the tests.** `shape(0.01,{dz:0.02,expo:0})===0`. `shape(-1,...)===-1`. With `dz:0, expo:1`, `shape(0.5)===0.125`. `mapFor` returns the same object on a second call. `pickPad` prefers the matching `id`, else the first pad, else null. `readPad` with axes `[0.5, NaN, 1]` and `iz:true` gives `y===0` and `z===-1`. `readPad` with `m.x=5` on a 3-axis pad gives `x===0`. `stepDetect`: a move over 0.5 on axis 2 returns `{detect:null, axis:2}`. A small move keeps the detect with `t` increased. At `t>8000` it returns `{detect:null, axis:null}`.
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement** from lines 179-186, 191-196, 485 and 488-495.
- [ ] **Step 4: Run `node --test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): "add gamepad input module".

### Task 4: Keyboard, mouse and input source

**Files:**
- Create: `js/input/keyboard.js`, `js/input/mouse.js`, `js/input/index.js`, `test/input.test.js`

**Interfaces:**
- Consumes: Task 3's `getPads`, `pickPad`, `readPad`, and Task 5's `inArea`. Define and export `S = 720` and `R = 310` in `js/input/mouse.js` (line 313 of the old file); Task 8's `render/canvas.js` imports them from there.
- Produces: `createKeyboard() -> {press(key), release(key), clear(), read(dt) -> {x,y,z}}` (Arrow keys give x/y, `e` and `q` give z, smoothing `k = min(1, dt/140)` as lines 198-205). `pointerToStick(clientX, clientY, rect, kind) -> {x,y}|null` (null when `rect.width` is 0; clamped with `inArea` from Task 5, so import it). `createMouse(canvas, getShape) -> {read() -> {x,y}}` (adds the window `pointermove` listener, lines 419-423). `createInput(state, keyboard, mouse, nav) -> {read(dt) -> {x,y,z,raw,src,pad,pads}}` (lines 188-209).

**Run Task 5 before Task 4**, because Task 4 needs `inArea`. Order: 1, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11.

- [ ] **Step 1: Write the tests.** Keyboard: after `press('ArrowRight')`, `read(140).x===1`. From rest, `read(70).x===0.5`. `press('ArrowUp')` gives `y<0`. `clear()` plus enough `read` calls decays to 0. `pointerToStick`: the rect centre gives `{x:0,y:0}`. A far-outside point on a circle gives magnitude at most 1. On a square, each axis is clamped to 1. A zero-width rect gives null. `createInput` with a fake `nav` that has no pads returns `src:'key'` and the keyboard values. With a pad, `src:'pad'`. With `settings.input==='mouse'`, `src:'mouse'` and `z===x`. With a `getGamepads` that throws, it returns `src:'key'`.
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement the three modules.** The `createMouse` listener is added when called, not at import.
- [ ] **Step 4: Run `node --test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): "add keyboard, mouse and input source modules".

### Task 5: Drill geometry

**Files:**
- Create: `js/drills/area.js`, `test/area.test.js`

**Interfaces:**
- Consumes: `clamp`, `dist`, `rnd` from `js/math.js`.
- Produces: `posOf(dims, p) -> {x,y}`, `toDisc(v, r)`, `inArea(v, kind, r)`, `newTarget(dims, from, minD, cfg) -> {x,y}` (lines 212-226 verbatim).

- [ ] **Step 1: Write the tests.** `toDisc` leaves an inside point alone and scales an outside point to length `r`. `inArea` on a square clamps each axis. `posOf(1,{z:0.4,x:9,y:9})` is `{x:0.4,y:0}`. `newTarget(1, ...)` always has `y===0` and `|x|<=reach`. With `Math.random` stubbed to return 0.5, `newTarget(1, ZERO, 0.35, cfg)` falls back to `{x:0.55*L, y:0}`.
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement** by moving the code.
- [ ] **Step 4: Run `node --test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): "add drill geometry module".

### Task 6: Acquire and twist drills

**Files:**
- Create: `js/drills/acquire.js`, `test/acquire.test.js`

**Interfaces:**
- Consumes: Task 5's `posOf`, `newTarget`, plus `dist`, `clamp`, `median`, `mean`, `ZERO`.
- Produces: `CENTER_MS = 250`, `HOLD_MS = 400`, and `acquire` and `twist`, each `{id, dims, label, dir, desc, fmt, init(cfg), step(s,p,dt), summarize(s) -> {score, aux}}`. `acquire` is dims 2 and `twist` is dims 1. Build both with one local `makeAcquire(meta)`. Labels, descriptions, `dir` and `fmt` come from lines 299 and 302. `summarize` comes from line 307. State fields as in line 233. The 250 in `centerGate` becomes `CENTER_MS`.

- [ ] **Step 1: Write the tests** (stub `Math.random` to 0.5, `cfg={rounds:2,size:0.12,reach:0.8,shape:'circle'}`). With input at centre and `dt=100`, two steps keep `phase==='center'` and the third gives `phase==='go'` with `target` set. In `go`, input on the target for `dt=400` completes round 1: `n===1`, `phase==='center'`, `times.length===1`. Two rounds set `done===true`. `effs` values are within 0..1. `summarize` gives the median of `times` and an `aux` of the form `'Path efficiency N%'`. `twist` reads `p.z` and ignores `p.x` and `p.y`.
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `node --test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): "add acquire and twist drills".

### Task 7: Track and hold drills, registry

**Files:**
- Create: `js/drills/tracking.js`, `js/drills/track.js`, `js/drills/hold.js`, `js/drills/index.js`, `test/tracking.test.js`

**Interfaces:**
- Consumes: Task 5 and `js/math.js`.
- Produces: in `tracking.js`, `trackInit(id) -> cfg -> state`, `advance(s, pos, dt, d) -> {x,y}`, `tally(s, t, cur, tg, dt) -> partial state`, `summarizeTracking(s) -> {score, aux}` (lines 263-271 and 308). `track.js` exports `track` (with `tpos` private). `hold.js` exports `hold`. Both have the same drill shape as Task 6, `dims: 2`, and meta from lines 300-301. `index.js` exports `DRILLS = {acquire, track, hold, twist}` and `ORDER = ['acquire','track','hold','twist']`.

- [ ] **Step 1: Write the tests** (stub `Math.random` to 0, `cfg={size:0.12,duration:1,gain:1,speed:1,reach:0.8,shape:'circle',mode:'abs'}`). `advance` with `pos={x:1,y:0}`, `dt=500`, `gain:1`, `d=ZERO` gives `x===0.5`. `track.step` with input `{x:0,y:0}` and `dt=1000` gives `inside===1000`, `N===1000` and `done===true`. `summarizeTracking` on that state gives `score===100`. A state with `inside:0` gives score 0 and `aux` starting `'RMS error '`. `hold.step` accumulates `N` and sets `done` once `t>=duration*1000`. `ORDER` matches `Object.keys(DRILLS)`.
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `node --test`.** Expected: all pass.
- [ ] **Step 5: Commit** (ask first): "add track and hold drills and registry".

### Task 8: Page shell, renderer, free-move main

**Files:**
- Create: `css/style.css` (lines 11-84 verbatim), `index.html` (lines 1-151 with the `<style>` block replaced by `<link rel="stylesheet" href="css/style.css">`, then `<script type="module" src="js/main.js"></script>`), `js/render/canvas.js`, `js/main.js`

**Interfaces:**
- Consumes: `posOf`, `HOLD_MS`, `CENTER_MS`, input modules, settings.
- Produces: `readColors(root = document.documentElement) -> colors` (line 315). `createRenderer(canvas, colors) -> {fit(), draw(p, run, settings)}` (lines 311-392). The trail array lives inside the renderer, and `draw` pushes `posOf(2,p)` before drawing, as the old frame loop did. `canvas.js` imports `S` and `R` from `js/input/mouse.js` (defined there in Task 4) and re-exports nothing. The `250` in `run.hold / 250` becomes `CENTER_MS`.

- [ ] **Step 1: Create the files.** The minimal `main.js` loads state via `load(browserStorage())`, creates the renderer, keyboard (with window `keydown` and `keyup` listeners, the same filter as lines 571-578) and mouse, and runs a frame loop (lines 559-569, without drills or UI) that calls `draw(p, null, state.settings)`. `window.resize` calls `fit`.
- [ ] **Step 2: Check in the browser.** Serve the repo root and open `index.html`. Expected: the pad draws, arrow keys move the cursor with a trail, the console has no errors. Compare with `stick-trainer.html` side by side.
- [ ] **Step 3: Run `node --test`.** Expected: all pass (the DOM modules are not imported by tests).
- [ ] **Step 4: Commit** (ask first): "add page shell and renderer".

### Task 9: Practice, result, status, progress, running drills

**Files:**
- Create: `js/ui/practice.js`, `js/ui/result.js`, `js/ui/status.js`, `js/ui/progress.js`
- Modify: `js/main.js`

**Interfaces:**
- Consumes: `DRILLS`, `ORDER`, history helpers, `readColors` output.
- Produces: `mountPractice(state, {onDrill(id), onInput(src), onGo()}) -> {selectDrill(id), syncInput(), setGo(label)}` (lines 402-418 and 424-426). `mountResult({onAgain, onClose}) -> {show({title,big,line1,line2}), hide()}`. `mountStatus() -> {update(p, run, settings)}` (lines 398-400 and 537-556, except the raw-axis bars, which Task 10 moves). `renderProgress(el, history, colors)` (lines 498-522, using `bestOf`, `scoresFor` and `compareBests`).
- `main.js` gains the run state and `startDrill`, `stopDrill` and `finishRun` (lines 424-428 and 523-535). `finishRun` uses `recordRun`, `save`, `renderProgress` and `result.show`. The frame loop gains the run step and the saved-once check (lines 564-565). The `Escape` key calls `stopDrill`.

- [ ] **Step 1: Implement the four UI modules and extend `main.js`.** Settings, device and area controls are still missing at this point, so their panels stay empty.
- [ ] **Step 2: Check in the browser.** Expected: every drill starts, runs and ends with a result card. Progress shows the run, and reloading keeps it. Stick and Mouse chips switch sources. The strip text matches the old page. Existing `sticktrainer.v1` history from the old page still shows.
- [ ] **Step 3: Run `node --test`.** Expected: all pass.
- [ ] **Step 4: Commit** (ask first): "add practice, result, status and progress UI".

### Task 10: Settings and device panels

**Files:**
- Create: `js/ui/settings.js`, `js/ui/devices.js`
- Modify: `js/main.js`

**Interfaces:**
- Produces: `mountSettings(state, save)` (lines 430-456: the `SETTINGS` table, sliders, track mode and shape). `mountDevices(state, save) -> {update(p, dt)}` (lines 458-495 and the raw-axis bars from line 543). It owns the `detect` value and the `sig` redraw check, uses `startDetect` and `stepDetect`, and writes a found axis with `mapFor(...)` then `save`. `main.js` calls `devices.update(p, dt)` each frame.

- [ ] **Step 1: Implement both modules and wire them in `main.js`.**
- [ ] **Step 2: Check in the browser.** Expected: sliders change drill behaviour and persist after reload. The shape select works. With no pad, the panel shows the keyboard note. If a pad is available, Detect maps an axis, and Flip and the axis selects persist.
- [ ] **Step 3: Run `node --test`.** Expected: all pass.
- [ ] **Step 4: Commit** (ask first): "add settings and device panels".

### Task 11: Remove the old file, update README

**Files:**
- Delete: `stick-trainer.html`
- Modify: `README.md`

- [ ] **Step 1: Final side-by-side check.** Compare `index.html` with `stick-trainer.html` once more (all drills, settings, progress), then run `node --test`. Expected: all pass.
- [ ] **Step 2: `git rm stick-trainer.html`** and rewrite `README.md`: how to run (`pnpm start`, open `http://localhost:8000`), how to test (`pnpm test`), and a short folder map.
- [ ] **Step 3: Commit** (ask first): "remove old single file, update readme".

## Known issue left as is

The "Clear history" button (`#reset`) has no click handler in the original, so it does nothing. The refactor keeps it that way. Fixing it is a separate change.
