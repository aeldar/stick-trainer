// Makes dist/, the only folder that is served and deployed: src/ without tests. See
// docs/adr/0007-source-and-build-folders.md
// Usage: node scripts/build.js
import { cp, rm } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Found from this file, not the working directory, so the build works from anywhere.
export const SRC = fileURLToPath(new URL('../src', import.meta.url));
export const DIST = fileURLToPath(new URL('../dist', import.meta.url));

// Tests sit next to the code they test, so the build has to tell them apart by name.
export const isTest = path => /\.test\.[^.]+$/.test(basename(path));

// Editor lock files (Emacs `.#name`) are dangling symlinks and are not part of the site.
const ships = path => !isTest(path) && !basename(path).startsWith('.#');

// Starts from an empty dist, so a file removed from src does not keep being served.
export const build = async (src = SRC, dist = DIST) => {
  await rm(dist, { recursive: true, force: true });
  await cp(src, dist, { recursive: true, filter: ships });
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) await build();
