// Tiny static server: browsers refuse ES modules over file://, so the app needs one.
// It serves dist/, the same files as the deploy, and rebuilds it first when src/ has changed.
// Usage: node scripts/server.js
import { createServer } from 'node:http';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DIST, SRC, build } from './build.js';

const PORT = Number(process.env.PORT) || 8000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml'
};

// Maps a URL path to a file under root, or null if it would escape root (path traversal).
const resolvePath = (root, urlPath) => {
  // A path ending in a slash is a directory, served from its index.html like GitHub Pages does (this also covers '/').
  const rel = normalize(decodeURIComponent(urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath));
  const full = join(root, rel);
  return full.startsWith(root + sep) ? full : null;
};

// One line per file; any edit, add, rename or delete changes the text.
const signature = async dir => (await Promise.all(
  (await readdir(dir, { recursive: true })).sort().map(async p => {
    const s = await lstat(join(dir, p));
    return `${p}:${s.mtimeMs}:${s.size}`;
  })
)).join('\n');

// Checks src on each request instead of watching it, so a reload can never run ahead of a watcher.
const rebuilder = (src, dist) => {
  // Chained, so rebuilds never overlap and a request waits for the one in progress. A failure is retried next time.
  let seen, current = Promise.resolve();
  return () => current = current.then(async () => {
    const now = await signature(src);
    // Forgotten first: a failed build leaves dist broken, even if src then goes back to what was seen.
    if (now !== seen) { seen = undefined; await build(src, dist); seen = now; }
  }).catch(console.error);
};

// Not listening yet, so tests can pick their own folders and port.
export const createDevServer = ({ src = SRC, dist = DIST } = {}) => {
  const fresh = rebuilder(src, dist);
  return createServer(async (req, res) => {
    await fresh();
    try {
      const file = resolvePath(dist, new URL(req.url, 'http://localhost').pathname);
      if (!file) throw new Error('outside root');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  });
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  createDevServer().listen(PORT, () => console.log(`http://localhost:${PORT}`));
}
