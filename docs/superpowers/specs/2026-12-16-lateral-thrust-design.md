# Lateral thrust in the vehicle drills, and plainer axis names

Status: approved by the user on 2026-12-16 (lateral thrust in all three vehicle drills; axis names; groups stay Direct and Momentum).

## Intent and why

Flip and Burn, Docking and Orbit fly like a ship with flight assist off, but the vehicle can only burn along its nose. A real ship also has side thrusters, and Orbit is described as "circle strafing" without any strafing. The stick's left / right axis is unused in these drills.

Separately, the axis names in Live axes are uneven ("Twist left / right", "Yaw left / right", "Forward / back"). They become short and consistent.

## Goals

- The three vehicle drills take a lateral (sideways) thrust from the stick, along the vehicle's right side.
- Lateral strength is a setting, next to Reverse thrust, and part of the Vehicle feel presets.
- Live axes names: Left / Right, Up / Down, Twist for the cursor drills; Yaw, Strafe, Thrust for the vehicle drills.

## Non-goals and anti-goals

- No change to the groups (Direct, Momentum) or to which drill is in which.
- No vertical thrust, no roll.
- No off switch. The slider's lowest value is 10%.
- Lateral must not let the mouse drive yaw and lateral at once.

## Approaches

1. Lateral in the shared `fly()`, so all three drills get it. **Chosen.** One place, and the three drills stay alike.
2. Lateral in Flip and Burn only. Rejected: Orbit and Docking would fly differently, and Orbit is the drill where strafing matters most.
3. A toggle that turns lateral on. Rejected: a second setting for little gain; the slider already scales it.

## Design

- `fly()` in `js/drills/flip.js` adds a sideways push: `p.x * thrust * lateral * dt` along the vehicle's right side. The right side is the nose rotated 90 degrees clockwise: `(cos head, sin head)` on a screen whose y points down. Stick right pushes right. Flip and Burn, Docking and Orbit need no other change, because they all call `fly()`.
- `js/axes.js`: new name `strafe` ("Strafe", default stick axis 0, `like: 'leftRight'`); `leftRight` gets `like: 'strafe'`. `SHIP_AXES` becomes `[['z','yaw'],['x','strafe'],['y','forwardBack']]`.
- Labels only (keys stay, so saved mappings keep working): `leftRight` "Left / Right", `upDown` "Up / Down", `twist` "Twist", `yaw` "Yaw", `forwardBack` "Thrust". A comment on `forwardBack` says the key is old and the label is new.
- Settings: new `lateral` setting, default 0.5, slider "Strafe thrust" 10% to 100%, step 0.05, shown as a share of Thrust. `DEFAULTS` gets it. Presets get `lateral` equal to `reverse` (Nimble 0.6, Balanced 0.5, Heavy 0.4, Sluggish 0.3). `KEYS` in `js/presets.js` and the preset select update include it. Old saves get the default on load and still match Balanced.
- Mouse: in `js/input/index.js` the mouse sets `x` and `z` to the same value. For a drill whose axes include `z`, the mouse `x` is 0, so the mouse drives yaw only. Pad drills (no `z`) keep `x`. The keyboard demo is unchanged: arrows give `x`, Q and E give `z`.
- Text: the three drill descriptions, the settings note (Thrust, Turn, Reverse thrust, Strafe thrust), the keyboard note in Live axes, the Flip and Burn guide, the Flight Assist Off guide line that names "Twist left / right", and the README drill list.

## Tests

- Stick right with the nose up pushes right; with the nose turned 90 degrees the push turns with it; stick left reverses it.
- Lateral scales with Thrust and the Strafe thrust setting.
- The mouse leaves lateral at 0 in a drill with `z`, and keeps `x` in a pad drill.
- `AXES` labels, the `like` pairs, `SHIP_AXES`, the settings default, preset values on the slider grid, and a save without `lateral` still matching Balanced.

## Left to the builder

Exact wording of the text changes. Past Flip and Burn, Orbit and Docking scores are not comparable with new ones, because lateral makes the drills easier; no migration is planned.
