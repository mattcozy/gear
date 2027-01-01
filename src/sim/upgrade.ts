// Upgrade: Free-for-all where everyone is handed the same new loadout every 30 seconds: a random gun with random attachments and camo, GEAR, equipment and Augments. Every kill gives your GEAR back.
// Rules only. The whole run of loadouts comes from the seed in the match rules, so every screen knows them before the match starts and can build them first.
import { UPGRADE } from './tuning';
import { BLADE, CAMOS, DROPS, FINISHES, MARKS, PATTERNS, PRIMARIES, RARES, SECONDARIES, withCamo, type Camo, type Weapon } from './weapons';
import { partsFor, withParts } from './parts';
import { AUGMENTS, EQUIPMENT, GEARS, GX, PLACES, carried, gearOf, kitOf, type AugmentId, type EquipId, type GearId, type Kit } from './kit';
import { switchOff } from './gear';
import type { Command, Player } from './player';
import type { Match } from './match';

/** every gun there is, and the knife */
export const POOL: Weapon[] = [...PRIMARIES, ...SECONDARIES, BLADE];
/** every camo a gun can wear */
export const PAINTS: Camo[] = [...CAMOS.map(([c]) => c), ...PATTERNS.flatMap(([p]) => FINISHES.map(([f]) => (p + f) as Camo)), ...MARKS.map(([c]) => c), ...RARES.map(([c]) => c), ...DROPS.map(([c]) => c)];
/** Augments that can come up: Purist takes GEAR away, and GEAR is half of this mode */
export const OFFERED = AUGMENTS.filter((a) => a.id !== 'purist');

/** one loadout everyone wears at once. Killstreaks stay your own */
export interface Roll { gun: Weapon; gear: GearId; equipment: EquipId; augments: AugmentId[] }
export type UpgradeWhat = /** the match went live: the first swap is a full wait away */ 'go' | /** a swap is a few seconds off */ 'warn' | 'swap';
export type UpgradeEvent = { type: 'upgrade'; what: UpgradeWhat; /** which swap, counting from 0 */ stage: number };

/** the same numbers from the same seed, on every device */
export const seeded = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const one = <X>(r: () => number, all: readonly X[]) => all[Math.min(all.length - 1, Math.floor(r() * all.length))];

/** a gun, up to three attachments that fit it and a camo. The knife comes as it is */
export function rollGun(r: () => number): Weapon {
  const g = one(r, POOL); if (g === BLADE) return BLADE; const paint = one(r, PAINTS), fits = partsFor(g).map((p) => p.id);
  for (let i = fits.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [fits[i], fits[j]] = [fits[j], fits[i]]; }
  return withParts(withCamo(g, paint), fits.slice(0, Math.floor(r() * 4)));
}
export const rollOf = (r: () => number): Roll => ({ gun: rollGun(r), gear: one(r, GEARS).id, equipment: one(r, EQUIPMENT).id, augments: PLACES.map(([g]) => one(r, OFFERED.filter((a) => a.group === g)).id) });
/** the loadouts of one match, from its seed */
export const rollsOf = (seed: number): Roll[] => { const r = seeded(seed); return Array.from({ length: UPGRADE.rolls }, () => rollOf(r)); };
/** which of them a swap hands out: in order the first time through, then shuffled again for each time after */
export function pickAt(seed: number, stage: number, n = UPGRADE.rolls): number {
  const lap = Math.floor(stage / n), at = stage % n; if (!lap) return at; const r = seeded(seed + lap * 7919), order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return order[at];
}

export class Upgrade {
  readonly rolls: Roll[];
  /** the swap whose loadout is out now, or -1 before the first look */
  private at = -1; private warned = -1; private went = false;
  private made = new Map<string, Kit>();
  /** goes up whenever this player's hands are changed for them, so their screen is put right */
  private marks = new Map<number, number>();
  constructor(private m: Match, readonly seed: number) { this.rolls = rollsOf(seed); }
  /** the swap that is due by now. Warmup wears the first one */
  get stage() { return Math.floor(Math.max(0, this.m.played) / UPGRADE.every + 1e-9); }
  /** seconds until the next swap */
  get left() { return (this.stage + 1) * UPGRADE.every - Math.max(0, this.m.played); }
  roll(stage = this.stage): Roll { return this.rolls[pickAt(this.seed, stage)]; }
  mark(p: { id: number }) { return this.marks.get(p.id) ?? 0; }
  private bump(p: Player) { this.marks.set(p.id, (this.mark(p) + 1) % 250); }

  /** what this player wears now: the loadout everyone has, with their own killstreaks. The same object every time, so it is only sent once */
  kitFor(p: Player): Kit {
    const streaks = (p.nextKit ?? p.kit).streaks, i = pickAt(this.seed, this.stage), k = `${i}|${streaks.join()}`; let kit = this.made.get(k);
    if (!kit) { const r = this.rolls[i]; this.made.set(k, (kit = kitOf([r.gun], r.equipment, r.augments, r.gear, streaks))); } return kit;
  }

  /** each tick, before anyone moves */
  step() {
    const m = this.m; if (m.phase !== 'live') return; const k = this.stage;
    if (this.at < 0) { this.at = k; this.warned = k; if (!this.went && m.played < 1) this.say('go', k); this.went = true; return; }
    if (k > this.at) { this.at = this.warned = k; for (const p of m.players) if (p.alive) this.arm(p); else p.nextKit = this.kitFor(p); this.say('swap', k); }
    else if (this.warned <= k && this.left <= UPGRADE.warn) { this.warned = k + 1; this.say('warn', k + 1); }
  }
  /** The new loadout is in your hands at once, whatever they were doing. Running GEAR switches off, and the new one is ready to use */
  private arm(p: Player) {
    if (p.active > 0 || p.rig >= 0 || p.reel) { p.rig = -1; p.reel = null; switchOff(p, (what) => this.m.events.push({ type: 'move', who: p.id, what, speed: 0 })); }
    const kit = this.kitFor(p), w = kit.guns[0];
    Object.assign(p, { kit, nextKit: null, carry: kit.guns, mags: [w.magazine], waits: [0], rested: [0], spare: [w.reserve], slot: 0, weapon: w, ammo: w.magazine, swap: UPGRADE.swap, reload: 0, fireWait: 0, shots: 0, pull: 0, owed: 0, bloom: 0, aim: 0, zoom: 0, bipod: 0, fed: 99, triggerHeld: true, blade: false, gear: carried(kit), power: 1, ready: -1, tossed: 0, equipHeld: true, alt: 0, altLeft: 0, altReady: false, altHeld: true });
    p.early.reload = p.early.swap = p.early.equip = p.early.gear = 0; p.knife = Math.min(p.knife, UPGRADE.swap); this.bump(p);
  }
  /** a kill gives your GEAR straight back. Running, its clock goes back to full as well */
  killed(by: Player) {
    if (!by.alive || by.power === Infinity) return; const g = gearOf(by.kit.gear); by.power = Math.max(1, by.power);
    if (by.active > 0) { by.active = g.time; if (g.id === 'winch') by.hooks = GX.winch.hauls; } this.bump(by);
  }
  private say(what: UpgradeWhat, stage: number) { this.m.events.push({ type: 'upgrade', what, stage: stage % 250 }); }

  /** one player's buttons. With the knife in your hand the trigger swings it. A phone's auto-fire doesn't */
  drive(p: Player, c: Command): Command { return p.weapon !== BLADE ? c : { ...c, melee: c.melee || (c.fire && !c.assisted), fire: false, aim: false, reload: false }; }
}
