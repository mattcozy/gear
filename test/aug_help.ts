import type { Match } from '../src/sim/match';
import type { Player } from '../src/sim/player';
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** stand one of their machines somewhere, already set up */
export const strike = (m: Match, by: Player, kind: 'turncoat' | 'gridlock' | 'blackout', x: number, z: number) => { m.strikes.list.push({ id: 20001, kind, who: by.id, x, y: 0, z, yaw: 0, pitch: 0, age: 2, health: 100, wait: 0, left: 0, foe: -1 }); };
