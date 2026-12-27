// The Augments that need more than a number: what each implant notices and does. Pure rules, like everything in here.
// Online: all of this runs on the host. A guest's device works out only its own body (stepBody) and what it can see for itself (traceOf, machines, cold).
import { TICK, HEALTH, MOVE } from './tuning';
import { wrap, type Solid, type Space, type RayHit, type Vec3 } from './solid';
import { AUG, FX, equipOf } from './kit';
import { eyeOf, forwardOf, has, type MoveEvent, type Player } from './player';
import type { Impact, Match, Thing } from './match';

/** how many pieces of equipment you can hold at once */
export const gearMost = (p: Player) => (has(p, 'harness') ? 2 : 1);

/* ---------- Body ---------- */
/** lying still enough for Hibernate */
export const settled = (p: Player) => p.alive && p.crouching && p.grounded && p.slide <= 0 && p.roll <= 0 && Math.hypot(p.vx, p.vz) < 0.15;
/** Hibernate is on: machines and radar can't find them */
export const cold = (p: Player) => p.calm >= AUG.hibernate.still && has(p, 'hibernate');
/** Adrenal Pump: how much faster you run right now */
export const rushing = (p: Player) => (p.rush > 0 ? AUG.adrenal.speed : 1);
/** one tick of what the implants do to your own body: healing, wearing off, the pump */
export function stepBody(p: Player, dt: number, on: (e: MoveEvent) => void) {
  const A = AUG.adrenal, H = AUG.hibernate, wears = has(p, 'mesh') ? AUG.mesh.wears : 1;
  p.blind = Math.max(0, p.blind - dt * wears); p.slowed = Math.max(0, p.slowed - dt * wears); p.radio = Math.max(0, p.radio - dt);
  if (p.rush > 0) { p.rush -= dt; if (p.rush <= 0) p.rush = -1; } else if (p.rush === 0 && p.health > 0 && p.health < A.below && has(p, 'adrenal')) { p.rush = A.time; on('pump'); }
  p.calm = has(p, 'hibernate') && settled(p) ? p.calm + dt : 0; const calm = cold(p);
  if (p.health < HEALTH.max && p.sinceHurt > HEALTH.regenWait * (p.rush > 0 ? A.heal : 1) * (calm ? H.wait : 1)) p.health = Math.min(HEALTH.max, p.health + HEALTH.regenRate * (calm ? H.heal : 1) * dt);
}
/** Shock Mesh: what is left of a blast or a burn */
export const soaked = (q: Player, what: 'blast' | 'fire') => (has(q, 'mesh') ? AUG.mesh[what] : 1);

/* ---------- Hands ---------- */
/** Hard Loads: where a bullet comes out of the thing it hit, or null if it stays in. Never through a floor, a roof or the edge of the map. */
export function passThrough(space: Space, edge: { halfX: number; halfZ: number }, hit: RayHit, o: Vec3, d: Vec3): { t: number; at: Vec3; normal: Vec3 } | null {
  const s = hit.solid; if (!s || hit.t === Infinity) return null; const b = s.b ?? -1, c = Math.cos(s.r ?? 0), n = Math.sin(s.r ?? 0);
  if (s.h - b < 0.8 && Math.min(s.w, s.d) > 1.6) return null;
  if (Math.abs(s.x) + (Math.abs(s.w * c) + Math.abs(s.d * n)) / 2 > edge.halfX - 0.05 || Math.abs(s.z) + (Math.abs(s.w * n) + Math.abs(s.d * c)) / 2 > edge.halfZ - 0.05) return null;
  const dx = o.x - s.x, dz = o.z - s.z, P = [dx * c - dz * n, o.y, dx * n + dz * c], V = [d.x * c - d.z * n, d.y, d.x * n + d.z * c], lo = [-s.w / 2, b, -s.d / 2], hi = [s.w / 2, s.h, s.d / 2]; let t = Infinity, axis = 0;
  for (let a = 0; a < 3; a++) { if (Math.abs(V[a]) < 1e-9) continue; const u = ((V[a] > 0 ? hi[a] : lo[a]) - P[a]) / V[a]; if (u < t) { t = u; axis = a; } }
  if (t - hit.t > AUG.loads.thick || t <= hit.t) return null; const past = t + 0.02, at = { x: o.x + d.x * past, y: o.y + d.y * past, z: o.z + d.z * past };
  if (at.y < space.ground(at.x, at.z) || space.solids.some((q) => q !== s && !q.soft && within(q, at))) return null;
  const g = Math.sign(V[axis]), nu = axis === 0 ? g : 0, nv = axis === 2 ? g : 0; return { t: past, at, normal: axis === 1 ? { x: 0, y: g, z: 0 } : { x: nu * c + nv * n, y: 0, z: -nu * n + nv * c } };
}
function within(s: Solid, p: Vec3) { const c = Math.cos(s.r ?? 0), n = Math.sin(s.r ?? 0), x = p.x - s.x, z = p.z - s.z; return p.y > (s.b ?? -1) && p.y < s.h && Math.abs(x * c - z * n) < s.w / 2 && Math.abs(x * n + z * c) < s.d / 2; }

/* ---------- Head: worked out on the wearer's own device, from what it already has ---------- */
/** Trace: the way a shot came, if it hit or only just missed `p`. From the gun to where it went by. */
export function traceOf(p: Player, from: Vec3, impacts: readonly Impact[]): Vec3 | null {
  const e = { x: p.x, y: p.y + p.height * 0.75, z: p.z }; let near: number = AUG.trace.near, at: Vec3 | null = null;
  for (const { to } of impacts) {
    const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, k = Math.max(0, Math.min(1, ((e.x - from.x) * x + (e.y - from.y) * y + (e.z - from.z) * z) / (x * x + y * y + z * z || 1))), q = { x: from.x + x * k, y: from.y + y * k, z: from.z + z * k }, d = Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z);
    if (d < near) { near = d; at = q; }
  }
  return at;
}
/** Machine Sense: everything of theirs that runs on a battery or a fuse, and how big it is: across and up */
export const MACHINES: Record<string, [wide: number, high: number]> = { frag: [0.2, 0.2], flash: [0.2, 0.24], thermite: [0.2, 0.26], smoke: [0.2, 0.24], glass: [0.9, 0.12], tknife: [0.3, 0.12], mine: [0.36, 0.14], round: [0.22, 0.22], stray: [0.6, 0.35], rats: [0.6, 0.4], turncoat: [0.7, 1.3], hotwire: [0.95, 1.25], gridlock: [0.5, 1.9], hound: [0.9, 0.95], overclock: [1.5, 2.6], care: [1.2, 1.1], double: [0.6, 1.7] };
export interface Sensed extends Vec3 { wide: number; high: number }
export function machines(m: Match, p: Player): Sensed[] {
  const out: Sensed[] = [], R = AUG.machine.range; if (!has(p, 'machine') || !p.alive) return out;
  for (const list of [m.things, m.rounds.map((r) => ({ ...r, kind: 'round' })), m.doubles.map((d) => ({ x: d.body.x, y: d.body.y, z: d.body.z, who: d.who, kind: 'double' })), m.strikes.list] as { x: number; y: number; z: number; who: number; kind: string }[][]) for (const t of list) { const s = MACHINES[t.kind], by = s && m.get(t.who); if (by && by.team !== p.team && Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < R) out.push({ x: t.x, y: t.y, z: t.z, wide: s[0], high: s[1] }); }
  return out;
}

/* ---------- what has to be kept between ticks, one per match ---------- */
interface Body extends Vec3 { of: number; by: number; age: number }
export class Implants {
  private ready = new Map<number, number>(); private watch = new Map<number, { t: number; next: number }>(); private taken = new Map<number, number>(); private bodies: Body[] = [];
  /** for bots: what an implant just told them, and when */
  readonly hints = new Map<number, Vec3 & { time: number }>();
  constructor(private m: Match, private random: () => number) {}
  private hint(p: Player, at: Vec3) { if (p.bot) this.hints.set(p.id, { x: at.x, y: at.y, z: at.z, time: this.m.time }); }

  step() { for (const p of this.m.players) if (p.alive && has(p, 'nape')) this.nape(p); this.listen(); }

  /** Nape Sensor: is somebody I can't see lining up on me? Tells the side and nothing else */
  private nape(p: Player) {
    const N = AUG.nape, m = this.m, w = this.watch.get(p.id) ?? { t: 0, next: 0 }; let by: Player | null = null, rel = 0;
    for (const q of m.players) {
      if (!q.alive || q.team === p.team || q.protection > 0) continue; const dx = q.x - p.x, dz = q.z - p.z, far = Math.hypot(dx, dz); if (far > N.range) continue; const r = wrap(Math.atan2(-dx, -dz) - p.yaw); if (Math.abs(r) < N.view) continue;
      const e = eyeOf(q), chest = { x: p.x, y: p.y + p.height * 0.65, z: p.z }, x = chest.x - e.x, y = chest.y - e.y, z = chest.z - e.z, l = Math.hypot(x, y, z) || 1, f = forwardOf(q.yaw, q.pitch), off = Math.acos(Math.max(-1, Math.min(1, (x * f.x + y * f.y + z * f.z) / l)));
      if (off < N.cone + 0.35 / l && m.sees(e, chest)) { by = q; rel = r; break; }
    }
    w.t = by ? w.t + TICK : 0; if (by && w.t >= N.hold - 1e-9 && m.time >= w.next) { w.next = m.time + N.again; m.events.push({ type: 'nape', who: p.id, side: Math.abs(rel) > 2.36 ? 2 : rel > 0 ? 0 : 1 }); this.hint(p, by); } this.watch.set(p.id, w);
  }
  /** Black Box: stand over someone you killed and their radio is yours for a moment. Once a body */
  private listen() {
    this.bodies = this.bodies.filter((b) => {
      const p = this.m.get(b.by); if (!p || (b.age += TICK) > 20) return false; if (!p.alive || !has(p, 'blackbox') || Math.hypot(p.x - b.x, p.z - b.z) > AUG.blackbox.reach || Math.abs(p.y - b.y) > 1.3) return true;
      p.radio = AUG.blackbox.time; this.m.events.push({ type: 'pickup', who: p.id, what: 'radio' }); let near: Player | null = null, far = Infinity; for (const q of this.m.players) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.alive && q.team !== p.team && !cold(q) && d < far) { near = q; far = d; } } if (near) this.hint(p, near); return false;
    });
  }
  died(q: Player, by: Player) { if (q !== by && has(by, 'blackbox')) this.bodies.push({ x: q.x, y: this.m.space.floor(q.x, q.y + 0.1, q.z, 0.3), z: q.z, of: q.id, by: by.id, age: 0 }); }

  /** a shot that shows on radar. False Echo picks where, once a burst, somewhere a person could be standing */
  fired(p: Player) {
    const m = this.m, E = AUG.echo; if (!has(p, 'echo') || p.weapon.silenced || (p.decoy && m.time - p.pinged < E.again)) return;
    for (let n = 0; n < 12; n++) {
      const a = this.random() * Math.PI * 2, d = E.least + this.random() * (E.most - E.least), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.abs(x) > m.map.halfX - 0.6 || Math.abs(z) > m.map.halfZ - 0.6) continue; const y = m.space.floor(x, p.y + 0.6, z, 0.6);
      if (Math.abs(y - p.y) > 2.5 || y < (m.map.fall ?? -Infinity) || m.space.blocked(x, y, z, MOVE.height)) continue; p.decoy = { x, y, z }; m.events.push({ type: 'decoy', who: p.id, at: p.decoy }); return;
    }
  }
  /** bots with Trace turn towards the gun */
  shot(by: Player, from: Vec3, impacts: readonly Impact[]) { for (const p of this.m.players) if (p.bot && p.alive && p.team !== by.team && has(p, 'trace') && traceOf(p, from, impacts) && this.m.sees(eyeOf(p), from)) this.hint(p, from); }

  /** Reflex Arm: slap it back where it came from */
  bat(t: Thing, by: Player) {
    if (t.stuck >= 0 || (t.kind !== 'frag' && t.kind !== 'flash' && t.kind !== 'thermite' && t.kind !== 'glass' && t.kind !== 'smoke') || Math.hypot(t.vx, t.vy, t.vz) < 1.5) return; const m = this.m, R = AUG.reflex;
    for (const p of m.players) {
      if (!p.alive || p.team === by.team || !has(p, 'reflex') || (this.ready.get(p.id) ?? 0) > m.time) continue; const c = { x: p.x, y: p.y + p.height * 0.7, z: p.z }, dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z;
      if (Math.hypot(dx, dy, dz) > R.reach || t.vx * dx + t.vy * dy + t.vz * dz > 0 || Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw)) > R.front || !m.space.clear(c, t)) continue;
      const g = equipOf(t.kind).gravity, x = by.x - t.x, y = by.y + 0.3 - t.y, z = by.z - t.z, T = Math.max(0.25, Math.min(1.3, Math.hypot(x, z) / R.speed)); Object.assign(t, { who: p.id, vx: x / T, vy: Math.min(9, y / T + (g * T) / 2), vz: z / T });
      const fuse = t.kind === 'frag' ? FX.frag.fuse : t.kind === 'flash' ? FX.flash.fuse : Infinity; t.age = Math.min(t.age, fuse - R.fuse); this.ready.set(p.id, m.time + R.wait); m.events.push({ type: 'swat', who: p.id, at: { x: t.x, y: t.y, z: t.z } }); return;
    }
  }

  /** Salvage Hand: is there anything in a dropped gun for you, though your pouches are full? */
  wants(p: Player) { return has(p, 'salvage') && p.gear < gearMost(p); }
  /** a second helping for the gun you hold, and a piece of equipment out of every third */
  salvage(p: Player) {
    if (!has(p, 'salvage')) return; const w = p.weapon; p.spare[p.slot] = Math.max(p.spare[p.slot], Math.min(w.reserve, p.spare[p.slot] + Math.ceil(w.magazine * AUG.salvage.mags * (w.blast ? 0.34 : 1))));
    const n = (this.taken.get(p.id) ?? 0) + 1; if (n < AUG.salvage.third || p.gear >= gearMost(p)) { this.taken.set(p.id, Math.min(n, AUG.salvage.third)); return; } this.taken.set(p.id, 0); p.gear++; this.m.events.push({ type: 'pickup', who: p.id, what: 'kit' });
  }
}
