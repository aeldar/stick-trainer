import { test } from 'vitest';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// A misspelled styles.name is only `undefined` at run time, and the type of a module allows any name.
const app = fileURLToPath(new URL('../src/app/', import.meta.url));
const read = (p: string) => readFileSync(join(app, p), 'utf8');
// Comments and :global() names are not the module's own classes.
const defined = (css: string) =>
  new Set(
    [...css.replace(/\/\*[\s\S]*?\*\/|:global\([^)]*\)/g, '').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(
      (m) => m[1],
    ),
  );

test('every module class used in code exists, and none is left unused', () => {
  const used = new Map(
    globSync('**/*.module.css', { cwd: app }).map((p) => [p, new Set<string>()]),
  );
  for (const file of globSync('**/*.ts', { cwd: app }).filter((p) => !p.endsWith('.test.ts'))) {
    const code = read(file);
    for (const [, name, from] of code.matchAll(/import (\w+) from '(\.[^']+\.module\.css)'/g)) {
      for (const m of code.matchAll(new RegExp(`\\b${name}\\.(\\w+)`, 'g')))
        used.get(join(dirname(file), from))!.add(m[1]);
    }
  }
  assert.equal(used.size, 5);
  for (const [sheet, names] of used)
    assert.deepEqual([...names].sort(), [...defined(read(sheet))].sort(), sheet);
});

test('the moved rules are gone from the global stylesheet', () => {
  const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.(chip|axis|bar|map|set|result|pgh?|prog|drills|seg)\b/);
});
