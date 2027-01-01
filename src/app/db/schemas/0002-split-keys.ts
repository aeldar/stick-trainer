// Version 2: settings and history under their own keys (ADR 0014).
//
// Why: they change for different reasons, and a damaged or reset value must not put both at risk.
// No build ever wrote channel keys (x, y, z) here, so only axis names are read.

import * as v from 'valibot';
import { object, record } from '../fields.ts';
import { AXIS_NAMES, axisMap, history, scalarSettings } from './0000-initial.ts';

export { RANGES } from './0000-initial.ts';

const axisName = v.picklist(AXIS_NAMES);
const settings = object({
  ...scalarSettings,
  maps: record(v.string(), record(axisName, axisMap)),
  chanPad: record(axisName, v.string()),
});
export const dataV2 = object({
  'sticktrainer.settings': settings,
  'sticktrainer.history': history,
});

export const DEFAULTS = v.parse(settings.schema, {});

export type DataV2 = v.InferOutput<typeof dataV2.schema>;
export type Settings = DataV2['sticktrainer.settings'];
export type RunHistory = DataV2['sticktrainer.history'];
export type RunEntry = NonNullable<RunHistory[keyof RunHistory]>[number];
export type AxisMap = v.InferOutput<typeof axisMap>;
// What the app holds: both keys in one object, under short names.
export interface Saved {
  settings: Settings;
  history: RunHistory;
}
