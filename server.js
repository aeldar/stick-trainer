// Tiny static server: browsers refuse ES modules over file://, so the app needs one.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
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

// Maps a URL path to a file under ROOT, or null if it would escape ROOT (path traversal).
const resolvePath = urlPath => {
  // A path ending in a slash is a directory, served from its index.html like GitHub Pages does (this also covers '/').
  const rel = normalize(decodeURIComponent(urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath));
  const full = join(ROOT, rel);
  return full.startsWith(ROOT + sep) ? full : null;
};

const server = createServer(async (req, res) => {
  try {
    const file = resolvePath(new URL(req.url, 'http://localhost').pathname);
    if (!file) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
});

server.listen(PORT, () => console.log(`http://localhost:${PORT}`));
