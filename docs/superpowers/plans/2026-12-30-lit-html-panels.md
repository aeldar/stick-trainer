# lit-html Panels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render every part of the page that the code creates with lit-html, with no change in what the visitor sees or can do.

**Architecture:** Each panel gets exported view functions that take data and handlers and return a lit-html template; its `mount` function keeps the state and calls `render`. Panels that follow the input render every frame and let lit-html update only what changed, so the signature comparison goes away.

**Tech Stack:** lit-html, TypeScript, Vite, Vitest (no DOM library).

**Spec:** `docs/adr/0011-render-panels-with-lit-html.md`

Do this after `2026-12-30-oxfmt-and-oxlint.md`, so the two changes do not mix.

## Global Constraints

- Site dependency, exact version: `lit-html@3.3.3`. No other new dependency (ADR 0009), so no DOM library for tests.
- Pages stay hand-written HTML. Drills, input handling and canvas drawing do not use lit-html. CSS modules stay.
- The result card, the status pill, the help, menu, feedback and update code do not create markup: leave them.
- Element ids and classes stay as they are (`st-<key>`, `so-<key>`, `st-feel`, `st-mode`, `st-mouseMode`, `shape`; `scripts/record-demo.ts` clicks `#drills button`).
- The public signatures of `mountDevices`, `mountPractice`, `renderProgress`, `mountSettings` and `mountAxes` stay.
- Work on `main`. Never run `git add` or `git commit` without asking; the user runs the commits. Do not push.
- After each task: `pnpm check && pnpm lint && pnpm test` pass.

## Review Focus

1. Saved slider values after a reload (deadzone `0.005`, curve `0.35`): a range input rounds its value if `.value` is set before `min`, `max` and `step`. Test in Task 3.
2. Vehicle feel chosen as "Custom" by hand, then another slider moved: the list shows the matching preset again. This needs `live()`. Browser check in Task 3.
3. A dropdown opened in Devices or Live axes stays open while frames are drawn. Browser check in Task 4.
4. A device unplugged while its Map panel is open: no error, no Map button for the keyboard. Test in Task 4.
5. The lit-html licence (BSD-3-Clause) asks for its notice to ship with the code. Test in Task 1.

## Browser check (used by Tasks 1 to 4)

Run the app outside the sandbox (`preview_start`, or the user runs `pnpm start`) and open <http://localhost:8000>. To fake two sticks, run in the page:

```js
const fake = [{ id: 'Stick <b>"A"</b>', axes: [0, 0, 0, 0] }, { id: 'Stick B', axes: [0, 0, 0] }];
navigator.getGamepads = () => fake;
```

Change `fake[0].axes[0] = 0.8` to move a stick. The console must show no errors.

---

### Task 1: lit-html, the test helper and the Devices panel

**Files:**
- Create: `test/template-text.ts`, `src/app/ui/bar.ts`, `src/app/ui/bar.test.ts`, `src/app/ui/devices.test.ts`
- Modify: `package.json`, `pnpm-lock.yaml`, `src/app/ui/devices.ts`, `test/build.test.ts`

**Interfaces:**
- Produces: `templateText(v: unknown): string`; `barStyle(v: number): string`; in `devices.ts`: `deviceOptions(p: Pick<InputFrame, 'devs' | 'key'>)` and `rawRows(raw: readonly number[])`, both returning what `render` accepts.

- [ ] **Step 1: Install**

Run: `pnpm add --save-exact lit-html@3.3.3`
Expected: under `dependencies`.

- [ ] **Step 2: Add the test helper**

`test/template-text.ts`:

```ts
// Reads a lit-html template as text, so a test can check a view without a DOM.
export const templateText = (v: unknown): string => flat(v).replace(/\s+/g, ' ');

const flat = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(flat).join('');
  // Handlers and lit's `nothing` show nothing.
  if (v == null || typeof v === 'function' || typeof v === 'symbol') return '';
  if (typeof v !== 'object') return String(v);
  // A directive such as live() only wraps its value.
  if ('_$litDirective$' in v) return flat((v as unknown as { values: unknown[] }).values[0]);
  const { strings, values } = v as { strings: readonly string[]; values: unknown[] };
  return strings.reduce((out, s, i) => out + s + (i < values.length ? flat(values[i]) : ''), '');
};
```

- [ ] **Step 3: Write the failing tests**

`bar.test.ts`:

```ts
test('a bar grows from the centre toward the sign of the value', () => {
  assert.equal(barStyle(0.5), 'left: 50%; width: 25%');
  assert.equal(barStyle(-0.5), 'left: 25%; width: 25%');
});
```

`devices.test.ts`:

```ts
const dev = (id: string) => ({ key: id, pad: { id, axes: [0, 0] } });
test('the device list marks the main device', () => {
  const t = templateText(deviceOptions({ devs: [dev('A'), dev('B')], key: 'B' }));
  assert.match(t, /value="?A"? \.selected="?false"?\s*>\s*A\s*</);
  assert.match(t, /value="?B"? \.selected="?true"?\s*>\s*B\s*</);
});
test('with no stick the list says so', () => {
  assert.match(templateText(deviceOptions({ devs: [], key: null })), /No stick found/);
});
test('raw rows show each axis, clamped on the bar and not in the number', () => {
  const t = templateText(rawRows([1.5]));
  assert.match(t, /Axis 0/);
  assert.match(t, /left: 50%; width: 50%/);
  assert.match(t, /1\.50/);
});
```

Add to `test/build.test.ts`:

```ts
// BSD-3-Clause asks for the notice to travel with the code.
test('the built script keeps the lit-html licence notice', () => {
  const js = globSync('assets/*.js', { cwd: DIST }).map(f => readFileSync(join(DIST, f), 'utf8')).join('');
  assert.match(js, /BSD-3-Clause/);
});
```

- [ ] **Step 4: Run to see them fail**

Run: `pnpm test`
Expected: FAIL, `bar.ts` and `deviceOptions` missing, licence not found.

- [ ] **Step 5: Implement**

`barStyle` in `bar.ts`. In `devices.ts`: `update(p)` renders `deviceOptions(p)` into `#padSel` and `rawRows(p.raw)` into `#raw` every frame; the label, note and `disabled` are set as now. Remove `sig`, `esc`, `encodeURIComponent` and `decodeURIComponent` (lit sets attributes safely). Option attributes in this order: `value`, then `.selected=${live(...)}`. `setBar` stays in `status.ts` until Task 4.
If the licence test still fails, make the build keep legal comments (Vite's build options) instead of changing the test.

- [ ] **Step 6: Verify**

Run: `pnpm check && pnpm lint && pnpm test` — all pass.
Browser check: both fake devices listed, the `<b>` in the name shown as text, choosing the second works, raw bars move.

- [ ] **Step 7: Commit (ask first)** — `render the Devices panel with lit-html (ADR 0011)`

### Task 2: Practice and Progress cards

**Files:**
- Modify: `src/app/ui/practice.ts`, `src/app/ui/progress.ts`
- Test: `src/app/ui/practice.test.ts`, `src/app/ui/progress.test.ts`

**Interfaces:**
- Consumes: `templateText`.
- Produces: `inputView(input: InputKind, onInput: (src: InputKind) => void)`; `drillsView(selected: DrillId, onDrill: (id: DrillId) => void)`; `progressView(history: RunHistory, C: Colors)`.

- [ ] **Step 1: Write the failing tests**

```ts
// practice.test.ts
test('only the chosen input is pressed', () => {
  const t = templateText(inputView('mouse', () => {}));
  assert.match(t, /aria-pressed="?false"?[^>]*>\s*Stick\s*</);
  assert.match(t, /aria-pressed="?true"?[^>]*>\s*Mouse\s*</);
});
test('each group is labelled and only the chosen drill is pressed', () => {
  const t = templateText(drillsView('coast', () => {}));
  for (const g of GROUPS) assert.ok(t.includes(`${g.label} drills`), g.label);
  assert.equal(t.match(/aria-pressed="?true/g)?.length, 1);
  assert.match(t, /aria-pressed="?true"?[^>]*>\s*Inertia\s*</);
});

// progress.test.ts
const C = { mute: 'grey', amber: 'orange', teal: 'cyan' } as unknown as Colors;
test('a drill without runs says so for both inputs', () => {
  assert.match(templateText(progressView({}, C)), /no runs yet[\s\S]*no runs yet/);
});
test('two runs draw a line with the latest and the best dot', () => {
  const run = (score: number) => ({ t: 0, score, aux: '', src: 'stick' as const });
  const t = templateText(progressView({ coast: [run(900), run(700)] }, C));
  assert.match(t, /best 700 ms · last 700 ms/);
  assert.match(t, /<polyline[^>]*points="?1,[\d.]+ 99,[\d.]+/);
});
```

- [ ] **Step 2: Run to see them fail** — `pnpm exec vitest run src/app/ui/practice.test.ts src/app/ui/progress.test.ts`, FAIL: not exported.

- [ ] **Step 3: Implement**

`mountPractice` keeps the selected drill and renders `drillsView` into `#drills` and `inputView` into `#inputSel`; `selectDrill` and `syncInput` render again. `@click` replaces the two delegated listeners, and `setPressed` goes. `renderProgress` renders `progressView` into `el`. Check the expected score text against `DRILLS.coast.fmt` if the test disagrees.

- [ ] **Step 4: Verify** — `pnpm check && pnpm lint && pnpm test`. Browser check: chips switch, Start and Stop work, a finished run shows in Progress, Clear history empties it.

- [ ] **Step 5: Commit (ask first)** — `render the Practice and Progress cards with lit-html`

### Task 3: Settings and Active area

**Files:**
- Modify: `src/app/ui/settings.ts`
- Test: `src/app/ui/settings.test.ts`

**Interfaces:**
- Produces:
  - `interface SettingsHandlers { slider(key: NumberKey, value: number): void; preset(id: string): void; choose(key: 'mode' | 'mouseMode' | 'shape', value: string): void }`
  - `areaView(s: Settings, on: SettingsHandlers)`, `settingsView(s: Settings, on: SettingsHandlers)`

- [ ] **Step 1: Write the failing tests**

```ts
const none = { slider() {}, preset() {}, choose() {} };
test('a slider gets min, max and step before its value, or the browser rounds the value', () => {
  const t = templateText(settingsView({ ...DEFAULTS, dz: 0.005 }, none));
  assert.match(t, /id="?st-dz"?[^>]*min="?0"? max="?0\.15"? step="?0\.005"?[^>]*\.value="?0\.005"?/);
  assert.match(t, /id="?so-dz"?\s*>\s*0\.5%/);
});
test('the feel list shows the matching preset, or Custom', () => {
  assert.match(templateText(settingsView(DEFAULTS, none)), /value="?balanced"? \.selected="?true/);
  assert.match(templateText(settingsView({ ...DEFAULTS, thrust: 2.7 }, none)), /value="?custom"? \.selected="?true/);
});
test('radius and shape are in Active area only', () => {
  assert.match(templateText(areaView(DEFAULTS, none)), /id="?st-reach/);
  assert.doesNotMatch(templateText(settingsView(DEFAULTS, none)), /id="?st-reach/);
});
```

- [ ] **Step 2: Run to see them fail** — `pnpm exec vitest run src/app/ui/settings.test.ts`.

- [ ] **Step 3: Implement**

`mountSettings` renders both views and renders again after every handler. `.value` and `.selected` use `live()`, because the visitor changes them too. `preset('custom')` changes and renders nothing. The three notes keep their wording exactly. `SLIDERS` stays exported.

- [ ] **Step 4: Verify** — `pnpm check && pnpm lint && pnpm test`. Browser check: set deadzone to 0.5%, reload, it is still 0.5%. Choose Heavy: the four sliders move. Choose Custom, then move Deadzone: the list shows Heavy again. Shape and Radius redraw the pad.

- [ ] **Step 5: Commit (ask first)** — `render the settings panels with lit-html`

### Task 4: Live axes

**Files:**
- Modify: `src/app/ui/axes.ts`, `src/app/ui/status.ts` (delete `setBar`)
- Test: `src/app/ui/axes.test.ts`

**Interfaces:**
- Consumes: `barStyle`, `templateText`.
- Produces:
  - `interface AxisHandlers { map(name: AxisName): void; detect(name: AxisName): void; device(name: AxisName, key: string): void; axis(name: AxisName, index: number): void; flip(name: AxisName, inv: boolean): void }`
  - `axesView(m: { p: InputFrame; axes: readonly AxisPair[]; open: ReadonlySet<AxisName>; detecting: AxisName | null; settings: Pick<Settings, 'maps'>; on: AxisHandlers })`
  - `mapRows` and `liveDetect` stay as they are.

- [ ] **Step 1: Write the failing tests**

```ts
const on = { map() {}, detect() {}, device() {}, axis() {}, flip() {} };
const pad = { id: 'A', axes: [0, 0] };
const frame = (src: 'pad' | 'key'): InputFrame => ({
  src, x: 0.25, y: 0, z: 0, raw: [0, 0], rawBy: { A: [0, 0] }, by: { leftRight: 'A', upDown: 'A' },
  pad: src === 'pad' ? pad : null, key: src === 'pad' ? 'A' : null, devs: src === 'pad' ? [{ key: 'A', pad }] : [], pads: []
});
const view = (src: 'pad' | 'key', open: AxisName[]) =>
  templateText(axesView({ p: frame(src), axes: PAD_AXES, open: new Set(open), detecting: null, settings: { maps: {} }, on }));

test('without a stick there is no Map button or panel, only the keyboard note', () => {
  const t = view('key', ['leftRight']);
  assert.doesNotMatch(t, /aria-expanded|Detect/);
  assert.match(t, /Keyboard demo/);
});
test('an open row shows its panel; one device means no device list', () => {
  const t = view('pad', ['leftRight']);
  assert.equal(t.match(/Detect/g)?.length, 1);
  assert.doesNotMatch(t, /device"/);
});
test('each row shows its value', () => {
  assert.match(view('pad', []), />\s*0\.25\s*</);
});
```

- [ ] **Step 2: Run to see them fail** — `pnpm exec vitest run src/app/ui/axes.test.ts`.

- [ ] **Step 3: Implement**

`update(p, dt, drillId)`: store `p`, apply `liveDetect`, run Detect, then render `axesView` into `#live`, every frame. Remove `sig`, `esc`, the `data-*` attributes, the delegated listeners and the per-frame `$` lookups. Selects use `.selected=${live(...)}`, the checkbox `.checked=${live(...)}`. The handlers keep today's rules: choosing the main device stores nothing and stops Detect; Axis and Flip belong to the device of that row. Delete `setBar` and its import in any file.
`test/keys.test.ts` requires `<kbd>Q</kbd>` and `<kbd>E</kbd>` unbroken in the source: if the formatter splits them in the keyboard note, put `// prettier-ignore` above that template and check that Oxfmt honours it.

- [ ] **Step 4: Verify** — `pnpm check && pnpm lint && pnpm test`, and `git grep -nE "setBar|innerHTML" -- src/app` finds nothing.
Browser check: open Map; an open dropdown stays open for several seconds; Detect saves the axis you move; Flip inverts the bar; the device list moves one row to the second stick; `fake.length = 0` while a panel is open shows no error and the keyboard note.

- [ ] **Step 5: Commit (ask first)** — `render Live axes with lit-html and drop the rebuild signature`
