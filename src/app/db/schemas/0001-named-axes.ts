// Version 1: maps and chanPad keyed by axis name only.
//
// Why: a tab on a very old build writes channel keys (x, y, z) and leaves the version number as it is. So
// this version converts them as its migration does. The store then finds them `invalid`, and `repair` writes
// the converted values instead of dropping the mappings.

import * as v from 'valibot';
import { object, record, withDefault } from '../fields.ts';
import {
  AXIS_NAMES,
  CHANNELS,
  axisMap,
  history,
  oldChanPad,
  oldMaps,
  scalarSettings,
} from './0000-initial.ts';
import type { DataV0 } from './0000-initial.ts';

export { RANGES } from './0000-initial.ts';

type OldSettings = DataV0['sticktrainer.v1']['settings'];
type DeviceMap = OldSettings['maps'][string];

// Each channel now feeds the axis names that read it, so nobody has to map again.
const OLD = {
  x: ['leftRight'],
  y: ['upDown', 'forwardBack'],
  z: ['twist', 'yaw'],
} as const;

// Channel numbers mark the first format. Only axis names may remain.
const namedMap = (map: DeviceMap) => {
  const fromChannels = CHANNELS.flatMap((channel) => {
    const axis = map[channel];
    return axis === undefined
      ? []
      : OLD[channel].map((name) => [name, { axis, inv: map[`i${channel}`] ?? false }] as const);
  });
  const named = AXIS_NAMES.flatMap((name) => {
    const entry = map[name];
    return entry ? [[name, entry] as const] : [];
  });
  return Object.fromEntries(fromChannels.length ? fromChannels : named);
};

export const namedMaps = (maps: OldSettings['maps']) =>
  Object.fromEntries(Object.entries(maps).map(([device, map]) => [device, namedMap(map)]));

// A chanPad key is a channel or already an axis name.
const namesOf = (key: string): readonly string[] => {
  const channel = CHANNELS.find((c) => c === key);
  return channel ? OLD[channel] : [key];
};

export const namedChanPad = (chanPad: OldSettings['chanPad']) =>
  Object.fromEntries(
    Object.entries(chanPad).flatMap(([key, device]) =>
      namesOf(key).map((name) => [name, device] as const),
    ),
  );

const axisName = v.picklist(AXIS_NAMES);
const maps = record(v.string(), record(axisName, axisMap));
const chanPad = record(axisName, v.string());
const settings = object({
  ...scalarSettings,
  maps: withDefault(
    v.pipe(
      oldMaps.strict,
      v.transform((old: OldSettings['maps']): unknown => namedMaps(old)),
      maps.strict,
    ),
    {},
  ),
  chanPad: withDefault(
    v.pipe(
      oldChanPad.strict,
      v.transform((old: OldSettings['chanPad']): unknown => namedChanPad(old)),
      chanPad.strict,
    ),
    {},
  ),
});
const saved = object({ settings, history });
export const dataV1 = object({ 'sticktrainer.v1': saved });

export const DEFAULTS = v.parse(settings.schema, {});

export type DataV1 = v.InferOutput<typeof dataV1.schema>;
export type Saved = v.InferOutput<typeof saved.schema>;
export type Settings = Saved['settings'];
export type RunHistory = Saved['history'];
export type RunEntry = NonNullable<RunHistory[keyof RunHistory]>[number];
export type AxisMap = v.InferOutput<typeof axisMap>;
