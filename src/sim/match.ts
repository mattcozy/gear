// The match: who is alive, who hit whom, who spawns where. No graphics and no input devices in here.
import { HEALTH, INSANITY, LADDER, LOCK, MOVE, TICK } from './tuning';
import { Space, type Vec3 } from './solid';
import { wrap } from './solid';
import { aimOf, eyeOf, forwardOf, has, idle, inHand, jolt, kick, makePlayer, spawn, spreadOf, stepPlayer, tryFire, type Command, type MoveEvent, type Player } from './player';
import { BLADE, KNIFE, THROW_TIME, WEAPONS, damageAt } from './weapons';
import { Strikes, type StreakId } from './streaks';
import { flying, kickback, switchOff, wearing } from './gear';
import { coversOf, markOf, type Cover } from './cover';
import { has as fitted, type PartId } from './parts';
import { EQUIPMENT, FX, GX, PX, carried, equipOf, gearOf, kitOf, type EquipId, type Kit } from './kit';
import { KNIFE_OFFER, award, honour, newTally, type MatchSheet, type MedalId, type Tally } from './medals';
import { Gear2, shieldHit, standFoams, type Can, type Double, type Foam, type Gear2Event } from './gear2';
import { Gear3, type Gear3Event, type Plate } from './gear3';
import { Implants, gearMost, soaked } from './augments';
import { PIERCE, fleshOf, keepOf, lookOf, passThrough, powerOf, wallsOf } from './pierce';
import { puffsAt, smokeBetween, type Cloud, type Puff } from './smoke';
import { Lockout, type LockEvent, type LockState } from './lockout';
import { Ladder, STEPS, type LadderEvent } from './ladder';
import { Upgrade, type UpgradeEvent } from './upgrade';
import { Insanity, type InsanityEvent } from './insanity';
import { withServers } from './sites';
import type { GameMap, Spawn } from './dockyard';

export type GameEvent = Gear2Event | Gear3Event | LockEvent | LadderEvent | UpgradeEvent | InsanityEvent
  | { type: 'medal'; who: number; /** earned without a kill: what it paid with it */ medal: MedalId; points: number }
  | { type: 'move'; who: number; what: MoveEvent; speed: number }
  | { type: 'shot'; who: number; from: Vec3; impacts: Impact[] }
  | { type: 'round'; who: number; from: Vec3 }
  | { type: 'bounce'; at: Vec3; speed: number }
  | { type: 'boom'; at: Vec3 }
  | { type: 'zap'; at: Vec3 }
  | { type: 'pickup'; who: number; what: 'ammo' | 'knife' | /** Resupply gave back a piece of equipment */ 'kit' | /** Radio Tap is reading their radio */ 'radio' }
  | { type: 'toss'; who: number; kind: EquipId }
  | { type: 'land'; kind: EquipId; at: Vec3; speed: number }
  | { type: 'flash'; at: Vec3 }
  | { type: 'smoke'; at: Vec3 }
  | { type: 'hook'; who: number; /** what the Winch Glove bit */ at: Vec3 }
  | { type: 'crunch'; who: number; at: Vec3 }
  | { type: 'beep'; at: Vec3 }
  | { type: 'pulse'; who: number; hit: number; from: Vec3; dir: Vec3; far: number }
  | { type: 'decoy'; who: number; at: Vec3 }
  | { type: 'nape'; who: number; /** where from: 0 left, 1 right, 2 behind */ side: number }
  | { type: 'swat'; who: number; at: Vec3 }
  | { type: 'hurt'; who: number; by: number; amount: number; from: Vec3 }
  | { type: 'hit'; by: number; head: boolean; kill: boolean; target: boolean; distance: number; /** 1: through something solid. 2: the second kill with one bullet. 3: both */ how?: number }
  | { type: 'kill'; who: number; by: number; head: boolean; weapon: string; dir: Vec3; at: Vec3; /** between the two players */ distance: number; /** what it paid, medals included, and the medals, rarest first */ points: number; medals: MedalId[] }
  | { type: 'spawn'; who: number }
  | { type: 'target'; index: number; up: boolean }
  | { type: 'phase'; phase: Phase }
  | { type: 'streak'; who: number; kind: StreakId; what: 'ready' | 'call' | 'down' }
  | { type: 'strafe'; who: number; kind: StreakId; from: Vec3; to: Vec3 };

/** where one bullet or pellet ended up */
export interface Impact { to: Vec3; normal: Vec3; hit: 'world' | 'player' | 'target' | 'sky' | /** a Riot Sleeve, or a Body Double's screen */ 'shield' | 'double'; kind: string; /** the far side of something it went through */ out?: boolean }
/** what one shot did to one person. `past`: the share of it that came through something solid */
interface Struck { amount: number; head: boolean; dir: Vec3; at: Vec3; t: number; past: number }
type Stand = { x: number; y: number; z: number; height: number };
/** how a bullet got to whoever it hit */
export interface Flight { /** through something solid */ through: boolean; /** everyone this one bullet has killed so far */ round: { kills: number } | null }
/** a launcher round in flight */
export interface Round { id: number; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; bounces: number; /** seconds until it goes off by itself */ fuse: number; /** the launcher that sent it, if it flies straight and goes off on contact */ rocket?: string; /** Airburst Fuse: where it was fired from. It never bounces, and can't go off close to here */ air: Vec3 | null }
/** a piece of equipment out in the world */
export interface Thing { id: number; kind: EquipId; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; stuck: number; /** which way a stuck knife points */ yaw: number; pitch: number; tick: number }
/** ammo left by someone who died */
export interface Drop { id: number; x: number; y: number; z: number; weapon: string; camo: string; parts: readonly PartId[]; age: number }
export const DROP_LIFE = 20;

export type Phase = 'warmup' | 'live' | 'over';
export interface Rules { mode: 'tdm' | 'ffa' | 'practice' | 'lockout' | 'ladder' | 'upgrade' | 'insanity'; limit: number; seconds: number; warmup: number; /** Insanity: how many enemies this device can carry at once */ crowd?: number; /** Upgrade: where its loadouts come from, the same on every screen */ seed?: number }
export const TDM: Rules = { mode: 'tdm', limit: 75, seconds: 600, warmup: 3 };
/** everyone for themselves: each player is a team of one */
export const FFA: Rules = { mode: 'ffa', limit: 45, seconds: 600, warmup: 3 };
/** rounds instead of kills. It keeps its own clocks: see LOCK */
export const LOCKOUT: Rules = { mode: 'lockout', limit: LOCK.rounds, seconds: Infinity, warmup: 0 };
/** a step up for every kill. First through the last one wins */
export const GUN_LADDER: Rules = { mode: 'ladder', limit: STEPS.length, seconds: LADDER.seconds, warmup: 3 };
/** everyone for themselves, and the same new loadout for everyone every 30 seconds */
export const UPGRADE_RULES: Rules = { mode: 'upgrade', limit: 50, seconds: 600, warmup: 3, seed: 1 };
/** one player against everything that comes, for as long as they last. It keeps its own clocks: see INSANITY */
export const INSANITY_RULES: Rules = { mode: 'insanity', limit: Infinity, seconds: Infinity, warmup: INSANITY.warmup, crowd: 12 };
/** is everyone a team of one? */
export const solo = (mode: Rules['mode']) => mode === 'ffa' || mode === 'ladder' || mode === 'upgrade';
export const PRACTICE: Rules = { mode: 'practice', limit: Infinity, seconds: Infinity, warmup: 0 };

/** one player's numbers, for the scoreboard and records */
export interface MatchFacts { kills: number; deaths: number; headshots: number; shotsFired: number; shotsHit: number; points: number }
export interface Target { x: number; y: number; z: number; yaw: number; health: number; down: number }

/** how fast a launcher round drops */
export const ROUND_FALL = 13;
/** an airburst round is asleep until it is far enough from the gun */
const ready = (r: Round) => !!r.air && Math.hypot(r.x - r.air.x, r.y - r.air.y, r.z - r.air.z) >= PX.airburst.safe;

/** choosing where people come back: metres and seconds */
const SPAWN = { /** nobody wants an enemy this near */ close: 16, /** and past this it makes no difference */ far: 30, fell: 6, came: 5, /** how far ahead of a running enemy to look */ ahead: 1 } as const;

export class Match {
  readonly space: Space; readonly map: GameMap;
  /** Lockout's rounds, or null in every other mode */
  readonly lock: Lockout | null = null;
  /** Gun Ladder's steps, or null in every other mode */
  readonly ladder: Ladder | null = null;
  /** Upgrade's loadouts, or null in every other mode */
  readonly upgrade: Upgrade | null = null;
  /** Insanity's run, or null in every other mode */
  readonly insanity: Insanity | null = null;
  readonly players: Player[] = [];
  readonly targets: Target[] = [];
  rounds: Round[] = [];
  drops: Drop[] = [];
  things: Thing[] = [];
  /** GEAR out in the world */
  doubles: Double[] = []; cans: Can[] = []; foams: Foam[] = []; plates: Plate[] = []; readonly tech: Gear2; readonly tech3: Gear3;
  /** what killstreaks have in the sky */
  strikes: Strikes;
  /** what Augments keep track of */
  readonly implants: Implants;
  private nextId = 1;
  time = 0;
  events: GameEvent[] = [];
  phase: Phase;
  /** seconds left in the current phase */
  clock: number;
  /** by team. In Free-for-all a team is one player */
  scores: number[] = [0, 0];
  /** points, medals and what the next medal needs, by player */
  private tallies = new Map<number, Tally>(); private began = 0; private ended = -1;
  tally(p: { id: number }): Tally { let t = this.tallies.get(p.id); if (!t) this.tallies.set(p.id, (t = newTally())); return t; }
  /** a newcomer in someone else's body starts from nothing */
  forget(p: { id: number }) { this.tallies.delete(p.id); }
  /** pick a match up where another device left it: call before anyone is added */
  resume(s: { time: number; clock: number; scores: number[]; lock?: LockState }) { this.time = Math.max(1, s.time); this.began = 0; this.phase = 'live'; this.clock = s.clock; this.scores = [...s.scores]; if (this.lock) { this.lock.round = s.scores[0] + s.scores[1] + 1; if (s.lock) { this.lock.round = s.lock.round; this.lock.first = s.lock.first; } this.clock = this.lock.clock; } }
  /** one player's match on paper, for levels and records */
  sheet(p: Player): MatchSheet { const t = this.tally(p), w = this.winner, seconds = (this.ended < 0 ? this.time : this.ended) - this.began, played = Math.max(1, Math.ceil(seconds / 60 - 1e-6)); return { seconds, points: this.insanity ? Math.min(INSANITY.most, t.points) : t.points, kills: p.kills, medals: { ...t.medals }, minutes: Array.from({ length: this.insanity ? Math.min(INSANITY.longest, played) : played }, (_, i) => t.minutes.has(i)), won: this.phase === 'over' && w === p.team, draw: this.phase === 'over' && w < 0 }; }
  constructor(map: GameMap, /** every bit of chance in a match comes from here */ readonly random: () => number = Math.random, readonly rules: Rules = PRACTICE) { this.map = map = rules.mode === 'lockout' ? withServers(map) : map; this.strikes = new Strikes(this, random); this.tech = new Gear2(this, random); this.tech3 = new Gear3(this); this.implants = new Implants(this, random); this.space = new Space(map.solids, map.ground); this.phase = rules.warmup > 0 ? 'warmup' : 'live'; this.clock = rules.warmup || rules.seconds; if (rules.mode === 'ladder') this.ladder = new Ladder(this); if (rules.mode === 'upgrade') this.upgrade = new Upgrade(this, rules.seed ?? 1); if (rules.mode === 'insanity') this.insanity = new Insanity(this, rules.crowd); if (rules.mode === 'lockout') { this.lock = new Lockout(this); this.lock.swapKit = (p) => { const { x, y, z, yaw, pitch, streak } = p; spawn(p, x, y, z, yaw); p.pitch = pitch; p.streak = streak; }; this.clock = this.lock.clock; } }
  /** team that won, or -1 for a draw */
  get winner(): number { if (this.ladder && this.phase === 'over') return this.ladder.won < 0 && this.echo ? this.ladder.best() : this.ladder.won; const top = Math.max(...this.scores), at = this.scores.indexOf(top); return this.scores.lastIndexOf(top) === at ? at : -1; }

  add(name: string, team: number, bot: boolean, kit: Kit = kitOf()): Player {
    while (this.scores.length <= team) this.scores.push(0); const p = makePlayer(this.players.reduce((m, q) => Math.max(m, q.id), -1) + 1, name, team, bot, kit); if (this.rules.mode === 'practice') { p.spare = p.spare.map(() => Infinity); p.gear = p.power = Infinity; } this.players.push(p); this.ladder?.late(p); if (this.lock && this.lock.stage !== 'ready') p.alive = false; else if (this.insanity) this.insanity.join(p); else this.respawn(p); return p;
  }
  remove(p: Player) { const i = this.players.indexOf(p); if (i >= 0) this.players.splice(i, 1); }
  get(id: number) { return this.players.find((p) => p.id === id); }
  setTargets(on: boolean) { this.targets.length = 0; if (on) for (const t of this.map.targets) this.targets.push({ ...t, health: 100, down: 0 }); }

  /** Lockout: the world is put back as it was, and everyone starts again at their own end. Kills towards a killstreak carry on for whoever lived */
  reset() {
    this.rounds = []; this.drops = []; this.things = []; this.cans = []; for (const d of this.doubles) d.body.alive = false; this.doubles = []; this.foams = []; this.plates = []; this.tech3.clear(); standFoams(this.space, this.foams, this.tech.held); this.strikes.list = []; this.implants.hints.clear(); this.graves = []; this.came = []; this.thrown.clear(); this.launched.clear();
    const lived = new Map(this.players.map((p) => [p, p.alive ? p.streak : 0])); for (const p of this.players) p.alive = false; for (const p of this.players) { this.respawn(p); p.streak = lived.get(p)!; }
  }
  /** a medal or points for something other than a kill */
  honour(p: Player, medal: MedalId) { this.fought(p); this.events.push({ type: 'medal', who: p.id, medal, points: honour(this.tally(p), medal, this.pay) }); }
  paid(p: Player, points: number) { this.tally(p).points += points; }
  /** what this mode multiplies kills and medals by */
  private get pay() { return this.insanity ? INSANITY.pay : this.lock ? LOCK.pay : this.ladder ? LADDER.pay : 1; }
  finish() { this.ladder?.judge(); this.phase = 'over'; this.ended = this.time; this.clock = 0; this.events.push({ type: 'phase', phase: 'over' }); }

  /** the way a spawn looks, or the nearest way with some room in it when a wall is right in front */
  facing(s: Spawn) { const far = (yaw: number) => this.space.ray({ x: s.x, y: s.y + MOVE.eye, z: s.z }, { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, 6).t; if (far(s.yaw) >= 2) return s.yaw; let best = s.yaw, most = far(s.yaw); for (let n = 1; n <= 8; n++) for (const d of [n, -n]) { const yaw = s.yaw + (d * Math.PI) / 8, t = far(yaw); if (t >= 5) return yaw; if (t > most) { most = t; best = yaw; } } return best; }
  /** Purist: no GEAR, and a piece of equipment picked at random in its place, new every life */
  private purist(p: Player) { if (!has(p, 'purist')) return; const k = Math.min(EQUIPMENT.length - 1, Math.floor(this.random() * EQUIPMENT.length)), e = EQUIPMENT[k]; p.alt = k + 1; p.altLeft = p.power === Infinity ? Infinity : carried({ equipment: e.id, augments: [] }); p.power = 0; }
  respawn(p: Player) { if (this.upgrade) p.nextKit = this.upgrade.kitFor(p); const s = this.pickSpawn(p); spawn(p, s.x, s.y, s.z, this.facing(s)); this.purist(p); this.ladder?.bare(p); this.events.push({ type: 'spawn', who: p.id }); }

  /** who died where, and who came back where, in the last few seconds. Both make a bad place to put somebody */
  private graves: { x: number; y: number; z: number; team: number; who: number; t: number }[] = []; private came: { s: Spawn; team: number; t: number }[] = [];
  /** Out of every enemy's sight and way, near teammates who aren't in a fight, away from where people just died. The first spawn of a match is your own end of the map.
      Lines of sight cost the most to work out and can only lower a place's score, so places are tried from the best down until nothing left can win. */
  pickSpawn(p: Player) {
    const now = this.time, S = SPAWN, first = !!this.lock || (now < 1 && !solo(this.rules.mode)), end = this.lock?.end(p.team) ?? p.team, foes = this.players.filter((q) => q !== p && q.alive && q.team !== p.team), friends = this.players.filter((q) => q !== p && q.alive && q.team === p.team); this.graves = this.graves.filter((f) => now - f.t < S.fell); this.came = this.came.filter((c) => now - c.t < S.came);
    const flat = (a: { x: number; z: number }, s: Spawn) => Math.hypot(a.x - s.x, a.z - s.z), danger = [...this.things.filter((t) => t.kind !== 'tknife' && t.kind !== 'flash' && t.kind !== 'smoke' && this.get(t.who)?.team !== p.team), ...this.rounds.filter((t) => this.get(t.who)?.team !== p.team)];
    const all = (first ? this.map.spawns.slice(0, this.map.home * 2) : this.map.spawns).map((s) => {
      let v = this.random() * 4, near = 99; if (first) v += (end === 0 ? -s[this.map.side] : s[this.map.side]) * 2;
      for (const f of foes) { const d = flat(f, s) + Math.abs(f.y - s.y) * 2; near = Math.min(near, d); if (d < S.close) v -= (S.close - d) ** 2 * 0.22; }
      v += Math.min(near, S.far) * 0.9;
      // a teammate who was just shot at has company
      let mate = 99; for (const f of friends) { const d = flat(f, s); if (d < 1.5) v -= 60; if (f.sinceHurt > 3) mate = Math.min(mate, d); } if (mate < 99) v -= Math.min(mate, 30) * 0.45;
      for (const f of this.graves) { const d = Math.hypot(f.x - s.x, f.z - s.z), k = 1 - (now - f.t) / S.fell; if (d < 12 && (f.team === p.team || solo(this.rules.mode))) v -= (12 - d) * (f.who === p.id ? 1.6 : 0.9) * k; }
      for (const c of this.came) if (flat(c.s, s) < 5) v -= (c.team === p.team ? 5 : 14) * (1 - (now - c.t) / S.came);
      for (const t of danger) if (flat(t, s) < 5 && Math.abs(t.y - s.y) < 3) v -= 40;
      if (this.space.extra.length && this.space.blocked(s.x, s.y, s.z, MOVE.height)) v -= 1000;
      return { s, v };
    }).sort((a, b) => b.v - a.v);
    let best = all[0].s, score = -Infinity;
    for (const { s, v } of all) {
      if (v <= score) break; const eye = { x: s.x, y: s.y + MOVE.eye, z: s.z }, belt = { x: s.x, y: s.y + 0.8, z: s.z }; let w = v;
      if (!first) for (const f of foes) {
        const d = flat(f, s) || 1, e = eyeOf(f), facing = (-Math.sin(f.yaw) * (s.x - f.x) - Math.cos(f.yaw) * (s.z - f.z)) / d;
        if (this.space.clear(eye, e) || this.space.clear(belt, e)) w -= facing > 0.5 ? 45 : 32;
        // and nobody about to come round the corner
        else if (d < 32) { const to = { x: e.x + f.vx * S.ahead, y: e.y, z: e.z + f.vz * S.ahead }; if (f.vx * f.vx + f.vz * f.vz > 4 && this.space.clear(e, to) && this.space.clear(eye, to)) w -= 13; }
      }
      if (w > score) { score = w; best = s; }
    }
    this.came.push({ s: best, team: p.team, t: now }); return best;
  }

  /** online: where the shooter saw someone at the moment they fired. Unset offline, when everyone sees the present. */
  past: ((viewer: Player, q: Player, seen: number) => { x: number; y: number; z: number; height: number } | null) | null = null; private seen = 0;
  private pose(viewer: Player, q: Player) { return this.past && this.seen > 0 ? this.past(viewer, q, this.seen) : q; }
  /** online: a copy of the match on a player's own device. It moves and fires at once, and only the real match does harm. */
  echo = false;

  /** Smoke that is standing, with the shape each cloud took where it landed */
  get clouds(): Cloud[] { const out: Cloud[] = []; for (const t of this.things) if (t.kind === 'smoke' && t.stuck >= 0) { let puffs = this.puffs.get(t.id); if (!puffs) { if (this.puffs.size > 24) this.puffs.clear(); this.puffs.set(t.id, (puffs = puffsAt(this.space, t))); } out.push({ id: t.id, x: t.x, y: t.y, z: t.z, puffs, age: t.stuck }); } return out; } private puffs = new Map<number, Puff[]>();
  /** Can eyes at `a` see `b`? Walls and smoke both stop them. For anything that looks: bullets and blasts ask the space instead */
  sees(a: Vec3, b: Vec3): boolean { return this.space.clear(a, b) && !(this.things.some((t) => t.kind === 'smoke' && t.stuck >= 0) && smokeBetween(this.space, this.clouds, a, b) >= 1); }

  /** a list of commands runs all of them this tick, in order: an online player's can arrive late or two at a time */
  step(commands: Map<number, Command | Command[]>) {
    this.time += TICK; if (this.phase === 'over') return; this.clock -= TICK;
    if (this.phase === 'warmup' && this.clock <= 0) { this.phase = 'live'; this.began = this.time; this.clock = this.rules.seconds; this.events.push({ type: 'phase', phase: 'live' }); }
    if (!this.echo) this.upgrade?.step();
    for (const p of this.players) {
      if (!p.alive) { if (this.lock || this.insanity) continue; p.respawn -= TICK; if (p.respawn <= 0) this.respawn(p); continue; }
      const c = commands.get(p.id); if (Array.isArray(c)) for (const one of c) this.drive(p, one); else this.drive(p, c ?? idle(p.yaw, p.pitch));
    }
    this.flyRounds(); this.runThings(); this.tech.step(); this.tech3.step(); this.strikes.step(); this.implants.step(); this.gather(); this.lock?.step(); this.insanity?.step();
    this.targets.forEach((t, index) => { if (t.down > 0 && (t.down -= TICK) <= 0) { t.health = 100; this.events.push({ type: 'target', index, up: true }); } });
    if (this.phase === 'live' && !this.lock && (this.clock <= 0 || Math.max(...this.scores) >= this.rules.limit)) this.finish();
  }

  /** one tick of one player */
  drive(p: Player, c: Command) {
    if (!p.alive) return; this.seen = c.seen ?? 0;
    if (this.phase === 'warmup') { c = { ...idle(c.yaw, c.pitch), aim: c.aim, swap: c.swap, knife: c.knife }; p.protection = HEALTH.protection; } else if (this.lock) c = this.lock.drive(p, c); if (this.ladder) c = this.ladder.drive(p, c); if (this.upgrade) c = this.upgrade.drive(p, c); if (this.insanity) c = this.insanity.drive(p, c);
    // the knife in your hand: the trigger swings it, the same swing as a quick melee. A phone's auto-fire doesn't
    if (p.blade) c = { ...c, melee: c.melee || (c.fire && !c.assisted), fire: false, aim: false, reload: false };
    // flying a missile, your body just stands there
    if (!this.echo && c.streak) this.strikes.press(p, c.streak - 1, c.yaw, c.pitch); if (p.steer) { if (!this.echo) this.strikes.steer(p, c); c = idle(p.yaw, p.pitch); }
    stepPlayer(p, c, this.space, TICK, (what) => { this.events.push({ type: 'move', who: p.id, what, speed: Math.hypot(p.vx, p.vz) }); if (what === 'thud') this.slammed(p); else if (!this.echo) { this.tech.moved(p, what); this.tech3.moved(p, what); if (what === 'hook') this.events.push({ type: 'hook', who: p.id, at: { ...p.reel!.hook! } }); } }, this.covers);
    this.keepIn(p); if (this.map.fall !== undefined && p.y < this.map.fall) return this.fell(p); if (wearing(p, 'magnet') && (c.fire && !c.assisted && !p.triggerHeld || c.gear) && p.active < gearOf('magnet').time - 0.05) { this.repel(p); p.triggerHeld = true; } else if (!c.fire) p.triggerHeld = false;
    if (p.knife > 0) this.stab(p);
    if (p.ready >= 0) this.hold(p, p.altReady ? c.gear : c.equip);
    if (tryFire(p, c)) { p.shown = GX.hood.time; p.weapon.blast ? this.launch(p) : this.shoot(p, c.fire ? c.assisted : p.tapAssisted); if (wearing(p, 'kickback')) { const a = aimOf(p), d = forwardOf(a.yaw, a.pitch); if (flying(p, d)) p.ammo = Math.min(p.weapon.magazine, p.ammo + 1); kickback(p, d); } }
  }

  /** boots, gloves and magnets can lift you over a wall, but never out of the map */
  private keepIn(p: Player) { const X = this.map.halfX - MOVE.radius, Z = this.map.halfZ - MOVE.radius; if (Math.abs(p.x) > X) { p.x = Math.sign(p.x) * X; p.vx = 0; if (p.shove > 0) p.shove = 0; } if (Math.abs(p.z) > Z) { p.z = Math.sign(p.z) * Z; p.vz = 0; if (p.shove > 0) p.shove = 0; } if (p.y > 9 && p.vy > 0) p.vy = 0; }
  /** Teflon Knees: every place on this map worth rolling to, and the one your next slide takes you to. Null: slide is just a slide */
  readonly covers = (): Cover[] => coversOf(this.map); markOf(p: Player): Cover | null { return wearing(p, 'knees') ? markOf(p, this.covers) : null; }
  /** who threw whom, and from where */
  private thrown = new Map<number, { by: Player; x: number; z: number }>();
  /** the last throw each player took, for `fell` */
  private launched = new Map<number, { by: Player; time: number }>();
  /** over the edge. It counts for whoever threw them in the last few seconds, or else against themselves */
  private fell(q: Player) { if (this.insanity?.caught(q)) return; const t = this.launched.get(q.id), by = t && this.time - t.time <= FELL.window && this.players.includes(t.by) && !this.lock?.calm ? t.by : q; q.protection = 0; this.damage(q, by, q.health + 1, false, { x: 0, y: -1, z: 0 }, { x: q.x, y: q.y + 1, z: q.z }, 0, by === q ? FELL.name : gearOf('magnet').name); }
  /** a thrown player met something solid */
  private slammed(q: Player) { const t = this.thrown.get(q.id); this.thrown.delete(q.id); if (t && q.alive && Math.hypot(q.x - t.x, q.z - t.z) >= GX.magnet.far) this.damage(q, t.by, GX.magnet.wall, false, { x: q.shoveX, y: 0, z: q.shoveZ }, { x: q.x, y: q.y + 1, z: q.z }, 0, gearOf('magnet').name); }
  /** Magnetic Repulsion: whoever is closest to your crosshair goes flying, hurt. One try. */
  private repel(p: Player) {
    const M = GX.magnet, a = aimOf(p), d = forwardOf(a.yaw, a.pitch), e = eyeOf(p); let best: Player | null = null, off = Infinity;
    for (const q of this.players) {
      if (!q.alive || q.team === p.team || q.protection > 0 || q.reel) continue; const at = { x: q.x, y: q.y + q.height * 0.6, z: q.z }, dx = at.x - e.x, dy = at.y - e.y, dz = at.z - e.z, l = Math.hypot(dx, dy, dz) || 1; if (l > M.range) continue;
      const miss = Math.acos(clampOne((dx * d.x + dy * d.y + dz * d.z) / l)); if (miss < M.cone + 0.55 / l && miss < off && this.space.clear(e, at)) { best = q; off = miss; }
    }
    this.events.push({ type: 'pulse', who: p.id, hit: best ? best.id : -1, from: e, dir: d, far: best ? Math.hypot(best.x - p.x, best.z - p.z) : 12 }); p.protection = 0; p.tossed = 0.42;
    if (best) { const q = best, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; Object.assign(q, { shove: M.time, shoveX: l > 0.05 ? dx / l : d.x, shoveZ: l > 0.05 ? dz / l : d.z, shoveY: q.y + M.lift, cling: null, mantle: null, climb: 0, slide: 0, roll: 0, crouching: false, sprinting: false }); this.thrown.set(q.id, { by: p, x: q.x, z: q.z }); this.launched.set(q.id, { by: p, time: this.time }); this.damage(q, p, M.damage, false, { x: q.shoveX, y: 0, z: q.shoveZ }, { x: q.x, y: q.y + 1, z: q.z }, l, gearOf('magnet').name); }
    switchOff(p, (what) => this.events.push({ type: 'move', who: p.id, what, speed: 0 }));
  }

  private shoot(p: Player, assisted: boolean) {
    const hard = has(p, 'loads'), w = p.weapon, a = aimOf(p), s = spreadOf(p), from = eyeOf(p), impacts: Impact[] = [], extra: Impact[] = [], hurt = new Map<Player, Struck>(), plates = new Map<number, { amount: number; head: boolean; t: number }>(), foes: { q: Player; at: Stand }[] = [];
    for (const q of this.players) if (q !== p && q.alive && q.team !== p.team) { const at = this.pose(p, q); if (at) foes.push({ q, at }); }
    const most = wallsOf(w), id = this.map.id, mark = (i: Impact, first: boolean) => { if (first) impacts.push(i); else if (extra.length < PIERCE.marks && !(w.pellets && i.hit === 'sky')) extra.push(i); };
    for (let n = w.pellets ?? 1; n > 0; n--) {
      const r = Math.sqrt(this.random()) * s, th = this.random() * Math.PI * 2, dir = forwardOf(a.yaw + (Math.cos(th) * r) / Math.max(0.2, Math.cos(a.pitch)), a.pitch + Math.sin(th) * r);
      // one bullet: a stretch of air, whoever stands in it, then whatever ends it. What it gets through starts the next stretch
      let o = from, gone = 0, keep = 1, power = powerOf(w, hard), walls = 0, bodies = 0, fresh = true; const met = new Set<Player | number>();
      for (;;) {
        const wall = this.space.ray(o, dir), line: { t: number; q: Player | null; i: number; head: boolean }[] = []; let t = Math.min(wall.t, 150), shield: Player | null = null, weak: Player | null = null;
        for (const { q, at } of foes) { if (q.guard > 0) { const g = shieldHit(o, dir, { ...at, yaw: (at as Player).yaw }); if (g !== null && g < t) { if (this.insanity?.punches(w)) weak = q; else { t = g; shield = q; } } } if (met.has(q)) continue; const h = q.boost && q.boost.size > 1 ? hitFigure(o, dir, at.x, at.y, at.z, at.height * q.boost.size, 0.29 * q.boost.size) : hitPlayer(o, dir, at); if (h && h.t < t) line.push({ t: h.t, q, i: -1, head: h.head }); }
        const sheet = this.tech.sheet(p, o, dir, t); if (sheet) { t = sheet.t; shield = null; }
        this.targets.forEach((q, i) => { if (q.down > 0 || met.has(i)) return; const h = hitTarget(o, dir, q); if (h && h.t < t) line.push({ t: h.t, q: null, i, head: h.head }); });
        const ship = this.strikes.shot(p, o, dir, t); if (ship) { t = ship.t; shield = null; }
        if (line.length > 1) line.sort((x, y) => x.t - y.t); let spent = false;
        for (const h of line) {
          if (h.t >= t) break; const head = h.head && !assisted, amount = damageAt(w, gone + h.t, head) * keep * fleshOf(w, bodies) * (weak && h.q === weak ? this.insanity!.dull : 1), at = along(o, dir, h.t); met.add(h.q ?? h.i);
          mark({ to: at, normal: wall.normal, hit: h.q ? 'player' : 'target', kind: '' }, fresh); fresh = false;
          if (h.q) { const was = hurt.get(h.q); if (was) { was.amount += amount; was.head ||= head; if (walls) was.past += amount; } else hurt.set(h.q, { amount, head, dir, at, t: gone + h.t, past: walls ? amount : 0 }); }
          else { const was = plates.get(h.i); if (was) { was.amount += amount; was.head ||= head; } else plates.set(h.i, { amount, head, t: gone + h.t }); }
          if (!fleshOf(w, ++bodies)) { spent = true; break; }
        }
        if (spent) break;
        const to = along(o, dir, t), amount = damageAt(w, gone + t, false) * keep * fleshOf(w, bodies), screen = sheet && t === sheet.t ? sheet.d : null, block = shield as Player | null;
        // what shields, screens, foam and machines take is counted at once: none of it is worth points
        if (!this.echo) { if (ship) this.strikes.hit(ship.s, p, w.damage * keep * fleshOf(w, bodies)); else if (block) this.tech.knock(block, amount, to); else if (screen) this.tech.tear(screen, p, amount, to); else if (wall.solid?.kind === 'foam') this.tech.chip(wall.solid, amount, to); }
        mark({ to, normal: wall.normal, hit: block ? 'shield' : screen ? 'double' : wall.t < 150 ? 'world' : 'sky', kind: block ? 'shield' : screen ? 'double' : lookOf(wall.solid, id) }, fresh); fresh = false;
        if (ship || block || screen || walls >= most) break; const out = passThrough(this.space, this.map, wall, o, dir, power); if (!out) break; const left = keepOf(out.cost, power, hard); if (!left) break;
        mark({ to: along(o, dir, out.t - 0.02), normal: out.normal, hit: 'world', kind: lookOf(out.out, id), out: true }, false); o = out.at; gone += out.t; keep *= left; power -= out.cost; walls++;
      }
    }
    impacts.push(...extra);
    kick(p); if (!this.echo) { this.implants.fired(p); this.implants.shot(p, from, impacts); } if (!w.silenced) p.pinged = this.time; if (hurt.size || plates.size) p.shotsHit++;
    this.events.push({ type: 'shot', who: p.id, from, impacts });
    const round = { kills: 0 }; for (const [q, h] of hurt) this.damage(q, p, h.amount, h.head, h.dir, h.at, h.t, w.name, false, { through: h.past * 2 >= h.amount, /* pellets are a bullet each, so a shell that kills two is no one-bullet kill */ round: w.pellets ? null : round });
    for (const [i, h] of plates) this.dent(i, p, h.amount, h.head, h.t);
  }
  /** how far along a line someone is, if it meets them at all */
  meets(from: Vec3, d: Vec3, q: Player): number | null { return hitPlayer(from, d, q)?.t ?? null; }
  private dent(index: number, by: Player, amount: number, head: boolean, distance: number) {
    const q = this.targets[index]; q.health -= amount; const kill = q.health <= 0.01; if (kill) { q.down = 3; this.events.push({ type: 'target', index, up: false }); }
    this.events.push({ type: 'hit', by: by.id, head, kill, target: true, distance });
  }

  /* ---------- launcher ---------- */
  private launch(p: Player) {
    const a = aimOf(p), s = spreadOf(p), d = forwardOf(a.yaw + (this.random() - 0.5) * s, a.pitch + 0.035 + (this.random() - 0.5) * s), e = eyeOf(p), v = p.weapon.blast!.speed, c = Math.cos(a.yaw), sn = Math.sin(a.yaw);
    // starts beside your head, but never through a wall you are hugging
    let from = { x: e.x + d.x * 0.5 + c * 0.1, y: e.y + d.y * 0.5 - 0.08, z: e.z + d.z * 0.5 - sn * 0.1 }; if (!this.space.clear(e, from)) from = { ...e };
    const B = p.weapon.blast!, straight = forwardOf(a.yaw + (this.random() - 0.5) * s, a.pitch + (this.random() - 0.5) * s), lob = B.rocket ? { vx: straight.x * v, vy: straight.y * v, vz: straight.z * v, fuse: B.fuse, air: null } : fitted(p.weapon, 'airburst') ? this.measured(p, e, from, a, s, v) : { vx: d.x * v + p.vx * 0.3, vy: d.y * v, vz: d.z * v + p.vz * 0.3, fuse: PX.airburst.fuse, air: null };
    kick(p); if (!this.echo) this.implants.fired(p); p.pinged = this.time; this.rounds.push({ id: this.nextId++, who: p.id, ...from, ...lob, age: 0, bounces: 0, ...(p.weapon.blast!.rocket ? { rocket: p.weapon.id } : {}) }); this.events.push({ type: 'round', who: p.id, from });
  }
  /** Airburst Fuse: read the distance to whatever the crosshair is on, then throw the round so that it arrives there just as it goes off */
  private measured(p: Player, e: Vec3, from: Vec3, a: { yaw: number; pitch: number }, s: number, v: number) {
    const look = forwardOf(a.yaw, a.pitch); let far = this.space.ray(e, look).t; for (const q of this.players) { if (q === p || !q.alive || q.team === p.team) continue; const at = this.pose(p, q), h = at && hitPlayer(e, look, at); if (h) far = Math.min(far, h.t); }
    for (const q of this.targets) { const h = q.down <= 0 && hitTarget(e, look, q); if (h) far = Math.min(far, h.t); } far = Math.min(far, this.strikes.shot(p, e, look, far)?.t ?? far);
    const A = PX.airburst, d = forwardOf(a.yaw + (this.random() - 0.5) * s, a.pitch + (this.random() - 0.5) * s), to = Math.max(far, A.safe + 0.6), x = e.x + d.x * to - from.x, y = e.y + d.y * to - from.y, z = e.z + d.z * to - from.z;
    // the flight time that needs exactly the speed it leaves the gun with. Too far, or nothing but sky: thrown straight, on the plain fuse
    const g = ROUND_FALL, b = v * v - g * y, k = b * b - g * g * (x * x + y * y + z * z), t = k > 0 && b > 0 ? Math.sqrt((2 * (b - Math.sqrt(k))) / (g * g)) : Infinity, air = { ...from };
    return t <= A.fuse ? { vx: x / t, vy: y / t + (g * t) / 2, vz: z / t, fuse: t, air } : { vx: d.x * v, vy: d.y * v, vz: d.z * v, fuse: A.fuse, air };
  }
  private flyRounds() {
    for (const r of this.rounds) {
      r.age += TICK; if (r.rocket) { this.fly(r, 1, 1, () => { r.fuse = 0; return true; }); continue; } r.vy -= ROUND_FALL * TICK; this.fly(r, 1.5, 0.72, (speed) => { r.bounces++; if (r.air) { if (r.bounces === 1) { if (ready(r)) r.fuse = 0; else { r.fuse = PX.airburst.fuse; this.events.push({ type: 'bounce', at: { x: r.x, y: r.y, z: r.z }, speed }); } } return true; } if (speed > 2) this.events.push({ type: 'bounce', at: { x: r.x, y: r.y, z: r.z }, speed }); return false; });
      const low = this.space.ground(r.x, r.z) + 0.05; if (r.y < low) { r.y = low; r.vy = Math.abs(r.vy) * 0.4; }
    }
    this.rounds = this.rounds.filter((r) => {
      const by = this.get(r.who); if (!by) return false; const armed = r.rocket ? r.age > 0.05 : r.air ? ready(r) : r.bounces > 0 || r.age > 0.2;
      const direct = armed ? this.players.find((q) => q.alive && q.team !== by.team && Math.hypot(q.x - r.x, q.z - r.z) < 0.55 && r.y > q.y - 0.1 && r.y < q.y + q.height + 0.1) : undefined, touch = armed && (!!direct || this.targets.some((q) => q.down <= 0 && Math.hypot(q.x - r.x, q.z - r.z) < 0.5 && r.y > q.y - 0.1 && r.y < q.y + 1.8));
      if (!touch && r.age < r.fuse) return true; const w = r.rocket ? WEAPONS[r.rocket] : null; this.explode({ x: r.x, y: r.y + (w ? 0.02 : 0.12), z: r.z }, by, w ? { damage: w.blast!.damage, radius: w.blast!.radius, self: w.blast!.self, name: w.name } : undefined, direct); return false;
    });
  }
  /** move something thrown for one tick. `hit` says whether it stops dead where it touched. */
  fly(r: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, bounce: number, keep: number, hit: (speed: number, n: Vec3, d: Vec3) => boolean) {
    let left = TICK;
    for (let n = 0; n < 3 && left > 1e-5; n++) {
      const sp = Math.hypot(r.vx, r.vy, r.vz); if (sp < 0.05) return; const d = { x: r.vx / sp, y: r.vy / sp, z: r.vz / sp }, far = sp * left, h = this.space.ray(r, d, far + 0.06);
      if (h.t >= far + 0.06) { r.x += d.x * far; r.y += d.y * far; r.z += d.z * far; return; }
      const go = Math.max(0, h.t - 0.06); r.x += d.x * go; r.y += d.y * go; r.z += d.z * go; left -= go / sp; if (hit(sp, h.normal, d)) { r.vx = r.vy = r.vz = 0; return; }
      const into = r.vx * h.normal.x + r.vy * h.normal.y + r.vz * h.normal.z; r.vx = (r.vx - h.normal.x * into * bounce) * keep; r.vy = (r.vy - h.normal.y * into * bounce) * keep; r.vz = (r.vz - h.normal.z * into * bounce) * keep;
    }
  }
  explode(at: Vec3, by: Player, b: { damage: number; radius: number; self: number; name: string; /** lightning, not fire */ zap?: boolean } = { damage: 190, radius: 4.8, self: 0.6, name: 'Virtual Bucker' }, /** hit by the round itself */ direct?: Player) {
    const { damage, radius, self } = b; this.events.push({ type: b.zap ? 'zap' : 'boom', at }); let any = false;
    const reach = (x: number, y: number, z: number) => { const d = Math.hypot(x - at.x, y - at.y, z - at.z); return d < radius && this.space.clear(at, { x, y, z }) ? Math.max(0, damage * (1 - d / (radius + 0.8))) : 0; };
    for (const q of [...this.players]) {
      if (!q.alive || (q.team === by.team && q !== by)) continue; const amount = Math.max(reach(q.x, q.y + q.height * 0.6, q.z), reach(q.x, q.y + 0.25, q.z)) * (q === by ? self : 1) * (q === direct ? 1 : soaked(q, 'blast')); if (amount < 1) continue;
      const dx = q.x - at.x, dy = q.y + 0.9 - at.y, dz = q.z - at.z, l = Math.hypot(dx, dy, dz) || 1; if (q !== by) any = true; this.damage(q, by, this.insanity ? amount : this.tech.brace(q, at, amount), false, { x: (dx / l) * 1.9, y: 0.9, z: (dz / l) * 1.9 }, { x: q.x, y: q.y + 1, z: q.z }, l, b.name, true);
    }
    this.targets.forEach((t, i) => { if (t.down > 0) return; const a = reach(t.x, t.y + 1, t.z); if (a > 1) { any = true; this.dent(i, by, a, false, 0); } }); if (any && (b.name === 'Virtual Bucker' || b.name === 'RSW PILA')) by.shotsHit++; if (!this.echo) { this.strikes.blast(at, by, damage, radius); this.tech.blast(at, by, damage, radius); }
  }

  /* ---------- equipment ---------- */
  private hold(p: Player, held: boolean) {
    const e = equipOf(inHand(p)), spend = () => { if (p.altReady) p.altLeft--; else p.gear--; p.altReady = false; };
    // cooked too long
    if (e.id === 'frag' && p.ready >= FX.frag.fuse) { p.ready = -1; p.tossed = 0.4; spend(); const a = eyeOf(p); this.explode({ x: a.x, y: a.y - 0.3, z: a.z }, p, { ...FX.frag, self: 1, name: 'Frag' }); return; }
    if (held || p.ready < 0.12) return;
    const a = aimOf(p), d = forwardOf(a.yaw, a.pitch), eye = eyeOf(p), c = Math.cos(a.yaw), s = Math.sin(a.yaw), cooked = e.id === 'frag' ? p.ready : 0; p.ready = -1; p.tossed = THROW_TIME; spend(); p.protection = 0;
    let from = { x: eye.x + d.x * 0.4 - c * 0.12, y: eye.y + d.y * 0.4 - 0.02, z: eye.z + d.z * 0.4 + s * 0.12 }; if (!this.space.clear(eye, from)) from = { ...eye };
    // two mines at once is the limit: the oldest goes
    if (e.id === 'mine') { const mine = this.things.filter((t) => t.kind === 'mine' && t.who === p.id); if (mine.length > 1) this.things.splice(this.things.indexOf(mine[0]), 1); }
    this.things.push({ id: this.nextId++, kind: e.id, who: p.id, ...from, vx: d.x * e.throw + p.vx * 0.35, vy: d.y * e.throw + e.lift, vz: d.z * e.throw + p.vz * 0.35, age: cooked, stuck: -1, yaw: a.yaw, pitch: a.pitch, tick: 0 }); this.events.push({ type: 'toss', who: p.id, kind: e.id });
  }
  private runThings() {
    this.things = this.things.filter((t) => {
      const by = this.get(t.who); if (!by) return false; t.age += TICK; const at = { x: t.x, y: t.y, z: t.z }, foe = (q: Player) => q.alive && q !== by && q.team !== by.team, near = (q: Player, r: number) => Math.hypot(q.x - t.x, q.z - t.z) < r && t.y > q.y - 0.4 && t.y < q.y + q.height + 0.2;
      if (t.stuck < 0) {
        this.implants.bat(t, by); t.vy -= equipOf(t.kind).gravity * TICK; this.tech.deflect(t, by); const sticks = t.kind !== 'frag' && t.kind !== 'flash' && t.kind !== 'smoke' && t.kind !== 'digi'; if (t.kind === 'smoke' && t.tick > 0) t.tick += TICK;
        this.fly(t, 1.42, 0.62, (speed, n, d) => {
          if (t.kind === 'digi') { t.stuck = 0; return true; }
          if (speed > 1.5) this.events.push({ type: 'land', kind: t.kind, at: { x: t.x, y: t.y, z: t.z }, speed }); if (!sticks) { if (n.y > 0.6 && !t.tick) t.tick = TICK; return false; }
          if (t.kind === 'tknife') { t.yaw = Math.atan2(-d.x, -d.z); t.pitch = Math.asin(clampOne(d.y)); t.stuck = 0; return true; }
          // everything else has to end up on a floor: off a wall it drops straight down
          if (n.y < 0.6) { t.vx *= 0.05; t.vz *= 0.05; return false; } t.stuck = 0; return true;
        });
        const low = this.space.ground(t.x, t.z) + 0.05; if (t.y < low) { t.y = low; if (sticks || t.kind === 'digi') t.stuck = Math.max(0, t.stuck); else { t.vy = Math.abs(t.vy) * 0.3; t.tick ||= TICK; } }
        // a Digi-Charge goes off on whoever it touches, too
        if (t.kind === 'digi' && t.stuck < 0 && this.players.some((q) => foe(q) && Math.hypot(q.x - t.x, q.z - t.z) < 0.5 && t.y > q.y - 0.1 && t.y < q.y + q.height + 0.1)) t.stuck = 0;
        if (t.kind === 'tknife') {
          const q = this.players.find((q) => foe(q) && Math.hypot(q.x - t.x, q.z - t.z) < 0.46 && t.y > q.y && t.y < q.y + q.height + 0.05), sp = Math.hypot(t.vx, t.vz) || 1; if (q && t.stuck < 0 && sp > 4) { this.damage(q, by, 1000, false, { x: t.vx / sp, y: 0.2, z: t.vz / sp }, at, Math.hypot(by.x - q.x, by.z - q.z), 'Throwing knife'); if (q.protection <= 0) { t.vx = t.vz = 0; } }
          const i = this.targets.findIndex((g) => g.down <= 0 && Math.hypot(g.x - t.x, g.z - t.z) < 0.4 && t.y > g.y && t.y < g.y + 1.8); if (i >= 0 && t.stuck < 0) { this.dent(i, by, 1000, false, 0); t.vx *= -0.1; t.vz *= -0.1; }
        }
      } else t.stuck += TICK;
      switch (t.kind) {
        case 'frag': if (t.age < FX.frag.fuse) return true; this.explode({ ...at, y: t.y + 0.12 }, by, { ...FX.frag, self: 1, name: 'Frag' }); return false;
        case 'digi': if (t.stuck < 0 && t.age < FX.digi.fuse) return true; this.explode({ ...at, y: t.y + 0.2 }, by, { ...FX.digi, name: 'Digi-Charge', zap: true }); return false;
        case 'flash': if (t.age < FX.flash.fuse) return true; this.dazzle({ ...at, y: t.y + 0.1 }, by); return false;
        case 'smoke': {
          const S = FX.smoke; if (t.stuck >= 0) return t.stuck < S.time + S.fade; const y = this.space.floor(t.x, t.y, t.z, 0.05, 0.05) + 0.05; if (t.tick < S.fuse || (t.y - y > 0.6 && t.age < 8)) return true;
          t.y = y; t.vx = t.vy = t.vz = 0; t.stuck = 0; t.pitch = 0; const up = this.things.filter((q) => q.kind === 'smoke' && q !== t && q.stuck >= 0 && q.stuck < S.time).sort((a, b) => b.stuck - a.stuck); for (const q of up.slice(0, Math.max(0, up.length - S.clouds + 1))) q.stuck = S.time; this.events.push({ type: 'smoke', at: { x: t.x, y: t.y, z: t.z } }); return true;
        }
        case 'tknife': {
          if (t.stuck < 0) return true; const K = FX.tknife;
          // stuck where nobody can reach: it works itself loose and drops
          if (t.stuck > K.loose && t.y - this.space.floor(t.x, t.y, t.z, 0.05, 0) > K.reach) { t.stuck = -1; t.vx = t.vz = 0; t.vy = -0.5; return true; }
          // anyone who carries them can take it, whoever threw it
          const q = t.stuck < K.rest ? undefined : this.players.find((q) => q.alive && q.kit.equipment === 'tknife' && q.gear < gearMost(q) && Math.hypot(q.x - t.x, q.z - t.z) < K.near && t.y > q.y - 0.7 && t.y < q.y + K.reach + 0.3); if (!q) return t.stuck < K.life; q.gear++; this.events.push({ type: 'pickup', who: q.id, what: 'knife' }); return false;
        }
        case 'thermite': {
          if (t.stuck < 0) return true; const F = FX.thermite; for (const q of [...this.players]) if (q.alive && (q === by || q.team !== by.team) && near(q, F.radius) && this.space.clear({ ...at, y: t.y + 0.25 }, { x: q.x, y: q.y + 0.5, z: q.z })) this.burn(q, by, F.perSecond * TICK, 'Thermite', at, t);
          this.targets.forEach((g, i) => { if (g.down <= 0 && Math.hypot(g.x - t.x, g.z - t.z) < F.radius && Math.abs(g.y - t.y) < 1 && (g.health -= F.perSecond * TICK) <= 0) this.dent(i, by, 1, false, 0); }); return t.stuck < F.time;
        }
        case 'mine': {
          const M = FX.mine; if (t.stuck < 0) return true; if (t.stuck < M.arm) { if (t.stuck + TICK >= M.arm) this.events.push({ type: 'beep', at }); return true; }
          if (!this.players.some((q) => foe(q) && q.protection <= 0 && near(q, M.trigger) && this.space.clear({ ...at, y: t.y + 0.2 }, { x: q.x, y: q.y + 0.5, z: q.z }))) return t.stuck < M.life; this.explode({ ...at, y: t.y + 0.15 }, by, { damage: M.damage, radius: M.radius, self: 1, name: 'Landmine' }); return false;
        }
        case 'glass': {
          const G = FX.glass; if (t.stuck < 0) return true; t.tick -= TICK; const cut = t.tick <= 0; let any = false; for (const q of [...this.players]) { if (!q.alive || !q.grounded || q.team === by.team || !near(q, G.radius)) continue; q.slowed = 0.3; any = true; if (cut) { this.events.push({ type: 'crunch', who: q.id, at: { x: q.x, y: q.y, z: q.z } }); this.burn(q, by, G.cut, 'Broken glass', at, t); } } if (cut && any) t.tick = G.every; return t.stuck < G.time;
        }
      }
    });
  }
  /** slow damage that shouldn't flash a hitmarker every tick */
  private burn(q: Player, by: Player, amount: number, name: string, at: Vec3, t: Thing) {
    if (q.protection > 0 || (this.lock?.calm && q !== by)) return; if (name === 'Thermite') amount *= soaked(q, 'fire'); if (q.health - amount <= 0.01) { const dx = q.x - at.x, dz = q.z - at.z, l = Math.hypot(dx, dz) || 1; this.damage(q, by, amount, false, { x: (dx / l) * 0.4, y: 0.1, z: (dz / l) * 0.4 }, at, l, name); return; }
    q.health -= amount; q.sinceHurt = 0; if (q !== by) this.fought(by); const k = Math.floor(t.age / 0.3) !== Math.floor((t.age - TICK) / 0.3); if (k || name !== 'Thermite') { this.events.push({ type: 'hurt', who: q.id, by: by.id, amount: 9, from: at }); if (q !== by) this.events.push({ type: 'hit', by: by.id, head: false, kill: false, target: false, distance: 0 }); }
  }
  private dazzle(at: Vec3, by: Player) {
    this.events.push({ type: 'flash', at });
    for (const q of this.players) {
      if (!q.alive || (q.team === by.team && q !== by) || q.protection > 0) continue; const e = eyeOf(q), dx = at.x - e.x, dy = at.y - e.y, dz = at.z - e.z, d = Math.hypot(dx, dy, dz); if (d > FX.flash.radius || !this.space.clear(at, e)) continue;
      const f = forwardOf(q.yaw, q.pitch), facing = (f.x * dx + f.y * dy + f.z * dz) / (d || 1), k = Math.max(0.25, 1 - d / FX.flash.radius) * (facing > 0 ? 1 : 0.3); q.blind = Math.max(q.blind, 0.8 + k * 2.6); if (q !== by) this.events.push({ type: 'hit', by: by.id, head: false, kill: false, target: false, distance: d });
    }
  }

  /* ---------- knife ---------- */
  /** the closest enemy in front of you that a blade could get to */
  private prey(p: Player, reach: number, cone: number = KNIFE.cone): Player | null { let best: Player | null = null, bd = reach; for (const q of this.players) { if (!q.alive || q.team === p.team || q.protection > 0) continue; const a = this.pose(p, q); if (!a) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd && Math.abs(a.y - p.y) < 1.3 && Math.abs(wrap(Math.atan2(-(a.x - p.x), -(a.z - p.z)) - p.yaw)) < (d < 0.8 ? 1.2 : cone) && this.space.clear(eyeOf(p), { x: a.x, y: a.y + a.height * 0.7, z: a.z })) { best = q; bd = d; } } return best; }
  /** is an enemy (or a practice plate) close enough to be worth offering the knife? */
  knifeNear(p: Player) { const q = p.alive && this.prey(p, KNIFE_OFFER, 0.9); return p.alive && ((!!q && this.sees(eyeOf(p), { x: q.x, y: q.y + q.height * 0.7, z: q.z })) || this.targets.some((t) => t.down <= 0 && Math.hypot(t.x - p.x, t.z - p.z) < KNIFE_OFFER && Math.abs(wrap(Math.atan2(-(t.x - p.x), -(t.z - p.z)) - p.yaw)) < 0.9)); }
  private stab(p: Player) {
    const since = KNIFE.time - p.knife, prey = (reach: number) => this.prey(p, reach);
    if (p.knifeDone) return;
    // a short lunge closes the last step
    if (since < KNIFE.windup) { const q = prey(KNIFE.lunge); if (q && p.grounded) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; if (l > 0.95) { p.vx = (dx / l) * 9; p.vz = (dz / l) * 9; } } return; }
    p.knifeDone = true; const q = prey(KNIFE.reach); p.protection = 0;
    if (q) { this.damage(q, p, 1000, false, forwardOf(p.yaw, 0), { x: q.x, y: q.y + 1.1, z: q.z }, 1, 'Knife'); return; } if (!this.echo && this.tech.slash(p)) return;
    this.targets.some((t, i) => { if (t.down > 0 || Math.hypot(t.x - p.x, t.z - p.z) > KNIFE.reach || Math.abs(wrap(Math.atan2(-(t.x - p.x), -(t.z - p.z)) - p.yaw)) > KNIFE.cone) return false; this.dent(i, p, 1000, false, 1); return true; });
  }

  /* ---------- dropped ammo ---------- */
  private gather() {
    this.drops = this.drops.filter((d) => {
      if ((d.age += TICK) > DROP_LIFE) return false;
      for (const p of this.players) {
        if (!p.alive || Math.hypot(p.x - d.x, p.z - d.z) > 0.95 || Math.abs(p.y - d.y) > 1.2) continue;
        // one magazine for each gun you carry, never more than you started with
        if (!p.carry.some((w, i) => p.spare[i] < w.reserve)) continue;
        p.carry.forEach((w, i) => { p.spare[i] = Math.max(p.spare[i], Math.min(w.reserve, p.spare[i] + Math.max(2, Math.ceil(w.magazine * (w.blast ? 0.34 : w.pellets ? 3 : 1))))); }); this.events.push({ type: 'pickup', who: p.id, what: 'ammo' }); return false;
      }
      return true;
    });
  }

  /** seconds of live play so far */
  get played() { return this.phase === 'warmup' ? 0 : (this.ended < 0 ? this.time : this.ended) - this.began; }
  /** this player did some harm this minute */
  private fought(p: Player) { this.tally(p).minutes.add(Math.floor((this.time - this.began) / 60)); }
  damage(q: Player, by: Player, amount: number, head: boolean, dir: Vec3, at: Vec3, distance: number, weapon: string, /** a Riot Sleeve has already had its share */ braced = false, flight: Flight | null = null) {
    if (this.echo || ((q.protection > 0 || this.lock?.calm) && q !== by)) return; if (!braced && this.tech.soak(q, amount, dir, at, weapon)) return; if (this.insanity && (amount = this.insanity.harm(q, by, amount, weapon)) <= 0) return; q.shown = GX.hood.time;
    q.health -= amount; q.sinceHurt = 0; jolt(q, amount); const kill = q.health <= 0.01, self = q === by, through = !!flight?.through, two = kill && !!flight?.round && ++flight.round.kills === 2;
    this.events.push({ type: 'hurt', who: q.id, by: by.id, amount, from: self ? { x: at.x - dir.x, y: at.y, z: at.z - dir.z } : eyeOf(by) }); if (!self) this.events.push({ type: 'hit', by: by.id, head, kill, target: false, distance, how: +through + (two ? 2 : 0) }); if (!self) this.fought(by);
    if (!kill) return;
    // read what medals ask about now: death clears it
    const far = Math.hypot(by.x - q.x, by.y - q.y, by.z - q.z), using = (p: Player) => p.active > 0 || !!p.reel, pay = self ? { points: 0, medals: [] } : award(this.tally(by), { victim: q.id, time: this.time, head, weapon, distance: far, health: by.alive ? by.health : 0, geared: by.alive && using(by), victimGeared: using(q), through, two }, this.pay); if (!self) this.tally(q).killedBy = by.id;
    this.graves.push({ x: q.x, y: q.y, z: q.z, team: q.team, who: q.id, t: this.time }); this.implants.died(q, by); this.launched.delete(q.id); q.health = 0; q.alive = false; q.active = 0; q.guard = 0; q.armFoe = -1; q.rig = -1; q.anchor = null; q.reel = null; q.cling = null; q.climb = 0; q.shove = 0; q.roll = 0; q.respawn = HEALTH.respawn; q.deaths++; q.streak = 0; q.steer = 0;
    if (!self) { by.kills++; if (this.rules.mode !== 'practice' && !this.ladder && !this.insanity) this.strikes.scored(by, weapon); if (head) by.headshots++; this.upgrade?.killed(by); }
    // blowing yourself up gives the other side the point. On your own, it just costs you one
    if (this.phase === 'live' && !this.lock && !this.ladder && !this.insanity) { if (!solo(this.rules.mode)) this.scores[self ? 1 - by.team : by.team]++; else this.scores[by.team] = Math.max(0, this.scores[by.team] + (self ? -1 : 1)); }
    if (!this.insanity && (this.rules.mode !== 'practice' || q.bot) && q.weapon !== BLADE && q.y > (this.map.fall ?? -Infinity)) this.drops.push({ id: this.nextId++, x: q.x, y: this.space.floor(q.x, q.y + 0.1, q.z, 0.3), z: q.z, weapon: q.weapon.id, camo: q.weapon.camo, parts: q.weapon.parts ?? [], age: 0 });
    this.events.push({ type: 'kill', who: q.id, by: by.id, head, weapon, dir, at, distance: far, ...pay });
    if (this.phase === 'live' && this.ladder) this.ladder.killed(q, by, weapon);
    this.insanity?.killed(q, by, head, weapon, { far, through, two });
  }
}

/** going over the edge of a map: its name in the kill feed, and how long a throw is to blame */
export const FELL = { name: 'Fell', window: 4 };
const clampOne = (v: number) => Math.max(-1, Math.min(1, v));

/** body is an upright cylinder, head is a ball on top */
const along = (o: Vec3, d: Vec3, t: number): Vec3 => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
export function hitPlayer(o: Vec3, d: Vec3, p: { x: number; y: number; z: number; height: number }): { t: number; head: boolean } | null {
  return hitFigure(o, d, p.x, p.y, p.z, p.height, 0.29);
}
function hitTarget(o: Vec3, d: Vec3, t: Target) { return hitFigure(o, d, t.x, t.y, t.z, 1.75, 0.25); }
function hitFigure(o: Vec3, d: Vec3, x: number, y: number, z: number, height: number, radius: number): { t: number; head: boolean } | null {
  const hr = 0.15, hy = y + height - hr, ex = o.x - x, ey = o.y - hy, ez = o.z - z;
  const b = ex * d.x + ey * d.y + ez * d.z, c = ex * ex + ey * ey + ez * ez - hr * hr, disc = b * b - c;
  const headT = disc >= 0 && -b - Math.sqrt(disc) > 0 ? -b - Math.sqrt(disc) : Infinity;
  let bodyT = Infinity; const A = d.x * d.x + d.z * d.z;
  if (A > 1e-8) {
    const B = ex * d.x + ez * d.z, C = ex * ex + ez * ez - radius * radius, D = B * B - A * C, top = y + height - hr * 2;
    if (D >= 0) { const t = Math.max(0, (-B - Math.sqrt(D)) / A), yy = o.y + d.y * t; if (t > 0 && yy >= y && yy <= top) bodyT = t; else if (d.y < 0 && o.y > top) { const u = (top - o.y) / d.y; if (Math.hypot(ex + d.x * u, ez + d.z * u) < radius) bodyT = u; } }
  }
  if (headT === Infinity && bodyT === Infinity) return null;
  return headT <= bodyT ? { t: headT, head: true } : { t: bodyT, head: false };
}
