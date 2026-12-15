# Elite Dangerous focus: roadmap

Status file for a multi-session effort. Update the status column when a step lands.

## Goal

Make Stick Trainer a strong place for space-sim pilots, Elite Dangerous (ED) players first, to practise inertia and
flight assist off (FA off), while staying useful to any joystick user. Wording is general: ED and FA off are examples,
not the identity of the site (decided 2026-12-15, after step A). FA off means no auto-braking: speed and rotation persist until the pilot thrusts the other way.

Non-goals: copying game assets, exact vehicle stats, a flight sim. Keep the site name "Stick Trainer".

## Starting point (2026-12-15, commit b1ca2c9)

- Drills `coast` (2D) and `spin` (1D twist) exist in `js/drills/coast.js`: stick = thrust, cursor keeps velocity, walls
  bounce at half speed, settle = inside the ring and slower than `SETTLE_SPEED` for `SETTLE_MS`. Score = median ms,
  secondary = overshoots. `thrust` setting (default 2.0).
- The default drill is still `acquire` (`selected` in `js/main.js`, order in `js/drills/index.js`).
- One URL only. All explanatory text lives in the Help dialog in `index.html`. SEO checks are in `test/seo.test.js`
  (title 20-60 chars, description 70-160 chars, JSON-LD, canonical `https://sticktrainer.eu/`).
- CI deploys a fixed file list (`cp -r index.html css js fonts img ...` in `.github/workflows/ci.yml`), so every new
  page or asset must be added there. `scripts/stamp.js` adds `?v=SHA` to the css and js URLs only.

## Rules for every step

- Zero dependencies, ES modules, `pnpm` only. Tests: `node --test` must stay green. Write tests first for logic.
- Follow the existing style: small pure functions, short "why" comments, no extra error handling.
- Drill ids stay stable (`coast`, `spin`): saved history is keyed by id. Only labels change.
- Trademark: say the tool is unofficial and not affiliated with Frontier Developments. Use "Elite Dangerous" only as a
  plain description. No logos, screenshots or game art.
- Never claim exact game numbers. Presets are "feel", described as approximate.
- The user signs their own commits. Do not run `git commit`. Stage nothing without asking. Propose the commit command
  with the `Co-Authored-By` trailer as its own `-m`.
- No search-ranking promises. After a deploy the owner submits the sitemap in Google Search Console.

## Steps (in order)

| # | Step | Status |
|---|------|--------|
| A | Default, naming and SEO basics | done (6718400) |
| B1 | Flip and burn drill (ship with a heading) | done (4b26fa8) |
| B4 | Vehicle presets | done (f22f11a) |
| C | Guide pages | done (61f0f66) |
| B2 | Orbit drill | done (0d782eb) |
| B3 | Docking drill | done (4101d4b) |
| B5 | Two devices (separate twist and thrust device) | done (uncommitted) |

### A. Default, naming and SEO basics

- Coast becomes the first drill and the default selection. Chip labels: `coast` -> "Inertia", `spin` -> "Inertia Twist" (renamed from "FA Off" and "FA Off Yaw").
  Keep the ids. Update every place that shows a label (help headings, results, progress, tests).
- Tagline next to the title: "Joystick precision and inertia practice, for space sims like Elite Dangerous".
- Title "Stick Trainer: Joystick Practice for Space Sims"; descriptions mention Elite Dangerous and flight assist off as an
  example. Same in `og:*`, `twitter:*` and the JSON-LD description. Respect the length limits in `test/seo.test.js`.
- FA off explanation goes in the Help dialog only. The main page stays the app: no new text blocks and no FAQ structured data (it must match visible content, and the dialog is hidden until opened).
- "Unofficial, not affiliated with Frontier Developments" in the footer and the Help dialog.
- Update README. Extend `test/seo.test.js` (title mentions Elite Dangerous, disclaimer present, FAQ JSON-LD parses) and
  add a test that the first drill is `coast`.
- Done when: `node --test` is green, the page loads with Inertia preselected, nothing is committed.

### B1. Flip and burn

A top-down ship with a heading, like the real ship: thrust acts along the nose, rotation also persists.
Twist = yaw rate (angular acceleration), y = main thrust forward and back (reverse is weaker, setting `reverse`, default 50%, so a flip beats pulling back), x = lateral thrust (optional, setting; not in the first version, roll is unused).
Goal: fly to the ring and stop in it. Score: median time to stop. Secondary: overshoots. New file
`js/drills/flip.js`, ship drawn as a triangle with a velocity line. Tests first (rotation persists, thrust follows the
heading, settle rule reuses coast's constants).

### B4. Vehicle presets

A "Vehicle feel" select that sets thrust and turn acceleration, from nimble to sluggish (Sidewinder, Cobra Mk III,
Python, Anaconda as labels only). Described as approximate. Applies to Inertia, Inertia Twist and Flip and burn.

### C. Guide pages

Static pages, each with its own title, description, canonical URL, H1 and a link to the trainer: a guide to flying with
flight assist off, a flip-and-burn guide, a joystick and HOTAS setup page. Link them from the main page and the footer,
add them to `sitemap.xml`, add them to the deploy copy list in `ci.yml`, and extend `test/seo.test.js` to cover every
page in the sitemap. Check `scripts/stamp.js` still stamps what it should.

Built: `guides/flight-assist-off/`, `guides/flip-and-burn/` and `guides/joystick-setup/`, each an `index.html` with root-absolute
asset links (`/css/style.css`, so they also work without the trailing slash). No script, only JSON-LD (`TechArticle`). The main page gets only
footer links and one line in the Help dialog. `stamp.js` now stamps every `.html` file and an optional leading slash.
`server.js` serves a directory's `index.html`. `test/guides.test.js` checks every sitemap URL. The joystick page says
two devices are not supported yet (B5).

### B2. Orbit

Keep a moving target in the front of the ship while drifting around it (circle strafing). Builds on B1's ship model.
Score: percent of time the target is inside the aiming cone.

Built: `js/drills/orbit.js` (id `orbit`, after `flip`), flying with Flip and Burn's model, now shared as `fly` in `flip.js`. The target
circles the centre slowly (`LAP` 0.25 rad/s, radius 0.3 of the active radius, breathing by 0.06) from random phases; the vehicle starts at rest
opposite it. Time counts only while the target is within `CONE` (15 degrees each side of the nose) and the range is within `BAND`
(0.25 to 0.6 of the active radius, drawn as two dashed rings). The run lasts the existing Run length setting (`duration`, default 30 s), the score
is percent of it on target (higher is better), the secondary figure is "Lock lost N times". No new setting. A scripted pilot gets about 76%
at the default feel, an idle vehicle 0%.

### B3. Docking

Approach a pad and stop on it under a speed limit; touching the limit or the pad edge too fast fails the round.

Built: `js/drills/docking.js` (id `docking`, after `orbit`), flying with `fly` and the settle loop of `settleRound`. The pad is a ring of the Ring size
setting at a random spot; the vehicle keeps heading, spin and speed between rounds. A funnel limits speed (`limitAt`): none outside the docking
zone (`ZONE` 2.5 pad radii), `ZONE_LIMIT` 0.6 at the zone edge, falling in a straight line to `PAD_LIMIT` 0.25 at the pad edge and on the pad
(the settle speed 0.1 still decides when a round finishes, so a slow touch is a miss, not a crash). Going over the limit is a crash: the vehicle goes
back to rest at the place and heading where the round began, the pad and the round clock stay, and `crashes` goes up. Score is the median ms per
round, secondary figure "Crashes N". Drawing: faint dashed zone ring, pad ring and speed line turn red above `WARN` 0.8 of the limit (the state
never holds an over-limit speed, since a crash resets it). No new setting. A scripted pilot that plans for the flip docks every round with no
crashes at every Vehicle feel; one that never brakes docks none.

### B5. Two devices

Let the user pick a separate device for twist and thrust (many players use two sticks). Today `padId` and `maps`
describe one device; this needs a per-axis device choice in settings and in the Device panel. Keep the one-device
default.

Built: setting `chanPad` (`{}` by default, fresh per load, malformed value reset) maps `x`, `y`, `z` to a device key; missing means the main
device (`padId`, else the first pad). `deviceKey` in `js/input/gamepad.js` is the plain `pad.id` for the first device with that id and `id#2`,
`id#3` for later twins, in `getGamepads()` order, and is used for `padId`, `chanPad`, `maps` and the select values. Axis maps stay per device,
so a channel uses `mapFor(settings, key)` and that device's flip flag. A chosen device that is not connected quietly falls back to the main one
(the saved choice is kept for when it returns); no main device behaves as before. Pure helpers: `keyPads`, `chanDevs`, `readDevs`, `setChanPad`,
`deviceLabel`, `padLabel`. `p` keeps `x, y, z, raw, src, pad, pads` and adds `key`, `devs`, `rawBy` and `by` (channel to key). UI: with two or
more devices each channel row gets a Device select on its own line (Main device plus each device), and Axis, Flip and Detect act on that row's
device; the raw bars stay on the main device with a short note. The header pill shows both short names (30 characters each) when channels come
from more than one device. Mouse mode and the keyboard demo ignore `chanPad`. Help dialog, joystick guide and README updated. Not tested on
real hardware.
