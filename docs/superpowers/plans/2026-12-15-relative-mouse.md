# Relative mouse mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the mouse an Elite-style relative mode (movement pushes the axis, the axis fades to zero) with an auto-centre setting, used only in Momentum drills.

**Architecture:** `js/input/mouse.js` keeps a second state, a relative axis, next to the absolute pointer position. A pure `relativeStep` adds pointer movement and fades the axis each frame. `main.js` tells the mouse, through a config getter, whether relative applies right now (input is mouse, mode is `rel`, selected drill is Momentum). The status pill and settings panel show the mode.

**Tech Stack:** Zero dependencies, ES modules, `node --test`, pnpm only.

**Spec:** `docs/superpowers/specs/2026-12-15-relative-mouse-design.md`

## Global Constraints

- Zero dependencies, ES modules, pnpm only. `node --test` must stay green.
- Existing style: small pure functions, one-line "why" comments, no extra error handling.
- Direct drills (`acquire`, `track`, `hold`, `twist`) never use relative mode. Stick behaviour is untouched.
- Settings keys and defaults: `mouseMode: 'rel'` (or `'abs'`), `mouseDecay: 1` (0 to 1, shown as 0 to 100%), `mouseSens: 1`.
- Fade time constant at 100% is about 80 ms: `RATE = 12` per second, and `PX = 1 / 250` deflection per pixel. Both are first guesses to tune by feel.
- Pointer lock: click the pad to lock; a click or any key unlocks. Relative movement counts only while the canvas holds the lock.
- Pill texts: "Relative, click the pad to lock", "Relative, auto-centre N%", "Absolute: this drill holds a position".
- The user signs their own commits. Ask before every `git add`; never run `git commit`; propose the command with the `Co-Authored-By` trailer as its own `-m`.

## Review Focus

- Lock lost mid-run (Esc, alt-tab): movement stops counting and the axis fades to zero instead of sticking. Task 2.
- `mouseDecay` of 0: the axis never fades, but stays inside the area and cannot run away. Task 2.
- Pointer events with no movement data (touch): add nothing and never produce NaN. Task 2.
- Leaving relative (Direct drill selected, input switched to Stick): axis resets to zero, lock is released, absolute position still works. Task 2.
- Saved settings from before this change load with the new defaults; `dt` of 0 or the 50 ms cap gives no NaN and no overshoot. Tasks 1 and 2.

---

### Task 1: Settings keys and `isMomentum`

**Files:**
- Modify: `js/settings.js` (DEFAULTS), `js/drills/index.js`
- Test: `test/settings.test.js`, `test/groups.test.js`

**Interfaces:**
- Produces: `DEFAULTS.mouseMode = 'rel'`, `DEFAULTS.mouseDecay = 1`, `DEFAULTS.mouseSens = 1`; `isMomentum(id: string): boolean` exported from `js/drills/index.js`.

- [ ] **Step 1: Write failing tests.** In `groups.test.js`: `isMomentum` is true for `coast spin flip docking orbit`, false for `acquire track hold twist` and for `'nope'`. In `settings.test.js`: loading saved settings that lack the three keys gives `mouseMode 'rel'`, `mouseDecay 1`, `mouseSens 1` (use the file's `fakeStorage`).
- [ ] **Step 2: Run `node --test test/groups.test.js test/settings.test.js`.** Expected: FAIL (`isMomentum` is not exported, defaults missing).
- [ ] **Step 3: Implement.** Add the three keys to `DEFAULTS`. Add `isMomentum` after `GROUPS`, derived from the group labelled `Momentum` so the lists cannot drift apart.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Ask before staging.** Propose a commit for `js/settings.js js/drills/index.js test/settings.test.js test/groups.test.js`.

### Task 2: Relative axis in `mouse.js`

**Files:**
- Modify: `js/input/mouse.js`
- Test: `test/input.test.js`

**Interfaces:**
- Produces: `PX`, `RATE` (constants); `relativeStep(axis: {x,y}, move: {x,y}, opts: {sens: number, decay: number, dt: number, kind: 'circle'|'square'}): {x,y}` where `move` is in pixels and `dt` in ms; `createMouse(canvas, getCfg, { win = window, doc = document } = {})` where `getCfg(): { shape, sens, decay, relative: boolean }`, and `read(dt: number): { x, y, rel: boolean, locked: boolean }`.
- Replaces the old `createMouse(canvas, getShape)` signature (Task 3 updates the one caller).

- [ ] **Step 1: Write failing tests** for `relativeStep` (values in stick units, `kind: 'circle'` unless stated):
  - `move {x:250,y:0}`, `sens 1`, `decay 0`, `dt 16` from rest gives `x` of 1.
  - With `decay 1` and `dt = 1000 / RATE`, an axis of `{x:1,y:0}` and no movement gives `x` within 1e-9 of `Math.exp(-1)`.
  - `decay 0` keeps the axis unchanged over `dt 50`; repeated large moves never leave the area (`Math.hypot ≤ 1`, and `square` clamps each axis to ±1).
  - `dt 0` returns the axis unchanged; `dt 50` with `decay 1` never flips sign or gives NaN; `sens 2` doubles the added movement.
- [ ] **Step 2: Write failing tests** for `createMouse` with fakes (`win` collects listeners by name; `doc = { pointerLockElement: null, exitPointerLock() }`; `canvas = { getBoundingClientRect, addEventListener, requestPointerLock }`):
  - Relative and locked (`doc.pointerLockElement = canvas`): a `pointermove` with `movementX: 250` then `read(16)` gives `x` near 1 and `rel: true, locked: true`.
  - Relative but not locked: the same event adds nothing, `rel: true, locked: false`.
  - A `pointermove` with `movementX` undefined leaves `x` and `y` finite and 0.
  - No further movement: successive `read`s fade `x` toward 0 (lock lost or not).
  - When `getCfg().relative` turns false, `read` returns the absolute pointer position, resets the relative axis (switching back starts at 0), and calls `doc.exitPointerLock()` if the canvas held the lock.
  - `click` on the canvas calls `requestPointerLock` only when `relative` is true and the canvas does not hold the lock already.
  - Absolute behaviour: with `relative` false, `pointermove` still sets the position from `clientX/clientY` as today.
- [ ] **Step 3: Run `node --test test/input.test.js`.** Expected: new tests FAIL; existing `pointerToStick` tests still PASS.
- [ ] **Step 4: Implement `relativeStep`** in `mouse.js`: `fade = Math.exp(-decay * RATE * dt / 1000)`, then `inArea({x: axis.x*fade + move.x*PX*sens, y: ...}, kind, 1)`. One comment on why the exponential: frame-rate independent fade (a per-frame multiply would change with `dt`).
- [ ] **Step 5: Implement `createMouse`.** One `pointermove` listener on `win`: always updates the absolute `pos` as today, and adds `e.movementX || 0`, `e.movementY || 0` to a pending move only when `getCfg().relative` and `doc.pointerLockElement === canvas`. `read(dt)` runs `relativeStep` with the pending move (then clears it) while relative, otherwise resets the axis and pending move and releases the lock. `click` listener on the canvas requests the lock as above.
- [ ] **Step 6: Run `node --test test/input.test.js`.** Expected: PASS.
- [ ] **Step 7: Ask before staging.** Propose a commit for `js/input/mouse.js test/input.test.js`.

### Task 3: Wire it into input, `main.js` and the status pill

**Files:**
- Modify: `js/input/index.js`, `js/main.js`, `js/ui/status.js`
- Test: `test/input.test.js`, new `test/pill.test.js`

**Interfaces:**
- Consumes: Task 1 `isMomentum`, defaults; Task 2 `createMouse(canvas, getCfg)`, `read(dt)`.
- Produces: `createInput(...).read(dt)` passes `dt` to `mouse.read(dt)` and returns `rel: boolean` and `locked: boolean` on mouse frames; `mousePill(p, settings): { cls: string, text: string }` exported from `js/ui/status.js`.

- [ ] **Step 1: Write failing tests.** In `input.test.js`: a mouse stub whose `read(dt)` records `dt` and returns `{x, y, rel: true, locked: true}` shows `dt` arriving and `rel`/`locked` on the result; the existing stub without them gives `rel: false, locked: false`. In `pill.test.js`, `mousePill` returns:
  - `rel` and not `locked`: class `pill warn`, text "Relative, click the pad to lock".
  - `rel` and `locked` with `mouseDecay 0.5`: class `pill ok`, text containing "Relative, auto-centre 50%".
  - Not `rel`, `mouseMode 'rel'`: text "Absolute: this drill holds a position".
  - Not `rel`, `mouseMode 'abs'`: the current text, "Mouse input: position on the pad is the deflection".
- [ ] **Step 2: Run `node --test`.** Expected: FAIL.
- [ ] **Step 3: Implement.** `index.js`: `mouse.read(dt)`, add `rel: !!m.rel, locked: !!m.locked`. `status.js`: add `mousePill` and use it for the `settings.input === 'mouse'` branch. `main.js`: replace `createMouse(canvas, () => state.settings.shape)` with a getter returning `{ shape, sens: mouseSens, decay: mouseDecay, relative: input === 'mouse' && mouseMode === 'rel' && isMomentum(selected) }`.
- [ ] **Step 4: Run `node --test`.** Expected: all PASS.
- [ ] **Step 5: Ask before staging.** Propose a commit for the changed files and `test/pill.test.js`.

### Task 4: Settings panel and docs

**Files:**
- Modify: `js/ui/settings.js`, `index.html` (mouse FAQ answer)
- Test: `test/presets.test.js` (or the existing settings UI tests if one fits better)

**Interfaces:**
- Consumes: Task 1 setting keys.
- Produces: `SLIDERS` entries `['mouseDecay', 'Auto-centre', 0, 1, 0.05, pct]` and `['mouseSens', 'Mouse sensitivity', 0.25, 3, 0.05, x]`.

- [ ] **Step 1: Write failing test.** Both new keys exist in `SLIDERS` and `DEFAULTS.mouseDecay`, `DEFAULTS.mouseSens` lie inside their slider's min and max.
- [ ] **Step 2: Run `node --test test/presets.test.js`.** Expected: FAIL.
- [ ] **Step 3: Implement the panel.** Add the two sliders to `SLIDERS`, and render them in their own "Mouse" block after the main sliders (leave them out of the main list). Add a `Mouse mode` select (`rel`: "Relative: movement pushes, then fades", `abs`: "Absolute: pointer position is the deflection") wired like `st-mode` and `shape`. Add a note: relative applies in the Momentum drills only, the Direct drills stay absolute, and a stick centres by its own spring, so these settings are for the mouse.
- [ ] **Step 4: Update the mouse FAQ in `index.html`.** Say Mouse is absolute in the Direct drills, and relative in the Momentum drills by default (movement pushes and fades back, click the pad to lock, click or press any key to unlock). Keep the sentence about progress keeping mouse and stick scores apart.
- [ ] **Step 5: Run `node --test`.** Expected: all PASS, including the SEO tests. Then run `node server.js` and in the app check by hand: Mouse input plus Inertia shows the "click the pad to lock" pill; after a click, mouse movement pushes and the axis fades; a Direct drill shows "Absolute: this drill holds a position".
- [ ] **Step 6: Ask before staging.** Propose a commit for the changed files, plus the design doc and this plan.
