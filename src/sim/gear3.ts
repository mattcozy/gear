// Mag Plate and Pulse Glasses. Numbers are in kit.ts.
import { MOVE, TICK } from './tuning';
import { wrap, type Vec3 } from './solid';
import { eyeOf, forwardOf, type MoveEvent, type Player } from './player';
import { gearOf, GX } from './kit';
import { wearing } from './gear';
import type { Match } from './match';

/** Mag Plate: a square of floor, `half` each way from x,z, turned by yaw */
export interface Plate { id: number; who: number; team: number; x: number; y: number; z: number; yaw: number; age: number }

export type Gear3Event =
  /** a plate lands, catches someone, or runs out */
  | { type: 'plate'; who: number; what: 'down' | 'caught' | 'gone'; at: Vec3 }
  /** Pulse Glasses, for `who` only: a pulse goes out (foe -1, at their eyes), or an enemy shows there, this tall from 0 to 1 */
  | { type: 'seen'; who: number; foe: number; at: Vec3; tall: number };

/** the yaw a guest gets is rounded, so the plate is too: both ends then draw it in the same place */
const turned = (a: number) => (Math.round((wrap(a) / Math.PI) * 127) / 127) * Math.PI;
/** is this point over the plate, and how far in from its nearest edge */
export function onPlate(P: Plate, x: number, z: number, margin = 0): boolean {
  const dx = x - P.x, dz = z - P.z, c = Math.cos(P.yaw), s = Math.sin(P.yaw), h = GX.plate.half + margin;
  return Math.abs(dx * c - dz * s) < h && Math.abs(dx * s + dz * c) < h;
}
/** standing on it: feet on the plate, not jumping over it */
export const standing = (P: Plate, q: { x: number; y: number; z: number }) => q.y - P.y > -0.3 && q.y - P.y < GX.plate.over && onPlate(P, q.x, q.z);

export class Gear3 {
  private n = 0; private caught = new Map<number, Set<number>>(); private pulses = new Map<number, number>();
  constructor(private m: Match) {}
  private id() { return 50000 + (this.n++ % 5000); }

  moved(p: Player, what: MoveEvent) {
    if (what !== 'geared') return; if (p.kit.gear === 'plate') this.lay(p); else if (p.kit.gear === 'specs') this.pulses.set(p.id, 0);
  }
  step() { this.runPlates(); this.scan(); }
  clear() { this.caught.clear(); this.pulses.clear(); }

  /* ---------- Mag Plate ---------- */
  /** the swipe sends it along the floor ahead of you until a wall or a drop stops it */
  private lay(p: Player) {
    const S = this.m.space, yaw = turned(p.yaw), f = forwardOf(yaw, 0), X = this.m.map.halfX - 0.5, Z = this.m.map.halfZ - 0.5; let y = S.floor(p.x, p.y + 0.3, p.z), at = { x: p.x, y, z: p.z };
    const n = Math.ceil(GX.plate.out / 0.25); for (let i = 1; i <= n; i++) {
      const d = (GX.plate.out * i) / n, x = p.x + f.x * d, z = p.z + f.z * d; if (Math.abs(x) > X || Math.abs(z) > Z) break; const fl = S.floor(x, y + 0.6, z); if (Math.abs(fl - y) > 0.65 || S.blocked(x, fl, z, MOVE.crouchHeight)) break; y = fl; at = { x, y, z };
    }
    const P: Plate = { id: this.id(), who: p.id, team: p.team, x: Math.round(at.x * 50) / 50, y: Math.round(at.y * 50) / 50, z: Math.round(at.z * 50) / 50, yaw, age: 0 };
    this.m.plates.push(P); this.caught.set(P.id, new Set()); p.protection = 0; this.m.events.push({ type: 'plate', who: p.id, what: 'down', at: { x: P.x, y: P.y, z: P.z } });
  }
  private runPlates() {
    const m = this.m, G = GX.plate; if (!m.plates.length) return;
    m.plates = m.plates.filter((P) => {
      P.age += TICK; if (P.age >= G.life) { this.caught.delete(P.id); m.events.push({ type: 'plate', who: P.who, what: 'gone', at: { x: P.x, y: P.y, z: P.z } }); return false; }
      const held = this.caught.get(P.id) ?? new Set<number>(); this.caught.set(P.id, held);
      for (const q of m.players) {
        const on = q.alive && q.team !== P.team && q.protection <= 0 && standing(P, q); if (!on) { held.delete(q.id); continue; }
        q.drag = Math.max(q.drag, G.linger); if (!held.has(q.id)) { held.add(q.id); m.events.push({ type: 'plate', who: P.who, what: 'caught', at: { x: q.x, y: q.y, z: q.z } }); }
      }
      return true;
    });
  }

  /* ---------- Pulse Glasses ---------- */
  private scan() {
    const m = this.m, S = GX.specs;
    for (const p of m.players) {
      if (!p.alive || !wearing(p, 'specs')) { this.pulses.delete(p.id); continue; }
      const k = this.pulses.get(p.id) ?? S.pulses, gone = gearOf('specs').time - p.active; if (k >= S.pulses || gone < k * S.every - 1e-6) continue; this.pulses.set(p.id, k + 1);
      m.events.push({ type: 'seen', who: p.id, foe: -1, at: eyeOf(p), tall: 1 }); let best: Player | null = null, near = Infinity;
      for (const q of m.players) {
        const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (!q.alive || q.team === p.team || d > S.range) continue;
        m.events.push({ type: 'seen', who: p.id, foe: q.id, at: { x: q.x, y: q.y, z: q.z }, tall: Math.min(1, q.height / 2) }); if (d < near) { near = d; best = q; }
      }
      // bots hunt what their glasses showed them
      if (best) p.felt = { x: best.x, y: best.y, z: best.z, time: m.time };
    }
  }
}
