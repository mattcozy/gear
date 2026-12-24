// Rise: the roof of Kestrel Point Hospital, traced from Matt's sketch. North is -z. The ward fills the north-west end, the lobby block the south-east,
// the helipad stands south-west, the plant yard is sunk into the middle, and the east side is cranes, oxygen, rooflights and generators.
// Every size the picture needs lives here too, so what is drawn is what you bump into.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

const PI = Math.PI;
/** the roof slab, the bite out of its south side that the catwalk crosses, and the yard */
export const ROOF = { x0: -28, x1: 28, z0: -27.5, z1: 28 }, BITE = { x0: -10, x1: -1, z0: 20.5, z1: 28 }, PIT = { x0: -6.5, x1: 13, z0: -10, z1: 8, y: -1.8 }, STREET = -30, ROOM = 3.3;
export const PAD = { x: -18.25, z: 11.5, w: 15.5, d: 16, h: 3.2, under: 2.85 }, WALK = { z0: 25.4, z1: 27.2 }, HELI = { x: -18.2, z: 7.4, r: PI / 2 - 0.22 }, CRANE_W = { x: -25.4, z: -0.6, h: 21 }, CRANE_E = { x: 20.8, z: -11.5, h: 23 }, LOOK = { x: -26.2, z: 24.6, w: 2.7, d: 2.6, h: 2.6 };
export const WARD = { x: -12, z: -21, w: 32, d: 13 }, SUITE = { x: 13.6, z: 19.5, w: 22.8, d: 11.4 };
/** the ward's inside walls: across at xa and xb, and the split in each end. The same for the lobby block */
export const WP = { xa: -18, xb: -4.5, zw: -21, ze: -21.5 }, SP = { xa: 9.6, xb: 17.8, zw: 19.4, ze: 19.2 };
type Gap = { x: number; z: number; w: number; d: number };
/** the broken skylights over both buildings */
export const WARD_GAPS: Gap[] = [{ x: -11.2, z: -20.6, w: 7, d: 5 }, { x: -23, z: -17.8, w: 4, d: 3.2 }, { x: -0.4, z: -24.4, w: 3.6, d: 3.2 }], SUITE_GAPS: Gap[] = [{ x: 13.7, z: 20.6, w: 4.8, d: 5 }, { x: 5.9, z: 22.4, w: 3.6, d: 3 }, { x: 21, z: 16.6, w: 3.4, d: 2.8 }];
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
/** a wall in a building: windows with the glass still in are 'win', solid all the way */
const wall = (along: 'x' | 'z', at: number, a: number, e: number, cuts: Cut[], wins: [number, number][] = [], t = T, b = 0): Solid[] => { const all: Cut[] = [...cuts, ...wins.map(([p, q]): Cut => [p, q])].sort((p, q) => p[0] - q[0]);
  return [...run('hwall', along, at, t, a, e, ROOM, b, all, 'hsill').map((s) => (s.kind === 'lintel' ? { ...s, kind: 'hlint' } : s)), ...wins.map(([p, q]) => (along === 'x' ? span('win', p, q, at - t / 2, at + t / 2, ROOM, b) : span('win', at - t / 2, at + t / 2, p, q, ROOM, b)))]; };

/** along the drop: a low wall, a bare kerb where it is open. It reaches down the side of the building so nobody falling gets pushed back inside */
const EDGE = 1.1, DEEP = -8, K = 0.4, brink = (along: 'x' | 'z', at: number, a: number, e: number, open: [number, number][]) => run('parapet', along, at, K, a, e, EDGE, DEEP, open.map(([p, q]): Cut => [p, q, 0]), 'kerb');
const W0 = WALK.z0, W1 = WALK.z1, edge: Solid[] = [
  ...brink('z', ROOF.x0 + K / 2, WARD.z + WARD.d / 2, ROOF.z1, [[12.2, 13.8]]), ...brink('z', ROOF.x1 - K / 2, ROOF.z0, ROOF.z1, [[-2.4, -0.8]]),
  ...brink('x', ROOF.z0 + K / 2, WARD.x + WARD.w / 2, ROOF.x1 - K, [[20.4, 21.8]]), ...brink('x', ROOF.z1 - K / 2, ROOF.x0 + K, BITE.x0, [[-14.2, -12.6]]), ...brink('x', ROOF.z1 - K / 2, BITE.x1, ROOF.x1 - K, [[18.4, 20]]),
  ...brink('x', BITE.z0 - K / 2, BITE.x0 - K, BITE.x1 + K, [[-6.4, -4.8]]), ...brink('z', BITE.x0 - K / 2, BITE.z0, ROOF.z1 - K, [[W0, W1]]), ...brink('z', BITE.x1 + K / 2, BITE.z0, ROOF.z1 - K, [[W0, W1]]),
  // the catwalk: a grating over nothing, with a stretch of rail gone on either side
  span('grate', BITE.x0, BITE.x1, W0, W1, 0, -0.25),
  ...[[W0, -10, -5.2], [W0, -3.8, -1], [W1, -10, -8.4], [W1, -7, -1]].map(([z, a, e]) => span('rail', a, e, z - 0.04, z + 0.04, 1.05, 0, { soft: true })),
];

const WX0 = WARD.x - WARD.w / 2, WX1 = WARD.x + WARD.w / 2, WZ0 = WARD.z - WARD.d / 2, WZ1 = WARD.z + WARD.d / 2, SX0 = SUITE.x - SUITE.w / 2, SX1 = SUITE.x + SUITE.w / 2, SZ0 = SUITE.z - SUITE.d / 2, SZ1 = SUITE.z + SUITE.d / 2;
/** a bed. `label` is the way its head points */
const bed = (x: number, z: number, head: '-z' | '+z' | '-x' | '+x' = '-z') => { const f = head[1] === 'z'; return s('bed', x, z, f ? 0.98 : 2.15, f ? 2.15 : 0.98, 0.8, { label: head }); };
const curtain = (x: number, z: number, w: number, d: number) => s('curtain', x, z, w, d, 2.05, { b: 0 });
const ward: Solid[] = [
  ...wall('x', WZ0 + 0.2, WX0, WX1, [], [[-26.4, -23.8], [-16.6, -13.8], [-12.6, -9.8], [-8.6, -5.8], [-2.8, 0]], 0.4, DEEP), ...wall('z', WX0 + 0.2, WZ0 + 0.4, WZ1, [], [[-25.6, -23], [-19.2, -16.6]], 0.4, DEEP),
  ...wall('x', WZ1 - 0.15, WX0 + 0.4, WX1, [hole(-26.4, -23.8), door(-21.2, -19.6), hole(-16.9, -14.1), door(-12.6, -10.2), hole(-8.6, -5.8), hole(-2.8, 0.2)], [], 0.3), ...wall('z', WX1 - 0.15, WZ0 + 0.4, WZ1 - 0.3, [door(-18.7, -17.1)], [], 0.3),
  ...wall('z', WP.xa, WZ0 + 0.4, WZ1 - 0.3, [door(-26, -24.4), door(-19.9, -18.3)]), ...wall('z', WP.xb, WZ0 + 0.4, WZ1 - 0.3, [door(-26.2, -24.6), door(-19.8, -18.2)]),
  ...wall('x', WP.zw, WX0 + 0.4, WP.xa - T / 2, [door(-20.4, -18.8)]), ...wall('x', WP.ze, WP.xb + T / 2, WX1 - 0.3, [door(-1.6, 0)]),
  // west end: the fire stair and staff room, and a side room with two beds
  span('stairs-up', WX0 + 0.4, -23, WP.zw - 1.9, WP.zw - T / 2, ROOM, 0), s('locker', -24.4, -26.85, 2.6, 0.5, 2), s('table', -21.4, -23.6, 1.6, 0.8, 0.75), s('wardrobe', -18.42, -22.6, 0.5, 1.1, 2),
  bed(-26.4, -15.8, '-x'), bed(-26.4, -19.8, '-x'), curtain(-26.3, -17.9, 2, 0.08), s('trolley', -23.2, -20.6, 0.95, 0.55, 1), s('wardrobe', -18.42, -16.4, 0.5, 1.2, 2),
  // the ward itself: a row of bays under the north windows, the nurses' station in the middle
  bed(-16.4, -25.9), bed(-13.2, -25.9), bed(-9.4, -25.9), bed(-6.4, -25.9), curtain(-14.8, -26.1, 0.08, 1.9), curtain(-11.3, -26.1, 0.08, 1.9), curtain(-7.9, -26.1, 0.08, 1.9),
  s('station', -11.3, -18.7, 4.4, 0.75, 1.1, { label: '+z' }), s('station', -13.15, -20.1, 0.7, 2.1, 1.1, { label: '-x' }), s('station', -9.45, -20.1, 0.7, 2.1, 1.1, { label: '+x' }), s('files', -11.3, -22, 2.4, 0.5, 1.35),
  bed(-16.2, -21.6, '+z'), s('wheelchair', -5.4, -17.85, 0.85, 0.62, 0.9, { r: 0, label: 'l' }), s('wheelchair', -13.9, -15.6, 0.62, 0.85, 0.9, { r: 0.6 }), s('trolley', -6.3, -22.3, 0.6, 1, 1), s('chairs', -5.05, -16.2, 0.6, 2.2, 0.85), s('trolley', -16.6, -16, 0.95, 0.55, 1),
  // east end: intensive care, and the medicine store behind it
  bed(2.6, -25.9), s('monitor', 1.4, -26.7, 0.6, 0.6, 1.7), curtain(0.6, -26, 0.08, 1.8), s('cabinet', -2.9, -22, 2.2, 0.5, 2), s('trolley', 2.9, -22.4, 0.95, 0.55, 1),
  s('shelf-med', -3.9, -16.1, 0.6, 2.2, 2), s('shelf-med', -0.3, -18, 2.4, 0.6, 2), s('cabinet', 3.4, -20.2, 0.5, 2, 2),
];
const suite: Solid[] = [
  ...wall('x', SZ0 + 0.15, SX0, SX1, [hole(3.8, 6.8), door(12.4, 14.8)], [[19.8, 22.8]], 0.3), ...wall('x', SZ1 - 0.15, SX0, SX1, [hole(4.2, 7.2), door(12.9, 14.5)], [[10.4, 12], [15.4, 17]], 0.3),
  ...wall('z', SX0 + 0.15, SZ0 + 0.3, SZ1 - 0.3, [door(15.2, 16.8), hole(20.8, 23.6)], [], 0.3), ...wall('z', SX1 - 0.15, SZ0 + 0.3, SZ1 - 0.3, [door(20.2, 21.8)], [], 0.3),
  ...wall('z', SP.xa, SZ0 + 0.3, SZ1 - 0.3, [door(16.9, 18.5), door(22.6, 24.2)]), ...wall('z', SP.xb, SZ0 + 0.3, SZ1 - 0.3, [door(14.7, 16.3), door(20.3, 21.9)]),
  ...wall('x', SP.zw, SX0 + 0.3, SP.xa - T / 2, [door(3, 4.6)]), ...wall('x', SP.ze, SP.xb + T / 2, SX1 - 0.3, [door(18.6, 20.1)]),
  // admissions, then the treatment room
  s('desk', 7.7, 15.6, 0.8, 1.8, 0.75, { label: '-x' }), s('desk', 4.6, 18.6, 1.8, 0.8, 0.75, { label: '-z' }), s('files', 8.2, 18.95, 1.6, 0.5, 1.35),
  s('couch', 5.8, 22.6, 0.8, 2, 0.75), s('cabinet', 7.6, 19.85, 2.2, 0.5, 2), s('sinks', 3, 22.2, 0.6, 2, 0.95), s('monitor', 7, 23.6, 0.6, 0.6, 1.7), s('trolley', 8.9, 20.9, 0.55, 0.95, 1),
  // the lobby: desk under its sign, the pillar, waiting chairs
  s('reception', 13.7, 17.2, 3.6, 0.8, 1.1), s('signwall', 13.7, 18.5, 3.2, 0.2, 2.5), s('pillar', 13.7, 21.7, 0.8, 0.8, ROOM), s('chairs', 11.1, 20.8, 0.6, 2.4, 0.85, { label: '+x' }), s('chairs', 16.3, 23.9, 2.2, 0.6, 0.85, { label: '-z' }), s('chairs', 16.95, 18, 0.6, 2.4, 0.85, { label: '-x' }), s('wheelchair', 15.9, 21.9, 0.62, 0.85, 0.9, { r: 2.2 }), s('vend', 10.3, 14.65, 0.8, 0.9, 1.85), s('plantpot', 16.9, 14.6, 0.6, 0.6, 1.1),
  // washrooms: three stalls and the basins
  ...[14.2, 15.5, 16.8, 18.1].slice(1).map((z) => s('stall', 24, z - 0.02, 1.4, 0.06, 2)), ...[14.8, 16.15, 17.45].map((z) => s('wc', 24.35, z, 0.66, 0.45, 0.8)), s('sinks', 21, 14.4, 2.6, 0.6, 0.95), s('sluice', 22.4, 18.75, 1.6, 0.6, 0.95),
  // the stairs up to the lift motor room, and its landing
  ...flight(20, 24.05, 0.44, 0, 5, 0, 1.499, 1.6, 0), span('landing-in', 22.2, SX1 - 0.3, 23.25, SZ1 - 0.3, 1.5, 0),
];

const L = PAD.x - PAD.w / 2, R = PAD.x + PAD.w / 2, N = PAD.z - PAD.d / 2, S = PAD.z + PAD.d / 2;
/** part of the helicopter: along is towards the nose, side is to its right, both in its own frame */
const heli = (side: number, along: number, w: number, d: number, h: number, b: number, kind = 'heli', soft = false): Solid => ({ kind, x: HELI.x + side * Math.cos(HELI.r) + along * Math.sin(HELI.r), z: HELI.z - side * Math.sin(HELI.r) + along * Math.cos(HELI.r), w, d, h: PAD.h + h, b: PAD.h + b, r: HELI.r, ...(soft ? { soft } : {}) });
/** where the pad's posts stand */
export const POSTS = [L + 0.3, L + 5.27, R - 5.27, R - 0.3].flatMap((x, i) => [N + 0.3, N + 5.43, S - 5.43, S - 0.3].filter((_, j) => i % 3 === 0 || j % 3 === 0).map((z) => [x, z]));
const PR = R + 1.7, pad: Solid[] = [
  s('deck', PAD.x, PAD.z, PAD.w, PAD.d, PAD.h, { b: PAD.under }), ...POSTS.map(([x, z]) => s('strut', x, z, 0.34, 0.34, PAD.under)),
  // the netting round it, and underneath: three plant rooms, the crossing service passages, and pumps in the open corner
  span('netting', L - 1.1, L, N, S, PAD.h - 0.1, PAD.h - 0.16, { soft: true }), span('netting', L - 1.1, R, S, S + 1.1, PAD.h - 0.1, PAD.h - 0.16, { soft: true }),
  span('plant', -24.2, -19.2, 5.3, 10.6, PAD.under, 0, { label: 'a' }), span('plant', -17.3, -12.3, 5.3, 10.6, PAD.under, 0, { label: 'b' }), span('plant', -24.2, -19.2, 12.5, 17.7, PAD.under, 0, { label: 'c' }),
  s('acbox', -16.1, 13.7, 1.6, 1.6, 1.5), s('acbox', -13.2, 16.8, 1.5, 1.5, 1.4), s('pipes', -16.9, 17, 1.4, 0.8, 1.2),
  // stairs: one out of the middle of the east side, one from the north-east landing
  span('landing', R, R + 1.3, 11.4, 13.4, PAD.h, 0), ...flight(R + 1.3 + 3.6, 12.4, -0.4, 0, 9, 0, PAD.h - 0.001, 2, 0),
  span('landing', R, PR, N, N + 1.7, PAD.h, 0), ...flight((R + PR) / 2, N - 3.6, 0, 0.4, 9, 0, PAD.h - 0.001, 1.7, 0),
  span('rail', PR - 0.08, PR, N, N + 1.7, PAD.h + 1.05, PAD.h, { soft: true }), span('rail', R, PR, N + 1.62, N + 1.7, PAD.h + 1.05, PAD.h, { soft: true }),
  // the helicopter: you can run through its cabin. Belly, roof, cockpit, rear with the engines, boom, fin, and the air over it that nobody climbs into
  heli(0, 0.35, 2.1, 5.9, 0.42, 0), heli(0, 0.35, 2.1, 3.3, 2.75, 2.28), heli(0, 2.35, 2.1, 1.9, 2.3, 0.42), heli(0, 3.65, 1.7, 0.8, 1.5, 0.15), heli(0, -1.65, 2.1, 1.9, 2.75, 0.42), heli(-2.2, -2.1, 0.62, 2, 0.95, 0, 'gurney'), heli(0, -4.7, 0.6, 4.4, 2.25, 1.35), heli(0, -7.2, 0.2, 1.2, 3.7, 1.2), heli(0, -6.5, 2.4, 0.5, 1.95, 1.8), heli(0, 0.35, 2.1, 5.9, 7, 2.75, 'air', true),
  s('cargo', -12.1, 17.6, 1.5, 1.1, PAD.h + 1.1, { b: PAD.h, r: 0.15 }), s('cargo', -24.4, 17.8, 1.2, 1.2, PAD.h + 1.2, { b: PAD.h }), s('cargo', -12.2, 5, 1, 1, PAD.h + 1, { b: PAD.h }), s('foam', -22.6, 4.3, 1.6, 0.8, PAD.h + 1.15, { b: PAD.h }),
  // the climbable crane: two steps from the pad to a platform round the mast
  s('crane-leg', CRANE_W.x, CRANE_W.z, 1.8, 1.8, CRANE_W.h), span('platform', -27.5, -23.3, -2.7, 1.5, 4, 3.8), span('platform', -25.2, -23.7, 2.5, N, 3.6, 3.4), span('platform', -25.2, -23.7, 1.5, 2.5, 3.98, 3.78),
  span('rail', -27.5, -23.3, -2.74, -2.66, 5.05, 4, { soft: true }), span('rail', -27.54, -27.46, -2.7, 1.5, 5.05, 4, { soft: true }), span('rail', -27.5, -25.2, 1.46, 1.54, 5.05, 4, { soft: true }), span('rail', -23.34, -23.26, -2.7, -0.6, 5.05, 4, { soft: true }),
  ...[-25.24, -23.7].map((x) => span('rail', x, x + 0.06, 1.5, N, 4.8, 3.4, { soft: true })),
];

const P = PIT, low = P.y, rim = (along: 'x' | 'z', at: number, a: number, e: number, cuts: [number, number][]) => run('rim', along, at, 0.3, a, e, 0.95, low, cuts.map(([p, q]): Cut => [p, q, 0]), 'lip'), five = low * 0.2;
const yard: Solid[] = [
  // the rim, with the plant's louvred screens standing on most of it. Where they stop you can shoot across
  ...rim('x', P.z0 - 0.15, P.x0 - 0.3, P.x1 + 0.3, [[-4.2, -2.4]]), ...rim('x', P.z1 + 0.15, P.x0 - 0.3, P.x1 + 0.3, [[10.4, 12.2]]), ...rim('z', P.x0 - 0.15, P.z0, P.z1, [[2.6, 4.4]]), ...rim('z', P.x1 + 0.15, P.z0, P.z1, []),
  ...[[-6.8, -4.2], [-2.4, 3.4], [6.4, 13.3]].map(([a, e]) => span('louvre', a, e, P.z0 - 0.25, P.z0 - 0.05, 2.7, 0.95)), ...[[-6.8, 2.6], [5.2, 10.4], [12.2, 13.3]].map(([a, e]) => span('louvre', a, e, P.z1 + 0.05, P.z1 + 0.25, 2.7, 0.95)),
  ...[[-10, -4.4], [-1.6, 2.6], [4.4, 8]].map(([a, e]) => span('louvre', P.x0 - 0.25, P.x0 - 0.05, a, e, 2.7, 0.95)), ...[[-10, -3], [-0.4, 3.7]].map(([a, e]) => span('louvre', P.x1 + 0.05, P.x1 + 0.25, a, e, 2.7, 0.95)),
  ...flight(-3.3, P.z0 + 1.76, 0, -0.44, 4, low, five, 1.8, low), ...flight(11.3, P.z1 - 1.76, 0, 0.44, 4, low, five, 1.8, low), ...flight(P.x0 + 1.76, 3.5, -0.44, 0, 4, low, five, 1.8, low),
  s('cooler', 2, 3.4, 2.7, 2.7, 0.35, { b: low, label: '1' }), s('cooler', 7.4, 1.9, 2.7, 2.7, 0.35, { b: low, label: '2' }), s('duct', 4.7, 2.65, 2.7, 0.8, -0.35, { b: low, label: 'link' }), s('duct', 2.4, -4.8, 1.1, 2.2, 0.3, { b: low, label: 'goose' }), s('duct', 6, -4.4, 1.1, 2.2, 0.3, { b: low, label: 'goose' }), s('duct', 9.8, -4.6, 1.1, 2.2, 0.3, { b: low, label: 'goose' }),
  s('acbox', -2.4, -1.2, 1.7, 1.7, -0.2, { b: low }), s('pumps', -2, 6.3, 2.6, 1.2, -0.6, { b: low }), s('panel', 12.55, -1.6, 0.6, 2, 0.2, { b: low }), s('pipe-post', -0.2, -8.6, 0.5, 0.5, 1.4, { b: low }),
];

const generator = (z: number, label: string) => s(label === '1' ? 'tw' : 'gen', 23.9, z, 2, 3.8, 2.2, { label });
const rooftop: Solid[] = [
  // north-west: the stair head with its step, and the strip in front of the ward
  s('shed', -20.6, -8.2, 4.6, 3.2, 2.7, { label: 'stairhead' }), s('chiller', -15.4, -7.2, 2.2, 3.4, 2.3), s('acbox', -9.2, -11.6, 1.9, 1.3, 2.1), s('acbox', 3.2, -12.2, 1.9, 1.3, 2.1), s('cargo', -14.6, -12.6, 1.2, 1, 1.05, { r: 0.2 }), s('screen', -25.2, -9.6, 3.2, 0.2, 2.5), s('ductrun', -11, -3.8, 1.1, 5, 2.2), s('vent', -15.4, 0.6, 1.1, 1.1, 1.1), s('ductrun', -19.4, -1.6, 4.6, 1.1, 2.2),
  // south-west: the lookout on its legs, the water tank, then the catwalk
  span('lookdeck', LOOK.x - LOOK.w / 2, LOOK.x + LOOK.w / 2, LOOK.z - LOOK.d / 2, LOOK.z + LOOK.d / 2, LOOK.h, LOOK.h - 0.25), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => s('lookleg', LOOK.x + i * (LOOK.w / 2 - 0.1), LOOK.z + j * (LOOK.d / 2 - 0.1), 0.18, 0.18, 4.9))), span('lookroof', LOOK.x - 1.55, LOOK.x + 1.55, LOOK.z - 1.5, LOOK.z + 1.5, 5.05, 4.85),
  span('lookside', LOOK.x - LOOK.w / 2, LOOK.x - LOOK.w / 2 + 0.08, LOOK.z - LOOK.d / 2, LOOK.z + LOOK.d / 2, LOOK.h + 0.95, LOOK.h), span('lookside', LOOK.x - LOOK.w / 2, LOOK.x + LOOK.w / 2, LOOK.z - LOOK.d / 2, LOOK.z - LOOK.d / 2 + 0.08, LOOK.h + 0.95, LOOK.h), span('lookside', LOOK.x - LOOK.w / 2, LOOK.x + LOOK.w / 2, LOOK.z + LOOK.d / 2 - 0.08, LOOK.z + LOOK.d / 2, LOOK.h + 0.95, LOOK.h),
  ...flight(LOOK.x + LOOK.w / 2 + 2.8, 24.4, -0.4, 0, 7, 0, LOOK.h - 0.001, 1.3, 0), s('tank', -16.6, 24, 5.2, 2.2, 2.6), s('cargo', -12, 21.6, 1.2, 1, 1.1, { r: -0.2 }), s('acbox', 0.7, 22.2, 1.2, 1.4, 1.2),
  // between the yard and the lobby
  s('screen', -2.2, 17.2, 0.2, 4.4, 2.5), s('vent', -6.4, 9.6, 1.2, 1.2, 1.25), s('chiller', 3.4, 11, 3.2, 1.6, 2.3), s('low', 8.2, 11.6, 2.8, 0.4, 1.05), s('chiller', 17.4, 11.2, 1.8, 2.6, 2.3), s('bench', 20.6, 12.9, 1.8, 0.5, 0.46), s('ductrun', -5.2, 19, 4.6, 1.1, 2.2),
  // east: the hut by the yard, rooflights, the other crane, oxygen, generator alley
  s('shed', 14.8, 5.4, 3, 3.4, 2.7, { label: 'yardhut' }), s('skylight', 17.6, -2.6, 2, 3.4, 1.15, { r: 0.35 }), s('skylight', 19, 5, 2, 3.4, 1.15, { r: 0.35 }), s('skylight', 23.6, 7.6, 2, 3.4, 1.15, { r: 0.35 }), s('footing', CRANE_E.x, CRANE_E.z, 3.2, 3.2, 0.8), s('crane-leg', CRANE_E.x, CRANE_E.z, 1.8, 1.8, CRANE_E.h),
  s('oxygen', 18.4, -21.4, 2.3, 6.4, 3), s('oxygen', 23.8, -21.4, 2.3, 6.4, 3), s('shed', 6.1, -24, 4.2, 6.2, 2.7, { label: 'leanto' }), s('drums', 14, -19.4, 1.9, 1.3, 0.9), s('chiller', 9.6, -16.6, 3.4, 1.8, 2.3), generator(-4.6, '1'), generator(0.8, '2'), s('screen', 17.6, -7, 4.4, 0.2, 2.5), s('vent', 15.4, -13.4, 1.2, 1.2, 1.25), s('cargo', 24.6, -13.6, 1.2, 1.2, 1.2, { r: 0.12 }), s('screen', 12.6, -23.6, 0.2, 4.2, 2.5), s('screen', 26.7, 12.6, 1.8, 0.2, 2.5), s('acbox', 25.9, 26.4, 1.1, 1.1, 1.2), s('acbox', 5.2, 26.9, 1.6, 0.9, 1.1), s('walkover', 9.6, -11.3, 5, 1.7, 0.4),
  s('courier', 8.9, 13.35, 0.62, 0.42, 0.4, { label: 'MUJIN AUTO-RAIL', r: 0.12 }), s('courier', -9.4, 14.7, 0.62, 0.42, 0.4, { label: 'KESTREL POINT HOSPITAL', r: 0.6 }),
];
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw]) => ({ x, y: 0, z, yaw }));
export const RISE_MAP = {
  id: 'rise', name: 'Rise', halfX: 31, halfZ: 31, side: 'z' as const, home: 4, ground, fall: -6,
  solids: [...edge, ...ward, ...suite, ...pad, ...yard, ...rooftop],
  spawns: at([[-16.4, -23.6, PI], [-7, -20.6, PI], [-21.8, -18, PI], [-1.2, -23.4, PI], [15.8, 21, 0], [11.6, 23.4, 0], [6.6, 17.4, 0], [20.4, 17.6, 0],
    [-20.6, -25, PI], [1.8, -16.4, -PI / 2], [-24, -12.8, PI], [10.4, -26, PI], [26.4, -25, PI], [26.6, -9.4, PI], [26.6, 11.2, 0], [26.4, 23.4, 0], [4.2, 24, 0], [-0.2, 18.4, 0], [-12.2, 26.6, 0], [-22, 21.8, PI / 2], [-26.8, 8, PI], [-26.8, -6, PI], [8, 10, 0], [21, 10.4, 0], [14, -8, PI]]),
  targets: [[-8.2, 1, -PI / 2], [-14, -11, PI], [16.5, -8, PI / 2], [-7.5, 15.5, -2], [-11.4, -16.6, 0], [16, 16, 0], [21.6, -15.6, PI / 2]].map(([x, z, yaw]): TargetSpot => ({ x, y: 0, z, yaw })),
};
