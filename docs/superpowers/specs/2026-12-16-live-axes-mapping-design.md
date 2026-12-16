# Live axes merged with axis mapping, mapped by axis name

Status: approved by the user on 2026-12-16 (first the merge, then the per-name mapping).

## Intent and why

The Live axes card always shows "X left/right, Y forward/back, Z twist", whatever drill is selected. Acquire has no twist, Twist has only one axis, and Flip and Burn is flown by yaw and thrust. The names confuse people when they change drill. The Axis mapping card repeats the same three rows in another place, so the bar and the mapping of one axis are far apart. Mapping is also per channel (x, y, z), so it cannot tell "the twist of Twist" from "the yaw of Flip".

## Goals

- Live axes shows only the axes the selected drill reads, named for what they do in that drill.
- The mapping controls (device, axis, Flip, Detect) live in the same row as the bar. The Axis mapping card goes away.
- Mapping is saved per axis name. A name that was never mapped uses a built-in default, so every drill works on first use. Every drill that uses a name shares its mapping, so a new drill picks up what the user already set.
- All axis names are in one list, so names stay consistent.

## Non-goals and anti-goals

- No new drill input. Flip, Docking and Orbit do not read x, so they get two rows. Strafe would be a new feature.
- No per-drill copies of a mapping. They would drift apart.
- The Devices card (device picker and raw axes) stays as it is.

## Approaches

1. One list of axis names; each drill lists `[slot, name]`; mapping saved by name. **Chosen.**
2. Keep mapping per channel and only rename labels per drill. Rejected: Twist and Yaw cannot be told apart, and no consistent list.
3. Per-drill mappings seeded from the last one. Rejected: drift, and the user maps every drill again.

## Design

- `js/axes.js` holds `AXES`, the list of names: `leftRight` ("Left / right", default stick axis 0), `upDown` ("Up / down", 1, `like: 'forwardBack'`), `forwardBack` ("Forward / back", 1, `like: 'upDown'`), `twist` ("Twist left / right", 2, `like: 'yaw'`), `yaw` ("Yaw left / right", 2, `like: 'twist'`). `like` pairs are the same physical axis under two wordings, and each follows the other until it is edited itself. It also exports the three sets drills use: `PAD_AXES`, `TWIST_AXES`, `SHIP_AXES`.
- A drill has `axes: [slot, name][]`. The slot (`x`, `y`, `z`) is what the drill code reads from the input, so drill logic does not change.
  - Acquire, Track, Hold, Inertia: `[['x','leftRight'],['y','upDown']]`.
  - Twist, Inertia Twist: `[['z','twist']]`.
  - Flip and Burn, Docking, Orbit: `[['z','yaw'],['y','forwardBack']]`.
- Saved mapping: `settings.maps[deviceKey][name] = { axis, inv }` and `settings.chanPad[name] = deviceKey`. Reading never writes: a name without an entry resolves to the entry of its `like` partner on the same device (Yaw from Twist, Forward / back from Up / down, and the reverse), else the built-in default. The first edit saves an entry.
- `createInput(...).read(dt, axes)` reads only the drill's names and fills the other slots with 0. `p.by` is keyed by name. Mouse and keyboard demo still fill slots directly.
- Old saved data is converted on load: `x` to `leftRight`, `y` to `upDown` and `forwardBack`, `z` to `twist` and `yaw`, in both `maps` and `chanPad`.
- New `js/ui/axes.js` owns the Live axes card: rows, bars, and the Map panel and Detect logic moved out of `js/ui/devices.js`. A row is label, bar, value, Map button. Map opens device (only with two or more devices), axis, Flip, Detect. Open rows stay open across redraws.
- Mouse input and the keyboard demo: no Map buttons. The rows still show.
- The `#mapBox` card is removed from `index.html`. The help text, the Devices note and the guides say to use Map in Live axes.

## Constraints

- Zero dependencies, ES modules, pnpm only.
- Detect only works on rows the drill shows, so to map the twist axis the user picks Twist or Flip and Burn first. The guides say this.

## Left to the builder

- Row widths in the narrow side column (labels like "Twist left / right" in 13px mono need checking).
