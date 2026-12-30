// Registry of drills. GROUPS says how the drill buttons are grouped and in what order.
import { acquire, twist } from './acquire.js';
import { coast, spin } from './coast.js';
import { docking } from './docking.js';
import { flip } from './flip.js';
import { hold } from './hold.js';
import { orbit } from './orbit.js';
import { track } from './track.js';

// Grouped by how the stick acts, simple first, and easiest first inside a group.
export const GROUPS = [
  { label: 'Direct', hint: 'The stick sets the position directly. Let go and the cursor stops.', ids: ['acquire', 'track', 'hold', 'twist'] },
  { label: 'Momentum', hint: 'The stick pushes. Speed and spin carry on until you push back.', ids: ['coast', 'spin', 'flip', 'docking', 'orbit'] }
];
// Relative mouse mode applies only where the stick pushes; Direct drills need a held position.
export const isMomentum = id => GROUPS.find(g => g.label === 'Momentum').ids.includes(id);
export const ORDER = GROUPS.flatMap(g => g.ids);
// Listed in ORDER; a test checks that Object.keys(DRILLS) matches it.
export const DRILLS = { acquire, track, hold, twist, coast, spin, flip, docking, orbit };
// Inertia is what the site is for, so it is preselected even though it is in the second group.
export const DEFAULT = 'coast';
