// Mujin Auto-Rail, 57 x 94 m, traced from the sketch: a park with a pond, the portal, a station set at 35 degrees, curved tunnels, the concourse, the station hall
// and the plaza. The street stands 3.6 m up on slabs, so the station is genuinely below it while its floor stays at 0, where shots, machines and online play are cheapest.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

/** street level, the station ceiling, the hall ceiling, the top of a doorway, how deep the track bed is */
export const P = 3.6, H = 3.6, TALL = 6.6, D = 2.35, BED = 0.42;
export const HX = 28.5, HZ = 47;
/** the station's turn, the middle line of concourse, hall and plaza, and where the zones begin */
/** the sunken part of a track, measured from the platform's middle line. A ledge at platform height runs along both sides of it */
export const PIT = [4.75, 6.65] as const;
export const TURN = (35 * Math.PI) / 180, MID = 10.5, Z = { wall: 5.4, hall: 18.3, stair: 21.2, exit: 28.35, court: 28.5, landing: 36.3, street: 38.7, side: 20.5 };
const cs = Math.cos(TURN), sn = Math.sin(TURN);
/** the station in its own frame: u across, v along. Platform edge, train, service wall, outer wall; trench, hall and tunnels along v */
export const ST = { edge: 3.8, t0: 4.15, t1: 7.25, train: 5.7, wall: 7.65, out: 10.8, top: -12, mouth: -6, end: 11, west: [0.2, 10.2], east: [-4.6, 5.6] } as const;
/** everything turns about this point: the tunnels are rings round it, from the station's end wall to the concourse */
export const RING = { x: MID - 12, z: Z.wall, at: -12, lines: [1.25, 4.25, 8.25, 15.75, 19.75, 22.95] } as const;
export const O = { x: RING.x + 12 * cs - ST.end * sn, z: RING.z - 12 * sn - ST.end * cs };
export const out = (u: number, v: number): [number, number] => [O.x + u * cs + v * sn, O.z - u * sn + v * cs];
export const local = (x: number, z: number): [number, number] => [(x - O.x) * cs - (z - O.z) * sn, (x - O.x) * sn + (z - O.z) * cs];

/** west and east bank of the pond, a metre at a time from POND_Z */
export const POND_Z = -42.5;
export const POND: [number, number][] = [[-15.5, -11.6], [-17.2, -10.3], [-18.2, -9.6], [-18.8, -9.3], [-19.2, -9.2], [-19.6, -9.4], [-20.1, -9.8], [-20.7, -10.6], [-21.2, -11.6], [-21.6, -12.4], [-21.7, -12.8], [-21.5, -12.7], [-21, -12.2], [-20.2, -11.4], [-19.5, -10.8], [-19.1, -10.4], [-18.9, -10.3], [-18.8, -10.4], [-18.7, -10.8], [-18.4, -11.4], [-17.6, -12.4]];
export const ISLES: [number, number, number][] = [[-12.4, -38, 1.15], [-15.8, -25.4, 1.2]];
/** tall trees people walk round: x, z, height */
export const TREES: [number, number, number][] = [
  [-24.6, -44, 7], [-19.8, -44.6, 6.4], [-9.2, -44.8, 7], [-1.6, -44, 6.6], [6.8, -44.6, 7], [-25.2, -39.4, 6.4], [-23.6, -34.8, 7.4], [-25.4, -30.2, 6.6], [-22.4, -27.6, 6.2], [-24.8, -23.4, 7.2], [-21.6, -19.2, 6.6], [-25, -16.6, 7], [-17, -16.4, 6.4],
  [-6.4, -40.6, 6.8], [-2.8, -39.6, 5.8], [-7.6, -36.2, 6.4], [-6.8, -31.4, 7], [-8.4, -27.4, 5.8], [-3.4, -34, 6.2], [1.6, -40, 6.6], [5.2, -38.6, 6], [8.6, -40.4, 7], [2, -36.4, 5.6], [-7.8, -21.6, 6.2], [-1.6, -26.2, 5.8], [8.8, -36, 6.2],
];
/** canopies with panels on top: x, z, width, depth, turn */
export const CANOPIES: [number, number, number, number, number][] = [[-17.6, -45.4, 7.4, 1.8, 0.1], [2.6, -43, 7.6, 2, -0.32], [-3.9, -29.4, 5.4, 2.2, 0.3]];
export const DEPOT = { x0: 0, x1: 9.7, z0: -34, z1: -27.4, h: 3.3 };
export const PILLARS: number[] = [-3.6, 0.2, 4, 7.8];
export const DOORS = { west: { front: [[1.4, 2.9], [7, 8.5]], back: [[3.2, 4.7], [8.2, 9.7]] }, east: { front: [[-3.4, -1.9], [2.6, 4.1]], back: [[-1.8, -0.3], [4, 5.5]] } } as const;
export const GATES = [5.2, 6.7, 8.2, 9.7, 11.2, 12.7, 14.2, 15.7].map((x) => x + 0.05), GATE_Z = 12.9;
/** the plaza's two arms: straight, then round the end of the court. x is measured out from MID */
export const ARM = { x: 6.6, w: 2.4, z0: 30.1, z1: 33.5, cx: 2.6, r: 4, n: 11 };
/** light wells: over the platform (turned with the station) and over the ticket gates */
export const WELL = { u: 0, v: 1.6, w: 4, d: 5.2 }, SKYLIGHT = { x: MID, z: 12.9, w: 7, d: 6.6 };
const [WX, WZ] = out(WELL.u, WELL.v);
/** what the killstreaks can fall through */
export const SKY = [{ x: WX, z: WZ, w: 3, d: 3 }, SKYLIGHT, { x: -8.5, z: -36, w: 37, d: 20 }, { x: MID, z: 38, w: 35, d: 17 }];

const S = (x0: number, x1: number, z0: number, z1: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind, ...o });
const T = 0.15;
type Hole = readonly [from: number, to: number];
/** a wall with doorways in it, their tops filled in up to the ceiling */
const run = (a: number, b: number, holes: readonly Hole[], put: (a: number, b: number, o?: Partial<Solid>) => Solid): Solid[] => {
  const res: Solid[] = []; let at = a;
  for (const [f, t] of holes) { if (f - at > 0.01) res.push(put(at, f)); res.push(put(f, t, { b: D, kind: 'lintel' })); at = t; }
  if (b - at > 0.01) res.push(put(at, b)); return res;
};
const alongX = (z: number, a: number, b: number, holes: readonly Hole[] = [], kind = 'swall', h = H, base = 0) => run(a, b, holes, (p, q, o) => S(p, q, z - T, z + T, h, kind, o ? { ...o, b: base + D } : base ? { b: base } : {}));
const alongZ = (x: number, a: number, b: number, holes: readonly Hole[] = [], kind = 'swall', h = H, base = 0) => run(a, b, holes, (p, q, o) => S(x - T, x + T, p, q, h, kind, o ? { ...o, b: base + D } : base ? { b: base } : {}));
/** twelve even rises to street level: eleven boxes, the twelfth is the street. (x, z) is the middle of the low edge, dx/dz the way up */
export const RISE = 12, stair = (x: number, z: number, dx: number, dz: number, width: number, tread: number, kind = 'step'): Solid[] => Array.from({ length: RISE - 1 }, (_, i) => { const t = tread * (i + 0.5); return { x: x + dx * t, z: z + dz * t, w: dx ? tread : width, d: dz ? tread : width, h: (P * (i + 1)) / RISE, kind }; });
const on = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** something standing on the street */
const up = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h: P + h, b: P, kind, ...o });
/** nobody stands up here */
const lid = (x0: number, x1: number, z0: number, z1: number, b: number): Solid => S(x0, x1, z0, z1, 16, 'edge', { b, soft: true });
/** from the station's own frame into the map */
const turned = (list: Solid[]): Solid[] => list.map((s) => { const [x, z] = out(s.x, s.z); return { ...s, x, z, r: TURN + (s.r ?? 0) }; });

/* ---------- the park ---------- */
const rowEnd = (z: number) => O.x + (ST.top - 0.4 - (z - O.z) * cs) / sn;
const park: Solid[] = [
  S(-HX, 11, -HZ - 0.6, POND_Z, P, 'ground'),
  ...Array.from({ length: 29 }, (_, i): Solid[] => { const z = POND_Z + i, p = POND[i], x1 = z + 1 <= -26.4 ? 11 : rowEnd(z + 1); return p ? [S(-HX, p[0], z, z + 1, P, 'ground'), S(p[0], p[1], z, z + 1, P - 0.42, 'pond'), S(p[1], x1, z, z + 1, P, 'ground')] : [S(-HX, x1, z, z + 1, P, 'ground')]; }).flat(),
  ...turned([S(-ST.out, ST.out + 0.1, ST.top - 2.2, ST.top, P, 'ground')]),
  ...ISLES.map(([x, z, r]) => up(x, z, r * 1.7, r * 1.7, 0, 'isle', { b: P - 0.42, r: 0.5 })), up(ISLES[0][0], ISLES[0][1], 0.36, 0.36, 4, 'tree'), up(ISLES[1][0], ISLES[1][1], 0.36, 0.36, 4, 'tree'),
  ...TREES.map(([x, z, h]) => up(x, z, 0.4, 0.4, h * 0.6, 'tree')),
  ...CANOPIES.flatMap(([x, z, w, d, r]): Solid[] => { const c = Math.cos(r), n = Math.sin(r); return [up(x, z, w, d, 2.72, 'canopy', { b: P + 2.45, r }), ...[-1, 0, 1].map((i) => up(x + i * (w / 2 - 0.5) * c, z - i * (w / 2 - 0.5) * n, 0.2, 0.2, 2.45, 'canpost', { r })), up(x + c * w * 0.23, z - n * w * 0.23, 1.5, 0.62, 1.15, 'battery', { r })]; }),
  // the solar grid hub, the station's air intake, low cover along the paths
  up(-5, -37.6, 2.2, 1.1, 1.35, 'gridhub', { r: 0.12 }), up(-0.9, -36.6, 3, 1.5, 1.3, 'panels', { r: -0.2 }), up(5.4, -36.2, 2, 2, 1.9, 'intake'), up(-2.8, -23.4, 1.7, 1.7, 1.5, 'intake'),
  up(-22.6, -41.6, 2.4, 0.8, 0.95, 'hedge', { r: 0.3 }), up(-25.6, -36.6, 0.8, 2.4, 0.95, 'hedge'), up(-24.2, -26, 0.8, 2.6, 0.95, 'hedge', { r: -0.2 }), up(-20, -16.4, 2.8, 0.8, 0.95, 'hedge'), up(-15.2, -18.6, 2.4, 0.8, 0.95, 'hedge', { r: 0.2 }), up(-9.4, -24.6, 0.8, 2.2, 0.95, 'hedge', { r: 0.2 }),
  up(-10.2, -31.4, 0.8, 2.4, 0.95, 'hedge', { r: -0.4 }), up(-4.6, -43, 2.4, 0.8, 0.95, 'hedge', { r: 0.2 }), up(8.8, -43, 0.8, 2.4, 0.95, 'hedge'), up(-0.6, -32, 0.8, 2, 0.95, 'hedge'), up(-5.8, -25.4, 2, 0.8, 0.95, 'hedge', { r: 0.6 }),
  up(-23.6, -31.8, 0.55, 1.8, 0.8, 'parkbench', { r: 0.1 }), up(-7.8, -33.8, 0.55, 1.8, 0.8, 'parkbench', { r: -0.3 }), up(-13, -44.6, 1.8, 0.55, 0.8, 'parkbench'), up(-23, -21.4, 0.55, 1.8, 0.8, 'parkbench', { r: -0.2 }), up(-10.4, -44, 0.6, 0.6, 1.5, 'lantern'), up(-22.6, -37.6, 0.6, 0.6, 1.5, 'lantern'), up(-13.6, -20, 0.6, 0.6, 1.5, 'lantern'), up(-9.8, -20.2, 1.8, 1, 1.2, 'mower', { r: 0.7 }),
];
const Q = DEPOT, depot: Solid[] = [
  ...alongX(Q.z0, Q.x0 - T, Q.x1 + T, [[1.1, 3.7], [5.6, 8.2]], 'dwall', P + Q.h, P), ...alongX(Q.z1, Q.x0 - T, Q.x1 + T, [[1.7, 3.4]], 'dwall', P + Q.h, P), ...alongZ(Q.x0, Q.z0 + T, Q.z1 - T, [[-32.2, -29.4]], 'dwall', P + Q.h, P), S(Q.x1 - T, Q.x1 + T, Q.z0 + T, Q.z1 - T, P + Q.h, 'dwall', { b: P }),
  S(Q.x0 - 0.3, Q.x1 + 0.3, Q.z0 - 0.3, Q.z1 + 0.3, P + Q.h + 0.35, 'droof', { b: P + Q.h }), lid(Q.x0 - 0.3, Q.x1 + 0.3, Q.z0 - 0.3, Q.z1 + 0.3, P + Q.h + 0.35),
  up(6.4, -30.8, 1.5, 3, 1.25, 'cradle'), up(9, -31.6, 0.9, 3.4, 1, 'workbench'), up(8.4, -28.2, 1.8, 0.8, 1.95, 'locker'), up(1, -28.2, 1, 0.9, 1.1, 'crate'), up(3.2, -31.2, 0.8, 1.4, 1.25, 'bot'),
];

/* ---------- the station, in its own frame ---------- */
const E = ST.edge, W = ST.wall, U = ST.out;
const inStation: Solid[] = [
  // the trench: three ways down, tracks running out of the bores under the park
  ...stair(0, -6.4, 0, -1, 5.4, 0.467), ...stair(-9.3, -6.4, 0, -1, 2.7, 0.467), ...stair(9.3, -6.4, 0, -1, 2.7, 0.467),
  ...[-1, 1].flatMap((s) => [S(...(s < 0 ? [-W - T, -W + T] : [W - T, W + T]) as [number, number], ST.top, ST.mouth, P, 'retain'), S(...(s < 0 ? [-U - 3, -U] : [U, U + 3]) as [number, number], ST.top, ST.mouth, P, 'bank'),
    S(...(s < 0 ? [-W - T, -2.9] : [2.9, W + T]) as [number, number], ST.top - 0.3, ST.top, P + 1.05, 'parapet', { b: P - 0.5 }), S(...(s < 0 ? [-U - 0.4, -U] : [U, U + 0.4]) as [number, number], ST.top - 0.2, ST.mouth, 16, 'edge', { b: P, soft: true })]),
  S(-U - 0.4, U + 0.4, ST.mouth, ST.mouth + 0.5, P + 1.7, 'fascia', { b: H }), S(-U - 0.4, U + 0.4, ST.mouth + 0.1, ST.end + 0.4, 16, 'edge', { b: P + 1.2, soft: true }),
  ...alongX(ST.mouth + T, -U, -W, [[-10.1, -8.5]]), ...alongX(ST.mouth + T, W, U, [[8.5, 10.1]]),
  S(-U - 0.3, -U, ST.mouth, ST.end + 0.2, H, 'swall'), S(U, U + 0.3, ST.mouth, ST.end + 0.2, H, 'glasswall'),
  // trains, screen doors and the walls behind them
  ...([[-1, ST.west, DOORS.west], [1, ST.east, DOORS.east]] as const).flatMap(([s, [v0, v1], d]) => {
    const m = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]), side = (a: number, b: number, holes: readonly Hole[], x0: number, x1: number, kind: string, h: number) => run(a, b, holes, (p, q, o) => S(...m(x0, x1), p, q, h, o ? 'lintel2' : kind, o ? { b: D - 0.05 } : {})), X = m(ST.t0, ST.t1), cx = (s * (ST.t0 + ST.t1)) / 2;
    const end = (z: number): Solid[] => run(X[0], X[1], [[cx - 0.7, cx + 0.7]], (p, q, o) => S(p, q, z - 0.1, z + 0.1, 3.05, 'cab', o ? { b: D - 0.05 } : {}));
    return [
      ...side(ST.mouth + 0.5, v0, s > 0 ? [] : [[-4.6, -2.6]], E, E + 0.12, 'psd', 2.5), ...side(v1, ST.end - T, s > 0 ? [[6.6, 8.8]] : [], E, E + 0.12, 'psd', 2.5), ...side(v0, v1, d.front, E, ST.t0 + 0.12, 'trainside', 3.05), ...side(v0, v1, d.back, ST.t1 - 0.12, ST.t1, 'trainback', 3.05),
      ...end(v0 + 0.1), ...end(v1 - 0.1), S(...X, v0, v1, 3.05, 'carroof', { b: 2.42 }), S(...X, v0, v1, 0, 'cardeck', { b: -BED }),
      ...run(ST.mouth + 2 * T, ST.end - T, s > 0 ? [[-5.6, -4.1 + 0.2], d.back[0], d.back[1], [7.4, 9]] : [[-4.4, -2.6], d.back[0], d.back[1]], (p, q, o) => S(...m(W - T, W + T), p, q, H, o ? 'lintel' : 'swall', o ? { b: D } : {})),
      S(...m(ST.t0 + 0.12, ST.t0 + 0.58), d.front[0][1] + 0.35, d.front[1][0] - 0.35, 0.46, 'seat'), S(...m(ST.t1 - 0.58, ST.t1 - 0.12), v0 + 0.5, d.back[0][0] - 0.35, 0.46, 'seat'),
    ];
  }),
  // the platform
  ...PILLARS.flatMap((v) => [-2.2, 2.2].map((u) => on(u, v, 0.56, 0.56, H, 'pillar'))),
  on(0, -4.4, 2.4, 0.5, 2.3, 'mapboard'), on(-1.5, 2.1, 0.7, 2.2, 0.95, 'platbench'), on(1.4, 5.8, 0.7, 2.2, 0.95, 'platbench'), on(0.4, -1.6, 1.9, 0.7, 0.95, 'platbench'), on(-0.7, 7.9, 1.1, 0.8, 1.9, 'vend'), on(0.45, 7.9, 1.1, 0.8, 1.9, 'vend'), on(2.2, 2.1, 0.7, 0.9, 1.3, 'bot'), on(-3, 5.4, 0.8, 0.7, 1.25, 'bot'), on(1.9, -2.2, 0.62, 0.42, 0.42, 'courier'),
  // west: the robot service bays. East: the maintenance side
  ...[-3, 0.6, 4.2, 7.8].map((v) => S(-U, -9.3, v - 0.1, v + 0.1, 2.3, 'baywall')), on(-10.2, -1.2, 1, 1.5, 1.3, 'bot'), on(-10.2, 2.4, 1, 1.5, 1.3, 'bot'), on(-10.2, 6, 1, 1.5, 1.3, 'bot'), on(-10.3, -4.4, 0.8, 1.4, 1.1, 'crate'), on(-8.3, 0.8, 0.7, 1.1, 1.05, 'toolcart'), on(-8.3, 6.4, 0.7, 1.1, 1.05, 'toolcart'),
  on(10.3, -3.4, 0.9, 1.8, 2, 'plantbox'), on(8.3, 1.9, 0.7, 1.4, 1.1, 'crate'), on(10.4, 2.8, 0.7, 2.4, 1, 'pipes'), on(10.3, 8.2, 0.9, 1.6, 2, 'plantbox'), on(8.3, 6.5, 0.8, 0.9, 1.1, 'crate'),
  // end wall
  ...run(-U, U, [[-10.2, -8.4], [-7.3, -4.4], [-3, 3], [4.4, 7.3], [8.4, 10.2]], (p, q, o) => S(p, q, ST.end - T, ST.end + T, H, o ? 'lintel' : 'swall', o ? { b: D + 0.25 } : {})),
];
/* ---------- the curved tunnels ---------- */
export const FACETS = 5;
/** which facets of each ring wall stand open: 0 is at the station, 4 at the concourse */
export const WAYS: number[][] = [[], [], [1, 2], [2], [2], []];
const tunnels: Solid[] = RING.lines.flatMap((R, k) => Array.from({ length: FACETS }, (_, i): Solid => { const a = TURN * (1 - (i + 0.5) / FACETS), g = WAYS[k].includes(i); return { x: RING.x + R * Math.cos(a), z: RING.z - R * Math.sin(a), w: 0.3, d: 2 * R * Math.tan(TURN / FACETS / 2) + 0.06, h: H, r: a, kind: g ? 'archtop' : 'arc', ...(g ? { b: D } : {}) }; }));
const ringed = (R: number, deg: number, w: number, d: number, h: number, kind: string, more = 0): Solid => { const a = (deg * Math.PI) / 180; return { x: RING.x + R * Math.cos(a), z: RING.z - R * Math.sin(a), w, d, h, r: a + more, kind }; };
const inTunnels: Solid[] = [ringed(12.6, 17, 2.2, 0.9, 1.05, 'barrier', 0.2), ringed(9.3, 30, 0.8, 1.1, 1.3, 'bot'), on(13.66, 4.74, 1.08, 1, 1.1, 'crate'), ringed(21.9, 28, 0.8, 1.6, 1.1, 'pipes'), ringed(21.8, 7, 0.9, 1.2, 2, 'plantbox')];

/* ---------- the concourse ---------- */
const X0 = -3, X1 = 24, PW = 3, PE = 18;
export const ROOMS = { x0: X0, x1: X1, west: PW, east: PE, drive: 9, main: 14, charge: 9.5, esc: 13.5 };
const concourse: Solid[] = [
  ...alongX(Z.wall, X0 - T, X1 + T, [[0.2, 1.9], [3.5, 6.2], [7.9, 13.1], [14.8, 17.5], [19, 20.8]]), S(X0 - 0.3, X0, Z.wall, Z.hall, H, 'swall'), S(X1, X1 + 0.3, Z.wall, 9.6, H, 'swall'), S(X1, X1 + 0.3, 13.4, Z.hall, H, 'swall'),
  // west rooms: the tunnel drives, the mainframe, power
  ...alongZ(PW, Z.wall + T, Z.hall - T, [[6.5, 8.2], [10.4, 12.6], [15.3, 17]]), ...alongX(9, X0, PW - T, [[-2.2, -0.7]]), ...alongX(14, X0, PW - T, [[0.8, 2.3]]),
  on(-2.3, 6.9, 1, 1.6, 1.5, 'drive'),
  on(-0.7, 11.6, 1.7, 1.7, H, 'tw'), ...[10, 11.3, 12.6].map((z) => on(-2.55, z, 0.8, 1, 2.1, 'rack')), on(2.33, 9.57, 1.04, 0.84, 2.1, 'rack'), on(2.3, 13.4, 0.9, 0.7, 1.05, 'console'),
  on(-2.4, 15.2, 0.9, 1.6, 2.1, 'plantbox'), on(-2.4, 17.2, 0.9, 1.6, 2.1, 'plantbox'), on(0.1, 16.2, 0.9, 1.5, 1.4, 'transformer'),
  // east rooms: robots charging, the escalators, the maintenance shafts
  ...alongZ(PE, Z.wall + T, 9.65, [[6.4, 8.1]]), ...alongX(9.5, PE + T, X1, []), ...alongX(13.5, PE - T, X1, []), ...alongZ(PE, 13.65, Z.hall - T, [[14.8, 16.5]]),
  on(23.2, 6.7, 1.2, 1.1, 1.35, 'bot'), on(23.2, 8.4, 1.2, 1.1, 1.35, 'bot'), on(20.7, 8.9, 1.6, 0.8, 2, 'charger'),
  ...stair(19.35, 11.5, 1, 0, 3.6, 0.42, 'esc'), S(23.97, X1 + 0.3, 9.65, 13.35, P, 'landing'),
  on(22.6, 15.9, 1.8, 1.8, 1, 'shaft'), on(20.2, 17.6, 1.4, 0.8, 1.1, 'crate'), on(23.4, 14.2, 0.8, 0.9, 2, 'plantbox'),
  // the ticket hall: gates, boards, machines
  ...GATES.map((x) => on(x, GATE_Z, 0.32, 1.7, 1.05, 'gate')), S(PW + T, 3.9, GATE_Z - 0.05, GATE_Z + 0.05, 1.15, 'gatefence'), S(17.2, PE - T, GATE_Z - 0.05, GATE_Z + 0.05, 1.15, 'gatefence'),
  on(MID, 8.4, 3.4, 0.55, 2.35, 'mapboard'), on(6.6, 9.4, 1.2, 1.2, H, 'column'), on(14.4, 9.4, 1.2, 1.2, H, 'column'), on(6.6, 16, 1.2, 1.2, H, 'column'), on(14.4, 16, 1.2, 1.2, H, 'column'),
  on(3.5, 9.3, 0.7, 1.9, 1.95, 'ticket'), on(17.55, 17.4, 0.8, 1.1, 1.9, 'vend'), on(3.55, 14.2, 0.8, 1.1, 1.9, 'vend'), on(MID, 16.2, 2.6, 1, 1.1, 'infodesk'), on(12.8, 10.9, 0.8, 0.8, 1.3, 'bot'),
];

/* ---------- the station hall ---------- */
export const HALL = { w: 9.4, neck: 4.9, lane: 5.6, stair: 7.4 };
const hall: Solid[] = [
  ...alongX(Z.hall, X0 - T, X1 + T, [[1.35, 2.8], [6, 15], [18.2, 19.65]]),
  ...[-1, 1].flatMap((s): Solid[] => { const m = (a: number, b: number): [number, number] => (s > 0 ? [MID + a, MID + b] : [MID - b, MID - a]); return [
    S(...m(HALL.w, HALL.w + 0.3), Z.hall + T, 26.3, TALL, 'hwall'), S(...m(HALL.w, HALL.w + 0.3), 27.9, Z.exit + T, TALL, 'hwall'), S(...m(HALL.w, HALL.w + 0.3), 26.3, 27.9, TALL, 'lintel', { b: P + D }), S(...m(HALL.w - 0.02, HALL.w + 0.3), 26.3, 27.9, P, 'landing'),
    // the little rooms in the neck, with a lid nobody climbs on
    ...alongZ(MID + s * HALL.neck, Z.hall + T, Z.stair + T, [[19, 20.6]]), ...run(...m(HALL.neck + T, HALL.w), [m(HALL.lane + 0.3, HALL.stair + 1.7)], (p, q, o) => S(p, q, Z.stair - T, Z.stair + T, H, o ? 'lintel' : 'swall', o ? { b: D + 0.5 } : {})), S(...m(HALL.neck, HALL.w), Z.hall + T, Z.stair + T, H + 0.1, 'neckroof', { b: H - 0.25 }), S(...m(HALL.neck, HALL.w), Z.hall, Z.stair + T, 16, 'edge', { b: H + 0.1, soft: true }),
    ...stair(MID + s * HALL.stair, Z.stair + T + 0.1, 0, 1, 3.9, 0.42, s > 0 ? 'esc' : 'step'), S(...m(HALL.lane - 0.15, HALL.w), 26.07, Z.exit - T, P, 'landing'), S(...m(HALL.lane - 0.21, HALL.lane - 0.13), 26.07, Z.exit - T, P + 1.05, 'rail', { b: P, soft: true }),
    on(MID + s * 4.6, 24.4, 0.7, 1.9, 0.95, 'platbench'), on(MID + s * 3.6, 21.6, 0.8, 0.8, TALL, 'hcolumn'), on(MID + s * 3.6, 26.4, 0.8, 0.8, TALL, 'hcolumn'),
  ]; }),
  on(MID, 23.8, 3, 0.6, 2.5, 'mapboard'), on(2.0, 20.4, 0.9, 0.9, 1.1, 'crate'), on(18.9, 20.6, 0.9, 0.7, 1.9, 'vend'), ...[-3, -1.5, 0, 1.5, 3].map((x) => on(MID + x, Z.hall, 0.16, 0.16, 0.95, 'bollard')),
  ...run(MID - HALL.w - 0.3, MID + HALL.w + 0.3, [[MID - 3.2, MID + 3.2]], (p, q, o) => S(p, q, Z.exit - T, Z.exit + T, TALL, o ? 'lintel' : 'front', o ? { b: 2.7 } : {})),
];

/* ---------- the plaza ---------- */
const A = ARM, half = A.w / 2;
/** middle of the arm a share t of the way up, and the turn of the box there. s: -1 west, 1 east */
export const armAt = (t: number, s: number) => { const l1 = A.z1 - A.z0, l2 = (A.r * Math.PI) / 2, l = t * (l1 + l2); if (l < l1) return { x: MID + s * A.x, z: A.z0 + l, r: 0, len: l1 + l2 }; const a = (l - l1) / A.r; return { x: MID + s * (A.cx + A.r * Math.cos(a)), z: A.z1 + A.r * Math.sin(a), r: s > 0 ? -a : a, len: l1 + l2 }; };
const arms: Solid[] = [-1, 1].flatMap((s) => { const n = 22, step = armAt(0, s).len / n; return [
  ...Array.from({ length: n }, (_, i): Solid => { const q = armAt((i + 0.5) / n, s); return { x: q.x, z: q.z, w: A.w, d: step * (q.r ? 1.34 : 1) + 0.02, h: (P * (i + 1)) / (n + 1), r: q.r, kind: 'arm' }; }),
  // the street hugs the arm's outside, a facet at a time
  ...Array.from({ length: 8 }, (_, i): Solid => { const a = ((i + 0.5) / 8) * (Math.PI / 2), R = A.r + half, far = Math.min((R + 0.05) / Math.max(0.01, Math.max(Math.cos(a), Math.sin(a))), 7.4) + 0.12, w = Math.max(0.2, far - R); return { x: MID + s * (A.cx + (R + w / 2) * Math.cos(a)), z: A.z1 + (R + w / 2) * Math.sin(a), w, d: (R + w) * 0.2, h: P, r: s > 0 ? -a : a, kind: 'curve' }; }),
]; });
const plaza: Solid[] = [
  ...arms, ...stair(MID, 31.2, 0, 1, 3.4, 0.463), S(MID - A.cx - 0.02, MID + A.cx + 0.02, Z.landing, Z.street, P, 'ground'), ...[-1, 1].map((s) => S(...(s < 0 ? [MID - A.cx - 0.1, MID - 1.7] : [MID + 1.7, MID + A.cx + 0.1]) as [number, number], 34.9, Z.landing + 0.05, P, 'curve')),
  S(-HX + 21, MID - HALL.w - 0.3, Z.side - 0.5, Z.court, P, 'ground'), S(MID + HALL.w + 0.3, HX, Z.hall + T, Z.court, P, 'ground'), S(X1 + 0.3, HX, 8.4, Z.hall + T, P, 'ground'),
  S(-HX + 21, MID - A.x - half, Z.court, Z.street, P, 'ground'), S(MID + A.x + half, HX, Z.court, Z.street, P, 'ground'), S(-HX + 21, HX, Z.street, HZ + 0.6, P, 'ground'),
  ...[-1, 1].map((s) => S(...(s < 0 ? [MID - A.x - half - 0.12, MID - A.x - half - 0.04] : [MID + A.x + half + 0.04, MID + A.x + half + 0.12]) as [number, number], Z.court, A.z1 + 0.6, P + 1.05, 'rail', { b: P, soft: true })),
  // the escalators' way out, and the wall that keeps the alley an alley
  S(X1 - 5.1, X1 + 0.3, 9.35, 9.65, P + 2.6, 'wellwall', { b: P }), S(X1 - 5.1, X1 + 0.3, 13.35, 13.65, P + 2.6, 'wellwall', { b: P }), S(X1 - 5.4, X1 - 5.1, 9.35, 13.65, P + 2.6, 'wellwall', { b: H }), S(X1 - 5.4, X1 + 0.6, 9.35, 13.65, P + 2.9, 'wellroof', { b: P + 2.6 }), S(X1, X1 + 0.3, 13.65, Z.hall + T, P + 3.6, 'alleywall', { b: P }),
  // the court
  on(MID - 3.7, 32.6, 1.6, 0.8, 0.9, 'planter'), on(MID + 3.7, 32.6, 1.6, 0.8, 0.9, 'planter'), on(MID - 3.3, 34.4, 1.1, 0.8, 1.9, 'vend'),
  // bus loop, west: a bus at its stop, a shelter, the timetable. Drone hub, south-east. Two driverless shuttles by the arms
  up(-4.6, 33, 2.5, 9.2, 3.05, 'bus'), lid(-5.9, -3.3, 28.4, 37.6, P + 3.05), up(-0.9, 33.6, 1.3, 3.8, 2.5, 'shelter'), up(-1.6, 24.4, 0.9, 2.6, 0.95, 'planter2'), up(-5.4, 23.4, 1.9, 4.3, 1.45, 'cab', { r: 0.12 }),
  up(24.8, 41.4, 5.6, 4.4, 3, 'hub'), lid(22, 27.6, 39.2, 43.6, P + 3), up(20.3, 41.6, 1.2, 1.2, 1.1, 'crate', { r: 0.2 }), up(26.4, 34.6, 1.1, 2.4, 1.1, 'crate', { r: 0.08 }), up(22.6, 33.2, 2, 4.2, 2.1, 'pod', { r: 0.2 }), up(1.6, 41.4, 2, 4.2, 2.1, 'pod', { r: 1.25 }),
  up(27.6, 25.4, 1.2, 2.4, 1.1, 'planter2'), up(23.4, 24, 1.1, 2.6, 0.95, 'planter2'), up(20.7, 30.2, 0.9, 0.9, 1, 'planter2'), up(26.9, 16.4, 1.1, 1.3, 1.4, 'dumpster'), up(25.2, 20.4, 0.9, 1.2, 1.1, 'crate'), up(27.9, 11.6, 0.7, 1.4, 1.9, 'vend'),
  up(MID, 41.9, 2.8, 1.3, 0.95, 'planter2'), up(6.2, 43.8, 1.8, 0.55, 0.8, 'parkbench'), up(15.4, 43.6, 1.3, 1.3, 2.5, 'kiosk'), up(-4.4, 41.4, 2.4, 0.9, 0.95, 'planter2'),
  up(-6.6, 27.6, 0.9, 0.9, 1.1, 'crate'),
];
const edges: Solid[] = [
  lid(-HX - 1, HX + 1, -HZ - 1, -HZ, 0), lid(-HX - 1, HX + 1, HZ, HZ + 1, 0), lid(-HX - 1, -HX, -HZ, -13, 0), lid(HX, HX + 1, 8, HZ, 0), lid(10.6, 11.6, -HZ, -26, P), lid(4.3, 11, -27.2, -26.7, P), lid(-HX, -13.9, -14.2, -13.5, P),
  lid(-8.5, -7.5, 19, HZ, P), lid(-8, MID - HALL.w - 0.3, 19.5, Z.side, P), lid(X1, HX, 7.6, 8.5, P), lid(X1 - 5.4, X1 + 0.3, Z.wall - 0.2, 9.35, P + 0.4), lid(19.9, X1 + 0.15, Z.hall - 0.6, Z.hall + 0.15, P),
  // the ground carries on outside, so a killstreak aimed over the edge still finds the street
  S(-44, 44, -62, -HZ - 0.6, P, 'apron'), S(-44, -HX, -HZ - 0.6, -4, P, 'apron'), S(11, 44, -HZ - 0.6, -27, P, 'apron'), S(-44, 44, HZ + 0.6, 62, P, 'apron'), S(-44, -7.5, 20, HZ + 0.6, P, 'apron'), S(HX, 44, 6, HZ + 0.6, P, 'apron'),
];
/** the buildings that stand over the station and the concourse, clear of the light wells, so the two ends never see each other */
export const ABOVE: Solid[] = [...turned([S(-U, U, -5.4, -1.6, 12, 'above', { b: P + 0.5 }), S(-U, U, 5, ST.end, 15, 'above', { b: P + 0.5 })]), S(X0, 6.8, 6.6, Z.hall - 0.2, 13, 'above', { b: P + 0.5 }), S(14.4, 18.4, 7, Z.hall - 0.2, 11, 'above', { b: P + 0.5 }), S(24.4, HX + 4, 2, 7.9, 12, 'above', { b: P }), S(-HX - 6, -14.4, -12.6, -3, 13, 'above', { b: P }), S(-26, X0 - 0.4, 6, 19.2, 16, 'above', { b: P }), S(11.4, 24, -24.5, -14, 13, 'above', { b: P }), S(18.4, 23.9, 5.6, 9.2, 12, 'above', { b: P + 0.5 }), S(18.4, 23.9, 13.8, Z.hall - 0.2, 10, 'above', { b: P + 0.5 })];
/** street level under the open sky, by half metre: only squares that lie wholly on the slabs, so nobody coming down hard can go through one */
const COLS = Math.ceil(HX * 4), ROWS = Math.ceil(HZ * 4), STREETS = [...park, ...plaza].filter((q) => (q.kind === 'ground' || q.kind === 'pond') && !q.r);
const LEVEL = Float32Array.from({ length: COLS * ROWS }, (_, n) => { const x = (n % COLS) / 2 - HX, z = Math.floor(n / COLS) / 2 - HZ; let low = P; for (const [a, c] of [[0.01, 0.01], [0.49, 0.01], [0.01, 0.49], [0.49, 0.49]]) { let top = 0; for (const q of STREETS) if (q.h > top && Math.abs(x + a - q.x) <= q.w / 2 && Math.abs(z + c - q.z) <= q.d / 2) top = q.h; low = Math.min(low, top); } return low; });
export const ground = (x: number, z: number): number => {
  const i = Math.floor((x + HX) * 2), j = Math.floor((z + HZ) * 2), street = i >= 0 && j >= 0 && i < COLS && j < ROWS ? LEVEL[j * COLS + i] : 0; if (street > 0) return street;
  if (z >= Z.wall - 0.7 || z < -27) return 0; const [u, v] = local(x, z);
  if (v <= ST.end) return Math.abs(u) > PIT[0] && Math.abs(u) < PIT[1] && v > ST.top ? -BED : 0;
  const R = Math.hypot(x - RING.x, z - RING.z), a = Math.abs(R + RING.at); return a > PIT[0] && a < PIT[1] ? -BED : 0;
};
/** ceilings: x, z, w, d, turn, underside. The turned one carries the light well over the platform */
const sheet = (x0: number, x1: number, z0: number, z1: number, b: number, o: Partial<Solid> = {}): Solid => S(x0, x1, z0, z1, b + 0.4, 'ceiling', { b, ...o }), L = WELL, K = SKYLIGHT;
export const CEILINGS: Solid[] = [
  ...turned([sheet(-U - 0.3, U + 0.3, ST.mouth, L.v - L.d / 2, H), sheet(-U - 0.3, U + 0.3, L.v + L.d / 2, ST.end + 0.2, H), sheet(-U - 0.3, -L.w / 2, L.v - L.d / 2, L.v + L.d / 2, H), sheet(L.w / 2, U + 0.3, L.v - L.d / 2, L.v + L.d / 2, H), sheet(-L.w / 2, L.w / 2, L.v - L.d / 2, L.v + L.d / 2, H, { soft: true })]),
  ...Array.from({ length: FACETS }, (_, i): Solid => { const a = TURN * (1 - (i + 0.5) / FACETS), R = 12.1; return { x: RING.x + R * Math.cos(a), z: RING.z - R * Math.sin(a), w: 22, d: 2 * 23.2 * Math.tan(TURN / FACETS / 2) + 0.1, h: H + 0.4, b: H, r: a, kind: 'ceiling' }; }).flatMap((q) => [q, { ...q, b: H + 0.4, h: 16, kind: 'edge', soft: true }]),
  sheet(X0 - 0.3, K.x - K.w / 2, Z.wall, Z.hall, H), sheet(K.x + K.w / 2, X1 - 5.1, Z.wall, Z.hall, H), sheet(K.x - K.w / 2, K.x + K.w / 2, Z.wall, K.z - K.d / 2, H), sheet(K.x - K.w / 2, K.x + K.w / 2, K.z + K.d / 2, Z.hall, H), sheet(K.x - K.w / 2, K.x + K.w / 2, K.z - K.d / 2, K.z + K.d / 2, H, { soft: true }),
  sheet(X1 - 5.1, X1 + 0.3, Z.wall, 9.65, H), sheet(X1 - 5.1, X1 + 0.3, 13.35, Z.hall, H), S(X0 - 1, X1 - 5.4, Z.wall - 1, Z.hall, 16, 'edge', { b: H + 0.4, soft: true }),
  sheet(MID - HALL.w - 0.3, MID + HALL.w + 0.3, Z.hall, Z.exit + T, TALL, { kind: 'hallroof' }), S(MID - HALL.w - 0.3, MID + HALL.w + 0.3, Z.hall, Z.exit + T, 16, 'edge', { b: TALL + 0.4, soft: true }),
];

const at = (x: number, z: number, yaw: number, y = 0): Spawn => ({ x, y, z, yaw }), SO = Math.PI, WE = Math.PI / 2, inSt = (u: number, v: number, yaw: number): Spawn => { const [x, z] = out(u, v); return at(x, z, yaw + TURN); };
/** tops too close to the ceiling to crouch on count as part of the thing. The engine does this itself for square boxes, not for turned ones */
const LOW = 1.45, filled = (list: Solid[]): Solid[] => list.flatMap((s) => (!s.soft && s.r && s.kind !== 'step' && s.h < H - 0.02 && s.h > H - LOW && (s.b ?? 0) < H ? [s, { ...s, b: s.h, h: H, kind: 'edge', soft: true }] : [s]));
export const MUJIN_RAW = {
  id: 'mujin', name: 'Mujin Auto-Rail', halfX: HX, halfZ: HZ, side: 'z' as const, home: 5, gaps: SKY, ground, solids: [...park, ...depot, ...filled([...turned(inStation), ...tunnels, ...inTunnels]), ...concourse, ...hall, ...plaza, ...edges, ...ABOVE, ...CEILINGS],
  spawns: [
    at(-5.6, -46, SO, P), at(-0.4, -46, SO, P), at(4.6, -45.8, SO, P), at(-11.4, -46, SO, P), at(-22, -45.6, SO, P),
    at(7.6, 46, 0, P), at(12.8, 46, 0, P), at(2, 45.6, 0, P), at(19.4, 45, 0, P), at(-6.6, 45.4, 0, P),
    at(-27, -41, SO, P), at(-27, -29, SO, P), at(-26.6, -18, SO, P), at(-18.4, -15, SO, P), at(9.4, -39, SO, P), at(8.6, -29.2, WE, P), at(1.4, -30, SO, P),
    inSt(-9, 9.4, -WE), inSt(9.4, 0.4, WE), inSt(-8.4, -2.2, SO),
    at(-2.45, 8.45, SO), at(18.9, 8.8, SO), at(-1.1, 14.8, SO), at(19, 14.2, -WE), at(25, 8.95, SO, P), at(-3, 21.6, SO, P), at(26.2, 22.4, 0, P), at(-6.9, 31, SO, P), at(27.6, 37.4, 0, P),
  ] as Spawn[],
  targets: [[-8.6, -39.4, 0, P], [-24, -20.6, 0, P], [4.6, -29.4, 0, P], [...out(0, 3), 0], [...out(-5.7, 5), WE], [...out(9.2, 3.4), 0], [...out(-9, 4.4), 0], [1.2, 7, 0], [MID, 10.6, 0], [20.6, 7.2, 0], [MID, 20, 0], [MID, 30, 0], [-1.8, 29, 0, P], [24.6, 29.6, 0, P], [MID, 39.6, 0, P]].map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw })) as TargetSpot[],
  wet: (x: number, z: number) => { const p = POND[Math.floor(z - POND_Z)]; return !!p && x > p[0] && x < p[1] && !ISLES.some(([a, c, r]) => Math.hypot(x - a, z - c) < r); },
};
