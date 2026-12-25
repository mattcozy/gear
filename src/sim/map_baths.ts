// The Baths: a city bathhouse, 55 x 27 m. North is -z. Reception fills the west end, the changing rooms the east. Between them a garden hall and a hot tub hall lead to the pool;
// showers, cold plunge and sauna run along the north, and the plant that filters it all runs behind the south wall.
// Every size the picture needs lives here too, so what is drawn is what you bump into.
import type { Solid } from './solid';


type Gap = { x: number; z: number; w: number; d: number };
/** ceilings: the side rooms, and the hall over the pool. FAR is half the length, inside the end walls */
export const LOW = 3.4, HIGH = 6.2, FAR = 27.4;
/** the pool hall, down the middle of its walls */
export const HALL = { x0: -11.7, x1: 11.7, z0: -8.4, z1: 7.9 };
export const NORTH = -13.2, BAY = { x: 7.9, z: -14.2 }, SOUTH = 12.6, ENDS = { x: 21.2, z0: -7.7, z1: 6.7 };
/** the pool: `rim` is the shelf all the way round, `y` the deep part, `water` where the surface sits */
export const POOL = { x: 5.9, z0: -4.6, z1: 3.6, rim: 1.1, shelf: -0.44, y: -0.8, water: -0.12 };
/** the sump in the plant */
export const SUMP = { x0: 12.9, x1: 15.9, z0: 8.3, z1: 9.9, y: -0.4 };
export const TUB = { x: 18.7, z: -0.5, w: 2.9, h: 0.9 }, ISLE = { x: -18.7, z: -0.5, w: 2.7, h: 0.55 }, PLUNGE = { x: 0, z: -11.5, w: 3.4, d: 1.9, h: 0.95 };
export const SAUNA = { x0: 9.6, x1: 14.8, z0: NORTH + 0.2, z1: -10.7 };
/** the broken roof over the pool, and the rooflights over the garden and the hot tub */
export const BATH_GAPS: Gap[] = [{ x: 0, z: -0.4, w: 15, d: 11.4 }, { x: -18, z: -0.6, w: 5.2, d: 8 }, { x: 18, z: -0.6, w: 5.2, d: 8 }];
/** each room's own piece of roof: x, z, w, d, height */
export const ROOFS: [number, number, number, number, number][] = [
  [0, -0.25, 23.4, 16.3, HIGH], [-19.75, -0.8, 16.1, 27.2, LOW], [19.75, -0.8, 16.1, 27.2, LOW], [0, -11.4, 23.4, 6, LOW], [0, 10.35, 23.4, 4.9, LOW],
];
export const inPool = (x: number, z: number) => Math.abs(x) < POOL.x && z > POOL.z0 && z < POOL.z1;
export const ground = (x: number, z: number) => (inPool(x, z) ? (Math.abs(x) < POOL.x - POOL.rim && z > POOL.z0 + POOL.rim && z < POOL.z1 - POOL.rim ? POOL.y : POOL.shelf) : x > SUMP.x0 && x < SUMP.x1 && z > SUMP.z0 && z < SUMP.z1 ? SUMP.y : 0);

const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: Partial<Solid> = {}): Solid => ({ kind, x, z, w, d, h, ...o });
const span = (kind: string, x0: number, x1: number, z0: number, z1: number, h: number, o: Partial<Solid> = {}): Solid => s(kind, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, o);
/** a wall along x or z with things let into it: a doorway (bare), a window or another kind of piece */
type Cut = [number, number, string?];
const DOOR = 2.45;
const wall = (along: 'x' | 'z', at: number, t: number, a: number, e: number, cuts: Cut[] = [], kind = 'bwall'): Solid[] => {
  const put = (k: string, p: number, q: number, o: Partial<Solid> = {}) => (along === 'x' ? span(k, p, q, at - t / 2, at + t / 2, LOW, o) : span(k, at - t / 2, at + t / 2, p, q, LOW, o)), out: Solid[] = []; let p = a;
  for (const [c0, c1, what] of cuts) { if (c0 > p) out.push(put(kind, p, c0)); out.push(what ? put(what, c0, c1) : put('blint', c0, c1, { b: DOOR })); p = c1; } if (e > p) out.push(put(kind, p, e)); return out;
};
const W = 0.4, T = 0.3, B = BAY.x, E = ENDS.x;
/** both halves of the building stand on the same walls */
const both = (make: (e: number) => Solid[]): Solid[] => [-1, 1].flatMap((e) => make(e).map((q) => (e < 0 ? { ...q, x: -q.x } : q)));
const shell: Solid[] = [
  // the back: big windows on the street behind the cold plunge, a high strip of glass over the showers and the sauna
  ...wall('x', BAY.z, W, -B - 0.2, B + 0.2, [[-6.6, -2.7, 'bwin'], [-1.95, 1.95, 'bwin'], [2.7, 6.6, 'bwin']]),
  ...wall('x', NORTH, W, -E - 0.2, -B, [[-20.2, -16.4, 'bhigh'], [-14.9, -9.4, 'bhigh']]), ...wall('x', NORTH, W, B, E + 0.2, [[16.4, 20.2, 'bhigh']]),
  ...wall('x', SOUTH, W, -E - 0.2, E + 0.2, [[-19.6, -16.2, 'blouvre'], [-12.8, -9.4, 'bhigh'], [9.4, 12.8, 'bhigh'], [16.2, 19.6, 'blouvre']]),
  // the street front with its doors, and the changing rooms' frosted glass
  ...wall('z', -FAR - 0.2, W, ENDS.z0 - 0.2, ENDS.z1 + 0.2, [[-7.1, -3.7, 'bwin'], [-2.6, 1.8, 'bentry'], [2.9, 6.1, 'bwin']]), ...wall('z', FAR + 0.2, W, ENDS.z0 - 0.2, ENDS.z1 + 0.2, [[-6.9, -4, 'bhigh'], [-2, 1.2, 'bwin'], [3.2, 6, 'bhigh']]),
  ...both(() => [
    span('bwall', B, B + W, BAY.z + 0.2, NORTH - 0.2, LOW), span('bwall', E, E + W, NORTH + 0.2, ENDS.z0 - 0.2, LOW), span('bwall', E, FAR + 0.4, ENDS.z0 - 0.4, ENDS.z0, LOW), span('bwall', E, FAR + 0.4, ENDS.z1, ENDS.z1 + 0.4, LOW), span('bwall', E, E + W, ENDS.z1 + 0.4, SOUTH - 0.2, LOW),
    // north side of the pool hall, on past it to the way into the showers or the sauna
    ...wall('x', HALL.z0, T, 8, E, [[17.4, 19.9]]),
    // south side, on to the plant door
    ...wall('x', HALL.z1, T, 6.4, E, [[17.9, 20.1]]),
    // the partition: a wide way through, wall, a low planted wall you can vault, a pier, a way through
    ...wall('z', HALL.x1, T, -5.4, 2.4), span('ledge', HALL.x1 - T / 2, HALL.x1 + T / 2, 2.4, 4.2, 0.9), span('bwall', HALL.x1 - T / 2, HALL.x1 + T / 2, 4.2, 5.2, LOW),
    // the corner bays off each hall
    ...wall('z', 15.9, T, HALL.z0 + T / 2, -3.5), ...wall('z', 16.8, T, 1.3, HALL.z1 - T / 2),
    // smashed wall between the plunge and the showers or the sauna
    span('broke', B, B + T, -10.1, HALL.z0 - T / 2, 1.7),
    // the slatted screen reaching out to the pool, ending in a column
    span('slat', 7.8, HALL.x1 - T / 2, -0.08, 0.28, 3), s('pier', 7.4, 0.1, 0.85, 0.85, HIGH),
    s('pier', 7.2, -5.7, 0.85, 0.85, HIGH), s('pier', 7.6, 5.6, 0.85, 0.85, HIGH),
    // walls between the three bays at each end
    span('stall', 22.6, FAR, -3.45, -3.15, LOW), s('endpost', 22.45, -3.3, 0.5, 0.8, LOW), span('stall', 22.6, FAR, 2.45, 2.75, LOW), s('endpost', 22.45, 2.6, 0.5, 0.8, LOW),
  ]),
  s('pier', 0, -5.7, 0.85, 0.85, HIGH), s('pier', 0, 4.9, 0.85, 0.85, HIGH),
  // the water wall behind the pool, and the window on to the machinery across from it
  span('fall', -3.5, 3.5, HALL.z0 - 0.2, HALL.z0 + 0.2, HIGH), ...wall('x', HALL.z1, T, -2.6, 2.6, [[-1.9, 1.9, 'pwin']]),
  // the glass storey over the low roofs
  span('clere', HALL.x0 - T / 2, HALL.x1 + T / 2, HALL.z1 - T / 2, HALL.z1 + T / 2, HIGH + 0.4, { b: LOW }), span('clere', HALL.x0 - T / 2, -3.5, HALL.z0 - T / 2, HALL.z0 + T / 2, HIGH + 0.4, { b: LOW }), span('clere', 3.5, HALL.x1 + T / 2, HALL.z0 - T / 2, HALL.z0 + T / 2, HIGH + 0.4, { b: LOW }),
  ...both(() => [span('clere', HALL.x1 - T / 2, HALL.x1 + T / 2, HALL.z0 + T / 2, HALL.z1 - T / 2, HIGH + 0.4, { b: LOW })]),
];
const glass = (x0: number, x1: number, z0: number, z1: number, h = 2.1, b = 0.02) => span('gscreen', x0, x1, z0, z1, h, { b, soft: true });
const things: Solid[] = [
  // round the pool
  s('guard', 3.7, -6, 0.95, 1, 2.5), s('scrubber', -4.1, 5.1, 0.8, 1.15, 1.05, { r: 0.5 }), s('lounger', -10.4, -2.1, 0.72, 1.95, 0.42), s('loungestack', -7.5, -2.6, 0.8, 1.95, 1.05), s('loungestack', 7.5, -2.8, 0.8, 1.95, 1.05), s('lounger', 10.2, -2.1, 0.72, 1.95, 0.42), s('loungestack', 3.9, 5.3, 1.95, 0.8, 1.05, { r: 0 }), s('loungestack', -3.6, -6.6, 1.95, 0.8, 1.05), s('towelcart', 7.4, 2.3, 0.65, 1.1, 1.05), s('boxbench', -9.6, 1.6, 2.4, 0.5, 0.45),
  // cold plunge
  s('plunge', PLUNGE.x, PLUNGE.z, PLUNGE.w, PLUNGE.d, PLUNGE.h), s('boxbench', -6.9, -13.7, 1.5, 0.5, 0.45), s('boxbench', 6.9, -13.7, 1.5, 0.5, 0.45),
  // showers
  ...[-10.3, -11.85, -13.4, -14.95].map((x) => glass(x - 0.03, x + 0.03, -13, -11.7)), s('vanity', -18.3, -12.7, 3.8, 0.56, 0.86), s('boxbench', -13.2, -8.8, 3, 0.45, 0.45),
  // sauna: timber sides, a glass front with a way in at each end, two tiers of bench and the stove
  span('scabin', SAUNA.x0 - 0.12, SAUNA.x0 + 0.12, SAUNA.z0, SAUNA.z1 + 0.06, LOW), span('scabin', SAUNA.x1 - 0.12, SAUNA.x1 + 0.12, SAUNA.z0, SAUNA.z1 + 0.06, LOW), span('sglass', 11.15, 13.2, SAUNA.z1 - 0.06, SAUNA.z1 + 0.06, 2.45, { soft: true, b: 0 }), span('slint', SAUNA.x0 + 0.12, SAUNA.x1 - 0.12, SAUNA.z1 - 0.06, SAUNA.z1 + 0.06, LOW, { b: 2.45 }),
  span('tier', SAUNA.x0 + 0.12, 13.6, -12.3, -11.75, 0.42), span('tier', SAUNA.x0 + 0.12, 13.6, SAUNA.z0, -12.3, 0.84), span('stove', 13.7, SAUNA.x1 - 0.12, SAUNA.z0, -12.05, 0.95),
  s('icewell', 18.4, -12.55, 1.7, 0.9, 0.9), s('boxbench', 16.2, -11.6, 0.45, 2, 0.45),
  // garden hall
  s('isle', ISLE.x, ISLE.z, ISLE.w, ISLE.w, ISLE.h), s('livewall', ISLE.x, ISLE.z, 0.4, ISLE.w, 2.5), span('gbed', -15.75, -14.2, -8.25, -5, 0.5), span('gbed', -14.2, -13, -8.25, -7, 0.5), s('lounger', -19.6, -5.4, 0.72, 1.95, 0.42), s('lounger', -18.5, -5.4, 0.72, 1.95, 0.42), s('fridge', -14.2, 7.35, 1.9, 0.75, 1.9), s('teabar', -15.9, 4.4, 0.7, 2.4, 1.05), s('gbed', -20.6, 5, 1, 2.6, 0.5),
  // hot tub hall
  s('tub', TUB.x, TUB.z, TUB.w, TUB.w, TUB.h), s('headwall', TUB.x - TUB.w / 2 - 0.17, TUB.z, 0.34, TUB.w + 0.6, 2.5), s('tubstep', TUB.x, TUB.z + TUB.w / 2 + 0.25, 1.4, 0.5, 0.45), s('hotbed', 14.4, -6, 1.9, 0.75, 0.42), s('hotbed', 14.4, -7.3, 1.9, 0.75, 0.42), s('footbath', 14.2, 7.25, 2.6, 0.9, 0.5), s('towelwall', 16.35, 4.6, 0.6, 2.2, 2), s('gbed', 20.6, 5, 1, 2.6, 0.5),
  // reception
  s('desk', -24.9, -2.75, 3.4, 0.8, 1.1), ...[-1.9, -0.45, 1].map((z) => s('gate', -21.6, z, 1.25, 0.26, 1.02)), s('sofa', -26.7, -5.4, 0.85, 2.1, 0.78), s('lowtable', -24.9, -5.6, 0.9, 0.9, 0.38), s('towelwall', -24.6, 6.4, 3.4, 0.55, 2), s('rackisle', -24.4, 4.5, 1.9, 0.7, 1.35),
  // changing rooms
  s('lockers', 25, -7.45, 4.6, 0.5, 2), s('lockers', 25, -3.7, 4.6, 0.5, 2), s('boxbench', 24.6, -5.55, 2.6, 0.45, 0.45), s('lockers', 25, 6.45, 4.6, 0.5, 2), s('lockers', 25, 3, 4.6, 0.5, 2), s('boxbench', 24.6, 4.7, 2.6, 0.45, 0.45), s('dryers', 26.9, -2.85, 0.9, 0.6, 1.9), s('bincart', 26.7, 1.75, 0.75, 0.95, 1.05),
  // the plant: filters, pumps, and the machine that lives on them
  s('tw', 0, 11.55, 4.6, 1.7, 2.7), ...[-14.6, -12.6, -10.6].map((x) => s('filter', x, 11.45, 1.6, 1.6, 2.3)), span('bwall', -7.35, -7.05, 10.3, SOUTH - 0.2, LOW), span('bwall', 7.05, 7.35, HALL.z1 + T / 2, 10.2, LOW), s('drums', -10, 8.55, 1.9, 0.8, 0.95), s('panel', -16, 8.4, 1.8, 0.6, 2.1),
  s('pumps', 10.4, 11.7, 3.4, 1.3, 1.05), s('exchanger', 10.2, 8.6, 2.2, 0.9, 1.6), s('boiler', 17.4, 11.6, 1.5, 1.5, 2.4), s('panel', -19.4, 12.1, 1.8, 0.6, 2.1), s('courier', 19.9, 12.05, 0.7, 0.5, 0.5, { r: 0.3 }),
];
export const BATHS_SOLIDS: Solid[] = [...shell, ...things];
export const BATHS_SPAWNS: number[][] = [
  [-25.6, -0.4, -1.57], [-26, 1.2, -1.57], [-24, 0.6, -1.57], [-24, -1.4, -1.57], [25.6, -0.4, 1.57], [25.6, 0.9, 1.57], [24, 0.6, 1.57], [24, -1.4, 1.57],
  [-19.4, 10.2, -1.57], [19, -10.6, 1.57], [-19.4, -10.6, -1.57], [19.4, 10, 1.57], [-24, -4.6, -1.57], [24.6, 5.6, 1.57], [-26.4, -4, -1.57], [26.6, -5.5, 1.57], [-23.4, 5.5, -1.57], [23.4, -6.4, 1.57],
];
export const BATHS_TARGETS: number[][] = [[13.5, 2.6, 1.83], [-13.4, -2.4, -0.79], [-2.4, 5.2, -0.52], [1.6, -7, 2.88], [12.4, -9.6, 1.57], [8.3, 11.8, 0.79], [-9.2, -9.4, -2.36]];

