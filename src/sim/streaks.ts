// Killstreaks: what a run of kills in one life earns you, and what each one does. Rogue machines turned to your side for a moment.
// The list of them, with names and prices, is in kit.ts.
import type { Match } from './match';
import type { Command, Player } from './player';
import { eyeOf, forwardOf } from './player';
import { cold, soaked } from './augments';
import { STREAKS, TOP, streakOf, type StreakId } from './kit';
import { navOf } from './nav';
import { Space, clamp, wrap, type Vec3 } from './solid';
import { TICK } from './tuning';
export { STREAKS, streakOf, type StreakId } from './kit';

export const SX = {
  /** how far off a machine on the ground picks up someone in plain view */ lost: 60,
  signal: { time: 20 },
  stray: { time: 30, high: 2.5, back: 1.1, range: 26, damage: 11, burst: 4, every: 0.12, rest: 1.1, spread: 0.3 },
  care: { fall: 15, time: 60, reach: 1.7, mine: 1.1, theirs: 2.4 },
  rats: { count: 3, time: 22, speed: 6.2, near: 1.35, damage: 135, radius: 3.4, self: 0.3 },
  turncoat: { time: 45, turn: 3.6, range: 34, damage: 13, burst: 7, every: 0.09, rest: 0.4, spread: 0.24 },
  hotwire: { time: 25, speed: 6.8, turn: 3.4, every: 0.45, damage: 75, radius: 2.6, blast: 190, wide: 5 },
  gridlock: { time: 16, radius: 5, every: 0.4, damage: 9 },
  hellfall: { height: 72, speed: 19, gain: 4, turn: 1.7, damage: 260, radius: 7.5, self: 0.6 },
  bomblet: { count: 7, cone: 0.17, speed: 40, damage: 170, radius: 4.2, self: 0.5 },
  nest: { time: 20, high: 13, every: 1.15 },
  overclock: { fall: 27, time: 25, radius: 8, from: 5, gain: 4, most: 26 },
  overwatch: { time: 24, high: 15, round: 0.42, range: 60, damage: 14, burst: 9, every: 0.085, rest: 0.95, spread: 0.34 },
  gunner: { time: 22, every: 0.19, damage: 62, radius: 2.7, heat: 0.075, cool: 0.36 },
  /** `rest`: seconds it stands over whoever it just killed */ hound: { time: 28, speed: 7.2, reach: 1.55, damage: 60, every: 1, rest: 3 },
  blackout: { time: 15 },
  takeover: { time: 20, near: 0.95, wait: 0.5, damage: 70, rest: 1 },
  spike: { time: 1.1 },
  reaper: { count: 6, time: 14, speed: 3, radius: 0.95, every: 0.15, damage: 26 },
  /** seconds to the first blast and between the two, how near either one the map rumbles, seconds between booms, and how soon the dead come back */ killswitch: { first: 2, gap: 10, rumble: 0.3, every: 0.07, back: 0.3 },
  singularity: { time: 15 },
} as const;
/** something a streak has put in the world. Friends playing online only hear about its place, `yaw` and `pitch` */
export interface Strike { id: number; kind: StreakId | 'bomblet' | 'spike'; who: number; x: number; y: number; z: number; yaw: number; pitch: number; age: number; health: number; wait: number; left: number; foe: number; vy?: number; to?: Vec3; path?: Vec3[]; think?: number; ctl?: Command; felt?: Map<number, number> }
export const STRIKE_KINDS: Strike['kind'][] = [...STREAKS.map((s) => s.id), 'bomblet', 'spike'];
/** what bullets and blasts can wreck: how much it takes, how big it is and how far its middle is off the ground */
const HULL: Partial<Record<Strike['kind'], [health: number, size: number, up: number]>> = { stray: [90, 0.4, 0], rats: [40, 0.36, 0.25], turncoat: [280, 0.5, 0.8], hotwire: [260, 0.65, 0.45], gridlock: [220, 0.45, 0.9], nest: [260, 0.8, 0], overclock: [700, 1.2, 1.3], overwatch: [700, 1.8, 0], gunner: [700, 1.8, 0], hound: [300, 0.62, 0.5] };
export const PILOTED = new Set<string>(STREAKS.filter((s) => s.pilot).map((s) => s.id));
const NAMES = new Set<string>(STREAKS.map((s) => s.name));
export interface Spot extends Vec3 { ok: boolean }
interface Gun { range: number; damage: number; burst: number; every: number; rest: number; spread: number }

const PERCHES = new Map<string, { at: Vec3; share: number }[]>();
export class Strikes {
  list: Strike[] = []; private n = 1; private open: Space | null = null;
  constructor(private m: Match, private random: () => number) {}
  /** the map without its thin roofs, for what comes straight through them: only lasers from orbit do */
  private get sky() { return (this.open ??= new Space(this.m.map.solids.filter((s) => s.kind !== 'ceiling'), this.m.map.ground)); }
  private get nav() { return navOf(this.m.map, this.m.space, this.m.map.spawns.slice(0, 1)); }
  private say(who: number, kind: StreakId, what: 'ready' | 'call' | 'down') { this.m.events.push({ type: 'streak', who, kind, what }); }
  private add(p: Player, kind: Strike['kind'], at: Vec3, yaw = 0, pitch = 0): Strike { const s: Strike = { id: 20000 + (this.n++ % 40000), kind, who: p.id, x: at.x, y: at.y, z: at.z, yaw, pitch, age: 0, health: HULL[kind]?.[0] ?? 1, wait: 0, left: 0, foe: -1 }; this.list.push(s); return s; }
  private drop(s: Strike) { this.list = this.list.filter((q) => q !== s); const by = this.m.get(s.who); if (by && by.steer === s.id) by.steer = 0; }
  private foes(p: Player) { return this.m.players.filter((q) => q.alive && q.team !== p.team && q.protection <= 0); }
  /** machines leave people alone for their first few seconds back, so nobody is hunted at the spot they return to */
  private born = new Map<number, number>(); private hunted(p: Player) { return this.foes(p).filter((q) => !cold(q) && this.m.time - (this.born.get(q.id) ?? this.m.time) > 3.5); }
  private nearest(p: Player, at: Vec3) { let best: Player | null = null, d = Infinity; for (const q of this.hunted(p)) { const l = Math.hypot(q.x - at.x, q.z - at.z) + Math.abs(q.y - at.y) * 2; if (l > SX.lost * q.veil && q.veil < 1) continue; if (l < d) { d = l; best = q; } } return best; }
  /** is this side in someone's Blackout? */
  dark(team: number) { return this.list.some((s) => s.kind === 'blackout' && (this.m.get(s.who)?.team ?? team) !== team); }

  /** a kill. Those made by a streak don't count towards the next */
  scored(by: Player, weapon: string) {
    if (NAMES.has(weapon)) return; by.streak++; by.kit.streaks.forEach((id, i) => { if (by.streak === streakOf(id).kills) { by.earned[i] = Math.min(2, by.earned[i] + 1); this.say(by.id, id, 'ready'); } });
    // everyone's last one: its own button, the fifth
    if (by.streak === TOP.kills) { by.top = 1; this.say(by.id, TOP.id, 'ready'); }
  }
  /** which one a button calls: your three, the one from a crate, then Singularity */
  held(p: Player, i: number): StreakId | null { return i === 4 ? (p.top > 0 ? TOP.id : null) : i === 3 ? STREAKS[p.bonus - 1]?.id ?? null : p.earned[i] > 0 ? p.kit.streaks[i] ?? null : null; }

  /** where something would go if you called it now, looking this way */
  spot(p: Player, id: StreakId, yaw: number, pitch: number): Spot {
    const S = this.m.space, M = this.m.map, falls = id === 'care' || id === 'overclock', far = id === 'turncoat' ? 5 : id === 'gridlock' ? 16 : 28, r = id === 'overclock' ? 0.95 : id === 'care' ? 0.6 : 0.4, tall = id === 'overclock' ? 2.6 : 1.3;
    const e = eyeOf(p), d = forwardOf(yaw, pitch), t = Math.max(0, Math.min(S.ray(e, d, far).t, far) - 0.35), at = { x: e.x + d.x * t, y: e.y + d.y * t, z: e.z + d.z * t }; at.x = clamp(at.x, r + 0.4 - M.halfX, M.halfX - r - 0.4), at.z = clamp(at.z, r + 0.4 - M.halfZ, M.halfZ - r - 0.4); const aimed = { ...at }; let missed: Spot | null = null;
    // indoors it comes through an opening: the nearest one with room under it
    for (const gap of falls && M.gaps ? [...M.gaps].sort((a, b) => Math.hypot(a.x - aimed.x, a.z - aimed.z) - Math.hypot(b.x - aimed.x, b.z - aimed.z)).slice(0, 4) : [null]) {
    Object.assign(at, aimed); if (gap) { at.x = clamp(at.x, gap.x - gap.w / 2 + r, gap.x + gap.w / 2 - r); at.z = clamp(at.z, gap.z - gap.d / 2 + r, gap.z + gap.d / 2 - r); at.y = Math.min(at.y, M.solids.some((q) => q.kind === 'ceiling' && q.soft && Math.hypot(q.x - gap.x, q.z - gap.z) < 0.1) ? 2 : Math.max(2, S.ground(at.x, at.z) + 0.1)); }
    // the nearest place with room for it, within a couple of steps
    for (let ring = 0; ring <= (gap ? 8 : 5); ring++) for (let k = 0; k < (ring ? 10 : 1); k++) {
      const a = (k / 10) * 6.283, x = at.x + Math.cos(a) * ring * 0.45, z = at.z + Math.sin(a) * ring * 0.45, y = S.floor(x, at.y + 0.1, z, 0.35, 0.1); if (Math.abs(x) > M.halfX - r - 0.3 || Math.abs(z) > M.halfZ - r - 0.3 || S.blocked(x, y, z, tall, 0.3, r)) continue;
      if (gap && (Math.abs(x - gap.x) > gap.w / 2 - r || Math.abs(z - gap.z) > gap.d / 2 - r)) continue; if (falls ? S.ray({ x, y: y + 0.4, z }, { x: 0, y: 1, z: 0 }, 60).t < 60 : !S.clear(e, { x, y: y + 0.5, z })) continue; return { x, y, z, ok: true };
    }
    missed ??= { ...at, y: S.floor(at.x, at.y + 0.1, at.z, 0.35, 0.1), ok: false };
    }
    return missed!;
  }
  private botSpot(p: Player, id: StreakId): Spot | null { const q = this.nearest(p, p); if (id === 'care' || id === 'turncoat' || !q) return [0, 1.5, 3, 4.5].map((a) => this.spot(p, id, p.yaw + a, -0.6)).find((s) => s.ok) ?? null; const s = this.spot({ ...q, height: q.height }, id, this.random() * 6.28, -1.2); return s.ok ? s : null; }

  /** the button for one of them. While you are steering something, any of them sets it off or lets go of it */
  press(p: Player, i: number, yaw = p.yaw, pitch = p.pitch) {
    if (this.m.phase !== 'live' || !p.alive) return; if (p.steer) { const s = this.list.find((q) => q.id === p.steer); if (s && s.age > 0.4) { if (s.kind === 'hellfall') this.split(s, p); else if (s.kind === 'hotwire') this.wreck(s); else this.drop(s); } return; }
    const id = this.held(p, i); if (!id) return; let at: Spot | null = null; if (streakOf(id).place) { at = p.bot ? this.botSpot(p, id) : this.spot(p, id, yaw, pitch); if (!at?.ok) return; }
    if (i === 3) p.bonus = 0; else if (i === 4) p.top = 0; else p.earned[i]--; p.protection = 0; this.say(p.id, id, 'call'); if (i === 3) this.m.insanity?.deployed(id); this.call(p, id, at ?? { x: p.x, y: p.y, z: p.z });
  }
  /** a clear patch of floor beside you */
  private beside(p: Player, a: number, far: number): Vec3 { const S = this.m.space; for (let k = 0; k < 8; k++) { const d = forwardOf(p.yaw + a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8, 0), x = p.x + d.x * far, z = p.z + d.z * far; if (S.blocked(x, p.y, z, 0.8, 0.4, 0.34) || !S.clear({ x: p.x, y: p.y + 0.5, z: p.z }, { x, y: p.y + 0.5, z })) continue; return { x, y: S.floor(x, p.y, z), z }; } return { x: p.x, y: p.y, z: p.z }; }
  private call(p: Player, id: StreakId, at: Vec3) {
    const M = this.m.map, ride = (s: Strike) => { if (!p.bot) p.steer = s.id; };
    switch (id) {
      case 'signal': case 'blackout': case 'takeover': case 'killswitch': case 'singularity': {
        this.list = this.list.filter((q) => q.kind !== id || q.who !== p.id); this.add(p, id, { x: 0, y: id === 'singularity' ? 17 : 25, z: 0 });
        if (id === 'blackout') for (const s of [...this.list]) if (this.m.get(s.who)?.team !== p.team && (HULL[s.kind] || s.kind === 'signal' || s.kind === 'reaper')) { this.drop(s); if (HULL[s.kind]) this.m.events.push({ type: 'boom', at: { x: s.x, y: s.y + 0.4, z: s.z } }); } break;
      }
      case 'stray': this.list = this.list.filter((q) => q.kind !== id || q.who !== p.id); this.add(p, id, { x: p.x, y: p.y + 1.6, z: p.z }, p.yaw).wait = 0.8; break;
      case 'care': case 'overclock': { const s = this.add(p, id, { ...at, y: at.y + 36 }, this.random() * 6.28); s.to = { ...at }; s.wait = 1; if (id === 'overclock') s.felt = new Map(); break; }
      case 'rats': for (let k = 0; k < SX.rats.count; k++) this.add(p, id, this.beside(p, (k - 1) * 0.9, 1.2), p.yaw).think = k * 0.13; break;
      case 'turncoat': this.add(p, id, at, p.yaw).wait = 0.9; break;
      case 'gridlock': this.add(p, id, at).wait = 0.7; break;
      case 'hotwire': ride(this.add(p, id, this.beside(p, 0, 1.4), p.yaw)); break;
      case 'nest': {
        const c = this.lookout(p), f = this.face(p, c); const s = this.add(p, id, c, f.yaw, 0); s.wait = 0.6; ride(s); break;
      }
      case 'overwatch': case 'gunner': { const s = this.add(p, id, { x: 0, y: SX.overwatch.high, z: 0 }); s.yaw = this.random() * 6.28; s.wait = 1.8; this.circle(s, SX[id].time); if (id === 'gunner') ride(s); break; }
      case 'hound': this.add(p, id, this.beside(p, 0, 1.5), p.yaw).wait = 0.5; break;
      case 'reaper': for (let k = 0; k < SX.reaper.count; k++) { const s = this.add(p, id, { x: ((k % 3) - 1) * M.halfX * 0.6, y: 0, z: (k < 3 ? -1 : 1) * M.halfZ * 0.5 }); s.wait = 1.2; s.foe = k; } break;
      case 'hellfall': {
        const from = { x: p.x * 0.4, y: SX.hellfall.height, z: p.z * 0.4 }; let yaw = p.yaw, pitch = -1.15; const foes = this.foes(p), q = foes[Math.floor(this.random() * foes.length)];
        // under a roof, start over an opening. Bots don't steer: they send it at someone and hope
        const near = M.gaps?.slice().sort((a, b) => Math.hypot(a.x - (q ?? p).x, a.z - (q ?? p).z) - Math.hypot(b.x - (q ?? p).x, b.z - (q ?? p).z))[0]; if (near) { from.x = near.x; from.z = near.z + 8; }
        if (p.bot) { const to = near ?? q ?? { x: 0, z: 0 }, dx = to.x - from.x + (this.random() - 0.5) * 5, dz = to.z - from.z + (this.random() - 0.5) * 5; yaw = Math.atan2(-dx, -dz); pitch = -Math.atan2(from.y, Math.hypot(dx, dz)); }
        ride(this.add(p, id, from, yaw, pitch));
      }
    }
  }
  steer(p: Player, c: Command) {
    const s = this.list.find((q) => q.id === p.steer); if (!s) { p.steer = 0; return; } s.ctl = c; if (s.kind !== 'hellfall') return; const T = SX.hellfall.turn * TICK; s.yaw += clamp(wrap(c.yaw - s.yaw), -T * 1.6, T * 1.6); s.pitch += clamp(clamp(c.pitch, -1.5, -0.3) - s.pitch, -T, T);
  }
  private split(s: Strike, p: Player) {
    this.drop(s); const B = SX.bomblet, a0 = this.random() * 6.28;
    for (let i = 0; i < B.count; i++) { const r = i ? B.cone * (i % 2 ? 1 : 0.6) : 0, a = a0 + (i / (B.count - 1)) * 6.283; this.add(p, 'bomblet', { x: s.x, y: s.y, z: s.z }, s.yaw + (Math.cos(a) * r) / Math.max(0.3, Math.cos(s.pitch)), clamp(s.pitch + Math.sin(a) * r, -1.55, -0.2)); }
  }
  /** flies in from far off, circles, and leaves the same way. Under a roof it keeps close over the openings */
  private circle(s: Strike, time: number) { const H = this.m.map, k = H.gaps ? 0.34 : 0.72, off = Math.max(0, 1 - s.age / 2, 1 - (time - s.age) / 1.6), far = k + off * off * 3; s.x = Math.cos(s.yaw) * H.halfX * far; s.z = Math.sin(s.yaw) * H.halfZ * far; s.y = SX.overwatch.high - (H.gaps ? 3 : 0) + off * off * 12; }

  /* ---------- being shot at ---------- */
  /** a bullet from `from`: does it meet someone else's machine before `t`? */
  shot(p: Player, from: Vec3, d: Vec3, t: number): { s: Strike; t: number } | null {
    let best: { s: Strike; t: number } | null = null;
    for (const s of this.list) { const H = HULL[s.kind]; if (!H || this.m.get(s.who)?.team === p.team) continue; const x = s.x - from.x, y = s.y + H[2] - from.y, z = s.z - from.z, along = x * d.x + y * d.y + z * d.z, off = x * x + y * y + z * z - along * along; if (along > 0 && along < t && off < H[1] ** 2) { t = along; best = { s, t }; } }
    return best;
  }
  hit(s: Strike, by: Player, amount: number) { s.health -= amount; this.m.events.push({ type: 'hit', by: by.id, head: false, kill: false, target: true, distance: 0 }); if (s.health > 0 || !this.list.includes(s)) return; this.say(by.id, s.kind as StreakId, 'down'); if (s.kind === 'hotwire') this.wreck(s); else { this.drop(s); this.m.events.push({ type: 'boom', at: { x: s.x, y: s.y + (HULL[s.kind]?.[2] ?? 0), z: s.z } }); } }
  /** an explosion, for whatever machines the other side has nearby */
  blast(at: Vec3, by: Player, damage: number, radius: number) { for (const s of [...this.list]) { const H = HULL[s.kind]; if (!H || this.m.get(s.who)?.team === by.team) continue; const d = Math.max(0, Math.hypot(s.x - at.x, s.y + H[2] - at.y, s.z - at.z) - H[1]); if (d < radius) this.hit(s, by, damage * (1 - d / (radius + 0.8))); } }
  private wreck(s: Strike) { this.drop(s); const by = this.m.get(s.who); if (by) this.m.explode({ x: s.x, y: s.y + 0.5, z: s.z }, by, { damage: SX.hotwire.blast, radius: SX.hotwire.wide, self: 0.5, name: 'Hotwire' }); }

  /* ---------- what they have in common ---------- */
  private aimAt(from: Vec3, to: Vec3): Vec3 { const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; }
  /** one round, straight. Says where it ended and whom it met */
  private fire(by: Player, kind: StreakId, from: Vec3, d: Vec3, most = 90): { at: Vec3; v: Player | null; t: number } { let t = Math.min(most, this.m.space.ray(from, d, most).t), v: Player | null = null; for (const f of this.foes(by)) { const h = this.m.meets(from, d, f); if (h !== null && h < t) { t = h; v = f; } } const at = { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }; this.m.events.push({ type: 'strafe', who: by.id, kind, from, to: at }); return { at, v, t }; }
  private count(by: Player, from: Vec3) { return this.foes(by).filter((q) => this.sees(from, q, 90)).length; }
  /** which way to look from a perch: at whoever has the most company there, or the middle of the map */
  face(by: Player, from: Vec3): { yaw: number; pitch: number } {
    const all = this.foes(by).filter((q) => this.sees(from, q, 90)), near = (q: Player) => all.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9).length, q = all.sort((a, b) => near(b) - near(a))[0], d = this.aimAt(from, q ? { x: q.x, y: q.y + 1, z: q.z } : { x: 0, y: 0.5, z: Math.abs(from.x) + Math.abs(from.z) < 1 ? 6 : 0 });
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.max(-1.3, Math.asin(d.y)) };
  }
  /** worked out once a map, before a match starts: it takes a phone a moment */
  private get perches() { return PERCHES.get(this.m.map.id); } private set perches(v) { PERCHES.set(this.m.map.id, v!); }
  ready() { const p = this.m.players[0]; if (p && !this.perches) this.lookout(p); }
  /** Where the Crow's Nest hangs. Every perch over the map is scored once by how much ground it can see; the pick is the one that sees the most people right now, on the best ground. */
  private lookout(p: Player): Vec3 {
    const M = this.m.map, S = this.m.space;
    if (!this.perches) {
      const floor: Vec3[] = [], at: Vec3[] = [], levels = [...new Set(M.spawns.map((q) => Math.round(q.y)))]; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = (i / 8 - 0.5) * 1.84 * M.halfX, z = (j / 8 - 0.5) * 1.84 * M.halfZ; for (const l of levels) { const y = S.floor(x, l + 0.6, z); if (Math.abs(y - l) < 1 && !S.blocked(x, y, z, 1.7)) floor.push({ x, y: y + 1.1, z }); } }
      for (const g of M.gaps ?? []) { const net = M.solids.filter((k) => k.kind === 'ceiling' && k.soft && k.x === g.x && k.z === g.z).sort((a, b) => a.b! - b.b!)[0], y = net ? net.b! - 0.45 : S.floor(g.x, 6, g.z) + 5; for (const u of g.w > 7 ? [-0.36, 0, 0.36] : [0]) for (const v of g.d > 7 ? [-0.36, 0, 0.36] : [0]) at.push({ x: g.x + u * g.w, y, z: g.z + v * g.d }); }
      for (const u of [-0.78, -0.4, 0, 0.4, 0.78]) for (const v of [-0.78, 0, 0.78]) for (const y of [SX.nest.high, SX.nest.high + 6]) if (S.ground(u * M.halfX, v * M.halfZ) < y - 2) at.push({ x: u * M.halfX, y, z: v * M.halfZ });
      this.perches = at.map((a) => ({ at: a, share: floor.filter((f) => Math.hypot(f.x - a.x, f.z - a.z) < 85 && S.clear(a, f)).length / (floor.length || 1) })).sort((a, b) => b.share - a.share).slice(0, 14);
    }
    const n = this.foes(p).length; const all = this.perches!; let best = all[0], top = -1; for (const q of all) { const v = this.count(p, q.at) + q.share * Math.max(2, n * 0.6); if (v > top) { top = v; best = q; } } return { ...best.at };
  }
  private sees(from: Vec3, q: Player, range: number) { return !cold(q) && Math.hypot(q.x - from.x, q.y - from.y, q.z - from.z) < range * q.veil && this.m.sees(from, { x: q.x, y: q.y + q.height * 0.6, z: q.z }); }
  /** bursts at whoever it can see. It lags behind anyone who keeps moving */
  private strafe(s: Strike, by: Player, from: Vec3, G: Gun, ready: (q: Player) => boolean = () => true) {
    if ((s.wait -= TICK) > 0) return; const id = s.kind as StreakId;
    if (s.left <= 0) { const seen = this.hunted(by).filter((q) => this.sees(from, q, G.range)), was = seen.find((q) => q.id === s.foe), q = was ?? seen[Math.floor(this.random() * seen.length)]; s.wait = 0.25; s.foe = q ? q.id : -1; if (q) s.left = G.burst; return; }
    const q = this.m.get(s.foe); if (!q?.alive || cold(q)) { s.left = 0; s.foe = -1; s.wait = G.rest; return; } if (!ready(q)) return; if (--s.left <= 0) { s.wait = G.rest; if (id === 'overwatch') s.foe = -1; } else s.wait = G.every;
    const r = () => (this.random() + this.random() - 1) * G.spread * 2, d = this.aimAt(from, { x: q.x - q.vx * 0.11 + r(), y: q.y + q.height * 0.6 + r() * 0.8, z: q.z - q.vz * 0.11 + r() }), h = this.fire(by, id, from, d, G.range + 5); if (h.v) this.m.damage(h.v, by, G.damage, false, d, h.at, h.t, streakOf(id).name);
  }
  /** a machine on the ground, going somewhere */
  private run(s: Strike, to: Vec3, speed: number, turn: number) {
    if ((s.think = (s.think ?? 0) - TICK) <= 0 || !s.path) { s.think = 0.45; s.path = this.nav.straight(s, to, this.m.space) ? [{ x: to.x, y: to.y, z: to.z }] : this.nav.path(s, to, this.m.space).slice(1); }
    const P = s.path; while (P.length > 1 && Math.hypot(P[0].x - s.x, P[0].z - s.z) < 0.5) P.shift(); const n = P[0]; if (!n) { this.roll(s, 0, 0); return; } const a = Math.atan2(-(n.x - s.x), -(n.z - s.z)), off = wrap(a - s.yaw); s.yaw = wrap(s.yaw + clamp(off, -turn * TICK, turn * TICK)); const d = forwardOf(a, 0), k = speed * (Math.abs(off) > 1.2 ? 0.35 : 1); this.roll(s, d.x * k, d.z * k);
  }
  private roll(s: Strike, vx: number, vz: number) { const S = this.m.space; s.x += vx * TICK; s.z += vz * TICK; S.resolve(s, 0.8, 0.5, 0.33); const M = this.m.map; s.x = clamp(s.x, 0.4 - M.halfX, M.halfX - 0.4); s.z = clamp(s.z, 0.4 - M.halfZ, M.halfZ - 0.4); const f = S.floor(s.x, s.y + 0.05, s.z, 0.5, 0.15); if (s.y > f + 0.02) { s.vy = (s.vy ?? 0) - 20 * TICK; s.y = Math.max(f, s.y + s.vy * TICK); if (s.y === f) s.vy = 0; } else { s.vy = 0; s.y += (f - s.y) * 0.45; } }
  /** falling to its spot. True once it has landed */
  private falls(s: Strike, by: Player, speed: number, wide: number) { if (s.wait <= 0) return true; const T = s.to!; s.y = Math.max(T.y, s.y - (speed * (s.kind === 'care' ? Math.min(1, 0.25 + (s.y - T.y) * 0.12) : 1)) * TICK); if (s.y > T.y) return false; s.wait = 0; s.age = 0; for (const q of this.foes(by)) if (Math.hypot(q.x - s.x, q.z - s.z) < wide && Math.abs(q.y - s.y) < 2.4) this.m.damage(q, by, 1000, false, { x: 0, y: -0.5, z: 0 }, { x: q.x, y: q.y + 1, z: q.z }, 0, streakOf(s.kind).name); if (s.kind === 'overclock') this.m.events.push({ type: 'boom', at: { x: s.x, y: s.y + 0.2, z: s.z } }); else this.m.events.push({ type: 'land', kind: 'mine', at: { x: s.x, y: s.y, z: s.z }, speed: 12 }); return true; }

  step() {
    const m = this.m; for (const p of m.players) if (!p.alive) this.born.delete(p.id); else if (!this.born.has(p.id)) this.born.set(p.id, m.time); if (m.phase !== 'live') { this.list = []; for (const p of m.players) p.steer = 0; return; }
    for (const p of m.players) if (p.bot && p.alive && (p.top > 0 || p.bonus > 0 || p.earned.some((n) => n > 0)) && this.random() < TICK * 0.4) this.press(p, p.top > 0 ? 4 : p.bonus > 0 ? 3 : p.earned.findIndex((n) => n > 0));
    for (const s of [...this.list]) {
      if (!this.list.includes(s)) continue; const by = m.get(s.who); if (!by) { this.drop(s); continue; } s.age += TICK;
      const auto = by.bot, c = s.ctl; if (PILOTED.has(s.kind) && s.kind !== 'hellfall' && !auto && by.steer !== s.id) { if (s.kind === 'hotwire') this.wreck(s); else this.drop(s); continue; }
      const time = (SX[s.kind] as { time?: number }).time ?? Infinity; if (s.age > time && s.kind !== 'singularity' && !(s.to && s.wait > 0)) { if (s.kind === 'hotwire') this.wreck(s); else if (s.kind === 'rats') this.burst(s, by); else this.drop(s); continue; }
      switch (s.kind) {
        case 'overwatch': s.yaw += SX.overwatch.round * TICK; this.circle(s, time); this.strafe(s, by, { x: s.x, y: s.y - 0.9, z: s.z }, SX.overwatch); break;
        case 'stray': {
          if (!by.alive) { this.drop(s); break; } const S = SX.stray, d = forwardOf(by.yaw + 0.5, 0), e = eyeOf(by), want = { x: by.x - d.x * S.back, y: Math.min(by.y + S.high, m.space.roof(by.x, by.y + 1, by.z) - 0.35), z: by.z - d.z * S.back }, dir = this.aimAt(e, want), l = Math.hypot(want.x - e.x, want.y - e.y, want.z - e.z), t = Math.min(l, Math.max(0, m.space.ray(e, dir, l + 0.4).t - 0.4)), k = 1 - Math.exp(-TICK * 5);
          s.x += (e.x + dir.x * t - s.x) * k; s.y += (e.y + dir.y * t + Math.sin(s.age * 2.3) * 0.06 - s.y) * k; s.z += (e.z + dir.z * t - s.z) * k; const q = m.get(s.foe), to = q?.alive ? Math.atan2(-(q.x - s.x), -(q.z - s.z)) : by.yaw; s.yaw = wrap(s.yaw + clamp(wrap(to - s.yaw), -7 * TICK, 7 * TICK)); this.strafe(s, by, { x: s.x, y: s.y - 0.12, z: s.z }, S); break;
        }
        case 'turncoat': {
          const S = SX.turncoat, from = { x: s.x, y: s.y + 0.98, z: s.z }, q = m.get(s.foe); let want = s.yaw + Math.sin(s.age * 0.9) * 0.02, up = 0; if (q?.alive && !cold(q)) { want = Math.atan2(-(q.x - s.x), -(q.z - s.z)); up = Math.atan2(q.y + 0.9 - from.y, Math.hypot(q.x - s.x, q.z - s.z)); }
          s.yaw = wrap(s.yaw + clamp(wrap(want - s.yaw), -S.turn * TICK, S.turn * TICK)); s.pitch += clamp(up - s.pitch, -2.5 * TICK, 2.5 * TICK); this.strafe(s, by, from, S, (f) => Math.abs(wrap(Math.atan2(-(f.x - s.x), -(f.z - s.z)) - s.yaw)) < 0.14); break;
        }
        case 'rats': { const q = this.nearest(by, s); if (!q) { this.roll(s, 0, 0); break; } this.run(s, q, SX.rats.speed, 9); if (Math.hypot(q.x - s.x, q.z - s.z) < SX.rats.near && Math.abs(q.y - s.y) < 1.2) this.burst(s, by); break; }
        case 'hound': {
          const H = SX.hound, q = this.nearest(by, s); s.wait -= TICK; if (!q || (s.wait > H.every - 0.3 && s.age > 0.6)) { this.roll(s, 0, 0); break; } const d = Math.hypot(q.x - s.x, q.z - s.z); if (d > 0.95) this.run(s, q, H.speed, 8); else this.roll(s, 0, 0);
          if (d < H.reach && Math.abs(q.y - s.y) < 1.3 && s.wait <= 0 && m.space.clear({ x: s.x, y: s.y + 0.7, z: s.z }, { x: q.x, y: q.y + 0.8, z: q.z })) { s.wait = H.every; const v = { x: (q.x - s.x) / (d || 1), y: 0.2, z: (q.z - s.z) / (d || 1) }; m.events.push({ type: 'strafe', who: by.id, kind: 'hound', from: { x: s.x, y: s.y + 0.6, z: s.z }, to: { x: q.x, y: q.y + 0.9, z: q.z } }); m.damage(q, by, H.damage, false, v, { x: q.x, y: q.y + 0.8, z: q.z }, d, 'Hound'); if (!q.alive) s.wait = H.rest; } break;
        }
        case 'hotwire': {
          const H = SX.hotwire; s.wait -= TICK; let look = c ? forwardOf(c.yaw, clamp(c.pitch, -0.6, 0.6)) : forwardOf(s.yaw, 0), shoot = !!c?.fire; const from = { x: s.x, y: s.y + 1.02, z: s.z };
          if (auto) { const q = this.nearest(by, s); if (q) { this.run(s, q, H.speed * 0.8, H.turn); shoot = this.sees(from, q, 25); look = this.aimAt(from, { x: q.x + this.random() - 0.5, y: q.y + 0.6, z: q.z + this.random() - 0.5 }); shoot &&= s.wait < -0.8; } }
          else if (c) { const go = Math.hypot(c.forward, c.right) > 0.1, a = go ? c.yaw + Math.atan2(-c.right, c.forward) : s.yaw, d = forwardOf(a, 0), k = go ? H.speed * Math.min(1, Math.hypot(c.forward, c.right)) : 0; s.yaw = wrap(s.yaw + clamp(wrap(a - s.yaw), -H.turn * 2 * TICK, H.turn * 2 * TICK)); this.roll(s, d.x * k, d.z * k); } else this.roll(s, 0, 0);
          if (this.list.includes(s)) s.pitch = clamp(s.health / HULL.hotwire![0], 0, 1); if (shoot && s.wait <= 0) { s.wait = H.every; s.left = 1; const h = this.fire(by, 'hotwire', from, look, 60); m.explode({ x: h.at.x - look.x * 0.15, y: h.at.y - look.y * 0.15, z: h.at.z - look.z * 0.15 }, by, { damage: H.damage, radius: H.radius, self: 0.4, name: 'Hotwire' }); } break;
        }
        case 'nest': {
          // nobody to shoot at for a moment, or most of them somewhere it can't see: it swings to a better perch
          const seen = this.count(by, s), all = this.foes(by).length; s.left = all && seen < Math.ceil(all / 2) ? s.left + TICK : 0;
          if (s.left > (seen ? 3 : 1)) { s.left = 0; const c = this.lookout(by); if (this.count(by, c) > seen && Math.hypot(c.x - s.x, c.z - s.z) > 2.5) { Object.assign(s, c); s.wait = Math.max(s.wait, 0.35); } }
          s.wait -= TICK; s.pitch = clamp(s.wait / SX.nest.every, 0, 1); let d: Vec3 | null = null; if (auto) { if (s.wait < -1) { const q = this.foes(by).find((f) => this.sees(s, f, 80)); if (q) { const k = this.random() < 0.55 ? 0 : 0.7; d = this.aimAt(s, { x: q.x + (this.random() - 0.5) * k, y: q.y + 0.9, z: q.z + k }); s.yaw = Math.atan2(-d.x, -d.z); } } } else if (c) { s.yaw = c.yaw; if (c.fire) d = forwardOf(c.yaw, c.pitch); }
          if (!d || s.wait > 0) break; s.wait = SX.nest.every; const h = this.fire(by, 'nest', { x: s.x + d.x * 0.6, y: s.y + d.y * 0.6, z: s.z + d.z * 0.6 }, d, 120); if (h.v) m.damage(h.v, by, 200, false, d, h.at, h.t, "Crow's Nest"); break;
        }
        case 'gunner': {
          const G = SX.gunner; s.yaw += SX.overwatch.round * 0.8 * TICK; this.circle(s, time); s.wait -= TICK; s.left = Math.max(0, s.left - G.cool * TICK); s.pitch = Math.min(1, s.left); const from = { x: s.x, y: s.y - 1.1, z: s.z }; let d: Vec3 | null = null;
          if (auto) { const q = this.foes(by).find((f) => this.sees(from, f, 60)), r = () => (this.random() - 0.5) * 3; if (q && s.wait < -0.25) d = this.aimAt(from, { x: q.x + r(), y: q.y + 0.4, z: q.z + r() }); } else if (c?.fire) d = forwardOf(c.yaw + (this.random() - 0.5) * 0.012, c.pitch + (this.random() - 0.5) * 0.012);
          if (!d || s.wait > 0) break; s.left += G.heat; s.wait = s.left >= 1 ? 1.5 : G.every; const h = this.fire(by, 'gunner', from, d); m.explode({ x: h.at.x - d.x * 0.15, y: h.at.y - d.y * 0.15, z: h.at.z - d.z * 0.15 }, by, { damage: G.damage, radius: G.radius, self: 0.4, name: 'Door Gunner' }); break;
        }
        case 'care': {
          const K = SX.care; if (!this.falls(s, by, K.fall, 0.85)) break; const near = m.players.filter((q) => q.alive && Math.hypot(q.x - s.x, q.z - s.z) < (q.bot && q === by ? 7 : K.reach) && Math.abs(q.y - s.y) < 1.6).sort((a, b) => +(b.team === by.team) - +(a.team === by.team))[0]; if (!near) { s.left = Math.max(0, s.left - TICK * 2); break; } if (s.foe !== near.id) { s.foe = near.id; s.left = 0; }
          if ((s.left += TICK) < (near.team === by.team ? K.mine : K.theirs)) break; this.drop(s); const all = STREAKS.filter((q) => q.id !== 'care' && !q.free); let pick = this.random() * all.reduce((n, q) => n + 1 / q.kills, 0), got = all[0]; for (const q of all) if ((pick -= 1 / q.kills) <= 0) { got = q; break; } near.bonus = STREAKS.indexOf(got) + 1; this.say(near.id, got.id, 'ready'); break;
        }
        case 'overclock': {
          const O = SX.overclock; if (!this.falls(s, by, O.fall, 1.5)) break; s.left = Math.min(1, s.age / 8); const beat = Math.floor(s.age / 0.5) !== Math.floor((s.age - TICK) / 0.5);
          for (const q of m.players) { const F = s.felt!, was = F.get(q.id) ?? 0, on = q.alive && q.team !== by.team && q.protection <= 0 && Math.hypot(q.x - s.x, q.z - s.z) < O.radius && Math.abs(q.y - s.y) < 5; if (!on) { if (was) F.set(q.id, q.alive ? Math.max(0, was - TICK * 1.5) : 0); continue; } F.set(q.id, was + TICK); if (beat) m.damage(q, by, Math.min(O.most, O.from + was * O.gain) * 0.5 * soaked(q, 'fire'), false, { x: 0, y: 0.3, z: 0 }, { x: q.x, y: q.y + 1, z: q.z }, 0, 'Overclock'); } break;
        }
        case 'gridlock': { const G = SX.gridlock; if ((s.wait -= TICK) > 0) break; const beat = (s.left -= TICK) <= 0; if (beat) s.left = G.every; for (const q of this.foes(by)) if (Math.hypot(q.x - s.x, q.z - s.z) < G.radius && Math.abs(q.y - s.y) < 1.6) { q.slowed = 0.5; if (beat) { m.events.push({ type: 'strafe', who: by.id, kind: 'gridlock', from: { x: s.x, y: s.y + 1.4, z: s.z }, to: { x: q.x, y: q.y + 0.7, z: q.z } }); m.damage(q, by, G.damage, false, { x: 0, y: 0.4, z: 0 }, { x: q.x, y: q.y + 0.7, z: q.z }, 0, 'Gridlock'); } } break; }
        case 'takeover': this.spikes(s, by); break;
        case 'reaper': {
          const R = SX.reaper, foes = this.foes(by), prey = this.hunted(by), q = prey.length ? prey[s.foe % prey.length] : null; if (s.wait > 0) { s.wait -= TICK; s.left = 0; break; } if (q) { const dx = q.x - s.x, dz = q.z - s.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, R.speed * TICK); s.x += (dx / l) * v; s.z += (dz / l) * v; } s.y = this.m.space.ground(s.x, s.z);
          if ((s.left -= TICK) > 0) break; s.left = R.every; for (const f of foes) if (Math.hypot(f.x - s.x, f.z - s.z) < R.radius && this.sky.clear({ x: f.x, y: 40, z: f.z }, { x: f.x, y: f.y + f.height, z: f.z })) m.damage(f, by, R.damage, false, { x: 0, y: 0.6, z: 0 }, { x: f.x, y: f.y + 1, z: f.z }, 0, 'Reaper Grid'); break;
        }
        case 'killswitch': {
          const K = SX.killswitch, at = K.first + Math.min(s.left, 1) * K.gap; s.wait = at - s.age;
          if ([K.first, K.first + K.gap].some((t) => Math.abs(s.age - t) < K.rumble) && Math.floor(s.age / K.every) !== Math.floor((s.age - TICK) / K.every)) this.rumble();
          if (s.left < 2 && s.age >= at) { s.left++; this.cut(by); } if (s.age > K.first + K.gap + K.rumble + 0.2) this.drop(s); break;
        }
        case 'singularity': {
          // nothing stops it. When the countdown ends, the caller's side has won
          s.left = Math.min(1, s.age / SX.singularity.time); if (s.age < SX.singularity.time) break; this.drop(s);
          if (Number.isFinite(m.rules.limit)) m.scores[by.team] = Math.max(m.scores[by.team], m.rules.limit, ...m.scores.map((n, i) => (i === by.team ? 0 : n + 1)));
          else for (const q of m.players) if (q.alive && q.team !== by.team) { q.protection = 0; m.damage(q, by, 9999, false, { x: 0, y: 1.6, z: 0 }, { x: q.x, y: q.y + 1, z: q.z }, 0, 'Singularity', true); } break;
        }
        case 'hellfall': case 'bomblet': {
          const big = s.kind === 'hellfall', H = SX.hellfall, B = SX.bomblet, v = big ? H.speed + H.gain * s.age : B.speed, d = forwardOf(s.yaw, s.pitch), far = v * TICK, h = m.space.ray(s, d, far + 0.3), low = m.space.ground(s.x, s.z);
          s.x += d.x * Math.min(far, h.t); s.y += d.y * Math.min(far, h.t); s.z += d.z * Math.min(far, h.t); if (h.t > far && s.y > low + 0.1 && s.age < 12) continue;
          this.drop(s); const at = { x: s.x - d.x * 0.2, y: Math.max(low + 0.3, s.y - d.y * 0.3), z: s.z - d.z * 0.2 }, K = big ? H : B; m.explode(at, by, { damage: K.damage, radius: K.radius, self: K.self, name: 'Hellfall' }); if (big) for (const [x, z] of [[2, 1], [-1.6, 1.8], [0.2, -2.2]]) m.events.push({ type: 'boom', at: { x: at.x + x, y: at.y + 0.4, z: at.z + z } });
        }
      }
    }
  }
  /** Kill Switch: one blast somewhere on the map, for show */
  private rumble() { const M = this.m.map, x = (this.random() * 2 - 1) * M.halfX * 0.85, z = (this.random() * 2 - 1) * M.halfZ * 0.85; this.m.events.push({ type: 'boom', at: { x, y: this.m.space.floor(x, 40, z, 0.3) + 0.3, z } }); }
  /** Kill Switch: every enemy, wherever they are, straight back in the fight */
  private cut(by: Player) { const m = this.m; for (const q of m.players) if (q.alive && q.team !== by.team) { q.protection = 0; m.damage(q, by, 9999, false, { x: 0, y: 1.4, z: 0 }, { x: q.x, y: q.y + 1, z: q.z }, 0, 'Kill Switch', true); if (!q.alive) q.respawn = Math.min(q.respawn, SX.killswitch.back); } }
  private burst(s: Strike, by: Player) { const R = SX.rats; this.drop(s); this.m.explode({ x: s.x, y: s.y + 0.35, z: s.z }, by, { damage: R.damage, radius: R.radius, self: R.self, name: 'Rat Pack' }); }
  /** Takeover: anyone who lingers by a wall gets run through, and the walls bristle everywhere else for show */
  private spikes(s: Strike, by: Player) {
    const m = this.m, X = SX.takeover, F = (s.felt ??= new Map());
    const out = (x: number, y: number, z: number, a: number, far: number) => { const d = { x: Math.cos(a), y: 0, z: Math.sin(a) }, h = m.space.ray({ x, y, z }, d, far); return h.t < far && Math.abs(h.normal.y) < 0.3 ? { at: { x: x + d.x * h.t, y, z: z + d.z * h.t }, n: h.normal, t: h.t } : null; }, grow = (w: { at: Vec3; n: Vec3 }) => this.add(by, 'spike', w.at, Math.atan2(-w.n.x, -w.n.z));
    for (const q of this.hunted(by)) {
      const was = F.get(q.id) ?? 0; if (was < 0) { F.set(q.id, was + TICK); continue; } if (!m.space.blocked(q.x, q.y, q.z, 1.4, 0.7, X.near)) { if (was) F.set(q.id, Math.max(0, was - TICK)); continue; } if (was + TICK < X.wait) { F.set(q.id, was + TICK); continue; }
      const w = Array.from({ length: 12 }, (_, k) => out(q.x, q.y + 0.9, q.z, (k / 12) * 6.283, 1.6)).filter((k) => !!k).sort((a, b) => a!.t - b!.t)[0]; if (!w) { F.set(q.id, 0); continue; } F.set(q.id, -X.rest); grow(w); m.damage(q, by, X.damage, false, { x: w.n.x, y: 0.3, z: w.n.z }, { x: q.x, y: q.y + 0.9, z: q.z }, 0, 'Takeover');
    }
    if ((s.left -= TICK) > 0) return; s.left = 0.13; const all = m.players.filter((q) => q.alive), q = all[Math.floor(this.random() * all.length)]; if (!q) return; const w = out(q.x, q.y + 0.3 + this.random() * 1.6, q.z, this.random() * 6.283, 9); if (w && w.t > 1.8) grow(w);
  }
}
