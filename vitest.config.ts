import { defineConfig } from 'vitest/config';

// Takes priority over vite.config.ts, so the tests keep the project root.
export default defineConfig({
  test: { include: ['{src,scripts,test}/**/*.test.ts'] },
});
