# Source and Build Folders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The site lives in `src/`, a build writes `dist/`, only `dist/` is served and deployed, and tests sit next to the code they test.

**Architecture:** `scripts/build.js` makes `dist/` a fresh copy of `src/` without tests. The local server (`scripts/server.js`) checks `src/` for changes on each request and rebuilds before answering, so a reload always shows the change and no file watcher is needed. The deploy steps run on `dist/`.

**Tech Stack:** Node 24, ES modules, `node --test`, pnpm.

**Spec:** `docs/adr/0007-source-and-build-folders.md`

## Global Constraints

- The public addresses of the site do not change.
- No bundler and no dependencies. No TypeScript yet (ADR 0006 comes after).
- A local build still shows `dev`; build id, cache stamps and sitemap dates are deploy-only and work on `dist/`.
- Test files are named `name.test.js` next to `name.js`, never `.spec`. One test file covers one source file. Feature tests go in `test/`.
- Older ADRs and plans keep the old paths.
- Work on the branch `source-and-build-folders`. Move files with `mv`, not `git mv` (it stages). Ask before every `git add`. Never run `git commit`: give the user the command.
- A push to `main` deploys. Do not suggest merging into `main` before Task 2 Step 8 passes.

## Review Focus

1. A test file that mentions `#someButton` lets `wiring.test.js` pass for a button with no handler. Test files must not count as app code (Task 3).
2. An editor lock file in `src/` (Emacs `.#main.js`, a dangling symlink) must not break the build or reach `dist/` (Task 1).
3. An editor that saves by renaming a temp file, many times in a row: each reload shows the newest text (Task 2).
4. A page load right after a change asks for many files at once: none of them may be a 404 (Task 2).
5. A build that fails (file vanishes mid-copy, `src/` briefly missing) must not stop the server (Task 2).

---

### Task 1: The build script

**Files:**
- Create: `scripts/build.js`, `scripts/build.test.js`
- Modify: `package.json`, `.gitignore`

**Interfaces:**
- Produces:
  - `SRC: string`, `DIST: string`: absolute paths of `src/` and `dist/`, found from `import.meta.url`, so any working directory works.
  - `isTest(path: string): boolean`: true when the file name ends in `.test.<ext>`.
  - `build(src: string = SRC, dist: string = DIST): Promise<void>`: removes `dist`, copies `src` into it, skipping `isTest` files and names that start with `.#`.
  - `node scripts/build.js` runs `build()`.

- [ ] **Step 1: Write the failing tests** in `scripts/build.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { build, isTest } from './build.js';

const tmp = () => mkdtempSync(join(tmpdir(), 'st-build-'));
const put = (root, path, body = path) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), body);
};
const files = root => readdirSync(root, { recursive: true }).filter(p => !statSync(join(root, p)).isDirectory()).sort();

test('build copies the whole tree, binary files byte for byte', async () => {
  const src = tmp(), dist = join(tmp(), 'dist'), bytes = Buffer.from([0, 255, 13, 10]);
  put(src, 'index.html'); put(src, 'guides/a/index.html'); put(src, 'img/x.png', bytes);
  await build(src, dist);
  assert.deepEqual(files(dist), ['guides/a/index.html', 'img/x.png', 'index.html']);
  assert.deepEqual(readFileSync(join(dist, 'img/x.png')), bytes);
});

test('build leaves out tests and editor lock files, and keeps names that only look like tests', async () => {
  const src = tmp(), dist = join(tmp(), 'dist');
  put(src, 'a.js'); put(src, 'a.test.js'); put(src, 'js/b.test.mjs'); put(src, 'contest.js');
  symlinkSync('user@host.1:2', join(src, '.#a.js'));
  await build(src, dist);
  assert.deepEqual(files(dist), ['a.js', 'contest.js']);
});

test('build starts dist fresh, so a removed file does not stay', async () => {
  const src = tmp(), dist = join(tmp(), 'dist');
  put(src, 'a.js'); put(src, 'old.js');
  await build(src, dist);
  rmSync(join(src, 'old.js'));
  await build(src, dist);
  assert.deepEqual(files(dist), ['a.js']);
});
```

- [ ] **Step 2: Run** `node --test scripts/build.test.js`. Expected: FAIL, cannot find `./build.js`.
- [ ] **Step 3: Write `scripts/build.js`** to the interface above (`rm` with `force`, `cp` with `recursive` and `filter`; main guard as in `scripts/stamp.js`).
- [ ] **Step 4: Run** `node --test`. Expected: 316 tests, all pass (313 before).
- [ ] **Step 5:** Add `"build": "node scripts/build.js"` to `package.json` scripts, and `dist/` to `.gitignore` under a comment `# build output`.
- [ ] **Step 6: Commit.** Ask to stage `scripts/build.js scripts/build.test.js package.json .gitignore docs/superpowers/plans/2026-12-30-source-and-build-folders.md`, then give:

```bash
git commit -m "add a build script that copies src/ to dist/ without tests" -m "Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Move the site to src/ and serve and deploy dist/

One commit: the server, deploy and tests all break if the move is split.

**Files:**
- Move to `src/`: `index.html css js fonts img guides favicon.svg og.png robots.txt sitemap.xml`
- Move: `server.js` to `scripts/server.js`
- Create: `scripts/server.test.js`
- Modify: `scripts/lastmod.js`, `scripts/record-demo.mjs`, `scripts/build.test.js`, `.github/workflows/ci.yml`, `package.json`, `README.md`, every file in `test/`

**Interfaces:**
- Consumes: `build`, `SRC`, `DIST`, `isTest` from `scripts/build.js`.
- Produces:
  - `createDevServer({ src = SRC, dist = DIST } = {}): http.Server` (not listening). Run as a script, it listens on `PORT` or 8000.
  - `sourceFor(url: string): string` in `scripts/lastmod.js`: `` `src/${fileFor(url)}` ``.

- [ ] **Step 1: Record what is deployed today**

```bash
git ls-files index.html css js fonts img guides favicon.svg og.png robots.txt sitemap.xml | sort > "$TMPDIR/site-before.txt"
```

- [ ] **Step 2: Move the files**

```bash
mkdir src && mv index.html css js fonts img guides favicon.svg og.png robots.txt sitemap.xml src/ && mv server.js scripts/
```

- [ ] **Step 3: Point the existing tests at `src/`**
  - In `test/*.js`, imports `'../js/…'` become `'../src/js/…'`.
  - `seo`, `guides`, `wiring`: `root` becomes `new URL('../src/', import.meta.url)`.
  - `groups`, `pill`, `update`, `buildid`: paths given to `read()` for `index.html`, `css/…`, `js/…` get the `src/` prefix. `.github/…` and `scripts/…` paths stay.
  - `stamp`, `lastmod`: `'../index.html'`, `'../js/…'`, `'../guides/…'`, `'../sitemap.xml'` get `src/` after `../`.
  - `buildid`: the workflow assertion becomes `/node scripts\/build-id\.js dist/`.
  - `guides`: delete `the deploy copies the guides directory` (Step 4 replaces it).

- [ ] **Step 4: Write the failing tests**

Add to `scripts/build.test.js` (also import `SRC`):

```js
test('the real site builds, with its pages and no test file', async () => {
  const dist = tmp();
  await build(SRC, dist);
  for (const f of ['index.html', 'robots.txt', 'sitemap.xml', 'js/main.js', 'guides/flip-and-burn/index.html']) {
    assert.ok(existsSync(join(dist, f)), f);
  }
  assert.deepEqual(files(dist).filter(isTest), []);
});

test('the deploy builds, stamps and uploads dist/', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(ci, /scripts\/build\.js\n[\s\S]*lastmod\.js dist\/sitemap\.xml\n[\s\S]*--check dist\/sitemap\.xml\n[\s\S]*build-id\.js dist\n[\s\S]*stamp\.js dist [\s\S]*path: dist\n/);
  assert.doesNotMatch(ci, /_site/);
});
```

Add to `test/lastmod.test.js` (import `sourceFor`, and `existsSync`):

```js
test('every sitemap URL has its source under src/, where git finds its date', () => {
  assert.equal(sourceFor(ORIGIN), 'src/index.html');
  for (const url of locs(readFileSync(new URL('../src/sitemap.xml', import.meta.url), 'utf8'))) {
    assert.ok(existsSync(new URL(`../${sourceFor(url)}`, import.meta.url)), url);
  }
});
```

Create `scripts/server.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createDevServer } from './server.js';

const start = async t => {
  const dir = mkdtempSync(join(tmpdir(), 'st-serve-')), src = join(dir, 'src');
  const put = (path, body) => {
    mkdirSync(dirname(join(src, path)), { recursive: true });
    writeFileSync(join(src, path), body);
  };
  put('index.html', 'home'); put('guides/a/index.html', 'guide'); put('js/a.js', 'one'); put('js/a.test.js', 'secret');
  writeFileSync(join(dir, 'outside.txt'), 'secret');
  const server = createDevServer({ src, dist: join(dir, 'dist') });
  await new Promise(ok => server.listen(0, ok));
  t.after(() => server.close());
  const get = async path => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`);
    return [res.status, await res.text()];
  };
  return { src, put, get };
};

test('serves the built site, and a folder from its index.html', async t => {
  const { get } = await start(t);
  assert.deepEqual(await get('/'), [200, 'home']);
  assert.deepEqual(await get('/guides/a/'), [200, 'guide']);
});

test('never serves a test file or a file outside dist', async t => {
  const { get } = await start(t);
  for (const path of ['/js/a.test.js', '/..%2foutside.txt', '/..%2fsrc%2findex.html']) {
    assert.equal((await get(path))[0], 404, path);
  }
});

test('a reload shows edits, saves by rename, new files and removals', async t => {
  const { src, put, get } = await start(t);
  assert.deepEqual(await get('/js/a.js'), [200, 'one']);
  for (const body of ['two!', 'three']) {
    put('js/a.tmp', body);
    renameSync(join(src, 'js/a.tmp'), join(src, 'js/a.js'));
    assert.deepEqual(await get('/js/a.js'), [200, body]);
  }
  put('js/new/b.js', 'b');
  assert.deepEqual(await get('/js/new/b.js'), [200, 'b']);
  rmSync(join(src, 'js/new/b.js'));
  assert.equal((await get('/js/new/b.js'))[0], 404);
});

test('requests that arrive together after a change all get the new files', async t => {
  const { put, get } = await start(t);
  await get('/');
  put('js/a.js', 'changed');
  const results = await Promise.all(Array.from({ length: 20 }, () => get('/js/a.js')));
  for (const r of results) assert.deepEqual(r, [200, 'changed']);
});

test('a failed build does not stop the server', async t => {
  const { src, get } = await start(t);
  await get('/');
  renameSync(src, `${src}-away`);
  await get('/');
  renameSync(`${src}-away`, src);
  assert.deepEqual(await get('/'), [200, 'home']);
});
```

- [ ] **Step 5: Run** `node --test`. Expected: the new tests FAIL (no `createDevServer`, no `sourceFor`, old workflow).

- [ ] **Step 6: Implement**
  - `scripts/server.js`: export `createDevServer`, serve from `dist`, keep `TYPES` and the path guard, add the main guard. Rebuild on request with this, so checks and builds never overlap:

    ```js
    // One line per file; any edit, add, rename or delete changes the text.
    const signature = async dir => (await Promise.all(
      (await readdir(dir, { recursive: true })).sort().map(async p => {
        const s = await lstat(join(dir, p));
        return `${p}:${s.mtimeMs}:${s.size}`;
      })
    )).join('\n');

    // Chained, so a request never reads dist while another one is rebuilding it. A failure is retried next time.
    let seen, current = Promise.resolve();
    const fresh = () => current = current.then(async () => {
      const now = await signature(src);
      // Forgotten first: a failed build leaves dist broken, even if src then goes back to what was seen.
      if (now !== seen) { seen = undefined; await build(src, dist); seen = now; }
    }).catch(console.error);
    ```

    Each request awaits `fresh()` before reading the file.
  - `scripts/lastmod.js`: add `sourceFor`; `stampSitemap` passes `sourceFor(url)` to `lastCommitDate`.
  - `.github/workflows/ci.yml`, job `build`: replace the `mkdir _site && cp …` step with `node scripts/build.js`, change every `_site` to `dist` (also the upload `path`), and update the comment to say the build copies `src/` without tests.
  - `package.json`: `"start": "node scripts/server.js"`.
  - `scripts/record-demo.mjs` comments: `img/` to `src/img/`, `node server.js` to `node scripts/server.js`.
  - `README.md`: clip paths to `src/img/…`; `guides/*/index.html` to `src/guides/*/index.html`; under Run, say there is no bundler and no dependencies, `pnpm start` builds `src/` into `dist/`, serves it and rebuilds after a change, and `pnpm build` only builds; under Test, say tests sit next to the code and feature tests are in `test/`.

- [ ] **Step 7: Verify**

```bash
node --test
```

Expected: all pass. One logged `ENOENT … scandir` error is normal: it is the failed-build test.

```bash
pnpm build && (cd dist && find . -type f | sed 's|^\./||' | sort) | diff "$TMPDIR/site-before.txt" -
```

Expected: no output, so the same files are deployed as before.

Then run `pnpm start` and check in a browser: the app loads and a drill runs, one guide page has styles, the badge says `dev`, the console has no errors. An edit in `src/css/style.css` shows after a reload (undo it).

- [ ] **Step 8: Commit, then rehearse the deploy.** Ask to stage with `git add -A src scripts test .github package.json README.md index.html css js fonts img guides favicon.svg og.png robots.txt sitemap.xml server.js`, check `git status` shows renames, then give:

```bash
git commit -m "move the site to src/ and serve and deploy dist/" -m "Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
```

After the user has committed (the dates come from git):

```bash
pnpm build && node scripts/lastmod.js dist/sitemap.xml && node scripts/lastmod.js --check dist/sitemap.xml && node scripts/build-id.js dist && node scripts/stamp.js dist test && cat dist/version.txt dist/sitemap.xml
```

Expected: a build id, four `<lastmod>` dates of today, no error. Then `pnpm build` again, to drop the stamps.

---

### Task 3: Tests next to the code

No test is added, removed or reworded, except the one assertion in Step 3.

**Files:**
- Move and split: the files in `test/`, as below
- Create: `test/keys.test.js`
- Modify: `test/wiring.test.js`, `docs/adr/0007-source-and-build-folders.md`

- [ ] **Step 1: Record the test titles**

```bash
grep -rhE "^test\(" test scripts src | sort > "$TMPDIR/titles-before.txt"
```

- [ ] **Step 2: Move and split.** Each new file imports its source as `./name.js` and copies only the fixtures its tests use. Paths are under `src/js/` unless they start with `scripts/` or `test/`.

Whole files, moved:

| From `test/` | To |
| --- | --- |
| `acquire`, `area`, `coast`, `docking`, `flip`, `orbit` `.test.js` | `drills/<same name>` |
| `history`, `math`, `settings` `.test.js` | `<same name>` |
| `feedback.test.js` | `ui/feedback.test.js` |
| `gamepad.test.js` | `input/gamepad.test.js` |
| `buildid.test.js` | `scripts/build-id.test.js` |
| `lastmod`, `stamp` `.test.js` | `scripts/<same name>` |

Split files:

| Test (title, or group) | To |
| --- | --- |
| `input`: the three `keyboard…` tests | `input/keyboard.test.js` |
| `input`: `pointerToStick…`, `relativeStep…`, the `createMouse` rig tests, `…cursor…`, `unlock…`, `any key unlocks…` | `input/mouse.test.js` |
| `input`: the tests that call `createInput`, including `Detect on the second device…` | `input/index.test.js` |
| `axes`: `the axis names…` | `axes.test.js` |
| `axes`: `mapRows…`, `liveDetect…` | `ui/axes.test.js` |
| `axes`: `every drill declares axes…`, `each drill shows the axes…` | `drills/index.test.js` |
| `groups`: all but `the practice card renders…` | `drills/index.test.js` |
| `groups`: `the practice card renders…` | stays in `test/groups.test.js` |
| `tracking`: `advance…`, `summarizeTracking…` | `drills/tracking.test.js` |
| `tracking`: `track…` (three) | `drills/track.test.js` |
| `tracking`: `hold…` | `drills/hold.test.js` |
| `tracking`: `registry order…` | `drills/index.test.js` |
| `presets`: `the mouse sliders exist…` | `ui/settings.test.js` |
| `presets`: the rest | `presets.test.js` |
| `pill`: `relative…`, `absolute mode…`, `padHint…` | `ui/status.test.js` |
| `pill`: `key names are marked up…`, `the stylesheet gives kbd…` | `test/keys.test.js` |
| `update`: `the badge is a button…`, `the update indicator…`, `main.js mounts…`, `the popover has an up-to-date line…`, `the popover is as wide…` | stay in `test/update.test.js` |
| `update`: the rest | `ui/update.test.js` |

The rule used: a test goes next to the file whose behaviour it checks, even if it reads real files as input. A check on page markup, styles or the link between files is a feature test.

Read paths change with the folder: from `src/js/…` use `import.meta.url`-relative paths to the real file (for example `new URL('./update.js', import.meta.url)`); from `scripts/`, `../src/…` and `../.github/…`.

- [ ] **Step 3: Keep test files out of the wiring check.** In `test/wiring.test.js`, first add this inside `every button with an id is wired up in the JavaScript`:

```js
assert.ok(!js.includes("'node:test'"), 'test files are counted as app code');
```

Run `node --test test/wiring.test.js`. Expected: FAIL with that message. Then change the filter to `p.endsWith('.js') && !p.endsWith('.test.js')`. Expected: PASS.

- [ ] **Step 4: Update the ADR.** Under How it works, replace "Today these are `seo.test.js`, `guides.test.js` and `wiring.test.js`." with "Today these are `seo`, `guides`, `wiring`, `update`, `keys` and `groups`."

- [ ] **Step 5: Verify**

```bash
node --test && grep -rhE "^test\(" test scripts src | sort | diff "$TMPDIR/titles-before.txt" -
```

Expected: all pass, no diff.

```bash
for f in $(find src scripts -name '*.test.js'); do [ -f "${f%.test.js}.js" ] || echo "no source for $f"; done; ls test
```

Expected: no "no source" lines; `test/` holds only `groups`, `guides`, `keys`, `seo`, `update`, `wiring`.

```bash
pnpm build && (cd dist && find . -type f | sed 's|^\./||' | sort) | diff "$TMPDIR/site-before.txt" -
```

Expected: no output, so no test file reached `dist/`. (If `site-before.txt` is gone, check `find dist -name '*.test.*'` prints nothing.)

- [ ] **Step 6: Commit.** Ask to stage with `git add -A test src scripts docs/adr/0007-source-and-build-folders.md`, then give:

```bash
git commit -m "put tests next to the code they test" -m "Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
```
