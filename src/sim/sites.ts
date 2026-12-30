// Lockout: where the two servers stand on each map, and which end the attackers come from. Each has its back to something solid.
// Found by measuring, not by eye: three ways in or more, 15 m apart, and the defenders' end is about 3 seconds closer than the attackers'.
import type { GameMap } from './dockyard';
import type { Solid } from './solid';

export interface Site { x: number; y: number; z: number; /** the way its front faces */ yaw: number }
/** a server cabinet, in metres */
export const CABINET = { w: 0.96, d: 0.72, h: 2.02 } as const;
const S = (x: number, y: number, z: number, turns: number): Site => ({ x, y, z, yaw: turns * Math.PI / 2 });
/** `from`: attackers start at the end where team 0 (0) or team 1 (1) starts in other modes. A map without an entry can't be played in Lockout */
export const SITES: Record<string, { from: 0 | 1; at: [Site, Site] }> = {
  dockyard: { from: 0, at: [S(23.5, 0, -18.04, 0), S(23, 0, 7.48, 2)] },
  stack: { from: 1, at: [S(-18.5, 0, -11.12, 2), S(-17, 0, 14.78, 2)] },
  baths: { from: 0, at: [S(16.5, 0, -8.95, 0), S(15.5, 0, 12, 0)] },
  store: { from: 0, at: [S(-11.5, 0, 17.97, 2), S(15, 0, 13.25, 2)] },
  office: { from: 1, at: [S(-18.41, 0, -5.5, 3), S(-20, 0, 12.49, 0)] },
  mayday: { from: 1, at: [S(-28.5, 0, -10.55, 2), S(-26.5, 0, 15.78, 2)] },
  rise: { from: 1, at: [S(-21, 0, -6.2, 2), S(5.5, 0, -20.5, 2)] },
  mujin: { from: 0, at: [S(2, 3.6, 27.8, 0), S(20.6, 3.6, 24.5, 3)] },
  // A stands clear, facing the tracks; B is inside the pizzeria
  junction: { from: 0, at: [S(14.5, 0, -11.4, 2), S(11.5, 0, 7.2, 2)] },
  // both are in the bar: A under the pictures on the long wall, B beside the kegs by the low door
  lastcall: { from: 0, at: [S(22.3, 0, -14.46, 2), S(14.4, 0, 4.46, 0)] },
  // A against the long wall in the north lane, B against the wall in the tank yard
  op55: { from: 0, at: [S(7.68, 0, -22, 3), S(13.9, 0, 3.8, 3)] },
};
export const LETTERS = ['A', 'B'] as const;

const cabinet = (s: Site): Solid => ({ x: s.x, z: s.z, w: Math.abs(Math.cos(s.yaw)) > 0.5 ? CABINET.w : CABINET.d, d: Math.abs(Math.cos(s.yaw)) > 0.5 ? CABINET.d : CABINET.w, b: s.y, h: s.y + CABINET.h, kind: 'server' });
const kept = new WeakMap<GameMap, GameMap>();
/** the same map with both cabinets standing in it. Always the same object, so paths are only worked out once */
export function withServers(map: GameMap): GameMap { const at = SITES[map.id]?.at; if (!at) return map; let m = kept.get(map); if (!m) { m = { ...map, solids: [...map.solids, ...at.map(cabinet)] }; kept.set(map, m); kept.set(m, m); } return m; }
/** a step in front of a cabinet: where you stand to use it */
export const front = (s: Site, far = 0.95) => ({ x: s.x - Math.sin(s.yaw) * far, y: s.y, z: s.z - Math.cos(s.yaw) * far });
