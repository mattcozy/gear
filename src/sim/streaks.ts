// Killstreaks: what a run of kills in one life earns you, and what each one does. Rogue machines turned to your side for a moment.
import type { Match } from './match';
import type { Command, Player } from './player';
import { eyeOf, forwardOf } from './player';
import { Space, clamp, wrap, type Vec3 } from './solid';
import { TICK } from './tuning';

export type StreakId = 'signal' | 'hellfall' | 'overwatch';
export interface Streak { id: StreakId; name: string; kills: number; about: string }
/** cheapest first */
export const STREAKS: Streak[] = [
  { id: 'signal', name: 'Dead Signal', kills: 3, about: 'A hijacked satellite shows every enemy on your side\'s radar for 20 seconds.' },
  { id: 'hellfall', name: 'Hellfall', kills: 5, about: 'Steer a missile down from the sky. Fire to split it into a cluster.' },
  { id: 'overwatch', name: 'Overwatch', kills: 7, about: 'A pilotless gunship circles the map and fires on enemies. They can shoot it down.' },
];
export const SX = {
  signal: { time: 20 },
  hellfall: { height: 72, speed: 19, gain: 4, turn: 1.7, damage: 260, radius: 7.5, self: 0.6 },
  bomblet: { count: 7, cone: 0.17, speed: 40, damage: 170, radius: 4.2, self: 0.5 },
  overwatch: { time: 24, high: 15, round: 0.42, health: 700, size: 1.8, damage: 14, burst: 9, every: 0.085, rest: 0.95, spread: 0.34 },
} as const;
/** something a streak has put in the sky */
export interface Strike { id: number; kind: StreakId | 'bomblet'; who: number; x: number; y: number; z: number; yaw: number; pitch: number; age: number; health: number; wait: number; left: number; foe: number }
export const STRIKE_KINDS: Strike['kind'][] = ['signal', 'hellfall', 'overwatch', 'bomblet'];
const NAMES = new Set(STREAKS.map((s) => s.name));

export class Strikes {
  list: Strike[] = []; private n = 1; private open: Space | null = null;
  constructor(private m: Match, private random: () => number) {}
  /** the map without its thin roofs: these things come straight through them */
  private get sky() { return (this.open ??= new Space(this.m.map.solids.filter((s) => s.kind !== 'ceiling'), this.m.map.ground)); }
  private say(who: number, kind: StreakId, what: 'ready' | 'call' | 'down') { this.m.events.push({ type: 'streak', who, kind, what }); }
  private add(p: Player, kind: Strike['kind'], at: Vec3, yaw = 0, pitch = 0): Strike { const s: Strike = { id: 20000 + (this.n++ % 40000), kind, who: p.id, ...at, yaw, pitch, age: 0, health: SX.overwatch.health, wait: 1.5, left: 0, foe: -1 }; this.list.push(s); return s; }

  /** a kill. Those made by a streak don't count towards the next */
  scored(by: Player, weapon: string) { if (NAMES.has(weapon)) return; by.streak++; STREAKS.forEach((s, i) => { if (by.streak === s.kills) { by.earned[i] = Math.min(2, by.earned[i] + 1); this.say(by.id, s.id, 'ready'); } }); }

  /** the button for one of them. While you are flying a missile, any of them splits it */
  press(p: Player, i: number) {
    if (this.m.phase !== 'live' || !p.alive) return; if (p.steer) { const s = this.list.find((q) => q.id === p.steer); if (s && s.age > 0.4) this.split(s, p); return; }
    const S = STREAKS[i]; if (!S || !(p.earned[i] > 0)) return; p.earned[i]--; p.protection = 0; this.say(p.id, S.id, 'call');
    if (S.id === 'signal') { this.list = this.list.filter((q) => q.kind !== 'signal' || q.who !== p.id); this.add(p, 'signal', { x: 0, y: 30, z: 0 }); }
    else if (S.id === 'overwatch') { const s = this.add(p, 'overwatch', { x: 0, y: SX.overwatch.high, z: 0 }); s.yaw = this.random() * 6.28; this.circle(s); }
    else {
      const at = { x: p.x * 0.4, y: SX.hellfall.height, z: p.z * 0.4 }; let yaw = p.yaw, pitch = -1.15;
      // bots don't steer: they send it at someone and hope
      if (p.bot) { const foes = this.foes(p), q = foes[Math.floor(this.random() * foes.length)], dx = (q?.x ?? 0) - at.x + (this.random() - 0.5) * 5, dz = (q?.z ?? 0) - at.z + (this.random() - 0.5) * 5; yaw = Math.atan2(-dx, -dz); pitch = -Math.atan2(at.y, Math.hypot(dx, dz)); }
      const s = this.add(p, 'hellfall', at, yaw, pitch); if (!p.bot) p.steer = s.id;
    }
  }
  steer(p: Player, c: Command) { const s = this.list.find((q) => q.id === p.steer); if (!s) { p.steer = 0; return; } const T = SX.hellfall.turn * TICK; s.yaw += clamp(wrap(c.yaw - s.yaw), -T * 1.6, T * 1.6); s.pitch += clamp(clamp(c.pitch, -1.5, -0.3) - s.pitch, -T, T); }
  private foes(p: Player) { return this.m.players.filter((q) => q.alive && q.team !== p.team && q.protection <= 0); }
  private split(s: Strike, p: Player) {
    this.list = this.list.filter((q) => q !== s); p.steer = 0; const B = SX.bomblet, a0 = this.random() * 6.28;
    for (let i = 0; i < B.count; i++) { const r = i ? B.cone * (i % 2 ? 1 : 0.6) : 0, a = a0 + (i / (B.count - 1)) * 6.283; this.add(p, 'bomblet', { x: s.x, y: s.y, z: s.z }, s.yaw + (Math.cos(a) * r) / Math.max(0.3, Math.cos(s.pitch)), clamp(s.pitch + Math.sin(a) * r, -1.55, -0.2)); }
  }
  private circle(s: Strike) { const H = this.m.map; s.x = Math.cos(s.yaw) * H.halfX * 0.72; s.z = Math.sin(s.yaw) * H.halfZ * 0.72; }

  /** a bullet from `from`: does it meet someone else's gunship before `t`? */
  shot(p: Player, from: Vec3, d: Vec3, t: number): { s: Strike; t: number } | null {
    let best: { s: Strike; t: number } | null = null;
    for (const s of this.list) { if (s.kind !== 'overwatch' || this.m.get(s.who)?.team === p.team) continue; const x = s.x - from.x, y = s.y - from.y, z = s.z - from.z, along = x * d.x + y * d.y + z * d.z, off = x * x + y * y + z * z - along * along; if (along > 0 && along < t && off < SX.overwatch.size ** 2) { t = along; best = { s, t }; } }
    return best;
  }
  hit(s: Strike, by: Player, amount: number) { s.health -= amount; const kill = s.health <= 0; this.m.events.push({ type: 'hit', by: by.id, head: false, kill: false, target: true, distance: 0 }); if (kill && this.list.includes(s)) { this.list = this.list.filter((q) => q !== s); this.m.events.push({ type: 'boom', at: { x: s.x, y: s.y, z: s.z } }); this.say(by.id, 'overwatch', 'down'); } }

  step() {
    const m = this.m; if (m.phase !== 'live') { this.list = []; for (const p of m.players) p.steer = 0; return; }
    for (const p of m.players) if (p.bot && p.alive && p.earned.some((n) => n > 0) && this.random() < TICK * 0.4) this.press(p, p.earned.findIndex((n) => n > 0));
    for (const s of [...this.list]) {
      const by = m.get(s.who), gone = () => { this.list = this.list.filter((q) => q !== s); if (by && by.steer === s.id) by.steer = 0; }; if (!by) { gone(); continue; } s.age += TICK;
      if (s.kind === 'signal') { if (s.age > SX.signal.time) gone(); }
      else if (s.kind === 'overwatch') {
        const O = SX.overwatch; if (s.age > O.time) { gone(); continue; } s.yaw += O.round * TICK; this.circle(s); if ((s.wait -= TICK) > 0) continue; const from = { x: s.x, y: s.y - 0.9, z: s.z };
        if (s.left <= 0) { const seen = this.foes(by).filter((q) => this.sky.clear(from, eyeOf(q))), q = seen[Math.floor(this.random() * seen.length)]; s.wait = q ? 0.35 : 0.3; s.foe = q ? q.id : -1; if (q) s.left = O.burst; continue; }
        const q = m.get(s.foe); if (!q?.alive) { s.left = 0; s.wait = O.rest; continue; } if (--s.left <= 0) s.wait = O.rest; else s.wait = O.every;
        // it lags behind anyone who keeps moving
        const r = () => (this.random() + this.random() - 1) * O.spread * 2, to = { x: q.x - q.vx * 0.11 + r(), y: q.y + q.height * 0.6 + r() * 0.8, z: q.z - q.vz * 0.11 + r() }, l = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), d = { x: (to.x - from.x) / l, y: (to.y - from.y) / l, z: (to.z - from.z) / l }, wall = this.sky.ray(from, d, 60).t; let t = wall, v: Player | null = null;
        for (const f of this.foes(by)) { const h = m.meets(from, d, f); if (h !== null && h < t) { t = h; v = f; } } const at = { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }; m.events.push({ type: 'strafe', who: by.id, from, to: at }); if (v) m.damage(v, by, O.damage, false, d, at, t, 'Overwatch');
      } else {
        const big = s.kind === 'hellfall', H = SX.hellfall, B = SX.bomblet, v = big ? H.speed + H.gain * s.age : B.speed, d = forwardOf(s.yaw, s.pitch), far = v * TICK, h = this.sky.ray(s, d, far + 0.3), low = this.sky.ground(s.x, s.z);
        s.x += d.x * Math.min(far, h.t); s.y += d.y * Math.min(far, h.t); s.z += d.z * Math.min(far, h.t); if (h.t > far && s.y > low + 0.1 && s.age < 12) continue;
        gone(); const at = { x: s.x - d.x * 0.2, y: Math.max(low + 0.3, s.y - d.y * 0.3), z: s.z - d.z * 0.2 }, K = big ? H : B; m.explode(at, by, { damage: K.damage, radius: K.radius, self: K.self, name: 'Hellfall' }); if (big) for (const [x, z] of [[2, 1], [-1.6, 1.8], [0.2, -2.2]]) m.events.push({ type: 'boom', at: { x: at.x + x, y: at.y + 0.4, z: at.z + z } });
      }
    }
  }
}
