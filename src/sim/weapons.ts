// The one place weapon numbers live. Client, bots and (later) the server all read this table.
import { ARSENAL, LAST_WORD } from './arsenal';
import type { PartId } from './parts';

export type Category = 'Assault rifle' | 'SMG' | 'LMG' | 'Shotgun' | 'Sniper' | 'Launcher' | 'Pistol';

export interface Weapon {
  id: string;
  name: string;
  category: Category;
  auto: boolean;
  silenced: boolean;
  damage: number;
  headMultiplier: number;
  /** full damage out to this many metres */
  range: number;
  /** share of damage lost per metre past `range` */
  falloff: number;
  minDamage: number;
  magazine: number;
  /** rounds carried on top of the first magazine */
  reserve: number;
  /** seconds between shots */
  interval: number;
  /** the first rounds of every pull leave this close together and kick only once they are all away, then it waits `rest` and settles to `interval` */
  opener?: { rounds: number; interval: number; rest: number };
  /** every round of a long pull leaves in groups this size, this close together. `interval` is then the average, so the wait between groups is whatever is left. A tap still sends a whole group */
  repeat?: { rounds: number; interval: number };
  /** starts this slow and works up to `interval` over this many rounds of one long pull */
  ramp?: { from: number; rounds: number };
  /** fed by hand, one at a time: `reload` is the time for each, and firing stops it with whatever is in */
  shells?: boolean;
  reload: number;
  /** some guns take longer from empty, because the action has to be worked too */
  reloadEmpty?: number;
  aimTime: number;
  aimFov: number;
  moveScale: number;
  /** cone half-angles in radians */
  hipSpread: number;
  hipSpreadMoving: number;
  hipSpreadMax: number;
  aimSpread: number;
  /** [up, right] kick per shot in radians. The same every time, so it can be learned. The last entries repeat. */
  recoil: [number, number][];
  recoilLoop: number;
  /** shotgun: pellets per shell */
  pellets?: number;
  /** how much its bullets can get through, if not the usual for its kind: see pierce.ts */
  pierce?: number;
  /** full scope: hides the gun when aimed */
  scope?: boolean;
  /** launcher: fires a bouncing round instead of a bullet */
  blast?: { damage: number; radius: number; speed: number; fuse: number; self: number; /** a rocket: flies dead straight and goes off on whatever it touches */ rocket?: boolean };
  /** the look it comes with */
  camo: Camo;
  /** what is attached: see parts.ts. Already counted in the numbers above */
  parts?: PartId[];
}

/** 'issue' is how a gun leaves the factory. Only guns that have a factory finish offer it. */
export type Pattern = 'soot' | 'rebar' | 'hazard' | 'fracture' | 'takeover';
export type Mark = 'scrim' | 'primer' | 'splinter' | 'whitewash' | 'wrapped' | 'heat' | 'tagged' | 'verdigris' | 'toolpath' | 'circuit';
export type Rare = 'capillary' | 'quicksilver' | 'swarm' | 'porcelain' | 'awake';
/** thirty from GEAR Cases, for every gun at once */
export type Drop = 'dusk' | 'tundra' | 'mesa' | 'pine' | 'concrete' | 'rustline' | 'navy' | 'drab' | 'graphite' | 'dune' | 'cobalt' | 'ember' | 'arctic' | 'jade' | 'oxblood' | 'topo' | 'carbon' | 'bruise' | 'hexcore' | 'damascus' | 'mirror' | 'tracer' | 'aurora' | 'glitch' | 'voidglass' | 'molten' | 'scanline' | 'nanoweave' | 'overmind' | 'phantom';
export type Earned = Mark | Rare | Drop;
export type Camo = 'issue' | 'silver' | 'red' | 'walnut' | 'obsidian' | 'gold' | Earned | Pattern | `${Pattern}-dark` | `${Pattern}-lit`;
export const CAMOS: [Camo, string][] = [['silver', 'Silver'], ['red', 'Red'], ['walnut', 'Wood'], ['obsidian', 'Obsidian'], ['gold', 'Gold']];
/** the five you earn for every gun at once. Prestige adds a blacked-out and then a glowing finish to each */
export const PATTERNS: [Pattern, string][] = [['soot', 'Soot'], ['rebar', 'Rebar'], ['hazard', 'Hazard'], ['fracture', 'Fracture'], ['takeover', 'Takeover']];
export const FINISHES: ['' | '-dark' | '-lit', string][] = [['', 'Plain'], ['-dark', 'Blacked out'], ['-lit', 'Glowing']];
/** ten to earn on each gun, by kills with that gun */
export const MARKS: [Mark, string, number][] = [['scrim', 'Scrim', 20], ['primer', 'Primer', 40], ['splinter', 'Splinter', 70], ['whitewash', 'Whitewash', 100], ['wrapped', 'Wrapped', 140], ['heat', 'Heat Tint', 180], ['tagged', 'Tagged', 230], ['verdigris', 'Verdigris', 280], ['toolpath', 'Toolpath', 340], ['circuit', 'Circuit', 400]];
/** five for every gun at once, by kills with all of them together */
export const RARES: [Rare, string, number][] = [['capillary', 'Capillary', 250], ['quicksilver', 'Quicksilver', 500], ['swarm', 'Swarm', 1000], ['porcelain', 'Porcelain', 2000], ['awake', 'Awake', 4000]];
/** the thirty from GEAR Cases, and how rare each is, 0 to 4 */
export const DROPS: [Drop, string, number][] = [
  ['dusk', 'Dusk Digital', 0], ['tundra', 'Tundra', 0], ['mesa', 'Mesa', 0], ['pine', 'Pine', 0], ['concrete', 'Concrete', 0], ['rustline', 'Rustline', 0], ['navy', 'Deep Navy', 0], ['drab', 'Olive Drab', 0], ['graphite', 'Graphite', 0], ['dune', 'Dune', 0],
  ['cobalt', 'Cobalt', 1], ['ember', 'Ember Stripe', 1], ['arctic', 'Arctic Splinter', 1], ['jade', 'Jade', 1], ['oxblood', 'Oxblood', 1], ['topo', 'Topo', 1], ['carbon', 'Carbon', 1], ['bruise', 'Bruise', 1],
  ['hexcore', 'Hexcore', 2], ['damascus', 'Damascus', 2], ['mirror', 'Mirror', 2], ['tracer', 'Tracer', 2], ['aurora', 'Aurora', 2], ['glitch', 'Glitch', 2],
  ['voidglass', 'Voidglass', 3], ['molten', 'Molten', 3], ['scanline', 'Scanline', 3], ['nanoweave', 'Nanoweave', 3],
  ['overmind', 'Overmind', 4], ['phantom', 'Phantom', 4],
];
export const isDrop = (c: string): c is Drop => DROPS.some(([k]) => k === c);
export const isEarned = (c: string): c is Earned => MARKS.some(([k]) => k === c) || RARES.some(([k]) => k === c) || isDrop(c);
export const camoName = (c: Camo) => { const [id, f] = c.split('-'), n = [...CAMOS, ...PATTERNS, ...MARKS, ...RARES, ...DROPS].find(([k]) => k === id)?.[1] ?? id; return f === 'dark' ? `${n}, blacked out` : f === 'lit' ? `${n}, glowing` : n; };
export const isCamo = (c: unknown): c is Camo => typeof c === 'string' && (CAMOS.some(([k]) => k === c) || isEarned(c) || PATTERNS.some(([k]) => FINISHES.some(([f]) => k + f === c)));

export const AMX27: Weapon = {
  id: 'amx27',
  name: 'AMX 27',
  category: 'Assault rifle',
  auto: true,
  silenced: false,
  damage: 33,
  headMultiplier: 1.4,
  range: 28,
  falloff: 0.022,
  minDamage: 0.7,
  magazine: 30,
  reserve: 90,
  interval: 0.08,
  reload: 2.2,
  aimTime: 0.185,
  aimFov: 52,
  moveScale: 1,
  hipSpread: 0.022,
  hipSpreadMoving: 0.014,
  hipSpreadMax: 0.055,
  aimSpread: 0.0012,
  recoil: [
    [0.0095, 0.0], [0.0085, 0.0012], [0.008, 0.002], [0.0075, 0.0022], [0.007, 0.0016],
    [0.0062, -0.0008], [0.0058, -0.0024], [0.0055, -0.003], [0.0052, -0.0026], [0.005, -0.001],
    [0.0048, 0.0014], [0.0046, 0.0028], [0.0046, 0.003], [0.0046, 0.0018], [0.0046, -0.0006],
    [0.0046, -0.0024], [0.0046, -0.003], [0.0046, -0.002],
  ],
  recoilLoop: 8,
  camo: 'silver',
};

export const PISTOL: Weapon = {
  id: 'pistol',
  name: 'Sidearm',
  category: 'Pistol',
  auto: false,
  silenced: false,
  damage: 34,
  headMultiplier: 1.5,
  range: 14,
  falloff: 0.035,
  minDamage: 0.62,
  magazine: 12,
  reserve: 36,
  interval: 0.14,
  reload: 1.3,
  aimTime: 0.15,
  aimFov: 60,
  moveScale: 1.08,
  hipSpread: 0.018,
  hipSpreadMoving: 0.01,
  hipSpreadMax: 0.05,
  aimSpread: 0.002,
  recoil: [[0.016, 0.001], [0.016, -0.0015], [0.016, 0.002]],
  recoilLoop: 2,
  camo: 'obsidian',
};

/** A buzz saw up close, silent on the radar, weak past a room's length. Climbs fast, then swings left and right. */
export const RIPPER: Weapon = {
  id: 'ripper', name: 'Sonic Ripper', category: 'SMG', auto: true, silenced: true, damage: 25.5, headMultiplier: 1.5, range: 11, falloff: 0.04, minDamage: 0.67,
  magazine: 40, reserve: 120, interval: 0.06, reload: 1.8, aimTime: 0.16, aimFov: 58, moveScale: 1.1, hipSpread: 0.026, hipSpreadMoving: 0.008, hipSpreadMax: 0.06, aimSpread: 0.006,
  recoil: [[0.0055, 0.001], [0.0052, 0.002], [0.005, 0.003], [0.0045, 0.0034], [0.004, 0.002], [0.0036, -0.001], [0.0034, -0.0034], [0.0032, -0.0044], [0.003, -0.004], [0.003, -0.0016], [0.003, 0.0016], [0.003, 0.004], [0.003, 0.0044], [0.003, 0.003]], recoilLoop: 10, camo: 'red',
};
/** Two shells and a huge shove. One shot kills in a doorway. */
export const S769: Weapon = {
  id: '769', name: '769', category: 'Shotgun', auto: false, silenced: false, damage: 17, headMultiplier: 1.2, range: 6.5, falloff: 0.08, minDamage: 0.15, pellets: 10,
  magazine: 2, reserve: 24, interval: 0.24, reload: 1.55, aimTime: 0.22, aimFov: 60, moveScale: 1.03, hipSpread: 0.062, hipSpreadMoving: 0.004, hipSpreadMax: 0.075, aimSpread: 0.042,
  recoil: [[0.05, 0.004], [0.055, -0.006]], recoilLoop: 2, camo: 'walnut',
};
/** One round, one kill to the body or head. Slow, heavy, useless from the hip. */
export const SNPR67: Weapon = {
  id: 'snpr67', name: 'SN-PR67', category: 'Sniper', auto: false, silenced: false, damage: 100, headMultiplier: 1.5, range: 80, falloff: 0.01, minDamage: 0.8, scope: true,
  magazine: 5, reserve: 20, interval: 1.15, reload: 2.7, aimTime: 0.34, aimFov: 17, moveScale: 0.94, hipSpread: 0.1, hipSpreadMoving: 0.03, hipSpreadMax: 0.14, aimSpread: 0,
  recoil: [[0.06, 0.006]], recoilLoop: 1, camo: 'obsidian',
};
/** Six rounds that bounce, then go off. Watch your own feet. */
export const BUCKER: Weapon = {
  id: 'bucker', name: 'Virtual Bucker', category: 'Launcher', auto: false, silenced: false, damage: 0, headMultiplier: 1, range: 0, falloff: 0, minDamage: 1, blast: { damage: 190, radius: 4.8, speed: 23, fuse: 1.5, self: 0.6 },
  magazine: 6, reserve: 6, interval: 0.55, reload: 3.4, aimTime: 0.26, aimFov: 60, moveScale: 0.95, hipSpread: 0.012, hipSpreadMoving: 0.006, hipSpreadMax: 0.03, aimSpread: 0.004,
  recoil: [[0.034, 0.003], [0.034, -0.004]], recoilLoop: 2, camo: 'gold',
};

/** Gun Ladder's last step: nothing but a knife in your hand, and light on your feet. Not a gun anyone can pick, so it is in none of the lists */
export const BLADE: Weapon = {
  id: 'blade', name: 'Knife', category: 'Pistol', auto: false, silenced: true, damage: 0, headMultiplier: 1, range: 0, falloff: 0, minDamage: 1, magazine: 0, reserve: 0, interval: 0.62, reload: 1, aimTime: 0.2, aimFov: 60,
  moveScale: 1.12, hipSpread: 0, hipSpreadMoving: 0, hipSpreadMax: 0, aimSpread: 0, recoil: [[0, 0]], recoilLoop: 1, camo: 'obsidian',
};

export const PRIMARIES = [AMX27, RIPPER, S769, SNPR67, BUCKER, ...ARSENAL];
export const SECONDARIES = [PISTOL, LAST_WORD];
export const WEAPONS: Record<string, Weapon> = Object.fromEntries([...PRIMARIES, ...SECONDARIES].map((w) => [w.id, w]));
/** seconds to put one gun away and bring the other up */
export const SWAP_TIME = 0.42;
/** seconds from letting go of equipment until the gun is back up */
export const THROW_TIME = 0.32;

const painted = new Map<string, Weapon>();
/** the same gun wearing another camo, with whatever is attached still on it */
export function withCamo(w: Weapon, camo: Camo): Weapon {
  if (w.camo === camo) return w; const k = `${w.id}|${camo}|${w.parts?.join('+') ?? ''}`; let p = painted.get(k); if (!p) painted.set(k, (p = { ...w, camo })); return p;
}

export const KNIFE = { reach: 2.1, lunge: 2.9, windup: 0.11, time: 0.62, cone: 0.6 } as const;

export function damageAt(w: Weapon, distance: number, head: boolean): number {
  const scale = Math.max(w.minDamage, 1 - Math.max(0, distance - w.range) * w.falloff);
  return w.damage * scale * (head ? w.headMultiplier : 1);
}

export function recoilAt(w: Weapon, shot: number): [number, number] {
  const n = w.recoil.length;
  return w.recoil[shot < n ? shot : n - w.recoilLoop + ((shot - n) % w.recoilLoop)];
}

/** the kinds of gun, in the order the menus show them */
export const KINDS: [Category, string, string][] = [
  ['Assault rifle', 'Assault rifles', 'Good at every distance'], ['SMG', 'SMGs', 'Fast and close'], ['LMG', 'LMGs', 'Big magazines, slow to move'],
  ['Shotgun', 'Shotguns', 'One room, one shot'], ['Sniper', 'Snipers', 'One hit from far away'], ['Launcher', 'Launchers', 'Explosives'],
];
