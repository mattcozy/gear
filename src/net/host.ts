// Runs the one real match and tells everyone else about it. Pure rules: the same class runs in a player's browser, in a test, or on a server.
import type { GameEvent, Match } from '../sim/match';
import type { Command, Player } from '../sim/player';
import { TICK } from '../sim/tuning';
import { NET, PHASES, concerns, getInput, look, matters, putSnap, sumOf, type Item, type Pose } from './wire';

interface Queued { seq: number; c: Command; /** where they said this left them */ claim: null | { x: number; y: number; z: number; sum: number; fix: number } }
interface Seat { p: Player; send: (a: Uint8Array) => void; queue: Queued[]; /** newest command taken in, and newest one run */ got: number; ran: number; heard: number; credit: number; low: number[]; claim: Queued['claim']; fix: number; fixed: number; wasAlive: boolean; events: { n: number; e: GameEvent; tick: number }[]; packets: number; stats: { ran: number; late: number; fixes: number; dropped: number } }

export class NetHost {
  tick = 0; private seats = new Map<number, Seat>(); private past: Map<number, Pose>[] = []; private count = 0; private snaps = 0;
  private lives = new Map<number, number>();
  /** everything that happened this tick, for the host's own screen */
  events: GameEvent[] = [];
  constructor(readonly match: Match, readonly options: { /** judge shots by what the shooter saw */ rewind?: boolean; /** ticks */ most?: number } = {}) {
    if (options.rewind !== false) match.past = (viewer, q, seen) => (this.seats.has(viewer.id) ? this.seenAt(q, seen) : q);
  }
  /** a player on another device. `send` must not wait or retry: a late picture is worth nothing. */
  join(p: Player, send: (a: Uint8Array) => void) { this.seats.set(p.id, { p, send, queue: [], got: 0, ran: 0, heard: 0, credit: NET.credit, low: [], claim: null, fix: 1, fixed: 0, wasAlive: false, events: [], packets: 0, stats: { ran: 0, late: 0, fixes: 0, dropped: 0 } }); }
  leave(p: Player) { this.seats.delete(p.id); }
  stats(p: Player) { return this.seats.get(p.id)?.stats; }

  /** a packet from a player. Nothing in it is trusted: it holds only buttons, and a guess that is checked. */
  receive(p: Player, a: Uint8Array) {
    const s = this.seats.get(p.id), i = getInput(a); if (!s || !i || ++s.packets > 4) return; if (i.heard > s.heard && i.heard <= this.tick) { s.heard = i.heard; s.events = s.events.filter((e) => e.tick > i.heard); } s.fixed = i.fix;
    // a jump of more than two seconds is not a late packet
    if (i.seq > s.got + 120 && s.got > 0) return;
    i.commands.forEach((c, k) => { const back = i.commands.length - 1 - k, seq = i.seq - back; if (seq <= s.got) return; c.seq = seq; c.seen = Math.max(1, Math.min(this.tick, i.view - back)); s.queue.push({ seq, c, claim: back === 0 ? { ...i.at, sum: i.sum, fix: i.fix } : null }); s.got = seq; });
    if (s.queue.length > 30) { s.stats.dropped += s.queue.length - 30; s.queue.splice(0, s.queue.length - 30); }
  }

  private seenAt(q: Player, seen: number): Pose | null {
    const at = Math.max(this.tick - (this.options.most ?? NET.rewind), Math.min(this.tick, seen)), i = Math.floor(at), k = at - i, a = this.past[i % 64]?.get(q.id), b = this.past[(i + 1) % 64]?.get(q.id); if (!a) return { ...q, flags: 1, life: 0 }; if (i >= this.tick || !b || b.life !== a.life) return a.flags & 1 ? a : null;
    if (!(a.flags & 1)) return null; const m = (u: number, v: number) => u + (v - u) * k; return { ...a, x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), height: m(a.height, b.height) };
  }

  /** one tick of the match. `local` holds the commands of bots and of anyone playing on this device. */
  step(local: Map<number, Command>) {
    const all = new Map<number, Command | Command[]>(local);
    for (const [id, s] of this.seats) {
      s.packets = 0; s.credit = Math.min(NET.credit, s.credit + 1); let n = Math.min(1, s.queue.length); if (!s.queue.length && s.got) s.stats.late++;
      // if commands have been waiting for a whole second there is more delay than this connection needs: run one extra
      s.low.push(s.queue.length - n); if (s.low.length > 60) { s.low.shift(); if (Math.min(...s.low) > 0) { n++; s.low.length = 0; } } n = Math.min(n, Math.floor(s.credit)); s.credit -= n;
      const run = s.queue.splice(0, n); all.set(id, run.map((q) => q.c)); s.stats.ran += n;
      s.claim = null; if (run.length) { const last = run[run.length - 1]; s.ran = last.seq; s.claim = last.claim; }
    }
    const m = this.match; m.step(all); this.tick++; this.events = m.events; m.events = [];
    for (const e of this.events) { if (e.type === 'spawn') this.lives.set(e.who, (this.lives.get(e.who) ?? 0) + 1); const n = this.count++; for (const s of this.seats.values()) if (concerns(e, s.p.id)) s.events.push({ n, e, tick: this.tick }); }
    const now = new Map<number, Pose>(); for (const p of m.players) now.set(p.id, { id: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, height: p.height, flags: look(p), life: this.lives.get(p.id) ?? 0 }); this.past[this.tick % 64] = now;
    for (const s of this.seats.values()) {
      const p = s.p, c = s.claim;
      if (p.alive !== s.wasAlive) { s.wasAlive = p.alive; this.correct(s); }
      else if (c && c.fix === s.fix && (Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > 0.03 || c.sum !== sumOf(p))) this.correct(s);
    }
    if (this.tick % NET.every === 0) this.tell([...now.values()]);
  }
  private correct(s: Seat) { s.fix = (s.fix % 255) + 1; s.stats.fixes++; }

  private tell(poses: Pose[]) {
    const m = this.match, moving: Item[] = [...m.rounds.map((r) => ({ id: r.id, kind: 'Virtual Bucker', who: r.who, x: r.x, y: r.y, z: r.z })), ...m.things.filter((t) => t.stuck < 0).map((t) => ({ id: t.id, kind: t.kind, who: t.who, x: t.x, y: t.y, z: t.z }))], still: Item[] | null = this.snaps++ % 8 ? null : [...m.things.filter((t) => t.stuck >= 0).map((t) => ({ id: t.id, kind: t.kind, who: t.who, x: t.x, y: t.y, z: t.z })), ...m.drops.map((d) => ({ id: d.id, kind: 'ammo', who: 0, x: d.x, y: d.y, z: d.z }))];
    for (const s of this.seats.values()) {
      s.events = s.events.filter((e) => this.tick - e.tick < (matters(e.e) ? 240 : NET.every * 2));
      const left: number[] = []; s.send(putSnap({ tick: this.tick, seq: s.ran, health: s.p.health, clock: m.clock, phase: PHASES.indexOf(m.phase), scores: m.scores, poses: poses.filter((p) => p.id !== s.p.id), moving, still, from: 0, events: s.events.map((e) => [e.n, e.e]) }, s.fixed === s.fix ? null : { id: s.fix, p: s.p }, left)); for (const e of s.events) if (left.includes(e.n)) e.tick = this.tick + 1;
    }
  }
}
export const seconds = (ticks: number) => ticks * TICK;
