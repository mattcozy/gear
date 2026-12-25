// The second six pieces of GEAR: Riot Sleeve, Body Double, Chameleon Hood, Ground Ear, Hard Foam and Third Arm. Numbers are in kit.ts.
import type { Vec3 } from './solid';
import type { Player } from './player';

/** Body Double: a palm drone carrying a screen. `body` moves and is drawn like a player, and is never in the match's own list. */
export interface Double { id: number; /** whose */ who: number; body: Player; /** 1 is untouched */ health: number; age: number; /** the way it is trying to go */ heading: number; /** seconds until it next pretends to fire */ wait: number; /** which way it is going round something: 1, -1 or 0 */ side: number }
/** Hard Foam in the air */
export interface Can { id: number; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; age: number }
/** Hard Foam standing. It runs `left` metres one way and `right` the other from x,z, across `yaw`, and is made of `up.length` equal panels, left to right: each is solid once its `up` is true */
export interface Foam { id: number; who: number; x: number; y: number; z: number; yaw: number; left: number; right: number; high: number; /** 1 is untouched */ health: number; age: number; up: boolean[] }

export type Gear2Event =
  /** a Riot Sleeve took a hit there. `left` is what remains, 0 to 1 */
  | { type: 'shield'; who: number; at: Vec3; left: number }
  /** a Body Double is out, turned, pretends to fire (from, to), was hit, or is gone. `by` is who did it, or -1 */
  | { type: 'double'; who: number; what: 'out' | 'turn' | 'shot' | 'hit' | 'down'; by: number; from: Vec3; to: Vec3 }
  /** Ground Ear, for `who` only: a step landed there, this strong from 0 to 1 */
  | { type: 'tremor'; who: number; at: Vec3; power: number }
  | { type: 'foam'; who: number; what: 'toss' | 'bounce' | 'grow' | 'hit' | 'down'; at: Vec3 }
  /** Third Arm fired. `foe` is who it hit, or -1 */
  | { type: 'arm'; who: number; foe: number; from: Vec3; to: Vec3 };
