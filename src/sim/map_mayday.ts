// Mayday Raceway, 52 x 41 m, from Matt's sketch. A street circuit with a crashed gunship across the middle.
// West: garage, pit yard, team end, truck yard. North: burger shop, alley, tower. East: grandstand, checkpoint, team end. South: ruin, huts, footbridge.
import type { Solid } from './solid';
import type { GameMap, Spawn, TargetSpot } from './dockyard';

const HX = 26, HZ = 20.5, TOP = 12;
type More = Partial<Solid>;
const s = (kind: string, x: number, z: number, w: number, d: number, h: number, o: More = {}): Solid => ({ x, z, w, d, h, kind, ...o });
/** nobody gets on top of this: an unseen column that only stops people */
const lid = (x: number, z: number, w: number, d: number, b: number, r?: number): Solid => ({ x, z, w, d, b, h: TOP, kind: 'lid', soft: true, ...(r ? { r } : {}) });
const capped = (q: Solid): Solid[] => [q, lid(q.x, q.z, q.w, q.d, q.h, q.r)];

/** an opening in a wall: from, to, sill, head */
type Hole = [number, number, number?, number?];
const THICK = 0.3;
/** a wall along x (at depth z) or along z (at x), standing on `b`, with doors and windows cut out of it */
function wall(along: 'x' | 'z', at: number, from: number, to: number, b: number, h: number, holes: Hole[] = [], label = ''): Solid[] {
  const out: Solid[] = [], put = (kind: string, p: number, q: number, lo: number, hi: number) => { if (q - p > 0.01 && hi - lo > 0.01) out.push({ kind, h: hi, ...(lo ? { b: lo } : {}), label, ...(along === 'x' ? { x: (p + q) / 2, z: at, w: q - p, d: THICK } : { x: at, z: (p + q) / 2, w: THICK, d: q - p }) }); };
  let p = from; for (const [c, d, sill = 0, head = 2.4] of [...holes].sort((m, n) => m[0] - n[0])) { put('wall', p, c, b, h); if (sill) put('sill', c, d, b, b + sill); put('lintel', c, d, b + head, h); p = d; } put('wall', p, to, b, h);
  return out;
}
const stairs = (x: number, z: number, dx: number, dz: number, n: number, top: number, width: number): Solid[] =>
  Array.from({ length: n }, (_, i) => { const h = (top * (i + 1)) / n; return { x: x + dx * i, z: z + dz * i, w: dx ? Math.abs(dx) : width, d: dz ? Math.abs(dz) : width, h, b: Math.max(0, h - 0.32), kind: 'stair', label: dx ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z' }; });
const rail = (x0: number, z0: number, x1: number, z1: number, y: number): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + 0.08, d: Math.abs(z1 - z0) + 0.08, h: y + 1.05, b: y, kind: 'rail', soft: true });
/** a thing's own space: u along it, v across it (to the right of u when seen from above) */
export const frame = (cx: number, cz: number, turn: number) => { const r = -turn, c = Math.cos(turn), n = Math.sin(turn); return { r, x: (u: number, v: number) => cx + u * c - v * n, z: (u: number, v: number) => cz + u * n + v * c, box: (kind: string, u: number, v: number, w: number, d: number, h: number, o: More = {}): Solid => ({ kind, x: cx + u * c - v * n, z: cz + u * n + v * c, w, d, h, ...o, r: r + (o.r ?? 0) }) }; };

/* ---------- the plane: nose south-east, tail north-west. u runs to the nose, +v is its south side ---------- */
export const PLANE = frame(-1.2, -0.8, 0.49);
export const HULL = { half: 1.85, wall: 0.26, floor: 0.35, under: 2.95, top: 3.3, back: -9, front: 7, breach: [2.7, 4.9], door: [4.4, 5.9], tear: [-6, -3.2] } as const;
const P = PLANE.box, H = HULL, side = H.half - H.wall / 2;
const hullWall = (q: number, a: number, b: number, lo = 0, hi: number = H.under): Solid => P('hull', (a + b) / 2, q * side, b - a, H.wall, hi, lo ? { b: lo } : {});
export const RAMP_WING = { n: 8, run: 0.8, rise: H.top / 9, u: 1.1, chord: 2.6 };
const W = RAMP_WING;
const plane: Solid[] = [
  P('hull-floor', (H.back + H.front) / 2, 0, H.front - H.back, H.half * 2, H.floor),
  P('ramp', H.back - 0.65, 0, 1.3, 3.1, 0.24), P('ramp', H.back - 1.95, 0, 1.3, 3.1, 0.12),
  // south side with the breach, north side with the crew door
  hullWall(1, H.back, H.breach[0]), hullWall(1, H.breach[1], H.front), hullWall(1, H.breach[0], H.breach[1], 2.55),
  hullWall(-1, H.back, H.door[0]), hullWall(-1, H.door[1], H.front), hullWall(-1, H.door[0], H.door[1], 2.55),
  // the top, torn open behind the wings
  P('hull-top', (H.back + H.tear[0]) / 2, 0, H.tear[0] - H.back, H.half * 2, H.top, { b: H.under }), P('hull-top', (H.tear[1] + H.front) / 2, 0, H.front - H.tear[1], H.half * 2, H.top, { b: H.under }),
  P('nose', H.front + 1.1, 0, 2.2, 3.6, 3.2), ...capped(P('nose', H.front + 2.8, 0, 1.2, 2.8, 2.3)), ...capped(P('nose', H.front + 3.85, 0, 0.9, 1.7, 2)), lid(PLANE.x(H.front + 1.1, 0), PLANE.z(H.front + 1.1, 0), 2.2, 3.6, 3.2, PLANE.r),
  // tail: the boom over the ramp, the fin and what is left of the tailplane
  ...capped(P('boom', H.back - 1.75, 0, 3.5, 2.4, 3.9, { b: 2.75 })), ...capped(P('fin', H.back - 1.9, 0, 2.9, 0.34, 8.4, { b: 3.9 })), ...capped(P('tailplane', H.back - 2.2, 0, 1.9, 8.6, 3.6, { b: 3.35 })),
  // south wing: snapped at the root, tip in the ground, a slope you can run up
  ...Array.from({ length: W.n }, (_, i) => { const h = H.top - W.rise * (i + 1); return P('wing-step', W.u, H.half + W.run * (i + 0.5), W.chord, W.run, h, h < 2.2 ? {} : { b: h - 0.3 }); }),
  P('engine', W.u + W.chord / 2 + 0.85, H.half + 4.1, 2.2, 1.15, 1.35), P('engine', W.u + W.chord / 2 + 0.5, H.half + 6.7, 1.9, 1.05, 0.95),
  // north wing: a stub still attached, the rest lying in the road
  P('wing-stub', W.u, -H.half - 1.7, 2.6, 3.4, H.top, { b: H.under }), P('engine', W.u + 0.9, -H.half - 2.5, 2.8, 1.1, H.under, { b: 2.05 }),
  P('growth', 0.5, -H.half - 2.6, 1.2, 1.2, 2.05), P('wing-low', 0.5, -8.1, 2.5, 3.6, 1.05, { r: 0.35 }),
  // hold: strapped cargo, and what grows out of the gun bay
  P('cargo', -1.1, -0.95, 1.5, 1.05, 1.5, { b: H.floor }), P('cargo', -6.6, 0.95, 1.2, 1.05, 1.3, { b: H.floor }), P('growth', -3.4, H.half + 0.62, 2, 1.25, 1.55),
];

/* ---------- west ---------- */
const GX0 = -26, GX1 = -16.6, GZ0 = -15.2, GZ1 = -8.2, GH = 3.7;
const west: Solid[] = [
  // Jalal's Auto: two open bays to the south, a side door to the pit yard
  ...wall('x', GZ1, GX0, GX1, 0, GH, [[-25.2, -21.9, 0, 2.9], [-20.9, -17.6, 0, 2.9]], 'garage'), ...wall('x', GZ0, GX0, GX1, 0, GH, [], 'garage'), ...wall('z', GX1, GZ0, GZ1, 0, GH, [[-13.4, -11.6]], 'garage'), ...wall('z', GX0 + 0.15, GZ0, GZ1, 0, GH, [], 'garage'),
  ...wall('z', -21.4, GZ0, GZ1, 0, 3.3, [[-12.6, -9.6]], 'garage'),
  s('slab', (GX0 + GX1) / 2, (GZ0 + GZ1) / 2, GX1 - GX0 + 0.3, GZ1 - GZ0 + 0.3, GH + 0.4, { b: GH }), lid((GX0 + GX1) / 2, (GZ0 + GZ1) / 2, GX1 - GX0 + 0.3, GZ1 - GZ0 + 0.3, GH + 0.4),
  s('car', -23.7, -11.6, 1.8, 4, 1.35, { r: 0.06, color: '#6b2a24' }), s('bench', -19.4, -14.65, 2.6, 0.7, 0.95), s('tyres', -25.3, -14.4, 0.9, 0.9, 1.2), s('lift', -18, -10.2, 0.9, 0.6, 1.5),
  // the corner behind the garage is another plot
  ...capped(s('wall', -21.3, (GZ0 - HZ) / 2 - 0.1, 9.4, HZ + GZ0, 3.4, { label: 'plot' })),
  // pit yard
  s('car', -12.6, -11.2, 1.8, 4, 1.3, { r: 1.15, color: '#8d8a7e' }), s('tyres', -14.6, -13.6, 1.8, 0.7, 1.05, { r: 0.2 }), s('jersey', -15.4, -9.2, 0.6, 3, 1.05, { r: 0.12 }), s('pitbox', -13.4, -17.4, 2.6, 1.1, 1.9, { r: 0.1 }),
  // the board that hides the west end from the track
  ...capped(s('board', -15.8, -0.9, 0.35, 5.8, 2.9, { label: 'w' })), s('jersey', -20.6, -5.6, 3, 0.6, 1.05, { r: 0.1 }), s('tyres', -17.6, 3.1, 0.7, 1.7, 1.05), ...capped(s('board', -11.7, 4.1, 3.8, 0.35, 2.3, { r: 0.5, label: 'n1' })),
  // truck yard
  ...capped(s('wall', -24.2, 5.3, 3.6, 0.3, 2.7, { label: 'yard' })), ...capped(s('wall', -18.7, 5.3, 3.8, 0.3, 2.7, { label: 'yard' })), ...capped(s('wall', -16.8, 7.4, 0.3, 4.5, 2.7, { label: 'yard' })), ...capped(s('wall', -16.8, 14.2, 0.3, 4.2, 2.7, { label: 'yard' })),
  ...capped(s('trailer', -24.1, 11, 2.4, 7, 3.4, { r: 0.03, color: '#7d8587' })), ...capped(s('trailer', -20.6, 11.9, 2.4, 7, 3.4, { r: -0.04, color: '#5d3a30' })),
  s('pallets', -18.3, 7.4, 1.3, 1.1, 1.05, { r: 0.2 }), s('container', -23.6, 18.9, 2.44, 4.6, 2.6, { r: Math.PI / 2, color: '#4d6470', label: 'OVAL 2210' }), s('pallets', -18.4, 17.6, 1.3, 1.1, 0.9, { r: -0.3 }),
  s('jersey', -15, 11.2, 0.6, 3, 1.05, { r: -0.15 }), s('jersey', -14.7, 17.6, 0.6, 2.6, 1.05, { r: 0.5 }), s('jersey', -14.4, 4.4, 0.6, 2.8, 1.05, { r: 0.35 }),
];

/* ---------- north ---------- */
const BX0 = -10.2, BX1 = -3, BZ0 = -17.9, BZ1 = -12.4, BH = 3.5, TX0 = -0.6, TX1 = 5.6, TZ0 = -17.9, TZ1 = -12.4, F1 = 3;
const north: Solid[] = [
  // the burger shop: front door, alley door, back door
  ...wall('x', BZ1, BX0, BX1, 0, BH, [[-9.6, -7.6, 1, 2.4], [-7, -5.3], [-4.9, -3.5, 1, 2.4]], 'burger'), ...wall('x', BZ0, BX0, BX1, 0, BH, [[-9.4, -7.9]], 'burger'), ...wall('z', BX0, BZ0, BZ1, 0, BH, [[-15.6, -13.4, 1, 2.4]], 'burger'), ...wall('z', BX1, BZ0, BZ1, 0, BH, [[-16.8, -15.2]], 'burger'),
  s('slab', (BX0 + BX1) / 2, (BZ0 + BZ1) / 2, BX1 - BX0 + 0.3, BZ1 - BZ0 + 0.3, BH + 0.4, { b: BH }), lid((BX0 + BX1) / 2, (BZ0 + BZ1) / 2, BX1 - BX0 + 0.3, BZ1 - BZ0 + 0.3, BH + 0.4),
  s('counter', -5.9, -15.4, 3.2, 0.7, 1.08), s('booth', -9.3, -13.5, 1.2, 0.9, 1.05),
  s('table', -11.8, -13.4, 0.9, 0.9, 0.85), s('dump', -4.6, -19.3, 2, 1.1, 1.35), ...capped(s('crates', -11.6, -18.9, 1.3, 1.3, 2.4, { r: 0.2 })), ...capped(s('crates', 2.6, -19.7, 1.3, 1.3, 2.4, { r: -0.1 })), s('bin', -1.1, -13.2, 0.7, 0.9, 1.15),
  // control tower: a room on the ground, a room up the outside stairs, scenery above that
  ...wall('x', TZ1, TX0, TX1, 0, F1 - 0.2, [[0.2, 1.8, 1, 2.3], [2.9, 4.5]], 'tower'), ...wall('x', TZ0, TX0, TX1, 0, F1 - 0.2, [], 'tower'), ...wall('z', TX0, TZ0, TZ1, 0, F1 - 0.2, [[-16.9, -15.3]], 'tower'), ...wall('z', TX1, TZ0, TZ1, 0, F1 - 0.2, [], 'tower'),
  s('deck', (TX0 + TX1) / 2, (TZ0 + TZ1) / 2, TX1 - TX0 + 0.3, TZ1 - TZ0 + 0.3, F1, { b: F1 - 0.2 }),
  ...wall('x', TZ1, TX0, TX1, F1, 5.8, [[-0.1, 1.9, 1, 2.35], [2.6, 4.1, 0, 2.4]], 'tower'), ...wall('x', TZ0, TX0, TX1, F1, 5.8, [], 'tower'), ...wall('z', TX0, TZ0, TZ1, F1, 5.8, [[-15.6, -13.6, 1, 2.35]], 'tower'), ...wall('z', TX1, TZ0, TZ1, F1, 5.8, [[-17.6, -16.1, 0, 2.4], [-15, -13.4, 1, 2.35]], 'tower'),
  s('slab', (TX0 + TX1) / 2, (TZ0 + TZ1) / 2, TX1 - TX0 + 0.3, TZ1 - TZ0 + 0.3, 13, { b: 5.8, label: 'tower' }),
  ...stairs(6.55, -11.9, 0, -0.45, 10, F1, 1.5), s('deck', 6.55, -17.1, 1.5, 1.9, F1, { b: F1 - 0.2 }), rail(7.26, -18.02, 7.26, -16.2, F1), rail(5.8, -18.02, 7.3, -18.02, F1), s('leg', 7.15, -17.9, 0.2, 0.2, F1 - 0.2),
  // the balcony: the second way out, down on to the road
  s('deck', 3.2, -11.6, 3.4, 1.3, F1, { b: F1 - 0.2 }), rail(1.5, -10.98, 3.5, -10.98, F1), rail(1.5, -12.2, 1.5, -11, F1), rail(4.88, -12.2, 4.88, -11, F1), s('leg', 1.6, -11.1, 0.18, 0.18, F1 - 0.2), s('leg', 4.8, -11.1, 0.18, 0.18, F1 - 0.2),
  s('desk', 0.9, -16.7, 2, 0.9, 1.05), s('desk', 0.5, -16.6, 1.1, 1.8, F1 + 1, { b: F1 }), s('desk', 4.6, -14.6, 0.9, 1.4, 1.05),
  s('jersey', -6.4, -9.6, 3, 0.6, 1.05, { r: -0.12 }), ...capped(s('board', -1.2, -9.3, 2.8, 0.35, 2.3, { r: 0.7, label: 'n2' })), ...capped(s('board', 8.2, -10, 2.8, 0.35, 2.3, { r: -0.8, label: 'n3' })),
];

/* ---------- south ---------- */
const RX0 = -12.6, RX1 = -6.2, RZ0 = 10, RZ1 = 16.4, RH = 3;
export const BRIDGE = { ...frame(9.6, 12.1, -0.82), top: 2.7, half: 2.7, width: 1.7, n: 8, run: 0.48 };
const B = BRIDGE, step = B.top / B.n;
const south: Solid[] = [
  // ruined shopfront: half its upper floor is left, up the inside stairs, and you can drop off the broken edge
  ...wall('x', RZ0, RX0, RX1, 0, RH - 0.2, [[-11.8, -9.9, 1, 2.35], [-8.8, -7.2]], 'ruin'), ...wall('x', RZ1, RX0, RX1, 0, RH - 0.2, [[-10.4, -8.8], [-8, -6.7, 1, 2.35]], 'ruin'), ...wall('z', RX0, RZ0, RZ1, 0, RH - 0.2, [[14, 15.6]], 'ruin'), ...wall('z', RX1, RZ0, 12.6, 0, 2.2, [], 'ruin'), s('rubble', -6.2, 13.4, 1.5, 1.6, 0.8, { r: 0.3 }), ...wall('z', RX1, 14.9, RZ1, 0, RH - 0.2, [], 'ruin'),
  s('slab', -10.8, (RZ0 + RZ1) / 2 - 0.9, 3.9, RZ1 - RZ0 - 1.5, RH, { b: RH - 0.2, label: 'ruin' }), s('slab', -9.55, RZ1 - 0.75, 6.4, 1.8, RH, { b: RH - 0.2, label: 'ruin' }),
  ...stairs(-7.5, 10.7, 0, 0.42, 10, RH, 1.1),
  ...wall('x', RZ0, RX0, -8.8, RH, 5.3, [[-11.8, -9.9, 1, 2.35]], 'ruin'), ...wall('z', RX0, RZ0, RZ1, RH, 5.3, [[12, 13.8, 1, 2.35]], 'ruin'), ...wall('x', RZ1, RX0, -9.6, RH, 4.4, [], 'ruin'), ...wall('x', RZ1, -9.6, RX1, RH, 4, [], 'ruin'),
  lid((RX0 + RX1) / 2 - 1.6, RZ0, 3.8, THICK, 5.3), lid(RX0, (RZ0 + RZ1) / 2, THICK, RZ1 - RZ0, 5.3), lid(-11.1, RZ1, 3, THICK, 4.4), lid(-7.9, RZ1, 3.4, THICK, 4),
  s('crate', -11.6, 11.4, 1.1, 1.1, 1.1, { r: 0.2 }),
  // two small huts
  ...capped(s('hut', 1.2, 12.6, 4, 3, 2.7, { label: 'a' })), ...capped(s('hut', -0.4, 18.45, 3.8, 4.1, 2.8, { label: 'b' })),
  s('jersey', -4.4, 11.6, 0.6, 2.8, 1.05, { r: 0.4 }), s('tyres', -4.2, 17.4, 0.75, 1.9, 1.1, { r: 0.2 }), ...capped(s('board', 4.6, 8.4, 3, 0.35, 2.3, { r: 0.9, label: 'n4' })), s('crate', 4.4, 15.6, 1.2, 1.2, 1.2, { r: 0.3 }),
  // the footbridge
  B.box('bridge', 0, 0, B.half * 2, B.width, B.top, { b: B.top - 0.2 }),
  ...[-1, 1].flatMap((q) => Array.from({ length: B.n - 1 }, (_, i) => { const h = B.top - step * (i + 1); return B.box('bridge-step', q * (B.half + B.run * (i + 0.5)), 0, B.run, B.width, h, { b: Math.max(0, h - 0.34), label: q > 0 ? '-u' : '+u' }); })),
  ...[-1, 1].map((q) => B.box('bridge-rail', 0, q * (B.width / 2 - 0.05), B.half * 2, 0.08, B.top + 1.1, { b: B.top, soft: true })), ...[-1, 1].flatMap((q) => [-1, 1].map((e) => B.box('leg', q * (B.half - 0.15), e * (B.width / 2 - 0.12), 0.22, 0.22, B.top - 0.2))),
  ...capped(s('board', 11.4, 17.7, 3, 0.35, 2.3, { r: 1.1, label: 'n6' })), ...capped(s('board', 15.6, 12, 3, 0.35, 2.3, { r: -0.9, label: 'n5' })),
  // the south-east corner is a parked transporter
  ...capped(s('trailer', 21, 18.4, 10, 3.8, 3.6, { color: '#39464c', label: 'big' })),
];

/* ---------- east ---------- */
export const STAND = { ...frame(17.6, -12.2, 0.49), half: 6.6, rows: 5, rise: 0.4, run: 0.78, gap: 1, roof: 5.6 };
const G = STAND, deep = G.rows * G.run, back = -deep / 2 - 1.2;
const east: Solid[] = [
  // the grandstand, split by a passage to the alley behind
  ...[-1, 1].flatMap((q) => { const u = (q * (G.half + G.gap)) / 2, w = G.half - G.gap; return [
    ...Array.from({ length: G.rows }, (_, i) => G.box('row', u, deep / 2 - G.run * (i + 0.5), w, G.run, G.rise * (i + 1))), G.box('row', u, -deep / 2 - 0.6, w, 1.2, G.rise * G.rows, { label: 'walk' }),
    G.box('standback', u + q * 0.9, back - 0.12, w - 1.8, 0.24, G.roof), G.box('standside', q * (G.half + 0.12), -1.1, 0.24, 3.1, G.roof), G.box('mast', q * (G.half - 0.3), deep / 2 - 0.3, 0.22, 0.22, G.roof, { b: G.rise })]; }),
  ...capped(G.box('standroof', 0, -0.6, G.half * 2 + 0.6, deep + 1.8, G.roof + 0.3, { b: G.roof })), 
  s('crate', 23.8, -17.8, 1.3, 1.3, 1.3, { r: 0.4 }), s('crate', 15.2, -19.4, 1.2, 1.2, 1.2, { r: 0.1 }),
  // the board that hides the east end
  ...capped(s('board', 16.6, -0.4, 0.35, 5.8, 2.9, { label: 'e' })), s('jersey', 20.6, -5.2, 3, 0.6, 1.05, { r: -0.15 }), s('jersey', 18.8, 4.2, 2.8, 0.6, 1.05, { r: 0.12 }),
  // checkpoint
  ...capped(s('kiosk', 24.4, -7.2, 1.6, 1.6, 2.5)), ...capped(s('kiosk', 20.9, 8.6, 1.8, 1.8, 2.5)), s('jersey', 23.8, 7.4, 2.8, 0.6, 1.05, { r: -0.1 }), s('crate', 24.6, 12.6, 1.3, 1.3, 1.3, { r: 0.2 }), s('jersey', 18.4, 13, 0.6, 2.8, 1.05, { r: -0.4 }),
  // marshals' tent, wreckage and the tyre wall on the bend
  ...[[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]].map(([a, c]) => s('pole', 12.6 + a, 2.2 + c, 0.12, 0.12, 2.5)), s('canopy', 12.6, 2.2, 3.4, 2.8, 2.9, { b: 2.5, soft: true }), s('crate', 12.9, 2.1, 1.1, 1.1, 1.1, { r: 0.15 }),
  s('wreck', 9.6, -6.4, 2.8, 1.7, 2, { r: 0.5 }), s('wreck', 12.2, -7, 1.5, 1.2, 0.9, { r: -0.3 }), s('tyres', 14.6, -2.9, 0.75, 1.9, 1.1, { r: 0.15 }), s('tyres', 14.9, 6.6, 0.75, 1.9, 1.1, { r: -0.45 }),
];

const edge = (x: number, z: number, w: number, d: number): Solid => ({ x, z, w, d, h: TOP, kind: 'edge', soft: true });
const at = (list: number[][]): Spawn[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
const plates = (list: number[][]): TargetSpot[] => list.map(([x, z, yaw, y = 0]) => ({ x, y, z, yaw }));
export const MAYDAY: GameMap = {
  id: 'mayday', name: 'Mayday Raceway', halfX: HX, halfZ: HZ, side: 'x', home: 4,
  solids: [edge(0, -HZ - 0.5, HX * 2 + 2, 1), edge(0, HZ + 0.5, HX * 2 + 2, 1), edge(-HX - 0.5, 0, 1, HZ * 2 + 2), edge(HX + 0.5, 0, 1, HZ * 2 + 2), ...plane, ...west, ...north, ...south, ...east],
  spawns: at([[-18.9, -2.9, -1.57], [-18.4, -0.7, -1.57], [-18.9, 1.4, -1.57], [-20.6, -0.6, -1.57], [19.7, -2.4, 1.57], [19.2, -0.2, 1.57], [19.7, 2, 1.57], [21.4, -0.4, 1.57],
    [-18.6, -13.2, -1.57], [-22.6, 7.2, 3.14], [-22.2, 15.6, -1.2], [-14.6, -19.2, -1.57], [-6.5, -19.2, -1.57], [9.6, -18.6, 0.6], [24.6, -14.4, 2.4], [23.8, 10.2, 1.2], [14.4, 19, 1.2], [3.4, 19, 0.3], [-13.6, 19.2, -1.2], [-4.6, 14.6, -0.6]]),
  targets: plates([[-13, -4.4, 1.2], [8.6, -8.2, 1], [-8.2, -14.2, 2.6], [2.4, -15, 2.8, F1], [6.4, 11, -2.2], [-9.6, 13.4, 2.4], [16, 5, 1.4], [-18.4, 9.6, 0], [4, 5.4, 0.6], [17.6, -10, 2.6, 0.8]].slice(0, 9)),
};
