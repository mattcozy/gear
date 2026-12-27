// Smoke: where the cloud is, and what can't be seen through it. The picture is drawn from the same puffs, so what the rules hide is what you see hidden.
import { FX } from './kit';
import type { Space, Vec3 } from './solid';

export interface Puff extends Vec3 { r: number }
const S = FX.smoke, ring = (n: number, far: number, y: number, r: number, turn = 0): Puff[] => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return { x: Math.cos(a) * far, y, z: Math.sin(a) * far, r }; });
/** a cloud with nothing in its way, from the can. Low and wide, taller than a man */
const SHAPE: Puff[] = [...ring(1, 0, 0.9, 2.2), ...ring(8, S.radius * 0.72, 0.8, 1.5), ...ring(6, S.radius * 0.68, 1.95, 1.5, 0.4), ...ring(1, 0, 2.1, 2.2), ...ring(4, S.radius * 0.34, 2.75, 1.4, 0.2)];
export const PUFFS = SHAPE.length;
/** where they end up here: each one rolls out from the can until a wall, a ceiling or a car stops it */
export function puffsAt(space: Space, at: Vec3): Puff[] {
  const from = { x: at.x, y: Math.min(at.y + 0.5, space.roof(at.x, at.y + 0.1, at.z, 0.05, true) - 0.1), z: at.z };
  return SHAPE.map((q) => { const dx = q.x, dy = at.y + q.y - from.y, dz = q.z, l = Math.hypot(dx, dy, dz) || 1, d = { x: dx / l, y: dy / l, z: dz / l }, k = Math.max(0, Math.min(l, space.ray(from, d, l + S.off).t - S.off)); return { x: from.x + d.x * k, y: from.y + d.y * k, z: from.z + d.z * k, r: q.r }; });
}
/** seconds after it popped: how far it has spread, and how thick it is, 0 to 1 */
export const spreadAt = (age: number) => { const k = Math.min(1, Math.max(0, age) / S.grow); return 1 - (1 - k) ** 3; };
export const thickAt = (age: number) => Math.max(0, Math.min(1, age / 0.25, 1 - (age - S.time) / S.fade));
/** where a puff is while the cloud is still rolling out */
export const puffAt = (at: Vec3, q: Puff, k: number): Puff => ({ x: at.x + (q.x - at.x) * k, y: at.y + (q.y - at.y) * k, z: at.z + (q.z - at.z) * k, r: q.r * (0.35 + 0.65 * k) });
export interface Cloud extends Vec3 { id: number; puffs: Puff[]; age: number }
const thin = (d2: number, r: number) => Math.max(0, 1 - d2 / (r * r));
/** how thick it is right here: about 1 and up is well inside */
export function thickHere(space: Space, clouds: readonly Cloud[], p: Vec3): number {
  let n = 0; for (const c of clouds) { if (Math.hypot(c.x - p.x, c.y + 1 - p.y, c.z - p.z) > S.radius + 2) continue; const k = spreadAt(c.age), f = thickAt(c.age); for (const o of c.puffs) { const q = puffAt(c, o, k), v = thin((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2, q.r); if (v > 0 && space.clear(q, p)) n += v * f; } } return Math.min(S.most, n);
}
/** how much smoke somebody at `a` looks through to see `b`. 1 is as good as a wall */
export function smokeBetween(space: Space, clouds: readonly Cloud[], a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < 0.01) return 0; let n = 0; const X = dx / l, Y = dy / l, Z = dz / l;
  for (const c of clouds) {
    const s = Math.max(0, Math.min(l, (c.x - a.x) * X + (c.y + 1 - a.y) * Y + (c.z - a.z) * Z)); if (Math.hypot(a.x + X * s - c.x, a.y + Y * s - c.y - 1, a.z + Z * s - c.z) > S.radius + 2) continue; const k = spreadAt(c.age), f = thickAt(c.age);
    for (const o of c.puffs) { const q = puffAt(c, o, k), t = (q.x - a.x) * X + (q.y - a.y) * Y + (q.z - a.z) * Z; if (t < S.near || t > l) continue; const p = { x: a.x + X * t, y: a.y + Y * t, z: a.z + Z * t }, v = thin((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2, q.r) * f; if (v > 0 && space.clear(q, p) && (n += v) >= 1) return n; }
  }
  return n + thickHere(space, clouds, a) * l * S.fog;
}
