# Vite, TypeScript and CSS Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the site with Vite, move all code to strict TypeScript, and put the styles of code-built parts into CSS modules.

**Architecture:** First swap the tools while the code is still JavaScript (Vitest, then Vite and the new folders). Then rename to `.ts` and add types folder by folder. CSS is split last, when names are checked. Every task ends with all tests passing and a site that works.

**Tech Stack:** Vite 8.4.6, Vitest 5.1.2, TypeScript 7.1.2 (Go-based), `@types/node` 24.19.5, pnpm 12.9.0, Node 24.

**Spec:** `docs/adr/0008-build-with-vite.md`

## Global Constraints

- Branch `vite-typescript`. The live site changes only when the user merges it into `main`.
- **Never run `git commit` or `git push`.** Ask before every `git add`; after staging, give the user the exact `git commit` command. Add the trailer as a second `-m`: `-m "Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"`.
- Move files with `mv`, not `git mv` (which stages them). Stage by path, never `git add -A` without paths: the sandbox leaves fake dot files in the root.
- pnpm only. Dev dependencies are exactly the four in Tech Stack, pinned with `--save-exact`. The site ships no third-party code beyond `count.js`.
- If `pnpm add` or `pnpm install` fails with "Read-only file system", stop and give the user the command to run.
- Page addresses do not change. The `localStorage` key `sticktrainer.v1` and its shape do not change.
- TypeScript: strict, no `enum` or other syntax that needs extra code, no `any`, no `@ts-ignore` or `@ts-expect-error`.
- Behaviour does not change. A type error is fixed with types, not by rewriting logic.
- Comments say why, in one line. Prefer pure functions.

## Review Focus

- A visitor's saved settings and history from today's site must load unchanged (Task 4).
- A module style and a global style of equal weight can apply in a different order in the dev server and the build (Task 9, look check on both).
- A misspelled `styles.name` silently gives `undefined`, and an unused rule goes unnoticed (Task 9).
- Vite rewrites the HTML, and the deploy still has to find the build id markers in it (Task 2).
- The font preload and the stylesheet must point to the same file, or the font loads twice (Task 2).

## Look check

Used by Tasks 2, 9 and 10 to show that the page looks the same before and after. Serve the site with `preview_start` (an entry in `.claude/launch.json`, not committed), set the window to 1400×900, run `localStorage.clear()`, reload, keep the pane visible, run this in `javascript_tool`, and save the output to the scratchpad. Repeat at 375×812. Two saved outputs must be identical.

```js
navigator.getGamepads = () => [{ id: 'Probe stick', axes: [0, 0, 0, 0] }];
document.querySelectorAll('details').forEach(d => { d.open = true; });
document.querySelector('#result').hidden = false;
const wait = () => new Promise(r => setTimeout(r, 300));
await wait(); document.querySelector('[data-map]')?.click(); await wait();
// #areaSliders is left out: Task 9 moves the Shape row into it, which changes its box but nothing visible.
[...document.querySelectorAll('body *')].filter(e => e.id !== 'areaSliders' && e.getClientRects().length).map(e => {
  const c = getComputedStyle(e), r = e.getBoundingClientRect();
  return [e.tagName, e.id, ...[r.x, r.y, r.width, r.height].map(Math.round), c.display, c.color, c.backgroundColor, c.borderTopColor, c.font, c.padding, c.margin].join('|');
}).join('\n');
```

---

### Task 0: Commit the design and this plan

- [ ] Ask to stage `docs/adr/0006-migrate-to-typescript.md`, `docs/adr/0007-source-and-build-folders.md`, `docs/adr/0008-build-with-vite.md` and this plan.
- [ ] Give the commit command: `add ADR 0008: build with Vite, TypeScript and CSS modules`.

---

### Task 1: Run the tests with Vitest

**Files:**
- Create: `vitest.config.ts`, `pnpm-lock.yaml`
- Modify: `package.json`, `.gitignore`, `.github/workflows/ci.yml`, every `*.test.js` in `src/`, `scripts/`, `test/`

**Interfaces:**
- Produces: `pnpm test` runs all tests; all four dev dependencies are installed.

- [ ] **Step 1: Record the number of tests**

Run: `node --test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
Expected: `fail 0`. Keep the `tests N` number.

- [ ] **Step 2: Install**

```bash
pnpm add -D --save-exact vite@8.4.6 vitest@5.1.2 typescript@7.1.2 @types/node@24.19.5
```

In `package.json` set `"packageManager": "pnpm@12.9.0"` and `"test": "vitest run"`. Add `node_modules/` to `.gitignore`.

- [ ] **Step 3: Configure Vitest**

`vitest.config.ts`: `defineConfig` from `vitest/config` with `test.include: ['{src,scripts,test}/**/*.test.{js,ts}']`. It takes priority over `vite.config.ts`, so the tests keep the project root.

- [ ] **Step 4: Move the tests to Vitest**

`node:assert/strict` stays. In `test/wiring.test.js` the check that test files are not counted as app code looks for `'vitest'` instead of `'node:test'`. Otherwise only the runner imports change:

| `node:test` | Vitest |
|---|---|
| `import { test, beforeEach, afterEach } from 'node:test'` | the same names from `'vitest'` |
| `mock.method(Math, 'random', fn)` | `vi.spyOn(Math, 'random').mockImplementation(fn)` |
| `mock.restoreAll()` | `vi.restoreAllMocks()` |
| `t.after(fn)` | `t.onTestFinished(fn)` |

- [ ] **Step 5: Run**

Run: `pnpm test`
Expected: all pass, and the test count equals N from Step 1.

- [ ] **Step 6: CI**

In the `test` job of `ci.yml`, replace the "No install step" comment and `node --test` with: `pnpm/action-setup@v6` (before `setup-node`; it reads `packageManager`), `cache: pnpm` on `setup-node`, `pnpm install --frozen-lockfile`, `pnpm test`.

- [ ] **Step 7: Commit** — `run the tests with Vitest`

---

### Task 2: Build with Vite, new folders

**Files:**
- Create: `vite.config.ts`, `test/build.test.js`, `test/deploy.test.js`
- Delete: `scripts/{build,server,stamp}.js` and their three `.test.js` files
- Move:

| From | To |
|---|---|
| `src/js/**` (not `vendor/`) | `src/app/**` |
| `src/js/vendor/count.js` | `public/js/vendor/count.js` |
| `src/css/style.css` | `src/styles/global.css` |
| `src/fonts/*.woff2` | `src/styles/fonts/` |
| `src/fonts/{LICENSE.md,OFL-*.txt}` | `public/fonts/` |
| `src/{favicon.svg,og.png,robots.txt,sitemap.xml}`, `src/img/` | `public/` |

- Modify: the four HTML pages, `global.css`, `package.json`, `ci.yml`, `scripts/record-demo.mjs`, and the tests named in Step 2

**Interfaces:**
- Produces: `pnpm start` (dev server), `pnpm build` (writes `dist/`), `pnpm preview` (serves `dist/`), all on port 8000 or `PORT`. `pnpm test` builds first.

- [ ] **Step 1: Look check baseline**

Run the look check against the current site (`node scripts/server.js`). Save as `before-vite-1400.txt` and `before-vite-375.txt`.

- [ ] **Step 2: Change the tests first**

`test/build.test.js` (replaces `scripts/build.test.js`):
- `every page in src/ is in dist/`: each path from `globSync('**/*.html', { cwd: 'src' })` exists in `dist/`; there are 4.
- `every public file is copied unchanged`: each file under `public/` has the same bytes in `dist/`.
- `dist/ holds no test or source file`: no path in `dist/` matches `/\.(test\.[^.]+|ts)$/`.

`test/deploy.test.js`:

```js
assert.match(ci, /pnpm test\n[\s\S]*pnpm build\n[\s\S]*lastmod\.js dist\/sitemap\.xml\n[\s\S]*--check dist\/sitemap\.xml\n[\s\S]*build-id\.js dist\n[\s\S]*path: dist\n/);
assert.doesNotMatch(ci, /stamp\.js|scripts\/build\.js/);
```

Page tests check what is served, so they read `dist/`. A leading `/` in an `href` must be cut before resolving it against the `dist/` URL.

| Test | Change |
|---|---|
| `test/seo.test.js`, `test/guides.test.js` | pages, robots, sitemap, fonts licences and images from `dist/`; JavaScript from `src/app/`; CSS rules from `src/styles/global.css` |
| `scripts/build-id.test.js` | the "exactly one of each marker" test reads `dist/index.html`; CSS path |
| `scripts/lastmod.test.js` | sitemap from `public/sitemap.xml` (`sourceFor` stays `src/`) |
| `test/{wiring,keys,groups,update}.test.js` | `src/js` → `src/app`, `src/css/style.css` → `src/styles/global.css` |

Two tests in the page files change more:

```js
// seo: the fonts, checked in the built files
const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/g)].map(m => read(m[1])).join('');
const fonts = [...css.matchAll(/url\(["']?\/(assets\/[^"')]+\.woff2)["']?\)/g)].map(m => m[1]);
assert.equal(new Set(fonts).size, 5);
for (const f of fonts) assert.ok(existsSync(new URL(f, root)), f);
const preloads = [...html.matchAll(/<link rel="preload" href="\/([^"]+\.woff2)"/g)].map(m => m[1]);
assert.equal(preloads.length, 2);
for (const f of preloads) assert.ok(fonts.includes(f), `${f} is preloaded but not used`);

// guides: every guide gets the shared stylesheet
for (const { url, html } of guides) {
  const href = html.match(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/)?.[1];
  assert.ok(href && read(href).includes('.guide'), url);
}
```

Run: `pnpm exec vitest run` — Expected: FAIL (no `dist/` layout yet).

- [ ] **Step 3: Move the files and add the Vite config**

```ts
const root = resolve(import.meta.dirname, 'src');
const port = Number(process.env.PORT) || 8000;

export default defineConfig({
  root,
  publicDir: resolve(import.meta.dirname, 'public'),
  // Separate pages, not one app: an unknown address is a 404, as on GitHub Pages.
  appType: 'mpa',
  // Found by search, so a new page cannot be left off the live site.
  input: globSync('**/*.html', { cwd: root }).map(p => resolve(root, p)),
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    // The polyfill is code we did not write, and current browsers do not need it.
    modulePreload: { polyfill: false }
  },
  server: { port },
  preview: { port }
});
```

If the build test shows that pages are missing, pass the same list as `build.rolldownOptions.input`.

Scripts: `"start": "vite"`, `"build": "vite build"`, `"preview": "vite preview"`, `"test": "vite build && vitest run"`.

New addresses inside the pages:

| Was | Now |
|---|---|
| `css/style.css`, `/css/style.css` | `/styles/global.css` |
| `js/main.js` | `/app/main.js` |
| `js/vendor/count.js` | `/js/vendor/count.js` |
| `favicon.svg`, `img/…` | `/favicon.svg`, `/img/…` |
| `fonts/x.woff2` (preload) | `./styles/fonts/x.woff2` |

In `global.css`: `url(../fonts/` → `url(./fonts/`. In `record-demo.mjs`: `/js/drills/index.js` → `/app/drills/index.js`, `127.0.0.1:${PORT}` → `localhost:${PORT}` (Vite may listen on IPv6 only), and the header comment starts the app with `PORT=8123 pnpm start`.

If the preload test fails because Vite leaves the preload address alone, move the `.woff2` files to `public/fonts/` and use `/fonts/x.woff2` in both places.

- [ ] **Step 4: CI**

The `build` job becomes: checkout (`fetch-depth: 0`), pnpm and Node set up as in `test`, `pnpm install --frozen-lockfile`, `pnpm build`, the two `lastmod.js` steps, `build-id.js dist`, upload. Delete the stamp step and its comment.

- [ ] **Step 5: Run**

Run: `pnpm test` — Expected: all pass.
Run: `pnpm build` — Expected: succeeds. Read and fix any warning.

- [ ] **Step 6: Look check**

Against `pnpm preview` and against `pnpm start`. Compare with Step 1. Expected: identical. Also: change a CSS value with `pnpm start` running and see the page update.

- [ ] **Step 7: Commit** — `build with Vite and move to the new folders`

---

### Task 3: Rename to TypeScript

**Files:**
- Create: `tsconfig.json`, `tsconfig.node.json`
- Rename: every `.js` in `src/app/`, `scripts/`, `test/` to `.ts`; `scripts/record-demo.mjs` to `.ts`
- Modify: `package.json`, `ci.yml`, `src/index.html`

**Interfaces:**
- Produces: `pnpm check` (type check, still failing). Imports name `.ts` files.

- [ ] **Step 1: Add the two configs**

```jsonc
// tsconfig.json: code for the browser, which must not see Node's types
{
  "compilerOptions": {
    "target": "es2024", "lib": ["es2024", "dom", "dom.iterable"], "module": "esnext", "moduleResolution": "bundler",
    "types": ["vite/client"], "strict": true, "noEmit": true,
    "allowImportingTsExtensions": true, "verbatimModuleSyntax": true, "erasableSyntaxOnly": true, "skipLibCheck": true
  },
  "include": ["src/app"],
  "exclude": ["src/**/*.test.ts"]
}
// tsconfig.node.json: tests, scripts and tool configs
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "types": ["node", "vite/client"] },
  "include": ["src/**/*.test.ts", "scripts", "test", "vite.config.ts", "vitest.config.ts"],
  "exclude": []
}
```

Script: `"check": "tsc -p tsconfig.json && tsc -p tsconfig.node.json"`.

- [ ] **Step 2: Rename and fix every name**

- Relative imports: `.js` → `.ts`.
- `index.html`: `/app/main.ts`. `record-demo.ts`: `/app/drills/index.ts`.
- `ci.yml` and `deploy.test.ts`, `build-id.test.ts`: `lastmod.ts`, `build-id.ts`.
- Tests that read source files by name (`wiring`, also its `.endsWith('.js')` filter, `keys`, `groups`, `update`, `guides`, `ui/update.test`): `.ts`.
- Usage comments at the top of the scripts.

- [ ] **Step 3: Verify**

Run: `grep -rnE "from '\.{1,2}/[^']+\.js'" src scripts test` — Expected: no output.
Run: `pnpm test` — Expected: all pass, same count as after Task 2.
Run: `node scripts/build-id.ts` — Expected: prints a build id.
Run: `pnpm check` — Expected: FAILS with type errors.

- [ ] **Step 4: Commit** — `rename the code to TypeScript`

---

### Task 4: Types for shared state and helpers

**Files:**
- Create: `src/app/types.ts`
- Modify: `src/app/{math,axes,presets,settings,history}.ts`
- Test: `src/app/settings.test.ts`

**Interfaces:**
- Produces, in `types.ts` (all used by Tasks 5–8):

```ts
export type Shape = 'circle' | 'square';
export type InputKind = 'stick' | 'mouse';
export type Dims = 1 | 2;
export type Direction = 1 | -1;
export type Slot = 'x' | 'y' | 'z';
export type AxisName = 'leftRight' | 'upDown' | 'forwardBack' | 'twist' | 'yaw' | 'strafe';
export type AxisPair = readonly [Slot, AxisName];
export type DrillId = 'acquire' | 'track' | 'hold' | 'twist' | 'coast' | 'spin' | 'flip' | 'docking' | 'orbit';
export interface Vec { readonly x: number; readonly y: number }
export interface Stick { readonly x: number; readonly y: number; readonly z: number }
export interface AxisMap { axis: number; inv: boolean }
export interface Settings {
  padId: string | null; maps: Record<string, Partial<Record<AxisName, AxisMap>>>; chanPad: Partial<Record<AxisName, string>>;
  dz: number; expo: number; size: number; rounds: number; duration: number; gain: number; thrust: number; turn: number;
  reverse: number; lateral: number; settle: number; settleSpeed: number; speed: number; reach: number; mouseDecay: number; mouseSens: number;
  mode: 'abs' | 'rate'; shape: Shape; input: InputKind; mouseMode: 'rel' | 'abs';
}
export interface RunEntry { t: number; score: number; aux: string; src?: InputKind }
export type RunHistory = Partial<Record<DrillId, RunEntry[]>>;
export interface Saved { settings: Settings; history: RunHistory }

interface BaseState { cfg: Settings; dims: Dims; t: number; done: boolean; saved: boolean }
export interface AcquireState extends BaseState { id: 'acquire' | 'twist'; n: number; phase: 'center' | 'go'; hold: number; last: Vec; path: number; pe: number; target: Vec; times: number[]; effs: number[] }
export interface TrackState extends BaseState { id: 'track' | 'hold'; cur: Vec; tg: Vec; inside: number; sq: number; N: number; ph: number[] }
export interface RoundState extends BaseState { n: number; hold: number; cur: Vec; vel: Vec; inRing: boolean; over: number; times: number[]; target: Vec }
export interface CoastState extends RoundState { id: 'coast' | 'spin' }
export interface ShipMotion { head: number; spin: number; cur: Vec; vel: Vec }
export interface FlipState extends RoundState { id: 'flip'; head: number; spin: number }
export interface DockingState extends RoundState { id: 'docking'; head: number; spin: number; crashes: number; home: { cur: Vec; head: number } }
export interface OrbitState extends BaseState, ShipMotion { id: 'orbit'; ph: number[]; tg: Vec; locked: boolean; lost: number; inside: number }
export type DrillState = AcquireState | TrackState | CoastState | FlipState | DockingState | OrbitState;

export interface Summary { score: number; aux: string }
// Method syntax on purpose: it lets a Drill<CoastState> sit in a list of Drill (methods are checked loosely).
export interface Drill<S extends DrillState = DrillState> {
  id: S['id']; dims: Dims; label: string; dir: Direction; axes: readonly AxisPair[]; desc: string;
  fmt(v: number): string; init(cfg: Settings): S; step(s: S, p: Stick, dt: number): S; summarize(s: S): Summary;
}
```

- Function signatures: `load(storage: StorageLike | null | undefined): Saved` and `save(db: Saved, storage): void` with `type StorageLike = Pick<Storage, 'getItem' | 'setItem'>`; `DEFAULTS: Settings`; `AXES: Record<AxisName, { label: string; axis: number; like: AxisName }>`; `recordRun(history: RunHistory, id: DrillId, entry: RunEntry, dir: Direction): { history: RunHistory; prevBest: number | null }`; `presetFor(settings: Pick<Settings, 'thrust' | 'turn' | 'reverse' | 'lateral'>): string`.

- [ ] **Step 1: Pin the saved data format**

```ts
test('a save made before the move loads with the same values', () => {
  const history = { coast: [{ t: 1, score: 900, aux: 'Overshoots 1' }] };
  const maps = { stick: { leftRight: { axis: 3, inv: true } } };
  const saved = JSON.stringify({ settings: { rounds: 5, shape: 'square', input: 'mouse', maps, chanPad: { yaw: 'pedals' } }, history });
  const db = load({ getItem: k => k === 'sticktrainer.v1' ? saved : null, setItem() {} });
  assert.deepEqual([db.settings.rounds, db.settings.shape, db.settings.input], [5, 'square', 'mouse']);
  assert.deepEqual(db.settings.maps, maps);
  assert.deepEqual(db.settings.chanPad, { yaw: 'pedals' });
  assert.deepEqual(db.history, history);
});
```

Run: `pnpm exec vitest run src/app/settings.test.ts` — Expected: PASS (it pins today's behaviour).

- [ ] **Step 2: Write `types.ts` and type the five modules**

Values read from storage are cast at that one point. No new checks.

- [ ] **Step 3: Verify**

Run: `pnpm exec tsc -p tsconfig.json --pretty false | grep -E "^src/app/(types|math|axes|presets|settings|history)\.ts"`
Expected: no output.
Run: `pnpm test` — Expected: all pass.

- [ ] **Step 4: Commit** — `add types for settings, history and drill state`

---

### Task 5: Types for drills

**Files:**
- Modify: `src/app/drills/{index,area,acquire,tracking,track,hold,coast,flip,docking,orbit}.ts`

**Interfaces:**
- Consumes: `types.ts`.
- Produces:
  - `posOf(dims: Dims, p: Stick): Vec`; `inArea(v: Vec, kind: Shape, r: number): Vec`; `newTarget(dims: Dims, from: Vec, minD: number, cfg: Pick<Settings, 'reach' | 'shape'>): Vec`
  - `bounce(cur: Vec, vel: Vec, kind: Shape, r: number): { cur: Vec; vel: Vec }`
  - `settleRound<S extends RoundState>(s: S, cur: Vec, vel: Vec, dt: number, dims: Dims): S`
  - `fly(s: ShipMotion & { cfg: Settings }, p: Stick, dt: number): ShipMotion`
  - Each drill export has its own state type (`coast: Drill<CoastState>`); `DRILLS: Record<DrillId, Drill>`; `ORDER: DrillId[]`; `DEFAULT: DrillId`; `isMomentum(id: string): boolean`

- [ ] **Step 1: Add the types**
- [ ] **Step 2: Verify**

Run: `pnpm exec tsc -p tsconfig.json --pretty false | grep -E "^src/app/drills/"` — Expected: no output.
Run: `pnpm test` — Expected: all pass.

- [ ] **Step 3: Commit** — `add types to the drills`

---

### Task 6: Types for input

**Files:**
- Modify: `src/app/types.ts`, `src/app/input/{index,gamepad,keyboard,mouse}.ts`

**Interfaces:**
- Produces, added to `types.ts`:

```ts
// Only what is read from a Gamepad, so a test can pass a plain object.
export interface PadLike { readonly id: string; readonly axes: readonly number[] }
export interface PadSource { getGamepads?(): readonly (PadLike | null)[] }
export interface Dev { key: string; pad: PadLike }
export interface InputFrame extends Stick {
  src: 'pad' | 'key' | 'mouse'; raw: number[]; rawBy: Record<string, number[]>; by: Partial<Record<AxisName, string>>;
  pad: PadLike | null; key: string | null; devs: Dev[]; pads: PadLike[]; rel?: boolean; locked?: boolean;
}
```

- `createInput(state: { settings: Settings }, keyboard: { read(dt: number): Stick }, mouse: { read(dt: number): Vec & { rel?: boolean; locked?: boolean } }, nav: PadSource): { read(dt: number, axes?: readonly AxisPair[]): InputFrame }`
- `createMouse(canvas: HTMLCanvasElement, getCfg: () => MouseCfg, env?: { win: Window; doc: Document })` with `interface MouseCfg { shape: Shape; sens: number; decay: number; relative: boolean }`
- In `gamepad.ts`: `interface Detect { ch: AxisName; base: number[]; maxd: number[]; t: number; key?: string }`; `stepDetect(d: Detect, raw: readonly number[], dt: number): { detect: Detect | null; axis: number | null }`; `shape(v: number, s: Pick<Settings, 'dz' | 'expo'>): number`; `padLabel(f: Pick<InputFrame, 'devs' | 'by'>): string`

- [ ] **Step 1: Add the types**
- [ ] **Step 2: Verify**

Run: `pnpm exec tsc -p tsconfig.json --pretty false | grep -E "^src/app/input/"` — Expected: no output.
Run: `pnpm test` — Expected: all pass.

- [ ] **Step 3: Commit** — `add types to the input code`

---

### Task 7: Types for the panels, renderer and main

**Files:**
- Modify: `src/app/main.ts`, `src/app/render/canvas.ts`, `src/app/ui/*.ts` (not tests)

**Interfaces:**
- Produces:
  - `$<E extends Element = HTMLElement>(selector: string, root?: ParentNode): E` — asserts the element exists; the wiring test guards the ids
  - `mousePill(p: Pick<InputFrame, 'rel' | 'locked'>, settings: Pick<Settings, 'mouseMode' | 'mouseDecay'>): { cls: string; text: string }`
  - `padHint(p: Pick<InputFrame, 'src' | 'rel' | 'locked'>): string`
  - `whileVisible(doc: Document, run: () => unknown, every: number, timers?: Timers): void` with `interface Timers { setTimeout(fn: () => void, ms: number): unknown; clearTimeout(id: unknown): void }`

- [ ] **Step 1: Add the types**

- App files are also checked with Node's types (tests import them), so avoid types that differ between the two, such as the result of `setTimeout`.
- In the renderer, replace `run?.cur`, `run.vel`, `run.head` tests with `'cur' in run` and so on.
- Some tests read the source text, so keep these lines as they are: `checkGap(navigator.connection)` (declare `connection` on `Navigator` with `declare global` instead of a cast), and `selected = DEFAULT` (no type annotation).

- [ ] **Step 2: Verify**

Run: `pnpm exec tsc -p tsconfig.json` — Expected: no errors at all.
Run: `pnpm test` — Expected: all pass.
Then with `pnpm start`: play one Inertia run to the result card and open Help. Expected: no console errors.

- [ ] **Step 3: Commit** — `add types to the panels, renderer and main`

---

### Task 8: Types for tests and scripts, and gate the deploy

**Files:**
- Modify: every `*.test.ts`, `scripts/*.ts`, `.github/workflows/ci.yml`, `test/deploy.test.ts`

**Interfaces:**
- Produces: `pnpm check` passes and runs in CI before the tests.

- [ ] **Step 1: Type the tests and scripts**

Partial fakes are cast to the real type (`{ dz: 0, expo: 0 } as Settings`). Where a test reads fields of one drill's state, use that drill's own export instead of `DRILLS[id]`.

Run: `pnpm check` — Expected: no errors.
Run: `pnpm test` — Expected: all pass, same count as after Task 4.

- [ ] **Step 2: Make the test demand the gate**

In `deploy.test.ts` start the pattern with `pnpm check\n[\s\S]*pnpm test\n`.
Run: `pnpm exec vitest run test/deploy.test.ts` — Expected: FAIL.

- [ ] **Step 3: Add `- run: pnpm check` to the `test` job**

Run: `pnpm exec vitest run test/deploy.test.ts` — Expected: PASS.

- [ ] **Step 4: Prove the gate works**

Add `process.env;` to `src/app/math.ts`. Run `pnpm check` — Expected: FAIL, "Cannot find name 'process'". Remove the line; run again — Expected: PASS.

- [ ] **Step 5: Run the demo script once**

In one command: start `PORT=8123 pnpm start` in the background, wait for it, then `SHOT=1 node scripts/record-demo.ts coast 1 "$TMPDIR/demo"`. Expected: `$TMPDIR/demo/shot.png` shows the pad. If Firefox is missing, say so.

- [ ] **Step 6: Commit** — `type check tests and scripts, and before deploy`

---

### Task 9: CSS modules

**Files:**
- Create: `src/app/ui/{axis,practice,settings,progress,result}.module.css`, `test/css-modules.test.ts`
- Modify: `src/styles/global.css`, `src/index.html`, `src/app/ui/{axes,devices,practice,settings,progress,result}.ts`

**Interfaces:**
- Consumes: modules are imported as `import styles from './name.module.css'`.

Rules move from `global.css` as follows. Everything else stays.

| Module | Rules | Used by |
|---|---|---|
| `axis` | `.axis`, `.bar`, `.map`; `#live .axis` becomes `.axis.live`; `.map .dev` becomes `.dev` | `axes.ts` (adds `live` to its rows), `devices.ts` |
| `practice` | `.seg`, `.chip`, `.drills`; `.drills + .mini` becomes `.drills + :global(.mini)` | `practice.ts` |
| `settings` | `.set` | `settings.ts` |
| `progress` | `#prog` becomes `.list`, `.pgh` becomes `.head`, `.prog` becomes `.run`. Delete the `.pg` rules: `#prog .pg` already cancels them | `progress.ts` |
| `result` | `.result` with `h3`, `p`, `.big`; `.row` inside it becomes `:global(.row)` | `result.ts` (adds the classes to `#result` and `#rBig`) |

Moved out of the HTML into code:
- the Stick and Mouse buttons: `#inputSel` stays as an empty box; `practice.ts` gives it `styles.seg` and fills it. It finds buttons by `button`, not by class name.
- the Shape row: `settings.ts` writes it into `#areaSliders`, before the Radius slider, with the same `id="shape"`, options and inline `grid-column`.

- [ ] **Step 1: Look check baseline**

Against `pnpm preview`. Save as `before-modules-*.txt`.

- [ ] **Step 2: Write the test**

```ts
const app = fileURLToPath(new URL('../src/app/', import.meta.url));
const read = (p: string) => readFileSync(join(app, p), 'utf8');
// Comments and :global() names are not the module's own classes.
const defined = (css: string) => new Set([...css.replace(/\/\*[\s\S]*?\*\/|:global\([^)]*\)/g, '').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m => m[1]));

test('every module class used in code exists, and none is left unused', () => {
  const used = new Map(globSync('**/*.module.css', { cwd: app }).map(p => [p, new Set<string>()]));
  for (const file of globSync('**/*.ts', { cwd: app }).filter(p => !p.endsWith('.test.ts'))) {
    const code = read(file);
    for (const [, name, from] of code.matchAll(/import (\w+) from '(\.[^']+\.module\.css)'/g)) {
      for (const m of code.matchAll(new RegExp(`\\b${name}\\.(\\w+)`, 'g'))) used.get(join(dirname(file), from))!.add(m[1]);
    }
  }
  assert.equal(used.size, 5);
  for (const [sheet, names] of used) assert.deepEqual([...names].sort(), [...defined(read(sheet))].sort(), sheet);
});

test('the moved rules are gone from the global stylesheet', () => {
  const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.(chip|axis|bar|map|set|result|pgh?|prog|drills|seg)\b/);
});
```

Run: `pnpm exec vitest run test/css-modules.test.ts` — Expected: FAIL.

- [ ] **Step 3: Split the styles**

Keep each rule's comment with it.

- [ ] **Step 4: Verify**

Run: `pnpm check && pnpm test` — Expected: all pass.

- [ ] **Step 5: Look check**

Against `pnpm preview` and `pnpm start`, compared with Step 1. Expected: identical. If they differ only in dev or only in the build, a module rule and a global rule tie: make the module selector more specific.

- [ ] **Step 6: Commit** — `move the styles of code-built parts into CSS modules`

---

### Task 10: README and final check

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update the README**

- Demo images: `public/img/`.
- Run: `pnpm install`, then `pnpm start` (Vite, port 8000 or `PORT`); `pnpm build`, `pnpm preview`. Remove "No bundler and no dependencies".
- Test: `pnpm check` and `pnpm test` (Vitest; page tests build first).

- [ ] **Step 2: Final check**

Run: `pnpm install --frozen-lockfile && pnpm check && pnpm test && pnpm build`
Expected: all succeed.
Run: `git ls-files '*.js' '*.mjs'` after staging — Expected: only `public/js/vendor/count.js`.
Look check against `pnpm preview`: same as `before-modules-*.txt`.

- [ ] **Step 3: Commit** — `update the README for Vite and TypeScript`

- [ ] **Step 4: Hand over**

Give the user the push command for `vite-typescript`. CI runs the check and tests on the pull request; merging it deploys. After the deploy, check on the live site: the build badge, the fonts, one guide, and the visit count request.
