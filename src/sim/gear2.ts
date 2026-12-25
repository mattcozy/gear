// The second six pieces of GEAR: Riot Sleeve, Body Double, Chameleon Hood, Ground Ear, Hard Foam and Third Arm. Numbers are in kit.ts.
import { MOVE, TICK } from './tuning';
import { clamp, wrap, type Entry, type Solid, type Space, type Vec3 } from './solid';
import { aimOf, eyeOf, forwardOf, has, makePlayer, type MoveEvent, type Player } from './player';
import { GX } from './kit';
import { switchOff, wearing } from './gear';
import { KNIFE } from './weapons';
import { hitPlayer, type Match, type Thing } from './match';

/** Body Double: a palm drone carrying a screen. `body` moves and is drawn like a player, and is never in the match's own list. */
export interface Double { id: number; /** whose */ who: number; body: Player; /** 1 is untouched */ health: number; age: number; /** the way it is trying to go */ heading: number; /** seconds until it next pretends to fire */ wait: number; /** which way it is going round something: 1, -1 or 0, and for how long that has taken it far off its way */ side: number; bent: number }
/** Hard Foam in the air */
export interface Can { id: number; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; age: number }
/** Hard Foam standing. It runs `left` metres one way and `right` the other from x,z, across `yaw`, and is made of `up.length` equal panels, left to right: each is solid once its `up` is true */
export interface Foam { id: number; who: number; x: number; y: number; z: number; yaw: number; left: number; right: number; high: number; /** 1 is untouched */ health: number; age: number; up: boolean[] }

export type Gear2Event =
  /** a Riot Sleeve took a hit there. `left` is what remains, 0 to 1 */
  | { type: 'shield'; who: number; at: Vec3; left: number }
  /** a Body Double is out, turned, pretends to fire (from, to), was hit, or is gone. `by` is who did it, or -1 */
  | { type: 'double'; who: number; what: 'out' | 'turn' | 'shot' | 'hit' | 'down'; by: number; from: Vec3; to: Vec3 }
  /** Ground Ear, for `who` only: a step landed there, this strong from 0 to 1 */
  | { type: 'tremor'; who: number; at: Vec3; power: number }
  | { type: 'foam'; who: number; what: 'toss' | 'bounce' | 'grow' | 'hit' | 'down'; at: Vec3 }
  /** Third Arm fired. `foe` is who it hit, or -1 */
  | { type: 'arm'; who: number; foe: number; from: Vec3; to: Vec3 };

/* ---------- Riot Sleeve ---------- */
/** how far off the way someone faces a direction is, flat on the ground */
const off = (yaw: number, dx: number, dz: number) => Math.abs(wrap(Math.atan2(-dx, -dz) - yaw));
interface Stance { x: number; y: number; z: number; height: number; yaw: number }
/** does a point this high fall on the shield? Crouched, it covers all of you */
const covers = (q: Stance, y: number) => { const S = GX.sleeve; return q.height <= MOVE.crouchHeight + 0.02 ? y >= q.y - 0.05 && y <= q.y + q.height : y >= q.y + S.low && y <= q.y + S.top; };
/** how far along a line it meets the shield, if it does */
export function shieldHit(from: Vec3, d: Vec3, q: Stance): number | null {
  const S = GX.sleeve, ex = from.x - q.x, ez = from.z - q.z, A = d.x * d.x + d.z * d.z, C = ex * ex + ez * ez - S.out * S.out;
  // right up against it, inside the curve
  if (C < 0) return off(q.yaw, ex, ez) < S.half && covers(q, from.y) && d.x * ex + d.z * ez < 0 ? 0.01 : null; if (A < 1e-8) return null;
  const B = ex * d.x + ez * d.z, D = B * B - A * C; if (D < 0 || B > 0) return null; const t = (-B - Math.sqrt(D)) / A;
  return t > 0 && off(q.yaw, ex + d.x * t, ez + d.z * t) < S.half && covers(q, from.y + d.y * t) ? t : null;
}
/** harm no shield stops: what comes from above, below or inside, and what throws you about */
const PAST = new Set(['Fell', 'Magnetic Repulsion', 'Singularity', 'Takeover', 'Overclock', 'Reaper Grid', 'Gridlock', 'Broken glass', 'Thermite']);

/* ---------- Hard Foam ---------- */
/** the four numbers a guest gets are rounded, so the wall itself is too: both ends then stand in exactly the same place */
const cm2 = (v: number) => Math.round(v * 50) / 50, turned = (a: number) => (Math.round((wrap(a) / Math.PI) * 127) / 127) * Math.PI, mm2 = (v: number) => Math.round(v * 500) / 500;
export const panelOf = (f: Foam, i: number): Solid => { const w = (f.left + f.right) / f.up.length, o = -f.left + (i + 0.5) * w; return { kind: 'foam', x: f.x + Math.cos(f.yaw) * o, z: f.z - Math.sin(f.yaw) * o, w: w + 0.001, d: GX.foam.thick, b: f.y, h: f.y + f.high, r: f.yaw }; };
export type Held = Map<number, (Entry | null)[]>;
/** make what is solid agree with the list of walls. Also run by a guest, on the host's word */
export function standFoams(space: Space, foams: Foam[], held: Held) {
  for (const [id, es] of held) if (!foams.some((f) => f.id === id)) { for (const e of es) if (e) space.take(e); held.delete(id); }
  for (const f of foams) { let es = held.get(f.id); if (!es) held.set(f.id, (es = f.up.map(() => null))); f.up.forEach((on, i) => { if (on && !es![i]) es![i] = space.put(panelOf(f, i)); else if (!on && es![i]) { space.take(es![i]!); es![i] = null; } }); }
}

/** a body that looks like its owner, for a screen to show */
export const bodyOf = (by: Player): Player => { const b = makePlayer(100 + by.id, by.name, by.team, true, by.kit); b.alive = true; b.active = 0; b.power = 0; return b; };

export class Gear2 {
  private n = 0; readonly held: Held = new Map();
  /** Ground Ear: how far each enemy has come since their last step, and who was in the air */
  private gone = new Map<number, number>(); private air = new Set<number>();
  constructor(private m: Match, private random: () => number) {}
  private id() { return 60000 + (this.n++ % 5000); }
  private between([a, b]: readonly [number, number]) { return a + (b - a) * this.random(); }

  /** something a player's own hands did */
  moved(p: Player, what: MoveEvent) {
    if (what === 'geared' && p.kit.gear === 'double') this.unfold(p); else if (what === 'geared' && p.kit.gear === 'foam') this.toss(p);
    else if (what === 'turned') for (const d of this.m.doubles) if (d.who === p.id) { d.heading = p.yaw; d.side = d.bent = 0; this.tell(d, 'turn'); }
  }
  step() {
    this.runDoubles(); this.runFoam(); this.listen(); for (const p of this.m.players) if (p.alive && wearing(p, 'arm')) this.reach(p);
  }

  /* ---------- Riot Sleeve ---------- */
  /** the shield takes this much */
  knock(q: Player, amount: number, at: Vec3) {
    if (q.guard <= 0 || q.protection > 0) return; q.guard = Math.max(0, q.guard - (amount > 500 ? GX.sleeve.blow : amount)); q.shown = GX.hood.time; this.m.events.push({ type: 'shield', who: q.id, at, left: q.guard / GX.sleeve.health });
    if (q.guard <= 0) this.shed(q, 'smashed');
  }
  shed(q: Player, what: MoveEvent) { const on = (w: MoveEvent) => this.m.events.push({ type: 'move', who: q.id, what: w, speed: 0 }); on(what); switchOff(q, on); }
  /** harm that isn't one of our own bullets: does it land on the shield? */
  soak(q: Player, amount: number, dir: Vec3, at: Vec3, weapon: string): boolean {
    if (q.guard <= 0 || PAST.has(weapon)) return false; const flat = Math.hypot(dir.x, dir.z); if (flat < 0.35 * Math.hypot(dir.x, dir.y, dir.z) || off(q.yaw, -dir.x, -dir.z) >= GX.sleeve.half || !covers(q, at.y)) return false;
    this.knock(q, amount, at); return true;
  }
  /** a blast: what gets past the shield */
  brace(q: Player, at: Vec3, amount: number): number {
    if (q.guard <= 0 || off(q.yaw, at.x - q.x, at.z - q.z) >= GX.sleeve.half) return amount; const S = GX.sleeve, f = forwardOf(q.yaw, 0); this.knock(q, amount * S.blast, { x: q.x + f.x * S.out, y: q.y + 1, z: q.z + f.z * S.out }); return amount * (1 - S.blast);
  }
  /** thrown pieces bounce off */
  deflect(t: Thing, by: Player) {
    const v = Math.hypot(t.vx, t.vy, t.vz); if (v < 0.5) return; const d = { x: t.vx / v, y: t.vy / v, z: t.vz / v };
    for (const q of this.m.players) {
      if (!q.alive || q.guard <= 0 || q.team === by.team) continue; const far = shieldHit(t, d, q); if (far === null || far > v * TICK + 0.05) continue;
      t.x += d.x * far; t.y += d.y * far; t.z += d.z * far; const nx = (t.x - q.x) / GX.sleeve.out, nz = (t.z - q.z) / GX.sleeve.out, into = t.vx * nx + t.vz * nz; if (into < 0) { t.vx = (t.vx - nx * into * 1.6) * 0.6; t.vz = (t.vz - nz * into * 1.6) * 0.6; }
      if (!this.m.echo) this.knock(q, GX.sleeve.knock, { x: t.x, y: t.y, z: t.z }); return;
    }
  }

  /* ---------- Body Double ---------- */
  private tell(d: Double, what: 'out' | 'turn' | 'shot' | 'hit' | 'down', by = -1, from: Vec3 = { x: d.body.x, y: d.body.y + 1.2, z: d.body.z }, to = from) { this.m.events.push({ type: 'double', who: d.who, what, by, from, to }); }
  private unfold(p: Player) {
    const b = bodyOf(p), f = forwardOf(p.yaw, 0); Object.assign(b, { x: p.x, y: p.y, z: p.z, yaw: p.yaw }); const S = this.m.space;
    if (!S.blocked(p.x + f.x * 0.7, p.y, p.z + f.z * 0.7, MOVE.height) && S.floor(p.x + f.x * 0.7, p.y, p.z + f.z * 0.7) > p.y - 1) { b.x += f.x * 0.7; b.z += f.z * 0.7; }
    const d: Double = { id: this.id(), who: p.id, body: b, health: 1, age: 0, heading: p.yaw, wait: this.between(GX.double.every), side: 0, bent: 0 }; this.m.doubles.push(d); this.tell(d, 'out');
  }
  /** the ones on the other side, for anyone who takes them for people */
  bodies(team: number): Double[] { return this.m.doubles.filter((d) => d.body.team !== team); }
  /** the first enemy screen a bullet meets before `t` */
  sheet(p: Player, from: Vec3, dir: Vec3, t: number): { d: Double; t: number } | null { let best: { d: Double; t: number } | null = null; for (const d of this.m.doubles) if (d.body.team !== p.team) { const h = hitPlayer(from, dir, d.body); if (h && h.t < t) { t = h.t; best = { d, t }; } } return best; }
  tear(d: Double, by: Player, amount: number, at: Vec3) { if (d.health <= 0) return; d.health = Math.max(0, d.health - amount / GX.double.health); this.tell(d, d.health > 0 ? 'hit' : 'down', by.id, at); if (d.health <= 0) { const o = this.m.get(d.who); if (o && wearing(o, 'double')) this.shed(o, 'gearoff'); this.drop(d); } }
  private drop(d: Double) { d.body.alive = false; this.m.doubles = this.m.doubles.filter((q) => q !== d); }
  slash(p: Player): boolean { const d = this.bodies(p.team).find(({ body: b }) => Math.hypot(b.x - p.x, b.z - p.z) < KNIFE.reach && Math.abs(b.y - p.y) < 1.4 && off(p.yaw, b.x - p.x, b.z - p.z) < KNIFE.cone); if (d) this.tear(d, p, 1000, { x: d.body.x, y: d.body.y + 1.1, z: d.body.z }); return !!d; }
  private runDoubles() {
    for (const d of [...this.m.doubles]) {
      const by = this.m.get(d.who), b = d.body, G = GX.double, S = this.m.space; if (!by?.alive || !wearing(by, 'double')) { this.tell(d, 'down'); this.drop(d); continue; }
      d.age += TICK; const pace = Math.min(G.speed, G.start + G.gain * d.age), way = this.way(d); if (way === null) b.vx = b.vz = 0;
      else { b.yaw = wrap(b.yaw + clamp(wrap(way - b.yaw), -G.turn * TICK, G.turn * TICK)); const f = forwardOf(b.yaw, 0), v = pace * (off(b.yaw, -Math.sin(way), -Math.cos(way)) > 1 ? 0.35 : 1); b.vx = f.x * v; b.vz = f.z * v; }
      const X = this.m.map.halfX - MOVE.radius, Z = this.m.map.halfZ - MOVE.radius; b.x = clamp(b.x + b.vx * TICK, -X, X); b.z = clamp(b.z + b.vz * TICK, -Z, Z); S.resolve(b, MOVE.height);
      const floor = S.floor(b.x, b.y, b.z); if (b.y - floor > MOVE.step) { b.vy -= MOVE.gravity * TICK; b.y = Math.max(floor, b.y + b.vy * TICK); } else { b.vy = 0; b.y = floor; } b.grounded = b.y === floor; b.sprinting = pace > MOVE.walk + 0.3 && b.grounded; b.active = 0;
      if (this.m.map.fall !== undefined && b.y < this.m.map.fall) { this.shed(by, 'gearoff'); this.tell(d, 'down'); this.drop(d); continue; }
      // a speaker cracks and the radar hears a gun. Nothing leaves it
      if ((d.wait -= TICK) <= 0) { d.wait = this.between(G.every); b.pinged = this.m.time; const from = { x: b.x, y: b.y + 1.4, z: b.z }, dir = forwardOf(b.yaw + (this.random() - 0.5) * 0.7, (this.random() - 0.4) * 0.2), far = Math.min(40, S.ray(from, dir, 40).t); this.tell(d, 'shot', -1, from, { x: from.x + dir.x * far, y: from.y + dir.y * far, z: from.z + dir.z * far }); }
    }
  }
  /** the open way closest to where it was sent. It keeps to one side of whatever it is going round */
  private way(d: Double): number | null {
    const b = d.body, S = this.m.space, X = this.m.map.halfX - 0.5, Z = this.m.map.halfZ - 0.5, open = (a: number) => { let y = b.y; for (const far of [0.4, 0.9, 1.5]) { const x = b.x - Math.sin(a) * far, z = b.z - Math.cos(a) * far; if (Math.abs(x) > X || Math.abs(z) > Z || S.blocked(x, y, z, MOVE.height)) return false; const f = S.floor(x, y, z); if (f < y - 1.2) return false; y = f; } return true; };
    if (open(d.heading)) { d.side = d.bent = 0; return d.heading; } const side = d.side || (this.random() < 0.5 ? 1 : -1);
    for (const s of [side, -side]) for (let k = 0.3; k < 2.2; k += 0.3) if (open(d.heading + k * s)) { d.side = s; const a = d.heading + k * s; d.bent += k > 1.3 ? TICK : 0; if (d.bent > GX.double.lost) { d.heading = wrap(a); d.side = d.bent = 0; } return a; }
    if (open(d.heading + Math.PI)) { d.heading = wrap(d.heading + Math.PI); return d.heading; } return null;
  }

  /* ---------- Ground Ear ---------- */
  /** every enemy step in reach becomes a place and a strength. Never where they are now */
  private listen() {
    const m = this.m, E = GX.ear, ears = m.players.filter((p) => p.alive && wearing(p, 'ear')); if (!ears.length) { this.gone.clear(); this.air.clear(); return; }
    for (const q of m.players) {
      let power = 0; const v = Math.hypot(q.vx, q.vz); if (!q.alive) { this.gone.delete(q.id); this.air.delete(q.id); continue; }
      if (!q.grounded) { this.air.add(q.id); continue; }
      if (this.air.delete(q.id)) { if (!has(q, 'tendons')) power = E.land; this.gone.set(q.id, 0); }
      else if (v > E.least && !(q.crouching && q.slide <= 0)) { const fast = v > MOVE.walk + 0.4, g = (this.gone.get(q.id) ?? 0) + v * TICK; if (g >= (fast ? E.run : E.stride)) { power = fast ? E.sprint : E.walk; this.gone.set(q.id, 0); } else this.gone.set(q.id, g); }
      if (power) for (const p of ears) { const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (p.team === q.team || d > E.range) continue; const at = { x: q.x, y: q.y, z: q.z }; p.felt = { ...at, time: m.time }; m.events.push({ type: 'tremor', who: p.id, at, power: power * (1 - 0.6 * (d / E.range)) }); }
    }
  }

  /* ---------- Hard Foam ---------- */
  private toss(p: Player) {
    const a = aimOf(p), d = forwardOf(a.yaw, a.pitch), e = eyeOf(p), F = GX.foam; let from = { x: e.x + d.x * 0.4, y: e.y + d.y * 0.4 - 0.02, z: e.z + d.z * 0.4 }; if (!this.m.space.clear(e, from)) from = { ...e };
    this.m.cans.push({ id: this.id(), who: p.id, ...from, vx: d.x * F.throw + p.vx * 0.35, vy: d.y * F.throw + F.lift, vz: d.z * F.throw + p.vz * 0.35, yaw: a.yaw, age: 0 }); p.protection = 0; this.m.events.push({ type: 'foam', who: p.id, what: 'toss', at: from });
  }
  private runFoam() {
    const m = this.m, F = GX.foam;
    if (m.cans.length) m.cans = m.cans.filter((c) => {
      const by = m.get(c.who); if (!by?.alive || !wearing(by, 'foam')) return false; c.age += TICK; c.vy -= F.gravity * TICK; let down = false;
      m.fly(c, 1.3, 0.5, (speed, n) => { if (n.y > 0.6) return (down = true); if (speed > 1.5) m.events.push({ type: 'foam', who: c.who, what: 'bounce', at: { x: c.x, y: c.y, z: c.z } }); return false; });
      const low = m.space.ground(c.x, c.z) + 0.05; if (c.y < low) { c.y = low; down = true; } if (!down && c.age < 4) return true; if (!this.grow(c, by)) this.shed(by, 'gearoff'); return false;
    });
    if (!m.foams.length && !this.held.size) return;
    for (const f of [...m.foams]) {
      const by = m.get(f.who); f.age += TICK; // it is only foam: it stands its time whether or not whoever threw it is still alive
      if (!by || f.age >= F.life) { this.fall(f); continue; }
      // panels set outwards from the middle. One with somebody in it waits for them to leave
      f.up.forEach((on, i) => { if (on) return; const w = (f.left + f.right) / f.up.length, o = Math.abs(-f.left + (i + 0.5) * w); if (f.age >= F.grow * (0.2 + (0.8 * o) / Math.max(f.left, f.right)) && !this.filled(panelOf(f, i))) f.up[i] = true; });
    }
    standFoams(m.space, m.foams, this.held);
  }
  /** is anyone in the way of this panel, or about to be? */
  private filled(s: Solid) {
    const cos = Math.cos(s.r!), sin = Math.sin(s.r!), r = MOVE.radius + 0.04, hit = (v: Vec3, h: number) => { const dx = v.x - s.x, dz = v.z - s.z, u = Math.abs(dx * cos - dz * sin) - s.w / 2, w = Math.abs(dx * sin + dz * cos) - s.d / 2; return v.y < s.h - 0.02 && v.y + h > s.b! && Math.hypot(Math.max(0, u), Math.max(0, w)) < r; };
    return [...this.m.players, ...this.m.doubles.map((d) => d.body)].some((q) => q.alive && (hit(q, q.height) || (q.mantle && hit(q.mantle.to, MOVE.crouchHeight))));
  }
  private grow(c: Can, by: Player): boolean {
    const m = this.m, S = m.space, F = GX.foam, yaw = turned(c.yaw), x = mm2(c.x), z = mm2(c.z), y = S.floor(x, c.y + 0.1, z, 0.1, 0.05); if (c.y - y > 1 || (m.map.fall !== undefined && y < m.map.fall)) return false;
    const u = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }, reach = (s: number) => {
      let far: number = F.wide; for (const h of [0.55, 1.1, 1.9]) far = Math.min(far, S.ray({ x, y: y + h, z }, { x: u.x * s, y: 0, z: u.z * s }, F.wide).t); far = Math.min(far, F.wide);
      const X = m.map.halfX, Z = m.map.halfZ; let k = 0; while (k + 0.1 <= far && Math.abs(x + u.x * s * (k + 0.1)) <= X && Math.abs(z + u.z * s * (k + 0.1)) <= Z && Math.abs(S.floor(x + u.x * s * (k + 0.1), y, z + u.z * s * (k + 0.1), 0.6, 0.05) - y) < 0.9) k += 0.1; return k + 0.1 > far ? far : k;
    };
    const L = reach(-1), R = reach(1), left = cm2(Math.min(L, Math.max(F.wide / 2, F.wide - R))), right = cm2(Math.min(R, F.wide - left)); if (left + right < 0.5) return false;
    let low = y, roof = Infinity; for (let k = -left; k <= right + 0.01; k += 0.25) { const X = x + u.x * k, Z = z + u.z * k; low = Math.min(low, S.floor(X, y, Z, 0.6, 0.05)); roof = Math.min(roof, S.roof(X, y + 0.55, Z, 0.05, true)); }
    const base = mm2(low), high = cm2(Math.min(F.high + y - base, roof - base - 0.03)); if (high < 0.6) return false;
    for (const f of [...m.foams]) if (f.who === by.id) this.fall(f); m.foams.push({ id: this.id(), who: by.id, x, y: base, z, yaw, left, right, high, health: 1, age: 0, up: Array.from({ length: Math.max(1, Math.round((left + right) / F.panel)) }, () => false) }); by.active = F.life; m.events.push({ type: 'foam', who: by.id, what: 'grow', at: { x, y, z } }); return true;
  }
  private near(f: Foam, v: Vec3): number { const dx = v.x - f.x, dz = v.z - f.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw), u = dx * c - dz * s, w = dx * s + dz * c; return Math.hypot(u - clamp(u, -f.left, f.right), w - clamp(w, -GX.foam.thick / 2, GX.foam.thick / 2), v.y - clamp(v.y, f.y, f.y + f.high)); }
  chip(s: Solid, amount: number, at: Vec3) { for (const f of this.m.foams) if (this.held.get(f.id)?.includes(s as Entry)) { this.wear(f, amount, at); return; } }
  private wear(f: Foam, amount: number, at: Vec3) { if (f.health <= 0) return; f.health = Math.max(0, f.health - amount / GX.foam.health); if (f.health > 0) { this.m.events.push({ type: 'foam', who: f.who, what: 'hit', at }); return; } const by = this.m.get(f.who); this.fall(f); /* unless this is one from an earlier life and the next is in the air */ if (by && wearing(by, 'foam') && !this.m.cans.some((c) => c.who === by.id)) this.shed(by, 'gearoff'); }
  private fall(f: Foam) { this.m.foams = this.m.foams.filter((q) => q !== f); this.m.events.push({ type: 'foam', who: f.who, what: 'down', at: { x: f.x, y: f.y + f.high / 2, z: f.z } }); standFoams(this.m.space, this.m.foams, this.held); this.loosen(f); }
  /** nothing is left hanging on a wall that has gone */
  private loosen(f: Foam) { for (const p of this.m.players) if (p.cling && this.near(f, { x: p.x, y: p.y + 0.9, z: p.z }) < 1.1) p.cling = null; for (const t of this.m.things) if (t.stuck >= 0 && this.near(f, t) < 0.2) t.stuck = -1; }
  /** an explosion, for screens and foam */
  blast(at: Vec3, by: Player, damage: number, radius: number) {
    const k = (d: number) => damage * (1 - d / (radius + 0.8)); for (const d of [...this.bodies(by.team)]) { const c = { x: d.body.x, y: d.body.y + 1, z: d.body.z }, l = Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z); if (l < radius && this.m.space.clear(at, c)) this.tear(d, by, k(l), c); }
    for (const f of [...this.m.foams]) { const l = this.near(f, at); if (l < radius) this.wear(f, k(l) * GX.foam.blast, { x: f.x, y: f.y + 1, z: f.z }); }
  }

  /* ---------- Third Arm ---------- */
  private reach(p: Player) {
    const A = GX.arm, m = this.m, look = forwardOf(p.yaw, p.pitch), e = eyeOf(p); p.armWait -= TICK; let from = { x: p.x + Math.cos(p.yaw) * A.side, y: e.y + A.up, z: p.z - Math.sin(p.yaw) * A.side }; if (!m.space.clear(e, from)) from = e;
    let best: Player | null = null, near: number = A.range;
    for (const q of [...m.players, ...m.doubles.map((d) => d.body)]) {
      if (!q.alive || q.team === p.team || q.protection > 0) continue; const c = { x: q.x, y: q.y + q.height * 0.62, z: q.z }, dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
      if (l < near && l < A.range * q.veil && Math.acos(clamp((dx * look.x + dy * look.y + dz * look.z) / l, -1, 1)) < A.half && m.space.clear(from, c)) { best = q; near = l; }
    }
    if (best && best.id !== p.armFoe) p.armWait = Math.max(p.armWait, A.swing); p.armFoe = best ? best.id : -1; const k = 1 - Math.exp(-A.turn * TICK), to = best ? { x: best.x - from.x, y: best.y + best.height * 0.62 - from.y, z: best.z - from.z } : look, yaw = Math.atan2(-to.x, -to.z), pitch = Math.atan2(to.y, Math.hypot(to.x, to.z)); p.armYaw = wrap(p.armYaw + wrap(yaw - p.armYaw) * k); p.armPitch += (pitch - p.armPitch) * k;
    if (!best || p.armWait > 0 || p.sprinting || p.protection > 0 || p.steer) return; p.armWait = A.every; p.pinged = m.time; const r = Math.sqrt(this.random()) * A.spread, th = this.random() * Math.PI * 2; this.round(p, from, forwardOf(yaw + Math.cos(th) * r, pitch + Math.sin(th) * r));
  }
  /** one round from the arm: it meets shields, screens and foam like any other */
  private round(p: Player, from: Vec3, d: Vec3) {
    const m = this.m, D = GX.arm.damage, wall = m.space.ray(from, d); let t = Math.min(wall.t, 60), v: Player | null = null, block: Player | null = null;
    for (const q of m.players) { if (!q.alive || q.team === p.team) continue; const h = hitPlayer(from, d, q); if (h && h.t < t) { t = h.t; v = q; block = null; } const g = q.guard > 0 ? shieldHit(from, d, q) : null; if (g !== null && g < t) { t = g; block = q; v = null; } }
    const sheet = this.sheet(p, from, d, t); if (sheet) { t = sheet.t; v = block = null; } const to = { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }; m.events.push({ type: 'arm', who: p.id, foe: v ? (v as Player).id : -1, from, to });
    if (v) m.damage(v, p, D, false, d, to, t, 'Third Arm', true); else if (block) this.knock(block, D, to); else if (sheet) this.tear(sheet.d, p, D, to); else if (wall.solid?.kind === 'foam') this.chip(wall.solid, D, to);
  }
}
