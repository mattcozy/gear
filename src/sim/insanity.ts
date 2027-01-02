// Insanity: one player, no waves, no end. Kills in a row multiply every point, loot and power-ups lie round a lap of the map, and what comes for you only ever gets worse.
// Rules only. Everything about a run is in `s`, one plain object. Where enemies come from and what each kind does with itself is in bot_insanity.ts.
import { INSANITY as N, MOVE, TICK } from './tuning';
import { BLADE, PISTOL, WEAPONS, type Weapon } from './weapons';
import { augOf, gearOf, kitOf, type AugmentId, type EquipId, type GearId, type Kit, type StreakId } from './kit';
import { STREAKS } from './streaks';
import { PICKS, type PickSpot } from './insanity_spots';
import { eyeOf, spawn, type Boost, type Command, type Player } from './player';
import { wrap, type Vec3 } from './solid';
import { powerOf } from './pierce';
import { navOf, type Nav } from './nav';
import type { Match } from './match';

export type Breed = 'infantry' | 'armored' | 'shield' | 'runner' | 'sapper' | 'elite';
export type Power = 'time' | 'ammo' | 'double' | 'freeze' | 'rage' | 'guard' | 'turret' | 'rats';
export type Surge = 'pack' | 'elite' | 'drop' | 'flood';
/** the Augments a combo brings, in order. They are the game's own, and they stay for the rest of the run */
export const PERKS: [AugmentId, string][] = (['bearings', 'carbon', 'draw', 'evasion', 'adrenal', 'loads', 'mesh', 'salvage', 'reflex'] as AugmentId[]).map((id) => [id, augOf(id)!.name]);
export const POWERS: Record<Power, string> = { time: '+20 seconds', ammo: 'Full ammo', double: 'Double score', freeze: 'Combo freeze', rage: 'Double damage', guard: 'Can’t be hurt', turret: 'Turret', rats: 'Rat Pack' };
/** ways to kill that take some doing, easiest to read first. `pay`: points before the multiplier */
export const STYLES = {
  head: ['Headshot', 50], knife: ['Knife', 50], far: ['Long shot', 70], air: ['Airborne', 80], slide: ['Sliding', 70], wall: ['Through the wall', 90], one: ['Collateral', 120], blast: ['Blast', 50], throw: ['Throwing knife', 90], triple: ['Triple', 100], thread: ['Close call', 80], last: ['Last round', 90], gear: ['In GEAR', 50],
} as const satisfies Record<string, readonly [string, number]>;
export type Style = keyof typeof STYLES;
const BLASTS = ['Frag', 'Digi-Charge', 'Thermite', 'Landmine'];
/** what Overdrive's jump is called in the kill feed */
export const ARC = 'Overdrive';
export const SURGES: Record<Surge, string> = { pack: 'Runner pack', elite: 'Elite incoming', drop: 'Supply drop', flood: 'Flood' };
const HELD: Partial<Record<Power, StreakId>> = { turret: 'turncoat', rats: 'rats' };

const gun = (id: string, move = 1): Weapon => ({ ...WEAPONS[id], moveScale: move });
/** what each kind is. `from`: the minute it first shows up. `odds`: how often, and how much more often every minute. `move`: times the usual speed */
export const BREEDS: Record<Breed, { name: string; health: number; points: number; from: number; odds: [number, number]; most: number; guns: Weapon[]; move: number; size: number }> = {
  infantry: { name: 'Infantry', health: 68, points: 100, from: 0, odds: [10, 0], most: 99, guns: [gun('squeaker'), gun('m4'), gun('amx27')], move: 1, size: 1 },
  runner: { name: 'Runner', health: 50, points: 120, from: 0.35, odds: [2.5, 0.3], most: 6, guns: [BLADE], move: 1.12, size: 1 },
  armored: { name: 'Armored', health: 200, points: 220, from: 0.75, odds: [1.5, 0.3], most: 4, guns: [gun('warmonger'), gun('strgr')], move: 0.84, size: 1.04 },
  sapper: { name: 'Sapper', health: 62, points: 160, from: 1, odds: [1.6, 0.25], most: 4, guns: [BLADE], move: 1.02, size: 1 },
  shield: { name: 'Shield', health: 90, points: 200, from: 1.25, odds: [1.2, 0.2], most: 3, guns: [PISTOL], move: 1, size: 1 },
  elite: { name: 'Elite', health: 700, points: 700, from: 1.6, odds: [0, 0], most: 1, guns: [gun('ruin')], move: 0.74, size: 1.14 },
};
export const BREED_LIST = Object.keys(BREEDS) as Breed[];
/** the guns lying about, in no order. A spot never offers the same one twice running */
export const SHELF: Weapon[] = ['amx27', 'm4', 'an94', 'squeaker', 'strgr', 'corkscrew', 'landlord', 'arma22', 'ruin', 'slowburn', 'hammer50', 'warmonger'].map((id) => WEAPONS[id]);
const FIRST: Weapon[] = ['amx27', 'm4', 'squeaker'].map((id) => WEAPONS[id]);
/** how many of each piece of equipment one pick-up gives */
export const TOSS: [EquipId, number][] = [['frag', 2], ['tknife', 3], ['digi', 2], ['thermite', 2], ['mine', 2]];
export const HANDED: GearId[] = ['arm', 'stim', 'magnet', 'double', 'boots', 'foam', 'plate'];
const PLAIN: Boost = { reload: 1, swap: 1, move: 1, wait: 1, heal: 1, size: 1 };

export interface Spot { /** place in SHELF, TOSS or HANDED. Ammo has only one kind */ item: number; /** seconds until it is back, 0 when it is there */ wait: number }
export interface Chip extends Vec3 { id: number; age: number }
export interface Boon extends Vec3 { id: number; kind: Power; age: number; /** a supply drop, the one worth crossing the map for */ far?: boolean }
/** one enemy body: what it is now, seconds of fuse left once it has lit, and how long it has been getting nowhere */
export interface Body { breed: Breed; fuse: number; lost: number; x: number; z: number; /** a grenade or two already went at this one's blast */ blown: boolean }
export interface RunState {
  seconds: number; clock: number; overtime: boolean; score: number; kills: number;
  combo: number; best: number; hold: number; /** how much loot may still count */ loot: number;
  perks: number; /** GEAR handed out so far */ handed: number; gears: GearId[]; held: StreakId[];
  double: number; freeze: number; rage: number; guard: number;
  spots: Spot[]; chips: Chip[]; boons: Boon[]; bodies: Record<number, Body>;
  next: number; surge: number; surges: Surge[]; flood: number; due: Breed[]; drop: number; elite: number; quiet: number;
  /** Overdrive: how full the meter is, how many times it has gone off, seconds left of it, how long it has run and its kills so far */ charge: number; drives: number; drive: number; driven: number; spree: number; /** the last few styles, and when the last few kills were */ styles: Style[]; times: number[];
  /** the last good footing, for a map you can fall off */ foot: Vec3 | null;
  still: number; stillX: number; stillY: number; stillZ: number; nade: number;
}
/** one finished run, as it is kept and compared */
export interface RunResult { map: string; score: number; combo: number; kills: number; seconds: number; version: number }
export const RUN_VERSION = 2;

export type InsanityWhat = 'kill' | 'chip' | 'take' | 'refill' | 'power' | 'boon' | 'step' | 'perk' | 'gear' | 'lost' | 'overtime' | 'surge' | 'come' | 'fuse' | 'still' | 'deploy' | 'toss' | 'supply' | 'dropped' | 'style' | 'drive' | 'arc' | 'driven' | 'caught';
export type InsanityEvent = { type: 'insanity'; what: InsanityWhat; /** points for kills and loot, a place in a list for the rest */ n: number; /** what it was */ id: string; at?: Vec3 };

export const stepAt = (combo: number) => { let i = 0; while (i + 1 < N.steps.length && combo >= N.steps[i + 1][0]) i++; return i; };
export const timesAt = (combo: number): number => N.steps[stepAt(combo)][1];
export const holdAt = (combo: number) => N.hold[0] + (N.hold[1] - N.hold[0]) * Math.min(1, combo / N.tight);
export const nextPerk = (perks: number) => (perks < PERKS.length ? { at: N.perks[perks], name: PERKS[perks][1] } : null);
const clampTo = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Insanity {
  readonly picks: PickSpot[]; readonly s: RunState; /** the one person in here */ me!: Player; readonly cap: number;
  readonly dull = N.dull;
  private n = 1; private used = false; private bag: number[] = []; private kits = new Map<Weapon, Kit>(); private places: Vec3[] = []; private from: number[] = [];
  constructor(private m: Match, cap = 12) {
    this.cap = cap; this.picks = PICKS[m.map.id] ?? m.map.spawns.slice(0, 8).map((q, i) => ({ x: q.x, y: q.y, z: q.z, kind: i % 2 ? 'ammo' : 'gun' }));
    this.s = { seconds: 0, clock: N.clock, overtime: false, score: 0, kills: 0, combo: 0, best: 0, hold: 0, loot: 3, perks: 0, handed: 0, gears: [], held: [], double: 0, freeze: 0, rage: 0, guard: 0, spots: this.picks.map(() => ({ item: -1, wait: 0 })), chips: [], boons: [], bodies: {}, next: 1, surge: N.event, surges: [], flood: 0, due: [], drop: 20, elite: BREEDS.elite.from * 60, quiet: 0, charge: 0, drives: 0, drive: 0, driven: 0, spree: 0, styles: [], times: [], foot: null, still: 0, stillX: 0, stillY: 0, stillZ: 0, nade: 0 };
    this.picks.forEach((_, i) => this.stock(i));
  }
  get nav(): Nav { return navOf(this.m.map, this.m.space, this.m.map.spawns.slice(0, 1)); }
  /** how long the combo holds right now. Overtime is kinder at first, because there it is all you have */
  get full() { return holdAt(this.s.combo) + (this.s.overtime ? Math.max(0, N.mercy - this.minutes * 0.3) : 0); }
  get times() { return timesAt(this.s.combo); }
  get minutes() { return this.s.seconds / 60; }
  get result(): RunResult { const s = this.s; return { map: this.m.map.id, score: s.score, combo: s.best, kills: s.kills, seconds: Math.floor(s.seconds), version: RUN_VERSION }; }
  private say(what: InsanityWhat, id = '', n = 0, at?: Vec3) { this.m.events.push({ type: 'insanity', what, id, n, ...(at && { at: { x: at.x, y: at.y, z: at.z } }) }); }
  private any<X>(a: readonly X[]): X { return a[Math.min(a.length - 1, Math.floor(this.m.random() * a.length))]; }

  /* ---------- who is in it ---------- */
  /** the player starts at once; everyone else waits out of sight until they are sent */
  join(p: Player) {
    if (p.team) { p.alive = false; this.s.bodies[p.id] = { breed: 'infantry', fuse: 0, lost: 0, x: 0, z: 0, blown: false }; return; }
    this.me = p; p.kit = { ...kitOf([PISTOL], 'frag', [], HANDED[0]), augments: [] }; p.nextKit = null;
    // somewhere with a good gun in sight, close enough to run for
    const all = this.m.map.spawns, seen = all.flatMap((q) => this.picks.map((k, i) => ({ q, i, d: Math.hypot(k.x - q.x, k.z - q.z), k })).filter(({ k, d }) => k.kind === 'gun' && d > 4 && d < 13 && Math.abs(k.y - q.y) < 1 && this.m.space.clear({ x: q.x, y: q.y + MOVE.eye, z: q.z }, { x: k.x, y: k.y + 0.7, z: k.z }))), pick = seen.length ? this.any(seen) : null, q = pick?.q ?? this.any(all);
    if (pick) this.s.spots[pick.i].item = SHELF.indexOf(this.any(FIRST));
    spawn(p, q.x, q.y, q.z, pick ? Math.atan2(-(pick.k.x - q.x), -(pick.k.z - q.z)) : this.m.facing(q)); p.boost = { ...PLAIN, wait: N.rest }; p.gear = p.power = 0; Object.assign(this.s, { stillX: q.x, stillY: q.y, stillZ: q.z }); this.m.events.push({ type: 'spawn', who: p.id });
  }
  breed(p: { id: number }): Breed { return this.s.bodies[p.id]?.breed ?? 'infantry'; }
  get foes() { return this.m.players.filter((p) => p.team && p.alive); }
  private count(b: Breed) { let n = 0; for (const p of this.m.players) if (p.team && p.alive && this.s.bodies[p.id].breed === b) n++; return n; }

  /* ---------- how bad it is by now. Minutes in, and never level ---------- */
  /** how many are wanted at once */
  get want() { const t = this.s.seconds; if (t < N.quietly) return 0; if (t < N.calm) return Math.min(this.cap, N.pair + (t > 22 ? 1 : 0)); return Math.min(this.cap, Math.floor(N.first + (this.minutes - N.calm / 60) * N.more + 1) + (this.s.flood > 0 ? 4 : 0) + (this.s.drive > 0 ? N.drive.crowd : 0)); }
  /** seconds to the next one */
  get gap() { const g = Math.max(N.least, N.gap - this.minutes * N.sooner) * (this.s.seconds < N.calm ? 1.2 : 1) * (this.s.flood > 0 || this.s.drive > 0 ? 0.35 : 1); return g * clampTo(this.cap / N.usual, 0.45, 1); }
  get toughness() { return N.tough[0] + N.tough[1] * Math.max(0, this.minutes - 1); }
  get harmful() { const t = this.minutes; return N.harm[0] + N.harm[1] * t + N.harm[2] * t * t; }
  /** 0 to 1: how well they shoot */
  get skill() { return Math.min(1, this.minutes / N.skill); }

  /* ---------- the combo ---------- */
  private tick(back: number) {
    const s = this.s, was = stepAt(s.combo); s.combo++; s.best = Math.max(s.best, s.combo); const full = this.full; s.hold = Math.min(full, s.hold + back); if (stepAt(s.combo) > was) this.say('step', String(this.times), stepAt(s.combo));
    while (s.perks < PERKS.length && s.combo >= N.perks[s.perks]) this.learn();
    for (let at = this.gearAt(s.handed); s.combo >= at; at = this.gearAt(s.handed)) { if (this.shift < 0) this.shift = Math.floor(this.m.random() * HANDED.length); s.handed++; this.hand(HANDED[(s.handed - 1 + this.shift) % HANDED.length]); }
  }
  private shift = -1;
  /** the combo the nth GEAR comes at */
  gearAt(n: number) { return n < N.gear.length ? N.gear[n] : N.gear[N.gear.length - 1] + (n - N.gear.length + 1) * N.gearAgain; }
  /** loot counts for the combo only while kills have paid for it */
  private cheap() { const s = this.s; if (s.loot < 1) return; s.loot--; this.tick(N.loot.back); }
  private gain(points: number) { const n = Math.round(points * this.times * (this.s.double > 0 ? 2 : 1) * (this.s.drive > 0 ? N.drive.points : 1)); this.s.score += n; return n; }
  private learn() { const [id, name] = PERKS[this.s.perks++], p = this.me; p.kit = { ...p.kit, augments: [...p.kit.augments, id] }; this.say('perk', name, this.s.perks - 1); }

  /* ---------- what you carry ---------- */
  private room(w: Weapon) { return Math.ceil(w.reserve * N.pouch); }
  private fill() { const p = this.me; p.carry.forEach((w, i) => { p.spare[i] = Math.max(p.spare[i], this.room(w)); if (i !== p.slot) p.mags[i] = w.magazine; }); p.ammo = Math.max(p.ammo, p.weapon.magazine); if (p.reload > 0) { p.reload = 0; p.early.reload = 0; } }
  /** a crate is three magazines for each gun */
  private feed(mags = 3) { const p = this.me; p.carry.forEach((w, i) => { p.spare[i] = Math.max(p.spare[i], Math.min(this.room(w), p.spare[i] + Math.ceil(w.magazine * mags))); }); }
  private short() { const p = this.me; return p.carry.some((w, i) => p.spare[i] < this.room(w)); }
  /** a second gun goes beside the first. A third takes the place of the one in your hands */
  private arm(w: Weapon) {
    const p = this.me, k = p.carry.length < 2 ? p.carry.length : p.slot; if (k !== p.slot) { p.mags[p.slot] = p.ammo; p.waits[p.slot] = p.fireWait; }
    const put = <X>(a: X[], v: X) => { const b = [...a]; b[k] = v; return b; }; p.carry = put(p.carry, w); p.mags = put(p.mags, w.magazine); p.spare = put(p.spare, this.room(w)); p.waits = put(p.waits, 0); p.rested = put(p.rested, 0); p.kit = { ...p.kit, guns: p.carry };
    Object.assign(p, { slot: k, weapon: w, ammo: w.magazine, swap: 0.4, reload: 0, fireWait: 0, shots: 0, pull: 0, owed: 0, bloom: 0, aim: 0, zoom: 0, fed: 99, triggerHeld: true, blade: false }); p.early.reload = p.early.swap = 0;
  }
  /** one GEAR at a time in the slot. More wait behind it */
  private hand(g: GearId) { this.s.gears.push(g); this.say('gear', gearOf(g).name, this.s.gears.length); this.turnover(); }
  private turnover() {
    const s = this.s, p = this.me; if (s.gears.length && p.power <= 0 && p.active <= 0 && p.rig < 0 && !p.reel) { p.kit = { ...p.kit, gear: s.gears.shift()! }; p.power = 1; }
    if (s.held.length && !p.bonus) p.bonus = STREAKS.findIndex((q) => q.id === s.held[0]) + 1;
  }
  /** the gun on the ground within reach, or -1 */
  offer(p = this.me) {
    if (!p?.alive || this.m.phase !== 'live') return -1; let best = -1, d: number = N.take.gun; this.picks.forEach((k, i) => { if (k.kind !== 'gun' || this.s.spots[i].wait > 0 || Math.abs(k.y - p.y) > 1.2) return; const l = Math.hypot(k.x - p.x, k.z - p.z); if (l < d && !p.carry.includes(SHELF[this.s.spots[i].item])) { d = l; best = i; } }); return best;
  }
  /** what lies there next: anything but what was there last */
  private stock(i: number) { const q = this.s.spots[i], k = this.picks[i].kind, n = k === 'gun' ? SHELF.length : k === 'kit' ? TOSS.length : k === 'gear' ? HANDED.length : 1; let v = q.item; while (v === q.item && n > 1) v = Math.floor(this.m.random() * n); q.item = n > 1 ? v : 0; q.wait = k === 'power' ? Infinity : 0; }
  private taken(i: number, name: string) { const k = this.picks[i].kind; this.s.spots[i].wait = N.refill[k]; this.say('take', name, this.gain(N.take.points), this.picks[i]); this.cheap(); }
  private collect() {
    const p = this.me, s = this.s;
    this.picks.forEach((k, i) => {
      const q = s.spots[i]; if (q.wait > 0) { if (q.wait !== Infinity && Math.hypot(k.x - p.x, k.z - p.z) > N.away && (q.wait -= TICK) <= 0) { this.stock(i); this.say('refill', k.kind, i, k); } return; }
      if (Math.abs(k.y - p.y) > 1.2 || Math.hypot(k.x - p.x, k.z - p.z) > N.take.reach) return;
      if (k.kind === 'ammo') { if (this.short()) { this.feed(); this.taken(i, 'Ammo'); } }
      // one you already carry is ammo for it
      else if (k.kind === 'gun') { const w = SHELF[q.item], at = p.carry.indexOf(w); if (at >= 0 && p.spare[at] < this.room(w)) { p.spare[at] = this.room(w); this.taken(i, 'Ammo'); } }
      else if (k.kind === 'kit') { const [id, n] = TOSS[q.item]; if (p.ready >= 0 || (p.kit.equipment === id && p.gear >= n + 1)) return; p.gear = Math.min(n + 1, (p.kit.equipment === id ? p.gear : 0) + n); p.kit = { ...p.kit, equipment: id }; this.taken(i, id); }
      else if (k.kind === 'gear') { this.hand(HANDED[q.item]); this.taken(i, 'GEAR'); }
    });
    s.chips = s.chips.filter((c) => {
      if ((c.age += TICK) > N.chip.life) return false; const dx = p.x - c.x, dz = p.z - c.z, dy = p.y - c.y, d = Math.hypot(dx, dz); if (Math.abs(dy) > 2) return true;
      if (d < N.chip.take) { /* a few rounds come with it: going in after them keeps you shooting */ this.feed(N.chip.rounds); this.say('chip', '', this.gain(N.chip.points), c); this.cheap(); return false; } if (d < N.chip.pull && c.age > 0.25) { const v = Math.min(1, (N.chip.speed * TICK) / d); c.x += dx * v; c.z += dz * v; c.y += dy * v; } return true;
    });
    s.boons = s.boons.filter((b) => { if ((b.age += TICK) > (b.far ? N.dropLife : N.powerLife)) return false; if (Math.hypot(b.x - p.x, b.z - p.z) > 1.3 || Math.abs(b.y - p.y) > 1.6) return true; if (b.far) { if (s.overtime) s.hold = this.full; else s.clock += N.dropTime; this.say('supply', b.kind, N.dropTime, b); } this.grant(b.kind, b); return false; });
  }

  /* ---------- power-ups ---------- */
  /** never the same one twice running */
  private draw(): Power { const all: readonly Power[] = N.powers; if (!this.bag.length) { this.bag = all.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.m.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } const k = all[this.bag.pop()!]; return k === 'time' && this.s.overtime ? 'freeze' : k; }
  place(at: Vec3, kind = this.draw(), far = false) { const b: Boon = { far, id: this.n++, kind, x: at.x, y: this.m.space.floor(at.x, at.y + 0.1, at.z, 0.4), z: at.z, age: 0 }; this.s.boons.push(b); if (this.s.boons.length > 5) this.s.boons.shift(); this.say('boon', kind, b.id, b); }
  grant(kind: Power, at: Vec3 = this.me) {
    const s = this.s, L = N.lasts; if (kind === 'time' && s.overtime) kind = 'freeze'; if (kind === 'time') s.clock += N.extra; else if (kind === 'ammo') this.fill(); else if (kind === 'turret' || kind === 'rats') { s.held.push(HELD[kind]!); this.turnover(); } else { s[kind] = Math.max(s[kind], L[kind]); if (kind === 'freeze') s.hold = this.full; }
    this.say('power', kind, this.gain(N.take.points * 2), at); this.cheap();
  }

  /* ---------- harm ---------- */
  /** bullets this hard go through a riot shield, and come out weak */
  punches(w: Weapon) { return powerOf(w) >= 2; }
  /** what one blow really does */
  harm(q: Player, by: Player, amount: number, weapon: string): number {
    if (q === this.me) { if (this.s.guard > 0 && weapon !== 'Fell') return 0; if (by === q) return weapon === 'Fell' ? amount : amount * 0.5; const h = this.harmful; return (weapon === BLADE.name ? 8 + 60 * h : weapon === 'Frag' || weapon === SAPPED ? amount * Math.min(1.2, 0.12 + h) : amount * h); }
    if (by !== this.me) return amount; const b = this.breed(q);
    // a knife takes an ordinary one in one go. The big ones take a few
    if (amount > 500) amount = b === 'elite' ? 260 : b === 'armored' ? 150 * this.toughness : amount;
    if (b === 'elite' || b === 'armored') this.s.hold = Math.min(this.full, this.s.hold + N.chew);
    return amount * (this.s.rage > 0 ? N.boost.rage : 1) * (this.s.drive > 0 ? N.drive.damage : 1);
  }
  killed(q: Player, by: Player, head: boolean, weapon: string, how: { far: number; through: boolean; two: boolean } = { far: 0, through: false, two: false }) {
    const s = this.s; if (q === this.me) { this.m.finish(); return; } const b = s.bodies[q.id], B = BREEDS[b.breed], at = { x: q.x, y: this.m.space.floor(q.x, q.y + 0.1, q.z, 0.4), z: q.z };
    if (b.breed === 'sapper' && !b.blown && !(this.m.map.fall !== undefined && q.y < this.m.map.fall)) { b.blown = true; this.burst(q, by === this.me ? by : q); }
    if (by !== this.me) return; s.kills++; s.loot = Math.min(N.loot.most, s.loot + N.loot.kill); this.tick(99); this.me.health = Math.min(100, this.me.health + N.mend);
    const n = this.gain(B.points) + this.flair(head, weapon, how); this.say('kill', b.breed, n, { ...at, y: at.y + 1 }); if (s.drive > 0) this.arc(q);
    if (this.m.map.fall !== undefined && at.y < this.m.map.fall + 1) return; s.chips.push({ id: this.n++, ...at, age: 0 }); if (s.chips.length > N.chip.most) s.chips.shift();
    if (b.breed === 'elite' || this.m.random() < N.odds) this.place(at);
  }
  /** how it was done: what that pays, what it adds to the meter and to the clock */
  private flair(head: boolean, weapon: string, how: { far: number; through: boolean; two: boolean }): number {
    const s = this.s, p = this.me, A = N.style, now = s.seconds, got: Style[] = []; s.times = [...s.times.filter((t) => now - t <= A.quick), now]; if (s.drive > 0) { s.spree++; s.drive = Math.min(N.drive.longest - s.driven, s.drive + N.drive.kill); } if (weapon === ARC) return 0; const shot = p.carry.some((w) => w.name === weapon && w !== BLADE), hand = shot || weapon === 'Knife';
    if (head) got.push('head'); if (weapon === 'Knife') got.push('knife'); if (weapon === 'Throwing knife') got.push('throw'); if (shot && how.far >= A.far) got.push('far'); if (hand && !p.grounded) got.push('air'); if (hand && p.slide > 0) got.push('slide'); if (how.through) got.push('wall'); if (how.two) got.push('one'); if (BLASTS.includes(weapon) || weapon === SAPPED) got.push('blast');
    if (shot && p.ammo === 0 && s.drive <= 0) got.push('last'); if (hand && p.alive && p.health - N.mend < A.thread) got.push('thread'); if (p.active > 0) got.push('gear'); if (s.times.length >= 3) { got.push('triple'); s.times = []; }
    let points = 0, charge = A.plain, fresh = 0; for (const k of got) { const old = s.styles.includes(k), v = old ? A.again : 1; points += STYLES[k][1] * v; charge += v; if (!old) fresh++; } for (const k of got) s.styles = [...s.styles.filter((o) => o !== k), k].slice(-A.stale);
    if (fresh && !s.overtime) s.clock += Math.max(A.time[2], A.time[0] - A.time[1] * this.minutes); if (got.length) this.say('style', got.join(), fresh); if (s.drive <= 0 && (s.charge += charge) >= this.need) this.go(); return points ? this.gain(points) : 0;
  }
  /** styles it takes to set off the next Overdrive */
  get need() { return Math.min(N.drive.most, N.drive.first + N.drive.more * this.s.drives); }
  private go() { const s = this.s, p = this.me; s.charge = 0; s.drives++; s.drive = N.drive.lasts; s.driven = s.spree = 0; s.hold = this.full; p.health = 100; this.say('drive', '', s.drives, p); }
  /** a kill in Overdrive jumps to everyone standing near it, and on from them */
  private arc(q: Player) {
    for (const o of this.foes) { if (this.m.phase !== 'live') break; const d = Math.hypot(o.x - q.x, o.z - q.z); if (!o.alive || d > N.drive.arc || Math.abs(o.y - q.y) > 2.2) continue; this.say('arc', `${q.x.toFixed(2)},${(q.y + 1.1).toFixed(2)},${q.z.toFixed(2)}`, o.id, { x: o.x, y: o.y + 1.1, z: o.z }); this.m.damage(o, this.me, N.drive.shock, false, { x: (o.x - q.x) / (d || 1), y: 0.3, z: (o.z - q.z) / (d || 1) }, { x: o.x, y: o.y + 1.1, z: o.z }, d, ARC, true); }
  }
  private overdrive() {
    const s = this.s, p = this.me, D = N.drive; if (s.drive <= 0) return; s.driven += TICK; s.hold = this.full; p.ammo = Math.max(p.ammo, p.weapon.magazine); if (p.reload > 0) { p.reload = 0; p.early.reload = 0; } p.fireWait -= TICK * D.fire; p.stamina = Math.max(p.stamina, 1);
    if ((s.drive -= TICK) <= 0) { s.drive = 0; const n = s.spree; this.say('driven', String(n), n > 1 ? this.gain(D.pay * n * Math.min(n, 15)) : 0, p); }
  }
  /** over the edge: back on your feet where you last stood well, hurt, with nothing left of the combo. True if it was you */
  caught(q: Player): boolean {
    if (q !== this.me) return false; const s = this.s, F = N.fall, at = s.foot ?? { x: s.stillX, y: s.stillY, z: s.stillZ }; if (s.overtime) { this.m.finish(); return true; }
    Object.assign(q, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, mantle: null, climb: 0, slide: 0, shove: 0, reel: null, cling: null, protection: F.safe }); q.health = Math.max(F.least, q.health - F.hurt); q.sinceHurt = 0; s.drive = 0; s.combo = 0; s.hold = 0; s.charge = 0; this.say('caught', '', 0, at); return true;
  }
  /** firm ground all round, a good step in from any edge */
  private footing() { const p = this.me, S = this.m.space; if (this.m.map.fall === undefined || !p.grounded || p.slide > 0 || Math.floor(this.s.seconds / TICK) % 15) return; for (let k = 0; k < 8; k++) if (Math.abs(S.floor(p.x + Math.cos(k * 0.785) * 1.5, p.y + 0.4, p.z + Math.sin(k * 0.785) * 1.5, 0.3) - p.y) > 0.7) return; this.s.foot = { x: p.x, y: p.y, z: p.z }; }
  /** a sapper goes off. Shot by you, it is your blast and your kills. Reaching you, it is theirs, and it takes its friends with it all the same */
  private burst(q: Player, by: Player) {
    const F = N.fuse, at = { x: q.x, y: q.y + 0.9, z: q.z }; if (by === this.me) { this.m.explode(at, by, { damage: F.damage * 1.5, radius: F.radius, self: F.self, name: SAPPED }); return; }
    this.m.explode(at, q, { damage: F.damage, radius: F.radius, self: 1, name: SAPPED }); for (const o of this.foes) if (o !== q && Math.hypot(o.x - at.x, o.z - at.z) < F.radius * 0.8 && Math.abs(o.y - q.y) < 2) this.m.damage(o, q, F.damage, false, { x: 0, y: 1, z: 0 }, at, 1, SAPPED, true);
  }

  /* ---------- sending them in ---------- */
  /** Somewhere out of sight, not too near and not too far, and not where the last few came from */
  place_(): Vec3 | null {
    const p = this.me, S = this.m.space, eye = eyeOf(p), A = N.spawn; if (!this.places.length) { this.places = this.m.map.spawns.map((q) => ({ x: q.x, y: q.y, z: q.z })); const n = this.nav.nodes, by = Math.max(1, Math.floor(n.length / 260)); for (let i = 0; i < n.length; i += by) if (!S.blocked(n[i].x, n[i].y, n[i].z, 1.9, MOVE.step, 0.5) && !this.m.map.wet?.(n[i].x, n[i].z)) this.places.push({ x: n[i].x, y: n[i].y, z: n[i].z }); }
    const near = this.s.quiet > A.quiet * 0.5, all: { q: Vec3; v: number; a: number; d: number }[] = [];
    for (const q of this.places) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < A.near || d > 46) continue; const a = Math.atan2(dx, dz); let v = this.m.random() * 9 - Math.max(0, d - (near ? 16 : A.far)) * 1.1 - Math.abs(q.y - p.y) * 1.2; for (const f of this.from) v -= Math.max(0, 1.1 - Math.abs(wrap(f - a))) * 8; all.push({ q, v, a, d }); }
    all.sort((x, y) => y.v - x.v); let tries = 0;
    for (const { q, a } of all) { if (++tries > 40) break; if (S.clear(eye, { x: q.x, y: q.y + 1.65, z: q.z }) || S.clear(eye, { x: q.x, y: q.y + 0.9, z: q.z }) || S.clear(eye, { x: q.x, y: q.y + 0.2, z: q.z })) continue; if (this.m.players.some((o) => o.alive && Math.hypot(o.x - q.x, o.z - q.z) < 0.9 && Math.abs(o.y - q.y) < 1.5)) continue; this.from.push(a); if (this.from.length > 3) this.from.shift(); return q; }
    return null;
  }
  private kit(w: Weapon) { let k = this.kits.get(w); if (!k) this.kits.set(w, (k = { ...kitOf([w], 'frag'), augments: [] })); return k; }
  private choose(): Breed {
    const t = this.minutes, odds = BREED_LIST.map((b) => { const B = BREEDS[b]; return !N.kinds.includes(b) || t < B.from || this.count(b) >= B.most ? 0 : B.odds[0] + B.odds[1] * (t - B.from); }); let r = this.m.random() * odds.reduce((a, b) => a + b, 0); for (let i = 0; i < odds.length; i++) if ((r -= odds[i]) <= 0 && odds[i] > 0) return BREED_LIST[i]; return 'infantry';
  }
  /** put one in the world, as this kind */
  send(b: Breed, at: Vec3 | null = this.place_()): Player | null {
    const p = this.m.players.find((q) => q.team && !q.alive); if (!p || !at) return null; const B = BREEDS[b], x = this.me;
    p.nextKit = this.kit(this.any(B.guns)); p.name = B.name; spawn(p, at.x, at.y, at.z, Math.atan2(-(x.x - at.x), -(x.z - at.z))); p.protection = 0; p.health = B.health * this.toughness; p.boost = { ...PLAIN, move: B.move + (b === 'runner' ? Math.min(0.14, this.minutes * 0.02) : 0), size: B.size, heal: 0 }; p.power = 0; p.gear = b === 'infantry' && this.minutes > 2 && this.m.random() < 0.3 ? 1 : 0; p.spare = [Infinity];
    if (b === 'shield') p.guard = GUARD; this.s.bodies[p.id] = { breed: b, fuse: 0, lost: 0, x: at.x, z: at.z, blown: false }; this.m.events.push({ type: 'spawn', who: p.id }); this.say('come', b, p.id, at); return p;
  }
  private direct() {
    const s = this.s, alive = this.foes.length; s.flood = Math.max(0, s.flood - TICK); if (N.surges && s.seconds > 45 && (s.surge -= TICK) <= 0) this.stir();
    // elites keep their own time: every 45 seconds at first, every 20 in the end
    if (N.kinds.includes('elite') && s.seconds >= s.elite) { s.elite = s.seconds + Math.max(20, 52 - this.minutes * 2.5); if (this.count('elite') < (this.minutes > 6 ? 2 : 1)) s.due.push('elite'); }
    if ((s.drop -= TICK) <= 0) { s.drop = N.powerEvery[0] + this.m.random() * (N.powerEvery[1] - N.powerEvery[0]); this.supply(); }
    if ((s.next -= TICK) > 0 || alive >= this.cap || (alive >= this.want && !s.due.length)) return;
    const b = s.due[0] ?? this.choose(); if (this.send(b)) { if (s.due.length) s.due.shift(); s.next = s.due.length ? 0.25 : this.gap * (0.7 + this.m.random() * 0.6); } else s.next = 0.12;
  }
  /** always somewhere else: the best reason there is to leave where you are. Marked on the screen until it is taken or gone */
  private supply() { const p = this.me, B = this.s.boons, all = this.picks.filter((k) => k.kind === 'power' && !B.some((b) => b.far || Math.hypot(b.x - k.x, b.z - k.z) < 1)), off = all.filter((k) => Math.hypot(k.x - p.x, k.z - p.z) > N.dropFar); if (!all.length) return; const k = off.length ? this.any(off) : all.sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0]; let kind = this.draw(); if (kind === 'time') kind = 'double'; this.place(k, kind, true); this.say('dropped', kind, 0, k); }
  /** something happens every 40 seconds or so */
  private stir() {
    const s = this.s; if (!s.surges.length) { s.surges = ['pack', 'elite', 'flood']; for (let i = 2; i > 0; i--) { const j = Math.floor(this.m.random() * (i + 1)); [s.surges[i], s.surges[j]] = [s.surges[j], s.surges[i]]; } if (this.minutes < 1.2) s.surges.sort((a, b) => +(a === 'elite') - +(b === 'elite')); }
    const k = s.surges.shift()!; s.surge = N.event * (0.85 + this.m.random() * 0.3); this.say('surge', k); if (k === 'pack') for (let i = 0; i < Math.min(this.cap - 1, 2 + Math.floor(this.minutes * 1.2)); i++) s.due.push('runner'); else if (k === 'elite') s.due.unshift('elite'); else s.flood = 20;
  }
  /** out of sight and getting nowhere, or left far behind: brought round to somewhere useful, as hurt as they were */
  private gather() {
    const p = this.me, eye = eyeOf(p); let near = 99;
    for (const q of this.foes) { const b = this.s.bodies[q.id], d = Math.hypot(q.x - p.x, q.z - p.z); near = Math.min(near, d + Math.abs(q.y - p.y)); if (b.breed === 'shield') { q.guard = GUARD; } if (q.stamina < 0.5) q.stamina = 1;
      if (Math.hypot(q.x - b.x, q.z - b.z) > 1.5 && d < N.spawn.lost) { b.x = q.x; b.z = q.z; b.lost = 0; continue; } if (d < 7 && Math.abs(q.y - p.y) < 2) { b.lost = 0; continue; }
      if ((b.lost += TICK) < N.spawn.stuck || this.m.space.clear(eye, { x: q.x, y: q.y + 1.3, z: q.z })) continue; b.lost = 2; const to = this.place_(); if (!to) continue; Object.assign(q, { x: to.x, y: to.y, z: to.z, vx: 0, vy: 0, vz: 0, mantle: null, climb: 0 }); b.x = to.x; b.z = to.z; b.lost = 0; this.m.events.push({ type: 'spawn', who: q.id }); }
    this.s.quiet = near < 18 ? 0 : this.s.quiet + TICK;
  }
  /** sappers: lit once they are on you, and a moment later they go */
  private fuses() {
    const p = this.me, F = N.fuse; for (const q of this.foes) { const b = this.s.bodies[q.id]; if (b.breed !== 'sapper') continue; if (b.fuse > 0) { if ((b.fuse -= TICK) <= 0 && q.alive) { b.blown = true; this.burst(q, q); if (q.alive) this.m.damage(q, q, 9999, false, { x: 0, y: 1, z: 0 }, q, 0, SAPPED, true); if (this.m.phase === 'over') return; } }
      else if (Math.hypot(q.x - p.x, q.z - p.z) < F.near && Math.abs(q.y - p.y) < 1.8 && this.m.space.clear(eyeOf(q), eyeOf(p))) { b.fuse = F.time; this.say('fuse', '', q.id, q); } }
  }
  /** Nobody gets to settle. A roof, a truck or a corner with one way in: they all end the same way */
  private unsettle() {
    const s = this.s, p = this.me, A = N.still; if (Math.hypot(p.x - s.stillX, p.z - s.stillZ) > A.wide || Math.abs(p.y - s.stillY) > 2.5) { s.stillX = p.x; s.stillY = p.y; s.stillZ = p.z; s.still = s.nade = 0; return; }
    const was = s.still; s.still += TICK; if (was < A.warn && s.still >= A.warn) this.say('still'); if (s.still < A.flush + (this.minutes < 1 ? 6 : 0) || (s.nade -= TICK) > 0) return; s.nade = A.every;
    // rolled in from the nearest clear floor, with a couple of seconds to get out
    const by = this.foes[0] ?? this.m.players.find((q) => q.team); if (!by) return; const a0 = this.m.random() * 6.28; let from = { x: p.x, y: p.y + 2, z: p.z }; for (let k = 0; k < 8; k++) { const a = a0 + k * 0.785, q = { x: p.x + Math.cos(a) * 3.2, y: p.y + 1.7, z: p.z + Math.sin(a) * 3.2 }; if (this.m.space.clear(eyeOf(p), q)) { from = q; break; } }
    const dx = p.x - from.x, dz = p.z - from.z; this.m.things.push({ id: 90000 + (this.n++ % 9000), kind: 'frag', who: by.id, ...from, vx: dx * 1.1, vy: 1, vz: dz * 1.1, age: 0.5, stuck: -1, yaw: 0, pitch: 0, tick: 0 }); this.say('toss', '', 0, from);
  }

  /* ---------- each tick ---------- */
  drive(p: Player, c: Command): Command {
    if (p !== this.me) return p.weapon !== BLADE ? c : { ...c, melee: c.melee || c.fire, fire: false, aim: false, reload: false };
    const press = !!c.use && !this.used; this.used = !!c.use; const at = this.offer(p); if (at < 0 || !c.use) return c;
    if (press && p.swap <= 0 && p.ready < 0 && p.rig < 0 && p.knife <= 0) { const w = SHELF[this.s.spots[at].item]; this.arm(w); this.taken(at, w.name); } return { ...c, melee: false, reload: false };
  }
  step() {
    const s = this.s, m = this.m, p = this.me; if (m.phase !== 'live' || !p) return; if (!p.alive) { m.finish(); return; }
    s.seconds += TICK; this.turnover(); this.overdrive(); this.footing(); if (p.boost) p.boost.move = s.drive > 0 ? N.drive.move : 1;
    for (const k of ['double', 'freeze', 'rage', 'guard'] as const) s[k] = Math.max(0, s[k] - TICK);
    if (!s.overtime && (s.clock -= TICK) <= 0) { s.clock = 0; s.overtime = true; s.hold = Math.max(s.hold, N.over); this.say('overtime'); }
    if (s.freeze <= 0 && s.drive <= 0 && (s.combo > 0 || s.overtime) && (s.hold -= TICK) <= 0) { s.hold = 0; if (s.overtime) { m.finish(); return; } if (s.combo > 0) this.say('lost', '', s.combo); s.combo = 0; }
    this.collect(); this.direct(); this.gather(); this.fuses(); if (m.phase === 'live') this.unsettle();
  }
  /** combat support went out: that counts like a kill does, without the points for one */
  deployed(id: StreakId) { const s = this.s, i = s.held.indexOf(id); if (i >= 0) s.held.splice(i, 1); this.say('deploy', id, this.gain(N.take.points * 2)); this.tick(99); }
}
/** a shield that never breaks: it is mended every tick */
const GUARD = 9999;
/** a sapper's blast, as the kill feed calls it */
export const SAPPED = 'Sapper blast';
