// Bargain Morty's: an all-night discount store and its charging forecourt, 36 x 43 m. South is +z: the street, the canopy, then the shop front.
// Fridges run down the west side of the shop, the shelves stand in the middle, produce and coffee to the east. Behind are the stockroom, the office and the staff room, then the yard with the truck.
// Two flanks: the car wash down the west side, the alley down the east. Every size the picture needs lives here too, so what is drawn is what you bump into.
import type { Solid } from './solid';

type Gap = { x: number; z: number; w: number; d: number };
export const HX = 18, HZ = 21.8;
/** ceilings: the shop and stockroom, the staff rooms, the car wash, the canopy */
export const HALL = 3.9, LOW = 3, WASH_H = 3.3, CANOPY = { x: -1, z: 13.4, w: 16.4, d: 6.6, b: 4.7, h: 5.4 };
/** the shop: inside faces of its walls. BACK is the yard wall, MID the wall between shop and stock */
export const X0 = -12.4, X1 = 11.5, FRONT = 6.5, MID = -6.5, BACK = -13.5, T = 0.3;
export const STAFF = -6.7, OFFICE = -1.9;
export const WASH = { x0: -17.7, x1: X0 - T, z0: -7, z1: 4 };
export const DOORS = { x0: -2.9, x1: 0.5, h: 2.6 }, GLASS: [number, number][] = [[-11.6, -8.1], [-7.6, -3.4], [1, 5], [5.5, 8.7]], SILL = 0.35, HEAD = 3.1;
/** the corner something drove through, open on both sides */
export const HOLE = { x: 9.2, z: 3.8 };
/** the two broken rooflights: rain comes through both */
export const STORE_GAPS: Gap[] = [{ x: -2.45, z: -0.7, w: 5.4, d: 5.4 }, { x: 6.7, z: 2.2, w: 4.4, d: 6 }];
/** everywhere the sky shows, in pieces a few steps across: a drop goes to the nearest one, so it lands in the yard for someone in the yard and through a rooflight for someone in the shop */
export const STORE_SKY: Gap[] = [...STORE_GAPS, { x: -13.8, z: 14.6, w: 7, d: 4.6 }, { x: -13.6, z: 9.6, w: 7, d: 4.4 }, { x: -3, z: 9.2, w: 8, d: 1.9 }, { x: 5, z: 9.2, w: 6, d: 1.9 }, { x: 11.2, z: 14.6, w: 5, d: 4.6 }, { x: -9, z: 19.6, w: 6, d: 4 }, { x: 8.6, z: 20, w: 5, d: 3 }, { x: 15.4, z: 15.4, w: 4.6, d: 3 }, { x: 14.4, z: 0.6, w: 4, d: 4 }, { x: 15, z: -9.4, w: 4, d: 4 }, { x: 14.6, z: -18.4, w: 6, d: 5.4 }, { x: 2.4, z: -17, w: 4.6, d: 5 }, { x: -4, z: -17.4, w: 5, d: 5 }, { x: -11, z: -18, w: 6, d: 6 }, { x: -15, z: -10.4, w: 4.4, d: 5 }];
/** each part of the building has its own roof: x, z, w, d, height */
export const ROOFS: [number, number, number, number, number][] = [[-0.45, 0, 24.5, 13.3, HALL], [4.8, -10.15, 14, 7, HALL], [-7.45, -10.15, 10.5, 7, LOW]];

const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: Partial<Solid> = {}): Solid => ({ kind, x, z, w, d, h, ...o });
const span = (kind: string, x0: number, x1: number, z0: number, z1: number, h: number, o: Partial<Solid> = {}): Solid => s(kind, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, o);
/** a wall along x or z with doorways cut in it */
const wall = (along: 'x' | 'z', at: number, t: number, a: number, e: number, top: number, cuts: [number, number, number?][] = [], kind = 'mwallin'): Solid[] => {
  const put = (k: string, p: number, q: number, o: Partial<Solid> = {}) => (along === 'x' ? span(k, p, q, at - t / 2, at + t / 2, top, o) : span(k, at - t / 2, at + t / 2, p, q, top, o)), out: Solid[] = []; let p = a;
  for (const [c0, c1, h = 2.35] of cuts) { out.push(put(kind, p, c0), put('mlint', c0, c1, { b: h })); p = c1; } out.push(put(kind, p, e)); return out;
};
const V = 'mwallout', shellTop = HALL + 0.5;
export const FIRE: [number, number] = [4.4, 5.8], STAFFDOOR: [number, number] = [-11, -9.5], STOCKDOOR: [number, number] = [3.5, 5.2], ROLLER: [number, number] = [4.5, 7.9], YARDDOOR: [number, number] = [-9.7, -8.3];
const shell: Solid[] = [
  // the glass front: sill, sheet, head, and a pier between each
  ...[[X0 - T, GLASS[0][0]], [GLASS[0][1], GLASS[1][0]], [GLASS[1][1], DOORS.x0], [DOORS.x1, GLASS[2][0]], [GLASS[2][1], GLASS[3][0]], [GLASS[3][1], HOLE.x]].map(([a, e]) => span('mpier', a, e, FRONT - 0.2, FRONT + 0.2, shellTop)),
  ...GLASS.flatMap(([a, e]) => [span('msill', a, e, FRONT - 0.17, FRONT + 0.17, SILL), span('mglass', a, e, FRONT - 0.04, FRONT + 0.04, HEAD, { b: SILL, soft: true }), span('mhead', a, e, FRONT - 0.17, FRONT + 0.17, shellTop, { b: HEAD })]),
  span('mhead', DOORS.x0, DOORS.x1, FRONT - 0.17, FRONT + 0.17, shellTop, { b: DOORS.h }), span('mhead', HOLE.x, X1 + T, FRONT - 0.17, FRONT + 0.17, shellTop, { b: HEAD }), span('msill', HOLE.x, X1 - 0.35, FRONT - 0.17, FRONT + 0.17, SILL),
  // the smashed corner
  s('mjag', X1 - 0.02, FRONT - 0.1, 0.64, 0.75, 1), span('mjag', X1, X1 + T, HOLE.z - 0.6, HOLE.z, 2.5), span('mhead', X1, X1 + T, HOLE.z - 0.6, FRONT, shellTop, { b: 3.1 }),
  // west wall with the fire exit to the car wash, east wall
  ...wall('z', X0 - T / 2, T, MID - T / 2, FRONT - 0.2, shellTop, [[...FIRE, 2.3]], V), span(V, X1, X1 + T, BACK - T / 2, HOLE.z - 0.6, shellTop),
  // behind the shop
  ...wall('x', MID, T, X0, X1, HALL, [[...STAFFDOOR], [...STOCKDOOR, 2.5]]),
  span(V, X0 - T, X0, BACK - T / 2, MID - T / 2, LOW + 0.5), ...wall('x', BACK, T, X0, OFFICE, LOW + 0.5, [[...YARDDOOR]], V), ...wall('x', BACK, T, OFFICE, X1, shellTop, [[...ROLLER, 3]], V),
  ...wall('z', STAFF, 0.2, BACK + T / 2, MID - T / 2, LOW, [[-9, -7.7]]), ...wall('z', OFFICE, 0.2, BACK + T / 2, MID - T / 2, HALL, [[-12.6, -11.2]]),
  // the electronics cage: mesh you can shoot through, open on two sides
  span('cagemesh', 7.7, 7.78, MID + T / 2, -5.9, 2.5, { soft: true }), span('cagemesh', 7.7, 7.78, -4.5, -2.7, 2.5, { soft: true }), span('cagemesh', 7.78, 9.1, -2.78, -2.7, 2.5, { soft: true }), span('cagemesh', 10.5, X1, -2.78, -2.7, 2.5, { soft: true }),
  // the car wash: a lane walled and roofed, with the store for its other side
  span('washwall', WASH.x0 - 0.3, WASH.x0, WASH.z0, WASH.z1, WASH_H), span('washroof', WASH.x0 - 0.3, WASH.x1, WASH.z0, WASH.z1, WASH_H + 0.5, { b: WASH_H }), span('washnet', WASH.x0 - 0.3, WASH.x1, WASH.z0, WASH.z1, 12, { b: WASH_H + 0.5, soft: true }),
];
/** the tall shelves, the low one, and what is on each end */
export const SHELVES: { x: number; z: number; w: number; d: number; h: number }[] = [{ x: -4.45, z: -0.6, w: 1.1, d: 5.8, h: 2.05 }, { x: -0.55, z: -0.6, w: 1.1, d: 5.8, h: 2.05 }, { x: 3.1, z: -0.4, w: 1.1, d: 5, h: 1.75 }];
/** cars: x, z, turn */
export const CARS = { charge: [-5.4, 15.75, 0], street: [7.3, 16.4, 0.42], wash: [-16.55, -0.7, Math.PI / 2] } as const;
const things: Solid[] = [
  // the shop: fridges down two walls, a row of freezers facing them, the shelves
  span('mcool', X0, X0 + 0.9, -5.9, 3.5, 2.3), span('mcool', -9.1, 2.9, MID + T / 2, MID + T / 2 + 0.9, 2.3), s('mfreeze', -8, -0.85, 1.3, 6.6, 2.05), ...SHELVES.map((q) => s('mshelf', q.x, q.z, q.w, q.d, q.h)),
  s('mtill', -9.1, 4.1, 2.3, 0.85, 1.05), s('mself', -5.6, 4.1, 2.8, 1, 1.4), s('mbaskets', 1.9, 5.75, 0.55, 0.45, 0.85), s('mlockerin', 6.9, 5.98, 2.6, 0.6, 1.95),
  s('mscrub', -2.7, 0.9, 0.75, 1.15, 1.1, { r: 0.35 }), s('mstocker', 1.75, -2.6, 0.7, 0.75, 1.85, { r: 0.2 }), s('mtower', 6.1, -2.5, 1.25, 1.25, 1.75),
  s('mfruit', 6.7, 0.9, 2.5, 1.15, 0.95), s('mfruit', 6.7, 3.4, 2.5, 1.15, 0.95), s('mbakery', 10.55, -0.05, 0.95, 4.2, 1.15), s('mbakewall', X1 - 0.12, -0.05, 0.24, 4.2, 2.3),
  s('mcase', 9.6, -4.4, 1.9, 0.6, 1), s('mcaseback', 9.7, MID + 0.4, 3, 0.5, 2.1),
  // the stockroom: racking to the ceiling, pallets down the middle
  span('mrack', -0.9, 3.4, -10.45, -9.35, HALL), span('mrack', 7.4, X1, -10.45, -9.35, HALL), span('mrack', 8.6, X1, BACK + T / 2, BACK + T / 2 + 1, HALL), s('mpallet', 5.4, -9.9, 1.25, 1.05, 1.35), s('mcagecart', 0.6, -7.2, 1.7, 0.75, 1.75), s('mpallet', 1.4, -12.8, 1.25, 1.05, 1.15), s('mpicker', 8.6, -7.6, 1.1, 0.8, 1.9), s('mbaler', -0.6, -12.6, 1.1, 1.1, 1.9),
  // the office, and the machine in it
  s('tw', -5.7, -12.4, 1.8, 1.2, 2.2), s('mdesk', -3.1, -7.35, 1.9, 0.8, 0.75), s('mfile', -5.8, -7.15, 0.9, 0.55, 1.3),
  // the staff room
  s('mkitchen', -11.95, -11.9, 0.7, 2.6, 0.92), s('mtable', -9.6, -10.3, 1.5, 0.9, 0.75), s('mlockers', -7.15, -11.6, 0.55, 2.6, 1.95),
  // the car wash
  ...[-5.2, -1.6, 2].map((z) => s('mbrush', WASH.x1 - 0.5, z, 0.9, 0.95, 2.6)), ...[-5.2, 2].map((z) => s('mbrush', WASH.x0 + 0.4, z, 0.9, 0.95, 2.6)), s('mcar', -16.62, -0.7, 2.15, 4.45, 1.45), s('mpay', -13.4, 5.15, 0.5, 0.45, 1.5), s('mvac', -16.9, -10, 0.8, 1, 2.1), s('mvac', -16.9, -12.4, 0.8, 1, 2.1),
  // the yard
  s('mtruck', 6.2, -18.1, 2.4, 6.1, 3.3), s('mtruck', 6.2, -21.4, 2.4, 0.9, 3.3), s('mcondense', -5, -14.3, 3.2, 1, 1.5), s('mgenset', -6.6, -18.1, 3, 1.4, 1.8), s('mcagecart', 0.6, -17.6, 0.8, 1.7, 1.75, { r: 0.2 }), s('mpallets', -12.6, -17.6, 1.25, 1.05, 1.25), s('mcagecart', 11.6, -16.4, 1.7, 0.8, 1.75, { r: -0.15 }), s('mdump', 14.6, -14.3, 2.2, 1.25, 1.4), s('mpallets', -1.6, -20.9, 2.5, 1.2, 1),
  // the alley
  s('mlocker', X1 + T + 0.35, -1, 0.7, 3.4, 2.1), s('mvend', X1 + T + 0.45, -4.6, 0.85, 1.05, 1.95), s('mice', X1 + T + 0.45, 2, 0.85, 1.3, 1.3), s('mrecycle', 16.9, -4.4, 1.5, 4.6, 1.6), s('mdump', 12.75, -10.4, 1.25, 2.2, 1.4), s('mtrolley', 15.4, 5.3, 2.3, 4.4, 1.05), s('mshelter', 16.62, 5.3, 0.1, 4.6, 2.3, { soft: true }), s('mshelter', 14.18, 5.3, 0.1, 4.6, 2.3, { soft: true }), s('mshelterroof', 15.4, 5.3, 3, 5, 2.5, { b: 2.35 }),
  // the forecourt: two islands, six chargers' worth of posts and the last pump
  span('misland', -7.6, -1.2, 12.9, 13.9, 0.16), span('misland', 1.2, 5.6, 12.9, 13.9, 0.16), s('mcharger', -6.3, 13.4, 0.7, 0.55, 2.05), s('mcharger', -2.6, 13.4, 0.7, 0.55, 2.05), s('mcharger', 2.2, 13.4, 0.7, 0.55, 2.05), s('mpump', 4.5, 13.4, 1, 0.65, 2), s('mbin', -4.5, 13.4, 0.5, 0.45, 1.05),
  ...[-7.1, -1.8, 5.1].map((x) => s('mpost', x === -1.8 ? -0.1 : x, 13.4, 0.4, 0.4, CANOPY.b)), s('mcanopy', CANOPY.x, CANOPY.z, CANOPY.w, CANOPY.d, CANOPY.h, { b: CANOPY.b }), s('washnet', CANOPY.x, CANOPY.z, CANOPY.w, CANOPY.d, 12, { b: CANOPY.h, soft: true }),
  s('mcar', CARS.charge[0], CARS.charge[1], 4.5, 1.85, 1.45), s('mcar', CARS.street[0], CARS.street[1], 4.9, 2, 2.15, { r: CARS.street[2] }),
  s('mbattery', -3.4, 18, 5.4, 1.3, 2.4), s('madwall', 2.4, 19, 3.6, 0.35, 2.5), s('mbattery', 12.4, 17.8, 2.6, 1.2, 2.2), s('madwall', -12, 17.4, 3.4, 0.35, 2.5), s('mtotem', 16.3, 19.9, 1.5, 0.5, 7.5),
  s('mtrolleyrow', -6.2, 7.35, 2.6, 0.62, 1.02), s('mvend', -10.2, 7.2, 1.1, 0.85, 1.95), s('mvend', -9.05, 7.2, 1.1, 0.85, 1.95), s('mgascage', 3, 7.35, 2.4, 0.85, 1.85), s('mstand', 7.1, 7.35, 1.5, 0.85, 1.1), s('mkrail', -13.6, 11.3, 0.6, 3, 0.95, { r: 0.25 }), s('mkrail', 11.4, 11, 3, 0.6, 0.95, { r: 0.3 }), s('mbooth', 15, 12, 1.9, 1.7, 2.5), ...[-3.6, 1.2].map((x) => s('mbollard', x, 7.9, 0.24, 0.24, 1)),
  s('mcourier', 7.05, -6.95, 0.7, 0.5, 0.5, { r: 0.2 }),
];
const net = (x: number, z: number, w: number, d: number): Solid => s('edge', x, z, w, d, 14, { soft: true });
const rim: Solid[] = [net(0, -HZ - 0.5, HX * 2 + 2, 1), net(0, HZ + 0.5, HX * 2 + 2, 1), net(-HX - 0.5, 0, 1, HZ * 2 + 2), net(HX + 0.5, 0, 1, HZ * 2 + 2)];
export const STORE_SOLIDS: Solid[] = [...shell, ...things, ...rim];
export const STORE_SPAWNS: number[][] = [
  [-10.2, -20.2, 2.6], [-8, -20.4, 3], [-5.4, -20.5, 3.14], [-3.6, -19.6, 3.4], [-6, 20.4, 0.3], [-4, 20.3, 0], [-1.8, 20.4, -0.2], [2, 20.7, 0],
  [-12, 19.4, -0.4], [16.6, -8, 1.6], [-14.6, -14.6, 2.6], [13, 20.4, 0.4], [16.6, -20, 2.4], [-13.4, -10.4, 2.9], [8.6, 20.4, 0.3], [15.2, 14.6, 0.4], [13.4, -20.9, 2.4], [-16.4, -20, -2.6],
];
export const STORE_TARGETS: number[][] = [[-6.2, -2, -0.8], [-10.2, 1, -0.8], [1.2, -8, 2.9], [13.6, -7, 2.9], [14, 9.6, 1.3], [8, -1.2, 1.8], [-15, 5.4, -1.6]];
