// Settings and history were one value. Version 2 gives each its own key.

import type { DataV1 } from '../schemas/0001-named-axes.ts';
import type { DataV2 } from '../schemas/0002-split-keys.ts';

export const toSplitKeys = (data: DataV1): DataV2 => ({
  'sticktrainer.settings': data['sticktrainer.v1'].settings,
  'sticktrainer.history': data['sticktrainer.v1'].history,
});
