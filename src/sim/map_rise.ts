// Rise: the roof of Kestrel Point Hospital, from Matt's sketch. North is -z. A ward at the north end, an operating suite at the south, a helipad west of the middle, a sunken plant yard in it.
// Every size the picture needs lives here too, so what is drawn is what you bump into.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

const PI = Math.PI;
/** the roof slab, the bite out of its south-west side that the catwalk crosses, and the yard */
export const ROOF = { x0: -20, x1: 20, z0: -19.5, z1: 20.6 }, BITE = { x0: -20, x1: -10.5, z0: 11.2, z1: 17 }, PIT = { x0: -4, x1: 8, z0: -6, z1: 5, y: -1.4 }, STREET = -28, ROOM = 3;
export const PAD = { x: -12.75, z: -2.25, w: 9.5, d: 9.5, h: 2.6, under: 2.3 }, WALK = { x0: -18.6, x1: -16.8 }, HELI = { x: -12.5, z: -2.2, r: 0.72 };
export const WARD = { x: 2, z: -15.25, w: 20, d: 8.5 }, SUITE = { x: 2.5, z: 14.5, w: 19, d: 7.8 };
type Gap = { x: number; z: number; w: number; d: number };
/** the broken roof over the ward, and the skylights over the operating rooms and lobby */
export const WARD_GAPS: Gap[] = [{ x: 2, z: -15.5, w: 6, d: 5.6 }, { x: -5.4, z: -15.2, w: 3.2, d: 4 }, { x: 9.4, z: -15.2, w: 3.2, d: 4 }], SUITE_GAPS: Gap[] = [{ x: -3.9, z: 14.5, w: 4, d: 4.8 }, { x: 2.3, z: 14.5, w: 3.4, d: 4 }, { x: 8.7, z: 14.5, w: 4, d: 4.8 }];
const within = (x: number, z: number, q: { x0: number; x1: number; z0: number; z1: number }) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1;
export const ground = (x: number, z: number) => (!within(x, z, ROOF) || within(x, z, BITE) ? STREET : within(x, z, PIT) ? PIT.y : 0);

const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: Partial<Solid> = {}): Solid => ({ kind, x, z, w, d, h, ...o });
const span = (kind: string, x0: number, x1: number, z0: number, z1: number, h: number, b?: number, o: Partial<Solid> = {}): Solid => s(kind, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, b === undefined ? o : { b, ...o });
/** steps between two heights. The low end is at (x, z) and they climb along dx or dz, filled in underneath */
const flight = (x: number, z: number, dx: number, dz: number, n: number, from: number, to: number, width: number, floor: number): Solid[] => Array.from({ length: n }, (_, i) => s('stair', x + dx * (i + 0.5), z + dz * (i + 0.5), dx ? Math.abs(dx) : width, dz ? Math.abs(dz) : width, from + ((to - from) * (i + 1)) / n, { b: floor, label: dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z' }));
/** a straight run cut by openings: [from, to, height left standing, underside of what's above]. Height 0 leaves a doorway */
type Cut = [number, number, number?, number?];
const run = (kind: string, along: 'x' | 'z', at: number, t: number, a: number, e: number, h: number, b: number, cuts: Cut[], low: string): Solid[] => {
  const put = (k: string, p: number, q: number, top: number, bot: number) => (along === 'x' ? span(k, p, q, at - t / 2, at + t / 2, top, bot) : span(k, at - t / 2, at + t / 2, p, q, top, bot)), out: Solid[] = []; let p = a;
  for (const [c0, c1, sill = 0, lintel] of cuts) { if (c0 > p) out.push(put(kind, p, c0, h, b)); if (sill > b) out.push(put(low, c0, c1, sill, b)); if (lintel) out.push(put('lintel', c0, c1, h, lintel)); p = c1; } if (e > p) out.push(put(kind, p, e, h, b)); return out;
};
const T = 0.24, DOOR = 2.3, door = (a: number, e: number): Cut => [a, e, 0, DOOR], hole = (a: number, e: number): Cut => [a, e, 1, DOOR];

/** along the drop: a low wall, a bare kerb where it is open. It reaches down the side of the building so nobody falling gets pushed back inside */
const EDGE = 1, DEEP = -8, K = 0.4, brink = (along: 'x' | 'z', at: number, a: number, e: number, open: [number, number][]) => run('parapet', along, at, K, a, e, EDGE, DEEP, open.map(([p, q]): Cut => [p, q, 0]), 'kerb');
const edge: Solid[] = [
  ...brink('z', ROOF.x0 + K / 2, ROOF.z0, BITE.z0, [[7.9, 9.3]]), ...brink('z', ROOF.x0 + K / 2, BITE.z1, ROOF.z1, []), ...brink('z', ROOF.x1 - K / 2, ROOF.z0, ROOF.z1, []),
  ...brink('x', ROOF.z0 + K / 2, ROOF.x0 + K, WARD.x - WARD.w / 2, []), ...brink('x', ROOF.z0 + K / 2, WARD.x + WARD.w / 2, ROOF.x1 - K, []), ...brink('x', ROOF.z1 - K / 2, ROOF.x0 + K, ROOF.x1 - K, [[-9.6, -8.2]]),
  ...brink('x', BITE.z0 - K / 2, ROOF.x0 + K, BITE.x1 + K, [[WALK.x0, WALK.x1], [-15.4, -14]]), ...brink('x', BITE.z1 + K / 2, ROOF.x0 + K, BITE.x1 + K, [[WALK.x0, WALK.x1]]), ...brink('z', BITE.x1 + K / 2, BITE.z0, BITE.z1, [[13.3, 14.7]]),
  // the catwalk: a grating over nothing, with a stretch of rail gone on either side
  span('grate', WALK.x0, WALK.x1, BITE.z0, BITE.z1, 0, -0.25),
  ...[[WALK.x0, 11.2, 14.9], [WALK.x0, 16.2, 17], [WALK.x1, 11.2, 12], [WALK.x1, 13.3, 17]].map(([x, a, e]) => span('rail', x - 0.04, x + 0.04, a, e, 1.05, 0, { soft: true })),
];

const WX0 = WARD.x - WARD.w / 2, WX1 = WARD.x + WARD.w / 2, WZ0 = WARD.z - WARD.d / 2, WZ1 = WARD.z + WARD.d / 2, SX0 = SUITE.x - SUITE.w / 2, SX1 = SUITE.x + SUITE.w / 2, SZ0 = SUITE.z - SUITE.d / 2, SZ1 = SUITE.z + SUITE.d / 2;
const bed = (x: number, z: number, along: 'x' | 'z' = 'z') => s('bed', x, z, along === 'z' ? 0.95 : 2.1, along === 'z' ? 2.1 : 0.95, 0.8, { label: along });
const screen = (x: number, z: number, w: number, d: number) => s('screen', x, z, w, d, 1.9);
const ward: Solid[] = [
  ...run('wall', 'x', WZ0 + 0.2, 0.4, WX0, WX1, ROOM, DEEP, [], ''), ...run('wall', 'x', WZ1 - T / 2, T, WX0, WX1, ROOM, 0, [hole(-6.4, -4.2), door(-0.7, 1.1), hole(3.7, 5.9), hole(8.4, 10.4)], 'sill'),
  ...run('wall', 'z', WX0 + T / 2, T, WZ0 + 0.4, WZ1 - T, ROOM, 0, [door(-16.6, -15)], ''), ...run('wall', 'z', WX1 - T / 2, T, WZ0 + 0.4, WZ1 - T, ROOM, 0, [door(-14.8, -13.2)], ''),
  ...run('wall', 'z', -2.6, T, WZ0 + 0.4, WZ1 - T, ROOM, 0, [door(-14.2, -12.6)], ''), ...run('wall', 'z', 6.6, T, WZ0 + 0.4, WZ1 - T, ROOM, 0, [door(-17.8, -16.2)], ''),
  bed(-6.9, -12.6), bed(-3.4, -16.6), s('cabinet', -6.6, -18.8, 1.4, 0.5, 1.9),
  // the ward: beds between screens down the west side, the nurses' station in the middle
  bed(-1.9, -17.9), screen(-1.65, -16.5, 1.6, 0.08), bed(-1.5, -15.7, 'x'), s('desk', 2.6, -15, 2.6, 0.7, 1.1), s('desk', 3.55, -15.85, 0.7, 1, 1.1), s('trolley', 1.2, -13.2, 0.6, 0.9, 1.05), bed(5.9, -13.2), screen(5.75, -14.6, 1.4, 0.08), s('cabinet', 2.4, -18.85, 1.6, 0.5, 1.9),
  bed(8, -12.6), screen(9.1, -12.3, 0.08, 1.9), bed(11.2, -17.9), s('cabinet', 8, -18.85, 1.4, 0.5, 1.9), s('trolley', 9.6, -15.6, 0.6, 0.9, 1.05),
];
const suite: Solid[] = [
  ...run('wall', 'x', SZ0 + T / 2, T, SX0, SX1, ROOM, 0, [hole(-5.6, -3.4), door(1, 2.8), hole(7.6, 9.8)], 'sill'), ...run('wall', 'x', SZ1 - T / 2, T, SX0, SX1, ROOM, 0, [door(3.2, 5)], ''),
  ...run('wall', 'z', SX0 + T / 2, T, SZ0 + T, SZ1 - T, ROOM, 0, [door(11.9, 13.5)], ''), ...run('wall', 'z', SX1 - T / 2, T, SZ0 + T, SZ1 - T, ROOM, 0, [door(15.4, 17)], ''),
  ...run('wall', 'z', -0.8, T, SZ0 + T, SZ1 - T, ROOM, 0, [door(15.6, 17.2)], ''), ...run('wall', 'z', 5.5, T, SZ0 + T, SZ1 - T, ROOM, 0, [door(11.8, 13.4)], ''),
  s('table', -3.9, 14.5, 0.8, 2.1, 0.95), s('sinks', -4.6, 17.85, 2.4, 0.55, 1.05), s('monitor', -2.2, 13.2, 0.6, 0.6, 1.6), s('cabinet', -1.25, 11.6, 0.5, 1.3, 1.9),
  s('desk', 0.6, 13.6, 0.7, 2.4, 1.1), s('post', 3.4, 13.4, 0.5, 0.5, ROOM), s('chairs', 4.9, 14.9, 0.6, 2.2, 0.85), s('chairs', 0.9, 17.8, 2.2, 0.6, 0.85),
  s('table', 8.7, 14.5, 0.8, 2.1, 0.95), s('sinks', 8.2, 17.85, 2.4, 0.55, 1.05), s('monitor', 10.4, 13.4, 0.6, 0.6, 1.6), s('cabinet', 11.45, 12.2, 0.5, 1.6, 1.9),
];

const L = PAD.x - PAD.w / 2, R = PAD.x + PAD.w / 2, N = PAD.z - PAD.d / 2, S = PAD.z + PAD.d / 2;
/** part of the helicopter: along is towards the nose, side is to its right, both in its own frame */
const heli = (side: number, along: number, w: number, d: number, h: number, b: number, soft = false): Solid => ({ kind: soft ? 'air' : 'heli', x: HELI.x + side * Math.cos(HELI.r) + along * Math.sin(HELI.r), z: HELI.z - side * Math.sin(HELI.r) + along * Math.cos(HELI.r), w, d, h: PAD.h + h, b: PAD.h + b, r: HELI.r, ...(soft ? { soft } : {}) });
const pad: Solid[] = [
  s('deck', PAD.x, PAD.z, PAD.w, PAD.d, PAD.h, { b: PAD.under }),
  // two crossing passages underneath, between four plant rooms
  span('plant', L + 0.3, -13.8, N + 0.3, -3.2, PAD.under, 0), span('plant', -11.6, R - 0.3, N + 0.3, -3.2, PAD.under, 0), span('plant', L + 0.3, -13.8, -1, S - 0.3, PAD.under, 0), span('plant', -11.6, R - 0.3, -1, S - 0.3, PAD.under, 0),
  span('landing', R - 0.3, R, N, N + 2, PAD.under, 0),
  span('landing', R, R + 1.7, S - 2, S, PAD.h, 0), ...flight(R + 0.85, S + 3.6, 0, -0.45, 8, 0, PAD.h - 0.001, 1.7, 0), span('landing', R, R + 1.7, N + 2, N + 3.6, PAD.h, 0), ...flight(R + 0.85, N - 1.6, 0, 0.45, 8, 0, PAD.h - 0.001, 1.7, 0),
  ...[[N + 2, N + 3.6], [S - 2, S]].map(([a, e]) => span('rail', R + 1.62, R + 1.7, a, e, PAD.h + 1.05, PAD.h, { soft: true })),
  heli(0, 0, 1.9, 4.2, 2.1, 0), heli(0, 2.6, 1.5, 1, 1.5, 0), heli(0, -3.5, 0.5, 2.8, 1.9, 1.3), heli(0, -4.75, 0.16, 0.9, 2.9, 1.3), heli(0, 0.25, 1.9, 5.4, 7, 2.1, true),
  s('crate', -16.7, 1.6, 1, 1, PAD.h + 1, { b: PAD.h }), s('crate', -9.2, -6.1, 1, 1, PAD.h + 1, { b: PAD.h }),
  // the climbable crane: two steps from the pad to a low platform round the mast
  s('crane-leg', -14.8, -10.7, 1.5, 1.5, 15), span('platform', -16.7, -12.9, -12.6, -8.8, 3.3, 3.05), span('platform', -15.5, -14.1, -7.9, N, PAD.h + 0.3, PAD.h), span('platform', -15.5, -14.1, -8.8, -7.9, PAD.h + 0.5, PAD.h + 0.2),
  ...[[-16.7, -12.9, -12.6], [-16.7, -15.5, -8.8], [-14.1, -12.9, -8.8]].map(([a, e, z]) => span('rail', a, e, z - 0.04, z + 0.04, 4.35, 3.3, { soft: true })), span('rail', -16.74, -16.66, -12.6, -8.8, 4.35, 3.3, { soft: true }), span('rail', -12.94, -12.86, -12.6, -10.4, 4.35, 3.3, { soft: true }),
  ...[-15.5, -14.1].map((x) => span('rail', x - 0.04, x + 0.04, -8.8, N, 3.9, 2.6, { soft: true })),
];

const P = PIT, low = P.y, rim = (along: 'x' | 'z', at: number, a: number, e: number, cuts: [number, number][]) => run('rim', along, at, 0.3, a, e, 0.9, low, cuts.map(([p, q]): Cut => [p, q, 0]), 'lip');
const yard: Solid[] = [
  ...rim('x', P.z0 - 0.15, P.x0 - 0.3, P.x1 + 0.3, [[3, 4.8]]), ...rim('x', P.z1 + 0.15, P.x0 - 0.3, P.x1 + 0.3, [[5.9, 7.7]]), ...rim('z', P.x0 - 0.15, P.z0, P.z1, [[-3, -1.2]]), ...rim('z', P.x1 + 0.15, P.z0, P.z1, []),
  ...flight(3.9, P.z0 + 1.76, 0, -0.44, 4, low, low * 0.2, 1.8, low), ...flight(6.8, P.z1 - 1.76, 0, 0.44, 4, low, low * 0.2, 1.8, low), ...flight(P.x0 + 1.76, -2.1, -0.44, 0, 4, low, low * 0.2, 1.8, low),
  s('cooler', 0.2, 1.5, 2.3, 2.3, 0.4, { b: low }), s('cooler', 4, -0.6, 2.3, 2.3, 0.4, { b: low }), s('duct', 2.1, 0.9, 1.5, 0.7, -0.3, { b: low }), s('duct', 0.6, -4.4, 1.7, 0.9, 0, { b: low }), s('duct', 6.9, -3.4, 1, 1.5, 0.3, { b: low }), s('duct', 6.9, 0.4, 1, 1.3, 0.1, { b: low }), s('vent', -2.9, 3.6, 1.2, 1.2, 0, { b: low }), s('vent', 3.6, 3.5, 1.1, 1.1, -0.2, { b: low }),
];

const generator = (z: number) => s('power', 18.7, z, 1.7, 2.7, 1.9);
const rooftop: Solid[] = [
  // north-west, round the crane, and the strip in front of the ward
  s('hut', -10.7, -14.2, 2.4, 2.2, 2.4), s('vent', -10.6, -11, 1.5, 1.3, 2.2), s('vent', -18.2, -14.8, 1.3, 1.3, 1.2), s('crate', -11.2, -17.4, 1.2, 1.2, 1.2, { r: 0.2 }), s('vent', -18.5, -6.6, 1.1, 1.3, 1.1), s('low', -3, -8.7, 2.6, 0.35, 1.05), s('low', 6.2, -8.6, 2.6, 0.35, 1.05), s('vent', 1.2, -8.3, 1.2, 1.2, 1.2),
  // south-west: the lookout stand, a water tank, then the catwalk
  s('stand', -18.1, 4.6, 2.4, 2.2, 1.8), ...flight(-14.5, 4.6, -0.4, 0, 6, 0, 1.799, 1.3, 0), span('rail', -19.3, -16.9, 5.62, 5.7, 2.85, 1.8, { soft: true }), span('rail', -19.3, -16.9, 3.5, 3.58, 2.85, 1.8, { soft: true }), s('tank', -14, 8.6, 4.6, 1.8, 2.3), s('crate', -8.6, 9.6, 1.2, 1.2, 1.2, { r: -0.2 }), s('vent', -11.4, 5.2, 1.2, 1.2, 1.1),
  s('vent', -5.4, 7.6, 1.3, 1.3, 2.2), s('low', -1.4, 8, 2.8, 0.35, 1.05), s('vent', 3.9, 7.9, 1.3, 1.3, 1.3), s('vent', -9.3, 16.2, 1.1, 1.1, 1.2), s('vent', -14.6, 19, 1.3, 1.1, 1.2),
  // east: shed by the yard steps, rooflights, the other crane, oxygen, generator alley
  s('hut', 9.7, 3.3, 2.6, 2.6, 2.4), s('skylight', 14.2, 1.4, 1.7, 2.8, 1.05, { r: 0.35 }), s('skylight', 16.8, 6, 1.7, 2.8, 1.05, { r: 0.35 }), s('skylight', 13, 7, 1.7, 2.8, 1.05, { r: 0.35 }), s('footing', 14, -6, 2.6, 2.6, 0.75), s('crane-leg', 14, -6, 1.5, 1.5, 16),
  s('oxygen', 14.9, -15.6, 1.9, 4.6, 2.4), s('oxygen', 18, -15.6, 1.9, 4.6, 2.4), s('hut', 13.4, -10.8, 2.2, 1.9, 2.4), s('drums', 10.7, -7.7, 1.5, 1.3, 1), generator(-7), generator(-2.6), generator(1.8), s('duct', 15.9, -1.8, 0.6, 3.6, 1.2), s('vent', 11.2, -2.6, 1.3, 1.3, 1.3), s('vent', 18.9, 9.6, 1.1, 1.5, 1.2),
  s('crate', 14.6, 12.6, 1.3, 1.3, 1.3, { r: 0.15 }), s('vent', 17.8, 14.8, 1.4, 1.4, 1.3), s('low', 14.6, 17.6, 0.35, 2.4, 1.05), s('vent', 0.4, 19.7, 1, 0.8, 1.1),
];
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw]) => ({ x, y: 0, z, yaw }));
export const RISE_MAP = {
  id: 'rise', name: 'Rise', halfX: 23, halfZ: 23.4, side: 'z' as const, home: 4, ground, fall: -5,
  solids: [...edge, ...ward, ...suite, ...pad, ...yard, ...rooftop],
  spawns: at([[-5, -16.8, PI], [0.2, -17.2, PI], [4.6, -16.9, PI], [9.6, -17, PI], [-5.8, 15.8, 0], [0, 16.6, 0], [6.8, 15.9, 0], [10.6, 15.6, 0],
    [-17.6, -17.4, PI], [-9.4, -18.3, PI], [13, -18.6, -PI / 2], [18.9, -10.6, PI], [18.6, 12.4, 0], [18, 18.4, PI / 2], [-18.4, 18.8, 0], [-12.4, 18.8, 0], [-18.8, 10, 0], [-18.9, -10.2, PI], [10.6, 9.2, 0]]),
  targets: [[1.4, 6.8, PI], [-5, -13, -PI / 2], [12, -3.6, PI / 2], [-12.7, 7, -2], [6.5, -16.9, 0], [2.2, 12.2, 0]].map(([x, z, yaw]): TargetSpot => ({ x, y: 0, z, yaw })),
};
