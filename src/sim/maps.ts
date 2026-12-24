// Every map in the game.
import type { Solid } from './solid';
import { DOCKYARD, type GameMap, type Spawn, type TargetSpot } from './dockyard';
import { MAYDAY } from './map_mayday';
import { BATHS_MAP, STACK_MAP, STORE_MAP } from './layouts.js';
import { OFFICE_GAPS, OFFICE_H, OFFICE_SOLIDS, OFFICE_SPAWNS, OFFICE_TARGETS } from './map_office';
import { RISE_MAP, ROOM, SUITE, SUITE_GAPS, WARD, WARD_GAPS } from './map_rise';
import { MUJIN_RAW, H as MUJIN_H, ROOFS as MUJIN_ROOFS, WELLS as MUJIN_WELLS } from './map_mujin';

type Raw = { x: number; z: number; w: number; d: number; h: number; b?: number; r?: number; soft?: boolean; k: string };
const solids = (raw: unknown): Solid[] => (raw as Raw[]).map((s) => ({ x: s.x, z: s.z, w: s.w, d: s.d, h: s.h, b: s.b, r: s.r, soft: s.soft, kind: s.k }));
/** stops grenades leaving through a roof. Drawn by the map itself. */
const ceiling = (x: number, z: number, w: number, d: number, b: number): Solid => ({ x, z, w, d, b, h: b + 0.4, kind: 'ceiling' });
export interface Gap { x: number; z: number; w: number; d: number }
/** a roof with holes in it. A net over each hole keeps people in and lets everything else through */
const roof = (x: number, z: number, w: number, d: number, b: number, gaps: Gap[]): Solid[] => {
  let sheets = [{ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }];
  for (const g of gaps) { const a = { x0: g.x - g.w / 2, x1: g.x + g.w / 2, z0: g.z - g.d / 2, z1: g.z + g.d / 2 }; sheets = sheets.flatMap((s) => { if (a.x0 >= s.x1 || a.x1 <= s.x0 || a.z0 >= s.z1 || a.z1 <= s.z0) return [s]; const z0 = Math.max(s.z0, a.z0), z1 = Math.min(s.z1, a.z1); return [{ ...s, z1: z0 }, { ...s, z0: z1 }, { x0: s.x0, x1: a.x0, z0, z1 }, { x0: a.x1, x1: s.x1, z0, z1 }].filter((q) => q.x1 - q.x0 > 0.01 && q.z1 - q.z0 > 0.01); }); }
  return [...sheets.map((s) => ceiling((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, s.x1 - s.x0, s.z1 - s.z0, b)), ...gaps.map((g) => ({ ...ceiling(g.x, g.z, g.w, g.d, b), soft: true })),
    // nobody gets up on top: from there you could shoot down through the holes
    { x, z, w, d, b: b + 0.4, h: 12, kind: 'ceiling', soft: true }];
};
/** where the sky shows: the pool and both halls of The Baths, a window over Morty's aisles and a hole over his checkout */
const BATH_GAPS: Gap[] = [{ x: 0, z: 0.4, w: 7.4, d: 5.6 }, { x: -13.6, z: -0.6, w: 4, d: 6 }, { x: 13.6, z: -0.6, w: 4, d: 6 }];
const STORE_GAPS: Gap[] = [{ x: -4.3, z: STORE_MAP.OZ + 1.6, w: 5.4, d: 5.4 }, { x: 4.9, z: STORE_MAP.OZ + 1.2, w: 4.2, d: 6.4 }];
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw]) => ({ x, y: 0, z, yaw }));
const plates = (list: number[][]): TargetSpot[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));

export const STACK: GameMap = {
  id: 'stack', name: 'The Stack', halfX: 24.4, halfZ: 14, side: 'x', home: 4, solids: solids(STACK_MAP.solids),
  spawns: at([[-22.6,0.7,-1.31],[-23,2,-1.05],[-21.5,1.5,-1.05],[-21.5,-0.5,-2.36],[22.6,0.7,1.31],[23,2,1.05],[21.5,1.5,1.05],[21.5,-0.5,2.36],[-17.4,-5.4,-1.57],[17.4,-5.4,1.57],[0,13,0.52],[0,-13,-2.62],[-14,13,-0.52],[14,13,1.57],[-5.5,1,-0.52],[7,2.5,-0.26],[-10.5,-13,-2.88],[10.5,-13,2.88]]),
  targets: plates([[1.5,-4.5,1.57],[-13.5,4.5,-0.79],[14.5,5,1.57],[-17.5,-12.5,-1.57],[17.5,-12.5,1.57],[7,13,1.57],[-7,13,-1.57]]),
};
export const BATHS: GameMap = {
  id: 'baths', name: 'The Baths', halfX: 21.1, halfZ: 9.9, side: 'x', home: 4, solids: [...solids(BATHS_MAP.solids), ...roof(0, -0.4, 43, 20, BATHS_MAP.BH, BATH_GAPS)], gaps: BATH_GAPS,
  spawns: at([[-19,-0.3,-1.31],[-19.5,1,-1.31],[-17.5,-0.5,-2.62],[-20,-1.5,-1.83],[19,-0.3,1.31],[18.5,1,1.31],[17.5,-0.5,2.62],[20,-1.5,1.83],[-14.6,7.4,-1.57],[14.4,-7.6,1.57],[2.5,8,1.57],[-2.5,-8.5,-1.57],[-6,1.5,-1.31],[5.5,-2,1.83],[12,8,1.31],[-11.5,-7.5,-1.57],[-7.5,8,-0.79],[4.5,-8.5,2.62]]),
  targets: plates([[11,1.5,1.83],[-11.5,-1,-0.79],[-0.5,3,-0.52],[1,-5,2.88],[9.5,-7.5,1.57],[7,7.5,0.79],[-7,-7.5,-2.36]]),
  ground: (x, z) => (BATHS_MAP.inPool(x, z) ? -0.44 : BATHS_MAP.inPit(x, z) ? -0.4 : 0), wet: (x, z) => BATHS_MAP.inPool(x, z),
};
export const STORE: GameMap = {
  id: 'store', name: 'Bargain Morty’s', halfX: 13.7, halfZ: 16.2, side: 'z', home: 4, solids: [...solids(STORE_MAP.solids), ...roof(0, STORE_MAP.OZ, 18.2, 15.2, STORE_MAP.H, STORE_GAPS)], gaps: STORE_GAPS,
  spawns: at([[8.6,-14.1,1.57],[10,-14,-2.88],[7.5,-15,-2.62],[7.5,-13,1.57],[-1.4,13.8,0],[-1,12.5,0],[-2.5,13,-0.52],[0,14,0],[-10.6,13.2,-0.79],[12.2,0,1.57],[-12,-7.5,3.14],[-1,-0.5,-1.83],[12.5,13,0.79],[-3.5,-14.5,-1.57],[-10.5,2,-2.36],[5.5,6,1.57],[5,-5.5,2.62],[-11,-15,3.14]]),
  targets: plates([[-4.5,-7,-2.88],[-4.5,6,-0.79],[12.5,-7,2.88],[12,6.5,1.31],[6.5,15,0.79],[4.5,0.5,1.83],[2,-13.5,1.57]]),
};
export const OFFICE: GameMap = {
  id: 'office', name: '9 to 5', halfX: 21, halfZ: 11.4, side: 'x', home: 4, solids: [...OFFICE_SOLIDS, ...roof(0, 0, 42, 22.8, OFFICE_H, OFFICE_GAPS)], gaps: OFFICE_GAPS, spawns: at(OFFICE_SPAWNS), targets: plates(OFFICE_TARGETS),
};
/** open air between two roofed buildings, so it has no `gaps`: machines treat it as outdoors, and what falls still needs sky above it */
export const RISE: GameMap = { ...RISE_MAP, solids: [...RISE_MAP.solids, ...roof(WARD.x, WARD.z, WARD.w, WARD.d, ROOM, WARD_GAPS), ...roof(SUITE.x, SUITE.z, SUITE.w, SUITE.d, ROOM, SUITE_GAPS)] };
export const MUJIN: GameMap = { ...MUJIN_RAW, solids: [...MUJIN_RAW.solids, ...MUJIN_ROOFS.flatMap(([x, z, w, d], i) => roof(x, z, w, d, MUJIN_H, i ? [] : MUJIN_WELLS))] };
export const MAPS: GameMap[] = [DOCKYARD, STACK, BATHS, STORE, OFFICE, MAYDAY, RISE, MUJIN];
export const mapOf = (id: string) => MAPS.find((m) => m.id === id) ?? DOCKYARD;
export type { GameMap };
