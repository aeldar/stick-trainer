// Vehicle feel presets: three handling settings changed together. Approximate "feel", not the numbers of any game.
// Nothing here is saved: the shown preset is worked out from the saved values, so old saves keep working.
export const PRESETS = [
  { id: 'nimble', label: 'Nimble (small, quick vehicle)', thrust: 3, turn: 18, reverse: 0.6 },
  { id: 'balanced', label: 'Balanced (the default)', thrust: 2, turn: 12, reverse: 0.5 },
  { id: 'heavy', label: 'Heavy (big, slow to turn)', thrust: 1.4, turn: 8, reverse: 0.4 },
  { id: 'sluggish', label: 'Sluggish (very heavy vehicle)', thrust: 1, turn: 5, reverse: 0.3 }
];

const KEYS = ['thrust', 'turn', 'reverse'];

// Returns new settings; the input is left alone so callers decide when to commit.
export const applyPreset = (settings, id) => {
  const p = PRESETS.find(p => p.id === id);
  return { ...settings, thrust: p.thrust, turn: p.turn, reverse: p.reverse };
};

// Exact equality is safe because slider values come from a fixed step grid and presets sit on it.
export const presetFor = settings => PRESETS.find(p => KEYS.every(k => p[k] === settings[k]))?.id ?? 'custom';
