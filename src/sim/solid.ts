// Collision. A solid is an upright box: x/z centre, w/d footprint, h top, b bottom, r turn about the vertical.
import { MOVE } from './tuning';

export interface Solid {
  x: number; z: number; w: number; d: number; h: number;
  b?: number;
  r?: number;
  /** stops people but not bullets (rails, chain link) */
  soft?: boolean;
  /** a ladder: you climb it from the side its own +z faces, and step off behind it at the top */
  climb?: boolean;
  kind: string;
  color?: string;
  label?: string;
}
export interface Vec3 { x: number; y: number; z: number }
export interface RayHit { t: number; normal: Vec3; solid: Solid | null }

const CELL = 4;
export interface Entry extends Solid { cos: number; sin: number; bottom: number }

export class Space {
  readonly solids: Entry[];
  /** the ladders, in the order the map lists them */
  readonly ladders: Entry[];
  private grid = new Map<number, Entry[]>();
  /** what has been put up since the match began, and how often that has changed */
  readonly extra: Entry[] = []; version = 0; private gaps = new Map<Entry, Entry[]>();

  /** `ground` gives the height of the bare floor: 0, or lower where it is sunken */
  constructor(solids: Solid[], readonly ground: (x: number, z: number) => number = () => 0) {
    this.solids = solids.map((s) => ({ ...s, cos: Math.cos(s.r ?? 0), sin: Math.sin(s.r ?? 0), bottom: s.b ?? -1 }));
    this.ladders = this.solids.filter((s) => s.climb);
    for (const s of [...this.solids, ...this.tight()]) for (const c of this.cells(s)) c.push(s);
  }
  /** put something solid up in the middle of a match. Keep what comes back: it is how you take it down again */
  put(s: Solid): Entry { const e: Entry = { ...s, cos: Math.cos(s.r ?? 0), sin: Math.sin(s.r ?? 0), bottom: s.b ?? -1 }; this.raise(e); return e; }
  private raise(e: Entry) { this.solids.push(e); this.extra.push(e); const gaps = this.tight(e); this.gaps.set(e, gaps); for (const s of [e, ...gaps]) for (const c of this.cells(s)) c.push(s); this.version++; }
  take(e: Entry) {
    const cut = (l: Entry[], s: Entry) => { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); }; if (!this.extra.includes(e)) return;
    cut(this.solids, e); cut(this.extra, e); for (const s of [e, ...this.gaps.get(e)!]) for (const c of this.cells(s)) cut(c, s); this.gaps.delete(e); this.version++;
  }
  /** do something that will be kept for later matches, as if nothing had been put up */
  bare<X>(f: () => X): X { const up = [...this.extra]; for (const e of up) this.take(e); try { return f(); } finally { for (const e of up) this.raise(e); } }
  /** is a body here inside something put up since the match began? */
  inExtra(x: number, y: number, z: number, height: number, r: number = MOVE.radius) { return this.extra.some((s) => y < s.h - 0.02 && y + height > s.bottom && this.touches(s, x, z, r)); }
  private cells(s: Entry): Entry[][] {
    const out: Entry[][] = []; {
      const ex = (Math.abs(s.w * s.cos) + Math.abs(s.d * s.sin)) / 2 + 0.7;
      const ez = (Math.abs(s.w * s.sin) + Math.abs(s.d * s.cos)) / 2 + 0.7;
      for (let i = Math.floor((s.x - ex) / CELL); i <= Math.floor((s.x + ex) / CELL); i++)
        for (let j = Math.floor((s.z - ez) / CELL); j <= Math.floor((s.z + ez) / CELL); j++) {
          const k = this.key(i, j);
          out.push(this.grid.get(k) ?? this.grid.set(k, []).get(k)!);
        }
    } return out;
  }
  /** A top with less than a crouch of room over it is no place to stand, so people treat the gap as part of the wall. Bullets and grenades still pass. */
  private tight(only?: Entry): Entry[] {
    const out: Entry[] = [];
    // under the low end of stairs
    for (const s of only ? [only] : this.solids) { const y = this.ground(s.x, s.z), room = s.bottom - y; if (room > 0.02 && room < MOVE.crouchHeight) out.push({ ...s, kind: 'gap', soft: true, b: y, bottom: y, h: s.bottom }); }
    for (const s of this.solids) for (const lid of this.solids) {
      if (lid === s || (only && lid !== only && s !== only) || lid.bottom - s.h < 0.02 || lid.bottom - s.h >= MOVE.crouchHeight) continue;
      const x0 = Math.max(s.x - s.w / 2, lid.x - lid.w / 2), x1 = Math.min(s.x + s.w / 2, lid.x + lid.w / 2), z0 = Math.max(s.z - s.d / 2, lid.z - lid.d / 2), z1 = Math.min(s.z + s.d / 2, lid.z + lid.d / 2), gap = { kind: 'gap', soft: true, b: s.h, bottom: s.h, h: lid.bottom };
      // turned boxes only count when the lid covers them whichever way they face
      const reach = Math.hypot(s.w, s.d) / 2, covered = !lid.r && Math.abs(s.x - lid.x) + reach <= lid.w / 2 && Math.abs(s.z - lid.z) + reach <= lid.d / 2;
      if (covered) out.push({ ...s, ...gap }); else if (!s.r && !lid.r && x1 > x0 && z1 > z0) out.push({ ...gap, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, cos: 1, sin: 0 });
    }
    return out;
  }
  private key(i: number, j: number) { return (i + 512) * 1024 + (j + 512); }
  private near(x: number, z: number): Entry[] {
    return this.grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? EMPTY;
  }

  /** distance the circle sinks into the box, with the way out. Null when they don't touch. */
  private overlap(s: Entry, x: number, z: number, r: number): { nx: number; nz: number; depth: number } | null {
    const dx = x - s.x, dz = z - s.z;
    const u = dx * s.cos - dz * s.sin, v = dx * s.sin + dz * s.cos, W = s.w / 2, D = s.d / 2;
    if (Math.abs(u) >= W + r || Math.abs(v) >= D + r) return null;
    const eu = u - clamp(u, -W, W), ev = v - clamp(v, -D, D), len = Math.hypot(eu, ev);
    let nu: number, nv: number, depth: number;
    if (len > 1e-6) {
      if (len >= r) return null;
      nu = eu / len; nv = ev / len; depth = r - len;
    } else {
      const pu = W - Math.abs(u), pv = D - Math.abs(v);
      if (pu < pv) { nu = Math.sign(u) || 1; nv = 0; depth = pu + r; } else { nu = 0; nv = Math.sign(v) || 1; depth = pv + r; }
    }
    return { nx: nu * s.cos + nv * s.sin, nz: -nu * s.sin + nv * s.cos, depth };
  }

  /** the same test when only yes or no matters: runs hundreds of times a tick, so it makes no garbage */
  private touches(s: Entry, x: number, z: number, r: number): boolean {
    const dx = x - s.x, dz = z - s.z, W = s.w / 2, D = s.d / 2;
    const u = dx * s.cos - dz * s.sin; if (Math.abs(u) >= W + r) return false;
    const v = dx * s.sin + dz * s.cos; if (Math.abs(v) >= D + r) return false;
    const len = Math.hypot(u - clamp(u, -W, W), v - clamp(v, -D, D)); return len <= 1e-6 || len < r;
  }

  /** push a body out of every wall it touches, never further than `MOVE.push` at a time. Returns true if it ended up clear. */
  resolve(p: Vec3, height: number, step: number = MOVE.step, r: number = MOVE.radius): boolean {
    const x = p.x, z = p.z, clear = this.eject(p, height, step, r), far = Math.hypot(p.x - x, p.z - z); if (far <= MOVE.push) return clear;
    p.x = x + ((p.x - x) * MOVE.push) / far; p.z = z + ((p.z - z) * MOVE.push) / far; return false;
  }
  private eject(p: Vec3, height: number, step: number, r: number): boolean {
    for (let pass = 0; pass < 4; pass++) {
      let worst = 0, bx = 0, bz = 0;
      for (const s of this.near(p.x, p.z)) {
        if (p.y >= s.h - step || p.y + height <= s.bottom) continue;
        const o = this.overlap(s, p.x, p.z, r);
        // well under something, with it over your head: that is for ducking to fix, not for shoving you out from under it
        if (o && o.depth > MOVE.push && s.bottom > p.y + 0.9) continue;
        if (o && o.depth > worst) { worst = o.depth; bx = o.nx; bz = o.nz; }
      }
      if (worst < 1e-5) return true;
      p.x += bx * (worst + 1e-4); p.z += bz * (worst + 1e-4);
    }
    return !this.blocked(p.x, p.y, p.z, height, step, r - 0.02);
  }

  blocked(x: number, y: number, z: number, height: number, step: number = MOVE.step, r: number = MOVE.radius): boolean {
    for (const s of this.near(x, z)) {
      if (y >= s.h - step || y + height <= s.bottom) continue;
      if (this.touches(s, x, z, r)) return true;
    }
    return false;
  }

  /** highest thing under your feet that you could be standing on */
  floor(x: number, y: number, z: number, step: number = MOVE.step, r = 0.24): number {
    let top = this.ground(x, z);
    for (const s of this.near(x, z)) if (s.h > top && s.h <= y + step && this.touches(s, x, z, r)) top = s.h;
    return top;
  }
  /** lowest underside above `y`. `hard` leaves out railings and the like, which you can see through */
  roof(x: number, y: number, z: number, r = 0.2, hard = false): number {
    let low = Infinity;
    for (const s of this.near(x, z)) if (s.bottom > y && s.bottom < low && !(hard && s.soft) && this.touches(s, x, z, r)) low = s.bottom;
    return low;
  }

  /** something solid to bullets that this spot is inside of, other than `not` */
  inside(p: Vec3, not: Entry | null = null): Entry | null { for (const s of this.near(p.x, p.z)) { if (s === not || s.soft || p.y <= s.bottom || p.y >= s.h) continue; const x = p.x - s.x, z = p.z - s.z; if (Math.abs(x * s.cos - z * s.sin) < s.w / 2 && Math.abs(x * s.sin + z * s.cos) < s.d / 2) return s; } return null; }

  /** first thing a bullet hits. `d` must be a unit vector. `among`: only these can be hit, for short looks when there are thousands to do */
  ray(o: Vec3, d: Vec3, max = 120, among: Entry[] = this.solids): RayHit {
    let best = max, hit: Entry | null = null, axis = 1, sign = 1;
    let ground = false, gx = 0, gz = 0;
    if (d.y < -1e-9 || o.y < 0.02) {
      let t = o.y < 0 ? 0 : d.y < -1e-9 ? -o.y / d.y : Infinity;
      // over a sunken part the bullet carries on, down to its floor or into its side
      while (t < best) {
        const x = o.x + d.x * (t + 0.02), z = o.z + d.z * (t + 0.02), g = this.ground(x, z), y = o.y + d.y * (t + 0.02);
        if (y <= g) { best = Math.max(0, t); ground = true; if (d.y > -1e-9 || (g > -0.01 && o.y + d.y * t < -0.05)) { axis = 3; const l = Math.hypot(d.x, d.z) || 1; gx = -d.x / l; gz = -d.z / l; } break; }
        if (y > 0.001 && d.y >= 0) break;
        t += 0.04;
      }
    }
    for (const s of among) {
      if (s.soft) continue;
      const dx = o.x - s.x, dz = o.z - s.z;
      const ox = dx * s.cos - dz * s.sin, oz = dx * s.sin + dz * s.cos;
      const vx = d.x * s.cos - d.z * s.sin, vz = d.x * s.sin + d.z * s.cos;
      let t0 = 0, t1 = best, ax = -1, sg = 0, miss = false;
      for (let a = 0; a < 3; a++) {
        const p = a === 0 ? ox : a === 1 ? o.y : oz, v = a === 0 ? vx : a === 1 ? d.y : vz;
        const lo = a === 0 ? -s.w / 2 : a === 1 ? s.bottom : -s.d / 2, hi = a === 0 ? s.w / 2 : a === 1 ? s.h : s.d / 2;
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { miss = true; break; } continue; }
        let a0 = (lo - p) / v, a1 = (hi - p) / v, g = -1;
        if (a0 > a1) { const c = a0; a0 = a1; a1 = c; g = 1; }
        if (a0 > t0) { t0 = a0; ax = a; sg = g; }
        if (a1 < t1) t1 = a1;
        if (t0 > t1) { miss = true; break; }
      }
      if (miss || ax < 0 || t0 >= best) continue;
      best = t0; hit = s; axis = ax; sign = sg;
    }
    let normal: Vec3 = { x: 0, y: 1, z: 0 };
    if (!hit && axis === 3) normal = { x: gx, y: 0, z: gz };
    if (hit) {
      if (axis === 1) normal = { x: 0, y: sign, z: 0 };
      else { const nu = axis === 0 ? sign : 0, nv = axis === 2 ? sign : 0; normal = { x: nu * hit.cos + nv * hit.sin, y: 0, z: -nu * hit.sin + nv * hit.cos }; }
    }
    return { t: hit || ground ? best : Infinity, normal, solid: hit };
  }

  /** can a bullet travel from a to b? */
  clear(a: Vec3, b: Vec3): boolean {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z);
    if (l < 1e-4) return true;
    return this.ray(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l).t >= l - 1e-3;
  }
}
const EMPTY: Entry[] = [];
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
