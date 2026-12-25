// Dockyard Grid, 61 x 55 m: a container port that runs itself. North: charging bays, the north tunnel, the welded tower. Middle: the grid of containers under the yard crane,
// west deck, catwalk, port control cabin. South: the quay, a site office you run through, a straddle carrier, and a ship moored where the water starts.
import type { Solid } from './solid';
import type { GameMap, Spawn, TargetSpot } from './dockyard';

const PI = Math.PI;
export const UP = 3, CL = 6.06, CW = 2.44, CH = 2.6, FORTY = 12.19;
export const HX = 30.5, HZ = 27.5, QUAY = 27.1;
/** the glass cabin over the north lane, the office made of two containers, the carrier you run under, where the crane stands */
export const CABIN = { x: 1.2, z: -17.8, w: 10, d: 4, top: 5.6, door: [2.2, 3.8] }, OFFICE = { x: -12.5, z: 22.6, w: 9.2, d: 4.9, top: 2.55, doors: [21.5, 23.6], north: [-15, -10.6], south: [-13.8, -11.2] }, STRADDLE = { x: 13.8, z: 22.5, L: 9, gap: 3.5, side: 0.8, low: 3.7 }, LEGS = [[-21, -19.6], [21, -19.6], [-21, 19.2], [21, 19.2]];

const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: Partial<Solid> = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** `label` is number, then what it is: dry, reefer or flat-sided */
const box = (x: number, z: number, r: number, color: string, label: string, o: Partial<Solid> = {}) => s('box', x, z, CW, CL, CH, { r, color, label, ...o });
const TOP = { b: CH, h: CH * 2 };
const rail = (x0: number, z0: number, x1: number, z1: number) => s('rail', (x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.08, Math.abs(z1 - z0) + 0.08, UP + 1.05, { b: UP, soft: true });
const leg = (x: number, z: number) => s('leg', x, z, 0.22, 0.22, UP - 0.15);
const deck = (x: number, z: number, w: number, d: number) => s('deck', x, z, w, d, UP, { b: UP - 0.2 });
const panel = (x: number, z: number, w: number, d: number, tall: number) => s('panel', x, z, w, d, UP + tall, { b: UP });
const barrier = (x: number, z: number, r = 0, d = 3) => s('barrier', x, z, 0.62, d, 1.06, { r });
/** driverless carrier, 6.6 m long. Its deck is a ledge you can climb on */
const agv = (x: number, z: number, r: number, label = '') => s('agv', x, z, 2.5, 6.6, 1.28, { r, label });
const cage = (x: number, z: number, r = 0) => s('cage', x, z, 1.5, 1.2, 1.15, { r });
const pack = (x: number, z: number, r = 0) => s('pack', x, z, 1.9, 1.15, 1.35, { r });
const charger = (x: number, z: number, r = 0) => s('charger', x, z, 1.1, 0.75, 2.1, { r });
const stairs = (x: number, z: number, dx: number, dz: number, width: number): Solid[] =>
  Array.from({ length: 10 }, (_, i) => { const h = (UP * (i + 1)) / 10; return s('stair', x + dx * i, z + dz * i, dx ? Math.abs(dx) : width, dz ? Math.abs(dz) : width, h, { b: Math.max(0, h - 0.32), r: 0, label: dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z' }); });
/** open at both ends */
const tunnel = (x: number, z: number, color: string, label: string): Solid[] => [...[-1, 1].map((q) => s('tunnel-part', x, z + q * (CW / 2 - 0.05), CL, 0.1, CH)), s('tunnel', x, z, CL, CW, CH, { b: CH - 0.1, color, label })];

const centre: Solid[] = [
  box(-2.1, 13.5, PI / 2, '#574842', 'QUILLHAVEN 4471'), box(-1.9, 11.02, PI / 2, '#919391', 'VESSAMER 2080 reefer'),
  box(9, -0.2, 0, '#694c45', 'QUILLHAVEN 9013'), box(11.5, -0.6, 0, '#8b8982', 'OSTRELANE 3312'),
  // three in a row with one dropped across the top at an angle
  box(3.3, -2, 0.05, '#525e57', 'OSTRELANE 0077'), box(-2, -1.5, 0.05, '#887c65', 'QUILLHAVEN 1156'), box(-6.6, 0.1, 0.1, '#4d5964', 'VESSAMER 6604'), box(-4.3, -1.1, -PI / 4 - 0.2, '#6e4841', 'QUILLHAVEN 7008', TOP),
  box(-13.2, -2.7, 0.04, '#6a6f66', 'OSTRELANE 5520'), box(1.3, -11.7, PI / 2 + 0.03, '#585c60', 'VESSAMER 1919 reefer'), box(-10, -13, -0.42, '#766254', 'QUILLHAVEN 3365'),
  box(-11.7, 9.2, PI / 4 + 0.1, '#979896', 'OSTRELANE 8841 reefer'), pack(-14.4, 11.4, 0.5),
  ...tunnel(3.2, 18.6, '#696c5e', 'OSTRELANE 2468'),
  agv(-15.8, -16.2, 0.9), agv(-16.8, 15.2, 1.9, 'reefer'), agv(13.6, 10, -0.9), agv(17.6, -1.4, 0.06, 'dry'),
  s('box', -16.8, 15.2, CW, CL, 1.28 + CH, { b: 1.28, r: 1.9, color: '#8d8f8e', label: 'VESSAMER 5108 reefer' }),
  s('box', 17.6, -1.4, CW, CL, 1.28 + CH, { b: 1.28, r: 0.06, color: '#716251', label: 'OSTRELANE 6172' }), box(8.4, 13.8, 0.12, '#546269', 'VESSAMER 8327'), box(17.6, -16.4, 0.35, '#574842', 'OSTRELANE 4419'), box(-5.6, -17.6, 0.08, '#8b8982', 'QUILLHAVEN 5096'),
  pack(-19.4, 5.6, PI / 2), cage(3.2, 9.7, 0.15), charger(20.2, 6.6, PI / 2), pack(20, 8.4, PI / 2 - 0.15), cage(17.6, 15.4, 0.2), cage(6.2, 7, -0.3), cage(-6.6, 5.2, 0.2),
  // west deck and the catwalk across the yard
  deck(-17.3, -2, 3, 10.2), deck(-17.3, -8.2, 3, 2.2), deck(-2.4, -8.2, 26.8, 2.2), ...stairs(15.75, -8.2, -0.5, 0, 2), ...stairs(-17.3, 7.85, 0, -0.5, 1.9),
  rail(-18.76, -9.26, -18.76, 3.06), rail(-18.76, 3.06, -18.28, 3.06), rail(-16.32, 3.06, -15.84, 3.06), rail(-15.84, -7.14, -15.84, -1.6), rail(-15.84, 0.7, -15.84, 3.06),
  rail(-18.76, -9.26, -8, -9.26), rail(-5.8, -9.26, 11, -9.26), rail(-15.84, -7.14, -4.2, -7.14), rail(-1.8, -7.14, 11, -7.14),
  panel(-8.4, -7.2, 3, 0.1, 1.5), panel(5.4, -7.2, 3, 0.1, 1.5), panel(-0.2, -8.75, 0.1, 1, 1.9), panel(-16.6, -4.4, 1.5, 0.1, 2.3),
  ...[[-18.65, -9.1], [-15.95, -7.25], [-18.65, 2.9], [-15.95, 2.9], [-7, -7.25], [-7, -9.15], [1.8, -7.25], [1.8, -9.15], [10.8, -7.25], [10.8, -9.15]].map(([x, z]) => leg(x, z)),
];
const C = CABIN, cx0 = C.x - C.w / 2, cx1 = C.x + C.w / 2, cz0 = C.z - C.d / 2, cz1 = C.z + C.d / 2, SILL = UP + 0.95, HEAD = 5.25;
const cw = (x: number, z: number, w: number, d: number, b: number, h: number, label = '') => s('cabwall', x, z, w, d, h, { b, label });
/** port control: a glass front over the grid, the stairs at its east end, a door at the front you can drop from */
const cabin: Solid[] = [
  deck(C.x, C.z, C.w, C.d), ...stairs(cx1 + 4.75, C.z, -0.5, 0, 1.8), ...[[cx0 + 0.15, cz0 + 0.15], [cx1 - 0.15, cz0 + 0.15], [cx0 + 0.15, cz1 - 0.15], [cx1 - 0.15, cz1 - 0.15]].map(([x, z]) => leg(x, z)),
  cw(C.x, cz0 + 0.08, C.w, 0.16, UP, C.top, 'back'),
  cw((cx0 + C.door[0]) / 2, cz1 - 0.08, C.door[0] - cx0, 0.16, UP, SILL, 'sill'), cw((cx1 + C.door[1]) / 2, cz1 - 0.08, cx1 - C.door[1], 0.16, UP, SILL, 'sill'), cw(C.x, cz1 - 0.08, C.w, 0.16, HEAD, C.top, 'head'),
  cw(cx0 + 0.08, C.z, 0.16, C.d - 0.32, UP, SILL, 'sill'), cw(cx0 + 0.08, C.z, 0.16, C.d - 0.32, HEAD, C.top, 'head'),
  ...[-1, 1].map((q) => cw(cx1 - 0.08, C.z + q * 1.42, 0.16, 0.84, UP, C.top, 'jamb')), cw(cx1 - 0.08, C.z, 0.16, 2, HEAD + 0.1, C.top, 'head'),
  s('cabroof', C.x, C.z, C.w + 0.9, C.d + 1, C.top + 0.25, { b: C.top }),
  s('console', C.x - 2.1, cz0 + 0.55, 4.6, 0.75, UP + 0.78, { b: UP }),
];
const O = OFFICE, ox0 = O.x - O.w / 2, ox1 = O.x + O.w / 2, oz0 = O.z - O.d / 2, oz1 = O.z + O.d / 2, DW = 0.75;
const ow = (x0: number, x1: number, z0: number, z1: number, b = 0, h: number = O.top) => s('offwall', (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, b ? { b } : {});
const office: Solid[] = [
  ...[[ox0, O.doors[0]], [ox1 - 0.12, O.doors[1]]].flatMap(([x, z]) => [ow(x, x + 0.12, oz0, z - DW), ow(x, x + 0.12, z + DW, oz1), ow(x, x + 0.12, z - DW, z + DW, 2.25)]),
  ...([[oz0, O.north], [oz1 - 0.12, O.south]] as [number, number[]][]).flatMap(([z, [a, b]]) => [ow(ox0 + 0.12, a, z, z + 0.12), ow(b, ox1 - 0.12, z, z + 0.12), ow(a, b, z, z + 0.12, 0, 1), ow(a, b, z, z + 0.12, 2.1)]),
  s('offroof', O.x, O.z, O.w, O.d, O.top + 0.22, { b: O.top }),
  s('offdesk', O.x - 0.6, oz0 + 0.5, 3.6, 0.75, 0.76), s('rack', ox1 - 0.65, oz0 + 0.65, 0.9, 1, 2.05),
];
const S = STRADDLE;
const outer: Solid[] = [
  s('edge', 0, -HZ - 0.5, HX * 2 + 2, 1, 14, { soft: true }), s('edge', 0, QUAY + 0.5, HX * 2 + 2, 1, 14, { soft: true }), s('edge', -HX - 0.5, 0, 1, HZ * 2 + 2, 14, { soft: true }), s('edge', HX + 0.5, 0, 1, HZ * 2 + 2, 14, { soft: true }),
  // west: a broken wall of containers screens the spawn, with three ways out
  box(-23.4, -14.4, 0, '#546269', 'VESSAMER 3141'), box(-23.4, -14.4, 0.03, '#8b8982', 'OSTRELANE 1207', TOP), box(-23.7, -1, 0.02, '#919391', 'QUILLHAVEN 8080 reefer', { d: FORTY }), box(-23.7, -2.6, 0.05, '#4d5964', 'VESSAMER 7205', TOP), box(-23.4, 14.6, -0.05, '#525e57', 'OSTRELANE 6650'),
  barrier(-24.4, 8.2, 0.12), cage(-26.2, -18.4, 0.2), pack(-20.8, -4.2, 0.1), cage(-27.2, 20.6, 0.3),
  // east, the same idea turned round
  box(23.4, 14, 0, '#694c45', 'QUILLHAVEN 5523'), box(23.4, 14, -0.04, '#4d5964', 'VESSAMER 4410', TOP), box(23.7, 1, -0.02, '#6a6f66', 'OSTRELANE 9034', { d: FORTY }), box(23.7, 2.8, 0.03, '#8d8f8e', 'VESSAMER 2266 reefer', TOP), box(23.4, -14.6, 0.05, '#887c65', 'QUILLHAVEN 2719'),
  barrier(24.4, -8.2, 0.1), cage(26.6, 11, -0.2), pack(20.8, 4, 0.2), cage(27.3, -20.6, -0.2),
  // charging bays, one in each far corner
  agv(-27.4, -23.6, 0, 'dock'), charger(-24.4, -26.4), agv(27.4, 23.2, 0, 'dock'), charger(24.6, 26.2, PI),
  // north lane, behind port control, and the stack the machine has welded together
  ...tunnel(-11.6, -23.6, '#766254', 'QUILLHAVEN 0412'), barrier(1.4, -23.8, PI / 2 + 0.1), pack(6.4, -21.9, 0.1), cage(18.6, -21.2, 0.3), cage(-19.4, -21, 0.4),
  s('tw', 11.6, -24.8, CL, CW, CH, { r: 0.04 }), s('tw', 11.2, -24.9, CL, CW, CH * 2, { b: CH, r: -0.06 }), s('tw', 12.4, -24.6, CL, CW, CH * 3, { b: CH * 2, r: 0.42 }), s('tw', 11.6, -24.9, CW, CL, CH * 4, { b: CH * 3, r: 0.2 }), s('tw', 16.05, -24.9, 2.44, 2.6, CL, { r: 0.05 }),
  // the quay
  barrier(-3.2, 23.4, PI / 2), s('reel', 6, 23.2, 1.7, 1.2, 1.7, { r: 0.3 }), cage(11, 17.9, 0.25), pack(-1.6, 18.8, 0.2), cage(1.8, 25.4, 0.1), s('kiosk', -5.4, 25.6, 1.9, 1.1, 2.3), s('kiosk', -5.6, -26.7, 1.9, 1.1, 2.3), s('kiosk', -29.9, -6.8, 1.1, 1.9, 2.3), s('kiosk', 29.9, 10.8, 1.1, 1.9, 2.3), charger(-6.8, 15.8), s('kiosk', 21.8, 25.6, 1.9, 1.1, 2.3),
  ...[-1, 1].map((q) => s('straddle', S.x, S.z + q * (S.gap + S.side) / 2, S.L, S.side, 1.9)),
  s('box', S.x, S.z, CL, CW, S.low + CH, { b: S.low, color: '#694c45', label: 'QUILLHAVEN 3090 hung' }),
  ...LEGS.map(([x, z]) => s('crane-leg', x, z, 2.6, 0.9, 1.1)), ...LEGS.map(([x, z]) => s('crane-post', x, z, 0.9, 0.9, 15)),
];

const W = -PI / 2, E = PI / 2, N = 0, SO = PI;
const at = (x: number, z: number, yaw: number): Spawn => ({ x, y: 0, z, yaw });
export const DOCKYARD: GameMap = {
  id: 'dockyard', name: 'Dockyard Grid', halfX: HX, halfZ: HZ, side: 'x', home: 6, solids: [...centre, ...cabin, ...office, ...outer],
  spawns: [
    at(-28, -16.4, W), at(-28, -13, W), at(-28, -4.2, W), at(-28.3, 1, W), at(-26, 13, W), at(-28, 16, W),
    at(28, 14.8, E), at(28.3, 5.8, E), at(28, 1.6, E), at(28.3, -3, E), at(27.5, -13, E), at(28, -16, E),
    at(-16, -26.2, W), at(-6, -24.4, SO), at(18.5, -26.3, E), at(-19.6, 25.4, W), at(4.6, 21.2, E), at(23.5, 22, E), at(-22.5, -21, W), at(25.8, 18.6, E), at(21, -15, N),
  ],
  targets: [
    { x: -7.6, y: 0, z: -5.6, yaw: 1.2 }, { x: 6.2, y: 0, z: 2.6, yaw: 2.4 }, { x: -17.3, y: UP, z: -6.2, yaw: 2.2 }, { x: 8, y: UP, z: -8.2, yaw: PI / 2 }, { x: 15.6, y: 0, z: -2.4, yaw: PI / 2 },
    { x: -6.8, y: 0, z: 17.2, yaw: 1.7 }, { x: 14.4, y: 0, z: 16.6, yaw: 0.9 }, { x: -20.4, y: 0, z: 11.2, yaw: 1.6 }, { x: 0.5, y: UP, z: -17.4, yaw: PI }, { x: -5.6, y: 0, z: -21.5, yaw: 1.4 }, { x: 16.4, y: 0, z: -21.4, yaw: -1.4 },
  ] as TargetSpot[],
};
