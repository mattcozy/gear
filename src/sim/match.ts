// The match: who is alive, who hit whom, who spawns where. No graphics and no input devices in here.
import { HEALTH, MOVE, TICK } from './tuning';
import { Space, type Vec3 } from './solid';
import { wrap } from './solid';
import { aimOf, eyeOf, forwardOf, idle, kick, makePlayer, spawn, spreadOf, stepPlayer, tryFire, type Command, type MoveEvent, type Player } from './player';
import { AMX27, KNIFE, PISTOL, damageAt, type Weapon } from './weapons';
import type { GameMap } from './dockyard';

export type GameEvent =
  | { type: 'move'; who: number; what: MoveEvent; speed: number }
  | { type: 'shot'; who: number; from: Vec3; impacts: Impact[] }
  | { type: 'round'; who: number; from: Vec3 }
  | { type: 'bounce'; at: Vec3; speed: number }
  | { type: 'boom'; at: Vec3 }
  | { type: 'pickup'; who: number }
  | { type: 'hurt'; who: number; by: number; amount: number; from: Vec3 }
  | { type: 'hit'; by: number; head: boolean; kill: boolean; target: boolean; distance: number }
  | { type: 'kill'; who: number; by: number; head: boolean; weapon: string; dir: Vec3; at: Vec3 }
  | { type: 'spawn'; who: number }
  | { type: 'target'; index: number; up: boolean }
  | { type: 'phase'; phase: Phase };

/** where one bullet or pellet ended up */
export interface Impact { to: Vec3; normal: Vec3; hit: 'world' | 'player' | 'target' | 'sky'; kind: string }
/** a launcher round in flight */
export interface Round { id: number; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; bounces: number }
/** ammo left by someone who died */
export interface Drop { id: number; x: number; y: number; z: number; weapon: string; camo: string; age: number }
export const DROP_LIFE = 20;

export type Phase = 'warmup' | 'live' | 'over';
export interface Rules { mode: 'tdm' | 'practice'; limit: number; seconds: number; warmup: number }
export const TDM: Rules = { mode: 'tdm', limit: 75, seconds: 600, warmup: 5 };
export const PRACTICE: Rules = { mode: 'practice', limit: Infinity, seconds: Infinity, warmup: 0 };

export interface Target { x: number; y: number; z: number; yaw: number; health: number; down: number }

export class Match {
  readonly space: Space;
  readonly players: Player[] = [];
  readonly targets: Target[] = [];
  rounds: Round[] = [];
  drops: Drop[] = [];
  private nextId = 1;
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
    const p = makePlayer(this.players.reduce((m, q) => Math.max(m, q.id), -1) + 1, name, team, bot, carry); if (this.rules.mode === 'practice') p.spare = p.spare.map(() => Infinity); this.players.push(p); this.respawn(p); return p;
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
      if (p.knife > 0) this.stab(p);
      if (tryFire(p, c)) p.weapon.blast ? this.launch(p) : this.shoot(p, c.assisted);
    }
    this.flyRounds(); this.gather();
    this.targets.forEach((t, index) => { if (t.down > 0 && (t.down -= TICK) <= 0) { t.health = 100; this.events.push({ type: 'target', index, up: true }); } });
    if (this.phase === 'live' && (this.clock <= 0 || Math.max(...this.scores) >= this.rules.limit)) { this.phase = 'over'; this.clock = 0; this.events.push({ type: 'phase', phase: 'over' }); }
  }

  private shoot(p: Player, assisted: boolean) {
    const w = p.weapon, a = aimOf(p), s = spreadOf(p), from = eyeOf(p), impacts: Impact[] = [], hurt = new Map<Player, { amount: number; head: boolean; dir: Vec3; at: Vec3; t: number }>(), plates = new Map<number, { amount: number; head: boolean; t: number }>();
    for (let n = w.pellets ?? 1; n > 0; n--) {
      const r = Math.sqrt(this.random()) * s, th = this.random() * Math.PI * 2, dir = forwardOf(a.yaw + (Math.cos(th) * r) / Math.max(0.2, Math.cos(a.pitch)), a.pitch + Math.sin(th) * r);
      const wall = this.space.ray(from, dir); let t = Math.min(wall.t, 150), victim: Player | null = null, target = -1, head = false;
      for (const q of this.players) { if (q === p || !q.alive || q.team === p.team) continue; const h = hitPlayer(from, dir, q); if (h && h.t < t) { t = h.t; victim = q; head = h.head; } }
      this.targets.forEach((q, i) => { if (q.down > 0) return; const h = hitTarget(from, dir, q); if (h && h.t < t) { t = h.t; victim = null; target = i; head = h.head; } });
      if (assisted) head = false;
      const to = { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, amount = damageAt(w, t, head), v = victim as Player | null;
      impacts.push({ to, normal: wall.normal, hit: v ? 'player' : target >= 0 ? 'target' : wall.t < 150 ? 'world' : 'sky', kind: wall.solid?.kind ?? 'ground' });
      if (v) { const h = hurt.get(v); if (h) { h.amount += amount; h.head ||= head; } else hurt.set(v, { amount, head, dir, at: to, t }); }
      else if (target >= 0) { const h = plates.get(target); if (h) { h.amount += amount; h.head ||= head; } else plates.set(target, { amount, head, t }); }
    }
    kick(p); if (!w.silenced) p.pinged = this.time; if (hurt.size || plates.size) p.shotsHit++;
    this.events.push({ type: 'shot', who: p.id, from, impacts });
    for (const [q, h] of hurt) this.damage(q, p, h.amount, h.head, h.dir, h.at, h.t, w.name);
    for (const [i, h] of plates) this.dent(i, p, h.amount, h.head, h.t);
  }
  private dent(index: number, by: Player, amount: number, head: boolean, distance: number) {
    const q = this.targets[index]; q.health -= amount; const kill = q.health <= 0.01; if (kill) { q.down = 3; this.events.push({ type: 'target', index, up: false }); }
    this.events.push({ type: 'hit', by: by.id, head, kill, target: true, distance });
  }

  /* ---------- launcher ---------- */
  private launch(p: Player) {
    const a = aimOf(p), s = spreadOf(p), d = forwardOf(a.yaw + (this.random() - 0.5) * s, a.pitch + 0.035 + (this.random() - 0.5) * s), e = eyeOf(p), v = p.weapon.blast!.speed, c = Math.cos(a.yaw), sn = Math.sin(a.yaw);
    // starts beside your head, but never through a wall you are hugging
    let from = { x: e.x + d.x * 0.5 + c * 0.1, y: e.y + d.y * 0.5 - 0.08, z: e.z + d.z * 0.5 - sn * 0.1 }; if (!this.space.clear(e, from)) from = { ...e };
    kick(p); p.pinged = this.time; this.rounds.push({ id: this.nextId++, who: p.id, ...from, vx: d.x * v + p.vx * 0.3, vy: d.y * v, vz: d.z * v + p.vz * 0.3, age: 0, bounces: 0 }); this.events.push({ type: 'round', who: p.id, from });
  }
  private flyRounds() {
    for (const r of this.rounds) {
      r.age += TICK; r.vy -= 13 * TICK; let left = TICK;
      for (let n = 0; n < 3 && left > 1e-5; n++) {
        const sp = Math.hypot(r.vx, r.vy, r.vz); if (sp < 0.05) break; const d = { x: r.vx / sp, y: r.vy / sp, z: r.vz / sp }, far = sp * left, h = this.space.ray(r, d, far + 0.06);
        if (h.t >= far + 0.06) { r.x += d.x * far; r.y += d.y * far; r.z += d.z * far; break; }
        const go = Math.max(0, h.t - 0.06); r.x += d.x * go; r.y += d.y * go; r.z += d.z * go; left -= go / sp; r.bounces++;
        const into = r.vx * h.normal.x + r.vy * h.normal.y + r.vz * h.normal.z; if (sp > 2) this.events.push({ type: 'bounce', at: { x: r.x, y: r.y, z: r.z }, speed: sp });
        r.vx = (r.vx - h.normal.x * into * 1.5) * 0.72; r.vy = (r.vy - h.normal.y * into * 1.5) * 0.72; r.vz = (r.vz - h.normal.z * into * 1.5) * 0.72;
      }
      if (r.y < 0.05) { r.y = 0.05; r.vy = Math.abs(r.vy) * 0.4; }
    }
    this.rounds = this.rounds.filter((r) => {
      const by = this.get(r.who); if (!by) return false; const armed = r.bounces > 0 || r.age > 0.2;
      const touch = armed && (this.players.some((q) => q.alive && q.team !== by.team && Math.hypot(q.x - r.x, q.z - r.z) < 0.55 && r.y > q.y - 0.1 && r.y < q.y + q.height + 0.1) || this.targets.some((q) => q.down <= 0 && Math.hypot(q.x - r.x, q.z - r.z) < 0.5 && r.y > q.y - 0.1 && r.y < q.y + 1.8));
      if (!touch && r.age < 1.5) return true; this.explode({ x: r.x, y: r.y + 0.12, z: r.z }, by); return false;
    });
  }
  private explode(at: Vec3, by: Player) {
    const b = (by.carry.find((w) => w.blast) ?? { blast: { damage: 190, radius: 4.8, self: 0.6 }, name: 'Virtual Bucker' }), { damage, radius, self } = b.blast!; this.events.push({ type: 'boom', at }); let any = false;
    const reach = (x: number, y: number, z: number) => { const d = Math.hypot(x - at.x, y - at.y, z - at.z); return d < radius && this.space.clear(at, { x, y, z }) ? Math.max(0, damage * (1 - d / (radius + 0.8))) : 0; };
    for (const q of [...this.players]) {
      if (!q.alive || (q.team === by.team && q !== by)) continue; const amount = Math.max(reach(q.x, q.y + q.height * 0.6, q.z), reach(q.x, q.y + 0.25, q.z)) * (q === by ? self : 1); if (amount < 1) continue;
      const dx = q.x - at.x, dy = q.y + 0.9 - at.y, dz = q.z - at.z, l = Math.hypot(dx, dy, dz) || 1; if (q !== by) any = true; this.damage(q, by, amount, false, { x: (dx / l) * 1.9, y: 0.9, z: (dz / l) * 1.9 }, { x: q.x, y: q.y + 1, z: q.z }, l, b.name);
    }
    this.targets.forEach((t, i) => { if (t.down > 0) return; const a = reach(t.x, t.y + 1, t.z); if (a > 1) { any = true; this.dent(i, by, a, false, 0); } }); if (any) by.shotsHit++;
  }

  /* ---------- knife ---------- */
  private stab(p: Player) {
    const since = KNIFE.time - p.knife, prey = (reach: number) => { let best: Player | null = null, bd = reach; for (const q of this.players) { if (!q.alive || q.team === p.team || q.protection > 0) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && Math.abs(q.y - p.y) < 1.3 && Math.abs(wrap(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw)) < (d < 0.8 ? 1.2 : KNIFE.cone) && this.space.clear(eyeOf(p), { x: q.x, y: q.y + q.height * 0.7, z: q.z })) { best = q; bd = d; } } return best; };
    if (p.knifeDone) return;
    // a short lunge closes the last step
    if (since < KNIFE.windup) { const q = prey(KNIFE.lunge); if (q && p.grounded) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; if (l > 0.95) { p.vx = (dx / l) * 9; p.vz = (dz / l) * 9; } } return; }
    p.knifeDone = true; const q = prey(KNIFE.reach); p.protection = 0;
    if (q) { this.damage(q, p, 1000, false, forwardOf(p.yaw, 0), { x: q.x, y: q.y + 1.1, z: q.z }, 1, 'Knife'); return; }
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
        p.carry.forEach((w, i) => { p.spare[i] = Math.max(p.spare[i], Math.min(w.reserve, p.spare[i] + Math.max(2, Math.ceil(w.magazine * (w.blast ? 0.34 : w.pellets ? 3 : 1))))); }); this.events.push({ type: 'pickup', who: p.id }); return false;
      }
      return true;
    });
  }

  private damage(q: Player, by: Player, amount: number, head: boolean, dir: Vec3, at: Vec3, distance: number, weapon: string) {
    if (q.protection > 0 && q !== by) return;
    q.health -= amount; q.sinceHurt = 0; const kill = q.health <= 0.01, self = q === by;
    this.events.push({ type: 'hurt', who: q.id, by: by.id, amount, from: self ? { x: at.x - dir.x, y: at.y, z: at.z - dir.z } : eyeOf(by) }); if (!self) this.events.push({ type: 'hit', by: by.id, head, kill, target: false, distance });
    if (!kill) return;
    q.health = 0; q.alive = false; q.respawn = HEALTH.respawn; q.deaths++;
    if (!self) { by.kills++; if (head) by.headshots++; }
    // blowing yourself up gives the other side the point
    if (this.phase === 'live') this.scores[self ? 1 - by.team : by.team]++;
    if (this.rules.mode !== 'practice' || q.bot) this.drops.push({ id: this.nextId++, x: q.x, y: this.space.floor(q.x, q.y + 0.1, q.z, 0.3), z: q.z, weapon: q.weapon.id, camo: q.weapon.camo, age: 0 });
    this.events.push({ type: 'kill', who: q.id, by: by.id, head, weapon, dir, at });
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
