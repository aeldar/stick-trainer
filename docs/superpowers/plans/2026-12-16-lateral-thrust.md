# Lateral Thrust and Axis Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flip and Burn, Docking and Orbit take sideways thrust from the stick, with a Strafe thrust slider, and the Live axes names become short and consistent.

**Architecture:** `fly()` in `js/drills/flip.js` is shared by the three vehicle drills, so one extra thrust term covers all of them. A new axis name `strafe` joins `SHIP_AXES`; the other names change label only, so saved mappings stay valid. `lateral` is a new setting, saved and preset like `reverse`.

**Tech Stack:** Plain ES modules, no dependencies, `node --test`, `pnpm` only.

**Spec:** `docs/superpowers/specs/2026-12-16-lateral-thrust-design.md`

## Global Constraints

- Zero dependencies, ES modules, `pnpm` only (`pnpm test`).
- Groups stay Direct and Momentum, with the same drills.
- Internal axis keys `leftRight`, `upDown`, `forwardBack`, `twist`, `yaw` do not change (saved mappings use them). The new key is `strafe`.
- Labels: `leftRight` "Left / Right", `upDown` "Up / Down", `twist` "Twist", `yaw` "Yaw", `forwardBack` "Thrust", `strafe` "Strafe".
- `lateral` default 0.5; slider "Strafe thrust", min 0.1, max 1, step 0.05, shown as a percent. Preset values equal `reverse`: Nimble 0.6, Balanced 0.5, Heavy 0.4, Sluggish 0.3.
- Code style: pure functions, short, a one-line comment on why for anything not obvious. No extra error handling.
- Git: ask before every `git add` and `git commit`. The user signs commits, so propose the command and do not run it.

## Review Focus

- An old save with no `lateral` loads with 0.5 and still shows Balanced (Task 3).
- The mouse must not drive yaw and strafe at once in a vehicle drill (Task 2).
- A stick whose axis 0 is roll now strafes by default; Map and Flip must change that like any other axis (Task 2).
- Keyboard demo: arrows strafe while Q and E yaw, at the same time (Task 2).
- A cfg without `lateral` would give NaN positions, so every test cfg that calls `fly()` carries it (Task 1).

---

### Task 1: Lateral thrust in `fly()`

**Files:**
- Modify: `js/drills/flip.js`, `js/settings.js`
- Test: `test/flip.test.js`, `test/orbit.test.js`, `test/docking.test.js`

**Interfaces:**
- Consumes: `p.x` (stick left/right, -1..1) and `s.cfg.lateral` (share of thrust).
- Produces: `fly(s, p, dt)` also adds a velocity push along the vehicle's right side, `(cos head, sin head)` on the y-down screen. `DEFAULTS.lateral = 0.5`.

- [ ] **Step 1: Add `lateral: 0.5` to the `cfg` in the three test files, and write the failing tests** in `test/flip.test.js`. Replace the test "the left/right axis does nothing" with:
  - `stick right pushes the vehicle to its right`: nose up, `{x:1,y:0,z:0}`, 500 ms (thrust 2, lateral 0.5) gives `vel.x` 0.5, `vel.y` 0.
  - `the push turns with the nose`: `head: Math.PI / 2` gives `vel.x` 0, `vel.y` 0.5 (screen down is the vehicle's right).
  - `stick left pushes the other way`: `x: -1` gives `vel.x` -0.5.
  - `lateral 1 strafes as hard as the main engine`: cfg `lateral: 1` gives `vel.x` 1.
  - `lateral thrust is weaker than forward thrust by default`: `0 < DEFAULTS.lateral < 1`.
  In `test/orbit.test.js` and `test/docking.test.js` add one test each, `orbit strafes` / `docking strafes`: a step with `{x:1,y:0,z:0}` from rest moves `vel.x` above 0.

- [ ] **Step 2: Run** `pnpm test test/flip.test.js test/orbit.test.js test/docking.test.js`. Expected: the new tests FAIL.

- [ ] **Step 3: In `fly()`** compute `side = p.x * s.cfg.thrust * s.cfg.lateral * sec` and add `Math.cos(head) * side` to `v.x` and `Math.sin(head) * side` to `v.y`. Add a one-line comment that the right side is the nose turned 90 degrees clockwise. Add `lateral: 0.5` to `DEFAULTS` in `js/settings.js`. Update the comment at the top of `flip.js` to mention side thrust.

- [ ] **Step 4: Run** `pnpm test`. Expected: PASS (axis and preset tests are still the old ones and still pass).

- [ ] **Step 5: Commit.** Ask the user first.

---

### Task 2: The `strafe` axis, the new labels and the mouse rule

**Files:**
- Modify: `js/axes.js`, `js/input/index.js`, `js/ui/axes.js`
- Test: `test/axes.test.js`, `test/input.test.js`, `test/gamepad.test.js`

**Interfaces:**
- Consumes: `AXES`, `SHIP_AXES`, `readDevs(devs, main, settings, axes)`, `createInput(...).read(dt, axes)`.
- Produces: `SHIP_AXES = [['z','yaw'],['x','strafe'],['y','forwardBack']]`; `AXES.strafe = { label: 'Strafe', axis: 0, like: 'leftRight' }`; `AXES.leftRight.like = 'strafe'`.

- [ ] **Step 1: Write the failing tests.**
  - `test/axes.test.js`: the names test lists, in order, `leftRight` "Left / Right" 0 `strafe`; `upDown` "Up / Down" 1 `forwardBack`; `forwardBack` "Thrust" 1 `upDown`; `twist` "Twist" 2 `yaw`; `yaw` "Yaw" 2 `twist`; `strafe` "Strafe" 0 `leftRight`. The per-drill test uses `ship = [['z','yaw'],['x','strafe'],['y','forwardBack']]`. `mapRows(SHIP_AXES, {src:'pad'})` equals `['yaw','strafe','forwardBack']`.
  - `test/input.test.js`: change the SHIP_AXES test to read the pad's x as well, with `by` including `strafe`; add `mouse with a vehicle drill drives yaw only` (`createInput` with `input: 'mouse'`, `read(16, SHIP_AXES)` gives `x` 0 and `z` 0.4) and `mouse with a pad drill keeps x` (`read(16, PAD_AXES)` gives `x` 0.4). The existing "mouse input mirrors x onto z" test (no axes) must still pass.
  - `test/gamepad.test.js`: update the SHIP_AXES `readDevs` test to `[0.9, 0.5, 0.25]` and `by` with `strafe: 'A'`; add `strafe follows Left / Right until it is edited`: after `withAxis(maps, 'A', 'leftRight', {axis: 3, inv: false})`, `axisFor` for `strafe` returns axis 3; after editing `strafe` itself, it returns its own entry.

- [ ] **Step 2: Run** `pnpm test`. Expected: the new and changed tests FAIL.

- [ ] **Step 3: Edit `js/axes.js`:** labels and `like` as in Global Constraints, add `strafe`, update `SHIP_AXES`, and add a comment on `forwardBack` that the key is old and the label is new. In `js/input/index.js`, in the mouse branch, set `x` to 0 when `axes` lists both an `x` and a `z` slot (a one-line comment: the mouse has one axis and yaw already uses it). In `js/ui/axes.js` update `KEYBOARD_NOTE` to say arrows give left/right and up/down, Q and E give twist or yaw, and arrows also strafe in the vehicle drills.

- [ ] **Step 4: Run** `pnpm test`. Expected: PASS.

- [ ] **Step 5: Commit.** Ask the user first.

---

### Task 3: The Strafe thrust slider and presets

**Files:**
- Modify: `js/ui/settings.js`, `js/presets.js`
- Test: `test/presets.test.js`, `test/settings.test.js`

**Interfaces:**
- Consumes: `DEFAULTS.lateral` from Task 1.
- Produces: slider `['lateral', 'Strafe thrust', 0.1, 1, 0.05, v => `${Math.round(v * 100)}%`]` placed after `reverse`; presets carry `lateral`; `KEYS` in `js/presets.js` and the feel handler's key list in `js/ui/settings.js` include `lateral`.

- [ ] **Step 1: Write the failing tests.** In `test/presets.test.js`: `KEYS` gains `'lateral'`; the `applyPreset` test expects `[1.4, 8, 0.4, 0.4]` for `heavy`; add `presetFor says custom when lateral differs` (`{...DEFAULTS, lateral: 0.55}`). The existing slider-grid and sorted-values tests then cover the new values. In `test/settings.test.js` add `a save without lateral loads 0.5 and still shows Balanced`: `load` with a stored settings object that has no `lateral`, then `presetFor` gives `balanced`.

- [ ] **Step 2: Run** `pnpm test test/presets.test.js test/settings.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** Add the slider row, add `lateral` to each preset and to `applyPreset`, add `'lateral'` to `KEYS` and to the list refreshed by the feel select. Reword the note under the sliders: Vehicle feel sets Thrust, Turn, Reverse thrust and Strafe thrust together; Strafe thrust is how strong sideways thrust is compared with forward thrust.

- [ ] **Step 4: Run** `pnpm test`. Expected: PASS.

- [ ] **Step 5: Commit.** Ask the user first.

---

### Task 4: Text, guides and README

**Files:**
- Modify: `js/drills/flip.js`, `js/drills/orbit.js`, `js/drills/docking.js` (the `desc` strings), `index.html` (the Flip and Burn paragraph and the Vehicle feel paragraph), `guides/flip-and-burn/index.html`, `guides/joystick-setup/index.html`, `guides/flight-assist-off/index.html`, `README.md`
- Test: `test/guides.test.js`, `test/seo.test.js`, `test/lastmod.test.js`, `test/stamp.test.js` (run, do not edit unless a failure names a rule)

- [ ] **Step 1: Update the text.**
  - Drill `desc` strings: Flip and Burn says the stick also pushes the vehicle sideways, weaker than forward; Orbit says strafing sideways is how you circle the target; Docking mentions sideways thrust for lining up.
  - `index.html`: remove "There is no sideways thrust" from the Flip and Burn paragraph and say left/right strafes; the Vehicle feel paragraph names Strafe thrust.
  - `guides/flip-and-burn`: the opening paragraph no longer says "no sideways thrust"; the Reverse thrust paragraph gets a following paragraph on Strafe thrust (default 50%, weaker than the main engine, cancels sideways drift without turning, so the flip is still the main skill); the tips list gets one tip: use Strafe thrust at 10% to practise the flip.
  - `guides/joystick-setup`: the Live axes paragraph names "yaw, strafe and thrust in Flip and Burn"; add that Strafe follows Left / Right until you map it, and that the mouse has no strafe.
  - `guides/flight-assist-off`: "Twist left / right" becomes "Twist".
  - `README.md`: Flip and Burn bullet mentions strafing; the Vehicle feel line names strafe thrust; the axes line lists left/right, forward/back, twist and strafe.

- [ ] **Step 2: Run** `pnpm test`. Expected: PASS. If a sitemap, lastmod or stamp test fails because a guide changed, follow the rule its message names (the same script that stamps dates); say so in the report.

- [ ] **Step 3: Open the app** with `pnpm start` outside the sandbox, or ask the user to. Check that Live axes shows Yaw, Strafe, Thrust in Flip and Burn and Left / Right, Up / Down in Inertia, that the keyboard strafes with arrows, and that the Strafe thrust slider moves the feel select to Custom. This cannot be run inside the sandbox, so say what was not checked.

- [ ] **Step 4: Commit.** Ask the user first.
