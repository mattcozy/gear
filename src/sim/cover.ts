// Teflon Knees: every place on a map worth rolling to, found once, and which of them you are being offered.
// It depends on the map and on where you stand and look. Never on enemies, so everyone's copy of the match agrees.
import { MOVE } from './tuning';
import { Space, clamp, wrap, type Entry, type Solid, type Vec3 } from './solid';
import { GX } from './kit';
import type { Player } from './player';

export interface Cover extends Vec3 {
  /** the way you face there: straight at what hides you */
  yaw: number;
  /** you end up crouched. Standing up, or a step to the side, gives you a shot */
  low: boolean;
}

const K = GX.knees, DEEP = [-0.2, 0, 0.2], known = new WeakMap<Solid[], Cover[]>();

/** worked out the first time a map is asked for, then kept */
export function coversOf(map: { solids: Solid[]; ground?: (x: number, z: number) => number; halfX: number; halfZ: number; fall?: number }): Cover[] {
  let l = known.get(map.solids); if (!l) known.set(map.solids, (l = search(new Space(map.solids, map.ground), map.halfX - MOVE.radius, map.halfZ - MOVE.radius, map.fall ?? -Infinity))); return l;
}
function search(space: Space, X: number, Z: number, fall: number): Cover[] {
  const out: Cover[] = [], cells = new Map<string, Cover[]>(), local = new Map<string, Entry[]>();
  /** what is near enough to matter to a look from here */
  const about = (x: number, z: number) => { const X = Math.floor(x / 4), Z = Math.floor(z / 4), k = `${X},${Z}`; let l = local.get(k); if (!l) local.set(k, (l = space.solids.filter((s) => { const r = Math.hypot(s.w, s.d) / 2 + K.view + K.lean + 0.5; return !s.soft && s.x + r > X * 4 && s.x - r < X * 4 + 4 && s.z + r > Z * 4 && s.z - r < Z * 4 + 4; }))); return l; };
  const add = (x: number, z: number, y: number, nx: number, nz: number) => {
    if (Math.abs(x) > X || Math.abs(z) > Z || y <= fall || space.blocked(x, y, z, MOVE.crouchHeight)) return; const yaw = Math.atan2(nx, nz), key = `${Math.floor(x)},${Math.floor(z)}`;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (cells.get(`${Math.floor(x) + i},${Math.floor(z) + j}`)?.some((c) => Math.hypot(c.x - x, c.z - z) < K.apart && Math.abs(c.y - y) < 0.5 && Math.abs(wrap(c.yaw - yaw)) < 0.5)) return;
    const low = hides(space, about(x, z), x, y, z, nx, nz); if (low === null) return; const c = { x, y, z, yaw, low }, X1 = x + nx * K.off, Z1 = z + nz * K.off;
    // on your feet, half a pace back from the wall if it works as well there: nose to the wall, the gun has to drop
    if (!low && !space.blocked(X1, y, Z1, MOVE.height) && Math.abs(space.floor(X1, y, Z1) - y) < 0.01 && hides(space, about(X1, Z1), X1, y, Z1, nx, nz) === false) { c.x = X1; c.z = Z1; } out.push(c); const l = cells.get(key); if (l) l.push(c); else cells.set(key, [c]);
  };
  for (const s of space.solids) {
    if (s.soft || s.climb) continue;
    for (let f = 0; f < 4; f++) {
      // a side of the box: the way it faces, the way it runs, and how far along each end is
      const u = f === 0 ? 1 : f === 1 ? -1 : 0, v = f === 2 ? 1 : f === 3 ? -1 : 0, half = (u ? s.d : s.w) / 2, off = (u ? s.w : s.d) / 2 + MOVE.radius + K.gap; if (half < K.least / 2) continue;
      const nx = u * s.cos + v * s.sin, nz = -u * s.sin + v * s.cos, tx = v * s.cos - u * s.sin, tz = -v * s.sin - u * s.cos, end = half - K.inset, along = end <= 0.1 ? [0] : [end, -end];
      if (end > 0.1) { const n = Math.round((end * 2) / K.every); for (let i = 1; i < n; i++) along.push(-end + (end * 2 * i) / n); }
      for (const a of along) {
        const x = s.x + nx * off + tx * a, z = s.z + nz * off + tz * a, bare = space.ground(x, z);
        // every floor this side of the box can hide you on
        for (let y = space.floor(x, s.h - K.hide, z, 0);; ) { if (s.bottom <= y + 0.25) add(x, z, y, nx, nz); if (y <= bare) break; y = space.floor(x, y - 0.02, z, 0); }
      }
    }
  }
  return out;
}
/** does it hide a body here from straight ahead, with a clear shot a moment away? True: crouched. False: standing. Null: no good */
function hides(space: Space, among: Entry[], x: number, y: number, z: number, nx: number, nz: number): boolean | null {
  const d = { x: -nx, y: 0, z: -nz }, shut = (h: number) => DEEP.every((o) => space.ray({ x: x + nz * o, y: y + h, z: z - nx * o }, d, 1.2, among).t < 1.2), open = (X: number, Y: number, Z: number) => space.ray({ x: X, y: Y + MOVE.eye, z: Z }, d, K.view, among).t >= K.view;
  if (!shut(0.35) || !shut(K.hide)) return null; const room = !space.blocked(x, y, z, MOVE.height);
  if (room && open(x, y, z)) return true; const tall = room && shut(1.2) && shut(MOVE.height - 0.08);
  for (const e of [-1, 1]) {
    // out past the edge: nothing in the way of the step, the same floor there, and a view beyond
    const at = (l: number) => ({ x: x + nz * e * l, z: z - nx * e * l }), h = tall ? MOVE.height : MOVE.crouchHeight, a = at(K.lean / 2), b = at(K.lean); if (space.blocked(a.x, y, a.z, h) || space.blocked(b.x, y, b.z, h) || Math.abs(space.floor(b.x, y, b.z) - y) > 0.25) continue;
    // straight on, or round the corner a little
    for (const t of [0, e * K.round]) { const D = { x: d.x * Math.cos(t) + nz * Math.sin(t), y: 0, z: d.z * Math.cos(t) - nx * Math.sin(t) }; if (space.ray({ x: b.x, y: y + (tall ? MOVE.eye : MOVE.crouchEye), z: b.z }, D, K.view, among).t >= K.view) return !tall; }
  }
  return null;
}

/* ---------- which one ---------- */
/** the floor under all of a body, so it never steps down with a hip still in the edge */
export const under = (space: Space, x: number, y: number, z: number) => space.floor(x, y, z, MOVE.step, MOVE.radius);
/** a way there that a tucked-up body fits through, all of it. `r` is how wide, `bend` how far it bows out to the side: 0 is dead straight */
export function lane(space: Space, p: Vec3, to: Vec3, r: number = MOVE.radius, bend = 0): boolean {
  const dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.ceil((l + Math.abs(bend)) / 0.1)); let y = p.y;
  for (let i = 1; i <= n; i++) { const s = i / n, o = (bend * 2 * s * (1 - s)) / l, x = p.x + dx * s - dz * o, z = p.z + dz * s + dx * o, f = under(space, x, y, z); if (Math.abs(f - y) > MOVE.step + 0.01) return false; y = f; if (space.blocked(x, y, z, MOVE.slideHeight, MOVE.step, Math.min(r, MOVE.radius + (l * Math.min(i, n - i)) / n))) return false; }
  return Math.abs(y - to.y) < 0.05;
}
/** the straightest one, as its bend. Null: there is none */
export function wayTo(space: Space, p: Vec3, to: Vec3, r: number = MOVE.radius): number | null {
  const most = Math.hypot(to.x - p.x, to.z - p.z) * K.bent; for (const b of K.bends) if (Math.abs(b) <= most && lane(space, p, to, r, b)) return b; return null;
}
const offView = (p: Player, c: Vec3) => Math.abs(wrap(Math.atan2(p.x - c.x, p.z - c.z) - p.yaw)), away = (p: Vec3, c: Vec3) => Math.hypot(c.x - p.x, c.z - p.z);
/** you are already in it: crouch is just crouch, and nothing else is offered until you leave */
const settled = (p: Player, c: Cover) => away(p, c) < K.home && Math.abs(p.y - c.y) < 0.6;
/** can you see the mark? To be picked you see both ends of it. To keep it, any part will do */
const seen = (p: Player, c: Cover, space: Space, all: boolean) => { const e = { x: p.x, y: p.y + MOVE.eye, z: p.z }, at = (o: number) => space.clear(e, { x: c.x + Math.cos(c.yaw) * o, y: c.y + 0.4, z: c.z - Math.sin(c.yaw) * o }); return all ? at(-0.3) && at(0.3) : at(0) || at(-0.4) || at(0.4); };
/** still good? It holds on much longer than it takes to be picked, so it never flickers */
function keeps(p: Player, c: Cover, space: Space) {
  if (Math.abs(wrap(c.yaw - p.yaw)) > K.turned) return false; if (settled(p, c)) return true; const l = away(p, c);
  return l < K.lose && offView(p, c) < K.drop + K.close * clamp((4.5 - l) / 2, 0, 1) && seen(p, c, space, false) && wayTo(space, p, c) !== null;
}
/** after every step: keep the one you have, or find the best near the middle of your view. `p.mark` counts from 1, and 0 is none */
export function stepMark(p: Player, space: Space, on: boolean, covers: () => Cover[]) {
  if (p.roll > 0) return; if (!on) { p.mark = 0; return; } const all = covers(), had = all[p.mark - 1]; if (!p.grounded && had) return; if (had && keeps(p, had, space)) return;
  p.mark = 0; if (!p.grounded) return; const near: [number, number][] = [];
  for (let i = 0; i < all.length; i++) {
    const c = all[i]; if (Math.abs(c.x - p.x) > K.reach || Math.abs(c.z - p.z) > K.reach) continue; const l = away(p, c); if (l > K.reach || l < K.near || Math.abs(c.y - p.y) > K.climb) continue;
    const off = offView(p, c), face = Math.abs(wrap(c.yaw - p.yaw)); if (off > K.pick || face > K.face) continue; near.push([off + face * 0.3 + Math.abs(l - K.best) * 0.03, i]);
  }
  near.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let best = Infinity;
  // a way with room to wander beats a tight one, which the next step could shut
  for (const [score, i] of near) { if (score >= best) return; if (!seen(p, all[i], space, true)) continue; const b = wayTo(space, p, all[i], MOVE.radius + K.spare); if (b === null) continue; const s = score + Math.abs(b) * 0.12 + (lane(space, p, all[i], MOVE.radius + K.wide, b) ? 0 : K.tight); if (s < best) { best = s; p.mark = i + 1; } }
}
/** the spot a slide would take you to right now */
export const markOf = (p: Player, covers: () => Cover[]): Cover | null => { const c = p.mark > 0 ? covers()[p.mark - 1] : null; return c && (p.roll > 0 || !settled(p, c)) ? c : null; };
