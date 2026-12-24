// Mujin Auto-Rail, 26 x 56 m: a park, a station, a concourse and a city plaza, one after the other. The park and the plaza stand 1.8 m up on slabs, so the
// station is genuinely below them while its floor stays at 0, where shots, machines and online play are cheapest.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

/** street level, the station ceiling, the top of a doorway */
export const P = 1.8, H = 4.2, D = 2.35;
export const HX = 13, HZ = 28;
/** where the parts begin: portal, station's south wall, concourse's south wall, the way out */
export const Z = { portal: -14.5, wall: 1, hall: 13, exit: 18.5 };
/** west to east edges of the pond, a metre at a time from z = -26.5 */
export const POND: [number, number][] = [[-9, -6.4], [-10, -5.4], [-10.6, -5], [-10.7, -5], [-10.4, -5.6], [-10, -6.2], [-10, -6.2], [-10.4, -5.6], [-10.6, -5], [-9.8, -5.4]];
export const POND_Z = -26.5;
/** the curved ramps: middle (mirrored), inner and outer edge */
export const RAMP = { x: 4.8, z: 21.3, r0: 2.1, r1: 4.5, n: 8 };
export const COURT = 4.7;
export const TRAIN = { x: 7.7, w: 3.1, z0: -10.2, z1: -0.8 };
export const TREES: [number, number][] = [[-11.9, -26.6], [-11.8, -22.4], [-11.9, -18.2], [-3.6, -26.4], [-3.5, -22], [-4, -17.4], [0.4, -25.7], [1, -21], [6.6, -26.4], [7.4, -22.6], [10.6, -25.2], [11.8, -21.6], [4.4, -20.2]];
export const PILLARS: [number, number][] = [[-3.6, -8], [3.6, -8], [-3.6, -5], [3.6, -5], [-3.6, -2], [3.6, -2]];
export const GATES = [-4, -2.4, -0.8, 0.8, 2.4, 4];
export const GATE_Z = 6.8;
/** light wells: over the platform and over the ticket gates */
export const WELLS = [{ x: 0, z: -5, w: 6, d: 6.4 }, { x: 0, z: 7, w: 8, d: 6 }];
/** what the killstreaks can fall through: the wells, and the open sky at both ends */
export const SKY = [...WELLS, { x: 0, z: -21.2, w: 26, d: 13.4 }, { x: 0, z: 23.2, w: 26, d: 9.4 }];
/** ceilings: x, z, w, d */
export const ROOFS: [number, number, number, number][] = [[0, -0.75, 26.6, 27.5], [0, 15.75, 15.4, 5.5]];

const S = (x0: number, x1: number, z0: number, z1: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind, ...o });
const T = 0.15;
type Hole = [from: number, to: number, high?: boolean];
/** a wall with doorways in it. A high one goes up to the ceiling, for places where the floor is at street level */
const run = (a: number, b: number, holes: Hole[], put: (a: number, b: number, o?: Partial<Solid>) => Solid): Solid[] => {
  const out: Solid[] = []; let at = a;
  for (const [f, t, high] of holes) { if (f - at > 0.01) out.push(put(at, f)); if (!high) out.push(put(f, t, { b: D, kind: 'lintel' })); at = t; }
  if (b - at > 0.01) out.push(put(at, b)); return out;
};
const alongX = (z: number, a: number, b: number, holes: Hole[] = [], kind = 'wall', h = H) => run(a, b, holes, (p, q, o) => S(p, q, z - T, z + T, h, kind, kind === 'wall' ? o : o && { b: o.b }));
const alongZ = (x: number, a: number, b: number, holes: Hole[] = [], kind = 'wall', h = H) => run(a, b, holes, (p, q, o) => S(x - T, x + T, p, q, h, kind, kind === 'wall' ? o : o && { b: o.b }));
/** six even rises to street level. (x, z) is the middle of the low edge, dx/dz the way up */
const stair = (x: number, z: number, dx: number, dz: number, width: number, kind = 'step'): Solid[] => Array.from({ length: 5 }, (_, i) => { const t = 0.4 * (i + 0.5), h = (P * (i + 1)) / 6; return { x: x + dx * t, z: z + dz * t, w: dx ? 0.4 : width, d: dz ? 0.4 : width, h, kind, label: `${dx},${dz}` }; });
/** something standing on the street level */
const up = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h: P + h, b: P, kind, ...o });
const on = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** nobody stands up here */
const lid = (x: number, z: number, w: number, d: number, b: number): Solid => ({ x, z, w, d, b, h: 12, kind: 'edge', soft: true });

const park: Solid[] = [
  // the ground, a strip at a time round the pond, whose floor is a step down
  S(-HX, HX, -HZ - 0.6, POND_Z, P, 'ground'), S(-HX, HX, POND_Z + POND.length, Z.portal, P, 'ground'),
  ...POND.flatMap(([a, b], i) => { const z = POND_Z + i; return [S(-HX, a, z, z + 1, P, 'ground'), S(a, b, z, z + 1, P - 0.42, 'pond'), S(b, HX, z, z + 1, P, 'ground')]; }),
  up(-7.6, -22.4, 1.3, 1.3, 0.75, 'island', { r: 0.4 }),
  ...TREES.map(([x, z]) => up(x, z, 0.42, 0.42, 5, 'tree')),
  // the solar grid, its battery cabinets, the air intake for the station below
  up(2.9, -24, 3, 1.5, 1.35, 'solar'), up(4.6, -22.3, 1.1, 0.8, 1.25, 'cabinet'), up(-1, -18.8, 3.2, 1.5, 1.35, 'solar'), up(-2.4, -24.1, 0.7, 2.4, 0.8, 'hedge'), up(9.4, -23.6, 1.8, 1.8, 1.5, 'vent'), up(5.6, -25.4, 2.2, 0.6, 0.5, 'bench'), up(-1.6, -21.6, 0.6, 2, 0.5, 'bench'),
  up(-12.2, -20.2, 0.7, 1.6, 1.1, 'hedge'), up(-11.6, -24.6, 1, 0.7, 1, 'hedge'), up(1.8, -16.6, 1.9, 0.6, 0.95, 'hedge'), up(-5.2, -15.7, 1.6, 0.6, 0.95, 'hedge'), up(12.4, -24, 1, 2.6, 0.95, 'hedge'),
  // the depot: two bays open to the park, a side door, and stairs down at the back
  ...[[4.8, 5.5], [8.3, 9.4], [12.2, 13]].map(([a, b]) => S(a, b, -19.75, -19.45, P + 2.9, 'wall', { b: P })), S(4.8, 13, -19.75, -19.45, P + 2.9, 'lintel', { b: P + 2.4 }),
  S(4.65, 4.95, -19.75, -17.6, P + 2.9, 'wall', { b: P }), S(4.65, 4.95, -16, Z.portal - T, P + 2.9, 'wall', { b: P }), S(4.65, 4.95, -17.6, -16, P + 2.9, 'lintel', { b: P + 2.4 }),
  S(4.65, 13, -19.75, Z.portal - T, P + 2.9, 'depot', { b: P + 2.6 }), lid(8.825, -17.2, 8.35, 5.1, P + 2.9),
  up(7.6, -16.4, 1.3, 2.2, 0.68, 'cradle'), up(11.9, -17.6, 1.4, 0.8, 0.68, 'cradle'),
];

const T0 = TRAIN.z0, T1 = TRAIN.z1;
/** one car, open end to end, its doors standing open on both sides. s: -1 west, 1 east */
const train = (s: number, front: Hole[], back: Hole[], ends: [Hole[], Hole[]]): Solid[] => {
  const X = s * TRAIN.x, inner = s * (TRAIN.x - TRAIN.w / 2 - T), outer = s * (TRAIN.x + TRAIN.w / 2 + T);
  return [
    ...alongZ(inner, T0, T1, front, 'psd'), ...alongZ(outer, -12.5, Z.wall - T, back), ...alongX(T0 + T, X - TRAIN.w / 2, X + TRAIN.w / 2, ends[0], 'cab'), ...alongX(T1 - T, X - TRAIN.w / 2, X + TRAIN.w / 2, ends[1], 'cab'),
    S(X - TRAIN.w / 2, X + TRAIN.w / 2, T0 + 2 * T, T1 - 2 * T, H, 'carroof', { b: D }),
  ];
};
const E = (a: number, b: number): Hole[] => [[a, b]];
const station: Solid[] = [
  // the portal: tracks and the middle stairs
  ...alongX(Z.portal, -HX, HX, [[-10.6, -6.4, true], [-2.8, 2.8, true], [9.9, 12.7, true]]),
  ...stair(-8.5, -12.35, 0, -1, 4.2), ...stair(0, -12.35, 0, -1, 5.6), ...stair(11.3, -12.35, 0, -1, 2.8),
  ...[-10.7, -6.3, -2.9, 2.9, 9.8, 12.85].map((x) => S(x - (x > 12 ? T : 0.1), x + (x > 12 ? T : 0.1), Z.portal + T, -12.35, H, 'wall')),
  S(-HX - 0.3, -HX, Z.portal, Z.hall, H, 'wall'), S(HX, HX + 0.3, Z.portal, Z.hall, H, 'wall'),
  ...train(-1, [[-8.7, -7.1], [-3.9, -2.3]], [[-12.2, -10.6], [-6.4, -4.8], [-0.7, 0.7]], [E(-8.4, -7), E(-8.4, -7)]),
  ...train(1, [[-9.2, -7.6], [-4.6, -3]], [[-12.2, -10.6], [-7, -5.4], [-0.7, 0.7]], [E(7, 8.4), E(7, 8.4)]),
  ...([[-8.95, -9.7, -6.5], [-8.95, -4.7, -1.3], [-6.4, -7, -4], [8.95, -5.3, -1.3], [6.4, -7.5, -4.7]] as const).map(([x, a, b]) => S(x - 0.25, x + 0.25, a, b, 0.45, 'seat')),
  // the platform
  on(0, -10.4, 3.4, 1.6, H, 'control'), ...PILLARS.map(([x, z]) => on(x, z, 0.62, 0.62, H, 'pillar')),
  on(-1.4, -7.1, 2, 0.62, 0.95, 'bench2'), on(1.7, -4.7, 0.62, 2, 0.95, 'bench2'), on(-1.7, -2.6, 1.1, 0.8, 1.35, 'bot'), on(1.2, -1.4, 1.8, 0.62, 0.95, 'bench2'), on(4.9, -10.9, 0.8, 1.2, 1.35, 'bot'), on(-5, -11, 1.1, 0.8, 1.2, 'crate'),
  // west: robot service bays. East: the maintenance side of the tunnel
  ...[-9.4, -5.6, -2.2].map((z) => S(-13, -11.9, z - 0.12, z + 0.12, 2.1, 'part')), on(-12.4, -7.6, 1, 1.4, 1.3, 'bot'), on(-12.4, -3.8, 1, 1.2, 1.3, 'bot'), on(-10.1, -8.6, 0.7, 1.2, 1.1, 'crate'), on(-10.1, -2.6, 0.7, 1.3, 1.1, 'crate'),
  on(12.4, -9.4, 1, 1.6, 2, 'power'), on(10.2, -4, 0.9, 1.3, 1.1, 'crate'), on(12.5, -3.2, 0.9, 2.2, 1.5, 'pipes'), on(12.4, -0.6, 1, 0.9, 1.1, 'crate'), on(10.1, -9.4, 0.5, 1, 1.1, 'crate'),
];

const concourse: Solid[] = [
  ...alongX(Z.wall, -HX, HX, [[-12.4, -10.4], [-9, -6.6], [-4.8, -2.1], [2.1, 4.8], [6.6, 9], [10.4, 12.4]]),
  // west rooms: tunnel end, the mainframe, power
  ...alongZ(-6.2, Z.wall + T, Z.hall - T, [[1.9, 3.5], [5.3, 7], [10.6, 12.2]]), ...alongX(4.1, -HX, -6.35, [[-12, -10.4]]), ...alongX(8.7, -HX, -6.35, [[-8.6, -7]]),
  on(-9.7, 6.4, 1.7, 1.7, H, 'core'), ...[4.9, 6.5, 8.1].map((z) => on(-12.6, z, 0.8, 1, 2.2, 'rack')), on(-7.2, 4.65, 1, 0.8, 2.2, 'rack'),
  on(-9.6, 10.9, 1.5, 0.9, 2.1, 'power'), on(-7.1, 9.5, 0.8, 0.8, 1.1, 'crate'), on(-10.6, 2, 0.6, 0.9, 1.1, 'crate'),
  ...stair(-11.8, 10.85, 0, 1, 2.2), S(-10.75, -10.55, 10.85, Z.hall - T, H, 'wall'),
  // east rooms: robot charging, escalators, maintenance shafts
  ...alongZ(6.2, Z.wall + T, Z.hall - T, [[1.9, 3.5], [4.9, 7.1], [8, 9.5], [11, 12.5]]), ...alongX(4.6, 6.35, HX, []), ...alongX(7.4, 6.35, 10.45, []),
  on(12.3, 3.7, 1.2, 1.2, 1.35, 'bot'), on(10.4, 3.9, 1, 0.9, 1.35, 'bot'), on(8.4, 3.9, 1, 0.9, 2, 'charger'),
  ...stair(7.4, 6, 1, 0, 2.5, 'esc'), S(9.4, HX, 4.75, 7.25, P, 'landing'), S(10.6, HX, 7.25, Z.hall, P, 'landing'),
  ...alongZ(10.5, 7.55, Z.hall - T, [[9.6, 11.2, true]]), S(10.35, 10.65, 9.6, 11.2, P, 'landing'), on(9.75, 10.4, 1.2, 1.6, 0.9, 'crate'), on(8.4, 12.2, 1.4, 1.2, 2, 'power'), on(7.4, 10.2, 0.8, 0.8, 1.1, 'crate'),
  // the ticket plaza: gates, boards, machines
  ...GATES.map((x) => on(x, GATE_Z, 0.3, 1.5, 1.05, 'gate')), on(0, 10.4, 2.6, 0.45, H, 'board'), on(0, 3.1, 1.7, 0.9, 1.1, 'desk'), on(-5.6, 8.8, 0.8, 1.9, 1.95, 'vend'), on(5.6, 4.2, 0.8, 1, 1.95, 'vend'), on(3.4, 10.2, 0.9, 1.2, 1.35, 'bot'), on(-3.6, 11, 1.3, 0.6, 0.95, 'bench2'), on(-3.9, 3.9, 0.9, 0.9, 1.1, 'crate'),
];

const hall: Solid[] = [
  ...alongX(Z.hall, -HX, HX, [[-12.85, -10.75, true], [-2.6, 2.6], [10.75, 12.85, true]]),
  ...alongZ(-7.55, Z.hall + T, Z.exit), ...alongZ(7.55, Z.hall + T, Z.exit), ...alongZ(-3.6, 15.2, Z.exit), ...alongZ(3.6, 15.2, Z.exit),
  ...[-1, 1].flatMap((s) => [...stair(s * 5.575, 15.4, 0, 1, 3.65, s > 0 ? 'esc' : 'step'), S(s < 0 ? -7.4 : 3.75, s < 0 ? -3.75 : 7.4, 17.4, Z.exit, P, 'landing')]),
  ...alongX(Z.exit + T, -7.7, 7.7, [[-7, -4.2, true], [-3.2, 3.2], [4.2, 7, true]]),
  on(0, 15.6, 2.4, 0.5, H, 'board'), on(-6.7, 13.75, 1.1, 0.8, 1.95, 'vend'), on(6.7, 13.75, 1.1, 0.8, 1.1, 'crate'),
];

const { x: RX, z: RZ, r0: R0, r1: R1, n: RN } = RAMP;
/** the curved ramps and the ground that hugs them, a facet at a time */
const ramps: Solid[] = [-1, 1].flatMap((s) => Array.from({ length: RN }, (_, i) => {
  const a = ((i + 0.5) / RN) * (Math.PI / 2), ox = -Math.cos(a), oz = Math.sin(a), r = s > 0 ? a : -a, side = (R1 + 0.4) * (Math.PI / 2 / RN) + 0.06, mid = (R0 + R1) / 2;
  const put = (m: number, w: number, d: number, h: number, kind: string): Solid => ({ x: s * (RX + ox * m), z: RZ + oz * m, w, d, h, r, kind });
  const out = Math.min(1.7, 4.72 / -ox - R1); return [put(mid, R1 - R0 + 0.1, side, (P * (i + 1)) / (RN + 1), 'ramp'), put(R0 - 0.5, 1, R0 * 0.2 + 0.04, P, 'curve'), ...(out > 0.15 ? [put(R1 + out / 2, out, side, P, 'curve')] : [])];
}).flat());
const plaza: Solid[] = [
  ...ramps, S(-HX, HX, 25.75, HZ + 0.6, P, 'ground'), S(-0.3, 0.3, RZ, 25.75, P, 'ground'),
  ...[-1, 1].flatMap((s) => { const m = (a: number, b: number) => (s > 0 ? [a, b] : [-b, -a]) as [number, number]; return [S(...m(7.7, HX), Z.hall, Z.exit, P, 'ground'), S(...m(COURT, HX), Z.exit, RZ, P, 'ground'), S(...m(RX, HX), RZ, 25.8, P, 'ground'), S(...m(RX - 1.15, RX + 0.2), RZ, RZ + 1.2, P, 'curve'), S(...m(COURT, COURT + 0.08), Z.exit + 0.3, RZ, P + 1.05, 'rail', { b: P, soft: true })]; }),
  // the bus loop, west; the drone hub, east
  up(-9.4, 22.8, 2.3, 6, 2.8, 'bus', { r: 0.1 }), lid(-9.4, 22.8, 3, 6.4, P + 2.8), up(-12.6, 17, 0.8, 2.6, 2.3, 'shelter'), up(-5.4, 26.2, 1.8, 0.8, 1.1, 'planter'), up(0, 26, 1.6, 1.6, 0.9, 'planter'),
  up(11.2, 23.4, 3.6, 4, 2.7, 'hub'), lid(11.2, 23.4, 3.6, 4, P + 2.7), up(8.2, 25.6, 1.1, 1.1, 1.1, 'crate', { r: 0.2 }), up(8.4, 20.6, 1.7, 3, 1.35, 'pod', { r: 0.25 }), up(12.3, 16, 1.2, 1.4, 1.2, 'crate'), up(-8.5, 15.2, 1, 1.4, 1.2, 'planter'), up(8.5, 14.6, 0.8, 1.2, 1.1, 'planter'), up(5, 27, 1.8, 0.8, 1.1, 'planter'),
];
const edges: Solid[] = [lid(0, -HZ - 0.5, 28, 1, 0), lid(0, HZ + 0.5, 28, 1, 0), lid(-HX - 0.5, -21.5, 1, 14, 0), lid(HX + 0.5, -21.5, 1, 14, 0), lid(-HX - 0.5, 20.8, 1, 15.6, 0), lid(HX + 0.5, 20.8, 1, 15.6, 0),
  // the ground carries on outside, so a killstreak aimed over the edge still finds the street
  S(-28, 28, -44, -HZ - 0.6, P, 'apron'), S(-28, 28, HZ + 0.6, 44, P, 'apron'), ...[-1, 1].flatMap((s) => [S(s < 0 ? -28 : HX, s < 0 ? -HX : 28, -HZ - 0.6, Z.portal, P, 'apron'), S(s < 0 ? -28 : HX, s < 0 ? -HX : 28, Z.hall, HZ + 0.6, P, 'apron')])];

const at = (x: number, z: number, yaw: number, y = 0): Spawn => ({ x, y, z, yaw }), SO = Math.PI, W = Math.PI / 2;
export const MUJIN_RAW = {
  id: 'mujin', name: 'Mujin Auto-Rail', halfX: HX, halfZ: HZ, side: 'z' as const, home: 5, gaps: SKY, solids: [...park, ...station, ...concourse, ...hall, ...plaza, ...edges],
  spawns: [
    at(-1.6, -27.2, SO, P), at(2.8, -27.2, SO, P), at(5, -26.8, SO, P), at(8.6, -27.2, SO, P), at(-5.6, -27.3, SO, P),
    at(-3, 27.2, 0, P), at(2.4, 27.2, 0, P), at(-7.2, 27.3, 0, P), at(8.4, 27.3, 0, P), at(11.4, 26.6, W, P),
    at(-12.2, -25.6, SO, P), at(11.9, -18.8, W, P), at(-12.3, -16, -W, P), at(-10.6, -6.8, -W), at(11.6, -7.4, W), at(-11.8, 0.2, -W), at(11.7, 2.4, W),
    at(-12.2, 9.4, -W), at(9.6, 8.4, W), at(11.8, 11.6, 0, P), at(-10.6, 16.6, SO, P), at(10.6, 17.6, SO, P), at(-11.9, 24.6, SO, P), at(-6.9, 14.8, -W), at(6.8, 14.8, W),
  ] as Spawn[],
  targets: [[1.5, -21.8, 0, P], [-11.8, -20.9 + 2, 0, P], [0, -8, 0], [-7.7, -5.6, W], [7.7, -3, -W], [11.4, -6, 0], [-8, 5.2, 0], [3.2, 4.6, 0], [0, 12, 0], [2, 17.4, 0], [-7.6, 19.4, 0, P], [6.4, 23, 0, P]].map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw })) as TargetSpot[],
  wet: (x: number, z: number) => { const p = POND[Math.floor(z - POND_Z)]; return !!p && x > p[0] && x < p[1]; },
};
