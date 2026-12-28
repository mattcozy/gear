// Junction, 58 x 37 m, from Matt's picture: a crescent of locked houses, a road that ends in a turning circle, and two railway tracks straight across it at nine degrees.
// Team 0's brick house and the bar lie north-west of the line, the pizzeria and team 1's terracotta house south-east of it, so each end is the other turned half round.
// Kept simple on purpose: three lanes, and twelve pieces of cover outdoors (COVER below). Sightlines are cut by buildings, the rail cars and the two crew trucks, not by props.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

export const HX = 29.2, HZ = 20, STOREY = 3, SLAB = 0.2, D = 2.3;
/** the railway's own frame: u along the line, v across it. Track middles at v = ±TRACK */
export const TILT = (9 * Math.PI) / 180, TRACK = 3.5, DECK = 0.9;
const cs = Math.cos(TILT), sn = Math.sin(TILT);
export const line = (u: number, v: number): [number, number] => [u * cs + v * sn, -u * sn + v * cs];
export const alongLine = (x: number, z: number): [number, number] => [x * cs - z * sn, x * sn + z * cs];
/** the rail cars: ends along u, side doors, outside width, floor and ceiling */
export const SILVER = { u0: -9.5, u1: 7.5, v: -TRACK, doors: [[-6.7, -5.2], [2.1, 3.6]], cab: 5.5, top: 3.55, in: 3.2 } as const;
export const RUST = { u0: -7.5, u1: 9, v: TRACK, doors: [[-0.6, 1.9]], top: 3.75, in: 3.4 } as const;
export const CAR_W = 3;

export type Box = readonly [x0: number, x1: number, z0: number, z1: number];
export const HOUSE0: Box = [-26.2, -18.6, -14, -6.6], GARAGE: Box = [-25.6, -21.2, -4.9, -1.4], BAR: Box = [-14.9, -6.9, -14, -6.5];
export const HOUSE1: Box = [18.6, 26.2, 6.6, 14], STORE1: Box = [21.2, 25.6, 1.4, 4.9], PIZZA: Box = [6.9, 14.9, 6.5, 14];
/** the kerb of the turning circle, and the road that leaves it to the south */
export const CIRCLE = 12.4, ROAD: [number, number] = [-10.4, -2.4];
/** where the gardens begin: nobody gets past these lines */
export const TOP: [number, number][] = [[-HX, -16.4], [-19, -17.4], [-14, -18.5], [-8.4, -18.6], [-2.6, -18.9], [3, -18.9], [8.6, -18.4], [14.2, -17.6], [22, -16.5], [HX, -16.2]];
export const LOW: [number, number][] = [[HX, 16.4], [19, 17.4], [14, 18.5], [7, 18.5], [1, 17.9], [-1.6, 17.2], [-11.4, 17.2], [-14, 17], [-22, 16.5], [-HX, 16.2]];

export const S = (x0: number, x1: number, z0: number, z1: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind, ...o });
const on = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
const T = 0.15;
export type Hole = readonly [from: number, to: number];
const run = (a: number, b: number, holes: readonly Hole[], put: (a: number, b: number, o?: Partial<Solid>) => Solid, base: number): Solid[] => { const res: Solid[] = []; let at = a; for (const [f, t] of holes) { if (f - at > 0.01) res.push(put(at, f)); res.push(put(f, t, { b: base + D, kind: 'lintel' })); at = t; } if (b - at > 0.01) res.push(put(at, b)); return res; };
const alongX = (z: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number, base = 0) => run(a, b, holes, (p, q, o) => S(p, q, z - T, z + T, h, kind, { b: base || undefined, ...o }), base);
const alongZ = (x: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number, base = 0) => run(a, b, holes, (p, q, o) => S(x - T, x + T, p, q, h, kind, { b: base || undefined, ...o }), base);
/** nobody stands up here */
const lid = (b: Box, y: number): Solid => S(b[0] - 0.4, b[1] + 0.4, b[2] - 0.4, b[3] + 0.4, 16, 'edge', { b: y, soft: true });
/** fills a pocket too narrow to walk in */
const fill = (x0: number, x1: number, z0: number, z1: number, h = 2.4): Solid => S(x0, x1, z0, z1, h, 'edge', { soft: true });
/** turn a list half round, for the parts both ends share */
const flip = (l: Solid[]): Solid[] => l.map((s) => ({ ...s, x: -s.x, z: -s.z }));
const railed = (l: Solid[]): Solid[] => l.map((s) => { const [x, z] = line(s.x, s.z); return { ...s, x, z, r: TILT + (s.r ?? 0) }; });
/** eleven risers to the storey above: ten boxes, the eleventh is the floor. (x, z) is the middle of the low edge */
export const RISERS = 11, TREAD = 0.32;
const stair = (x: number, z: number, dx: number, dz: number, width: number, kind: string): Solid[] => Array.from({ length: RISERS - 1 }, (_, i) => { const t = TREAD * (i + 0.5); return { x: x + dx * t, z: z + dz * t, w: dx ? TREAD : width, d: dz ? TREAD : width, h: (STOREY * (i + 1)) / RISERS, kind }; });

/* ---------- the two homes, written for team 0 and turned round for team 1 ---------- */
export const HD = { east: [-9.4, -7.9], west: [-11.4, -9.9], south: [-24.8, -23.3], mid: [-10.5, -8.7], garage: [-4.4, -2], side: [-24.8, -23.4] } as const, PART = -22.6;
const home: Solid[] = [
  ...alongX(HOUSE0[2] + T, HOUSE0[0], HOUSE0[1], [], 'hwall', 2.9), ...alongX(HOUSE0[3] - T, HOUSE0[0], HOUSE0[1], [HD.south], 'hwall', 2.9), ...alongZ(HOUSE0[0] + T, HOUSE0[2] + 2 * T, HOUSE0[3] - 2 * T, [HD.west], 'hwall', 2.9), ...alongZ(HOUSE0[1] - T, HOUSE0[2] + 2 * T, HOUSE0[3] - 2 * T, [HD.east], 'hwall', 2.9), ...alongZ(PART, HOUSE0[2] + 2 * T, HOUSE0[3] - 2 * T, [HD.mid], 'iwall', 2.8),
  S(HOUSE0[0], HOUSE0[1], HOUSE0[2], HOUSE0[3], 7.2, 'upper', { b: 2.8 }), lid(HOUSE0, 5),
  ...alongX(GARAGE[2] + T, GARAGE[0], GARAGE[1], [HD.side], 'gwall', 2.8), ...alongX(GARAGE[3] - T, GARAGE[0], GARAGE[1], [], 'gwall', 2.8), ...alongZ(GARAGE[0] + T, GARAGE[2] + 2 * T, GARAGE[3] - 2 * T, [], 'gwall', 2.8), ...alongZ(GARAGE[1] - T, GARAGE[2] + 2 * T, GARAGE[3] - 2 * T, [HD.garage], 'gwall', 2.8),
  S(GARAGE[0], GARAGE[1], GARAGE[2], GARAGE[3], 3.6, 'groof', { b: 2.7 }), lid(GARAGE, 3.6),
  // the strip north of the house is hedge, so the way to the crescent is up the drive
  S(-HX, -18.8, -17.3, HOUSE0[2], 1.9, 'hedge'), S(-HX, -18.8, -17.3, HOUSE0[2], 16, 'edge', { b: 1.9, soft: true }),
];
/** everything stands against a wall, so every room is crossed in a straight line */
const inHome: Solid[] = [on(-25.5, -13.1, 0.7, 1.2, 1.9, 'fridge'), on(-24, -13.4, 2.3, 0.64, 0.92, 'kitchen'), on(-20.7, -13.25, 2.2, 0.9, 0.85, 'sofa'), on(-23.6, -1.99, 3, 0.55, 0.95, 'workbench')];

/* ---------- Nolan's and Bella Pizza: ground floor, inside stair, outside stair, one room or terrace above ---------- */
/** stair well, and doors as from/to: written for the bar, the pizzeria is the same turned round */
export const WELL: Box = [-11.92, -8.4, -13.7, -12.4], BD = { north: [-14.4, -13], south: [-13.6, -12.1], east: [-10.5, -9], up: [-12.2, -10.8] } as const;
export const FIRE = { x: -15.52, w: 1.24, z0: -7.2, z1: -10.72, end: -12.4 };
/** openings you can shoot through: along the south wall, along the east wall. Sill and head above the upper floor */
export const VIEW = { south: [[-13.8, -12.3], [-10.4, -8.9]], east: [[-11.6, -10.3], [-8.9, -7.6]], sill: 1, head: 2.2 } as const;
const [bx0, bx1, bz0, bz1] = BAR, W = WELL;
const slab = (x0: number, x1: number, z0: number, z1: number) => S(x0, x1, z0, z1, STOREY, 'slab', { b: STOREY - SLAB });
const shell: Solid[] = [
  ...alongX(bz0 + T, bx0, bx1, [BD.north], 'bwall', STOREY - SLAB), ...alongX(bz1 - T, bx0, bx1, [BD.south], 'bwall', STOREY - SLAB), ...alongZ(bx1 - T, bz0 + 2 * T, bz1 - 2 * T, [BD.east], 'bwall', STOREY - SLAB), ...alongZ(bx0 + T, bz0 + 2 * T, bz1 - 2 * T, [], 'bwall', STOREY - SLAB),
  slab(bx0, bx1, W[3], bz1), slab(bx0, W[0], bz0, W[3]), slab(W[1], bx1, bz0, W[3]), slab(W[0], W[1], bz0, W[2]),
  ...stair(W[1], (W[2] + W[3]) / 2, -1, 0, W[3] - W[2], 'stair'), S(W[0], W[1] + 0.1, W[3], W[3] + 0.08, STOREY + 1, 'rail', { b: STOREY, soft: true }), S(W[1], W[1] + 0.08, W[2], W[3], STOREY + 1, 'rail', { b: STOREY, soft: true }),
  ...stair(FIRE.x, FIRE.z0, 0, -1, FIRE.w, 'fire'), S(FIRE.x - 0.62, FIRE.x + 0.62, FIRE.end, FIRE.z1, STOREY, 'landing', { b: STOREY - 0.15 }), S(FIRE.x - 0.68, FIRE.x - 0.6, FIRE.end, FIRE.z1, STOREY + 1.05, 'rail', { b: STOREY, soft: true }), S(FIRE.x - 0.62, FIRE.x + 0.62, FIRE.end - 0.06, FIRE.end + 0.02, STOREY + 1.05, 'rail', { b: STOREY, soft: true }),
];
const Y = STOREY, UP = 6;
const holed = (list: readonly Hole[], a: number, b: number, put: (a: number, b: number, o: Partial<Solid>) => Solid): Solid[] => { const out: Solid[] = []; let at = a; for (const [f, t] of list) { out.push(put(at, f, { b: Y, h: UP }), put(f, t, { b: Y, h: Y + VIEW.sill }), put(f, t, { b: Y + VIEW.head, h: UP }), put(f, t, { b: Y + VIEW.sill, h: Y + VIEW.head, soft: true, kind: 'opening' })); at = t; } out.push(put(at, b, { b: Y, h: UP })); return out; };
const bar: Solid[] = [
  ...shell, ...alongX(bz0 + T, bx0, bx1, [], 'bwall2', UP, Y), ...alongZ(bx0 + T, bz0 + 2 * T, bz1 - 2 * T, [BD.up], 'bwall2', UP, Y),
  ...holed(VIEW.south, bx0, bx1, (a, b, o) => S(a, b, bz1 - 2 * T, bz1, UP, 'bwall2', o)), ...holed(VIEW.east, bz0 + 2 * T, bz1 - 2 * T, (a, b, o) => S(bx1 - 2 * T, bx1, a, b, UP, 'bwall2', o)),
  S(bx0, bx1, bz0, bz1, UP + 0.3, 'broof', { b: UP - 0.2 }), S(bx0, bx1, bz0, bz1, UP + 1, 'parapet', { b: UP + 0.3 }), S(bx0 - 1.5, bx1 + 0.3, bz0 - 0.3, bz1 + 0.3, 16, 'edge', { b: UP + 0.1, soft: true }),
  S(-12.7, -8.6, -11.8, -11.1, 1.1, 'counter'), S(-12.7, W[1], -12.4, -12.05, 2.2, 'backbar'), fill(-12.7, -8.6, -12.05, -11.8), on(-10.3, -8, 2.3, 1.25, 0.86, 'pool'),
];
const pizza: Solid[] = [
  ...flip(shell),
  // the terrace: a high kitchen wall to the south and east, a low one with a rail to the west and north
  S(6.9, 14.9, 13.7, 14, 5.7, 'twall', { b: Y }), ...alongZ(14.75, 6.5, 13.7, [[-BD.up[1], -BD.up[0]]], 'twall', 5.7, Y), S(6.9, 7.2, 6.5, 13.7, Y + 1, 'tlow', { b: Y }), S(7.2, 14.6, 6.5, 6.8, Y + 1, 'tlow', { b: Y }),
  S(6.5, 16.5, 6.1, 14.4, 16, 'edge', { b: 5.9, soft: true }), S(14.6, 16.5, 6.1, 14.4, 16, 'edge', { b: 5.6, soft: true }),
  S(8.6, 12.7, 11.1, 11.8, 1.1, 'pcounter'), S(8.4, 12.7, 12.05, 12.4, 2.2, 'pback'), fill(8.6, 12.7, 11.8, 12.05),
  { ...on(13.7, 7.75, 1.7, 1.7, 0, 'oven'), b: Y, h: Y + 1.9 }, { ...on(8.3, 12.6, 0.8, 1.5, 0, 'ttable'), b: Y, h: Y + 0.78 },
];

/* ---------- the railway ---------- */
const car = (c: typeof SILVER | typeof RUST, kind: string): Solid[] => {
  const v0 = c.v - CAR_W / 2, v1 = c.v + CAR_W / 2, side = (v: number) => run(c.u0, c.u1, c.doors, (p, q, o) => S(p, q, v - 0.06, v + 0.06, c.in, kind, o ? { b: DECK + 2.15, kind: 'cartop' } : { b: DECK }), DECK);
  return [S(c.u0, c.u1, v0, v1, DECK, kind + 'deck'), ...side(v0 + 0.06), ...side(v1 - 0.06), ...[c.u0, c.u1].map((u, i) => S(u - (i ? 0.12 : 0), u + (i ? 0 : 0.12), v0 + 0.12, v1 - 0.12, c.in, kind, { b: DECK })), S(c.u0, c.u1, v0, v1, c.top, kind + 'roof', { b: c.in }), S(c.u0 - 0.2, c.u1 + 0.2, v0 - 0.2, v1 + 0.2, 16, 'edge', { b: c.top, soft: true }),
    // steps up to every door, both sides
    ...c.doors.flatMap(([a, b]) => [-1, 1].flatMap((s) => [0, 1].map((i) => { const near = s < 0 ? v0 - 0.36 * (2 - i) : v1 + 0.36 * (1 - i); return S(a + 0.05, b - 0.05, near, near + 0.36, 0.3 * (i + 1), 'carstep'); })))];
};
const V0 = SILVER.v, V1 = RUST.v;
const railway: Solid[] = railed([
  ...car(SILVER, 'silver'), S(SILVER.cab, SILVER.u1 - 0.12, V0 - 1.38, V0 + 1.38, SILVER.in, 'control', { b: DECK }), ...[[-8.4, -1], [-3.1, -1], [-0.1, -1], [-8.4, 1], [-3.1, 1], [-0.1, 1]].map(([u, s]) => S(u - 0.75, u + 0.75, V0 + s * 1.13 - 0.25, V0 + s * 1.13 + 0.25, DECK + 0.46, 'seat', { b: DECK })),
  ...car(RUST, 'rust'), on(-6.4, V1 - 0.6, 1.5, 1.3, 0, 'cargo', { b: DECK, h: DECK + 1.3 }), on(7.8, V1 + 0.5, 1.7, 1.5, 0, 'cargo', { b: DECK, h: DECK + 1.5 }),
  // no room to crouch on top of the tall loads
  S(-7.38, -5.6, V1 - 1.4, V1 + 0.1, RUST.in, 'edge', { b: DECK + 1.3, soft: true }), S(6.9, 8.88, V1 - 0.3, V1 + 1.4, RUST.in, 'edge', { b: DECK + 1.5, soft: true }),
]);

/* ---------- outdoors ---------- */
/** the gates the line leaves by: from/to along z, left then right */
export const GATEWAY = [[-0.2, 9.8], [-9.8, 0.2]] as const;
const yard: Solid[] = [
  S(-HX, -HX + 0.2, ...GATEWAY[0], 2.4, 'railgate'), S(HX - 0.2, HX, ...GATEWAY[1], 2.4, 'railgate'),
  // Nolan's garden wall and Bella Pizza's yard wall run from the building to the rail car beside it, so the only ways past are the three lanes
  S(-8.65, -8.4, -6.5, -3.5, 2.4, 'gardenwall'), S(8.4, 8.65, 3.5, 6.5, 2.4, 'gardenwall'), S(-9.4, -7.9, -6.5, -3.4, 16, 'edge', { b: 2.4, soft: true }), S(7.9, 9.4, 3.4, 6.5, 16, 'edge', { b: 2.4, soft: true }),
  // the barricade across the road is the edge of the map; the shed and the signal hut each close the end of a lane and hide the yard behind it
  S(ROAD[0], -2.2, 15.9, 17.2, 1.3, 'barricade'),
  S(-21.95, -19.25, 13, 16.6, 2.4, 'shed'), S(-22.3, -18.9, 12.7, 17, 16, 'edge', { b: 2.4, soft: true }), S(19.25, 21.95, -16.6, -13, 3, 'hut'), S(18.9, 22.3, -17, -12.7, 16, 'edge', { b: 3, soft: true }),
];
/** every piece of loose cover outdoors, and why it is there. Nothing else stands in the open */
export const COVER: Solid[] = [
  // each home yard: a tall hedge by the house that shuts the view into the spawn, and a longer one across the far yard that ends the view down the side lane
  S(-19.7, -19.1, -6.5, -4.5, 2, 'tallhedge'), S(-25.8, -25, 9.2, 13.2, 2, 'tallhedge'), S(19.1, 19.7, 4.5, 6.5, 2, 'tallhedge'), S(25, 25.8, -13.2, -9.2, 2, 'tallhedge'),
  // each side lane: a planter and a sandbag wall on the kerb, open road on both sides of them
  on(-1.2, -12.6, 3, 0.8, 0.95, 'planter'), on(9.2, -12.4, 2.6, 0.8, 1, 'sandbags', { r: 0.2 }), on(-9.2, 10.4, 3, 0.8, 0.95, 'planter'), on(1.2, 11.8, 2.6, 0.8, 1, 'sandbags', { r: 0.2 }),
  // the middle: a repair crew's truck stopped across the line at either end of the two rail cars, so nobody sees right through between them
  ...railed([on(-16.3, 0.5, 6.4, 2.7, 2.9, 'works', { r: Math.PI / 2 }), on(14.6, -0.5, 6.4, 2.7, 2.9, 'works', { r: Math.PI / 2 })]),
  // a table outside each of the two places, for the way between middle and side
  on(-17.4, -4.7, 1.7, 1.5, 0.78, 'picnic'), on(5.1, 8.2, 1.7, 1.7, 0.76, 'parasol'),
];
const overTrucks = railed([[-16.3, 0.5], [14.6, -0.5]].map(([u, v]) => S(u - 1.6, u + 1.6, v - 3.45, v + 3.45, 16, 'edge', { b: 2.9, soft: true })));
/** the boundary: what you see is a fence, what stops you goes all the way up */
const wall = (pts: [number, number][]): Solid[] => pts.slice(1).map((q, i): Solid => { const p = pts[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, w: L + 0.5, d: 0.3, h: 16, r: -Math.atan2(q[1] - p[1], q[0] - p[0]), kind: 'edge', soft: true }; });
/** houses beyond the fences: x, z of the middle, turn (front faces +z before turning), width, depth, colour, style. Two storeys unless `low` */
export interface Lot { x: number; z: number; r: number; w: number; d: number; h: number; col: string; style: number }
export const LOTS: Lot[] = [
  { x: -21.6, z: -23.4, r: 0.06, w: 8.6, d: 6.6, h: 5.6, col: '#b9bcb8', style: 0 }, { x: -10.6, z: -25.2, r: 0.2, w: 8, d: 6.8, h: 5.6, col: '#c3c0b2', style: 1 }, { x: 0.2, z: -26.4, r: 0, w: 8.8, d: 6.8, h: 5.6, col: '#a9b3b6', style: 2 }, { x: 11, z: -25.2, r: -0.2, w: 8, d: 6.6, h: 5.6, col: '#c2bca6', style: 0 }, { x: 22, z: -23.2, r: -0.06, w: 8.2, d: 6.6, h: 5.6, col: '#b08f84', style: 1 },
  { x: -25.4, z: 23.2, r: Math.PI, w: 8.2, d: 6.6, h: 5.6, col: '#8f6b70', style: 2 }, { x: -16, z: 23.6, r: Math.PI - 0.05, w: 7.8, d: 6.6, h: 5.6, col: '#bfc0ba', style: 0 }, { x: 4.6, z: 24.4, r: Math.PI, w: 8.4, d: 6.6, h: 5.6, col: '#b6bab7', style: 1 }, { x: 14.6, z: 24, r: Math.PI + 0.05, w: 8, d: 6.6, h: 5.6, col: '#a99a70', style: 0 }, { x: 24.6, z: 23.4, r: Math.PI, w: 8, d: 6.6, h: 5.6, col: '#a7b0a4', style: 2 },
];
const edges: Solid[] = [
  // no GEAR lifts anyone high enough to look down on both ends
  S(-HX, HX, -HZ, HZ, 16, 'edge', { b: 7.4, soft: true }),
  ...wall(TOP), ...wall(LOW), S(-HX - 0.4, -HX, -17, 17, 16, 'edge', { soft: true }), S(HX, HX + 0.4, -17, 17, 16, 'edge', { soft: true }),
  ...LOTS.map((l): Solid => ({ x: l.x, z: l.z, w: l.w, d: l.d, h: l.h, r: l.r, kind: 'lot' })),
];

const at = (x: number, z: number, yaw: number, y = 0): Spawn => ({ x, y, z, yaw }), E = -Math.PI / 2, WE = Math.PI / 2, SO = Math.PI;
export const JUNCTION_RAW = {
  id: 'junction', name: 'Junction', halfX: HX, halfZ: HZ, side: 'x' as const, home: 5, solids: [...home, ...inHome, ...flip([...home, ...inHome]), ...bar, ...pizza, ...railway, ...yard, ...COVER, ...overTrucks, ...edges],
  spawns: [
    at(-27.7, -11, E), at(-27.7, -8.4, E), at(-27, -5.4, E), at(-24.6, -11.6, E), at(-27.4, -4, E),
    at(27.7, 11, WE), at(27.7, 8.4, WE), at(27, 5.4, WE), at(24.6, 11.6, WE), at(27.4, 4, WE),
    at(-20.8, -11.4, E), at(20.8, 11.4, WE), at(-25.6, 15.2, E), at(-28.2, 15.6, E), at(25.6, -15.3, WE), at(28.2, -15.6, WE), at(-24.2, 12.6, E), at(24.2, -12.6, WE),
    at(-13.9, -12.4, SO), at(13.9, 12.4, 0), at(-17, -15.8, E), at(17, 15.8, WE),
  ] as Spawn[],
  targets: [[-17.8, -8.6, WE], [-11.6, -10, 0], [-11.6, -10.4, 0, Y], [-6, -11.6, 0], [2.6, -11.6, 0], [14.5, -11.4, 0], [18.6, -9.6, 0], [...line(-4, 0), WE], [...line(-3.2, V0), WE, DECK], [...line(0.6, V1), 0, DECK], [11.4, 9.6, SO], [11, 9.8, SO, Y], [4.4, 11.3, SO], [-5.4, 9.4, SO], [-16.6, 14, SO]].map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw })) as TargetSpot[],
};
