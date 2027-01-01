// Mappings were once saved per channel (x, y, z). Version 1 keys them by axis name.

import type { DataV0 } from '../schemas/0000-initial.ts';
import { namedChanPad, namedMaps } from '../schemas/0001-named-axes.ts';
import type { DataV1 } from '../schemas/0001-named-axes.ts';

// The conversion lives in the schema, which also needs it for channel keys written after this ran.
export const toNamedAxes = (data: DataV0): DataV1 => {
  const { settings, history } = data['sticktrainer.v1'];
  return {
    'sticktrainer.v1': {
      settings: {
        ...settings,
        maps: namedMaps(settings.maps),
        chanPad: namedChanPad(settings.chanPad),
      },
      history,
    },
  };
};
