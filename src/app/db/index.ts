// The app's saved data: its chain of versions and what to do when storage is not as expected.

import { toNamedAxes } from './migrations/0001-named-axes.ts';
import { dataV0 } from './schemas/0000-initial.ts';
import { dataV1 } from './schemas/0001-named-axes.ts';
import type { Saved } from './schemas/0001-named-axes.ts';
import { first, next, openStore } from './store.ts';
import type { Decision, Failure, StorageLike } from './store.ts';

// Both keys are on visitors' disks, so neither name can change.
export const STORE = 'sticktrainer.v1';
export const VERSION_KEY = 'sticktrainer.version';

const VERSIONS = next(first(dataV0), dataV1, toNamedAxes);

// Broken text has nothing to save, one bad value must not cost the rest, and a failed upgrade is our bug.
const DECISIONS: Readonly<Record<Failure['reason'], Decision>> = {
  unreadable: 'reset',
  invalid: 'repair',
  failed: 'keep',
};

// Call once, at startup, as it migrates. The rest of the app sees only the content of the one data key.
export const openSaved = (
  storage: StorageLike | null,
  onOutdated?: () => void,
): { readonly data: Saved; readonly save: (data: Saved) => void } => {
  const { data, save } = openStore(storage, {
    versionKey: VERSION_KEY,
    versions: VERSIONS,
    onFailure: ({ reason }) => DECISIONS[reason],
    onOutdated,
  });
  return { data: data[STORE], save: (changed) => save({ [STORE]: changed }) };
};
