// Aim help. Phones: a medium pull plus slow auto-fire. Controllers: slowdown near a target and light tracking. Mouse: nothing.
import { wrap, type Vec3 } from '../sim/solid';
import type { Match } from '../sim/match';
import { aimOf, eyeOf, type Player } from '../sim/player';
import type { Device, Wish } from './input';

interface Mark { key: string; yaw: number; pitch: number; off: number; dist: number; size: number; sliding: boolean }
export class Assist {
  /** how close auto-fire is to going off, 0 to 1: drawn as a ring round the crosshair */
  charge = 0;
  private last: { key: string; yaw: number; pitch: number } | null = null;
  reset() { this.charge = 0; this.last = null; }

  private find(match: Match, me: Player): Mark | null {
    const eye = eyeOf(me), a = aimOf(me); let best: Mark | null = null;
    const look = (key: string, at: Vec3, sliding: boolean, range = 45) => {
      const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, flat = Math.hypot(dx, dz); if (flat > range || flat < 0.4) return;
      const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, flat), off = Math.hypot(wrap(yaw - a.yaw) * Math.cos(pitch), pitch - a.pitch); if (off > 0.32 || (best && off >= best.off)) return;
      if (match.space.clear(eye, at)) best = { key, yaw, pitch, off, dist: flat, size: Math.atan(0.34 / flat), sliding };
    };
    for (const p of match.players) if (p !== me && p.alive && p.team !== me.team && p.protection <= 0) look('p' + p.id, { x: p.x, y: p.y + p.height * 0.66, z: p.z }, p.slide > 0, /* it can't see a Chameleon Hood any better than you can */ p.veil < 1 ? 45 * p.veil : 45);
    // and it falls for a Body Double, or its silence would give one away
    for (const d of match.doubles) if (match.get(d.who)?.team !== me.team) look('d' + d.id, { x: d.body.x, y: d.body.y + 1.2, z: d.body.z }, false);
    match.targets.forEach((t, i) => { if (t.down <= 0) look('t' + i, { x: t.x, y: t.y + 1.15, z: t.z }, false); });
    return best;
  }

  /** adjusts the look in `w`, and says whether the phone should fire by itself */
  apply(w: Wish, device: Device, match: Match, me: Player, dt: number, autoFire: boolean): boolean {
    if (device === 'mouse' || !me.alive) { this.reset(); return false; }
    const t = this.find(match, me); if (!t) { this.last = null; this.charge = Math.max(0, this.charge - dt * 3); return false; }
    const same = this.last && this.last.key === t.key, dYaw = same ? wrap(t.yaw - this.last!.yaw) : 0, dPitch = same ? t.pitch - this.last!.pitch : 0; this.last = { key: t.key, yaw: t.yaw, pitch: t.pitch };
    const aimed = me.aim > 0.6, a = aimOf(me), near = t.off < t.size * 2.4 + 0.02, fade = 1 / (1 + t.dist / 11);
    if (device === 'pad') {
      if (near) { const slow = aimed ? 0.55 : 0.68; w.lookX *= slow; w.lookY *= slow; }
      // tracking only helps while you are doing something yourself
      if (near && (w.lookX || w.lookY || w.forward || w.right)) { const k = (aimed ? 0.42 : 0.28) * Math.max(0.35, 1 - t.dist / 45); w.lookX -= dYaw * k; w.lookY -= dPitch * k; }
      return false;
    }
    if (t.off < 0.2) { const slow = aimed ? 0.6 : 0.7; w.lookX *= slow; w.lookY *= slow; }
    const pull = Math.min(1, dt * 2.6 * fade * (aimed ? 1.5 : 1) * (t.off < 0.2 ? 1 : 0.45)); w.lookX -= wrap(t.yaw - a.yaw) * pull; w.lookY -= (t.pitch - a.pitch) * pull;
    if (!autoFire) { this.charge = 0; return false; }
    const window = aimed ? Math.min(0.045, t.size * 1.1) : Math.min(0.075, t.size * 1.5), need = aimed ? 0.25 : 0.4, moving = Math.hypot(w.forward, w.right) > 0.25 ? 1.7 : 1;
    // a slide or a sharp strafe shakes it off
    if (t.sliding || (Math.abs(dYaw) / Math.max(dt, 0.001) > 1.5 && t.dist < 14)) this.charge = 0; else if (t.off < window) this.charge = Math.min(1, this.charge + dt / moving / need); else this.charge = Math.max(0, this.charge - dt * 2.5);
    return this.charge >= 1;
  }
}
