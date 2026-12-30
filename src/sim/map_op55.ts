// Operation 55, 72 x 59 m, from Matt's drawings: Fab 55, a chip plant on the coast that a foreign army raided five years ago and stripped of its machines. Night.
// North of the plant road: the bunker yard behind the main gate, Fab 1 (the tool hall), the north lane and the helicopter pad. South: the yard by the gatehouse, Fab 2 (stores, with a mezzanine) round its courtyard, the walled garden, and the yard by the storage tank. The sea is south and east.
import type { Solid } from './solid';
import type { Spawn, TargetSpot } from './dockyard';

export const HX = 36, HZ = 29.5, T = 0.15, D = 2.4, SILL = 1, HEAD = 2.4;
export type Box = readonly [x0: number, x1: number, z0: number, z1: number];
/** the plant road, east to west */
export const ROAD = [-8.2, -2.6] as const;
/** Fab 1: the tool hall, and the block it reaches the road with. Fab 2: its store, its assembly floor, and how high each roof is */
export const FAB1: Box = [-14, 3.6, -27.2, -11.6], FAB1B: Box = [-5, 3.6, -11.6, -8.6], ROOF1 = 4.6;
export const STORE: Box = [-12, -2, -2.2, 12.2], FLOOR: Box = [-2, 10, 3.6, 12.2], ROOF2 = 5.2, ROOF3 = 4.6, TALL = 10.4;
/** the mezzanine along Fab 2's west wall, and the stairs up to it */
export const MEZZ = { x0: -11.85, x1: -8.8, z0: -2.05, z1: 6, y: 2.6, stair: [-10.4, -9] as const, steps: 8 } as const;
/** the bunkers in the west yard: each is run through by an arched tunnel along z. The north one has stairs to its roof */
export const BUNKERS: { x0: number; x1: number; z0: number; z1: number }[] = [{ x0: -27.6, x1: -20.6, z0: -25.6, z1: -20.4 }, { x0: -27.6, x1: -20.6, z0: -15.4, z1: -10.2 }];
export const TUNNEL = { w: 2.8, h: 2.6, top: 3.3 } as const;
/** the main gate across the road, the checkpoint in front of it, the gatehouse beside it */
export const GATE = { x: -29, shut: [-8.2, -5.4], posts: [-8.6, -2.4] } as const, KIOSK = { x: -32.6, z: -1.2 } as const, BOOM = { x: -31.3, z: [-7.9, -2.3] } as const, ADMIN: Box = [-36, -31, 1.2, 5.5];
/** the helicopter pad, the tank, the watchtower and the courtyard's plinth */
export const PAD = { x: 19.4, z: -18.4, r: 4.6 } as const, TANK = { x: 19, z: 4.2, l: 7, r: 1.4 } as const, TOWER = { x: 25.4, z: -26.2, s: 1.3, cab: 6.4 } as const, PLINTH = { x: 1.6, z: 0.6 } as const;
/** where the shore wall is low enough to see the sea over: [x0, z0, x1, z1] */
export const SHORE: [number, number, number, number][] = [[36, -9.5, 36, 1], [24.5, 1, 36, 1], [24.5, 1, 24.5, 14], [-3.5, 14, 24.5, 14], [-3.5, 14, -3.5, 20], [-15, 20, -3.5, 20], [-25, 22, -19, 22]];
/** the rest of the boundary, the plant's own high wall: [x0, z0, x1, z1] */
export const PERIMETER: [number, number, number, number][] = [
  [-29, -27.2, 3.6, -27.2], [3.6, -27.2, 11, -27.2], [11, -29, 11, -27.2], [11, -29, 28, -29], [28, -29, 28, -9.5], [28, -9.5, 36, -9.5],
  [-15, 13, -15, 20], [-19, 13, -15, 13], [-19, 13, -19, 22], [-25, 13, -25, 22], [-31, 13, -25, 13], [-31, 5.5, -31, 13],
  [-36, -8.6, -36, 1.2], [-36, -8.6, -29.4, -8.6], [-29, -27.2, -29, -9],
];
export const WALL_H = 3.8, PARAPET = 1.1;

export const S = (x0: number, x1: number, z0: number, z1: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind, ...o });
const on = (x: number, z: number, w: number, d: number, h: number, kind: string, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** an opening in a wall, from/to along it. With a sill it is a window, its glass long gone */
type Hole = readonly [from: number, to: number, sill?: number, head?: number];
const run = (a: number, b: number, holes: readonly Hole[], kind: string, put: (a: number, b: number, o?: Partial<Solid>) => Solid): Solid[] => {
  const res: Solid[] = []; let at = a; for (const [f, t, sill, head = HEAD] of holes) { if (f - at > 0.01) res.push(put(at, f, { kind })); if (sill) res.push(put(f, t, { kind: 'sill', h: sill }), put(f, t, { kind: 'head', b: head })); else res.push(put(f, t, { b: D, kind: 'lintel' })); at = t; }
  if (b - at > 0.01) res.push(put(at, b, { kind })); return res;
};
const alongX = (z: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number) => run(a, b, holes, kind, (p, q, o) => S(p, q, z - T, z + T, h, kind, o));
const alongZ = (x: number, a: number, b: number, holes: readonly Hole[], kind: string, h: number) => run(a, b, holes, kind, (p, q, o) => S(x - T, x + T, p, q, h, kind, o));
/** nobody stands up here */
const lid = (x0: number, x1: number, z0: number, z1: number, y: number, o: Partial<Solid> = {}): Solid => S(x0, x1, z0, z1, 16, 'edge', { b: y, soft: true, ...o });
/** a line of wall between two corners, and the soft cover over it that keeps everyone in */
const line = ([x0, z0, x1, z1]: number[], h: number, kind: string): Solid[] => { const w = x0 === x1 ? [x0 - 0.2, x0 + 0.2, Math.min(z0, z1) - 0.2, Math.max(z0, z1) + 0.2] : [Math.min(x0, x1) - 0.2, Math.max(x0, x1) + 0.2, z0 - 0.2, z0 + 0.2]; return [S(w[0], w[1], w[2], w[3], h, kind), S(w[0], w[1], w[2], w[3], 16, 'edge', { b: h, soft: true })]; };
/** a flight of steps, `n` of them, rising by `rise` each and `run` apart, from (x, z) along (dx, dz) */
const steps = (x: number, z: number, dx: number, dz: number, n: number, rise: number, w: number): Solid[] => Array.from({ length: n }, (_, i) => { const h = rise * (i + 1); return on(x + dx * i, z + dz * i, dx ? Math.abs(dx) : w, dz ? Math.abs(dz) : w, h, 'stair', { b: Math.max(0, h - 0.32), label: dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z' }); });
const rail = (x0: number, x1: number, z0: number, z1: number, y: number): Solid => S(x0, x1, z0, z1, y + 1.05, 'rail', { b: y, soft: true });

/* ---------- Fab 1: one tall hall, its tools stripped out where they stood ---------- */
const [ax0, ax1, az0, az1] = FAB1, [bx0, , , bz1] = FAB1B, H1 = ROOF1;
const fab1: Solid[] = [
  ...alongX(az0, ax0 - T, ax1 + T, [], 'wall', H1), ...alongZ(ax0, az0 + T, az1 + T, [[-25.4, -23.6, SILL], [-20.6, -18.8], [-15, -13.2, SILL]], 'wall', H1),
  ...alongX(az1, ax0 - T, bx0 + T, [[-13, -11.4, SILL], [-10.6, -8.8], [-7.6, -6, SILL]], 'wall', H1), ...alongZ(bx0, az1 + T, bz1 + T, [], 'wall', H1),
  ...alongX(bz1, bx0 + T, ax1 + T, [[-1.6, 0.8], [1.6, 3, SILL]], 'wall', H1), ...alongZ(ax1, az0 + T, bz1 - T, [[-24.4, -22.6], [-20, -18.2, SILL], [-14.4, -12.6], [-11, -9.6, SILL]], 'wall', H1),
  // what the roof hides: two more storeys nobody gets into
  S(ax0 - T, ax1 + T, az0 - T, az1 + T, TALL, 'upper', { b: H1 + 0.4 }), S(bx0 - T, ax1 + T, az1 - T, bz1 + T, H1 + 2.2, 'upper', { b: H1 + 0.4 }),
  // the columns, and the cleanroom's low wall with its glass smashed out of it
  ...[-9.6, -5.2, -0.8].flatMap((x) => [-23, -16].map((z) => on(x, z, 0.5, 0.5, H1, 'column'))),
  S(-13.85, -9.4, -20.75, -20.45, 1.05, 'clean'), S(-7, -3.4, -20.75, -20.45, 1.05, 'clean'),
  // the tools: housings left where their insides were cut out and carried off
  on(-11.5, -24.6, 2.2, 1.6, 1.9, 'tool'), on(-6.9, -24.7, 2.6, 1.7, 2.1, 'tool'), on(0.9, -24.2, 2, 2, 1.6, 'tool'), on(-12.2, -16.6, 1.4, 3, 1.5, 'tool'),
  on(-3, -18.2, 3.2, 1.4, 1.15, 'bench'), on(1.7, -17, 1.4, 2.6, 2.4, 'stocker'), on(-7.6, -13.8, 2.4, 1.1, 0.95, 'cabinet', { r: 0.12 }),
  on(-2.6, -10.3, 1.3, 1.3, 1.2, 'crate', { r: 0.2 }), on(2.3, -10.7, 1.1, 1.1, 0.95, 'crate', { r: -0.3 }),
];
/* ---------- Fab 2: stores on the west, assembly on the south, a courtyard in the corner ---------- */
const [sx0, sx1, sz0, sz1] = STORE, [, fx1, fz0, fz1] = FLOOR, M = MEZZ;
const fab2: Solid[] = [
  ...alongX(sz0, sx0 - T, sx1 + T, [[-11.2, -9.8, SILL], [-8.8, -7], [-5, -3.2, SILL]], 'wall', ROOF2), ...alongZ(sx1, sz0 + T, fz0 - T, [[-0.2, 1.6]], 'wall', ROOF2),
  ...alongX(fz0, sx1 - T, fx1 + T, [[-0.4, 1.4, SILL], [3.2, 5], [7, 8.6, SILL]], 'wall', ROOF3), ...alongZ(fx1, fz0 + T, fz1 - T, [[6.4, 8.2], [9.6, 11, SILL]], 'wall', ROOF3),
  ...alongX(sz1, sx0 - T, fx1 + T, [[-7.6, -5.8], [-1.5, 0, SILL], [4.6, 6.4], [7.6, 9, SILL]], 'wall', ROOF2), ...alongZ(sx0, sz0 + T, sz1 - T, [[-1, 1, 3.6, 5], [4.6, 6.4], [8.4, 10, SILL]], 'wall', ROOF2),
  // the wall between stores and assembly, two ways through it
  ...alongZ(sx1, fz0 + T, fz1 - T, [[5, 7], [9.6, 11.4]], 'iwall', ROOF3),
  S(sx0 - T, sx1 + T, sz0 - T, sz1 + T, ROOF2 + 1.8, 'upper', { b: ROOF2 + 0.4 }), S(sx1 - T, fx1 + T, fz0 - T, fz1 + T, ROOF3 + 1.8, 'upper', { b: ROOF3 + 0.4 }),
  // the mezzanine: its floor, its posts, its rails, and the stairs at its south end
  S(M.x0, M.x1, M.z0, M.z1, M.y, 'mezz', { b: M.y - 0.2 }), ...[[M.x1 - 0.12, M.z0 + 0.6], [M.x1 - 0.12, 2], [M.x1 - 0.12, M.z1 - 0.12]].map(([x, z]) => on(x, z, 0.24, 0.24, M.y - 0.2, 'leg')),
  rail(M.x1 - 0.06, M.x1, M.z0, M.z1, M.y), rail(M.x0, M.stair[0], M.z1 - 0.06, M.z1, M.y), rail(M.stair[1], M.x1, M.z1 - 0.06, M.z1, M.y),
  ...steps((M.stair[0] + M.stair[1]) / 2, M.z1 + 0.225 + 0.45 * (M.steps - 1), 0, -0.45, M.steps, M.y / M.steps, M.stair[1] - M.stair[0]),
  // stores: racks emptied and one pulled over, crates nobody wanted, the loading dock outside
  on(-5.4, 0.6, 3, 0.9, 2.4, 'rack'), on(-5.4, 4.4, 3, 0.9, 2.4, 'rack'), on(-4.6, 8.6, 2.8, 1.1, 0.9, 'rack', { r: 0.35 }), on(-7.4, 10.8, 1.2, 1.2, 1.2, 'crate', { r: 0.1 }), on(-11.1, 10.9, 1.2, 1.4, 1.5, 'crate'),
  // assembly: the line's benches and a forklift left where it died
  on(2.4, 6.6, 3.4, 0.9, 1.0, 'bench'), on(7.4, 6.6, 2.4, 0.9, 1.0, 'bench'), on(1.8, 9.6, 2.6, 1, 1.6, 'tool'), on(7.4, 10.4, 1.2, 2.4, 2.1, 'forklift', { r: 0.3 }),
  S(-13.6, sx0 - T, -0.2, 3, 1.0, 'dock'),
];
/* ---------- the bunkers ---------- */
const bunker = ({ x0, x1, z0, z1 }: (typeof BUNKERS)[number], up: boolean): Solid[] => { const c = (x0 + x1) / 2, t = TUNNEL.w / 2; return [
  S(x0, c - t, z0, z1, TUNNEL.top, 'bunker'), S(c + t, x1, z0, z1, TUNNEL.top, 'bunker'), S(c - t, c + t, z0, z1, TUNNEL.top, 'vault', { b: TUNNEL.h }),
  // up top: barbed wire round the edge, open where the stairs come up
  ...(up ? [rail(x0, x1, z0, z0 + 0.3, TUNNEL.top), rail(x0, x0 + 0.3, z0, z1, TUNNEL.top), rail(x0, x1 - 1.6, z1 - 0.3, z1, TUNNEL.top), rail(x1 - 0.3, x1, z0, z1 - 1.6, TUNNEL.top)] : [lid(x0, x1, z0, z1, TUNNEL.top)]),
]; };
const bunkers: Solid[] = [
  ...bunker(BUNKERS[0], true), ...bunker(BUNKERS[1], false), ...steps(-19.9, -16.4, 0, -0.5, 10, TUNNEL.top / 10, 1.4),
  // the way down they used, its hatch torn off, and the retaining wall between the bunkers and the strip
  S(-25.2, -23.4, -18.6, -17.2, 0.35, 'hatch'), S(-17.3, -16.9, -25.4, -19.4, 2.2, 'retain'), S(-17.3, -16.9, -14.6, -10.8, 2.2, 'retain'),
  on(-15.6, -24.6, 1.2, 1.2, 1.1, 'crate', { r: 0.3 }), on(-15.4, -12.8, 0.7, 2.6, 1.0, 'barrier', { r: 0.08 }),
];
/* ---------- the gate, the checkpoint and the gatehouse ---------- */
const G = GATE;
const gate: Solid[] = [
  ...G.posts.map((z) => on(G.x, z, 0.8, 0.8, 4.2, 'pillar')), S(G.x - 0.25, G.x + 0.25, G.shut[0], G.shut[1], 3.4, 'gate'), lid(G.x - 0.25, G.x + 0.25, G.shut[0], G.shut[1], 3.4),
  S(G.x - 0.2, G.x + 0.2, -2, -1, WALL_H, 'pwall'), lid(G.x - 0.2, G.x + 0.2, -2, -1, WALL_H),
  // the checkpoint: the kiosk on its island, its boom still down, and the outer gate, chained
  on(KIOSK.x, KIOSK.z, 2, 2.2, 2.8, 'kiosk'), S(KIOSK.x - 1.3, KIOSK.x + 1.3, KIOSK.z - 1.5, KIOSK.z + 1.5, 0.16, 'island'), S(BOOM.x - 0.1, BOOM.x + 0.1, BOOM.z[0], BOOM.z[1], 1.05, 'boom', { b: 0.9, soft: true }),
  S(...ADMIN, 6.8, 'admin'), lid(...ADMIN, 6.8),
  on(-30.4, -5.4, 0.7, 3, 1.0, 'barrier', { r: 0.1 }), on(-30.4, -8.0, 1.2, 1.2, 1.2, 'crate'),
];
/* ---------- the watchtower: up its ladder to a cabin with a waist-high wall and a roof ---------- */
const TW = TOWER, cy = TW.cab, ty = (a: number, c: number, d: number, e: number, h: number, kind: string, b: number = cy) => S(TW.x + a, TW.x + c, TW.z + d, TW.z + e, h, kind, { b });
const tower: Solid[] = [
  ...[-1, 1].flatMap((i) => [-1, 1].map((j) => on(TW.x + i * TW.s, TW.z + j * TW.s, 0.3, 0.3, cy - 0.2, 'tleg'))), ty(-1.7, 1.7, -1.7, 1.7, cy, 'tdeck', cy - 0.2),
  ty(-1.7, 1.7, -1.7, -1.56, cy + 1.05, 'twall'), ty(-1.7, -1.56, -1.56, 1.7, cy + 1.05, 'twall'), ty(1.56, 1.7, -1.56, 1.7, cy + 1.05, 'twall'), ty(-1.56, -0.45, 1.56, 1.7, cy + 1.05, 'twall'), ty(0.45, 1.56, 1.56, 1.7, cy + 1.05, 'twall'),
  ...[-1, 1].flatMap((i) => [-1, 1].map((j) => on(TW.x + i * 1.63, TW.z + j * 1.63, 0.14, 0.14, cy + 2.5, 'tpost', { b: cy }))), ty(-1.85, 1.85, -1.85, 1.85, cy + 2.7, 'troof', cy + 2.5), lid(TW.x - 1.9, TW.x + 1.9, TW.z - 1.9, TW.z + 1.9, cy + 2.7),
  // its face to the pad: you climb from the south and step in over the gap in the wall
  on(TW.x, TW.z + 1.75, 0.56, 0.1, cy, 'ladder', { soft: true, climb: true }),
];
/* ---------- the solar unit on the road: a battery container they emptied, its panels folded out on both sides, steps up one end ---------- */
export const SOLAR = { x0: -3.5, x1: 3.7, z0: -6.85, z1: -4.35, top: 2.5, wing: 1.1 } as const;
const U = SOLAR;
const solar: Solid[] = [
  S(U.x0, U.x1, U.z0, U.z1, U.top, 'bess'), S(U.x0, U.x1, U.z0 - U.wing, U.z0, U.top + 0.12, 'solar', { b: U.top }), S(U.x0, U.x1, U.z1, U.z1 + U.wing, U.top + 0.12, 'solar', { b: U.top }),
  ...steps(6.9, (U.z0 + U.z1) / 2, -0.45, 0, 8, U.top / 8, 1.3), on(1.6, -5.6, 1.2, 0.8, U.top + 1.1, 'inverter', { b: U.top }), on(-4.3, -5.7, 1.2, 1.2, 1.2, 'crate', { r: 0.1 }),
];
/* ---------- outdoors ---------- */
const K = TANK;
const yard: Solid[] = [
  // the north lane: two long walls, and the jeep they left in it
  S(6.9, 7.3, -25.2, -18, 2.4, 'lanewall'), S(6.9, 7.3, -14.6, -9.6, 2.4, 'lanewall'), on(9.4, -16.4, 1.9, 4.2, 1.9, 'jeep', { r: 0.45 }), on(4.6, -26.1, 1.4, 1.2, 1.3, 'crate'),
  // the pad: a hut at its back, sandbags, the generator for the lights, the watchtower in the corner
  S(12, 19, -29, -26.2, 3, 'hut'), lid(12, 19, -29, -26.2, 3), on(14.6, -23.6, 2.4, 0.7, 1.0, 'sandbag'), on(24.4, -16.2, 0.7, 2.4, 1.0, 'sandbag'), on(13.6, -12.4, 1, 2.2, 2.2, 'kiosk2'),
  on(23.6, -10.6, 2, 1.6, 2, 'gen'), on(18.6, -10.8, 1.4, 1, 0.7, 'rubble'), on(26, -20.6, 1.2, 1.2, 1.1, 'crate', { r: 0.4 }),
  ...tower,
  // the floodlights the raiders left running, and the plant's dead street lamps
  on(21.6, -11.6, 0.4, 0.4, 7, 'mast'), on(-28.4, -9.4, 0.4, 0.4, 7, 'mast'), ...[[-15, -2.2], [5, -8.8], [24, -8.8], [-22, -8.8]].map(([x, z]) => on(x, z, 0.26, 0.26, 6.5, 'pole')),
  // the road: the solar power unit they stripped of its batteries, a van pushed aside, concrete blocks
  ...solar, on(14.3, -4.6, 5, 2, 2.2, 'van', { r: 0.35 }),
  on(-17.6, -3.4, 3, 0.6, 0.9, 'krail', { r: 0.1 }), on(8.6, -7.6, 3, 0.6, 0.9, 'krail', { r: -0.06 }), on(22.4, -3.2, 3, 0.6, 0.9, 'krail', { r: 0.2 }), on(-9.4, -7.5, 1.2, 1.2, 1.2, 'crate', { r: 0.5 }),
  // the courtyard: the plant's name stone on its plinth, and the low wall on its east side
  on(PLINTH.x, PLINTH.z, 1.8, 1.8, 1.0, 'plinth'), S(6.6, 7, -2.6, 1.4, 2.4, 'lanewall'),
  // the yard by the gatehouse
  on(-24.2, 4, 0.6, 3.6, 1.0, 'krail'), on(-21.8, 7.6, 1.9, 4.2, 1.9, 'jeep', { r: 0.6 }), on(-19.4, 3.4, 1.4, 1.2, 1.3, 'crate', { r: 0.15 }), S(-27, -23, 9.1, 9.5, 1.2, 'lowwall'), S(-20.7, -16.7, 9.1, 9.5, 1.2, 'lowwall'), on(-28.6, 11.2, 1.2, 1.2, 1.2, 'crate'), on(-16.4, 0.4, 1.1, 1.1, 1.0, 'crate', { r: 0.4 }),
  // the garden, grown over, and the passage to the intake
  S(-12.6, -5.6, 13.4, 17.6, 0.6, 'planter'), on(-22, 16.2, 1.2, 1.2, 1.2, 'crate', { r: 0.3 }), on(-20.4, 19.6, 0.9, 0.9, 1.0, 'drum2'),
  // the tank yard: a wall, the tank on its saddles, broken concrete, the substation
  S(13.1, 13.5, 1, 6.6, 2.4, 'lanewall'), on(K.x, K.z, K.l, K.r * 2, K.r * 2 + 0.3, 'tank'), on(20.4, -0.6, 1.6, 1.2, 0.9, 'rubble'), on(17.6, 9.8, 1.8, 1.4, 1.0, 'rubble'), on(11.6, 10.8, 1.2, 1.2, 1.2, 'crate', { r: 0.2 }),
  S(20.6, 24.2, 10.4, 13.6, 0.35, 'pad'), on(22.4, 12, 1.6, 1.2, 2.2, 'xfmr'),
  // the east end, over the sea: a guard post of sandbags and a container
  on(31, -5.2, 2.44, 6.06, 2.6, 'box', { r: 0.1 }), on(29.2, 0, 2.4, 0.7, 1.0, 'sandbag', { r: 0.3 }), on(33.6, -1.4, 1.2, 1.2, 1.2, 'crate', { r: 0.3 }),
];
const edges: Solid[] = [
  ...PERIMETER.flatMap((l) => line(l, WALL_H, 'pwall')), ...SHORE.flatMap((l) => line(l, PARAPET, 'seawall')),
  // nothing lifts anyone over the plant
  S(-HX, HX, -HZ, HZ, 16, 'edge', { b: 9, soft: true }),
];

const at = (x: number, z: number, yaw: number, y = 0): Spawn => ({ x, y, z, yaw }), EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = 0, SOUTH = Math.PI;
const roofOf = ([x0, x1, z0, z1]: Box, b: number): [number, number, number, number, number] => [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 2 * T, z1 - z0 + 2 * T, b];
/** Fab 1's hall and the block on its front, Fab 2's stores and its assembly floor: [x, z, w, d, height] */
export const OP55_ROOFS = [roofOf(FAB1, H1), roofOf(FAB1B, H1), roofOf(STORE, ROOF2), roofOf(FLOOR, ROOF3)];
export const OP55_RAW = {
  id: 'op55', name: 'Operation 55', halfX: HX, halfZ: HZ, side: 'x' as const, home: 5,
  solids: [...fab1, ...fab2, ...bunkers, ...gate, ...yard, ...edges],
  spawns: [
    at(-34.2, -6.8, EAST), at(-34.6, -3.2, EAST), at(-28.2, -22.8, SOUTH), at(-22, 20.6, NORTH), at(-29.8, 7.6, EAST),
    at(34.8, -7.4, WEST), at(34.8, -3.4, WEST), at(26.4, -23.4, SOUTH), at(22.6, -27.8, SOUTH), at(26.8, -12.2, WEST),
    // further in
    at(-18.2, -26, SOUTH), at(-27.6, 6.6, EAST), at(-13.2, 18.4, EAST), at(-21.8, -17.9, NORTH), at(-10.6, 4, EAST),
    at(9.6, -26, SOUTH), at(22.2, 9, WEST), at(26.6, -4.2, WEST), at(8.8, 4.8, WEST), at(-1.2, -14.6, SOUTH),
  ] as Spawn[],
  targets: [[-11, -22, EAST], [-2, -14, SOUTH], [1.2, -20.5, WEST], [-7, 6, EAST], [4, 8.2, NORTH], [-24.1, -23, SOUTH, TUNNEL.top], [-10.4, 0.6, EAST, M.y], [-20, -5.5, EAST], [6, -3.4, WEST], [-1.6, -5.6, EAST, SOLAR.top], [TOWER.x, TOWER.z - 0.4, SOUTH, TOWER.cab], [19.4, -17, SOUTH], [9, -20, NORTH], [16, 7, NORTH], [-22.6, 1.6, EAST], [-9, 18.8, NORTH], [28.4, -1, WEST], [1.6, 2.6, NORTH]].map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw })) as TargetSpot[],
};
