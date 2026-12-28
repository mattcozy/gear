// Lockout: one life a round. Attackers carry a key and encrypt one of two servers; defenders stop them, or decrypt it before it locks out.
// Rules only. The match calls drive() for every player's buttons and step() once a tick.
import { HEALTH, LOCK, TICK } from './tuning';
import type { Space, Vec3 } from './solid';
import { eyeOf, idle, type Command, type Player } from './player';
import { SITES, front, type Site } from './sites';
import type { GameMap } from './dockyard';
import type { MedalId } from './medals';
import type { GameEvent } from './match';

/** held at the start, nothing encrypted yet, the lockout clock is running, and taking in the result */
export const STAGES = ['ready', 'play', 'locked', 'end'] as const;
export type Stage = (typeof STAGES)[number];
/** how a round ended: lockout, decrypted, one side down, or out of time */
export const WHYS = ['locked', 'decrypted', 'attackers', 'defenders', 'time'] as const;
export type Why = (typeof WHYS)[number];
export type LockWhat = /** a round begins, everyone held */ 'round' | /** and off they go */ 'go' | /** `who` picked up the key, or was handed it */ 'key' | 'given' | 'drop' | /** hands on a server, and off it before it was done */ 'start' | 'stop' | 'encrypted' | 'decrypted' | /** the round is over: `won` is the team */ 'end' | /** `who` is the last of their team */ 'last';
export type LockEvent = { type: 'lock'; what: LockWhat; who: number; /** 0 is A, 1 is B, -1 for neither */ site: number; at: Vec3; /** 'end' only, otherwise -1 and '' */ won: number; why: Why | '' };
/** nobody has it and it lies at x, y, z; or it is in a server */
export const LYING = -1, SPENT = -2;

export interface LockState { stage: Stage; clock: number; round: number; first: number; site: number; dead: boolean; won: number; why: Why | ''; aim: number; key: Vec3 & { who: number } }

/** what the rules need from a match */
export interface Host { readonly time: number; readonly map: GameMap; readonly space: Space; readonly players: Player[]; readonly random: () => number; events: GameEvent[]; scores: number[]; clock: number; echo: boolean; readonly rules: { limit: number }; reset(): void; finish(): void; honour(p: Player, medal: MedalId): void; paid(p: Player, points: number): void }

/** how many times the sides have swapped by this round, counting from 1: every third round, and before the one that decides it */
export const swapsBy = (round: number, limit: number) => { const n = Math.floor((round - 1) / LOCK.swap); return round === limit * 2 - 1 && (round - 1) % LOCK.swap ? n + 1 : n; };

export class Lockout {
  stage: Stage = 'ready'; round = 1; /** the team attacking in round 1 */ first: number; /** seconds left of this stage */ clock: number = LOCK.ready;
  key: Vec3 & { who: number } = { who: LYING, x: 0, y: 0, z: 0 };
  /** the encrypted server, or -1; and whether it has gone dead for good */
  site = -1; dead = false;
  won = -1; why: Why | '' = '';
  readonly sites: [Site, Site];
  /** which site bots attack this round */
  aim = 0; /** when a defending bot last met somebody at each server: the others come to help */
  met: [number, number] = [-99, -99];
  /** the sides of each cabinet with room to stand */
  private readonly sides: Vec3[][];
  private alone = [false, false]; private given = false; private safe: Vec3 = { x: 0, y: 0, z: 0 };
  constructor(private m: Host) { this.sites = SITES[m.map.id].at; this.sides = this.sites.map((s) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), top = { x: s.x, y: s.y + 2.1, z: s.z }; return [[0, 0.62], [0.75, 0], [-0.75, 0], [0, -0.62]].map(([side, out]) => ({ x: s.x + c * side - n * out, y: s.y + 1.2, z: s.z - n * side - c * out })).filter((v, i) => !i || m.space.clear(top, { ...v, y: s.y + 2.1 })); }); this.first = m.random() < 0.5 ? 0 : 1; this.aim = m.random() < 0.5 ? 0 : 1; }

  /** the team attacking now */
  get attack() { return this.first ^ (swapsBy(this.round, this.m.rules.limit) & 1); }
  /** which end of the map a team starts from */
  end(team: number): number { const from = SITES[this.m.map.id].from; return team === this.attack ? from : 1 - from; }
  /** can anyone be hurt right now? */
  get calm() { return this.stage === 'ready' || this.stage === 'end'; }
  /** seconds you have to hold on for */
  need(p: Player) { return p.team === this.attack ? LOCK.encrypt : LOCK.decrypt; }
  alive(team: number) { return this.m.players.reduce((n, p) => n + (p.alive && p.team === team ? 1 : 0), 0); }
  size(team: number) { return this.m.players.reduce((n, p) => n + (p.team === team ? 1 : 0), 0); }

  /** the server this player could work on from where they stand, or -1 */
  offer(p: Player): number {
    if (!p.alive || (this.stage === 'play' ? this.key.who !== p.id || p.team !== this.attack : this.stage !== 'locked' || p.team === this.attack)) return -1;
    for (const i of this.stage === 'locked' ? [this.site] : [0, 1]) { const s = this.sites[i]; if (s && Math.hypot(p.x - s.x, p.z - s.z) <= LOCK.reach && Math.abs(p.y - s.y) <= LOCK.tall && this.touches(p, i)) return i; } return -1;
  }
  /** no reaching through a wall */
  private touches(p: Player, i: number) { const e = eyeOf(p); return this.sides[i].some((v) => this.m.space.clear(e, v)); }
  private busy(p: Player) { return p.ready >= 0 || p.rig >= 0 || !!p.reel || !!p.mantle || !!p.cling || p.shove > 0 || p.knife > 0 || p.steer > 0 || p.slide > 0 || p.roll > 0 || !p.grounded; }

  /** one player's buttons, before they move. Hands on a server means nothing else happens until you let go */
  drive(p: Player, c: Command): Command {
    if (this.stage === 'ready') { p.protection = HEALTH.protection; return { ...idle(c.yaw, c.pitch), aim: c.aim, swap: c.swap }; }
    const at = c.use && !this.busy(p) ? this.offer(p) : -1; if (at < 0) { this.letGo(p); return c; }
    p.useAt = at; if (p.using <= 0) { this.say('start', p.id, at, p); } const all = this.need(p), was = p.using; p.using = Math.min(all, p.using + TICK);
    p.reload = 0; p.owed = 0; p.fireTap = 0; p.tossed = LOCK.up; p.protection = 0; Object.assign(p.early, { swap: 0, reload: 0, melee: 0, equip: 0, gear: 0 });
    if (!this.m.echo && p.using >= all - 1e-6) this.done(p, at);
    return { ...idle(c.yaw, c.pitch), crouch: c.crouch && was > 0.2 };
  }
  private letGo(p: Player) { if (p.using <= 0) return; p.using = 0; this.say('stop', p.id, p.useAt, p); p.useAt = -1; }
  private done(p: Player, at: number) {
    p.using = 0; p.useAt = -1;
    if (p.team === this.attack) { this.stage = 'locked'; this.site = at; this.clock = LOCK.lockout; this.key = { who: SPENT, ...this.spot(at) }; this.say('encrypted', p.id, at, this.key); this.m.honour(p, 'encrypt'); }
    else { this.say('decrypted', p.id, at, this.spot(at)); this.m.honour(p, 'decrypt'); this.over(p.team, 'decrypted'); }
  }
  private spot(i: number): Vec3 { const f = front(this.sites[i], 0.4); return { x: f.x, y: f.y + 1.2, z: f.z }; }
  private say(what: LockWhat, who: number, site: number, at: Vec3, won = -1, why: Why | '' = '') { this.m.events.push({ type: 'lock', what, who, site, at: { x: at.x, y: at.y, z: at.z }, won, why }); }

  /** everything that isn't somebody's buttons */
  step() {
    const m = this.m, A = this.attack, D = 1 - A; this.clock = Math.max(0, this.clock - TICK);
    for (const p of m.players) { if (!p.alive) { this.letGo(p); continue; } if (this.stage === 'ready' && p.nextKit) this.refit(p); }
    this.carry();
    if (this.stage === 'ready') { if (this.clock <= 0) { this.stage = 'play'; this.clock = LOCK.round; this.say('go', -1, -1, this.key); } }
    else if (this.stage !== 'end') {
      const a = this.alive(A), d = this.alive(D), locked = this.stage === 'locked';
      if (!a && !locked && this.size(A)) this.over(D, 'attackers'); else if (!d && this.size(D)) this.over(A, 'defenders'); else if (this.clock <= 0) { if (locked) { this.dead = true; this.over(A, 'locked'); } else this.over(D, 'time'); }
      else for (const t of [0, 1]) if (!this.alone[t] && this.size(t) > 1 && (t === A ? a : d) === 1) { this.alone[t] = true; const p = m.players.find((q) => q.alive && q.team === t)!; this.say('last', p.id, -1, p); }
    } else if (this.clock <= 0) { if (Math.max(...m.scores) >= m.rules.limit) { m.finish(); return; } this.next(); }
    m.clock = this.clock;
  }
  private over(team: number, why: Why) {
    if (this.stage === 'end') return; const m = this.m, left = m.players.filter((p) => p.alive && p.team === team); this.stage = 'end'; this.won = team; this.why = why; m.scores[team]++; this.clock = Math.max(...m.scores) >= m.rules.limit ? LOCK.last : LOCK.after;
    for (const p of m.players) { this.letGo(p); if (p.team === team) m.paid(p, LOCK.win); }
    if (left.length === 1 && this.size(team) > 1) m.honour(left[0], 'last'); this.say('end', -1, this.site, this.site >= 0 ? this.spot(this.site) : this.key, team, why);
  }
  /** the round as it stands, for a device that carries it on */
  state(): LockState { const { stage, clock, round, first, site, dead, won, why, aim, key } = this; return { stage, clock, round, first, site, dead, won, why, aim, key: { ...key } }; }
  /** and carrying it on. Everyone must be in their place already */
  resume(s: LockState) { Object.assign(this, { ...s, key: { ...s.key }, given: s.stage !== 'ready' || s.key.who >= 0, safe: { x: s.key.x, y: s.key.y, z: s.key.z }, alone: [0, 1].map((t) => this.alive(t) < 2) }); this.m.clock = this.clock; }
  /** a new round: everyone back at their own end with everything refilled */
  next() { this.round++; this.begin(); }
  begin() { const m = this.m; this.stage = 'ready'; this.clock = LOCK.ready; this.site = -1; this.dead = false; this.won = -1; this.why = ''; this.alone = [false, false]; this.given = false; this.met = [-99, -99]; this.key = { who: LYING, x: 0, y: 0, z: 0 }; this.aim = m.random() < 0.5 ? 0 : 1; m.reset(); this.say('round', -1, -1, this.key); }
  /** a loadout picked while held arrives at once */
  private refit(p: Player) { this.m.events.push({ type: 'spawn', who: p.id }); this.swapKit(p); }
  /** set by the match: a fresh body on the same spot */
  swapKit: (p: Player) => void = () => {};

  private carry() {
    const m = this.m, K = this.key; if (K.who === SPENT || this.stage === 'end') return; const by = K.who >= 0 ? m.players.find((p) => p.id === K.who) : undefined;
    if (this.stage === 'ready') { if (by?.alive && by.team === this.attack) { Object.assign(K, { x: by.x, y: by.y, z: by.z }); return; } const all = m.players.filter((p) => p.alive && p.team === this.attack); if (!all.length) return; const p = all[Math.floor(m.random() * all.length)]; this.key = { who: p.id, x: p.x, y: p.y, z: p.z }; this.safe = { x: p.x, y: p.y, z: p.z }; this.given = true; this.say('given', p.id, -1, p); return; }
    if (by?.alive) { Object.assign(K, { x: by.x, y: by.y, z: by.z }); if (by.grounded) this.safe = { x: by.x, y: by.y, z: by.z }; return; }
    // it stays where they last stood, so it can never go over an edge or hang in the air
    if (K.who >= 0 || !this.given) { const who = K.who; this.key = { who: LYING, ...this.safe }; this.given = true; if (who >= 0) this.say('drop', who, -1, this.safe); return; }
    for (const p of m.players) if (p.alive && p.team === this.attack && Math.hypot(p.x - K.x, p.z - K.z) < LOCK.key && Math.abs(p.y - K.y) < LOCK.tall) { this.key = { who: p.id, x: p.x, y: p.y, z: p.z }; this.say('key', p.id, -1, p); return; }
  }
}
