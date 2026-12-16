# Live axes merged with axis mapping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Live axes shows only the axes the selected drill reads, named for that drill, and carries each axis's mapping controls. Mapping is saved per axis name.

**Architecture:** One list of axis names (`js/axes.js`). Each drill declares `axes: [slot, name][]`. `js/input/gamepad.js` resolves mapping by name; `js/ui/axes.js` owns the Live axes card and replaces the Axis mapping card.

**Tech Stack:** Zero dependencies, ES modules, `node --test`, pnpm only.

**Spec:** `docs/superpowers/specs/2026-12-16-live-axes-mapping-design.md`

## Global Constraints

- Zero dependencies, ES modules, pnpm only.
- Names and labels, exactly: `leftRight` "Left / right" (axis 0), `upDown` "Up / down" (1, `like: 'forwardBack'`), `forwardBack` "Forward / back" (1, `like: 'upDown'`), `twist` "Twist left / right" (2, `like: 'yaw'`), `yaw` "Yaw left / right" (2, `like: 'twist'`).
- Drill to axes: Acquire, Track, Hold, Inertia = `[['x','leftRight'],['y','upDown']]`. Twist, Inertia Twist = `[['z','twist']]`. Flip and Burn, Docking, Orbit = `[['z','yaw'],['y','forwardBack']]`.
- Saved shape: `settings.maps[deviceKey][name] = { axis, inv }`, `settings.chanPad[name] = deviceKey`. Reading never writes.
- Comments say why, one line. No emojis in code or copy.
- Git: the user stages and commits (and signs). Do not run `git add` or `git commit`; at each commit step, give the user the command.

## Review Focus

- Saved data from before this change loads with the same mapping (test: migration of `maps` and `chanPad`).
- Mouse input and the keyboard demo: no Map buttons, rows still show (test: `mapRows`).
- Detect running on a row that disappears (drill or input switched) must stop (test: `liveDetect`).
- A name never mapped works on first use with its built-in default, and Yaw follows Twist's saved mapping until Yaw is edited (test: `axisFor`).
- Slots a drill does not use read 0, never `undefined` (test: `readDevs`).

---

### Task 1: The axis names and the drills' axes

**Files:**
- Create: `js/axes.js`
- Modify: `js/drills/acquire.js`, `js/drills/coast.js`, `js/drills/flip.js`, `js/drills/docking.js`, `js/drills/hold.js`, `js/drills/track.js`, `js/drills/orbit.js`
- Test: `test/axes.test.js` (create)

**Interfaces:**
- Produces: `AXES: Record<name, { label: string, axis: number, like?: string }>`, `NAMES: string[]`, `PAD_AXES`, `TWIST_AXES`, `SHIP_AXES` (each `[slot, name][]`), and `DRILLS[id].axes`.

- [ ] **Step 1: Write the failing test.** Every id in `ORDER` has a non-empty `axes`; every slot is `x|y|z` and unique within the drill; every name is a key of `AXES`; every `like` is a key of `AXES`. Then the per-drill `axes` equal the table in Global Constraints. `AXES` labels and default axes equal the table.
- [ ] **Step 2: Run** `pnpm test test/axes.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Create `js/axes.js`** with the list and the three sets, one-line comments saying the name picks the saved mapping and the slot is what drill code reads. Add `axes` to each drill's meta (for the Acquire and Coast factories, in the `meta` passed in).
- [ ] **Step 4: Run** `pnpm test`. Expected: all pass.
- [ ] **Step 5: Commit** (user runs it): the spec, the plan, `js/axes.js`, `js/drills/*.js`, `test/axes.test.js`. Message: `list every axis name once and let each drill declare the axes it reads`.

### Task 2: Mapping by axis name, with migration

**Files:**
- Modify: `js/input/gamepad.js`, `js/input/index.js`, `js/settings.js`
- Test: `test/gamepad.test.js`, `test/input.test.js`, `test/settings.test.js`

**Interfaces:**
- Consumes: `AXES`, `NAMES` (Task 1).
- Produces in `gamepad.js`:
  - `axisFor(settings, devKey, name): { axis, inv }`: the saved entry, else the entry of `AXES[name].like` on the same device, else `{ axis: AXES[name].axis, inv: false }`. Does not write.
  - `withAxis(maps, devKey, name, entry): maps`: a copy of `maps` with that entry set.
  - `chanDevs(devs, main, chanPad, names = NAMES)`: `Record<name, dev>`.
  - `readDevs(devs, main, settings, axes = LEGACY)`: `{ x, y, z, raw, rawBy, by }`. `axes` is `[slot, name][]`; slots not listed read `0`; `by` is `Record<name, deviceKey>` for the listed names. `LEGACY` is `[['x','leftRight'],['y','upDown'],['z','twist']]`.
  - `setChanPad(chanPad, name, key)` keeps its behaviour with names as keys. `padLabel` uses the devices in `by`.
  - Removed: `defaultMap`, `mapFor`, `readPad`, `CHANNELS` (nothing outside tests uses `readPad`).
- Produces in `settings.js`: `load` converts old data (see step 5).
- `createInput(...).read(dt, axes)` passes `axes` to `readDevs`.

- [ ] **Step 1: Write the failing tests.** In `gamepad.test.js`: `axisFor` default for each name; `axisFor('yaw')` follows a saved `twist` entry on the same device and does not follow one on another device; an own `yaw` entry wins; `withAxis` leaves the old object unchanged; `readDevs` with `[['z','yaw'],['y','forwardBack']]` reads yaw and forward/back and gives `x === 0`; flips apply per name; two devices with `chanPad: { forwardBack: 'B' }`. Port the existing `chanDevs`, `readDevs`, `padLabel`, `setChanPad` tests to names (`leftRight`, `upDown`, `twist` replace `x`, `y`, `z`); drop the `readPad` tests and keep the NaN and missing-axis checks on `readDevs`. In `input.test.js`: port `chanPad` keys to names, and add a test that `read(16, SHIP_AXES)` returns `x: 0`. In `settings.test.js`: old `maps: { P: { x: 3, y: 4, z: 5, ix: true, iy: false, iz: true } }` loads as `leftRight {3,true}`, `upDown {4,false}`, `forwardBack {4,false}`, `twist {5,true}`, `yaw {5,true}`; old `chanPad: { y: 'B', z: 'C' }` loads as `upDown` and `forwardBack` `'B'`, `twist` and `yaw` `'C'`; new-format data is left as it is; a malformed `maps` or `chanPad` is still reset to `{}`.
- [ ] **Step 2: Run** `pnpm test`. Expected: the new and ported tests FAIL.
- [ ] **Step 3: Implement** the interfaces above in `gamepad.js` and `index.js` (`readDevs` builds `by` from `chanDevs` for the listed names only).
- [ ] **Step 4: Update the header comment** of `gamepad.js` and the `settings.js` comment about `mapFor`.
- [ ] **Step 5: Implement the conversion in `js/settings.js`:** a pure `migrate(maps, chanPad)` used by `load`. A device map is old when it has a numeric `x`, `y` or `z`; it converts as in the test and drops the old keys. A `chanPad` is converted key by key the same way; keys that are already names stay.
- [ ] **Step 6: Run** `pnpm test`. Expected: all pass.
- [ ] **Step 7: Commit** (user runs it): `js/input/gamepad.js`, `js/input/index.js`, `js/settings.js`, the three test files. Message: `save the axis mapping per axis name and convert old saved mappings`.

### Task 3: One Live axes card with mapping

**Files:**
- Create: `js/ui/axes.js`
- Modify: `js/ui/devices.js`, `js/ui/status.js`, `js/main.js`, `index.html`, `css/style.css`
- Test: `test/axes.test.js`

**Interfaces:**
- Consumes: `AXES`, `DRILLS[id].axes`, `axisFor`, `withAxis`, `chanDevs` data in `p.by`, `deviceLabel`, `setChanPad`, `startDetect`, `stepDetect`, `setBar`.
- Produces in `js/ui/axes.js`:
  - `mapRows(axes: [slot, name][], p): string[]`: the names that get a Map button: all names of `axes` when `p.src === 'pad'`, else `[]`.
  - `liveDetect(detect | null, rows: string[]): detect | null`: `detect` if `detect.ch` is in `rows`, else `null`.
  - `mountAxes(state, save): { update(p, dt, drillId) }`.

- [ ] **Step 1: Write the failing tests** for `mapRows` (`PAD_AXES` with `{ src: 'pad' }` gives `['leftRight','upDown']`; `[]` for `'mouse'` and `'key'`; `SHIP_AXES` gives `['yaw','forwardBack']`) and `liveDetect` (`{ ch: 'yaw' }` against `['leftRight']` is `null`; `{ ch: 'leftRight' }` returns the same object; `null` stays `null`).
- [ ] **Step 2: Run** `pnpm test test/axes.test.js`. Expected: FAIL.
- [ ] **Step 3: Create `js/ui/axes.js`.** Move the mapping logic (panel markup, change and click handlers, Detect step, the redraw guard, the keyboard note) from `devices.js`, with these differences:
  - Rows come from `DRILLS[drillId].axes`. A row is the `.axis` line (label from `AXES[name].label`, bar `lv-<slot>`, value `lo-<slot>`) plus a Map button (`data-map="<name>"`, `aria-expanded`) for names in `mapRows`.
  - The row's panel (under the row when open): device select (only with more than one device), axis select, Flip checkbox, Detect button. Changes go through `withAxis` and `setChanPad` on `state.settings`, then `save()`. Open names are kept in a `Set` so a redraw keeps them open.
  - The redraw signature adds the drill id, `p.src` and the sorted open set. Bars are written every frame by id; markup is rebuilt only when the signature changes.
  - Each frame `detect = liveDetect(detect, rows)` before the Detect step; a change forces a redraw.
  - With `p.src === 'key'` and the stick chosen, the keyboard note shows under the rows.
- [ ] **Step 4: Trim the old code.** `devices.js` keeps the picker, `padNote` and raw bars; update its header comment. `status.js` loses `AXES` and the bar loop; keep `setBar` exported. `main.js`: mount `axes` next to `devices`; call `input.read(dt, DRILLS[selected].axes)` and `axes.update(p, dt, selected)` in `frame`.
- [ ] **Step 5: `index.html`:** remove the `#mapBox` card; the `#padNote` text becomes `The raw axes below show this device, and every row in Live axes set to it follows this choice.`
- [ ] **Step 6: `css/style.css`:** `#live .axis` gets a column for the Map button and a label column that fits `Twist left / right` on one line at 13px mono; the panel sits under its row, indented to the bar and reuses the `.map` grid without the label cell. Remove rules only the old card used.
- [ ] **Step 7: Run** `pnpm test`. Expected: all pass.
- [ ] **Step 8: Check by hand** in the browser (`pnpm start`): each drill shows its rows; Map opens and changes axis and Flip; Detect stops when the drill changes; Mouse input hides Map; old saved data (set in localStorage before reload) keeps its mapping. Report what could not be checked (no real stick or second device).
- [ ] **Step 9: Commit** (user runs it): `js/ui/axes.js`, `js/ui/devices.js`, `js/ui/status.js`, `js/main.js`, `index.html`, `css/style.css`, `test/axes.test.js`. Message: `merge axis mapping into Live axes and show only the axes the drill uses`.

### Task 4: Copy that names the old card

**Files:**
- Modify: `index.html` (help text), `guides/joystick-setup/index.html` (two places), `guides/flight-assist-off/index.html` (one place)

- [ ] **Step 1: Rewrite** each mention of "Axis mapping": press Map next to an axis in Live axes. Joystick guide, two-device bullet: each row in Live axes gets a Device list inside Map. Joystick guide, mapping paragraph: add that Live axes shows only the selected drill's axes, so to map the twist axis pick Twist or Flip and Burn first, and that a mapping is shared by every drill that uses the same axis. Flight-assist guide: "with Map next to Twist in Live axes (pick Inertia Twist first)".
- [ ] **Step 2: Run** `pnpm test`. Expected: all pass. If the lastmod or guide tests fail on dates, use `scripts/lastmod.js`, not hand edits.
- [ ] **Step 3: `grep -rni "axis mapping"`** over `index.html`, `guides`, `js`, `README.md`. Expected: no matches.
- [ ] **Step 4: Commit** (user runs it): `index.html`, `guides/*/index.html`, plus `sitemap.xml` if the lastmod script changed it. Message: `point help and guides at Map in Live axes`.
