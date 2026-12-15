# Relative mouse mode for Momentum drills

Status: approved by the user on 2026-12-15.

## Intent and why

Elite Dangerous players fly with flight assist off using the mouse in relative mode: movement adds to the axis, and the axis then fades back to zero by itself, so there is no centring effort. A stick has its own spring, so only the mouse needs this. Today the trainer's mouse is absolute (pointer position on the pad is the deflection), which is the wrong feel for the Momentum drills.

## Goals

- Mouse relative mode with an auto-centre (fade) setting, default on at the fastest fade.
- Applies only in Momentum drills (Coast, Spin, Flip, Docking, Orbit).

## Non-goals and anti-goals

- No software fade for the stick. A stick that centres in software would be a false feel.
- Direct drills (Acquire, Track, Hold, Twist) never go relative: at full fade they cannot hold a position, so they would be unusable.
- No third input chip. It would split progress history in three.

## Approaches

1. Fade inside `mouse.js`, one `Mouse` input, mode chosen by setting plus drill group. **Chosen.**
2. A third "Mouse relative" input chip. Rejected: splits history, crowds the input row.
3. Switch by drill with no settings. Rejected: no way to turn it off or tune it.

## Design

- Settings (in `js/settings.js` DEFAULTS and a "Mouse" block in the settings panel): `mouseMode` (`'rel'` default, or `'abs'`), `mouseDecay` (0 to 1, default 1, shown as 0 to 100%), `mouseSens` (default 1). A note says these are mouse-only because a stick centres by its own spring.
- `isMomentum(id)` exported next to `GROUPS` in `js/drills/index.js`. Relative is on only when `mouseMode === 'rel'` and the selected drill is Momentum; otherwise the mouse behaves as today.
- `js/input/mouse.js` keeps an axis. Each pointer movement adds `movement * pxScale * mouseSens` (clamped into the active area with `inArea`); each frame the axis fades toward zero. A pure function does the fade so tests can cover it. At 100% the fade time constant is about 80 ms; both this and the pixel scale are first guesses and `mouseSens` covers the rest.
- Pointer lock: clicking the pad locks the mouse; a click or any key unlocks it. Movement only counts while the pad holds the lock.
- The status pill shows one of: "Relative, click the pad to lock", "Relative, auto-centre N%", "Absolute: this drill holds a position".
- Docs: the mouse FAQ in `index.html` and the help dialog text.

## Constraints

- Zero dependencies, ES modules, pnpm only (see project notes).
- Settings load must keep working for saved data without the new keys (`DEFAULTS` merge already does this).

## Left to the builder

- Exact constants (fade rate, pixels per unit of deflection), tuned by feel.
- Exact wording of the settings note and pill text.
- Progress history is unchanged: Momentum mouse scores are now relative by default, older ones were absolute. Not separated, a call made with the user's design approval.
