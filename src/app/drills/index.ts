// Registry of drills. GROUPS says how the drill buttons are grouped and in what order.
import { acquire, twist } from './acquire.ts';
import { coast, spin } from './coast.ts';
import { docking } from './docking.ts';
import { flip } from './flip.ts';
import { hold } from './hold.ts';
import { orbit } from './orbit.ts';
import { track } from './track.ts';
import type { Drill, DrillId } from '../types.ts';

// Grouped by how the stick acts, simple first, and easiest first inside a group.
export const GROUPS: readonly { label: string; hint: string; ids: DrillId[] }[] = [
  {
    label: 'Direct',
    hint: 'The stick sets the position directly. Let go and the cursor stops.',
    ids: ['acquire', 'track', 'hold', 'twist'],
  },
  {
    label: 'Momentum',
    hint: 'The stick pushes. Speed and spin carry on until you push back.',
    ids: ['coast', 'spin', 'flip', 'docking', 'orbit'],
  },
];
// Relative mouse mode applies only where the stick pushes; Direct drills need a held position.
// Any string may be asked about, so the list is widened; `!` is safe as the group is listed above.
export const isMomentum = (id: string) =>
  (GROUPS.find((g) => g.label === 'Momentum')!.ids as readonly string[]).includes(id);
export const ORDER = GROUPS.flatMap((g) => g.ids);
// Listed in ORDER; a test checks that Object.keys(DRILLS) matches it.
export const DRILLS: Record<DrillId, Drill> = {
  acquire,
  track,
  hold,
  twist,
  coast,
  spin,
  flip,
  docking,
  orbit,
};
// Inertia is what the site is for, so it is preselected even though it is in the second group.
export const DEFAULT: DrillId = 'coast';
