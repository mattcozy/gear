// The Stack, 61 x 35 m: a security training campus at midday. Middle: the training tower, three levels, with a ramp from the west and stairs from the east and south.
// North: the shoot-house (west), running lanes, low walls and the drone pad, the motion-capture tent (east). South: the street front (west), two run-through modules, the briefing pavilion (east).
import type { Solid } from './solid';
import type { GameMap, Spawn, TargetSpot } from './dockyard';

const PI = Math.PI;
export const HX = 30.5, HZ = 17.5, L1 = 3, L2 = 6, WALL = 2.8;
/** the tower: the deck round it, the room on it, where the doors are, the roof */
export const TOWER = { x0: -4.4, x1: 4.4, z0: -4.8, z1: 5.6, rx: 2.8, rz0: -3.2, rz1: 2.4, top: 9, ramp: { z: -1.4, w: 1.7, from: -12.4 }, east: { z: 2.5, w: 1.6, from: 9.4 }, south: { x: 0, w: 1.9, from: 10.6 }, doorN: -2, doorS: 2, low: { west: 1.2, east: -2 } };
export const HOUSE = { x0: -24.5, x1: -11.4, z0: -17.1, z1: -7 }, TENT = { x0: 11.4, x1: 24.6, z0: -17, z1: -7.4, eave: 3.6, top: 5.4 }, STREET = { x0: -24.5, x1: -11.4, z0: 9.2, z1: 14.3, mid: -18, top: 6.4 }, PAV = { x0: 12, x1: 24.6, z0: 9, z1: 16.6, h: 3.6 };
/** container-sized rooms open at both ends: x, z, turn, what is in them */
export const MODULES = [[-7.6, 13.2, 0.37, 'LOCKERS'], [7.6, 13.2, -0.37, 'ARMOURY']] as const;
export const MODULE = { L: 6.4, W: 3, H: 2.8 };

const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
const span = (kind: string, x0: number, z0: number, x1: number, z1: number, h: number, o: Partial<Solid> = {}) => s(kind, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, o);
type Hole = [number, number, number?, number?]; // from, to, sill, head
/** a wall along one axis with doors and windows cut in it. `at` is its middle line */
const wall = (kind: string, axis: 'x' | 'z', at: number, a: number, b: number, h: number, holes: Hole[] = [], t = 0.16, base = 0): Solid[] => {
  const out: Solid[] = [], put = (p: number, q: number, lo: number, hi: number) => { if (q - p > 0.01 && hi - lo > 0.01) out.push(s(kind, axis === 'x' ? (p + q) / 2 : at, axis === 'x' ? at : (p + q) / 2, axis === 'x' ? q - p : t, axis === 'x' ? t : q - p, hi, lo ? { b: lo } : {})); };
  let from = a; for (const [p, q, sill = 0, head = 2.3] of holes) { put(from, p, base, h); if (sill) put(p, q, base, base + sill); put(p, q, base + head, h); from = q; } put(from, b, base, h); return out;
};
const flight = (kind: string, x: number, z: number, dx: number, dz: number, w: number, n: number, from: number, to: number): Solid[] => Array.from({ length: n }, (_, i) => { const h = from + ((to - from) * (i + 1)) / n; return s(kind, x + dx * (i + 0.5), z + dz * (i + 0.5), dx ? Math.abs(dx) : w, dz ? Math.abs(dz) : w, h, { b: Math.max(from, h - 0.32) }); });
const rail = (x0: number, z0: number, x1: number, z1: number, y: number) => s('trail', (x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.07, Math.abs(z1 - z0) + 0.07, y + 1.05, { b: y, soft: true });
/** glass on a rail: stops people, not bullets */
const glass = (x0: number, z0: number, x1: number, z1: number, b: number, h: number) => s('tglass', (x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.05, Math.abs(z1 - z0) + 0.05, h, { b, soft: true });

export const SILL = 0.68;
const T = TOWER, R = T.rx, A = L1 - 0.22, B = L2 - 0.22;
const tower: Solid[] = [
  // ground: a room you run through on the slant, under a deck on columns
  ...wall('tmod', 'x', T.rz0, -R, R, A, [[-1.2, 1.2, 1.05, 2.1]]), ...wall('tmod', 'x', T.rz1, -R, R, A, [[-2, 0.4, 1.05, 2.1]]),
  ...wall('tmod', 'z', -R, T.rz0 + 0.08, T.rz1 - 0.08, A, [[T.low.west - 0.8, T.low.west + 0.8]]), ...wall('tmod', 'z', R, T.rz0 + 0.08, T.rz1 - 0.08, A, [[T.low.east - 0.8, T.low.east + 0.8]]),
  s('tcore', 0.1, -0.5, 1.5, 1.1, A), s('tcase', -2.2, -2.5, 1, 0.6, 1.1), s('tcase', 2.25, 1.6, 0.7, 1.2, 0.8),
  ...[[T.x0 + 0.16, T.z0 + 0.16], [T.x1 - 0.16, T.z0 + 0.16], [T.x0 + 0.16, T.z1 - 0.16], [T.x1 - 0.16, T.z1 - 0.16], [T.x0 + 0.16, 0.9], [T.x1 - 0.16, 0.2], [-1.4, T.z1 - 0.16], [1.4, T.z1 - 0.16]].map(([x, z]) => s('tcol', x, z, 0.26, 0.26, A)),
  // first deck, and the room on it
  span('tdeck', T.x0, T.z0, T.x1, T.z1, L1, { b: A }),
  ...wall('tmod', 'x', T.rz0, -R, R, B, [[T.doorN - 0.65, T.doorN + 0.65]], 0.16, L1), ...wall('tmod', 'x', T.rz1, -R, R, B, [[T.doorS - 0.65, T.doorS + 0.65]], 0.16, L1),
  ...wall('tmod', 'z', -R, T.rz0 + 0.08, T.rz1 - 0.08, B, [[-1.9, 1.1, 1, 2.2]], 0.16, L1), ...wall('tmod', 'z', R, T.rz0 + 0.08, T.rz1 - 0.08, B, [[-1.9, 1.1, 1, 2.2]], 0.16, L1),
  s('tcase', 1.5, -2.2, 1.6, 0.6, L1 + 1.05, { b: L1 }), s('tcase', -1.6, 1.4, 1.2, 0.7, L1 + 1.05, { b: L1 }),
  // the ways up
  ...flight('tramp', T.ramp.from, T.ramp.z, 0.4, 0, T.ramp.w, 20, 0, L1), ...flight('tstair', T.east.from, T.east.z, -0.5, 0, T.east.w, 10, 0, L1), ...flight('tstair', T.south.x, T.south.from, 0, -0.5, T.south.w, 10, 0, L1),
  ...flight('tstair', 3, -4.05, -0.42, 0, 1.4, 10, L1, L2), ...flight('tstair', -3, 3.25, 0.42, 0, 1.4, 10, L1, L2),
  // the observation room, a landing outside each door
  span('tdeck', -R - 0.08, T.rz0 - 0.08, R + 0.08, T.rz1 + 0.08, L2, { b: B }), span('tdeck', -2.88, -4.8, -1.2, T.rz0 - 0.08, L2, { b: B }), span('tdeck', 1.2, T.rz1 + 0.08, 2.88, 4, L2, { b: B }),
  ...wall('tsill', 'x', T.rz0, -R, R, L2 + SILL, [[T.doorN - 0.65, T.doorN + 0.65, 0, SILL]], 0.14, L2), ...wall('tsill', 'x', T.rz1, -R, R, L2 + SILL, [[T.doorS - 0.65, T.doorS + 0.65, 0, SILL]], 0.14, L2),
  ...wall('tsill', 'z', -R, T.rz0 + 0.07, T.rz1 - 0.07, L2 + SILL, [], 0.14, L2), ...wall('tsill', 'z', R, T.rz0 + 0.07, T.rz1 - 0.07, L2 + SILL, [], 0.14, L2),
  glass(-1.35, T.rz0, R, T.rz0, L2 + SILL, T.top - 0.3), glass(-R, T.rz1, 1.35, T.rz1, L2 + SILL, T.top - 0.3), glass(-R, T.rz0, -R, T.rz1, L2 + SILL, T.top - 0.3), glass(R, T.rz0, R, T.rz1, L2 + SILL, T.top - 0.3),
  ...[-1, 1].flatMap((q) => [T.rz0, T.rz1].map((z) => s('tpost', q * R, z, 0.16, 0.16, T.top - 0.3, { b: L2 }))), s('tdesk', 0.3, -0.4, 2.2, 0.9, L2 + 0.95, { b: L2 }),
  span('troof', -R - 0.7, T.rz0 - 0.7, R + 0.7, T.rz1 + 0.7, T.top, { b: T.top - 0.3 }), span('air', -R - 0.7, T.rz0 - 0.7, R + 0.7, T.rz1 + 0.7, 16, { b: T.top, soft: true }),
  // rails, with gaps where people climb on and where they can drop off
  rail(T.x0 + 0.05, T.z0 + 0.05, -1.5, T.z0 + 0.05, L1), rail(1.2, T.z0 + 0.05, T.x1 - 0.05, T.z0 + 0.05, L1), rail(T.x0 + 0.05, T.z0 + 0.05, T.x0 + 0.05, -2.3, L1), rail(T.x0 + 0.05, -0.5, T.x0 + 0.05, 3, L1), rail(T.x0 + 0.05, 4.3, T.x0 + 0.05, T.z1 - 0.05, L1),
  rail(T.x1 - 0.05, T.z0 + 0.05, T.x1 - 0.05, -1.4, L1), rail(T.x1 - 0.05, 0, T.x1 - 0.05, 1.65, L1), rail(T.x1 - 0.05, 3.35, T.x1 - 0.05, T.z1 - 0.05, L1), rail(T.x0 + 0.05, T.z1 - 0.05, -1, T.z1 - 0.05, L1), rail(1, T.z1 - 0.05, T.x1 - 0.05, T.z1 - 0.05, L1),
  rail(-2.83, -4.75, -1.25, -4.75, L2), rail(-2.83, -4.75, -2.83, T.rz0 - 0.1, L2), rail(1.25, 3.95, 2.83, 3.95, L2), rail(2.83, T.rz1 + 0.1, 2.83, 3.95, L2),
];

const H = HOUSE, HH = 2.7, panel = (x: number, z: number, L: number, r: number, h = HH, b = 0) => s('hpanel', x, z, L, 0.16, h, b ? { r, b } : { r });
/** the shoot-house: six numbered rooms open to the sky, wall panels on floor rails, some of them where nobody put them */
const house: Solid[] = [
  ...wall('hwall2', 'z', H.x0, H.z0, H.z1, HH, [[-15, -13.4]]), ...wall('hwall2', 'x', H.z0, H.x0, H.x1, HH), ...wall('hwall2', 'x', H.z1, H.x0, H.x1, HH, [[-22.9, -21.3], [-18.4, -16.4, 1.05, 2.05], [-14.2, -12.6]]), ...wall('hwall2', 'z', H.x1, H.z0, H.z1, HH, [[-15.4, -14, 1.05, 2.05], [-11.4, -9.8]]),
  ...wall('hwall2', 'z', -19.7, H.z0, H.z1, HH, [[-14.7, -13.2], [-9.7, -8.2]]), ...wall('hwall2', 'x', -12.2, H.x0, -19.7, HH, [[-22.2, -20.7]]), ...wall('hwall2', 'x', -11.6, -19.7, -15.2, HH, [[-17.6, -16.1]]), ...wall('hwall2', 'z', -15.2, H.z0, H.z1, HH, [[-14.4, -12.9], [-10.7, -9.2]]),
  panel(-13.3, -12.6, 1.6, 0.5), s('hpanel', -22.6, -9.6, 1.7, 0.16, 1.5, { r: -0.35 }), s('hpanel', -17.4, -14, 1.5, 0.16, 1.5, { r: 1.1 }), s('hpanel', -17.3, -9.2, 1.4, 0.16, 1.5, { r: 0.2 }),
  // three it has started to stack
  panel(-17.6, -13.2, 2.4, 0.35, 4.05, 2.72), panel(-20.3, -15.4, 2, 1.25, 4.05, 2.72), panel(-15.6, -10.2, 2.2, 1.35, 4.05, 2.72),
  s('tw', -17.4, -16.5, 2.4, 0.9, 2.3), s('hblock', -23.7, -16.3, 1.2, 1.2, 1.1), s('hblock', -12.2, -16.3, 1.2, 1.2, 1.1), s('hblock', -20.6, -7.7, 1.2, 0.9, 0.8),
];
/** a foam ramp made of thin slices, drawn as one slope */
export const WEDGE = { x: 15.4, z: -10.3, L: 1.8, w: 1.3, h: 0.8, n: 6 };
const E = TENT;
/** the motion-capture tent: open to the west, a way out south and east */
const tent: Solid[] = [
  ...wall('mwall2', 'x', E.z0, E.x0, E.x1, E.eave, [], 0.14), ...wall('mwall2', 'x', E.z1, E.x0, E.x1, E.eave, [[E.x0 + 0.3, E.x0 + 1.9, 0, 2.6], [15.2, 17.6, 1.05, 2.3], [20.6, 22.6, 0, 2.6]], 0.14), ...wall('mwall2', 'z', E.x1, E.z0, E.z1, E.eave, [[-15.4, -13.8, 0, 2.4]], 0.14), ...wall('mwall2', 'z', E.x0, E.z0, E.z1, E.eave, [[-15, -9.4, 0, 3.2]], 0.14),
  span('mroof', E.x0, E.z0, E.x1, E.z1, E.eave + 0.4, { b: E.eave }), span('air', E.x0, E.z0, E.x1, E.z1, 14, { b: E.eave + 0.4, soft: true }),
  s('mblock', 15.6, -13.8, 1.6, 0.8, 0.55), s('mblock', 15.6, -13, 1.6, 0.8, 1.1), ...Array.from({ length: WEDGE.n }, (_, i) => s('mwedge', WEDGE.x + (i + 0.5) * (WEDGE.L / WEDGE.n), WEDGE.z, WEDGE.L / WEDGE.n, WEDGE.w, (WEDGE.h * (i + 1)) / WEDGE.n)), ...[0.38, 0.76, 1.14].map((h, i) => s('mblock', 18.7 + i * 0.72, -12.4, 0.72, 1.2, h)), s('mdesk', 22.6, -10.1, 0.9, 2.6, 0.78), s('mrack', 24, -11.4, 0.8, 1.2, 2), s('mcase', 13.2, -16.3, 1.6, 0.8, 1), s('mcase', 19.6, -16.4, 1.2, 0.8, 1.1), s('mframe', 20.9, -14.8, 0.18, 1.9, 2.3),
];
const F = STREET;
/** a street that is only as deep as it needs to be: two shops with real doors, open to the sky behind the front */
const street: Solid[] = [
  ...wall('sfront', 'x', F.z0, F.x0, F.x1, F.top, [[-23.9, -21.5, 0.8, 2.4], [-20.9, -19.4, 0, 2.4], [-16.8, -14.4, 0.55, 2.5], [-13.8, -12.3, 0, 2.4]], 0.28), ...wall('sback', 'z', F.x0, F.z0 + 0.14, F.z1, WALL, [[11.2, 12.8]]), ...wall('sback', 'z', F.x1, F.z0 + 0.14, F.z1, WALL, [[10.4, 12.2, 1, 2.2]]),
  ...wall('sback', 'x', F.z1, F.x0, F.x1, WALL, [[-22.8, -21.2], [-16.2, -14.6]], 0.16), ...wall('sback', 'z', F.mid, F.z0 + 0.14, F.z1, WALL, [[12, 13.5]]),
  span('air', F.x0, F.z0 - 0.14, F.x1, F.z0 + 0.14, 14, { b: F.top, soft: true }), s('sbar', -20.6, 13.3, 0.7, 1.7, 1.05), s('stable', -22.8, 10.6, 0.9, 0.9, 0.75), s('sbar', -13.5, 13.2, 2.4, 0.7, 1.05), s('sshelf', -17.4, 10.6, 0.5, 2, 1.7),
];
const P = PAV, pcol = (x: number, z: number) => s('pcol', x, z, 0.24, 0.24, P.h);
/** the briefing pavilion: a roof on posts, a wall of screens at the back, folding chairs */
const pavilion: Solid[] = [
  span('proof', P.x0 - 0.5, P.z0 - 0.5, P.x1 + 0.3, P.z1 + 0.3, P.h + 0.3, { b: P.h }), span('air', P.x0 - 0.5, P.z0 - 0.5, P.x1 + 0.3, P.z1 + 0.3, 14, { b: P.h + 0.3, soft: true }), ...[P.x0, 16.2, 20.4, P.x1].flatMap((x) => [pcol(x, P.z0), pcol(x, P.z1)]),
  s('pscreens', 24.2, 12.3, 0.4, 4.4, 3), s('plectern', 22.2, 15.2, 0.7, 0.6, 1.15), s('pchairs', 15, 11.2, 0.55, 2.4, 0.86), s('pchairs', 15, 14.4, 0.55, 2.2, 0.86), s('pchairs', 17.6, 11.2, 0.55, 2.4, 0.86), s('pchairs', 17.6, 14.4, 0.55, 2.2, 0.86), s('pbar', 20.6, 9.2, 2.4, 0.7, 1.05), s('pscreen2', 13, 16.6, 2, 0.16, 2.2), s('pscreen2', 18.3, 16.6, 3.6, 0.16, 2.2), s('pscreen2', 12, 14.6, 0.16, 2.6, 2.4), s('pscreen2', 20.4, 11.8, 0.16, 1.8, 2.4),
];
/** a run-through module: two sides, a roof, benches or a counter down one side */
const modules: Solid[] = MODULES.flatMap(([x, z, r, what]) => { const M = MODULE, c = Math.cos(r), n = Math.sin(r), at = (u: number, v: number): [number, number] => [x + u * c + v * n, z - u * n + v * c], q = what === 'ARMOURY' ? 1 : -1; return [s('modwall', ...at(0, -M.W / 2 + 0.07), M.L, 0.14, M.H, { r }), s('modwall', ...at(0, M.W / 2 - 0.07), M.L, 0.14, M.H, { r }), s('modroof', x, z, M.L, M.W, M.H, { r, b: M.H - 0.15, label: what }), s('modbench', ...at(q * 0.4, M.W / 2 - 0.45), 3.4, 0.62, what === 'ARMOURY' ? 1 : 0.46, { r, label: what })]; });

const low = (x: number, z: number, L: number, r = 0, h = 1.05) => s('lowwall', x, z, L, 0.36, h, { r }), board = (x: number, z: number, L: number, r: number, h = 1.9) => s('board', x, z, L, 0.3, h, { r });
const bed = (x: number, z: number, w: number, d: number, label = '') => s('treebed', x, z, w, d, 0.5, { label }), trunk = (x: number, z: number) => s('trunk', x, z, 0.2, 0.2, 5), bot = (x: number, z: number, r = 0) => s('targetbot', x, z, 0.5, 0.5, 1.75, { r });
const mir = (l: Solid[]) => l.flatMap((q) => [q, { ...q, x: -q.x, r: q.r ? -q.r : undefined }]);
const yard: Solid[] = [
  s('edge', 0, -HZ - 0.5, HX * 2 + 2, 1, 14, { soft: true }), s('edge', 0, HZ + 0.5, HX * 2 + 2, 1, 14, { soft: true }), s('edge', -HX - 0.5, 0, 1, HZ * 2 + 2, 14, { soft: true }), s('edge', HX + 0.5, 0, 1, HZ * 2 + 2, 14, { soft: true }),
  // the arrivals wall at each end, its gate, and the screen behind the gate
  ...mir([s('gwall', -25, -3.6, 0.3, 4.4, 3), s('gwall', -25, 5.4, 0.3, 5.2, 3), s('gate', -21.2, 0.6, 0.34, 5.2, 2.8), s('gbeam', -25, 0.7, 0.36, 4.2, 3.1, { b: 2.4 }), s('canopy', -27.9, 3.6, 4.4, 5, 2.9, { b: 2.7 }), s('ccol', -26.1, 1.3, 0.2, 0.2, 2.7), s('ccol', -26.1, 5.9, 0.2, 0.2, 2.7), s('ccol', -30, 1.3, 0.2, 0.2, 2.7), s('ccol', -30, 5.9, 0.2, 0.2, 2.7), s('kiosk2', -28.6, -8, 1.6, 2.6, 2.5), s('kiosk2', -28.8, 9.6, 1.6, 2.6, 2.5), s('cbench', -30, 3.6, 0.5, 2.6, 0.46)]),
  // north: low walls with raised ends, two solar shelters, the drone pad
  ...mir([low(-3.9, -9, 3.4), s('waterb', -8.4, -9, 3, 0.5, 1), s('lowwall', -2.4, -9, 0.9, 0.36, 1.7), s('canopy', -7, -15.4, 5.4, 2.6, 2.9, { b: 2.7 }), ...[-9.4, -4.6].flatMap((x) => [-16.4, -14.4].map((z) => s('ccol', x, z, 0.14, 0.14, 2.7))), s('cbench', -7, -16.3, 3.6, 0.5, 0.46)]),
  s('drone', 0, -13.4, 2.6, 2.6, 0.95, { r: 0.3 }), s('dcase', -2, -16.6, 1.2, 0.8, 0.95), s('dcase', 1.9, -16.7, 0.9, 0.9, 1.2), s('mast2', 10, -11.9, 0.7, 0.7, 12), s('charge2', -9.9, -12.2, 1.1, 0.7, 1.9),
  // middle, west and east
  s('bscreen', -6.3, -6.7, 2, 0.4, 1.95, { r: PI / 2 + 0.2 }), board(6.1, -6.9, 2.4, PI / 2 - 0.25), board(-13.8, 0.6, 2.8, PI / 2 + 0.12), board(13.8, 0.8, 2.8, PI / 2 - 0.12), board(-12.4, 6, 2.8, 0.95), board(12.6, 5.4, 2.8, 1.05), board(-6.8, 5, 2.4, -1.25), s('bscreen', 7.2, 5.4, 1.9, 0.4, 1.95, { r: 1.15 }), board(-13, -4.3, 2.8, PI / 2 + 0.15), board(13.2, -4.4, 2.8, PI / 2 - 0.15), board(-2.8, 13.2, 3, PI / 2 - 0.1, 2.2), board(-11.9, 16.4, 2, PI / 2, 2.2), board(11.2, 16.3, 2.2, PI / 2, 2.2), board(-24.4, 15.4, 2, PI / 2, 2.2), board(23, -4.6, 2.2, PI / 2 + 0.12, 2.2), board(-23, -4.6, 2.2, PI / 2 - 0.12, 2.2), board(4, -14.6, 3, PI / 2 + 0.3, 2.2), board(-4.2, -12, 2.4, PI / 2 + 0.2, 2.2),
  s('waterb', -4.4, 8.8, 3, 0.5, 1, { r: -0.5 }), s('waterb', 4.2, 8.6, 3, 0.5, 1, { r: 0.7 }), s('kitpile', -9.4, 2.7, 1.6, 1.2, 1.2, { r: 0.3 }), s('bscreen', 8.8, -3.4, 1.9, 0.4, 1.95, { r: 0.25 }), s('kitpile', -16.6, -1.2, 1.7, 1.2, 1.3, { r: -0.2 }), s('shellcar', 17, -1.5, 4.3, 1.75, 1.42, { r: 0.12 }),
  ...mir([s('canopy', -17.4, -1.4, 4.8, 3, 3.1, { b: 2.9 }), ...[-19.6, -15.2].flatMap((x) => [-2.7, -0.1].map((z) => s('ccol', x, z, 0.14, 0.14, 2.9)))]), 
  s('cartbox', -8, -4.4, 1.7, 1.1, 1.15, { r: 0.3 }), s('cartbox', 16.8, 2.6, 1.7, 1.1, 1.15, { r: -0.3 }), s('cartbox', -18.4, 2, 1.7, 1.1, 1.15, { r: 1.2 }), s('cartbox', 9.4, 9.2, 1.7, 1.1, 1.15, { r: 0.5 }), s('buggy', 0.3, 15.6, 3.2, 1.5, 1.35, { r: 0.12 }),
  bed(-18.4, -4.2, 1.7, 1.7), trunk(-18.4, -4.2), bed(18.4, 6, 1.7, 1.7), trunk(18.4, 6), bed(-17.6, 5, 1.8, 1.2), trunk(-17.6, 5), bed(19.2, -5.2, 1.8, 1.2), trunk(19.2, -5.2), bed(-28.4, 14.6, 1.7, 1.7), trunk(-28.4, 14.6), bed(28.4, 14.6, 1.7, 1.7), trunk(28.4, 14.6), bed(-28.2, -13.8, 1.7, 1.7), trunk(-28.2, -13.8), bed(28.2, -13.8, 1.7, 1.7), trunk(28.2, -13.8),
  bot(10.6, -5.6), bot(-10.8, -5.2), bot(11, 2.4, 0.6), bot(-10.6, 8.4, 0.3), bot(-22.4, 7.4), bot(21.6, -5.6, 0.4),
];

const W = -PI / 2, EA = PI / 2, at = (x: number, z: number, yaw: number): Spawn => ({ x, y: 0, z, yaw });
export const STACK: GameMap = {
  id: 'stack', name: 'The Stack', halfX: HX, halfZ: HZ, side: 'x', home: 6, solids: [...tower, ...house, ...tent, ...street, ...pavilion, ...modules, ...yard],
  spawns: [
    at(-27.4, -4, W), at(-29.4, -5.2, W), at(-29.2, 3.4, W), at(-27.4, 5, W), at(-29.4, 6.8, W), at(-29.6, -2.8, W),
    at(27.4, -4, EA), at(29.4, -5.2, EA), at(29.2, 3.4, EA), at(27.4, 5, EA), at(29.4, 6.8, EA), at(29.6, -2.8, EA),
    at(-26.4, -15.8, W), at(26.4, -11.4, EA), at(-26.4, 16, W), at(28.6, 12.4, EA), at(-19.6, 16, W), at(-22, -14.6, W), at(22.8, -16, EA), at(-29.4, -11.4, W), at(29, -16.4, EA), at(-29.4, 12.2, W),
  ],
  targets: [
    { x: 1.6, y: 0, z: -7, yaw: PI / 2 }, { x: -1, y: L1, z: -1, yaw: 0.4 }, { x: 1.6, y: L2, z: 1.2, yaw: PI }, { x: -21.6, y: 0, z: -14.2, yaw: -1 }, { x: -13.4, y: 0, z: -10.4, yaw: 1.6 }, { x: 18, y: 0, z: -14.8, yaw: 1.2 },
    { x: -22, y: 0, z: 12.4, yaw: 0.8 }, { x: -15.6, y: 0, z: 11.6, yaw: 0.4 }, { x: 20, y: 0, z: 13, yaw: 1.6 }, { x: 14.6, y: 0, z: 6.2, yaw: 1.4 }, { x: -13.6, y: 0, z: 3.6, yaw: -0.8 },
  ] as TargetSpot[],
};
