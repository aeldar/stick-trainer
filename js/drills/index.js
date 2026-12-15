// Registry of drills. ORDER is the order of the drill buttons.
import { acquire, twist } from './acquire.js';
import { coast, spin } from './coast.js';
import { flip } from './flip.js';
import { hold } from './hold.js';
import { orbit } from './orbit.js';
import { track } from './track.js';

export const DRILLS = { coast, spin, flip, orbit, acquire, track, hold, twist };
// Inertia leads because it is what the site is for; its twist twin follows so the two share a row.
export const ORDER = ['coast', 'spin', 'flip', 'orbit', 'acquire', 'track', 'hold', 'twist'];
