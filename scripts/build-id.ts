// Build id: UTC commit date, number of commits, short hash (see docs/adr/0001-versioning-scheme.md). It is written into the deployed
// index.html only; the source page keeps a `dev` badge, so a local run is never mistaken for a release.
// Usage: node scripts/build-id.ts           print the id of HEAD (repo root, full git history)
//        node scripts/build-id.ts <dir>     write the id into <dir>/index.html and into <dir>/version.txt (polled by the update check)
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const run = promisify(execFile);

// Pure so it can be tested without git. UTC keeps the date the same for everyone; the count is padded
// so ids still sort as text after 99 and 999.
// The count arrives from git as text, so both are taken.
export const buildId = ({ ts, count, sha }: { ts: number; count: number | string; sha: string }) =>
  `${new Date(ts * 1000).toISOString().slice(0, 10).replaceAll('-', '')}.${String(count).padStart(4, '0')}.${sha.slice(0, 7)}`;

// The badge is short on purpose: the date only. The full id is in the tooltip.
export const badgeText = (id: string) => `v${id.split('.')[0]}`;

// Three markers in index.html: the badge text, the id the page knows about itself (read by the update check), and the id
// shown in the popover. The source page holds `dev` in all three.
export const stampBadge = (html: string, id: string) =>
  html
    .replace(/(<button type="button" class="ver"[^>]*>)[^<]*(<\/button>)/, `$1${badgeText(id)}$2`)
    .replace('data-build="dev"', `data-build="${id}"`)
    .replace('<code id="build-id">dev</code>', `<code id="build-id">${id}</code>`);

const git = async (...args: string[]) => (await run('git', args)).stdout.trim();

const currentId = async () => {
  // A shallow clone gives a count of 1, so the number would be wrong.
  if ((await git('rev-parse', '--is-shallow-repository')) === 'true') {
    throw new Error('shallow git clone: fetch the full history (actions/checkout fetch-depth: 0)');
  }
  const [ts, sha] = (await git('log', '-1', '--format=%ct %H')).split(' ');
  return buildId({ ts: Number(ts), count: await git('rev-list', '--count', 'HEAD'), sha });
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir] = process.argv.slice(2),
    id = await currentId();
  if (!dir) console.log(id);
  else {
    const file = join(dir, 'index.html');
    const html = await readFile(file, 'utf8');
    await Promise.all([
      writeFile(file, stampBadge(html, id)),
      writeFile(join(dir, 'version.txt'), `${id}\n`),
    ]);
  }
}
