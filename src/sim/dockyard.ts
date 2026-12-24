// What every map is made of. The first map gave this file its name; its layout is in map_dockyard.ts.
import type { Solid } from './solid';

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
export { DOCKYARD } from './map_dockyard';
