import type { Settings } from './types.ts';

type Handling = Pick<Settings, 'thrust' | 'turn' | 'reverse' | 'lateral'>;

// Vehicle feel presets: four handling settings changed together. Approximate "feel": never claim these are a game's numbers.
// Nothing here is saved: the shown preset is worked out from the saved values, so old saves keep working.
export const PRESETS: readonly (Handling & { id: string; label: string })[] = [
  {
    id: 'nimble',
    label: 'Nimble (small, quick vehicle)',
    thrust: 3,
    turn: 18,
    reverse: 0.6,
    lateral: 0.6,
  },
  {
    id: 'balanced',
    label: 'Balanced (the default)',
    thrust: 2,
    turn: 12,
    reverse: 0.5,
    lateral: 0.5,
  },
  {
    id: 'heavy',
    label: 'Heavy (big, slow to turn)',
    thrust: 1.4,
    turn: 8,
    reverse: 0.4,
    lateral: 0.4,
  },
  {
    id: 'sluggish',
    label: 'Sluggish (very heavy vehicle)',
    thrust: 1,
    turn: 5,
    reverse: 0.3,
    lateral: 0.3,
  },
];

// The four settings a preset sets, and so the ones that decide which preset is shown.
const KEYS: readonly (keyof Handling)[] = ['thrust', 'turn', 'reverse', 'lateral'];

// Returns new settings; the input is left alone so callers decide when to commit.
export const applyPreset = (settings: Settings, id: string): Settings => {
  // Ids come from the list above, through the dropdown.
  const p = PRESETS.find((p) => p.id === id)!;
  return { ...settings, thrust: p.thrust, turn: p.turn, reverse: p.reverse, lateral: p.lateral };
};

// Exact equality is safe because slider values come from a fixed step grid and presets sit on it.
export const presetFor = (settings: Handling): string =>
  PRESETS.find((p) => KEYS.every((k) => p[k] === settings[k]))?.id ?? 'custom';
