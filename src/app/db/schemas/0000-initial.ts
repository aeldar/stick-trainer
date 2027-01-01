// Version 0: everything stored before data had a version number.
//
// Why: every released build wrote this one key, so whatever any of them could store must be read unchanged.
// Maps and chanPad are keyed by channel (x, y, z) from early builds, by axis name from later ones.

import * as v from 'valibot';
import { flag, list, object, oneOf, record, text, withDefault } from '../fields.ts';

// The slider ranges. None was ever wider in a released build.
// Part of the frozen schemas: never edit them. A new version needs its own copy.
export const RANGES = {
  dz: [0, 0.15],
  reach: [0.05, 1],
  expo: [0, 1],
  size: [0.05, 0.25],
  rounds: [5, 30],
  duration: [15, 90],
  speed: [0.5, 2],
  gain: [0.5, 3],
  settle: [0, 5],
  settleSpeed: [0.05, 2],
  thrust: [0.5, 5],
  turn: [4, 24],
  reverse: [0.1, 1],
  lateral: [0.1, 1],
  mouseDecay: [0, 1],
  mouseSens: [0.25, 3],
} as const;

const ranged = (key: keyof typeof RANGES, value: number) => {
  const [min, max] = RANGES[key];
  return withDefault(v.pipe(v.number(), v.minValue(min), v.maxValue(max)), value);
};

export const AXIS_NAMES = ['leftRight', 'upDown', 'forwardBack', 'twist', 'yaw', 'strafe'] as const;
export const CHANNELS = ['x', 'y', 'z'] as const;
const DRILL_IDS = [
  'acquire',
  'track',
  'hold',
  'twist',
  'coast',
  'spin',
  'flip',
  'docking',
  'orbit',
] as const;

const finite = v.pipe(v.number(), v.finite());
const source = v.picklist(['stick', 'mouse']);

// An entry without its axis means nothing, so it is strict and gets dropped.
export const axisMap = v.object({ axis: finite, inv: flag().schema });

// For a part that may be absent: it stays absent, and a wrong value is left out.
const optional = <T>(schema: v.GenericSchema<unknown, T>) =>
  v.fallback(v.optional(schema), undefined);

// One device's map, in either format, or both if an old tab wrote over a newer save.
const deviceMap = v.object({
  x: optional(finite),
  y: optional(finite),
  z: optional(finite),
  ix: optional(v.boolean()),
  iy: optional(v.boolean()),
  iz: optional(v.boolean()),
  leftRight: optional(axisMap),
  upDown: optional(axisMap),
  forwardBack: optional(axisMap),
  twist: optional(axisMap),
  yaw: optional(axisMap),
  strafe: optional(axisMap),
});

// The settings other than maps and chanPad.
export const scalarSettings = {
  padId: withDefault(v.nullable(v.string()), null),
  dz: ranged('dz', 0.02),
  expo: ranged('expo', 0),
  size: ranged('size', 0.12),
  rounds: ranged('rounds', 10),
  duration: ranged('duration', 30),
  gain: ranged('gain', 1.6),
  thrust: ranged('thrust', 2),
  turn: ranged('turn', 12),
  reverse: ranged('reverse', 0.5),
  lateral: ranged('lateral', 0.5),
  settle: ranged('settle', 1),
  settleSpeed: ranged('settleSpeed', 2),
  speed: ranged('speed', 1),
  mode: oneOf(['abs', 'rate']),
  shape: oneOf(['circle', 'square']),
  reach: ranged('reach', 0.8),
  input: oneOf(['stick', 'mouse']),
  mouseMode: oneOf(['rel', 'abs']),
  mouseDecay: ranged('mouseDecay', 1),
  mouseSens: ranged('mouseSens', 1),
};

// A run is nothing without its time and score. Runs from before the mouse option have no `src`.
const run = v.object({ t: finite, score: finite, aux: text().schema, src: optional(source) });
export const history = record(v.picklist(DRILL_IDS), list(run));

// Both read either format, so version 1 uses them too.
export const oldMaps = record(v.string(), deviceMap);
// a record keeps the stored order, which decides between a channel and an axis name
export const oldChanPad = record(v.picklist([...CHANNELS, ...AXIS_NAMES]), v.string());

export const dataV0 = object({
  'sticktrainer.v1': object({
    settings: object({
      ...scalarSettings,
      maps: oldMaps,
      chanPad: oldChanPad,
    }),
    history,
  }),
});
export type DataV0 = v.InferOutput<typeof dataV0.schema>;
