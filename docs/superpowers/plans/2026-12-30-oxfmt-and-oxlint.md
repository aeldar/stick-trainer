# Oxfmt and Oxlint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Format the code with Oxfmt, lint it with Oxlint, and stop the deploy when either fails.

**Architecture:** Two config files in the root and two package scripts, `format` and `lint`. CI runs `lint` next to the type check. The one-time reformat is its own commit, listed for `git blame` to skip.

**Tech Stack:** pnpm, Oxfmt, Oxlint with `oxlint-tsgolint`, GitHub Actions.

**Spec:** `docs/adr/0010-format-and-lint-with-oxfmt-and-oxlint.md`

## Global Constraints

- Development dependencies only, exact versions: `oxfmt@0.85.0`, `oxlint@1.100.0`, `oxlint-tsgolint@7.1.2000`. pnpm only.
- Oxfmt formats TypeScript and CSS, including HTML templates inside code. HTML pages and Markdown are not touched.
- Oxfmt keeps its defaults (line width 100, among others), except single quotes.
- The site does not change.
- Work on `main`, no branch. Never run `git add` or `git commit` without asking. The user signs commits: at each commit step, give the commands and wait.
- A push to `main` deploys. Do not push; the user does.
- Do not turn off a lint rule without telling the user which and why.

## Review Focus

1. A test that reads source text stops matching after the reformat (`test/*.test.ts`, the build tests): `pnpm test` must still pass.
2. Test and script files are outside `tsconfig.json`: rules that need types must still report in them, not stay silent.
3. A file type nobody meant to format (`*.html`, `*.md`, `*.yml`, `*.json`, `public/js/vendor/count.js`): no change.
4. A badly formatted file or a lint error: `pnpm lint` must exit non-zero, or CI passes it.
5. A lint fix that changes behaviour, such as removing a call that does work: fixes keep what the app does.

---

### Task 1: Oxfmt and the one-time reformat

**Files:**
- Create: `.oxfmtrc.json`, `.git-blame-ignore-revs`
- Modify: `package.json`, `pnpm-lock.yaml`, TypeScript and CSS files (by the tool)

**Interfaces:**
- Produces: script `pnpm format` (writes), and `oxfmt --check` (verifies).

- [ ] **Step 1: Install**

Run: `pnpm add -D --save-exact oxfmt@0.85.0` (needs `registry.npmjs.org`)
Expected: `oxfmt` in `devDependencies` with no `^`.

- [ ] **Step 2: Add the config and the script**

`.oxfmtrc.json`:

```json
{
  "$schema": "./node_modules/oxfmt/configuration_schema.json",
  "singleQuote": true,
  "ignorePatterns": ["public/**", "**/*.html", "**/*.md", "**/*.json", "**/*.jsonc", "**/*.yml", "**/*.yaml", "**/*.toml"]
}
```

`package.json` script: `"format": "oxfmt"`.

- [ ] **Step 3: See what would change, before changing it**

Run: `pnpm exec oxfmt --list-different`
Expected: only `.ts` and `.css` files. Anything else means `ignorePatterns` is wrong (Review Focus 3).

- [ ] **Step 4: Reformat**

Run: `pnpm format`, then `pnpm exec oxfmt --check; echo $?`
Expected: `0`.

- [ ] **Step 5: Check nothing broke**

Run: `pnpm check && pnpm test && git status --short`
Expected: both pass; no `.html`, `.md`, `.yml` or `public/` file in the list.
If a test that reads source text fails only because of line breaks, loosen its pattern to allow whitespace. Do not weaken what it asserts.

- [ ] **Step 6: Commit (ask first; the user runs it)**

Stage the config, `package.json`, the lock file and the reformatted files by name. Message: `format the code with Oxfmt (ADR 0010)`.

- [ ] **Step 7: Make `git blame` skip the reformat**

`.git-blame-ignore-revs`: a comment line `# Oxfmt reformat (ADR 0010)`, then the full hash from `git rev-parse HEAD`.
GitHub reads this file by itself. For local use, give the user: `git config blame.ignoreRevsFile .git-blame-ignore-revs`
Commit (ask first): `skip the reformat commit in git blame`.

### Task 2: Oxlint, `pnpm lint` and CI

**Files:**
- Create: `.oxlintrc.json`
- Modify: `package.json`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`, `README.md` (Test section), files with lint findings
- Test: `test/deploy.test.ts`

**Interfaces:**
- Consumes: `oxfmt --check` from Task 1.
- Produces: script `pnpm lint` = `oxfmt --check && oxlint --deny-warnings`.

- [ ] **Step 1: Write the failing test**

In `test/deploy.test.ts`, require the lint step between the type check and the tests:

```ts
assert.match(ci, /pnpm check\n[\s\S]*pnpm lint\n[\s\S]*pnpm test\n[\s\S]*pnpm build\n[\s\S]*lastmod\.ts dist\/sitemap\.xml\n[\s\S]*--check dist\/sitemap\.xml\n[\s\S]*build-id\.ts dist\n[\s\S]*path: dist\n/);
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm exec vitest run test/deploy.test.ts`
Expected: FAIL.

- [ ] **Step 3: Install and configure**

Run: `pnpm add -D --save-exact oxlint@1.100.0 oxlint-tsgolint@7.1.2000`

`.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "options": { "typeAware": true },
  "rules": { "typescript/no-floating-promises": "error" },
  "ignorePatterns": ["dist/**", "public/**"]
}
```

`package.json` script: `"lint": "oxfmt --check && oxlint --deny-warnings"`.
`ci.yml`, job `test`: `- run: pnpm lint` right after `- run: pnpm check`.

- [ ] **Step 4: Prove that the rules with types work everywhere**

Add the line `Promise.resolve();` to the end of `src/app/math.ts` and of `src/app/math.test.ts`.
Run: `pnpm lint; echo $?`
Expected: `no-floating-promises` reported in **both** files, exit code not `0`. Then remove both lines.
Also add a double space after `export` on one line of `math.ts`: `pnpm lint; echo $?` must not print `0`. Then `pnpm format`.
If the test file is not reported, stop and tell the user: the TypeScript project layout has to change, which is a decision of its own.

- [ ] **Step 5: Fix the findings**

Run: `pnpm lint`
Expected at least: the unawaited `check(OPEN_GAP)` in `src/app/ui/update.ts` (write `void check(OPEN_GAP)`). Fix each finding without changing behaviour. Show the user the list first if there are more than about ten, or if a fix is not obvious.

- [ ] **Step 6: Update the README**

Under `## Test`: add `pnpm lint` to the commands, with one sentence saying it checks layout and likely mistakes, and that `pnpm format` fixes layout.

- [ ] **Step 7: Verify**

Run: `pnpm check && pnpm lint && pnpm test`
Expected: all pass.

- [ ] **Step 8: Commit (ask first; the user runs it)**

Message: `lint with Oxlint and check both in CI (ADR 0010)`.
