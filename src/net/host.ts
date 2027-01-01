// Runs the one real match and tells everyone else about it. Pure rules: the same class runs in a player's browser, in a test, or on a server.
import type { GameEvent, Match } from '../sim/match';
import type { Command, Player } from '../sim/player';
import { TICK } from '../sim/tuning';
import { wrap } from '../sim/solid';
import type { Kit } from '../sim/kit';
import { packParts } from '../sim/parts';
import { lockNow, gearOut, GUNS, NET, PAINTS, PHASES, concerns, getInput, look, matters, putSnap, sumOf, type Item, type Pose } from './wire';

interface Queued { seq: number; c: Command; /** where they said this left them */ claim: null | { x: number; y: number; z: number; sum: number; fix: number } }
interface Seat { p: Player; /** when they last did anything, and where they last looked */ busy: number; look: number; born: number; /** ticks between pictures. It changes when their line does */ every: () => number; /** ticks since they were last heard */ quiet: number; send: (a: Uint8Array) => void; queue: Queued[]; /** newest command taken in, and newest one run */ got: number; ran: number; heard: number; credit: number; low: number[]; /** ticks until it may hurry again */ rest: number; claim: Queued['claim']; fix: number; fixed: number; wasAlive: boolean; /** the step their screen was last told of */ rung: number; stilled: number; events: { n: number; e: GameEvent; /** when it happened */ at: number; /** first picture that holds it */ tick: number }[]; packets: number; stats: { ran: number; late: number; fixes: number; dropped: number } }

export class NetHost {
  tick = 0; private seats = new Map<number, Seat>(); private past: Map<number, Pose>[] = []; private count = 0; private snaps = 0;
  private lives = new Map<number, number>(); private kits = new Map<number, { kit: Kit; n: number }>();
  /** someone's loadout changed: tell everyone before they see it */
  onKit: (p: Player, n: number) => void = () => {};
  /** everything that happened this tick, for the host's own screen */
  events: GameEvent[] = [];
  constructor(readonly match: Match, readonly options: { /** judge shots by what the shooter saw */ rewind?: boolean; /** ticks */ most?: number } = {}) {
    if (options.rewind !== false) match.past = (viewer, q, seen) => (this.seats.has(viewer.id) ? this.seenAt(q, seen) : q);
  }
  /** a player on another device. `send` must not wait or retry: a late picture is worth nothing. */
  join(p: Player, send: (a: Uint8Array) => void, every: () => number = () => NET.every) { this.seats.set(p.id, { p, busy: this.tick, look: 0, born: 0, every, quiet: 0, send, queue: [], got: 0, ran: 0, heard: 0, credit: NET.credit, low: [], rest: 0, claim: null, fix: 1, fixed: 0, wasAlive: false, rung: 0, stilled: -1, events: [], packets: NET.burst, stats: { ran: 0, late: 0, fixes: 0, dropped: 0 } }); }
  /** seconds since they last touched anything. Being put at a spawn turns their view, and that isn't them */
  idle(p: Player) { const s = this.seats.get(p.id); return s ? (this.tick - s.busy) / 60 : 0; }
  /** one life a round: being out of it, or held at the start, isn't standing about */ private excused(p: Player) { const L = this.match.lock; return !!L && (!p.alive || L.calm); }
  on(p: Player) { return this.seats.has(p.id); }
  leave(p: Player) { this.seats.delete(p.id); }
  /** has this player gone silent for long enough that a bot should step in? */
  away(p: Player) { const s = this.seats.get(p.id); return !!s && s.got > 0 && s.quiet > NET.quiet; }
  kitOf(p: Player) { /* a step on the ladder is a loadout everyone already has */ if (this.match.ladder) return this.match.ladder.step(p); let k = this.kits.get(p.id); if (!k || k.kit !== p.kit) { this.kits.set(p.id, (k = { kit: p.kit, n: ((k?.n ?? 0) + 1) % 256 })); this.onKit(p, k.n); } return k.n; }
  stats(p: Player) { return this.seats.get(p.id)?.stats; }

  /** a packet from a player. Nothing in it is trusted: it holds only buttons, and a guess that is checked. */
  receive(p: Player, a: Uint8Array) {
    const s = this.seats.get(p.id), i = getInput(a); if (!s || !i || s.packets <= 0) return; s.packets--; s.quiet = 0; if (i.heard > s.heard && i.heard <= this.tick) { s.heard = i.heard; s.events = s.events.filter((e) => e.tick > i.heard); } s.fixed = i.fix;
    // A jump of more than two seconds is somebody whose line went quiet, or who was in before this match began to run. Pick them up from here: refusing them would leave them standing still for good
    if (i.seq > s.got + 120 && s.got > 0) { s.queue.length = 0; s.got = Math.max(s.got, i.seq - i.commands.length); s.low.length = 0; this.correct(s); }
    i.commands.forEach((c, k) => { const back = i.commands.length - 1 - k, seq = i.seq - back; if (seq <= s.got) return; c.seq = seq; c.seen = Math.max(1, Math.min(this.tick, i.view - back)); s.queue.push({ seq, c, claim: back === 0 ? { ...i.at, sum: i.sum, fix: i.fix } : null }); s.got = seq; });
    const c = i.commands.at(-1); if (c) { const { yaw, pitch, assisted: _, seq: _s, seen: _n, ...keys } = c, at = yaw + pitch * 10; if (p.alive && !s.born) s.born = this.tick; else if (!p.alive) s.born = 0; if (Object.values(keys).some(Boolean) || (at !== s.look && s.born && this.tick - s.born > 90)) s.busy = this.tick; s.look = at; }
    if (s.queue.length > 30) { s.stats.dropped += s.queue.length - 30; s.queue.splice(0, s.queue.length - 30); }
  }

  private seenAt(q: Player, seen: number): Pose | null {
    const at = Math.max(this.tick - (this.options.most ?? NET.rewind), Math.min(this.tick, seen)), i = Math.floor(at), k = at - i, a = this.past[i % 64]?.get(q.id), b = this.past[(i + 1) % 64]?.get(q.id); if (!a) return { ...q, flags: 1, life: 0, kit: 0, gear: [0, 0] }; if (i >= this.tick || !b || b.life !== a.life) return a.flags & 1 ? a : null;
    if (!(a.flags & 1)) return null; const m = (u: number, v: number) => u + (v - u) * k; return { ...a, x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), height: m(a.height, b.height) };
  }

  /** one tick of the match. `local` holds the commands of bots and of anyone playing on this device. */
  step(local: Map<number, Command>) {
    const all = new Map<number, Command | Command[]>(local);
    for (const [id, s] of this.seats) {
      /* a page that stood still gets everything that came meanwhile at once, and losing half of that would pull people back */ s.packets = Math.min(NET.burst, s.packets + 3); s.quiet++; if (this.excused(s.p)) s.busy = Math.min(this.tick, s.busy + 1); s.credit = Math.min(NET.credit, s.credit + 1); let n = Math.min(1, s.queue.length); if (!s.queue.length && s.got) s.stats.late++;
      // Buttons that have been waiting all of the last half second are more delay than this line needs. One spare goes now and then; a pile, left by a page that stood still, goes at up to double speed
      s.low.push(s.queue.length - n); if (s.low.length > 30) s.low.shift(); const spare = s.low.length < 30 ? 0 : Math.min(...s.low), pile = s.low.length < 8 ? 0 : Math.min(...s.low.slice(-8)); s.rest--; if (s.queue.length > n && ((pile > 3 && s.rest <= 0) || (spare > 0 && s.rest <= -30))) { n++; s.rest = pile > 8 ? 1 : 2; s.low = s.low.map((v) => v - 1); } /* More waiting than anyone may ever catch up on: buttons from before the match ran, or from time this page lost. Let the oldest go and put them right once, instead of leaving them late for the whole match */
      if (spare > 4 && s.credit < 2) { s.stats.dropped += spare; s.queue.splice(0, spare); s.low.length = 0; this.correct(s); }
      n = Math.min(n, Math.floor(s.credit)); s.credit -= n;
      const run = s.queue.splice(0, n); if (run.length || !this.away(s.p)) all.set(id, run.map((q) => q.c)); s.stats.ran += n;
      s.claim = null; if (run.length) { const last = run[run.length - 1]; s.ran = last.seq; s.claim = last.claim; }
    }
    const m = this.match; m.step(all); this.tick++; this.events = m.events; m.events = [];
    for (const e of this.events) { if (e.type === 'spawn') this.lives.set(e.who, (this.lives.get(e.who) ?? 0) + 1); const n = this.count++; for (const s of this.seats.values()) if (concerns(e, s.p.id) && !(e.type === 'decoy' && m.get(e.who)?.team === s.p.team)) s.events.push({ n, e, at: this.tick, tick: this.tick }); }
    const now = new Map<number, Pose>(); for (const p of m.players) now.set(p.id, { id: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, height: p.height, flags: look(p), gear: gearOut(p), kit: this.kitOf(p), life: this.lives.get(p.id) ?? 0 }); this.past[this.tick % 64] = now;
    for (const s of this.seats.values()) {
      const p = s.p, c = s.claim, up = this.match.ladder?.step(p) ?? this.match.upgrade?.mark(p) ?? 0;
      if (p.alive !== s.wasAlive || up !== s.rung) { s.rung = up; s.wasAlive = p.alive; this.correct(s); }
      else if (c && c.fix === s.fix && (Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > 0.03 || c.sum !== sumOf(p))) this.correct(s);
    }
    this.tell([...now.values()]);
  }
  private correct(s: Seat) { s.fix = (s.fix % 255) + 1; s.stats.fixes++; }

  private tell(poses: Pose[]) {
    if (this.tick % 16 === 0 || this.events.some((e) => e.type === 'smoke')) this.snaps++; const due = [...this.seats.values()].filter((s) => this.tick % s.every() === 0); if (!due.length) return;
    const m = this.match, turn = (v: number) => Math.round((v / Math.PI) * 127), moving: Item[] = [...m.rounds.map((r) => ({ id: r.id, kind: r.rocket ? 'rocket' : 'round', who: r.who, x: r.x, y: r.y, z: r.z, a: 0, b: 0 })), ...m.things.filter((t) => t.stuck < 0).map((t) => ({ id: t.id, kind: t.kind, who: t.who, x: t.x, y: t.y, z: t.z, a: turn(t.yaw), b: turn(t.pitch) })), ...m.cans.map((c) => ({ id: c.id, kind: 'foamcan', who: c.who, x: c.x, y: c.y, z: c.z, a: turn(wrap(c.yaw)), b: 0 })), ...m.strikes.list.map((s) => ({ id: s.id, kind: s.kind, who: s.who, x: s.x, y: s.y, z: s.z, a: turn(wrap(s.yaw)), b: turn(s.pitch) })), ...m.plates.map((P) => ({ id: P.id, kind: 'magplate', who: P.who, x: P.x, y: P.y, z: P.z, a: turn(wrap(P.yaw)), b: Math.min(255, Math.round(P.age * 10)) }))], still: Item[] = [...m.things.filter((t) => t.stuck >= 0).map((t) => ({ id: t.id, kind: t.kind, who: t.who, x: t.x, y: t.y, z: t.z, a: turn(t.yaw), b: /* how long smoke has stood, in twentieths of a second */ t.kind === 'smoke' ? Math.min(255, Math.round(t.stuck * 20)) : turn(t.pitch) })), ...m.drops.map((d) => ({ id: d.id, kind: 'ammo', who: packParts(d.parts), x: d.x, y: d.y, z: d.z, a: GUNS.indexOf(d.weapon), b: PAINTS.indexOf(d.camo as never) }))];
    const doubles = m.doubles.map((d) => ({ id: d.id, who: d.who, x: d.body.x, y: d.body.y, z: d.body.z, yaw: d.body.yaw, health: d.health, age: d.age }));
    for (const s of due) {
      const full = s.stilled !== this.snaps; s.stilled = this.snaps; s.events = s.events.filter((e) => this.tick - e.at < (matters(e.e) ? 240 : s.every() * 2));
      const left: number[] = []; s.send(putSnap({ tick: this.tick, seq: s.ran, health: s.p.health, blind: Math.max(0, s.p.blind), slowed: Math.max(0, s.p.slowed), drag: Math.max(0, s.p.drag), streak: s.p.streak, earned: s.p.earned.reduce((n, v, i) => n | Math.min(3, v) << (i * 2), 0), bonus: s.p.bonus | (s.p.top ? 128 : 0), clock: m.clock, phase: PHASES.indexOf(m.phase), scores: m.scores, lock: m.lock && lockNow(m.lock, m.players), won: m.ladder ? m.ladder.won : null, poses: poses.filter((p) => p.id !== s.p.id), out: { mine: s.p.active > 0, own: gearOut(s.p), doubles, foams: m.foams }, moving, still: full ? still : null, events: s.events.map((e) => [e.n, this.tick - e.at, e.e]) }, s.fixed === s.fix ? null : { id: s.fix, kit: this.kitOf(s.p), p: s.p }, left)); for (const e of s.events) if (left.includes(e.n)) e.tick = this.tick + 1;
    }
  }
}
export const seconds = (ticks: number) => ticks * TICK;
