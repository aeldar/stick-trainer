import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  axisFor,
  chanDevs,
  deviceKey,
  deviceLabel,
  getPads,
  keyPads,
  padLabel,
  pickPad,
  readDevs,
  setChanPad,
  shape,
  startDetect,
  stepDetect,
  withAxis,
} from './gamepad.ts';
import { AXES, SHIP_AXES } from '../axes.ts';
import type { AxisName, Dev, PadLike, Settings } from '../types.ts';

const S = (o: Partial<Settings> = {}) =>
  ({ dz: 0.02, expo: 0, padId: null, maps: {}, ...o }) as Settings;

test('shape applies the deadzone, keeps sign and full travel', () => {
  assert.equal(shape(0.01, S()), 0);
  assert.equal(shape(-1, S()), -1);
  assert.equal(shape(1, S()), 1);
});
test('shape with full expo is cubic', () => assert.equal(shape(0.5, S({ dz: 0, expo: 1 })), 0.125));
test('axisFor gives the built-in axis for a name never mapped, and does not write', () => {
  const s = S();
  assert.deepEqual(
    (['leftRight', 'upDown', 'forwardBack', 'twist', 'yaw', 'strafe'] as const).map((n) =>
      axisFor(s, 'pad', n),
    ),
    [0, 1, 1, 2, 2, 0].map((axis) => ({ axis, inv: false })),
  );
  assert.deepEqual(s.maps, {});
});
test('axisFor: a name never set follows its partner on the same device, in both directions', () => {
  const pairs: [AxisName, AxisName][] = [
    ['twist', 'yaw'],
    ['yaw', 'twist'],
    ['upDown', 'forwardBack'],
    ['forwardBack', 'upDown'],
    ['leftRight', 'strafe'],
    ['strafe', 'leftRight'],
  ];
  for (const [set, follows] of pairs) {
    const maps = withAxis({}, 'A', set, { axis: 5, inv: true });
    assert.deepEqual(
      axisFor(S({ maps }), 'A', follows),
      { axis: 5, inv: true },
      `${follows} follows ${set}`,
    );
    assert.deepEqual(
      axisFor(S({ maps }), 'B', follows),
      AXES[follows] && { axis: AXES[follows].axis, inv: false },
      `${follows} on another device`,
    );
    const own = withAxis(maps, 'A', follows, { axis: 0, inv: false });
    assert.deepEqual(
      axisFor(S({ maps: own }), 'A', follows),
      { axis: 0, inv: false },
      `${follows} keeps its own`,
    );
    assert.deepEqual(
      axisFor(S({ maps: own }), 'A', set),
      { axis: 5, inv: true },
      `${set} is not touched`,
    );
  }
});
test('axisFor: left/right ignores the twist entry', () => {
  const maps = withAxis({}, 'A', 'twist', { axis: 5, inv: true });
  assert.deepEqual(axisFor(S({ maps }), 'A', 'leftRight'), { axis: 0, inv: false });
});
test('withAxis returns a copy and keeps the other entries', () => {
  const a = withAxis({}, 'A', 'upDown', { axis: 3, inv: false }),
    b = withAxis(a, 'A', 'twist', { axis: 4, inv: true });
  assert.deepEqual(a, { A: { upDown: { axis: 3, inv: false } } });
  assert.deepEqual(b.A, { upDown: { axis: 3, inv: false }, twist: { axis: 4, inv: true } });
});
test('pickPad prefers the saved id, then the first pad, then null', () => {
  const a = { id: 'a' } as PadLike,
    b = { id: 'b' } as PadLike;
  assert.equal(pickPad([a, b], 'b'), b);
  assert.equal(pickPad([a, b], 'zzz'), a);
  assert.equal(pickPad([], null), null);
});
test('getPads drops nulls and survives a missing or throwing API', () => {
  assert.deepEqual(getPads({ getGamepads: () => [null, { id: 'a' } as PadLike] }), [{ id: 'a' }]);
  assert.deepEqual(getPads({}), []);
  assert.deepEqual(
    getPads({
      getGamepads() {
        throw new Error('blocked');
      },
    }),
    [],
  );
});
test('stepDetect finds the axis that moved more than 0.5', () => {
  const d = startDetect({ axes: [0, 0, 0] }, 'twist');
  assert.deepEqual(stepDetect(d, [0, 0.1, 0], 16).detect!.maxd, [0, 0.1, 0]);
  assert.deepEqual(stepDetect(d, [0, 0, 0.9], 16), { detect: null, axis: 2 });
});
test('stepDetect gives up after 8 seconds', () => {
  const d = { ...startDetect({ axes: [0] }, 'leftRight'), t: 7990 };
  assert.deepEqual(stepDetect(d, [0], 20), { detect: null, axis: null });
});
test('stepDetect stops without saving when its device is gone', () => {
  const throttleAtRest = startDetect({ axes: [0, 0, -1] }, 'twist');
  assert.deepEqual(stepDetect(throttleAtRest, [], 16), { detect: null, axis: null });
});

// Two devices: fake pads, keyed the way createInput keys them.
const pad = (id: string, axes: number[]): PadLike => ({ id, axes });
const setup = (pads: PadLike[], settings: Partial<Settings>, padId: string | null = null) => {
  const s = S({ dz: 0, chanPad: {}, padId, ...settings }),
    devs = keyPads(pads);
  const main = devs.find((d) => d.pad === pickPad(pads, s.padId))!;
  return { s, devs, main, read: () => readDevs(devs, main, s) };
};

test('deviceKey is the plain id for a unique id', () => {
  const a = pad('A', []),
    b = pad('B', []);
  assert.equal(deviceKey(a, [a, b]), 'A');
  assert.equal(deviceKey(b, [a, b]), 'B');
});
test('deviceKey numbers later devices with the same id in list order, the first keeps the plain id', () => {
  const a = pad('S', []),
    x = pad('X', []),
    b = pad('S', []),
    c = pad('S', []);
  const pads = [a, x, b, c];
  assert.deepEqual(
    pads.map((d) => deviceKey(d, pads)),
    ['S', 'X', 'S#2', 'S#3'],
  );
  // Swapping the list order swaps who is "#2": the key follows the position, not the object.
  assert.deepEqual(
    [c, b].map((d, i, l) => deviceKey(d, l)),
    ['S', 'S#2'],
  );
});
test('pickPad finds a duplicate-id device by its key, and the plain id still picks the first', () => {
  const a = pad('S', []),
    b = pad('S', []);
  assert.equal(pickPad([a, b], 'S#2'), b);
  assert.equal(pickPad([a, b], 'S'), a);
  assert.equal(pickPad([a, b], 'S#3'), a);
});
test('chanDevs: a missing or null entry means the main device, a connected choice wins, a gone one falls back', () => {
  const { devs, main } = setup([pad('A', []), pad('B', [])], {});
  const keys = (by: Record<string, Dev>) =>
    Object.fromEntries(Object.entries(by).map(([n, d]) => [n, d.key]));
  assert.deepEqual(keys(chanDevs(devs, main, {}, ['leftRight', 'upDown', 'twist'])), {
    leftRight: 'A',
    upDown: 'A',
    twist: 'A',
  });
  assert.deepEqual(
    keys(
      chanDevs(devs, main, { leftRight: null as unknown as string, upDown: 'B', twist: 'gone' }, [
        'leftRight',
        'upDown',
        'twist',
      ]),
    ),
    { leftRight: 'A', upDown: 'B', twist: 'A' },
  );
});
test('readDevs reads left/right from one device and up/down and twist from another', () => {
  const { read } = setup([pad('A', [0.5, 0.9, 0.9]), pad('B', [0.1, -0.7, 0.3])], {
    chanPad: { upDown: 'B', twist: 'B' },
  });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.5, -0.7, 0.3]);
  assert.deepEqual(r.by, { leftRight: 'A', upDown: 'B', twist: 'B' });
  assert.deepEqual(r.rawBy, { A: [0.5, 0.9, 0.9], B: [0.1, -0.7, 0.3] });
  assert.deepEqual(r.raw, [0.5, 0.9, 0.9]);
});
test("readDevs uses each device's own axis map and flip flags", () => {
  const { s, read } = setup([pad('A', [0.5, 0, 0]), pad('B', [0.1, -0.7, 0.3])], {
    chanPad: { upDown: 'B', twist: 'B' },
  });
  s.maps = withAxis(s.maps, 'A', 'leftRight', { axis: 0, inv: true });
  s.maps = withAxis(s.maps, 'B', 'upDown', { axis: 2, inv: false });
  s.maps = withAxis(s.maps, 'B', 'twist', { axis: 0, inv: true });
  // leftRight: A flipped. upDown: B axis 2. twist: B axis 0 flipped. A's flags never touch B's names.
  assert.deepEqual([read().x, read().y, read().z], [-0.5, 0.3, -0.1]);
});
test('readDevs keeps two identical sticks apart: separate maps under id and id#2', () => {
  const { s, read } = setup([pad('S', [0.2, 0.4, 0.6]), pad('S', [-0.2, -0.4, -0.6])], {
    chanPad: { upDown: 'S#2' },
  });
  s.maps = withAxis(s.maps, 'S#2', 'upDown', { axis: 1, inv: true });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.2, 0.4, 0.6]);
  assert.deepEqual(r.by, { leftRight: 'S', upDown: 'S#2', twist: 'S' });
});
test('readDevs: an axis whose device is gone quietly uses the main device', () => {
  const { read } = setup([pad('A', [0.5, 0.25, 0.75])], { chanPad: { upDown: 'B', twist: 'B' } });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z], [0.5, 0.25, 0.75]);
  assert.deepEqual(r.by, { leftRight: 'A', upDown: 'A', twist: 'A' });
});
test('readDevs: with a missing main id the first device is the main one', () => {
  const { read } = setup([pad('A', [0.5, 0, 0]), pad('B', [0.9, 0, 0])], {}, 'gone');
  assert.equal(read().x, 0.5);
});
test('readDevs flips, and cleans NaN and missing axes', () => {
  const { s, read } = setup([pad('A', [0.5, NaN, 1])], {});
  s.maps = withAxis(s.maps, 'A', 'twist', { axis: 2, inv: true });
  s.maps = withAxis(s.maps, 'A', 'leftRight', { axis: 5, inv: false });
  const r = read();
  assert.deepEqual([r.x, r.y, r.z, r.raw], [0, 0, -1, [0.5, 0, 1]]);
});
test("readDevs with a drill's axes reads only those names; other slots are 0, never undefined", () => {
  const { s: settings, devs, main } = setup([pad('A', [0.9, 0.5, 0.25])], {});
  const r = readDevs(devs, main, settings, SHIP_AXES);
  assert.deepEqual([r.x, r.y, r.z], [0.9, 0.5, 0.25]);
  assert.deepEqual(r.by, { yaw: 'A', strafe: 'A', forwardBack: 'A' });
});
test('setChanPad sets an axis name without touching the old object, and "" clears it', () => {
  const a = { leftRight: 'A' },
    b = setChanPad(a, 'upDown', 'B');
  assert.deepEqual(b, { leftRight: 'A', upDown: 'B' });
  assert.deepEqual(a, { leftRight: 'A' });
  assert.deepEqual(setChanPad(b, 'leftRight', ''), { upDown: 'B' });
});
test('deviceLabel cuts the id and keeps the #n suffix', () => {
  const [a, b] = keyPads([pad('0123456789', []), pad('0123456789', [])]);
  assert.equal(deviceLabel(a, 4), '0123');
  assert.equal(deviceLabel(b, 4), '0123#2');
});
test('padLabel is the plain id for one device, and both short names for two', () => {
  const long = 'x'.repeat(100),
    pads = [pad(long, [0, 0, 0]), pad('Right stick', [0, 0, 0])];
  const label = (chan: Settings['chanPad']) => {
    const { devs, main, s } = setup(pads, { chanPad: chan });
    return padLabel({ devs, by: readDevs(devs, main, s).by });
  };
  assert.equal(label({}), long.slice(0, 70));
  assert.equal(
    label({ upDown: 'Right stick', twist: 'Right stick' }),
    `${'x'.repeat(30)} + Right stick`,
  );
  assert.equal(
    label({ leftRight: 'Right stick', upDown: 'Right stick', twist: 'Right stick' }),
    'Right stick',
  );
  assert.ok(label({ upDown: 'Right stick' }).length <= 70);
});
