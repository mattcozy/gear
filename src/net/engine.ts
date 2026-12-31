// The real match, on the host's device, with nothing drawn. The host's own screen is just another player of it.
import { Match, solo, type Rules } from '../sim/match';
import { newTally, type MatchSheet, type Tally } from '../sim/medals';
import { mapOf } from '../sim/maps';
import { Nav } from '../sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../sim/bot';
import { CAMOS, PISTOL, PRIMARIES, withCamo } from '../sim/weapons';
import { BOT_GEAR, kitOf, type EquipId, type Kit } from '../sim/kit';
import type { Command, Player } from '../sim/player';
import type { LockState } from '../sim/lockout';
import { NetHost } from './host';
import { plain, type Facts, type Seat } from './people';
import { looksOf, mindOf, type Mind } from './crew';

const any = <X>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
export const botKit = (): Kit => kitOf([withCamo(PRIMARIES[Math.floor(Math.random() * 4)], any(CAMOS)[0]), PISTOL], any(['frag', 'frag', 'flash', 'thermite', 'smoke'] as EquipId[]), [], any(BOT_GEAR));
/** a match on paper, small enough to send every other second: everything the next host needs that isn't already on their screen */
export interface Saved { time: number; clock: number; scores: number[]; /** Lockout: the round as it stands, and where everyone is in it, because nobody gets a new life */ lock?: LockState; bodies?: Body[]; skill: 'easy' | 'normal'; all: SavedOne[]; /** public: which computer player is which, by the number they were made from */ minds?: [id: number, seed: number][]; /** whose place is whose, by a mark made from their key */ held: [mark: string, id: number][] }
type SavedOne = [id: number, kills: number, deaths: number, headshots: number, shotsFired: number, shotsHit: number, points: number, earned: number[], bonus: number, streak: number, medals: Tally['medals'], minutes: number[], /** Gun Ladder */ step?: number];
type Body = [id: number, alive: number, x: number, y: number, z: number, yaw: number, pitch: number, health: number, gear: number, power: number];
/** everyone in the round, for whoever runs it next */
export const bodiesOf = (all: readonly Player[]): Body[] => all.map((p) => { const r = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 9); return [p.id, +p.alive, r(p.x), r(p.y), r(p.z), r(p.yaw), r(p.pitch), r(p.health), r(p.gear), r(p.power)]; });
export interface Place { name: string; team: number; bot: boolean; op: string; kit: Kit | null; /** a computer player with a character of its own */ mind?: Mind; /** their party: friends go on one team where the rules allow */ pal?: string }

export class Engine {
  /** party of each person here, by body */ private pals = new Map<number, string>(); readonly match: Match; readonly host: NetHost; private bots = new Map<number, Bot>(); private nav: Nav; private minds = new Map<number, Mind>(); /** public matches: somebody new for a place that has come free */ fresh: ((team: number) => Mind) | null = null; private ops = new Map<number, string>(); private left = new Map<number, { kills: number; deaths: number; headshots: number; shotsFired: number; shotsHit: number; tally: Tally }>();
  /** the list of players changed; someone's next loadout; the end */
  onSeats: () => void = () => {}; onKit: (id: number, n: number, k: Kit) => void = () => {}; onOver: () => void = () => {}; over = false;
  constructor(readonly map: string, readonly rules: Rules, places: Place[], readonly skill: 'easy' | 'normal', from?: Saved) {
    const gm = mapOf(map); this.match = new Match(gm, Math.random, rules); if (from) this.match.resume(from); this.nav = new Nav(this.match.space, gm.spawns.slice(0, 1)); this.host = new NetHost(this.match); this.host.onKit = (p, n) => this.onKit(p.id, n, p.kit);
    if (from?.minds) for (const [id, seed] of from.minds) this.minds.set(id, mindOf(seed));
    for (const s of places) { const p = this.match.add(s.name, s.team, s.bot, s.kit ?? outfit(botKit(), this.skill, this.match.random)); if (s.mind) this.minds.set(p.id, s.mind); if (s.pal) this.pals.set(p.id, s.pal); this.ops.set(p.id, s.op); this.host.kitOf(p); this.bots.set(p.id, this.brain(p)); }
    for (const [id, kills, deaths, headshots, shotsFired, shotsHit, points, earned, bonus, streak, medals, minutes, step] of from?.all ?? []) { const p = this.match.get(id); if (!p) continue; Object.assign(p, { kills, deaths, headshots, shotsFired, shotsHit, bonus: bonus & 127, top: bonus >> 7, streak, earned: [0, 1, 2].map((i) => earned[i] ?? 0) }); Object.assign(this.match.tally(p), { ...newTally(), points, medals: { ...medals }, minutes: new Set(minutes) }); if (step !== undefined) this.match.ladder?.put(p, step); }
    const L = this.match.lock; if (L && from?.lock) { for (const [id, alive, x, y, z, yaw, pitch, health, gear, power] of from.bodies ?? []) { const p = this.match.get(id); if (!p) continue; if (!alive) p.alive = false; else Object.assign(p, { x, y, z, yaw, pitch, health, gear, power }); } this.match.events = this.match.events.filter((e) => e.type !== 'spawn' || this.match.get(e.who)?.alive); L.resume(from.lock); }
  }
  save(held: [string, number][]): Saved { const m = this.match, r = (v: number) => Math.round(v * 10) / 10; return { time: r(m.sheet(m.players[0]).seconds), clock: Number.isFinite(m.clock) ? r(m.clock) : -1, scores: m.scores, ...(m.lock ? { lock: m.lock.state(), bodies: bodiesOf(m.players) } : {}), skill: this.skill, held, ...(this.fresh ? { minds: m.players.filter((p) => p.bot && this.minds.has(p.id)).map((p): [number, number] => [p.id, this.minds.get(p.id)!.seed]) } : {}), all: m.players.map((p) => { const t = m.tally(p); return [p.id, p.kills, p.deaths, p.headshots, p.shotsFired, p.shotsHit, t.points, p.earned, p.bonus | (p.top ? 128 : 0), p.streak, t.medals, [...t.minutes], ...(m.ladder ? [m.ladder.step(p)] : [])] as SavedOne; }) }; }
  /** Someone who was playing when the last host left, and isn't on this device's line yet. A bot minds them, and what it does isn't theirs */
  expect(id: number) { this.unplug(id, true); }
  private brain(p: Player) { const M = this.minds.get(p.id); return M ? new Bot(p, this.match, this.nav, M.skill, Math.random, M.habit) : new Bot(p, this.match, this.nav, this.skill === 'easy' ? EASY : NORMAL); }
  seats(): Seat[] { return this.match.players.map((p) => ({ id: p.id, name: p.name, op: this.ops.get(p.id) ?? '', team: p.team, bot: p.bot, kit: plain(p.kit), n: this.host.kitOf(p) })); }
  facts(): Facts { return this.match.players.map((p) => [p.id, { kills: p.kills, deaths: p.deaths, headshots: p.headshots, shotsFired: p.shotsFired, shotsHit: p.shotsHit, points: this.match.tally(p).points }]); }
  sheet(id: number): MatchSheet | null { const p = this.match.get(id); return p ? this.match.sheet(p) : null; }
  has(id: number) { return !!this.match.get(id); }
  /** connect a player's device to their body */
  plug(id: number, send: (a: Uint8Array) => void, every?: () => number) { const p = this.match.get(id); if (p) { p.bot = false; this.host.join(p, send, every); } }
  /** their device is gone. A bot carries on in their place until they are back or someone else wants it */
  unplug(id: number, soon = false) { const p = this.match.get(id); if (!p) return; this.host.leave(p); if (!p.bot) this.left.set(id, structuredClone({ kills: p.kills, deaths: p.deaths, headshots: p.headshots, shotsFired: p.shotsFired, shotsHit: p.shotsHit, tally: this.match.tally(p) })); p.bot = true; /* one life a round: they are out of this one, whatever they carried is on the floor, and a bot has their place from the next */ if (!soon) this.sitOut(p); this.onSeats(); }
  /** Public matches: nobody's name stays on a body they have left. Somebody new has the place, from the next life on. `gone` is for good; otherwise back() still finds what was theirs */
  vacate(id: number, gone: boolean) {
    const p = this.match.get(id); if (!p?.bot || !this.fresh || (this.minds.has(id) && p.name === this.minds.get(id)!.name)) return; const M = { ...this.fresh(p.team), /* nothing new to load in the middle of a match */ kit: p.kit }; if (gone) this.left.delete(id); this.minds.set(id, M); Object.assign(p, { name: M.name, nextKit: M.kit, kills: 0, deaths: 0, headshots: 0, shotsFired: 0, shotsHit: 0, streak: 0, bonus: 0, earned: p.earned.map(() => 0) }); this.match.forget(p); this.ops.set(id, looksOf(M)); this.bots.set(id, this.brain(p));
    if (this.match.ladder) { p.alive = false; if (gone) this.match.ladder.late(p); else p.nextKit = this.match.ladder.kitFor(p); } if (!this.match.lock) { p.alive = false; p.respawn = 1.5 + Math.random() * 2; } this.onSeats();
  }
  /** the computer players in it */
  crew(): Mind[] { return this.match.players.filter((p) => p.bot && this.minds.has(p.id)).map((p) => ({ ...this.minds.get(p.id)!, name: p.name })); }
  /** a person came in with this name: whoever was using it gets another */
  rename(from: string, to: () => string) { for (const p of this.match.players) { const M = this.minds.get(p.id); if (p.bot && M && p.name.toLowerCase() === from.toLowerCase()) { p.name = to(); this.minds.set(p.id, { ...M, name: p.name }); } } }
  private sitOut(p: Player) { const L = this.match.lock; if (L && !L.calm) { p.alive = false; p.using = 0; } return !!L && L.stage !== 'ready'; }
  /** they are back, on the score they left: what the bot did in their place was not theirs */
  back(id: number, k: Kit, who?: { name: string; op: string }) { const p = this.match.get(id), was = this.left.get(id); if (!p) return; p.nextKit = this.match.ladder ? this.match.ladder.kitFor(p) : k; p.bot = false; this.minds.delete(id); if (who) { p.name = who.name; this.ops.set(id, who.op); } if (was) { const { tally, ...rest } = was; Object.assign(p, rest); Object.assign(this.match.tally(p), tally); this.left.delete(id); } }
  receive(id: number, a: Uint8Array) { const p = this.match.get(id); if (p) this.host.receive(p, a); }
  /** a loadout picked mid-match arrives with the next life */
  kitNext(id: number, k: Kit) { const p = this.match.get(id); if (p) p.nextKit = k; }

  /** Drop In: a newcomer takes over a bot, or an empty place. `held` are bodies kept for people who dropped out. -1 when everyone here is a person. */
  seat(n: Place, held: number[]): number {
    // a friend from their party already here: their team first, while it still has a computer player to give up
    const m = this.match, ffa = solo(this.rules.mode), mate = !ffa && n.pal ? m.players.find((q) => !q.bot && this.pals.get(q.id) === n.pal) : undefined, count = (t: number) => m.players.filter((p) => !p.bot && p.team === t).length, bots = m.players.filter((p) => p.bot).sort((a, b) => +held.includes(a.id) - +held.includes(b.id) || (mate ? +(b.team === mate.team) - +(a.team === mate.team) : 0) || (m.lock ? +a.alive - +b.alive : 0) || (ffa ? 0 : count(a.team) - count(b.team))); let p = bots[0];
    if (!p || (held.includes(p.id) && m.players.length < 8)) { if (m.players.length >= 8) return -1; const used = new Set(m.players.map((q) => q.team)); let team = 0; if (ffa) while (used.has(team)) team++; else team = mate && m.players.filter((q) => q.team === mate.team).length < 4 ? mate.team : m.players.filter((q) => q.team === 0).length > m.players.filter((q) => q.team === 1).length ? 1 : 0; p = m.add(n.name, team, false, n.kit ?? undefined); this.bots.set(p.id, this.brain(p)); }
    else { this.left.delete(p.id); Object.assign(p, { kills: 0, deaths: 0, headshots: 0, shotsFired: 0, shotsHit: 0, nextKit: n.kit }); m.forget(p); if (m.ladder) { p.alive = false; m.ladder.late(p); } if (!this.sitOut(p)) m.respawn(p); }
    this.minds.delete(p.id); p.name = n.name; p.bot = false; this.ops.set(p.id, n.op); if (n.pal) this.pals.set(p.id, n.pal); else this.pals.delete(p.id); this.onSeats(); return p.id;
  }
  tick() {
    if (this.over) return; const local = new Map<number, Command>(); for (const p of this.match.players) if (p.bot || !this.host.on(p) || this.host.away(p)) local.set(p.id, this.bots.get(p.id)!.command()); this.host.step(local);
    if (this.match.phase === 'over') { this.over = true; this.onOver(); }
  }
}
