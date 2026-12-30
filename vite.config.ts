import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(import.meta.dirname, 'src');
const port = Number(process.env.PORT) || 8000;

export default defineConfig({
  root,
  publicDir: resolve(import.meta.dirname, 'public'),
  // Separate pages, not one app: an unknown address is a 404, as on GitHub Pages.
  appType: 'mpa',
  // Found by search, so a new page cannot be left off the live site.
  input: globSync('**/*.html', { cwd: root }).map((p) => resolve(root, p)),
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    // The polyfill is code we did not write, and current browsers do not need it.
    modulePreload: { polyfill: false },
    // Vite drops licence comments when it minifies, but lit-html's BSD-3-Clause notice must ship with its code.
    rolldownOptions: { output: { comments: { legal: true } } },
  },
  // A busy port must fail: scripts/record-demo.ts would otherwise drive whatever already listens there.
  server: { port, strictPort: true },
  preview: { port, strictPort: true },
});
