// The match: who is alive, who hit whom, who spawns where. No graphics and no input devices in here.
import { HEALTH, MOVE, TICK } from './tuning';
import { Space, type Vec3 } from './solid';
import { aimOf, eyeOf, forwardOf, idle, kick, makePlayer, spawn, spreadOf, stepPlayer, tryFire, type Command, type MoveEvent, type Player } from './player';
import { AMX27, PISTOL, damageAt, type Weapon } from './weapons';
import type { GameMap } from './dockyard';

export type GameEvent =
  | { type: 'move'; who: number; what: MoveEvent; speed: number }
  | { type: 'shot'; who: number; from: Vec3; to: Vec3; normal: Vec3; hit: 'world' | 'player' | 'target' | 'sky' }
  | { type: 'hurt'; who: number; by: number; amount: number; from: Vec3 }
  | { type: 'hit'; by: number; head: boolean; kill: boolean; target: boolean; distance: number }
  | { type: 'kill'; who: number; by: number; head: boolean; weapon: string; dir: Vec3; at: Vec3 }
  | { type: 'spawn'; who: number }
  | { type: 'target'; index: number; up: boolean }
  | { type: 'phase'; phase: Phase };

export type Phase = 'warmup' | 'live' | 'over';
export interface Rules { mode: 'tdm' | 'practice'; limit: number; seconds: number; warmup: number }
export const TDM: Rules = { mode: 'tdm', limit: 75, seconds: 600, warmup: 5 };
export const PRACTICE: Rules = { mode: 'practice', limit: Infinity, seconds: Infinity, warmup: 0 };

export interface Target { x: number; y: number; z: number; yaw: number; health: number; down: number }

export class Match {
  readonly space: Space;
  readonly players: Player[] = [];
  readonly targets: Target[] = [];
  time = 0;
  events: GameEvent[] = [];
  phase: Phase;
  /** seconds left in the current phase */
  clock: number;
  scores: [number, number] = [0, 0];
  constructor(readonly map: GameMap, private random: () => number = Math.random, readonly rules: Rules = PRACTICE) { this.space = new Space(map.solids); this.phase = rules.warmup > 0 ? 'warmup' : 'live'; this.clock = rules.warmup || rules.seconds; }
  /** team that won, or -1 for a draw */
  get winner(): number { const [a, b] = this.scores; return a === b ? -1 : a > b ? 0 : 1; }

  add(name: string, team: number, bot: boolean, carry: Weapon[] = [AMX27, PISTOL]): Player {
    const p = makePlayer(this.players.reduce((m, q) => Math.max(m, q.id), -1) + 1, name, team, bot, carry); this.players.push(p); this.respawn(p); return p;
  }
  remove(p: Player) { const i = this.players.indexOf(p); if (i >= 0) this.players.splice(i, 1); }
  get(id: number) { return this.players.find((p) => p.id === id); }
  setTargets(on: boolean) { this.targets.length = 0; if (on) for (const t of this.map.targets) this.targets.push({ ...t, health: 100, down: 0 }); }

  respawn(p: Player) { const s = this.pickSpawn(p); spawn(p, s.x, s.y, s.z, s.yaw); this.events.push({ type: 'spawn', who: p.id }); }

  /** Away from enemies and out of their sight, close to teammates, with a little chance. First spawns use your team's side. */
  pickSpawn(p: Player) {
    const foes = this.players.filter((q) => q !== p && q.alive && q.team !== p.team), friends = this.players.filter((q) => q !== p && q.alive && q.team === p.team);
    let best = this.map.spawns[0], score = -Infinity;
    for (const s of this.map.spawns) {
      let v = this.random() * 5; const eye = { x: s.x, y: s.y + MOVE.eye, z: s.z };
      if (this.time < 1) v += (p.team === 0 ? -s.x : s.x) * 2;
      for (const f of foes) {
        const d = Math.hypot(f.x - s.x, f.z - s.z);
        if (d < 12) v -= (12 - d) * 5;
        v += Math.min(d, 30) * 0.35;
        if (d < 40 && this.space.clear(eye, eyeOf(f))) v -= 30;
      }
      for (const f of friends) { const d = Math.hypot(f.x - s.x, f.z - s.z); v -= Math.min(d, 30) * 0.3; if (d < 1.5) v -= 60; }
      if (v > score) { score = v; best = s; }
    }
    return best;
  }

  step(commands: Map<number, Command>) {
    this.time += TICK; if (this.phase === 'over') return; this.clock -= TICK;
    if (this.phase === 'warmup' && this.clock <= 0) { this.phase = 'live'; this.clock = this.rules.seconds; this.events.push({ type: 'phase', phase: 'live' }); }
    const frozen = this.phase === 'warmup';
    for (const p of this.players) {
      if (!p.alive) { p.respawn -= TICK; if (p.respawn <= 0) this.respawn(p); continue; }
      let c = commands.get(p.id) ?? idle(p.yaw, p.pitch);
      if (frozen) { c = { ...idle(c.yaw, c.pitch), aim: c.aim, swap: c.swap }; p.protection = HEALTH.protection; }
      stepPlayer(p, c, this.space, TICK, (what) => this.events.push({ type: 'move', who: p.id, what, speed: Math.hypot(p.vx, p.vz) }));
      if (tryFire(p, c)) this.shoot(p, c.assisted);
    }
    this.targets.forEach((t, index) => { if (t.down > 0 && (t.down -= TICK) <= 0) { t.health = 100; this.events.push({ type: 'target', index, up: true }); } });
    if (this.phase === 'live' && (this.clock <= 0 || Math.max(...this.scores) >= this.rules.limit)) { this.phase = 'over'; this.clock = 0; this.events.push({ type: 'phase', phase: 'over' }); }
  }

  private shoot(p: Player, assisted: boolean) {
    const w = p.weapon, a = aimOf(p), s = spreadOf(p), r = Math.sqrt(this.random()) * s, th = this.random() * Math.PI * 2;
    const from = eyeOf(p), dir = forwardOf(a.yaw + (Math.cos(th) * r) / Math.max(0.2, Math.cos(a.pitch)), a.pitch + Math.sin(th) * r);
    kick(p); if (!w.silenced) p.pinged = this.time;
    const wall = this.space.ray(from, dir); let t = Math.min(wall.t, 150), victim: Player | null = null, target = -1, head = false;
    for (const q of this.players) { if (q === p || !q.alive || q.team === p.team) continue; const h = hitPlayer(from, dir, q); if (h && h.t < t) { t = h.t; victim = q; head = h.head; } }
    this.targets.forEach((q, i) => { if (q.down > 0) return; const h = hitTarget(from, dir, q); if (h && h.t < t) { t = h.t; victim = null; target = i; head = h.head; } });
    if (assisted) head = false; if (victim || target >= 0) p.shotsHit++;
    const to = { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, amount = damageAt(w, t, head);
    this.events.push({ type: 'shot', who: p.id, from, to, normal: wall.normal, hit: victim ? 'player' : target >= 0 ? 'target' : wall.t < 150 ? 'world' : 'sky' });
    if (victim) this.damage(victim, p, amount, head, dir, to, t);
    else if (target >= 0) {
      const q = this.targets[target]; q.health -= amount; const kill = q.health <= 0.01; if (kill) { q.down = 3; this.events.push({ type: 'target', index: target, up: false }); }
      this.events.push({ type: 'hit', by: p.id, head, kill, target: true, distance: t });
    }
  }

  private damage(q: Player, by: Player, amount: number, head: boolean, dir: Vec3, at: Vec3, distance: number) {
    if (q.protection > 0) return;
    q.health -= amount; q.sinceHurt = 0; const kill = q.health <= 0.01;
    this.events.push({ type: 'hurt', who: q.id, by: by.id, amount, from: eyeOf(by) }, { type: 'hit', by: by.id, head, kill, target: false, distance });
    if (!kill) return;
    q.health = 0; q.alive = false; q.respawn = HEALTH.respawn; q.deaths++; by.kills++; if (head) by.headshots++; if (this.phase === 'live') this.scores[by.team]++;
    this.events.push({ type: 'kill', who: q.id, by: by.id, head, weapon: by.weapon.name, dir, at });
  }
}

/** body is an upright cylinder, head is a ball on top */
export function hitPlayer(o: Vec3, d: Vec3, p: Player): { t: number; head: boolean } | null {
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
