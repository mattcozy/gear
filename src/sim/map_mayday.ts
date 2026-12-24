// Mayday Raceway, 74 x 58 m, laid straight over Matt's sketch. The circuit is 9 m wide and everything else is sized against a 1.8 m person.
// West: garage, pit yard, team end, truck yard. North: burger shop, alley, tower. East: grandstand, checkpoint, team end. South: ruin, huts, footbridge. A crashed gunship lies across the middle.
import type { Solid } from './solid';
import type { GameMap, Spawn, TargetSpot } from './dockyard';

const HX = 37, HZ = 29, TOP = 15;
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
  main: path(4.6, [[-90, -18], [-70, -21], [-52, -21.6], [-36, -21.6], [-23, -20.8], [-14.6, -17], [-7.4, -10.6], [1, -2.8], [9.2, 5.2], [16, 11.2], [25, 15.8], [36, 16.9], [50, 15.2], [64, 10], [82, 1]]),
  west: path(4.5, [[-9.4, -12.6], [-13.4, -14.4], [-16.2, -10.5], [-17.4, -4], [-17.4, 3], [-17, 10], [-16, 17], [-13, 24], [-9, 30.5], [-3, 39], [9, 52]]),
  east: path(4.5, [[8, -70], [13, -54], [14.8, -42], [15.8, -30], [17, -22.5], [19.6, -15], [23.2, -8.8], [25.2, -2.6], [25.1, 3.8], [23.4, 8.6], [20.4, 12]]),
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
export const WING = { u: 0.5, root: 4.2, tip: 2.3, low: 3.95, thick: 0.72, north: -16.5, south: 16, snap: 2.55, engines: [5.4, 10.6] } as const;
export const chordAt = (v: number) => WING.root + (WING.tip - WING.root) * (Math.abs(v) / 16.5);
/** top of the fallen wing, this far out */
export const fallen = (v: number) => WING.low + WING.thick - 0.05 - ((v - WING.snap) / (WING.south - WING.snap)) * 4.25;
const P = PLANE.box, H = HULL, W = WING, side = (H.inner + H.outer) / 2, skin = H.outer - H.inner;
const hullWall = (q: number, a: number, b: number, lo = 0, hi: number = H.under): Solid => P('hull', (a + b) / 2, q * side, b - a, skin, hi, lo ? { b: lo } : {});
const crown = (a: number, b: number): Solid[] => [P('hull', (a + b) / 2, 0, b - a, 3.5, 3.5, { b: H.under }), P('hull', (a + b) / 2, 0, b - a, 2, 4.1, { b: 3.5 })];
const N = 13, run = (W.south - W.snap) / N;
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
  P('wingtop', W.u, 0, W.root, 5.1, W.low + W.thick, { b: W.low - 0.05 }), ...[0, 1, 2].map((i) => { const v = -4.87 - i * 4.65; return P('wingtop', W.u - 0.1, v, chordAt(v) - 0.1, 4.65, W.low + W.thick - 0.05, { b: W.low }); }),
  ...Array.from({ length: N }, (_, i) => { const v = W.snap + run * (i + 0.5), h = fallen(v + run / 2); return P('wingtop', W.u, v, chordAt(v) - 0.1, run + 0.02, h, h < 0.7 ? {} : { b: h - 0.6 }); }),
  // engines. The outer south one is on the ground
  P('engine', 2.6, -W.engines[0], 4.4, 1.15, 4.1, { b: 2.85 }), P('engine', 2.4, -W.engines[1], 4.2, 1.15, 4.1, { b: 2.85 }), P('engine', 2.6, W.engines[0], 4.4, 1.15, 3.15, { b: 2.0 }), ...capped(P('engine', 3.5, W.engines[1], 2.6, 1.25, 1.5)),
  // hold: the gun, its ammunition, strapped cargo
  P('gun', H.gun, 0.95, 1.5, 1.35, 1.55, { b: H.floor }), P('cargo', 2.1, -1.05, 1.5, 1.2, 1.55, { b: H.floor }), P('cargo', -5.3, -1.05, 1.4, 1.2, 1.3, { b: H.floor }), P('cargo', 7.2, 0.95, 1.2, 1.4, 1.5, { b: H.floor }),
];

/* ---------- west ---------- */
export const GARAGE = { x0: -36.8, mid: -31.6, x1: -26, z0: -16, z1: -7.2, low: 4, high: 5 };
const G = GARAGE, gz = (G.z0 + G.z1) / 2, gd = G.z1 - G.z0;
const west: Solid[] = [
  // Jalal's Auto: a lower shed and a taller one with its corner knocked out, two open bays, a side door to the pit yard
  ...wall('x', G.z1, G.x0, G.mid, 0, G.low, [[-36, -32.6, 0, 3]], 'garage', 1), ...wall('x', G.z1, G.mid, G.x1, 0, G.high, [[-30.6, -27.1, 0, 3.1]], 'garage2', 1), ...wall('x', G.z0, G.x0, G.mid, 0, G.low, [[-35, -33.2, 1.5, 2.6]], 'garage', -1), ...wall('x', G.z0, G.mid, G.x1, 0, G.high, [[-29.8, -28, 1.5, 2.6]], 'garage2', -1),
  ...wall('z', G.x1, G.z0, G.z1, 0, G.high, [[-15.2, -14, 1.4, 2.6], [-13.3, -11.7], [-10.6, -9.4, 1.4, 2.6]], 'garage2', 1), ...wall('z', G.x0, G.z0, G.z1, 0, G.low, [], 'garage', -1), ...wall('z', G.mid, G.z0, G.z1, 0, G.high, [[-12.6, -9.6, 0, 2.8]], 'garage2'),
  s('rooftop', (G.x0 + G.mid) / 2, gz, G.mid - G.x0, gd + 0.3, G.low + 0.35, { b: G.low, label: 'garage' }), s('rooftop', (G.mid + G.x1) / 2, gz, G.x1 - G.mid + 0.3, gd + 0.3, G.high + 0.35, { b: G.high, label: 'garage2' }), lid((G.x0 + G.x1) / 2, gz, G.x1 - G.x0 + 0.3, gd + 0.3, G.low + 0.35),
  s('car', -34.3, -11.4, 1.85, 4.4, 1.4, { r: 0.05, color: '#6b322b', label: 'stripped' }), s('lift', -28.8, -11.2, 2.9, 0.5, 2.6, { label: 'posts' }), s('bench', -28.8, -15.4, 3.2, 0.8, 0.95), s('drawers', -26.6, -8, 0.7, 1, 1.15), s('tyres', -36.1, -15.3, 0.9, 0.9, 1.3), s('drums', -32.1, -8, 0.65, 0.65, 0.95),
  // pit yard and the curved wall round it
  ...hoard(TRACK.west, 5.4, -14.6, -14.4, -17.2, -7, 2.4), s('car', -24.2, -13.6, 1.8, 4.1, 1.42, { r: 0.12, color: '#8f8b80', label: 'hatch' }), s('car', -24.5, -8.2, 1.95, 4.8, 1.75, { r: -0.04, color: '#46565e', label: 'pickup' }),
  // the paddock wall and the site cabin behind it: between them nobody on the track can see the west end
  ...capped(s('pwall', -23, -1.2, 0.35, 6.4, 3, { label: 'w' })), ...capped(s('cabin', -27.4, 0.2, 2.5, 4.4, 2.8, { label: 'w' })),
  // truck yard, upper half
  ...capped(s('ywall', -30.4, 3.2, 8, 0.3, 2.8, { label: 'top' })), s('car', -34.9, 6.4, 3.7, 2, 2.3, { color: '#a9a79c', label: 'truck' }), s('car', -34.9, 10.4, 3.7, 2, 2.3, { color: '#56655a', label: 'truck' }),
  ...capped(s('trailer', -31.3, 9.4, 2.5, 10.4, 3.9, { r: 0.02, color: '#9d9e98', label: '0' })), ...capped(s('trailer', -27.4, 10.2, 2.5, 10.4, 3.9, { r: 0.03, color: '#66433a', label: '1' })),
  s('cabinet', -23.9, 5, 1.2, 2.4, 1.7), s('cabinet', -23.8, 10.8, 1.2, 2.8, 1.7), ...capped(s('ywall', -35.6, 15.2, 2.8, 0.3, 2.8, { label: 'stub' })),
  // truck yard, lower half: a tarp over a workbench, one more trailer, and the drawn row of loose concrete blocks closing the yard off from the track
  s('bench', -36, 19.8, 1.1, 3.6, 0.95, { label: 'long' }), s('canopy', -35, 19.8, 3.6, 5.6, 2.95, { b: 2.55, soft: true, label: 'tarp' }), ...[[-36.7, 17.2], [-33.3, 17.2], [-36.7, 22.4], [-33.3, 22.4]].map(([x, z]) => s('pole', x, z, 0.12, 0.12, 2.6)),
  ...capped(s('trailer', -30, 25.6, 2.5, 8.4, 3.7, { r: Math.PI / 2 - 0.02, color: '#55666d', label: '2' })), s('pallets', -30, 19.4, 1.3, 1.1, 1.05, { r: 0.1 }), s('pallets', -28.5, 19.2, 1.3, 1.1, 0.75, { r: -0.05 }),
  s('jersey', -24, 16.8, 0.6, 3, 1.05, { r: 0.2 }), s('jersey', -22.6, 20.4, 0.6, 3, 1.05, { r: 0.42 }), s('jersey', -20.6, 23.8, 0.6, 3, 1.05, { r: 0.55 }),
  ...beside(TRACK.west, 5.4, -17.4, 3, -17, 10.6, 'krail', 2.6), ...hoard(TRACK.west, 5.4, -16.6, 13.4, -13.4, 23.4, 2.6),
];

/* ---------- north ---------- */
export const NORTH = { b0: -8.4, b1: -1, m1: 3.6, t1: 9.4, back: -26.4, front: -20, tz: -19.2, bh: 3.7, f1: 3.2, f2: 6.4, f3: 9.6, cab: 13.4 };
const K = NORTH, tw = K.t1 - K.m1, tc = (K.t1 + K.m1) / 2, td = K.tz - K.back, tzc = (K.tz + K.back) / 2;
const north: Solid[] = [
  // the burger shop: front door, back door, and a door into the alley
  ...wall('x', K.front, K.b0, K.b1, 0, K.bh, [[-7.9, -5.5, 0.9, 2.6], [-4.9, -3.3], [-2.7, -1.3, 0.9, 2.6]], 'burger', 1), ...wall('x', K.back, K.b0, K.b1, 0, K.bh, [[-4.2, -2.7]], 'burger', -1), ...wall('z', K.b0, K.back, K.front, 0, K.bh, [[-23.2, -20.9, 0.9, 2.6]], 'burger', -1), ...wall('z', K.b1, K.back, K.front, 0, K.f1 + 3, [[-23.4, -21.8]], 'burger', 1),
  s('rooftop', (K.b0 + K.b1) / 2, (K.back + K.front) / 2, K.b1 - K.b0 + 0.3, K.front - K.back + 0.3, K.bh + 0.35, { b: K.bh, label: 'burger' }), lid((K.b0 + K.b1) / 2, (K.back + K.front) / 2, K.b1 - K.b0 + 0.3, K.front - K.back + 0.3, K.bh + 0.35),
  s('counter', -5.2, -23.4, 4, 0.7, 1.08), s('grill', -6.4, -25.8, 2.6, 0.8, 0.95), s('fridge', -1.55, -25.4, 0.8, 1.2, 2.1), s('booth', -7.6, -21.1, 1, 1.4, 1.05), s('table', -10.4, -23.4, 1, 1, 0.78, { label: 'parasol' }), s('table', -11.4, -25.4, 1, 1, 0.78, { label: 'parasol' }), s('table', -14.4, -26.2, 1, 1, 0.78, { label: 'parasol', r: 0.4 }),
  // the alley: an arch under the middle building, which has lost its roof and half its front
  ...wall('x', K.front, K.b1, K.m1, 0, K.f1 - 0.25, [[0.2, 2.6, 0, 2.7]], 'alley', 1), ...wall('x', K.back, K.b1, K.m1, 0, K.f1 - 0.25, [[0.2, 2.6, 0, 2.7]], 'alley', -1), s('deck', (K.b1 + K.m1) / 2, (K.back + K.front) / 2, K.m1 - K.b1 + 0.3, K.front - K.back + 0.3, K.f1, { b: K.f1 - 0.25, label: 'alley' }),
  ...wall('x', K.front, K.b1, 1, K.f1, K.f1 + 2.9, [[-0.2, 0.7, 1, 2.3]], 'alley', 1), ...wall('x', K.back, K.b1, K.m1, K.f1, K.f1 + 2.9, [[-0.1, 1.2, 1, 2.3], [1.9, 3.1, 1, 2.3]], 'alley', -1), lid((K.b1 + K.m1) / 2, K.back, K.m1 - K.b1, 0.3, K.f1 + 2.9), lid(0.1, K.front, 1.8, 0.3, K.f1 + 2.9), lid(K.b1, (K.back + K.front) / 2, 0.3, K.front - K.back, K.f1 + 3), rail(1, K.front + 0.05, 2.2, K.front + 0.05, K.f1), s('rubble', 1.4, -25.6, 1.6, 0.9, K.f1 + 0.55, { b: K.f1 }),
  s('skip', 2.9, -21.4, 1.1, 1.9, 1.4), s('bin', -0.3, -25.7, 0.65, 0.75, 1.1), s('skip', -6.8, -28.6, 2, 1.1, 1.4), ...capped(s('crates', 4.6, -28.4, 1.4, 1.4, 2.5, { r: 0.05 })), s('acbox', 7.6, -28.6, 1.6, 0.9, 1.3),
  // control tower: a room on the ground, a room up the outside stairs, scenery above that
  ...wall('x', K.tz, K.m1, K.t1, 0, K.f1 - 0.25, [[4.3, 5.9, 1, 2.4], [7, 8.6]], 'tower', 1), ...wall('x', K.back, K.m1, K.t1, 0, K.f1 - 0.25, [[5.6, 7.6, 1.3, 2.4]], 'tower', -1), ...wall('z', K.m1, K.back, K.tz, 0, K.f1 - 0.25, [[-25, -23.4]], 'tower', -1), ...wall('z', K.t1, K.back, K.tz, 0, K.f1 - 0.25, [], 'tower', 1),
  s('deck', tc, tzc, tw + 0.3, td + 0.3, K.f1, { b: K.f1 - 0.25, label: 'tower' }),
  ...wall('x', K.tz, K.m1, K.t1, K.f1, K.f2 - 0.25, [[4.1, 5.8, 1, 2.4], [6.8, 8.4]], 'tower', 1), ...wall('x', K.back, K.m1, K.t1, K.f1, K.f2 - 0.25, [[4.4, 6, 1, 2.4], [7, 8.6, 1, 2.4]], 'tower', -1), ...wall('z', K.m1, K.back, K.tz, K.f1, K.f2 - 0.25, [[-24.4, -22.8]], 'tower', -1), ...wall('z', K.t1, K.back, K.tz, K.f1, K.f2 - 0.25, [[-25.8, -24.3], [-23, -20.6, 1, 2.4]], 'tower', 1),
  s('rooftop', tc, tzc, tw + 0.3, td + 0.3, K.cab, { b: K.f2 - 0.25, label: 'tower' }),
  ...stairs(10.35, -19.3, 0, -0.46, 10, K.f1, 1.55, 't'), s('deck', 10.35, -25, 1.55, 2.24, K.f1, { b: K.f1 - 0.2, label: 'grate' }), rail(11.1, -26.1, 11.1, -23.9, K.f1), rail(9.6, -26.1, 11.1, -26.1, K.f1), s('leg', 11, -26, 0.16, 0.16, K.f1 - 0.2), s('leg', 11, -24.1, 0.16, 0.16, K.f1 - 0.2),
  // the balcony: the second way out, down on to the road
  s('deck', 7.2, -18.3, 3.6, 1.5, K.f1, { b: K.f1 - 0.2, label: 'grate' }), rail(5.44, -17.6, 7.5, -17.6, K.f1), rail(5.44, -19, 5.44, -17.6, K.f1), rail(8.96, -19, 8.96, -17.6, K.f1), s('leg', 5.55, -17.7, 0.16, 0.16, K.f1 - 0.2), s('leg', 8.85, -17.7, 0.16, 0.16, K.f1 - 0.2),
  s('desk', 5.3, -22, 2, 0.9, 1.05, { label: 'radio' }), s('desk', 4.4, -20.3, 0.85, 1.7, K.f1 + 0.95, { b: K.f1, label: 'radio' }), s('desk', 6.6, -25.6, 2, 0.8, K.f1 + 0.95, { b: K.f1, label: 'radio' }), s('locker', 8.9, -22, 0.55, 1.8, 2.05), s('fridge', 4.15, -25.6, 0.6, 0.8, 1.9, { label: 'rack' }),
  // the wall between track and shops, the tyre wall on the outside of the bend, and the marshals' tyres the wing knocked over
  ...hoard(TRACK.main, -5.5, -15.6, -17.6, -10, -12.8, 2.6), ...beside(TRACK.main, -5.5, -7.6, -10.8, -4.4, -8, 'krail', 2.6), ...beside(TRACK.main, -5.7, -31, -21.6, -17, -18.4, 'tyres', 2.2), s('tyres', 1.6, -14, 2.4, 1.3, 0.75, { r: 0.5, label: 'pile' }), s('tyres', 3.8, -12, 1.2, 1.1, 1.05, { r: 0.9, label: 'pile' }),
  ...beside(TRACK.east, -5, 16, -29, 17, -22.6, 'krail', 2.6), ...beside(TRACK.east, -5.3, 18.2, -18.6, 19.4, -15.4, 'krail', 2.6),
];

/* ---------- south ---------- */
export const RUIN = { x0: -9.4, x1: -0.8, z0: 11.8, z1: 20.4, h: 3.2 };
export const HUTS = [{ x: 4.3, z: 14.2, w: 6.2, d: 4.4, h: 2.9 }, { x: 3.9, z: 22.8, w: 6.6, d: 5.6, h: 3 }];
export const BRIDGE = { ...frame(15.7, 12.5, -0.99), top: 3.2, half: 5.8, width: 2.1, n: 10, run: 0.38 };
const U = RUIN, B = BRIDGE, step = B.top / B.n;
const hut = (i: number, doors: Hole[][], label: string): Solid[] => { const q = HUTS[i], x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2; return [...wall('x', z0, x0, x1, 0, q.h, doors[0], label, -1), ...wall('x', z1, x0, x1, 0, q.h, doors[1], label, 1), ...wall('z', x0, z0, z1, 0, q.h, doors[2], label, -1), ...wall('z', x1, z0, z1, 0, q.h, doors[3], label, 1), s('rooftop', q.x, q.z, q.w + 0.3, q.d + 0.3, q.h + 0.3, { b: q.h, label }), lid(q.x, q.z, q.w + 0.3, q.d + 0.3, q.h + 0.3)]; };
const south: Solid[] = [
  // ruined corner building: half its upper floor is left, up the inside stairs, and you can drop off the broken edge
  ...wall('x', U.z0, U.x0, U.x1, 0, U.h - 0.25, [[-8.6, -7, 1, 2.4], [-6, -4], [-3.2, -1.7, 1, 2.4]], 'ruin', -1), ...wall('x', U.z1, U.x0, U.x1, 0, U.h - 0.25, [[-8.4, -6.8, 1, 2.4], [-5.6, -3.9]], 'ruin', 1), ...wall('z', U.x0, U.z0, U.z1, 0, U.h - 0.25, [[12.8, 14.4, 1, 2.4], [15.4, 17], [18, 19.4, 1, 2.4]], 'ruin', -1), ...wall('z', U.x1, U.z0, 15, 0, 2.3, [], 'ruin', 1), ...wall('z', U.x1, 18.6, U.z1, 0, 1.5, [], 'ruin', 1), s('rubble', -0.6, 16.8, 2, 2.6, 0.75, { r: 0.2 }), s('rubble', -1.7, 19.5, 1.4, 1.3, 1.1, { r: 0.3 }),
  s('deck', -7, 15.2, 4.8, 6.8, U.h, { b: U.h - 0.25, label: 'ruin' }), s('deck', -5.9, 19.5, 7, 1.8, U.h, { b: U.h - 0.25, label: 'ruin' }),
  ...stairs(-2.8, 13.1, 0, 0.5, 11, U.h, 1.25, 'c'),
  ...wall('x', U.z0, U.x0, -4.6, U.h, U.h + 3, [[-8.6, -7, 1, 2.4]], 'ruin', -1), ...wall('z', U.x0, U.z0, U.z1, U.h, U.h + 3, [[12.8, 14.4, 1, 2.4], [15.4, 17, 1, 2.4], [18, 19.4, 1, 2.4]], 'ruin', -1), ...wall('x', U.z1, U.x0, -6.2, U.h, U.h + 2.2, [], 'ruin', 1), ...wall('x', U.z1, -6.2, -2.4, U.h, U.h + 0.9, [], 'ruin', 1),
  lid(-7, U.z0, 4.8, THICK, U.h + 3), lid(U.x0, 16.1, THICK, 8.6, U.h + 3), lid(-7.8, U.z1, 3.2, THICK, U.h + 2.2), s('desk', -8.6, 13.6, 0.8, 1.6, 0.8), s('sofa', -7.3, 12.8, 2, 0.9, U.h + 0.8, { b: U.h }), s('racking', -8.8, 18.8, 0.5, 1.8, 2),
  // two huts, each with two doors
  ...hut(0, [[[1.9, 3.4], [4.7, 6.5, 1, 2.2]], [[5.1, 6.6]], [], [[13.4, 15, 1, 2.2]]], 'hut0'), ...hut(1, [[[5.1, 6.6], [1.5, 3.1, 1, 2.2]], [[2.9, 4.7, 1, 2.2]], [[22.2, 23.7]], [[21.8, 23.4, 1, 2.2]]], 'hut1'),
  s('locker', 1.65, 15.7, 0.55, 1, 2), s('desk', 6.4, 13.2, 0.8, 1.6, 0.8), s('genset', 5.7, 24.4, 1.8, 1.1, 1.35), s('racking', 2, 20.6, 1.8, 0.5, 2),
  // the footbridge
  B.box('bridge', 0, 0, B.half * 2, B.width, B.top, { b: B.top - 0.25 }),
  ...[-1, 1].flatMap((q) => Array.from({ length: B.n - 1 }, (_, i) => { const h = B.top - step * (i + 1); return B.box('bridge-step', q * (B.half + B.run * (i + 0.5)), 0, B.run, B.width, h, { b: Math.max(0, h - 0.36), label: q > 0 ? '-u' : '+u' }); })),
  ...[-1, 1].map((q) => B.box('bridge-rail', 0, q * (B.width / 2 - 0.05), B.half * 2, 0.08, B.top + 1.1, { b: B.top, soft: true })), ...[-1, 1].flatMap((q) => [-1, 1].map((e) => B.box('leg', q * (B.half - 0.2), e * (B.width / 2 - 0.15), 0.24, 0.24, B.top - 0.25))),
  // barriers on the outside of the circuit, with gaps at the crossings
  ...beside(TRACK.main, 5.5, 5, 1, 9.6, 5.6, 'krail', 2.6), ...beside(TRACK.main, 5.5, 10.6, 6.4, 13, 8.6, 'tyres', 2.2), ...hoard(TRACK.main, 5.5, 19.4, 13.2, 29, 16.6, 2.7), ...beside(TRACK.main, 5.5, 31.4, 16.9, 37, 16.9, 'krail', 2.7), ...hoard(TRACK.west, -5.4, -16.9, 11.6, -16.2, 16.6, 2.5),
  // a car that never finished the lap, the cordon round the crash, stores behind the huts, the recovery truck and a skip
  s('car', -10.8, -5.6, 1.85, 4.4, 1.35, { r: -1.05, color: '#827e74', label: 'wreck' }), s('jersey', -11, 1, 0.6, 3, 1.05, { r: -0.2 }), s('jersey', -10.4, 4.6, 0.6, 3, 1.05, { r: -0.25 }), s('crate', -6.4, -0.4, 1.2, 1.2, 1.2, { r: 0.2 }), s('tyres', -3.4, 24.2, 0.75, 2.4, 1.1), s('pallets', -0.4, 22, 1.3, 1.1, 0.9, { r: 0.1 }), s('drums', -0.4, 24, 0.65, 1.3, 0.95),
  s('car', 18.2, 24, 7, 2.4, 2.8, { r: -0.24, color: '#94713a', label: 'recovery' }), ...capped(s('box20', 31, 26.2, 2.44, 6.06, 2.6, { r: Math.PI / 2 - 0.06, color: '#4e5d64', label: 'OVAL 2210' })), s('tyres', 25.6, 23.6, 2.2, 0.75, 1.1, { r: -0.1 }), s('crate', 24, 27.2, 1.2, 1.2, 1.2, { r: 0.1 }), s('crate', 10.6, 25.8, 1.2, 1.2, 1.2, { r: 0.1 }),
];

/* ---------- east ---------- */
export const STAND = { ...frame(28.4, -17, 0.96), half: 9, rows: 6, rise: 0.38, run: 0.76, gap: 1.2, roof: 6.8 };
const S = STAND, deep = S.rows * S.run, back = -deep / 2 - 1.3;
const east: Solid[] = [
  // the grandstand, split by a passage to the alley behind
  ...[-1, 1].flatMap((q) => { const u = (q * (S.half + S.gap)) / 2, w = S.half - S.gap; return [
    ...Array.from({ length: S.rows }, (_, i) => S.box('row', u, deep / 2 - S.run * (i + 0.5), w, S.run, S.rise * (i + 1), { label: String(q) })), S.box('row', u, -deep / 2 - 0.65, w, 1.3, S.rise * S.rows, { label: 'walk' }),
    S.box('standback', u + q * 1, back - 0.12, w - 2, 0.24, S.roof), S.box('standside', q * (S.half + 0.12), -1.3, 0.24, 3.4, S.roof), S.box('mast', q * (S.half - 0.4), deep / 2 - 0.4, 0.22, 0.22, S.roof, { b: S.rise }), S.box('mast', q * (S.gap + 0.4), deep / 2 - 0.4, 0.22, 0.22, S.roof, { b: S.rise })]; }),
  ...capped(S.box('standroof', 0, -0.4, S.half * 2 + 1, deep + 2.8, S.roof + 0.3, { b: S.roof })),
  // the alley's far side: the back of somebody else's building
  ...capped(S.box('backs', 0, back - 6.4, 26, 7.4, 7.5)), S.box('skip', -5.4, back - 0.85, 2, 1, 1.4), S.box('acbox', 7, back - 2.4, 1.2, 0.6, 1.2),
  ...beside(TRACK.east, 5.3, 19.4, -15.4, 20.8, -12.8, 'krail', 2.4), ...hoard(TRACK.east, 5.3, 22.6, -9.8, 24.6, -5.2, 2.4),
  // the plaza wall and the ticket cabin behind it: between them nobody on the track can see the east end
  ...capped(s('pwall', 31.2, -1.8, 0.35, 8, 3, { label: 'e' })), ...capped(s('cabin', 35, 4.8, 2.5, 4.4, 2.8, { label: 'e' })),
  // kiosk, then the checkpoint: two booths, a gate, sandbags
  ...capped(s('kiosk', 35.4, -8.6, 2.1, 2.1, 2.6)), ...capped(s('booth2', 31, 9.6, 1.5, 1.7, 2.5)), ...capped(s('booth2', 35.6, 9.6, 1.5, 1.7, 2.5)), s('sandbags', 33.4, 8.6, 2.2, 0.7, 1), ...capped(s('chain', 29, 11, 2.8, 0.12, 2.6, { r: -0.1 })), ...capped(s('pwall', 30.2, 6, 0.35, 4.6, 3, { label: 'e2', r: 0.14 })),
  // inside the bend: tent, ambulance, wreck, tyre wall, rail
  ...beside(TRACK.east, -5.3, 22.8, -9.4, 25.2, -2.4, 'krail', 2.5), ...beside(TRACK.east, -5.1, 25.2, 0, 25.1, 3.4, 'tyres', 2.2), ...[[-2.4, -1.8], [2.4, -1.8], [-2.4, 1.8], [2.4, 1.8]].map(([a, c]) => s('pole', 15.4 + a, -0.2 + c, 0.12, 0.12, 2.3)), s('canopy', 15.4, -0.2, 5, 3.8, 3.2, { b: 2.35, soft: true, label: 'tent' }), s('cot', 14.2, -1.2, 2, 0.75, 0.75), s('crate', 17, 0.9, 0.95, 0.95, 0.95, { r: 0.1 }), s('car', 25.6, 11.2, 5.2, 2.1, 2.4, { r: -0.3, color: '#b5b2a6', label: 'ambulance' }),
  s('wreck', 12.6, -9.2, 4.4, 1.9, 1.35, { r: 0.45, label: 'car' }), s('wreck', 15.4, -6.8, 1.9, 1.5, 0.95, { r: -0.5, label: 'engine' }), ...hoard(TRACK.main, -5.5, 10, 6, 14.2, 9.6, 2.4), s('sandbags', 10.4, -4.4, 2.6, 0.7, 1, { r: 0.6 }), ...capped(P('car', -4.4, -8.8, 2.5, 7.4, 3.1, { color: '#7a2c25', label: 'fire' })),
];

const edge = (x: number, z: number, w: number, d: number): Solid => ({ x, z, w, d, h: TOP, kind: 'edge', soft: true });
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
const plates = (list: number[][]): TargetSpot[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
export const MAYDAY: GameMap = {
  id: 'mayday', name: 'Mayday Raceway', halfX: HX, halfZ: HZ, side: 'x', home: 4,
  solids: [edge(0, -HZ - 0.5, HX * 2 + 2, 1), edge(0, HZ + 0.5, HX * 2 + 2, 1), edge(-HX - 0.5, 0, 1, HZ * 2 + 2), edge(HX + 0.5, 0, 1, HZ * 2 + 2), ...plane, ...west, ...north, ...south, ...east],
  spawns: at([[-35.6, -1, -1.57], [-33.4, 1.4, -1.57], [-31.2, -0.8, -1.57], [-33.4, -3.4, -1.57], [33.4, -3.8, 1.57], [35.6, -2.4, 1.57], [33.4, -0.8, 1.57], [35.4, 1, 1.57],
    [-29.8, -8.8, 3.1], [-35.6, 13.4, -1.57], [-35.4, 27.4, -1.2], [-24, 26.8, -0.6], [-34, -27.6, -1.57], [-18.6, -27.4, -1.57], [-4.2, -21.6, 3.1], [6.2, -24.4, 3.1], [12.6, -27.6, 2.6], [20.2, -27.4, 2.6], [27.6, 9.6, 0.6], [35.8, 23.6, 1.2], [27.6, 25.4, 1], [13.4, 27, 0.3], [2.4, 27.4, 0.4], [-7, 27, -0.4], [-7.8, 17.8, -1.57], [2.6, 18, 1.2], [18.6, 2.8, 1.2], [-6.8, 9.8, -0.6]]),
  targets: plates([[-14.4, -5, 1.2], [9.4, -11.6, 1], [-3.6, -21.6, 2.6], [7.4, -23, 2.8, K.f1], [9.2, 16.6, -2.2], [-6.4, 15.8, 2.4], [20.6, 0.4, 1.4], [-25.4, 16.6, 0], [4.6, 9.4, 0.6]]),
};
