// The default settings, and safe access to the browser's storage.
export { DEFAULTS } from './db/schemas/0001-named-axes.ts';

// Reading `localStorage` itself can throw (blocked cookies), so it is wrapped.
export const browserStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
