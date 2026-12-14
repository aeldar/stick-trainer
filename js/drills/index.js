// Registry of drills. ORDER is the order of the drill buttons.
import { acquire, twist } from './acquire.js';
import { hold } from './hold.js';
import { track } from './track.js';

export const DRILLS = { acquire, track, hold, twist };
export const ORDER = ['acquire', 'track', 'hold', 'twist'];
