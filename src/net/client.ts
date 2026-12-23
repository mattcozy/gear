// One player's side of an online match. You move at once on your own device; everyone else is drawn a moment in the past, where their packets say they were.
import { Match, type GameEvent, type Rules } from '../sim/match';
import type { GameMap } from '../sim/maps';
import { wrap } from '../sim/solid';
import type { Command, Player } from '../sim/player';
import type { Kit } from '../sim/kit';
import { NET, PHASES, getSnap, putInput, rounded, sumOf, type Item, type Pose } from './wire';

export interface Person { id: number; name: string; team: number; bot: boolean; kit: Kit }
export class NetClient {
  readonly match: Match; readonly me: Player;
  /** this device's own clock, in ticks */
  tick = 0; private seq = 0; private waiting: { seq: number; c: Command; /** for the packet: where it left you */ }[] = []; private snaps: { tick: number; poses: Map<number, Pose> }[] = []; private late: number[] = []; private delay = -1; private heard = 0; private fix = 0; private had = new Set<number>();
  /** the host's tick on your screen */
  view = 0; items: Item[] = []; private still: Item[] = [];
  /** what is left of the last correction, blended away over a tenth of a second */
  slip = { x: 0, y: 0, z: 0 };
  /** true while there is nothing newer to draw */
  starved = false; onFix: (jump: number, life: boolean) => void = () => {};
  constructor(map: GameMap, rules: Rules, people: Person[], me: number, private send: (a: Uint8Array) => void) {
    this.match = new Match(map, Math.random, rules); this.match.echo = true; for (const q of people) { const p = this.match.add(q.name, q.team, q.bot, q.kit); p.id = q.id; p.alive = false; } this.me = this.match.get(me)!; this.match.events = [];
  }

  /** start a tick: move everyone else to where they are drawn now */
  frame() { this.tick++; this.look(); }
  /** press the buttons for one tick. Returns what you should hear and see at once. */
  press(raw: Command): GameEvent[] {
    const c = rounded(raw), m = this.match; this.seq++; this.waiting.push({ seq: this.seq, c }); if (this.waiting.length > 120) this.waiting.shift();
    m.time = this.view / 60; m.drive(this.me, c); m.things = []; m.rounds = []; const mine = m.events; m.events = []; for (const k of ['x', 'y', 'z'] as const) this.slip[k] *= 0.75;
    if (this.seq % NET.every === 0) this.send(putInput({ seq: this.seq, heard: this.heard, fix: this.fix, view: this.view, at: this.me, sum: sumOf(this.me), commands: this.waiting.slice(-(NET.every + NET.repeat)).map((w) => w.c) }));
    return mine;
  }

  /** a packet from the host. Returns what just happened. */
  receive(a: Uint8Array): GameEvent[] {
    const s = getSnap(a); if (!s) return []; const news: GameEvent[] = [];
    for (const [n, e] of s.events) if (!this.had.has(n)) { this.had.add(n); news.push(e); } if (this.had.size > 4000) this.had = new Set([...this.had].slice(-2000));
    this.late.push(this.tick - s.tick); if (this.late.length > 90) this.late.shift(); const at = this.snaps.findIndex((x) => x.tick >= s.tick); if (at < 0) this.snaps.push({ tick: s.tick, poses: new Map(s.poses.map((p) => [p.id, p])) }); else if (this.snaps[at].tick !== s.tick) this.snaps.splice(at, 0, { tick: s.tick, poses: new Map(s.poses.map((p) => [p.id, p])) }); if (this.snaps.length > 40) this.snaps.shift(); if (s.tick <= this.heard) return news;
    this.heard = s.tick; const m = this.match; m.phase = PHASES[s.phase] ?? 'live'; m.clock = s.clock; m.scores = s.scores; if (s.still) this.still = s.still; this.items = [...s.moving, ...this.still]; if (this.me.alive) { if (s.health < this.me.health) this.me.sinceHurt = 0; this.me.health = s.health; }
    if (s.fix && s.fix.id !== this.fix) this.putRight(s.fix.id, s.fix.put, s.seq);
    return news;
  }
  /** take the host's word for where you were, then press every button since then again */
  private putRight(id: number, put: (p: Player) => void, seq: number) {
    const p = this.me, was = { x: p.x, y: p.y, z: p.z }, alive = p.alive; this.fix = id; put(p); const m = this.match, events = m.events; for (const w of this.waiting) if (w.seq > seq) m.drive(p, w.c); m.things = []; m.rounds = []; m.events = events; const jump = Math.hypot(was.x - p.x, was.y - p.y, was.z - p.z), life = alive !== p.alive;
    if (!life && jump < 3) { this.slip.x += was.x - p.x; this.slip.y += was.y - p.y; this.slip.z += was.z - p.z; } this.onFix(jump, life);
  }

  /** put everyone else where they were at the moment on your screen */
  private look() {
    if (!this.snaps.length) return; const L = [...this.late].sort((a, b) => a - b), want = L[Math.floor((L.length - 1) * 0.97)] + NET.every;
    // glide to a new delay instead of jumping, a little faster when running dry
    this.delay = this.delay === -1 && this.late.length < 5 ? -1 : this.delay === -1 ? want : this.delay + Math.max(-0.03, Math.min(0.12, want - this.delay)); this.view = Math.max(this.view, this.tick - (this.delay === -1 ? want : this.delay));
    let i = this.snaps.length - 1; while (i > 0 && this.snaps[i].tick > this.view) i--; const a = this.snaps[i], b = this.snaps[i + 1]; this.starved = !b && this.view > a.tick + 0.01; if (this.starved) this.view = Math.min(this.view, a.tick + 6);
    for (const q of this.match.players) {
      if (q === this.me) continue; const A = a.poses.get(q.id), B = b?.poses.get(q.id); if (!A) { q.alive = false; continue; } const same = B && B.life === A.life && A.flags & 1, k = same ? Math.max(0, Math.min(1, (this.view - a.tick) / (b.tick - a.tick))) : 0, T = same ? B : A, x = A.x + (T.x - A.x) * k, y = A.y + (T.y - A.y) * k, z = A.z + (T.z - A.z) * k; const dt = same ? (b.tick - a.tick) / 60 : 1;
      q.vx = (T.x - A.x) / dt; q.vy = (T.y - A.y) / dt; q.vz = (T.z - A.z) / dt; q.x = x; q.y = y; q.z = z; q.yaw = A.yaw + wrap(T.yaw - A.yaw) * k; q.pitch = A.pitch + (T.pitch - A.pitch) * k; q.height = A.height + (T.height - A.height) * k; const f = A.flags; q.alive = !!(f & 1); q.grounded = !!(f & 2); q.crouching = !!(f & 4); q.sprinting = !!(f & 8); q.protection = f & 8192 ? 0.5 : 0;
    }
  }
}
