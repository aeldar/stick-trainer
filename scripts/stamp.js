// Deploy-time cache busting. GitHub Pages sends `cache-control: max-age=600` on every file and
// it can't be changed, so browsers mix old and new files after a deploy. A new `?v=` on each
// URL makes every deploy a set of fresh URLs, so the files always match.
// Usage: node scripts/stamp.js <dir> <version>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Relative `.js` imports only. A module's imports ignore the query on the importer's own URL,
// so each specifier needs its own stamp: https://html.spec.whatwg.org/multipage/webappapis.html#resolve-a-module-specifier
export const stampJs = (src, v) =>
  src.replace(/(\bfrom\s+')(\.{1,2}\/[^']+\.js)(')/g, `$1$2?v=${v}$3`);

// Fonts and images are left alone: they only change by being renamed. The optional leading slash
// is for the guide pages, which sit in subdirectories and link the stylesheet from the site root.
export const stampHtml = (src, v) =>
  src.replace(/(href="\/?css\/style\.css|src="\/?js\/main\.js)(")/g, `$1?v=${v}$2`);

const walk = async dir =>
  (await Promise.all(
    (await readdir(dir, { withFileTypes: true })).map(e =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
    )
  )).flat();

const rewrite = async (file, fn) => writeFile(file, fn(await readFile(file, 'utf8')));

const main = async (dir, v) => {
  const files = await walk(dir);
  await Promise.all([
    // Every page, not only index.html, so the guides get a fresh stylesheet URL too.
    ...files.filter(f => f.endsWith('.html')).map(f => rewrite(f, s => stampHtml(s, v))),
    ...files.filter(f => f.endsWith('.js')).map(f => rewrite(f, s => stampJs(s, v)))
  ]);
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, v] = process.argv.slice(2);
  if (!dir || !v) throw new Error('usage: node scripts/stamp.js <dir> <version>');
  await main(dir, v);
}
