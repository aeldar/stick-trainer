// Adds <lastmod> to the deployed sitemap from each page's last git commit, so the dates can't
// go stale the way hand-typed ones do. Search engines ignore lastmod from sites whose dates are wrong.
// Usage: node scripts/lastmod.ts <sitemap.xml>           write the dates (repo root, full git history)
//        node scripts/lastmod.ts --check <sitemap.xml>   fail on a missing, malformed or future date
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const run = promisify(execFile);
const ORIGIN = 'https://sticktrainer.eu/';

// A clean URL ends in a slash and is served from that directory's index.html.
export const fileFor = (url: string) => {
  const path = url.slice(ORIGIN.length);
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
};

// Git knows a page by its source path: the deployed copy has no history.
export const sourceFor = (url: string) => `src/${fileFor(url)}`;

export const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

// Pure so it can be tested without git. `dates` maps each URL to its YYYY-MM-DD.
export const addLastmod = (xml: string, dates: Readonly<Record<string, string>>) =>
  xml.replace(
    /^([ \t]*)<loc>([^<]+)<\/loc>/gm,
    (loc: string, indent: string, url: string) =>
      `${loc}\n${indent}<lastmod>${dates[url]}</lastmod>`,
  );

// The round trip rejects dates like 2026-02-30 that look right but do not exist.
const isRealDate = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(t) && new Date(t).toISOString().startsWith(d)
  );
};

// Returns the problems found, so one run reports all of them. `today` is passed in to keep this pure.
export const checkSitemap = (xml: string, today: string) => {
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  return [
    ...(entries.length ? [] : ['the sitemap has no <url> entries']),
    ...entries.flatMap((entry) => {
      const url = entry.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? '(entry without <loc>)';
      const dates = [...entry.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]);
      if (dates.length !== 1) return [`${url}: expected one <lastmod>, found ${dates.length}`];
      if (!isRealDate(dates[0])) return [`${url}: "${dates[0]}" is not a real YYYY-MM-DD date`];
      // ISO dates sort the same as text, so a plain comparison works.
      if (dates[0] > today) return [`${url}: ${dates[0]} is in the future`];
      return [];
    }),
  ];
};

const git = async (...args: string[]) => (await run('git', args)).stdout.trim();

// UTC, so the date does not depend on the committer's timezone or the runner's.
const lastCommitDate = async (file: string) => {
  const seconds = await git('log', '-1', '--format=%ct', '--', file);
  if (!seconds) throw new Error(`${file} has no git history`);
  return new Date(Number(seconds) * 1000).toISOString().slice(0, 10);
};

const stampSitemap = async (path: string) => {
  // A shallow clone holds only the newest commit, so every page would get today's date.
  if ((await git('rev-parse', '--is-shallow-repository')) === 'true') {
    throw new Error('shallow git clone: fetch the full history (actions/checkout fetch-depth: 0)');
  }
  const xml = await readFile(path, 'utf8');
  const dates = Object.fromEntries(
    await Promise.all(locs(xml).map(async (url) => [url, await lastCommitDate(sourceFor(url))])),
  );
  await writeFile(path, addLastmod(xml, dates));
};

const checkFile = async (path: string) => {
  const problems = checkSitemap(
    await readFile(path, 'utf8'),
    new Date().toISOString().slice(0, 10),
  );
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  }
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [a, b] = process.argv.slice(2);
  const path = a === '--check' ? b : a;
  if (!path) throw new Error('usage: node scripts/lastmod.ts [--check] <sitemap.xml>');
  await (a === '--check' ? checkFile : stampSitemap)(path);
}
