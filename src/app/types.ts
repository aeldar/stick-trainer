// Types shared across input, drills, UI and saved data.
export type Shape = 'circle' | 'square';
export type InputKind = 'stick' | 'mouse';
export type Dims = 1 | 2;
export type Direction = 1 | -1;
export type Slot = 'x' | 'y' | 'z';
export type AxisName = 'leftRight' | 'upDown' | 'forwardBack' | 'twist' | 'yaw' | 'strafe';
export type AxisPair = readonly [Slot, AxisName];
// Never rename an id: saved history is keyed by it. Change the drill's label instead.
export type DrillId =
  | 'acquire'
  | 'track'
  | 'hold'
  | 'twist'
  | 'coast'
  | 'spin'
  | 'flip'
  | 'docking'
  | 'orbit';
export interface Vec {
  readonly x: number;
  readonly y: number;
}
export interface Stick {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
export interface AxisMap {
  axis: number;
  inv: boolean;
}
// Only what is read from a Gamepad, so a test can pass a plain object.
export interface PadLike {
  readonly id: string;
  readonly axes: readonly number[];
}
export interface PadSource {
  getGamepads?(): readonly (PadLike | null)[];
}
export interface Dev {
  key: string;
  pad: PadLike;
}
export interface InputFrame extends Stick {
  src: 'pad' | 'key' | 'mouse';
  raw: number[];
  rawBy: Record<string, number[]>;
  by: Partial<Record<AxisName, string>>;
  pad: PadLike | null;
  key: string | null;
  devs: Dev[];
  pads: PadLike[];
  rel?: boolean;
  locked?: boolean;
}
export interface Settings {
  padId: string | null;
  maps: Record<string, Partial<Record<AxisName, AxisMap>>>;
  chanPad: Partial<Record<AxisName, string>>;
  dz: number;
  expo: number;
  size: number;
  rounds: number;
  duration: number;
  gain: number;
  thrust: number;
  turn: number;
  reverse: number;
  lateral: number;
  settle: number;
  settleSpeed: number;
  speed: number;
  reach: number;
  mouseDecay: number;
  mouseSens: number;
  mode: 'abs' | 'rate';
  shape: Shape;
  input: InputKind;
  mouseMode: 'rel' | 'abs';
}
export interface RunEntry {
  t: number;
  score: number;
  aux: string;
  src?: InputKind;
}
export type RunHistory = Partial<Record<DrillId, RunEntry[]>>;
export interface Saved {
  settings: Settings;
  history: RunHistory;
}

interface BaseState {
  cfg: Settings;
  dims: Dims;
  t: number;
  done: boolean;
  saved: boolean;
}
// One union member per id: TypeScript cannot rule out a single member with two ids by checking them one at a time.
// The `extends` test is what splits the ids apart: https://www.typescriptlang.org/docs/handbook/2/conditional-types.html#distributive-conditional-types
type ById<I extends DrillId, Fields> = I extends DrillId ? Fields & { id: I } : never;
interface AcquireFields extends BaseState {
  n: number;
  phase: 'center' | 'go';
  hold: number;
  last: Vec;
  path: number;
  pe: number;
  target: Vec;
  times: number[];
  effs: number[];
}
export type AcquireState = ById<'acquire' | 'twist', AcquireFields>;
interface TrackFields extends BaseState {
  cur: Vec;
  tg: Vec;
  inside: number;
  sq: number;
  N: number;
  ph: number[];
}
export type TrackState = ById<'track' | 'hold', TrackFields>;
export interface RoundState extends BaseState {
  n: number;
  hold: number;
  cur: Vec;
  vel: Vec;
  inRing: boolean;
  over: number;
  times: number[];
  target: Vec;
}
export type CoastState = ById<'coast' | 'spin', RoundState>;
export interface ShipMotion {
  head: number;
  spin: number;
  cur: Vec;
  vel: Vec;
}
export interface FlipState extends RoundState {
  id: 'flip';
  head: number;
  spin: number;
}
export interface DockingState extends RoundState {
  id: 'docking';
  head: number;
  spin: number;
  crashes: number;
  home: { cur: Vec; head: number };
}
export interface OrbitState extends BaseState, ShipMotion {
  id: 'orbit';
  ph: number[];
  tg: Vec;
  locked: boolean;
  lost: number;
  inside: number;
}
export type DrillState =
  | AcquireState
  | TrackState
  | CoastState
  | FlipState
  | DockingState
  | OrbitState;

export interface Summary {
  score: number;
  aux: string;
}
// Method syntax on purpose: it lets a Drill<CoastState> sit in a list of Drill (methods are checked loosely).
export interface Drill<S extends DrillState = DrillState> {
  id: S['id'];
  dims: Dims;
  label: string;
  dir: Direction;
  axes: readonly AxisPair[];
  desc: string;
  fmt(v: number): string;
  init(cfg: Settings): S;
  step(s: S, p: Stick, dt: number): S;
  summarize(s: S): Summary;
}
