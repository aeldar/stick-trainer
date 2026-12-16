// Every axis a drill may ask for. The name picks the saved mapping, so drills that share a name share one mapping.
// `axis` is the stick axis used until the player maps it. `like` names the same physical axis under another drill's wording: until a name is
// edited itself it follows that partner, so mapping Up / down once also sets up Forward / back, and the other way round.
export const AXES = {
  leftRight: { label: 'Left / right', axis: 0 },
  upDown: { label: 'Up / down', axis: 1, like: 'forwardBack' },
  forwardBack: { label: 'Forward / back', axis: 1, like: 'upDown' },
  twist: { label: 'Twist left / right', axis: 2, like: 'yaw' },
  yaw: { label: 'Yaw left / right', axis: 2, like: 'twist' }
};
export const NAMES = Object.keys(AXES);

// A drill lists [slot, name]: the slot is the x, y or z its code reads, the name is the axis the player sees and maps.
export const PAD_AXES = [['x', 'leftRight'], ['y', 'upDown']];
export const TWIST_AXES = [['z', 'twist']];
export const SHIP_AXES = [['z', 'yaw'], ['y', 'forwardBack']];
