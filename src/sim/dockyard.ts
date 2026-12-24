// Dockyard Grid, 50 x 45 m. The middle 34 x 34 m is Matt's drawing, piece for piece. Around it: two spawn yards and two flank lanes.
import type { Solid } from './solid';

const PI = Math.PI, UP = 3;
export const CONTAINER = { length: 6.06, width: 2.44, height: 2.6 };
const { length: CL, width: CW, height: CH } = CONTAINER;

export interface Spawn { x: number; y: number; z: number; yaw: number }
export interface TargetSpot { x: number; y: number; z: number; yaw: number }
export interface GameMap {
  id: string; name: string; halfX: number; halfZ: number;
  solids: Solid[]; spawns: Spawn[]; targets: TargetSpot[];
  /** the two teams start at opposite ends of this axis */
  side: 'x' | 'z';
  /** the first this-many spawns are team 0's end, the next this-many team 1's */
  home: number;
  /** height of the bare floor, where it isn't 0 */
  ground?: (x: number, z: number) => number;
  /** standing in water here? */
  wet?: (x: number, z: number) => boolean;
  /** drop below this height and you die. Only maps with an edge to go over have one */
  fall?: number;
  /** indoor maps: the openings in the roof, for whatever comes from the sky */
  gaps?: { x: number; z: number; w: number; d: number }[];
}

const box = (x: number, z: number, r: number, color: string, label: string, o: Partial<Solid> = {}): Solid => ({ x, z, w: CW, d: CL, h: CH, r, kind: 'container', color, label, ...o });
const rail = (x0: number, z0: number, x1: number, z1: number): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + 0.08, d: Math.abs(z1 - z0) + 0.08, h: UP + 1.05, b: UP, kind: 'rail', soft: true });
const leg = (x: number, z: number): Solid => ({ x, z, w: 0.22, d: 0.22, h: UP - 0.15, kind: 'leg' });
const deck = (x: number, z: number, w: number, d: number): Solid => ({ x, z, w, d, h: UP, b: UP - 0.2, kind: 'deck' });
const panel = (x: number, z: number, w: number, d: number, tall: number): Solid => ({ x, z, w, d, h: UP + tall, b: UP, kind: 'panel' });
const crate = (x: number, z: number, s: number, r = 0, b?: number): Solid => ({ x, z, w: s, d: s, h: s + (b ?? 0), r, kind: 'crate', ...(b ? { b } : {}) });
const pallets = (x: number, z: number, h: number, r: number): Solid => ({ x, z, w: 1.3, d: 1.1, h, r, kind: 'pallets' });
const forklift = (x: number, z: number, r: number): Solid => ({ x, z, w: 1.2, d: 2.5, h: 2.1, r, kind: 'forklift' });
const barrier = (x: number, z: number, r = 0, d = 3): Solid => ({ x, z, w: 0.62, d, h: 1.06, r, kind: 'barrier' });
/** ten steps up to the platforms, starting at the low end and running dx/dz per step */
const stairs = (x: number, z: number, dx: number, dz: number, width: number): Solid[] =>
  Array.from({ length: 10 }, (_, i) => { const h = (UP * (i + 1)) / 10; return { x: x + dx * i, z: z + dz * i, w: dx ? Math.abs(dx) : width, d: dz ? Math.abs(dz) : width, h, b: Math.max(0, h - 0.32), kind: 'stair', r: 0, label: dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z' }; });
/** a container open at both ends, so you can run through it */
const tunnel = (x: number, z: number, along: 'x' | 'z', color: string, label: string): Solid[] => {
  const o = CW / 2 - 0.05, wall = (q: number): Solid => along === 'x' ? { x, z: z + q * o, w: CL, d: 0.1, h: CH, kind: 'tunnel-part' } : { x: x + q * o, z, w: 0.1, d: CL, h: CH, kind: 'tunnel-part' };
  return [wall(-1), wall(1), { x, z, w: along === 'x' ? CL : CW, d: along === 'x' ? CW : CL, h: CH, b: CH - 0.1, kind: 'tunnel', color, label }];
};

const HX = 25, HZ = 22.5;
const edge = (x: number, z: number, w: number, d: number): Solid => ({ x, z, w, d, h: 12, kind: 'edge', soft: true });

const centre: Solid[] = [
  box(-1.7, 11.2, PI / 2, '#5d3a2c', 'KRGU 4471'), box(-1.5, 8.66, PI / 2, '#4d6470', 'NORR 2080'),
  box(7.4, -0.2, 0, '#7a2f24', 'KRGU 9013'), box(9.94, -0.5, 0, '#6d6a5c', 'TIDE 3312'),
  // three in a row with one dropped across the top at an angle
  box(2.7, -1.6, 0.05, '#3f5a48', 'TIDE 0077'), box(-1.6, -1.2, 0.05, '#8a5a22', 'KRGU 1156'), box(-5.4, 0.1, 0.1, '#39546b', 'NORR 6604'),
  box(-3.5, -0.9, -PI / 4 - 0.2, '#7c2a22', 'KRGU 7008', { b: CH, h: CH * 2 }),
  box(-10.9, -2.2, 0.04, '#55604a', 'TIDE 5520'), box(1.1, -9.6, PI / 2 + 0.03, '#4a4f55', 'NORR 1919'), box(-8.2, -10.6, -0.42, '#6a4a30', 'KRGU 3365'),
  box(-9.6, 7.4, PI / 4 + 0.1, '#5b3230', 'TIDE 8841'), crate(-11.7, 9.3, 1.25, 0.5),
  ...tunnel(2.6, 15.28, 'x', '#5a5f3e', 'TIDE 2468'),
  forklift(-12.9, -13.4, 0.9), forklift(-13.9, 12.2, 1.9), forklift(9.6, 8.2, -0.9),
  crate(-15.9, 4.6, 1.3, 0.1), crate(2.5, 8.4, 1.2, 0.15), crate(15.2, 4.6, 1.3, 0.1), crate(15.4, 6.1, 1.2, -0.15), crate(15.25, 5.3, 1.1, 0.3, 1.3),
  pallets(13.6, 11.6, 1.1, 0.2), pallets(6, 5.6, 0.95, -0.3),
  // west platform and the catwalk across the yard
  deck(-14.2, -1.6, 2.6, 8.4), deck(-2, -6.7, 22, 1.8), deck(-14.2, -6.7, 2.6, 1.8),
  ...stairs(13.75, -6.7, -0.5, 0, 1.8), ...stairs(-14.2, 7.35, 0, -0.5, 1.6),
  rail(-15.5, -5.8, -15.5, 2.6), rail(-15.5, 2.6, -15.02, 2.6), rail(-13.38, 2.6, -12.9, 2.6), rail(-12.9, -5.8, -12.9, -1.2), rail(-12.9, 0.6, -12.9, 2.6), rail(-15.5, -5.8, -15.5, -7.6),
  rail(-15.5, -7.6, -6.6, -7.6), rail(-4.6, -7.6, 9, -7.6), rail(-12.9, -5.8, -3.4, -5.8), rail(-1.4, -5.8, 9, -5.8),
  panel(-7, -7.55, 2.6, 0.08, 1.5), panel(4.4, -5.85, 2.6, 0.08, 1.5), panel(-0.2, -7.2, 0.08, 0.85, 1.9), panel(-13.6, -3.6, 1.4, 0.08, 2.3),
  ...[[-15.4, -7.5], [-13, -5.9], [-15.4, 2.5], [-13, 2.5], [-6, -5.9], [-6, -7.5], [1.4, -5.9], [1.4, -7.5], [8.8, -5.9], [8.8, -7.5]].map(([x, z]) => leg(x, z)),
  // north platform with its own stairs
  deck(1, -14.6, 8, 2.8), ...stairs(9.75, -14.6, -0.5, 0, 1.6),
  rail(-3, -16, 5, -16), rail(-3, -13.2, 0, -13.2), rail(1.8, -13.2, 5, -13.2), rail(-3, -16, -3, -13.2),
  ...[[-2.9, -13.3], [4.9, -13.3], [-2.9, -15.9], [4.9, -15.9]].map(([x, z]) => leg(x, z)),
  panel(-3, -14.6, 0.08, 2.8, 2.3), panel(-0.9, -13.2, 4.2, 0.08, 2.3),
];

const outer: Solid[] = [
  edge(0, -HZ - 0.5, HX * 2 + 2, 1), edge(0, HZ + 0.5, HX * 2 + 2, 1), edge(-HX - 0.5, 0, 1, HZ * 2 + 2), edge(HX + 0.5, 0, 1, HZ * 2 + 2),
  // west yard: a broken wall of containers screens the spawn, with three ways out
  box(-19.3, -11.6, 0, '#4d6470', 'NORR 3141'), box(-19.3, -11.6, 0.03, '#6d6a5c', 'TIDE 1207', { b: CH, h: CH * 2 }), box(-19.4, -1.3, 0.06, '#5d3a2c', 'KRGU 8080'), box(-19.2, 11.8, -0.05, '#3f5a48', 'TIDE 6650'),
  barrier(-20.3, 5.3, 0.12), crate(-20.9, -15.6, 1.3, 0.2), crate(-17.4, -3.3, 1.2, 0.1), pallets(-22.2, 17.4, 1.1, 0.3),
  // east yard, the same idea turned round
  box(19.3, 11.4, 0, '#7a2f24', 'KRGU 5523'), box(19.3, 11.4, -0.04, '#39546b', 'NORR 4410', { b: CH, h: CH * 2 }), box(19.5, 0.9, -0.06, '#55604a', 'TIDE 9034'), box(19.2, -11.9, 0.05, '#8a5a22', 'KRGU 2719'),
  barrier(20.4, -5.4, 0.1), crate(20.9, 15.7, 1.3, -0.2), crate(17.4, 2.7, 1.2, 0.2), pallets(22.3, -17.2, 1.1, -0.2),
  // north lane: along the back fence, behind the north platform
  ...tunnel(-9.6, -19.4, 'x', '#6a4a30', 'KRGU 0412'), box(9.4, -20, PI / 2 + 0.04, '#4a4f55', 'NORR 7733'), barrier(1.2, -19.2, PI / 2 + 0.1), crate(14.6, -17.6, 1.3, 0.3), crate(5.2, -18.4, 1.25, 0.1), pallets(-16, -17.4, 1.1, 0.4),
  // south lane: the quayside
  box(-9.4, 19.6, PI / 2 - 0.05, '#7c2a22', 'KRGU 6161'), barrier(-2.4, 19.4, PI / 2), crate(-14.4, 17.2, 1.3, 0.2), forklift(8.1, 20.4, 1.4), box(13.6, 19.3, PI / 2, '#5a5f3e', 'TIDE 4040'), crate(9.3, 16.9, 1.3, 0.25), pallets(1.6, 20.6, 0.95, 0.2),
  // the yard crane's four legs
  ...[[-17.2, -16.2], [17.2, -14.6], [-17.2, 15.4], [17.2, 16.2]].map(([x, z]): Solid => ({ x, z, w: 0.9, d: 0.9, h: 13, kind: 'crane-leg' })),
  // dispatch hut in the north-west corner, power unit in the south-east
  { x: -22.6, z: -20.2, w: 3.6, d: 3.2, h: 2.9, kind: 'hut' }, { x: 23, z: 20.4, w: 2.6, d: 2.8, h: 2.2, kind: 'power' },
];

const W = -PI / 2, E = PI / 2, N = 0, S = PI;
const at = (x: number, z: number, yaw: number): Spawn => ({ x, y: 0, z, yaw });
export const DOCKYARD: GameMap = {
  id: 'dockyard', name: 'Dockyard Grid', halfX: HX, halfZ: HZ, side: 'x', home: 6, solids: [...centre, ...outer],
  spawns: [
    at(-23, -12.5, W), at(-23.2, -7.5, W), at(-23, -3.4, W), at(-23.2, 0.8, W), at(-23, 8.5, W), at(-23, 13, W),
    at(23, 12, E), at(23.2, 7, E), at(23, 1.5, E), at(23.2, -3, E), at(23, -8.5, E), at(23, -13, E),
    at(-14.5, -20.3, W), at(3.8, -20.9, S), at(15.8, -20.6, E), at(-15.2, 20.6, W), at(4.4, 18.8, E), at(19.2, 20.6, E), at(-16.8, -9.6, W), at(16.4, 9.4, E), at(13.6, -10.8, N),
  ],
  targets: [
    { x: -6.2, y: 0, z: -4.6, yaw: 1.2 }, { x: 5.1, y: 0, z: 2.6, yaw: 2.4 }, { x: -14.2, y: UP, z: -5.2, yaw: 2.2 }, { x: 6.6, y: UP, z: -6.7, yaw: PI / 2 }, { x: 13, y: 0, z: -2, yaw: PI / 2 },
    { x: -5.6, y: 0, z: 14.2, yaw: 1.7 }, { x: 11.6, y: 0, z: 14, yaw: 0.9 }, { x: -15.6, y: 0, z: 9.6, yaw: 1.6 }, { x: 0.4, y: UP, z: -14.4, yaw: PI }, { x: -4.6, y: 0, z: -17.6, yaw: 1.4 },
    { x: 12.8, y: 0, z: -18.4, yaw: -1.4 },
  ],
};
