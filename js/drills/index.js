// Registry of drills. ORDER is the order of the drill buttons.
import { acquire, twist } from './acquire.js';
import { coast, spin } from './coast.js';
import { hold } from './hold.js';
import { track } from './track.js';

export const DRILLS = { acquire, track, hold, twist, coast, spin };
export const ORDER = ['acquire', 'track', 'hold', 'twist', 'coast', 'spin'];
