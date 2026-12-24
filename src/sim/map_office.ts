// 9 to 5, about 58 x 31 m, one flat floor. Measured off Matt's drawing at 6 cm to the pixel: every position below is a spot on that picture, every size is in metres.
import type { Solid } from './solid';

const S = 0.06, CX = 672, CZ = 402, PI = Math.PI, E = PI / 2, W = -PI / 2;
const cm = (v: number) => Math.round(v * 100) / 100;
export const OFFICE_X = (x: number) => cm((x - CX) * S), OFFICE_Z = (z: number) => cm((z - CZ) * S);
/** the ceiling you see and bump into. The roof itself is `OFFICE_ROOF` */
export const OFFICE_H = 3.2, OFFICE_ROOF = 3.7;
type Box = [number, number, number, number];
export const area = ([x0, z0, x1, z1]: Box) => ({ x: OFFICE_X((x0 + x1) / 2), z: OFFICE_Z((z0 + z1) / 2), w: cm((x1 - x0) * S), d: cm((z1 - z0) * S) });
/** mirrored left to right: most of the building is */
const flip = ([x0, z0, x1, z1]: Box): Box => [1344 - x1, z0, 1344 - x0, z1];

/** a hole in a wall. `win` is glass in a frame from `y0` to `y1`, `door` and `way` are open up to `y1`, `entry` is a glass street door */
export interface Hole { at: number; w: number; type: 'win' | 'blind' | 'door' | 'way' | 'entry'; y0: number; y1: number }
/** a wall down the middle of a line on the drawing. `t` is how thick */
export interface Wall { x0: number; z0: number; x1: number; z1: number; t: number; holes: Hole[]; source?: boolean }
const win = (at: number, w: number, y0 = 0.9, y1 = 2.35): Hole => ({ at, w, type: 'win', y0, y1 }), blind = (at: number, w: number): Hole => ({ at, w, type: 'blind', y0: 0.9, y1: 2.35 });
const door = (a: number, b: number, y1 = 2.4): Hole => ({ at: (a + b) / 2, w: (b - a) * S, type: 'door', y0: 0, y1 }), way = (a: number, b: number, y1 = 2.65): Hole => ({ ...door(a, b, y1), type: 'way' });
const wall = (x0: number, z0: number, x1: number, z1: number, t: number, ...holes: Hole[]): Wall => ({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), t, holes });
const O = 0.5, I = 0.3, entry: Hole = { at: 408, w: 3, type: 'entry', y0: 0, y1: 2.65 };
export const OFFICE_WALLS: Wall[] = [
  // the outline, clockwise from the tech lab's corner, with every bump-out
  wall(197, 185, 351, 185, O, win(288, 4.2)), wall(351, 150, 351, 185, O), wall(351, 150, 432, 150, O, win(395, 2)), wall(432, 150, 432, 202, O), wall(432, 202, 611, 202, O, win(478, 1.6), win(570, 1.8)), wall(611, 177, 611, 202, O),
  wall(611, 177, 733, 177, O, win(672, 3.6, 0.6, 2.5)), wall(733, 177, 733, 202, O), wall(733, 202, 893, 202, O, win(774, 1.8), win(862, 1.6)), wall(893, 150, 893, 202, O), wall(893, 150, 973, 150, O, win(930, 2)), wall(973, 150, 973, 185, O), wall(973, 185, 1148, 185, O, win(1050, 4.2)),
  wall(1148, 185, 1148, 621, O, entry, win(565, 3)), wall(1122, 621, 1148, 621, O), wall(1122, 621, 1122, 653, O), wall(1017, 653, 1122, 653, O, win(1070, 4)), wall(1017, 621, 1017, 653, O), wall(836, 621, 1017, 621, O, win(900, 2.4)),
  wall(326, 621, 508, 621, O, win(407, 2.4)), wall(326, 621, 326, 653, O), wall(222, 653, 326, 653, O, win(272, 4)), wall(222, 621, 222, 653, O), wall(197, 621, 222, 621, O),
  { ...wall(197, 185, 197, 440, O, win(248, 4), entry), source: true }, wall(197, 440, 197, 621, O, win(537, 3, 1.2, 2.3)),
  // tech lab, the T-wall, west entry, pantry
  wall(351, 185, 351, 303, I, door(245, 284)), { ...wall(197, 318, 262, 318, I), source: true }, wall(262, 318, 356, 318, I, door(262, 303)), wall(356, 303, 356, 455, I, way(384, 434)), wall(197, 455, 356, 455, I, door(262, 304)), wall(356, 455, 356, 621, I, door(539, 571)),
  // desk nook and the way on to the bridge
  wall(436, 316, 436, 456, I, way(384, 434)), wall(547, 303, 547, 442, I, win(345, 1.6), way(381, 439)), wall(515, 202, 515, 303, I, way(209, 254)), wall(515, 442, 515, 621, I, blind(485, 1.5), win(552, 1.3), way(581, 616)), wall(515, 442, 547, 442, I),
  // the same on the east, with the kitchen
  wall(910, 316, 910, 456, I, way(384, 434)), wall(797, 303, 797, 442, I, win(345, 1.6), way(381, 439)), wall(829, 202, 829, 303, I, way(209, 254)), wall(829, 442, 829, 621, I, blind(478, 1.2), win(546, 1.3), way(581, 616)), wall(797, 442, 829, 442, I), wall(829, 527, 901, 527, I, door(856, 893)),
  // copy room, conference room, east entry, admin office
  wall(893, 202, 971, 202, I, door(912, 946)), wall(971, 185, 971, 456, I, door(254, 296), way(384, 434)), wall(971, 325, 1148, 325, I, win(1003, 2.6, 0.9, 2.4), door(1034, 1078)), wall(971, 526, 971, 621, I, door(549, 584)),
];
/** solid lumps: the thick service wall over each nook, the lift core, the plant core, and the stone piers of the walkway */
export const OFFICE_CORES: { q: Box; k: 'riser' | 'lifts' | 'plant' | 'pier' | 'column' }[] = [
  { q: [433.5, 303, 549.5, 320], k: 'riser' }, { q: [794.5, 303, 912.5, 320], k: 'riser' }, { q: [433.5, 456, 512.5, 527], k: 'lifts' }, { q: [901, 456, 1018, 529], k: 'plant' }, { q: [831, 444, 857, 490], k: 'column' }, { q: [506, 618, 540, 658], k: 'pier' }, { q: [804, 618, 838, 658], k: 'pier' },
];
const cores: Record<string, string> = { riser: 'hub', lifts: 'hub', plant: 'hub', pier: 'stone', column: 'hub' };
/** Radar shows both kinds as walls. The machine's plating starts from `wall` and nothing else, so it all grows out of the server corner */
const split = (q: Wall): Solid[] => {
  const flat = q.z0 === q.z1, a0 = flat ? q.x0 : q.z0, a1 = flat ? q.x1 : q.z1, e = q.t / 2 / S, out: Solid[] = [];
  const put = (kind: string, a: number, b: number, o: Partial<Solid> = {}) => { if (b - a > 0.2) out.push({ ...area(flat ? [a, q.z0 - e, b, q.z0 + e] : [q.x0 - e, a, q.x0 + e, b]), h: OFFICE_H, kind, ...o }); };
  let at = a0 - e; for (const h of [...q.holes].sort((i, j) => i.at - j.at)) { const r = h.w / 2 / S; put(q.source ? 'wall' : 'hub', at, h.at - r); put(h.type === 'win' || h.type === 'entry' ? 'glass' : h.type === 'blind' ? 'hub' : 'lintel', h.at - r, h.at + r, h.type === 'door' || h.type === 'way' ? { b: h.y1 } : {}); at = h.at + r; }
  put(q.source ? 'wall' : 'hub', at, a1 + e); return out;
};

/** everything that stands on the floor: kind, spot on the drawing, which way its front faces (0 is down the page), then width, depth and height */
export interface Thing { k: string; x: number; z: number; a: number; w: number; d: number; h: number; b?: number; n?: number }
const put = (k: string, w: number, d: number, h: number, spots: [number, number, number?, number?, number?][], b?: number): Thing[] => spots.map(([x, z, a = 0, wide = w, n]) => ({ k, x: OFFICE_X(x), z: OFFICE_Z(z), a, w: wide, d, h, b, n }));
export const OFFICE_THINGS: Thing[] = [
  // tech lab: the L of workstations, one desk against the T-wall, the servers it all runs on
  ...put('desk', 2.6, 0.8, 0.74, [[230, 196, 0, 3], [279, 196, 0, 2.8], [326, 196, 0, 2.8], [208, 226.5, E, 2.8], [208, 273, E, 2.75], [330, 308.5, PI, 2.2], [346.5, 347, W, 2.4]]),
  ...put('rack', 0.8, 1, 2.05, [[213, 304.5, PI], [227, 304.5, PI]]),
  ...put('chair', 0.56, 0.56, 0.98, [[233, 214, PI], [279, 214, PI], [326, 214, PI], [227, 235, W], [227, 272, W], [330, 291, 0], [328, 348, E]]),
  ...put('cab', 2.8, 0.45, 0.95, [[362.5, 347, E]]), ...put('easel', 1.9, 0.55, 1.88, [[262, 246, 0.35]]), ...put('cab', 2.4, 0.5, 1.02, [[290, 272, PI]]), ...put('sofa', 2.1, 0.85, 0.78, [[209, 352, E]]),
  // the alcove, the desks in the north hall, the nook
  ...put('desk', 2.2, 0.8, 0.74, [[362, 185, E], [459, 296, PI, 2.1], [495, 296, PI, 2.1], [461, 327, 0, 2.1], [496.5, 327, 0, 2.1]]), ...put('chair', 0.56, 0.56, 0.98, [[381, 186, W], [459, 278.5, 0], [495, 278.5, 0], [484, 345, PI]]),
  ...put('cab', 2.2, 0.45, 0.85, [[520, 435.5, PI]]),
  // pantry
  ...put('fridge', 0.95, 0.75, 1.9, [[208, 467, E]]), ...put('tall', 0.95, 0.65, 2.15, [[207, 483, E]]), ...put('counter', 6.9, 0.65, 0.92, [[206.8, 549, E, 6.9, 0]]), ...put('island', 3.8, 1.15, 0.92, [[277, 543, E]]), ...put('stool', 0.42, 0.42, 0.7, [[296, 521, W], [296, 543, W], [296, 565, W]]),
  ...put('cab', 1.4, 0.55, 0.92, [[348.5, 478, W]]), ...put('vend', 1, 0.8, 1.85, [[346.5, 502, W]]), ...put('armchair', 0.85, 0.85, 0.78, [[304, 606, PI + 0.45]]),
  // kitchen
  ...put('fridge', 0.95, 0.75, 1.9, [[808.5, 326.5, 0]]), ...put('counter', 5.45, 0.65, 0.92, [[862, 325.8, 0, 5.45, 1]]), ...put('counter', 2.75, 0.65, 0.92, [[902, 354.5, W, 2.75, 2]]), ...put('cab', 2.7, 0.45, 0.9, [[869, 298.8, PI]]),
  // copy room and conference room
  ...put('copier', 1.1, 0.7, 1.1, [[909, 163, 0]]), ...put('shelf', 1.6, 0.4, 2, [[962, 176, W]]),
  ...put('table', 4.8, 1.7, 0.74, [[1052, 262]]), ...put('meet', 0.6, 0.58, 0.92, [[1027, 242, 0], [1052, 242, 0], [1077, 242, 0], [1027, 282, PI], [1052, 282, PI], [1077, 282, PI], [1004, 262, E], [1100, 262, W]]),
  ...put('cab', 3.8, 0.5, 0.8, [[1041, 193.5, 0]]), ...put('cab', 2, 0.5, 1.1, [[1107, 193.5, 0]]), ...put('cab', 1, 0.45, 0.9, [[1139.8, 306, W]]),
  // admin office
  ...put('files', 3.3, 0.45, 1.75, [[1139.8, 484, W]]), ...put('desk2', 2.8, 1.4, 0.74, [[1075, 558, E]]), ...put('chair', 0.56, 0.56, 0.98, [[1055, 558, E], [1095, 557, W]]), ...put('cab', 3.2, 0.5, 0.85, [[1057, 636, PI]]), ...put('cab', 2.4, 0.45, 1, [[1022, 492, E]]), ...put('cab', 2.6, 0.5, 0.9, [[930, 533.5, 0]]),
  ...put('pot', 0.5, 0.5, 0.52, [[986, 203], [986, 312], [986, 341], [1112, 341], [344, 438], [386, 160 + 45], [1112, 610], [234, 640], [505, 354]]),
  // small things that still stop you
  ...put('bin', 0.3, 0.3, 0.6, [[341, 205], [341, 296], [201.5, 402], [441, 330], [431, 449], [913, 449], [979, 246], [1111, 197], [350, 531], [961, 612], [521, 249], [823, 249]]), ...put('cooler', 0.34, 0.34, 1.26, [[348, 522.5, W], [446, 210, 0], [1013, 462, 0]]), ...put('courier', 0.8, 0.6, 0.55, [[1136, 368, W - 0.12]]),
  ...put('boxes', 0.9, 0.7, 0.62, [[961, 160, W], [980, 610, 0.1], [426, 160, -0.2], [838, 512, E]]), ...put('units', 4.2, 0.36, 2.2, [[866, 323.4, 0]], 1.45),
  // the building's directory, in the middle of the wide end of the hall
  ...put('totem', 0.95, 0.3, 2.05, [[898, 253, E]]),
  // a big stone planter somebody ran into the middle of the bridge and never picked up
  ...put('toppled', 1.35, 1.1, 0.78, [[678, 410.5, 0.5]]),
  // dividers with plants in them stand where a visitor turns off, and stop anyone shooting from one street door to the other
  ...put('divider', 3.2, 0.5, 2, [[397, 409, E], [1018, 409, E]]),
  // halls and walkways
  ...put('bench', 2.4, 0.5, 0.46, [[672, 188, 0, 3], [570, 212], [774, 212], [407, 611, PI], [900, 611, PI]]), ...put('planter', 2.2, 0.55, 0.85, [[468, 533, 0], [594, 386.5], [750, 433.5], [586, 634.5], [757, 634.5]]),
];
/** beds with a stone edge you can sit on */
export const OFFICE_BEDS: Box[] = ([[518, 266, 570, 300], [570, 266, 626, 282], [549.5, 300, 570, 374], [517.5, 446, 545, 545], [517.5, 545, 626, 566]] as Box[]).flatMap((q) => [q, flip(q)]);
/** [from, to, along z]: garden rails and the bridge's balustrades, with a post at each of `OFFICE_POSTS` */
export const OFFICE_RAILS: Box[] = [[518, 260, 632, 266], [712, 260, 826, 266], [518, 566, 632, 572], [712, 566, 826, 572]];
export const OFFICE_BALUS: Box[] = [[550, 375, 794, 380.5], [550, 439.5, 794, 445]];
export const OFFICE_POSTS: Box[] = [263, 569].flatMap((z) => [560, 627, 717, 784].map((x): Box => [x - 5, z - 5, x + 5, z + 5])).concat([377.5, 442].flatMap((z) => [554, 627, 717, 790].map((x): Box => [x - 4.5, z - 4.5, x + 4.5, z + 4.5])));
/** stone piers holding up the open walkway's roof, and the slim steel posts over the garden rails */
export const OFFICE_PIERS: Box[] = [627, 717].map((x): Box => [x - 5.5, 638, x + 5.5, 649]), OFFICE_STEELS = OFFICE_POSTS.slice(0, 8).map(([x0, z0, x1, z1]): Box => [(x0 + x1) / 2 - 1.2, (z0 + z1) / 2 - 1.2, (x0 + x1) / 2 + 1.2, (z0 + z1) / 2 + 1.2]);
export const OFFICE_IRON: Box = [540, 641.5, 804, 645.5];

/** open sky over the gardens and the bridge, then broken skylights over the rooms */
const SKY: Box[] = [[517.5, 262, 826.5, 303], [549.5, 303, 794.5, 442], [517.5, 442, 826.5, 570], [236, 226, 306, 284], [236, 570, 300, 640], [1036, 470, 1110, 526], [374, 220, 424, 290], [856, 222, 954, 276], [376, 552, 496, 604], [856, 552, 954, 604]];
export const OFFICE_GAPS = SKY.map(area);
const all = (kind: string, h: number, list: Box[], o: Partial<Solid> = {}): Solid[] => list.map((q) => ({ ...area(q), h, kind, ...o }));
/** a quarter turn just swaps the sides; anything else keeps its angle */
const stand = (t: Thing): Solid[] => {
  const q = t.a / (PI / 2), sq = Math.abs(q - Math.round(q)) < 0.01, side = sq && Math.round(q) % 2 !== 0, at = { x: t.x, z: t.z, w: side ? t.d : t.w, d: side ? t.w : t.d, ...(sq ? {} : { r: t.a }) };
  return [{ ...at, h: t.h, kind: t.k === 'shelf' ? 'cabinet' : t.k === 'totem' ? 'board' : t.k, ...(t.b ? { b: t.b } : {}) }];
};
export const OFFICE_SOLIDS: Solid[] = [
  // never drawn: the pockets outside the walls where the building steps in, so there is nowhere under the roof to end up
  ...all('fill', OFFICE_H, [[180, 657, 508, 680], [836, 657, 1160, 680], [330, 625, 508, 657], [836, 625, 1013, 657], [180, 625, 218, 657], [1126, 625, 1160, 657], [180, 130, 347, 181], [436, 130, 607, 198], [607, 130, 737, 173], [737, 130, 889, 198], [977, 130, 1160, 181], [347, 130, 436, 146], [889, 130, 977, 146]]),
  ...OFFICE_WALLS.flatMap(split), ...OFFICE_CORES.map(({ q, k }) => ({ ...area(q), h: OFFICE_H, kind: cores[k] })),
  ...all('stone', 0.92, OFFICE_RAILS), ...all('balus', 0.95, OFFICE_BALUS), ...all('gpost', 1.2, OFFICE_POSTS), ...all('stone', OFFICE_H, OFFICE_PIERS), ...all('leg', OFFICE_H, OFFICE_STEELS, { b: 1.2 }), ...all('bed', 0.5, OFFICE_BEDS), ...all('iron', 1.05, [OFFICE_IRON], { soft: true }), ...all('edge', 12, [[506, 648, 838, 690]], { soft: true }),
  ...OFFICE_THINGS.flatMap(stand),
];
export const OFFICE_SPAWNS = ([
  [232, 410, W], [282, 352, W], [250, 372, W], [285, 436, W], [1110, 410, E], [1062, 356, E], [1110, 374, E], [1060, 440, E],
  [290, 262, W], [262, 610, W], [1012, 300, E], [1100, 600, E], [408, 176, PI], [935, 178, PI], [420, 332, PI], [928, 332, PI], [878, 508, PI], [384, 500, W], [366, 604, W], [946, 580, E],
] as number[][]).map(([x, z, yaw]) => [OFFICE_X(x), OFFICE_Z(z), yaw]);
export const OFFICE_TARGETS = ([[480, 236, 1.57], [672, 354, 0], [860, 240, -1.57], [660, 470, PI], [880, 588, -1.57], [420, 570, 1.57], [250, 600, 0], [1036, 590, 1.2]] as number[][]).map(([x, z, yaw]) => [OFFICE_X(x), OFFICE_Z(z), yaw]);
