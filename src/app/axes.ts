import type { AxisName, AxisPair } from './types.ts';

// Every axis a drill may ask for. The name picks the saved mapping, so drills that share a name share one mapping.
// `axis` is the stick axis used until the player maps it. `like` names the same physical axis under another drill's wording: until a name is
// edited itself it follows that partner, so mapping Up / Down once also sets up Thrust, and the other way round.
export const AXES: Record<AxisName, { label: string; axis: number; like: AxisName }> = {
  leftRight: { label: 'Left / Right', axis: 0, like: 'strafe' },
  upDown: { label: 'Up / Down', axis: 1, like: 'forwardBack' },
  // The key is old, and saved mappings use it; only the label is new.
  forwardBack: { label: 'Thrust', axis: 1, like: 'upDown' },
  twist: { label: 'Twist', axis: 2, like: 'yaw' },
  yaw: { label: 'Yaw', axis: 2, like: 'twist' },
  strafe: { label: 'Strafe', axis: 0, like: 'leftRight' },
};
export const NAMES = Object.keys(AXES) as AxisName[];

// A drill lists [slot, name]: the slot is the x, y or z its code reads, the name is the axis the player sees and maps.
export const PAD_AXES: readonly AxisPair[] = [
  ['x', 'leftRight'],
  ['y', 'upDown'],
];
export const TWIST_AXES: readonly AxisPair[] = [['z', 'twist']];
export const SHIP_AXES: readonly AxisPair[] = [
  ['z', 'yaw'],
  ['x', 'strafe'],
  ['y', 'forwardBack'],
];
