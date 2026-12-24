// Mayday Raceway, 84 x 64 m, laid straight over Matt's sketch. The circuit is 9 m wide and everything else is sized against a 1.8 m person.
// West: garage, pit yard, team end, truck yard. North: burger shop, alley, tower. East: grandstand, checkpoint, team end. South: ruin, huts, footbridge. A crashed gunship lies across the middle.
import type { Solid } from './solid';
import type { GameMap, Spawn, TargetSpot } from './dockyard';

const HX = 42, HZ = 32, TOP = 15;
type More = Partial<Solid>;
const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: More = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** nobody gets on top of this: an unseen column that only stops people */
const lid = (x: number, z: number, w: number, d: number, b: number, r?: number): Solid => ({ x, z, w, d, b, h: TOP, kind: 'lid', soft: true, ...(r ? { r } : {}) });
const capped = (q: Solid): Solid[] => [q, lid(q.x, q.z, q.w, q.d, q.h, q.r)];

/** an opening in a wall: from, to, sill, head */
export type Hole = [number, number, number?, number?];
const THICK = 0.3;
/** a wall along x (at depth z) or along z (at x), standing on `b`, with doors and windows cut out of it. Kept whole for the art as `WALLS`. `out` says which side is outdoors: 1 is towards +, 0 is neither */
export interface Wall { along: 'x' | 'z'; at: number; from: number; to: number; b: number; h: number; holes: Hole[]; label: string; out: number }
export const WALLS: Wall[] = [];
function wall(along: 'x' | 'z', at: number, from: number, to: number, b: number, h: number, holes: Hole[] = [], label = '', side = 0): Solid[] {
  WALLS.push({ along, at, from, to, b, h, holes, label, out: side });
  const out: Solid[] = [], put = (kind: string, p: number, q: number, lo: number, hi: number) => { if (q - p > 0.01 && hi - lo > 0.01) out.push({ kind, h: hi, ...(lo ? { b: lo } : {}), label, ...(along === 'x' ? { x: (p + q) / 2, z: at, w: q - p, d: THICK } : { x: at, z: (p + q) / 2, w: THICK, d: q - p }) }); };
  let p = from; for (const [c, d, sill = 0, head = 2.4] of [...holes].sort((m, n) => m[0] - n[0])) { put('mwall', p, c, b, h); if (sill) put('msill', c, d, b, b + sill); put('lintel', c, d, b + head, h); p = d; } put('mwall', p, to, b, h);
  return out;
}
const stairs = (x: number, z: number, dx: number, dz: number, n: number, top: number, width: number, label = ''): Solid[] =>
  Array.from({ length: n }, (_, i) => { const h = (top * (i + 1)) / n; return { x: x + dx * i, z: z + dz * i, w: dx ? Math.abs(dx) : width, d: dz ? Math.abs(dz) : width, h, b: Math.max(0, h - 0.34), kind: 'stair', label: (dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z') + label }; });
const rail = (x0: number, z0: number, x1: number, z1: number, y: number): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + 0.08, d: Math.abs(z1 - z0) + 0.08, h: y + 1.05, b: y, kind: 'rail', soft: true });
/** a thing's own space: u along it, v across it (to the right of u when seen from above) */
export const frame = (cx: number, cz: number, turn: number) => { const r = -turn, c = Math.cos(turn), n = Math.sin(turn); return { r, turn, x: (u: number, v: number) => cx + u * c - v * n, z: (u: number, v: number) => cz + u * n + v * c, box: (kind: string, u: number, v: number, w: number, d: number, h: number, o: More = {}): Solid => ({ kind, x: cx + u * c - v * n, z: cz + u * n + v * c, w, d, h, ...o, r: r + (o.r ?? 0) }) }; };

/* ---------- the circuit ---------- */
export interface Path { len: number; half: number; /** x, z and the way it is heading, this many metres along */ at(s: number): [number, number, number, number]; near(x: number, z: number): number }
function path(half: number, p: number[][]): Path {
  const q: number[][] = [], N = 24; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < N; k++) { const t = k / N, f = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); q.push([f(0), f(1)]); } } q.push(p[p.length - 1]);
  const L = [0]; for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const len = L[L.length - 1];
  const spot = (v: number): [number, number] => { const o = Math.min(len, Math.max(0, v)); let i = 1; while (i < L.length - 1 && L[i] < o) i++; const k = (o - L[i - 1]) / (L[i] - L[i - 1]); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * k, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * k]; };
  return { len, half, at: (v) => { const [x, z] = spot(v), a = spot(v - 0.6), b = spot(v + 0.6), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, z, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, near: (x, z) => { let best = 0, d = 1e9; q.forEach((o, i) => { const e = Math.hypot(o[0] - x, o[1] - z); if (e < d) { d = e; best = L[i]; } }); return best; } };
}
export const TRACK = {
  /** in from the west behind the garage, down under the plane and the footbridge, out to the east */
  main: path(4.6, [[-90, -20], [-70, -23], [-52, -23.6], [-38, -23.6], [-25, -22.8], [-16, -18.6], [-8, -11], [1, -2.8], [9.4, 5.6], [17, 12.4], [26.5, 17.6], [38, 18.8], [52, 17], [66, 12], [84, 3]]),
  west: path(4.5, [[-10.4, -13.4], [-16, -16.4], [-19.9, -12], [-21.2, -5], [-21.2, 3], [-20.6, 10.5], [-18.6, 18], [-14.4, 26], [-9.6, 33.5], [-3, 43], [9, 56]]),
  east: path(4.5, [[8, -74], [12.6, -58], [13.8, -46], [14.6, -33], [16, -25], [19.6, -17], [25, -10], [28.4, -3], [28.4, 4], [26.6, 9.6], [23, 14]]),
};
/** a run of barriers beside the track, `off` metres to the right of its middle, between the places nearest two points */
const beside = (t: Path, off: number, x0: number, z0: number, x1: number, z1: number, kind: string, long = 3, o: More = {}): Solid[] => {
  const a = t.near(x0, z0), L = t.near(x1, z1) - a, n = Math.max(1, Math.round(L / long)), P = (v: number) => { const [x, z, dx, dz] = t.at(v); return [x - dz * off, z + dx * off]; };
  return Array.from({ length: n }, (_, i) => { const p = P(a + (L * i) / n), q = P(a + (L * (i + 1)) / n), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return s(kind, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, l + (kind === 'tyres' ? 0 : 0.06), kind === 'tyres' ? 0.7 : 0.6, kind === 'tyres' ? 1.1 : 1.05, { r: -Math.atan2(q[1] - p[1], q[0] - p[0]), label: String(i), ...o }); });
};

/** the same barrier with sponsor hoardings on it: too high to see or climb over */
const hoard = (t: Path, off: number, x0: number, z0: number, x1: number, z1: number, long: number): Solid[] => beside(t, off, x0, z0, x1, z1, 'hoard', long, { h: 2.8 }).flatMap(capped);

/* ---------- the plane: nose south-east, tail north-west. u runs to the nose, +v is its south-west side. 29.8 m long ---------- */
export const PLANE = frame(1, -2.8, 0.76);
export const HULL = { /** round body: radius and the height of its middle */ rad: 2.3, mid: 1.95, inner: 1.72, outer: 2.2, floor: 0.35, under: 3, back: -8.2, front: 8, nose: 14, tail: -15.8, breach: [3.5, 5.7], door: [5.9, 7.4], tear: [-6.4, -3.6], gun: -1.9 } as const;
/** chord and thickness at the root and the tip, where the wing sits and how far it reaches */
export const WING = { u: 0.5, root: 4.2, tip: 2.3, low: 3.95, thick: 0.72, north: -15, south: 14.2, snap: 2.55, engines: [5.3, 10] } as const;
export const chordAt = (v: number) => WING.root + (WING.tip - WING.root) * (Math.abs(v) / 15);
/** top of the fallen wing, this far out */
export const fallen = (v: number) => WING.low + WING.thick - 0.05 - ((v - WING.snap) / (WING.south - WING.snap)) * 4.25;
const P = PLANE.box, H = HULL, W = WING, side = (H.inner + H.outer) / 2, skin = H.outer - H.inner;
const hullWall = (q: number, a: number, b: number, lo = 0, hi: number = H.under): Solid => P('hull', (a + b) / 2, q * side, b - a, skin, hi, lo ? { b: lo } : {});
const crown = (a: number, b: number): Solid[] => [P('hull', (a + b) / 2, 0, b - a, 3.5, 3.5, { b: H.under }), P('hull', (a + b) / 2, 0, b - a, 2, 4.1, { b: 3.5 })];
const N = 12, run = (W.south - W.snap) / N;
const plane: Solid[] = [
  P('hull', (H.back + H.front) / 2, 0, H.front - H.back, H.outer * 2, H.floor), P('ramp', H.back - 0.9, 0, 1.8, 3.1, 0.24), P('ramp', H.back - 2.6, 0, 1.6, 3.1, 0.12),
  // the machine got in at the gun bay, and has reached one more wall: only these two kinds of solid grow it (see takeover.ts)
  hullWall(1, H.back, -3.6), { ...hullWall(1, -3.6, 0), kind: 'tw' }, hullWall(1, 0, H.breach[0]), hullWall(1, H.breach[1], H.front), hullWall(1, H.breach[0], H.breach[1], 2.6), hullWall(-1, H.back, H.door[0]), hullWall(-1, H.door[1], H.front), hullWall(-1, H.door[0], H.door[1], 2.6),
  ...crown(H.back, H.tear[0]), ...crown(H.tear[1], H.front),
  // landing-gear fairings along the belly
  P('hull', -1.2, -2.6, 6.4, 0.85, 1.35), P('hull', -3.1, 2.6, 2.4, 0.85, 1.35), P('hull', 1.3, 2.6, 3.4, 0.85, 1.35),
  // flight deck and nose
  P('hull', 9.4, 0, 2.8, 4.1, 3.9), ...capped(P('hull', 11.6, 0, 1.8, 3.4, 3.1)), ...capped(P('hull', 13.1, 0, 1.4, 2.2, 2.3)), lid(PLANE.x(9.4, 0), PLANE.z(9.4, 0), 2.8, 4.1, 3.9, PLANE.r),
  // tail: what is over the ramp, the fin, and what is left of the tailplane
  ...capped(P('hull', -10, 0, 3.6, 3.3, 4.4, { b: 3 })), ...capped(P('hull', -13.5, 0, 3.4, 1.8, 4.5, { b: 3.4 })), ...capped(P('hull', -13.4, 0, 3.6, 0.4, 10.6, { b: 4.5 })), ...capped(P('hull', -14.2, 2.9, 2.1, 5.8, 4.5, { b: 3.7 })), ...capped(P('hull', -14.2, -1.9, 2.1, 3.8, 4.5, { b: 3.7 })), P('scrap', -11.2, -7.4, 2, 3, 0.5, { r: 0.7 }),
  // wings: the north one still up, the south one snapped at the root with its tip in the ground, a slope you can run up
  P('wingtop', W.u, 0, W.root, 5.1, W.low + W.thick, { b: W.low - 0.05 }), ...[0, 1, 2].map((i) => { const v = -4.6 - i * 4.15; return P('wingtop', W.u - 0.1, v, chordAt(v) - 0.1, 4.15, W.low + W.thick - 0.05, { b: W.low }); }),
  ...Array.from({ length: N }, (_, i) => { const v = W.snap + run * (i + 0.5), h = fallen(v + run / 2); return P('wingtop', W.u, v, chordAt(v) - 0.1, run + 0.02, h, h < 0.7 ? {} : { b: h - 0.6 }); }),
  // engines. The outer south one is on the ground
  P('engine', 2.6, -W.engines[0], 4.4, 1.15, 4.1, { b: 2.85 }), P('engine', 2.4, -W.engines[1], 4.2, 1.15, 4.1, { b: 2.85 }), P('engine', 2.6, W.engines[0], 4.4, 1.15, 3.15, { b: 2.0 }), ...capped(P('engine', 3.5, W.engines[1], 2.6, 1.25, 1.5)),
  // hold: the gun, its ammunition, strapped cargo
  P('gun', H.gun, 0.95, 1.5, 1.35, 1.55, { b: H.floor }), P('cargo', 2.1, -1.05, 1.5, 1.2, 1.55, { b: H.floor }), P('cargo', -5.3, -1.05, 1.4, 1.2, 1.3, { b: H.floor }), P('cargo', 7.2, 0.95, 1.2, 1.4, 1.5, { b: H.floor }),
];

/* ---------- west ---------- */
export const GARAGE = { x0: -41.6, mid: -36.4, x1: -30.8, z0: -17.6, z1: -8.8, low: 4, high: 5 };
const G = GARAGE, gz = (G.z0 + G.z1) / 2, gd = G.z1 - G.z0;
const west: Solid[] = [
  // Jalal's Auto: a lower shed and a taller one with its corner knocked out, two open bays, a side door to the pit yard
  ...wall('x', G.z1, G.x0, G.mid, 0, G.low, [[-40.8, -37.4, 0, 3]], 'garage', 1), ...wall('x', G.z1, G.mid, G.x1, 0, G.high, [[-35.4, -31.9, 0, 3.1]], 'garage2', 1), ...wall('x', G.z0, G.x0, G.mid, 0, G.low, [[-39.8, -38, 1.5, 2.6]], 'garage', -1), ...wall('x', G.z0, G.mid, G.x1, 0, G.high, [[-34.6, -32.8, 1.5, 2.6]], 'garage2', -1),
  ...wall('z', G.x1, G.z0, G.z1, 0, G.high, [[-16.8, -15.6, 1.4, 2.6], [-14.9, -13.3], [-12.2, -11, 1.4, 2.6]], 'garage2', 1), ...wall('z', G.x0, G.z0, G.z1, 0, G.low, [], 'garage', -1), ...wall('z', G.mid, G.z0, G.z1, 0, G.high, [[-14.2, -11.2, 0, 2.8]], 'garage2'),
  s('slab', (G.x0 + G.mid) / 2, gz, G.mid - G.x0, gd + 0.3, G.low + 0.35, { b: G.low, label: 'garage' }), s('slab', (G.mid + G.x1) / 2, gz, G.x1 - G.mid + 0.3, gd + 0.3, G.high + 0.35, { b: G.high, label: 'garage2' }), lid((G.x0 + G.x1) / 2, gz, G.x1 - G.x0 + 0.3, gd + 0.3, G.low + 0.35),
  s('car', -39.1, -13, 1.85, 4.4, 1.4, { r: 0.05, color: '#6b322b', label: 'stripped' }), s('lift', -33.6, -12.8, 2.9, 0.5, 2.6, { label: 'posts' }), s('bench', -33.6, -17, 3.2, 0.8, 0.95), s('drawers', -31.4, -9.6, 0.7, 1, 1.15), s('tyres', -40.9, -16.9, 0.9, 0.9, 1.3), s('drums', -36.9, -9.6, 0.65, 0.65, 0.95),
  // pit yard and the curved wall round it
  ...hoard(TRACK.west, 5.4, -17, -16, -21, -7.6, 2.4), s('car', -28.6, -15.6, 1.8, 4.2, 1.42, { r: 0.2, color: '#8f8b80', label: 'hatch' }), s('car', -28.4, -9.8, 1.95, 4.8, 1.75, { r: -0.04, color: '#46565e', label: 'pickup' }),
  // the paddock wall and the site cabin behind it: between them nobody on the track can see the west end
  ...capped(s('pwall', -27, -2, 0.35, 7.2, 3, { label: 'w' })), ...capped(s('cabin', -31.4, 0.6, 2.5, 4.4, 2.8, { label: 'w' })),
  // truck yard, upper half
  ...capped(s('ywall', -35, 3.4, 8.4, 0.3, 2.8, { label: 'top' })), s('car', -39.7, 7.2, 3.8, 2, 2.3, { color: '#a9a79c', label: 'truck' }), s('car', -39.7, 11.4, 3.8, 2, 2.3, { color: '#56655a', label: 'truck' }),
  ...capped(s('trailer', -35.1, 10.8, 2.5, 11, 3.9, { r: 0.03, color: '#9d9e98', label: '0' })), ...capped(s('trailer', -31, 12, 2.5, 11, 3.9, { r: 0.04, color: '#66433a', label: '1' })),
  s('cabinet', -27.75, 5.6, 1.2, 2.4, 1.7, { r: 0.02 }), s('cabinet', -27.7, 11.4, 1.2, 2.8, 1.7, { r: -0.04 }), ...capped(s('ywall', -40.4, 16.6, 2.8, 0.3, 2.8, { label: 'stub' })),
  // truck yard, lower half: a tarp over a workbench, one more trailer, and the drawn row of loose concrete blocks closing the yard off from the track
  s('bench', -40.6, 21.8, 1.1, 3.6, 0.95, { label: 'long' }), s('canopy', -39.7, 21.8, 3.6, 5.6, 2.95, { b: 2.55, soft: true, label: 'tarp' }), ...[[-41.4, 19.2], [-38, 19.2], [-41.4, 24.4], [-38, 24.4]].map(([x, z]) => s('pole', x, z, 0.12, 0.12, 2.6)),
  ...capped(s('trailer', -34.4, 28.2, 2.5, 8.4, 3.7, { r: Math.PI / 2 - 0.02, color: '#55666d', label: '2' })), s('pallets', -34.6, 20.4, 1.3, 1.1, 1.05, { r: 0.1 }), s('pallets', -33.1, 20.2, 1.3, 1.1, 0.75, { r: -0.05 }), s('drums', -35.9, 20.4, 0.65, 1.3, 0.95),
  s('jersey', -28.2, 18, 0.6, 3, 1.05, { r: 0.35 }), s('jersey', -26.2, 21.8, 0.6, 3, 1.05, { r: 0.5 }), s('jersey', -23.6, 25.4, 0.6, 3, 1.05, { r: 0.65 }),
  ...beside(TRACK.west, 5.4, -21.2, 3.2, -20.6, 12, 'krail', 2.6), ...hoard(TRACK.west, 5.4, -20, 14.6, -14.6, 25.6, 2.6),
];

/* ---------- north ---------- */
export const NORTH = { b0: -9.6, b1: -2, m1: 2.4, t1: 8.2, back: -29, front: -22.6, tz: -21.8, bh: 3.7, f1: 3.2, f2: 6.4, f3: 9.6, cab: 13.4 };
const K = NORTH, tw = K.t1 - K.m1, tc = (K.t1 + K.m1) / 2, td = K.tz - K.back, tzc = (K.tz + K.back) / 2;
const north: Solid[] = [
  // the burger shop: front door, back door, and a door into the alley
  ...wall('x', K.front, K.b0, K.b1, 0, K.bh, [[-9.1, -6.7, 0.9, 2.6], [-6.1, -4.5], [-3.9, -2.5, 0.9, 2.6]], 'burger', 1), ...wall('x', K.back, K.b0, K.b1, 0, K.bh, [[-5.4, -3.9]], 'burger', -1), ...wall('z', K.b0, K.back, K.front, 0, K.bh, [[-25.8, -23.5, 0.9, 2.6]], 'burger', -1), ...wall('z', K.b1, K.back, K.front, 0, K.f1 + 3, [[-26, -24.4]], 'burger', 1),
  s('slab', (K.b0 + K.b1) / 2, (K.back + K.front) / 2, K.b1 - K.b0 + 0.3, K.front - K.back + 0.3, K.bh + 0.35, { b: K.bh, label: 'burger' }), lid((K.b0 + K.b1) / 2, (K.back + K.front) / 2, K.b1 - K.b0 + 0.3, K.front - K.back + 0.3, K.bh + 0.35),
  s('counter', -6.4, -26, 4, 0.7, 1.08), s('grill', -7.6, -28.4, 2.6, 0.8, 0.95), s('fridge', -2.75, -28, 0.8, 1.2, 2.1), s('booth', -8.8, -23.7, 1, 1.4, 1.05), s('table', -12.2, -24.4, 1, 1, 0.78, { label: 'parasol' }), s('table', -12.6, -28, 1, 1, 0.78, { label: 'parasol' }), s('table', -15.6, -28.8, 1, 1, 0.78, { label: 'parasol', r: 0.4 }),
  // the alley: an arch under the middle building, which has lost its roof and half its front
  ...wall('x', K.front, K.b1, K.m1, 0, K.f1 - 0.25, [[-1, 1.4, 0, 2.7]], 'alley', 1), ...wall('x', K.back, K.b1, K.m1, 0, K.f1 - 0.25, [[-1, 1.4, 0, 2.7]], 'alley', -1), s('deck', (K.b1 + K.m1) / 2, (K.back + K.front) / 2, K.m1 - K.b1 + 0.3, K.front - K.back + 0.3, K.f1, { b: K.f1 - 0.25, label: 'alley' }),
  ...wall('x', K.front, K.b1, -0.2, K.f1, K.f1 + 2.9, [[-1.4, -0.5, 1, 2.3]], 'alley', 1), ...wall('x', K.back, K.b1, K.m1, K.f1, K.f1 + 2.9, [[-1.3, 0, 1, 2.3], [0.7, 1.9, 1, 2.3]], 'alley', -1), lid((K.b1 + K.m1) / 2, K.back, K.m1 - K.b1, 0.3, K.f1 + 2.9), lid(-1.1, K.front, 1.8, 0.3, K.f1 + 2.9), lid(K.b1, (K.back + K.front) / 2, 0.3, K.front - K.back, K.f1 + 3), rail(-0.2, K.front + 0.05, 1, K.front + 0.05, K.f1), s('rubble', 0.2, -28.2, 1.6, 0.9, K.f1 + 0.55, { b: K.f1 }),
  s('dump', 1.7, -24, 1.1, 1.9, 1.4), s('bin', -1.5, -28.3, 0.65, 0.75, 1.1), s('dump', -8, -31.2, 2, 1.1, 1.4), ...capped(s('crates', 3.4, -31, 1.4, 1.4, 2.5, { r: 0.05 })), s('acbox', 6.4, -31.2, 1.6, 0.9, 1.3),
  // control tower: a room on the ground, a room up the outside stairs, scenery above that
  ...wall('x', K.tz, K.m1, K.t1, 0, K.f1 - 0.25, [[3.1, 4.7, 1, 2.4], [5.8, 7.4]], 'tower', 1), ...wall('x', K.back, K.m1, K.t1, 0, K.f1 - 0.25, [[4.4, 6.4, 1.3, 2.4]], 'tower', -1), ...wall('z', K.m1, K.back, K.tz, 0, K.f1 - 0.25, [[-27.6, -26]], 'tower', -1), ...wall('z', K.t1, K.back, K.tz, 0, K.f1 - 0.25, [], 'tower', 1),
  s('deck', tc, tzc, tw + 0.3, td + 0.3, K.f1, { b: K.f1 - 0.25, label: 'tower' }),
  ...wall('x', K.tz, K.m1, K.t1, K.f1, K.f2 - 0.25, [[2.9, 4.6, 1, 2.4], [5.6, 7.2]], 'tower', 1), ...wall('x', K.back, K.m1, K.t1, K.f1, K.f2 - 0.25, [[3.2, 4.8, 1, 2.4], [5.8, 7.4, 1, 2.4]], 'tower', -1), ...wall('z', K.m1, K.back, K.tz, K.f1, K.f2 - 0.25, [[-27, -25.4]], 'tower', -1), ...wall('z', K.t1, K.back, K.tz, K.f1, K.f2 - 0.25, [[-28.4, -26.9], [-25.6, -23.2, 1, 2.4]], 'tower', 1),
  s('slab', tc, tzc, tw + 0.3, td + 0.3, K.cab, { b: K.f2 - 0.25, label: 'tower' }),
  ...stairs(9.15, -21.9, 0, -0.46, 10, K.f1, 1.55, 't'), s('deck', 9.15, -27.6, 1.55, 2.24, K.f1, { b: K.f1 - 0.2, label: 'grate' }), rail(9.9, -28.7, 9.9, -26.5, K.f1), rail(8.4, -28.7, 9.9, -28.7, K.f1), s('leg', 9.8, -28.6, 0.16, 0.16, K.f1 - 0.2), s('leg', 9.8, -26.7, 0.16, 0.16, K.f1 - 0.2),
  // the balcony: the second way out, down on to the road
  s('deck', 6, -20.9, 3.6, 1.5, K.f1, { b: K.f1 - 0.2, label: 'grate' }), rail(4.24, -20.2, 6.3, -20.2, K.f1), rail(4.24, -21.6, 4.24, -20.2, K.f1), rail(7.76, -21.6, 7.76, -20.2, K.f1), s('leg', 4.35, -20.3, 0.16, 0.16, K.f1 - 0.2), s('leg', 7.65, -20.3, 0.16, 0.16, K.f1 - 0.2),
  s('desk', 4.1, -24.6, 2, 0.9, 1.05, { label: 'radio' }), s('desk', 3.2, -22.9, 0.85, 1.7, K.f1 + 0.95, { b: K.f1, label: 'radio' }), s('desk', 5.4, -28.2, 2, 0.8, K.f1 + 0.95, { b: K.f1, label: 'radio' }), s('locker', 7.7, -24.6, 0.55, 1.8, 2.05), s('fridge', 2.95, -28.2, 0.6, 0.8, 1.9, { label: 'rack' }),
  // the wall between track and shops, the tyre wall on the outside of the bend, and the marshals' tyres the wing knocked over
  ...hoard(TRACK.main, -5.5, -17.6, -19.6, -11, -14, 2.6), ...beside(TRACK.main, -5.5, -8.8, -11.8, -5.2, -8.4, 'krail', 2.6), ...beside(TRACK.main, -5.7, -34, -23.4, -19, -20.4, 'tyres', 2.2), s('tyres', 0.4, -16.6, 2.4, 1.3, 0.75, { r: 0.5, label: 'pile' }), s('tyres', 2.6, -14.6, 1.2, 1.1, 1.05, { r: 0.9, label: 'pile' }),
  ...beside(TRACK.east, -5.3, 14.6, -33, 16, -25, 'krail', 2.6), ...beside(TRACK.east, -5.3, 17.4, -21, 19, -18, 'krail', 2.6), s('car', -26.6, -30.6, 5.4, 2.1, 2.3, { color: '#a7a598', label: 'van', r: 0.02 }),
];

/* ---------- south ---------- */
export const RUIN = { x0: -11.4, x1: -2.8, z0: 12.4, z1: 21, h: 3.2 };
export const HUTS = [{ x: 3.4, z: 16.2, w: 6.2, d: 4.4, h: 2.9 }, { x: 3.2, z: 25.8, w: 6.6, d: 5.6, h: 3 }];
export const BRIDGE = { ...frame(17.2, 13.2, -0.97), top: 3.2, half: 6, width: 2.1, n: 10, run: 0.38 };
const U = RUIN, B = BRIDGE, step = B.top / B.n;
const hut = (i: number, doors: Hole[][], label: string): Solid[] => { const q = HUTS[i], x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2; return [...wall('x', z0, x0, x1, 0, q.h, doors[0], label, -1), ...wall('x', z1, x0, x1, 0, q.h, doors[1], label, 1), ...wall('z', x0, z0, z1, 0, q.h, doors[2], label, -1), ...wall('z', x1, z0, z1, 0, q.h, doors[3], label, 1), s('slab', q.x, q.z, q.w + 0.3, q.d + 0.3, q.h + 0.3, { b: q.h, label }), lid(q.x, q.z, q.w + 0.3, q.d + 0.3, q.h + 0.3)]; };
const south: Solid[] = [
  // ruined corner building: half its upper floor is left, up the inside stairs, and you can drop off the broken edge
  ...wall('x', U.z0, U.x0, U.x1, 0, U.h - 0.25, [[-10.6, -9, 1, 2.4], [-8, -6], [-5.2, -3.7, 1, 2.4]], 'ruin', -1), ...wall('x', U.z1, U.x0, U.x1, 0, U.h - 0.25, [[-10.4, -8.8, 1, 2.4], [-7.6, -5.9]], 'ruin', 1), ...wall('z', U.x0, U.z0, U.z1, 0, U.h - 0.25, [[13.4, 15, 1, 2.4], [16, 17.6], [18.6, 20, 1, 2.4]], 'ruin', -1), ...wall('z', U.x1, U.z0, 15.6, 0, 2.3, [], 'ruin', 1), ...wall('z', U.x1, 19.2, U.z1, 0, 1.5, [], 'ruin', 1), s('rubble', -2.6, 17.4, 2, 2.6, 0.75, { r: 0.2 }), s('rubble', -1.2, 15.6, 1.2, 1.1, 0.4, { r: 0.6 }), s('rubble', -3.7, 20.1, 1.4, 1.3, 1.1, { r: 0.3 }),
  s('deck', -9, 15.8, 4.8, 6.8, U.h, { b: U.h - 0.25, label: 'ruin' }), s('deck', -7.9, 20.1, 7, 1.8, U.h, { b: U.h - 0.25, label: 'ruin' }),
  ...stairs(-4.8, 13.7, 0, 0.5, 11, U.h, 1.25, 'c'),
  ...wall('x', U.z0, U.x0, -6.6, U.h, U.h + 3, [[-10.6, -9, 1, 2.4]], 'ruin', -1), ...wall('z', U.x0, U.z0, U.z1, U.h, U.h + 3, [[13.4, 15, 1, 2.4], [16, 17.6, 1, 2.4], [18.6, 20, 1, 2.4]], 'ruin', -1), ...wall('x', U.z1, U.x0, -8.2, U.h, U.h + 2.2, [], 'ruin', 1), ...wall('x', U.z1, -8.2, -4.4, U.h, U.h + 0.9, [], 'ruin', 1),
  lid(-9, U.z0, 4.8, THICK, U.h + 3), lid(U.x0, 16.7, THICK, 8.6, U.h + 3), lid(-9.8, U.z1, 3.2, THICK, U.h + 2.2), s('desk', -10.6, 14.2, 0.8, 1.6, 0.8), s('sofa', -9.3, 13.4, 2, 0.9, U.h + 0.8, { b: U.h }), s('shelf', -10.8, 19.4, 0.5, 1.8, 2),
  // two huts, each with two doors
  ...hut(0, [[[1, 2.5], [3.8, 5.6, 1, 2.2]], [[4.2, 5.7]], [], [[15.4, 17, 1, 2.2]]], 'hut0'), ...hut(1, [[[4.4, 5.9], [0.8, 2.4, 1, 2.2]], [[2.2, 4, 1, 2.2]], [[25.2, 26.7]], [[24.8, 26.4, 1, 2.2]]], 'hut1'),
  s('locker', 0.75, 17.7, 0.55, 1, 2), s('desk', 5.5, 15.4, 0.8, 1.6, 0.8), s('genset', 5, 27.4, 1.8, 1.1, 1.35), s('shelf', 1.1, 23.6, 1.8, 0.5, 2),
  // the footbridge
  B.box('bridge', 0, 0, B.half * 2, B.width, B.top, { b: B.top - 0.25 }),
  ...[-1, 1].flatMap((q) => Array.from({ length: B.n - 1 }, (_, i) => { const h = B.top - step * (i + 1); return B.box('bridge-step', q * (B.half + B.run * (i + 0.5)), 0, B.run, B.width, h, { b: Math.max(0, h - 0.36), label: q > 0 ? '-u' : '+u' }); })),
  ...[-1, 1].map((q) => B.box('bridge-rail', 0, q * (B.width / 2 - 0.05), B.half * 2, 0.08, B.top + 1.1, { b: B.top, soft: true })), ...[-1, 1].flatMap((q) => [-1, 1].map((e) => B.box('leg', q * (B.half - 0.2), e * (B.width / 2 - 0.15), 0.24, 0.24, B.top - 0.25))),
  // barriers on the outside of the circuit, with gaps at the crossings
  ...beside(TRACK.main, 5.5, 5, 1.2, 10, 6.2, 'krail', 2.6), ...beside(TRACK.main, 5.5, 11, 7.2, 13.4, 9.4, 'tyres', 2.2), ...hoard(TRACK.main, 5.5, 20.6, 14.6, 31, 18.4, 2.7), ...beside(TRACK.main, 5.5, 34, 18.8, 41, 18.6, 'krail', 2.7), ...hoard(TRACK.west, -5.4, -20.8, 8, -18.6, 18, 2.5),
  // a car that never finished the lap, the cordon round the crash, stores behind the huts, the recovery truck and a skip
  s('car', -13.4, -6.4, 1.85, 4.4, 1.35, { r: -1.05, color: '#827e74', label: 'wreck' }), s('jersey', -13.4, 2.2, 0.6, 3, 1.05, { r: -0.3 }), s('jersey', -12.4, 5.6, 0.6, 3, 1.05, { r: -0.35 }), s('crate', -8.4, -0.6, 1.2, 1.2, 1.2, { r: 0.2 }), s('tyres', -5.4, 26, 0.75, 2.4, 1.1), s('drums', -1.6, 28, 0.65, 1.3, 0.95), s('pallets', -1.8, 24.6, 1.3, 1.1, 0.9, { r: 0.1 }),
  s('car', 19.8, 26.4, 7, 2.4, 2.8, { r: -0.2, color: '#94713a', label: 'recovery' }), ...capped(s('box20', 34, 28.6, 2.44, 6.06, 2.6, { r: Math.PI / 2 - 0.06, color: '#4e5d64', label: 'OVAL 2210' })), s('tyres', 28.6, 25.6, 2.2, 0.75, 1.1, { r: -0.1 }), s('crate', 26.4, 29.6, 1.2, 1.2, 1.2, { r: 0.1 }), s('crate', 11.4, 28.4, 1.2, 1.2, 1.2, { r: 0.1 }),
];

/* ---------- east ---------- */
export const STAND = { ...frame(29.7, -19.1, 0.9), half: 9.4, rows: 6, rise: 0.38, run: 0.76, gap: 1.2, roof: 6.8 };
const S = STAND, deep = S.rows * S.run, back = -deep / 2 - 1.3;
const east: Solid[] = [
  // the grandstand, split by a passage to the alley behind
  ...[-1, 1].flatMap((q) => { const u = (q * (S.half + S.gap)) / 2, w = S.half - S.gap; return [
    ...Array.from({ length: S.rows }, (_, i) => S.box('row', u, deep / 2 - S.run * (i + 0.5), w, S.run, S.rise * (i + 1), { label: String(q) })), S.box('row', u, -deep / 2 - 0.65, w, 1.3, S.rise * S.rows, { label: 'walk' }),
    S.box('standback', u + q * 1, back - 0.12, w - 2, 0.24, S.roof), S.box('standside', q * (S.half + 0.12), -1.3, 0.24, 3.4, S.roof), S.box('mast', q * (S.half - 0.4), deep / 2 - 0.4, 0.22, 0.22, S.roof, { b: S.rise }), S.box('mast', q * (S.gap + 0.4), deep / 2 - 0.4, 0.22, 0.22, S.roof, { b: S.rise })]; }),
  ...capped(S.box('standroof', 0, -0.4, S.half * 2 + 1, deep + 2.8, S.roof + 0.3, { b: S.roof })),
  // the alley's far side: the back of somebody else's building
  ...capped(S.box('backs', 0, back - 6.4, 26, 7.4, 7.5)), S.box('dump', -5.4, back - 0.85, 2, 1, 1.4), S.box('acbox', 7, back - 2.4, 1.2, 0.6, 1.2),
  ...beside(TRACK.east, 5.3, 19, -18.2, 22, -13.6, 'krail', 2.4), ...hoard(TRACK.east, 5.3, 24.4, -10.8, 27.4, -6, 2.4),
  // the plaza wall and the ticket cabin behind it: between them nobody on the track can see the east end
  ...capped(s('pwall', 34.2, -2.2, 0.35, 9, 3, { label: 'e' })), ...capped(s('cabin', 37.4, 5.2, 2.5, 4.4, 2.8, { label: 'e' })), s('jersey', 40, -6.6, 3, 0.6, 1.05),
  // kiosk, then the checkpoint: two booths, a gate, sandbags
  ...capped(s('kiosk', 37.4, -10.4, 2.1, 2.1, 2.6)), ...capped(s('booth2', 34.4, 10.4, 1.5, 1.7, 2.5)), ...capped(s('booth2', 39.4, 10.4, 1.5, 1.7, 2.5)), s('sandbags', 40, 8, 2.6, 0.7, 1), ...capped(s('chain', 32, 12.4, 3, 0.12, 2.6, { r: -0.1 })), ...capped(s('pwall', 32.6, 6.4, 0.35, 5, 3, { label: 'e2', r: 0.12 })),
  // inside the bend: tent, ambulance, wreck, tyre wall, rail
  ...beside(TRACK.east, -5.3, 25.8, -9, 28.4, -2, 'krail', 2.5), ...beside(TRACK.east, -5.1, 28.5, 1.4, 27.8, 6.6, 'tyres', 2.2), ...[[-2.4, -1.8], [2.4, -1.8], [-2.4, 1.8], [2.4, 1.8]].map(([a, c]) => s('pole', 17.2 + a, -0.2 + c, 0.12, 0.12, 2.3)), s('canopy', 17.2, -0.2, 5, 3.8, 3.2, { b: 2.35, soft: true, label: 'tent' }), s('cot', 16, -1.2, 2, 0.75, 0.75), s('crate', 18.8, 0.9, 0.95, 0.95, 0.95, { r: 0.1 }), s('car', 20.2, -5.2, 5.2, 2.1, 2.4, { r: -0.9, color: '#b5b2a6', label: 'ambulance' }),
  s('wreck', 14, -10.4, 4.4, 1.9, 1.35, { r: 0.45, label: 'car' }), s('wreck', 16.4, -7.8, 1.9, 1.5, 0.95, { r: -0.5, label: 'engine' }), ...hoard(TRACK.main, -5.5, 10, 6.2, 14.6, 10.2, 2.4), s('sandbags', 11.2, -4.6, 2.6, 0.7, 1, { r: 0.6 }), ...capped(P('car', -4.2, -8.8, 2.5, 7.4, 3.1, { color: '#8a2a22', label: 'fire' })),
];

const edge = (x: number, z: number, w: number, d: number): Solid => ({ x, z, w, d, h: TOP, kind: 'edge', soft: true });
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
const plates = (list: number[][]): TargetSpot[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
export const MAYDAY: GameMap = {
  id: 'mayday', name: 'Mayday Raceway', halfX: HX, halfZ: HZ, side: 'x', home: 4,
  solids: [edge(0, -HZ - 0.5, HX * 2 + 2, 1), edge(0, HZ + 0.5, HX * 2 + 2, 1), edge(-HX - 0.5, 0, 1, HZ * 2 + 2), edge(HX + 0.5, 0, 1, HZ * 2 + 2), ...plane, ...west, ...north, ...south, ...east],
  spawns: at([[-40.6, 0.2, -1.57], [-38.4, 1.8, -1.57], [-36.2, 0.2, -1.57], [-38.4, -1, -1.57], [38.6, -3, 1.57], [40.6, -1.2, 1.57], [38.6, 0.4, 1.57], [40.4, 2, 1.57],
    [-34.6, -10.4, 3.1], [-40.4, 14.6, -1.57], [-37.4, 30.6, -1.2], [-29.4, 29.4, -0.6], [-39, -30.4, -1.57], [-20, -30.6, -1.57], [-5.4, -24.2, 3.1], [5, -27, 3.1], [11.6, -30.6, 2.6], [39.4, -14.2, 2.2], [30.4, 9.6, 0.6], [40.4, 23.4, 1.2], [31, 24.6, 1], [14.6, 29.8, 0.3], [2.6, 30.2, 0.4], [-8.4, 29, -0.4], [-9.8, 18.4, -1.57], [2.2, 21, 1.2], [21.4, -1.8, 1.2], [-9.4, 9.6, -0.6]]),
  targets: plates([[-17.4, -6, 1.2], [9.4, -11, 1], [-4.8, -24.2, 2.6], [6.2, -25.6, 2.8, K.f1], [10, 16.6, -2.2], [-8.4, 16.4, 2.4], [22.6, 1.6, 1.4], [-28.8, 15.4, 0], [4.6, 11, 0.6]]),
};
