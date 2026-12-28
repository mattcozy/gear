// Last Call, 60 x 38 m, from Matt's floor plan: a small city station with The Rusty Tap on its right and Bella Pizza on its left, and a yard open to the sky between them.
// The two wings are the same shape turned half round (bar high on the map, pizzeria low), so each end has the same walk. The yard is not: a passenger car lines up with the bar's top door, a boxcar stands across the turntable.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

export const HX = 30.2, HZ = 19.2, ROOM = 3.4, D = 2.4, YARD = 9, TALL = 7.4;
export type Box = readonly [x0: number, x1: number, z0: number, z1: number];
export const BAR: Box = [9, 30, -15, 5], PIZZA: Box = [-30, -9, -5, 15];
/** doors, from/to. The pizzeria's are the same turned half round */
export const DOORS = { top: [-13.2, -10.8], low: [1.2, 3.6], store: [-12.5, -10.6], back: [27.1, 28.7], wc: [1.8, 3.6], street: [-1.5, 1.5] } as const;
/** the bar's rooms: the storage's west wall and south wall, the toilets' west wall and north wall, and the screen that hides the street door */
export const ROOMS = { store: 25, storeS: -9, wc: 24.5, wcN: 0.8, wcOpen: 26, screen: [-6.2, -0.8] } as const;
/** the island bar (and, turned round, the kitchen): outside edge, how deep the counter is, the flaps at both ends, the tall middle */
export const ISLAND: Box = [13.2, 20.9, -9.3, -3.7], COUNTER = 0.75, FLAP = [-7.2, -5.8] as const, CORE: Box = [15.3, 18.8, -7.2, -5.8], COUNTER_H = 1.1;
/** timber posts that stand on the counter and carry the ceiling. The two in the middle also end the longest view on the map */
export const POSTS: [number, number][] = [[13.5, -9], [17.05, -9], [20.6, -9], [13.5, -4], [17.05, -4], [20.6, -4]];
/** the kitchen's outside edge, the oven at its west end, where the counters begin, and what holds the shelf over them */
export const KITCHEN: Box = [-21.2, -13.2, 3.7, 9.3], OVEN: Box = [-21.2, -17.9, 4.7, 8.3], PASS = -16.5, KPOSTS: [number, number][] = [[-16.3, 4], [-13.5, 4], [-13.5, 9], [-16.3, 9]];
/** the passenger car, along z */
export const DECK = 0.9, CAR = { x: 3.7, w: 3, z0: -15.7, z1: -3.3, doors: [[-13, -11], [-7.2, -5.4]], in: 3.2, top: 3.75 } as const;
/** the turntable, and the boxcar across it */
export const TABLE = { x: -0.5, z: 4.5, r: 6.2, turn: (38 * Math.PI) / 180 }, FREIGHT = { l: 10, w: 3, door: 1.6, in: 3.2, top: 3.6 } as const;
/** the billboard: catwalk, the picture's own thickness, the ladder and the open end you drop from */
export const WALKWAY = { x0: -8.2, x1: -1.4, z0: -17.2, z1: -15.2, y: 4.5, rail: 1.05, drop: [-16.9, -15.6] } as const, LADDER = { x: -7.3, w: 0.56 } as const, LEGS: [number, number][] = [[-7.95, -17], [-1.65, -17], [-7.95, -15.4], [-1.65, -15.4]];
/** the billboard's face, tall enough to see over the boxcar from the south gate */
export const PICTURE = { y0: 5.2, top: 11.8, x0: -8.2, x1: -1.4 } as const;
/** gates the two tracks leave by, from/to along x */
export const GATE_N = [1.8, 5.6] as const, GATE_S = [-2.5, 1.5] as const;
const cs = Math.cos(TABLE.turn), sn = Math.sin(TABLE.turn);
/** a place on the turntable: u along the boxcar, v across it */
export const onTable = (u: number, v: number): [number, number] => [TABLE.x + u * cs + v * sn, TABLE.z - u * sn + v * cs];

export const S = (x0: number, x1: number, z0: number, z1: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind, ...o });
const on = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
const T = 0.15;
type Hole = readonly [from: number, to: number];
const run = (a: number, b: number, holes: readonly Hole[], put: (a: number, b: number, o?: Partial<Solid>) => Solid): Solid[] => { const res: Solid[] = []; let at = a; for (const [f, t] of holes) { if (f - at > 0.01) res.push(put(at, f)); res.push(put(f, t, { b: D, kind: 'lintel' })); at = t; } if (b - at > 0.01) res.push(put(at, b)); return res; };
const alongX = (z: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number) => run(a, b, holes, (p, q, o) => S(p, q, z - T, z + T, h, kind, o));
const alongZ = (x: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number) => run(a, b, holes, (p, q, o) => S(x - T, x + T, p, q, h, kind, o));
/** nobody stands up here */
const lid = (x0: number, x1: number, z0: number, z1: number, y: number, o: Partial<Solid> = {}): Solid => S(x0, x1, z0, z1, 16, 'edge', { b: y, soft: true, ...o });
/** turn a list half round, for the parts both wings share */
const flip = (l: Solid[]): Solid[] => l.map((s) => ({ ...s, x: -s.x, z: -s.z }));

/* ---------- a wing, written for the bar ---------- */
const [bx0, bx1, bz0, bz1] = BAR, R = ROOMS, H = ROOM;
const wing: Solid[] = [
  ...alongX(bz0, bx0 + T, bx1 + T, [], 'wall', H), ...alongX(bz1, bx0 + T, bx1 + T, [], 'wall', H), ...alongZ(bx1, bz0 + T, bz1 - T, [], 'wall', H), ...alongZ(bx0, bz0 - T, bz1 + T, [DOORS.top, DOORS.low], 'front', H),
  ...alongZ(R.store, bz0 + T, R.storeS + T, [DOORS.store], 'iwall', H), ...alongX(R.storeS, R.store + T, bx1 - T, [DOORS.back], 'iwall', H),
  ...alongZ(R.wc, R.wcN - T, bz1 - T, [DOORS.wc], 'iwall', H), S(R.wc + T, R.wcOpen, R.wcN - T, R.wcN + T, H, 'iwall'), S(R.wc - T, R.wc + T, ...R.screen, H, 'screen'),
  // the storeys above: a ceiling to look at and a building nobody gets into
  S(bx0 - T, bx1 + T, bz0 - T, bz1 + T, H + 0.4, 'ceiling', { b: H }), S(bx0 - T, bx1 + T, bz0 - T, bz1 + T, TALL, 'upper', { b: H + 0.4 }),
];
/** the counter you circle, open at both ends, and what stands in the middle of it up to the ceiling */
const island = (kind: string, core: string): Solid[] => { const [x0, x1, z0, z1] = ISLAND, c = COUNTER, h = COUNTER_H; return [S(x0, x1, z0, z0 + c, h, kind), S(x0, x1, z1 - c, z1, h, kind), ...[x0, x1 - c].flatMap((x) => [S(x, x + c, z0 + c, FLAP[0], h, kind), S(x, x + c, FLAP[1], z1 - c, h, kind)]), S(...CORE, H, core), ...POSTS.map(([x, z]) => on(x, z, 0.4, 0.4, H, 'post', { b: h }))]; };
const barIn: Solid[] = [...island('bar', 'backbar'), S(25.95, bx1 - T, 3.5, bz1 - T, H, 'stalls'), S(26.9, bx1 - T, -14.85, -13.75, 2, 'rack')];
/** Bella Pizza's kitchen: a great brick oven filling one end, and a run of counter round the other three sides. Nothing like the bar's long ring */
const [, kx1, kz0, kz1] = KITCHEN, kc = COUNTER, kh = COUNTER_H;
const kitchen: Solid[] = [S(...OVEN, H, 'oven'), S(PASS, kx1, kz0, kz0 + kc, kh, 'kitchen'), S(PASS, kx1, kz1 - kc, kz1, kh, 'kitchen'), S(kx1 - kc, kx1, kz0 + kc, kz1 - kc, kh, 'kitchen'), ...KPOSTS.map(([x, z]) => on(x, z, 0.3, 0.3, H, 'kpost', { b: kh }))];
const pizzaIn: Solid[] = [...kitchen, S(-bx1 + T, -26.9, 13.75, 14.85, 2, 'rack'), S(-bx1 + T, -28.3, -bz1 + T, -3.95, 1, 'coats')];

/** every piece of loose cover in the map: twelve, and why each is there */
export const COVER: Solid[] = [
  // the bar's low lane, its top lane, and the corner by the low door
  on(19, 1.3, 2.8, 1.5, 0.86, 'pool'), S(10.6, 12.6, bz0 + T, -14.1, 1.25, 'darts'), S(10.9, 13.6, 3.75, bz1 - T, 1.75, 'kegs'),
  // Bella Pizza: the order counter, and four booths down the wall
  S(-21.2, -17.7, -bz1 + T, -3.75, 1.1, 'order'), ...[-12.6, -14.9, -17.2, -19.5].map((x) => on(x, 14.05, 1.1, 1.6, 0.76, 'booth')),
  // the yard: a parcel trolley before the gate, the turntable's own control box, and what the boxcar still carries
  on(1.9, 15.6, 2.6, 1.1, 1.3, 'trolley'), on(-5.9, -0.5, 1, 0.8, 1.95, 'control', { r: 0.5 }), { ...on(0, 0, 1.6, 1.3, DECK + 1.3, 'cargo', { b: DECK, r: TABLE.turn }), ...(([x, z]) => ({ x, z }))(onTable(-2.95, -0.72)) },
];
const seats: Solid[] = [-11.45, -13.75, -16.05, -18.35, -20.65].map((x) => [S(x - 0.5, x + 0.5, 13.25, 14.85, 0.46, 'bench'), S(x - 0.07, x + 0.07, 13.25, 14.85, 1.2, 'benchback')]).flat();

/* ---------- the passenger car and the boxcar ---------- */
const side = (a: number, b: number, doors: readonly Hole[], y: number, kind: string, put: (p: number, q: number) => Solid): Solid[] => { const out: Solid[] = []; let at = a; for (const [f, t] of doors) { out.push({ ...put(at, f), b: DECK, h: y, kind }, { ...put(f, t), b: DECK + 2.15, h: y, kind: 'cartop' }); at = t; } out.push({ ...put(at, b), b: DECK, h: y, kind }); return out; };
const C = CAR, cx0 = C.x - C.w / 2, cx1 = C.x + C.w / 2;
const car: Solid[] = [
  S(cx0, cx1, C.z0, C.z1, DECK, 'cardeck'), ...side(C.z0, C.z1, C.doors, C.in, 'car', (p, q) => S(cx0, cx0 + 0.12, p, q, 0, '')), ...side(C.z0, C.z1, C.doors, C.in, 'car', (p, q) => S(cx1 - 0.12, cx1, p, q, 0, '')),
  S(cx0 + 0.12, cx1 - 0.12, C.z0, C.z0 + 0.12, C.in, 'car', { b: DECK }), S(cx0 + 0.12, cx1 - 0.12, C.z1 - 0.12, C.z1, C.in, 'car', { b: DECK }), S(cx0, cx1, C.z0, C.z1, C.top, 'carroof', { b: C.in }), lid(cx0 - 0.1, cx1 + 0.1, C.z0 - 0.1, C.z1 + 0.1, C.top),
  ...C.doors.flatMap(([a, b]) => [-1, 1].flatMap((s) => [0, 1].map((i) => { const near = s < 0 ? cx0 - 0.36 * (2 - i) : cx1 + 0.36 * (1 - i); return S(near, near + 0.36, a + 0.05, b - 0.05, s < 0 ? 0.3 * (i + 1) : 0.3 * (i + 1), 'carstep'); }))),
  // seats along both sides between the doors
  ...[-1, 1].map((s) => on(C.x + s * 1.1, -9.1, 0.55, 3.2, DECK + 0.46, 'seat', { b: DECK })),
];
const F = FREIGHT;
/** white machines racked across both ends of the boxcar */
export const RACKS = 3.9;
const freight: Solid[] = [
  // no room to crouch on top of the crate
  on(-2.95, -0.72, 1.6, 1.3, F.in, 'edge', { b: DECK + 1.3, soft: true }),
  ...[-1, 1].map((s) => S(s * (F.l / 2 + RACKS) / 2 - (F.l / 2 - RACKS) / 2, s * (F.l / 2 + RACKS) / 2 + (F.l / 2 - RACKS) / 2, -F.w / 2 + 0.12, F.w / 2 - 0.12, F.in, 'machine', { b: DECK })),
  S(-F.l / 2, F.l / 2, -F.w / 2, F.w / 2, DECK, 'boxdeck'), ...[-1, 1].flatMap((s) => side(-F.l / 2, F.l / 2, [[-F.door, F.door]], F.in, 'box', (p, q) => S(p, q, s * (F.w / 2 - 0.06) - 0.06, s * (F.w / 2 - 0.06) + 0.06, 0, ''))), ...[-1, 1].map((s) => S(s * (F.l / 2 - 0.06) - 0.06, s * (F.l / 2 - 0.06) + 0.06, -F.w / 2 + 0.12, F.w / 2 - 0.12, F.in, 'box', { b: DECK })),
  S(-F.l / 2, F.l / 2, -F.w / 2, F.w / 2, F.top, 'boxroof', { b: F.in }), lid(-F.l / 2 - 0.1, F.l / 2 + 0.1, -F.w / 2 - 0.1, F.w / 2 + 0.1, F.top), ...[-1, 1].flatMap((s) => [0, 1].map((i) => S(-F.door + 0.05, F.door - 0.05, s * (F.w / 2 + 0.18 + 0.36 * (1 - i)) - 0.18, s * (F.w / 2 + 0.18 + 0.36 * (1 - i)) + 0.18, 0.3 * (i + 1), 'boxstep'))),
].map((s) => { const [x, z] = onTable(s.x, s.z); return { ...s, x, z, r: TABLE.turn }; });
const W = WALKWAY, Y = W.y, RAIL = Y + W.rail, L = LADDER;
const billboard: Solid[] = [
  S(W.x0, W.x1, W.z0, W.z1, Y, 'catwalk', { b: Y - 0.12 }), S(W.x0, W.x1, W.z0 - 0.25, W.z0 + 0.05, PICTURE.top, 'picture', { b: Y - 0.12 }), ...LEGS.map(([x, z]) => on(x, z, 0.3, 0.3, Y - 0.12, 'leg')),
  S(W.x0, W.x0 + 0.06, W.z0, W.z1, RAIL, 'catrail', { b: Y, soft: true }), S(W.x0, L.x - 0.5, W.z1 - 0.06, W.z1, RAIL, 'catrail', { b: Y, soft: true }), S(L.x + 0.5, W.x1, W.z1 - 0.06, W.z1, RAIL, 'catrail', { b: Y, soft: true }), S(W.x1 - 0.06, W.x1, W.z0, W.drop[0], RAIL, 'catrail', { b: Y, soft: true }), S(W.x1 - 0.06, W.x1, W.drop[1], W.z1, RAIL, 'catrail', { b: Y, soft: true }),
  // its front faces the yard (+z)
  on(L.x, W.z1 + 0.05, L.w, 0.1, Y, 'ladder', { soft: true, climb: true }),
];
const N = -19, SO = 19, wallN = (a: number, b: number) => S(a, b, N - 0.2, N + T, TALL, 'city'), wallS = (a: number, b: number) => S(a, b, SO - T, SO + 0.2, TALL, 'city');
/** two lamp posts against the east wall: the old one, and the one that is replacing it */
export const POLES: [number, number][] = [[8.55, 9.4], [8.55, 13.2]];
const yard: Solid[] = [
  ...POLES.map(([x, z]) => on(x, z, 0.24, 0.24, 6, 'pole')),
  wallN(-YARD - 0.2, GATE_N[0]), wallN(GATE_N[1], YARD + 0.2), wallS(-YARD - 0.2, GATE_S[0]), wallS(GATE_S[1], YARD + 0.2),
  ...[[...GATE_N, N - 0.2, N + 0.05], [...GATE_S, SO - 0.05, SO + 0.2]].flatMap(([a, b, c, d]) => [S(a, b, c, d, 3.6, 'gate'), S(a, b, c, d, TALL, 'city', { b: 3.6 })]),
  S(-YARD - 0.2, -YARD + T, N, PIZZA[2] - T, TALL, 'city'), S(YARD - T, YARD + 0.2, N, BAR[2] - T, TALL, 'city'), S(YARD - T, YARD + 0.2, BAR[3] + T, SO, TALL, 'city'), S(-YARD - 0.2, -YARD + T, PIZZA[3] + T, SO, TALL, 'city'),
  // no GEAR lifts anyone over the billboard, or round behind it
  lid(-YARD, YARD, N, SO, 7.4), S(W.x0 - 0.8, W.x1 + 0.1, N, W.z0 - 0.25, 16, 'edge', { b: 3, soft: true }),
];

const at = (x: number, z: number, yaw: number, y = 0): Spawn => ({ x, y, z, yaw }), EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = 0, SOUTH = Math.PI;
const ends = (l: [number, number, number][]) => { const o = l.map(([x, z, a]) => at(x, z, a)); return [...o.map((s) => at(-s.x, -s.z, s.yaw + Math.PI)), ...o]; };
export const LASTCALL_RAW = {
  id: 'lastcall', name: 'Last Call', halfX: HX, halfZ: HZ, side: 'x' as const, home: 5,
  solids: [...wing, ...flip(wing), ...barIn, ...pizzaIn, ...COVER, ...seats, ...car, ...freight, ...billboard, ...yard],
  spawns: [
    ...ends([[28.6, -1.9, NORTH], [28.6, -3.7, WEST], [27, -2, NORTH], [27, -3.7, SOUTH], [25.5, -2.8, SOUTH]]),
    ...ends([[28, -9.75, NORTH], [26.2, -12.9, EAST], [25.5, -5.5, SOUTH], [26.6, 1.5, EAST],]),
    // beside each island, and inside the bar's
    at(-23, 7, SOUTH), at(-29, 13, EAST), at(21.5, -4.5, SOUTH), at(19.6, -6.5, WEST),
  ] as Spawn[],
  targets: [[12, -7, EAST], [22.8, -6, WEST], [15, -11.6, SOUTH], [17, -1.4, NORTH], [-12, 7, WEST], [-22.8, 6, EAST], [-15, 11.4, NORTH], [-17, 1.4, SOUTH], [3.7, -9, SOUTH, DECK], [...onTable(1.8, 0), WEST, DECK], [-4, -16.2, SOUTH, Y], [-5, -8, SOUTH], [6.8, 9, NORTH], [-3, 15.6, NORTH], [7, -4, SOUTH]].map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw })) as TargetSpot[],
};
