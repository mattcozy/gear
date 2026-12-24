// The crashed gunship on Mayday Raceway: 29.8 m long, 32 m across, round-bodied, four propeller engines. Drawn from the same numbers the collision uses.
// Everything is in the plane's own space: x runs to the nose, y up, z to its south-west side.
import { hardCase } from './mayday_places';
import * as T from 'three';
import { Batch, glow, metal, poly, rng, skin, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';
import { K, bevel, lathe, loft, pipe, plates, prism, quad, rod, soot, sootM, stencil, treads, type P2, type P3 } from './kit_out';
import { HULL as H, PLANE, WING as W, chordAt, fallen } from '../sim/map_mayday';

const PI = Math.PI, r = rng(419), rnd = (a: number, b: number) => a + (b - a) * r(), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** the body, tail to nose: [x, half width, bottom, top] */
const KEY = [[-15.8, 0.25, 4.1, 4.5], [-14.6, 0.8, 3.6, 4.6], [-13, 1.35, 3.05, 4.55], [-11.4, 1.85, 2.5, 4.45], [-9.9, 2.18, 1.75, 4.32], [-8.2, 2.3, -0.35, 4.25], [8, 2.3, -0.35, 4.25], [9.4, 2.26, -0.33, 4.2], [10.4, 2.12, -0.26, 4.02], [11.5, 1.8, -0.05, 3.02], [12.3, 1.5, 0.14, 2.7], [13, 1.12, 0.38, 2.35], [13.6, 0.7, 0.68, 1.98], [13.95, 0.3, 1, 1.62], [14.02, 0.04, 1.28, 1.34]];
const ring = (x: number) => { let i = 0; while (i < KEY.length - 2 && KEY[i + 1][0] < x) i++; const a = KEY[i], b = KEY[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return [x, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
/** the radar nose, properly round */
const nose = (x: number) => { const q = ring(12.5), t = (x - 12.5) / 1.54, k = Math.sqrt(Math.max(0, 1 - t * t)), c = lerp((q[2] + q[3]) / 2, 1.3, t); return [x, q[1] * k + 0.01, c - ((q[3] - q[2]) / 2) * k, c + ((q[3] - q[2]) / 2) * k]; };
/** a point on the skin (angle 0 is the south-west side, a quarter turn is the top), `out` metres off it */
const on = (x: number, a: number, out = 0): P3 => { const [, w, lo, hi] = ring(x); return [x, (lo + hi) / 2 + Math.sin(a) * ((hi - lo) / 2 + out), Math.cos(a) * (w + out)]; };
/** a panel lying on the skin, curved to it */
const patch = (x0: number, x1: number, a0: number, a1: number, out = 0.012, n = 3) => Array.from({ length: n }, (_, i) => { const p = lerp(a0, a1, i / n), q = lerp(a0, a1, (i + 1) / n); return quad(on(x0, q, out), on(x0, p, out), on(x1, p, out), on(x1, q, out)); });
const stops = (a: number, b: number, d: number, keep: number[] = []) => { const n = Math.round((b - a) / d), l = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n).filter((v) => !keep.some((k) => Math.abs(k - v) < d * 0.45)); return [...l, ...keep].sort((p, q) => p - q); };
const within = (a: number, lo: number, hi: number) => (((a - lo) % (2 * PI)) + 2 * PI) % (2 * PI) < hi - lo;

/** a wing through stations [z, x of the middle, chord, top, thickness], with a rounded nose at +x and a sharp back edge */
function wing(st: number[][], s = 0.5): T.BufferGeometry {
  const prof: P2[] = [[-0.5, -0.06], [-0.2, 0.38], [0.12, 0.5], [0.34, 0.42], [0.46, 0.2], [0.5, -0.05], [0.45, -0.3], [0.3, -0.46], [0, -0.5], [-0.28, -0.34]], n = prof.length, p: number[] = [], uv: number[] = [], ix: number[] = [];
  st.forEach(([z, x, c, top, t]) => { let run = 0; for (let i = 0; i <= n; i++) { const [a, b] = prof[i % n]; if (i) run += Math.hypot((a - prof[i - 1][0]) * c, (b - prof[i - 1][1]) * t); p.push(x + a * c, top - t / 2 + b * t, z); uv.push(z * s, run * s); } });
  const back = st[0][0] > st[st.length - 1][0], add = (a: number, b: number, c: number) => (back ? ix.push(a, b, c) : ix.push(a, c, b)); for (let k = 0; k + 1 < st.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; add(a, b, a + 1); add(a + 1, b, b + 1); }
  for (const k of [0, st.length - 1]) for (let i = 1; i + 1 < n; i++) { const a = k * (n + 1); k === 0 ? add(a, a + i, a + i + 1) : add(a, a + i + 1, a + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function gunship(b: InstanceType<typeof Batch>) {
  const p = at(b, PLANE.x(0, 0), 0, PLANE.z(0, 0), PLANE.r), skinM = plates('#7f8784', 0.55), wingM = plates('#717977', 0.65), belly = plates('#62696a', 0.85), lining = plates('#8a8f7c', 0.45), rib = skin('#8a8c70', 0.7, 0.1), torn = metal('#8a8f8e', 0.15), dark = K.dark(), black = K.black(), glass = K.glass(), web = skin('#6e2f28', 0.95), char = poly('#191715', 0.95);
  const world = (x: number, y: number, z: number): P3 => [PLANE.x(x, z), y, PLANE.z(x, z)], all = (m: T.Material, l: T.BufferGeometry[]) => l.forEach((g) => p.add(m, g));

  /* body, with the breach, the crew door, the torn roof and the open ramp left out */
  const [t0, t1] = H.tear, [b0, b1] = H.breach, [d0, d1] = H.door, N = 40, jag = (x: number, a: number) => Math.sin(x * 7.1 + a * 3) * 0.5 + Math.sin(x * 3.3 - a * 9) * 0.5;
  const hole = (x: number, a: number) => {
    const s = a > PI * 1.5 ? a - 2 * PI : a;
    if (x > b0 - 0.35 && x < b1 + 0.35 && s > -0.79 && s < 0.33 + (x > b0 + 0.5 && x < b1 - 0.4 ? 0.3 : 0)) return x > b0 && x < b1 ? true : jag(x, a) > 0.25 && s > -0.5;
    if (x > d0 && x < d1 && within(a, PI - 0.32, PI + 0.79)) return true;
    if (x > t0 - 0.5 && x < t1 + 0.6 && Math.abs(s - PI / 2 - 0.15) < 0.62 + jag(x, 1) * 0.16 + (x > t0 && x < t1 ? 0.22 : -0.35)) return true;
    return x < H.back && x > -12.2 && within(a, PI * 1.5 - 0.95, PI * 1.5 + 0.95);
  };
  const xs = stops(-12.2, 8, 0.45, [H.back, d0, d1, b0, b1]), body = (out: number, inside = false) => loft(xs.map((x) => { const q = ring(x); return [x, q[1] + out, q[2] - out, q[3] + out]; }), N, 0.5, hole, inside, false);
  p.add(skinM, body(0)).add(lining, body(-0.16, true)).add(skinM, loft([-15.8, -14.6, -13, -12.2].map(ring), 24, 0.5)).add(skinM, loft([8, 8.7, 9.4, 10, 10.4, 10.95, 11.5, 12, 12.5].map(ring), 32, 0.5)).add(skin('#34373a', 0.45), loft([12.5, 12.7, 12.9, 13.1, 13.3, 13.45, 13.6, 13.75, 13.85, 13.95, 14.02].map(nose), 28, 0.5, undefined, false, false));
  p.add(dark, loft([12.47, 12.53].map((x) => { const [, w, lo, hi] = ring(x); return [x, w + 0.02, lo - 0.02, hi + 0.02]; }), 24, 0.5));
  // the crew door's frame and the door itself, slid forward; the lip where the ramp hinged
  for (const x of [d0, d1]) p.add(torn, bevel(0.06, 2.3, 0.2, 0.01), x, 1.5, -2.14); p.add(torn, bevel(d1 - d0, 0.06, 0.22, 0.01), (d0 + d1) / 2, 2.64, -2.1).add(skinM, bevel(1.4, 2.2, 0.09, 0.03, 0.5), d1 + 0.72, 1.6, -2.44, 0, -0.08).add(dark, bevel(0.2, 0.05, 0.05), d1 + 0.3, 1.6, -2.52);
  for (let i = 0; i < 12; i++) rod(p, torn, on(H.back - 0.02, 0.05 + (i * 3.04) / 12, -0.02), on(H.back - 0.02, 0.05 + ((i + 1) * 3.04) / 12, -0.02), 0.05, 4);
  // frames every 0.9 m, and what runs along them. Where the roof is torn they stand bare and bent
  const arc = (x: number, a: number, c: number, n: number, bend: -1 | 0 | 1) => p.add(rib, new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => { const q = lerp(a, c, i / n), tip = bend && i === (bend > 0 ? n : 0), k = 2.08 + (tip ? 0.22 : 0); return new T.Vector3(x + (tip ? 0.2 : 0), H.mid + Math.sin(q) * k, Math.cos(q) * k); })), n + 3, 0.055, 4));
  for (let x = -7.9; x < 8; x += 0.9) { if (x > t0 - 0.1 && x < t1 + 0.1) { arc(x, -0.6, 0.55 + r() * 0.35, 5, 1); arc(x, PI - 0.55 - r() * 0.35, PI + 0.6, 5, -1); } else if (x > b0 && x < b1) arc(x, 0.65, PI + 0.6, 9, 0); else arc(x, -0.62, x > d0 && x < d1 ? PI - 0.35 : PI + 0.62, 12, 0); }
  for (const a of [0.95, 1.3, PI - 1.3, PI - 0.95]) for (const [q0, q1] of [[H.back, t0], [t1, H.front]]) p.add(rib, uvBox(q1 - q0, 0.05, 0.05), (q0 + q1) / 2, H.mid + Math.sin(a) * 2.06, Math.cos(a) * 2.06);
  for (const [a, m, k] of [[1.05, black, 0.03], [1.12, torn, 0.045], [PI - 1.12, black, 0.025], [PI - 1.18, K.orange(), 0.016]] as [number, T.Material, number][]) for (const [q0, q1] of [[H.back, t0], [t1, H.front]]) p.add(m, cyl(k, k, q1 - q0, 6), (q0 + q1) / 2, H.mid + Math.sin(a) * 1.98, Math.cos(a) * 1.98, 0, 0, PI / 2);
  for (let i = 0; i < 9; i++) { const x = i % 2 ? t1 + 0.1 : t0 - 0.1, z = rnd(-1, 1), s = i % 2 ? -1 : 1, l = 0.4 + r() * 0.6; p.add(i % 3 ? black : K.orange(), pipe([[x, 3.85, z], [x + s * 0.25, 3.8 - l * 0.4, z + rnd(-0.1, 0.1)], [x + s * rnd(0.2, 0.5), 3.8 - l, z + rnd(-0.3, 0.3)]], 0.012 + r() * 0.012, 4)); }
  // torn edges: strips of skin peeled outwards. dx runs them along the body, da round it
  const flap = (x: number, a: number, dx: number, da: number, len: number, wide: number, lift: number) => { const q = (t: number, w: number): P3 => on(x + dx * t * len + (da ? w : 0), a + (da * t * len) / 2.3 + (dx ? w / 2.3 : 0), t * t * lift + 0.01), m = r() < 0.6 ? skinM : torn, A = q(0, -wide / 2), B = q(0, wide / 2), C = q(0.55, wide * 0.34), D = q(0.55, -wide * 0.38), E = q(1, wide * rnd(-0.2, 0.2)); all(m, [quad(A, B, C, D), quad(B, A, D, C), quad(D, C, E, E), quad(C, D, E, E)]); };
  for (let i = 0; i < 12; i++) flap(i < 6 ? b0 : b1, lerp(-0.68, 0.5, (i % 6) / 5), i < 6 ? 1 : -1, 0, 0.3 + r() * 0.25, 0.42, 0.28 + r() * 0.3); for (let i = 0; i < 6; i++) flap(lerp(b0 + 0.1, b1 - 0.1, i / 5), 0.62, 0, -1, 0.3 + r() * 0.2, 0.4, 0.4 + r() * 0.3);
  for (let i = 0; i < 9; i++) { const x = lerp(t0 - 0.2, t1 + 0.2, i / 8); flap(x, PI / 2 + 0.95, 0, -1, 0.4 + r() * 0.4, 0.5, 0.3 + r() * 0.5); flap(x, PI / 2 - 0.7, 0, 1, 0.4 + r() * 0.4, 0.5, 0.3 + r() * 0.6); } for (let i = 0; i < 6; i++) { const a = PI / 2 - 0.5 + i * 0.25; flap(t0 - 0.35, a, 1, 0, 0.4 + r() * 0.4, 0.5, 0.3 + r() * 0.5); flap(t1 + 0.4, a, -1, 0, 0.4 + r() * 0.4, 0.5, 0.35 + r() * 0.6); }
  // small round windows
  for (const q of [0, 1]) for (const x of q ? [-6.9, -2.6, 0.9, 2.3, 4.6] : [-6.9, -2.6, 0.9, 2.3]) { const P = on(x, q ? PI - 0.13 : 0.13, 0.01), t = PI / 2 + (q ? 0.13 : -0.13); p.add(torn, cyl(0.25, 0.25, 0.05, 16), P[0], P[1], P[2], t).add(glass, cyl(0.19, 0.19, 0.07, 16), P[0], P[1], P[2], t).add(torn, cyl(0.25, 0.25, 0.04, 16), P[0], P[1], P[2] * 0.93, t).add(glass, cyl(0.19, 0.19, 0.06, 16), P[0], P[1], P[2] * 0.925, t); }
  // flight deck glass: a band of panes round the brow, smaller ones under it
  const band = (i: number) => PI * (0.1 + i * 0.13333); for (let i = 0; i < 6; i++) all(glass, patch(10.52, 11.44, band(i) + 0.045, band(i + 1) - 0.045, 0.015, 2)); for (const q of [0, 1]) for (const [x0, x1, lo, hi] of [[10.42, 11.15, 0.02, 0.24], [9.5, 10.3, 0.36, 0.82], [9.62, 10.25, 0.04, 0.28]]) all(glass, patch(x0, x1, q ? PI - hi : lo, q ? PI - lo : hi, 0.015, 2));
  for (let i = 0; i <= 6; i++) rod(p, dark, on(10.45, band(i), 0.02), on(11.5, band(i), 0.02), 0.035, 5); for (const x of [10.47, 11.48]) for (let i = 0; i < 12; i++) rod(p, dark, on(x, band(i / 2), 0.018), on(x, band((i + 1) / 2), 0.018), 0.03, 4);
  // probes, aerials, stencils
  for (const q of [-1, 1]) p.add(torn, cyl(0.02, 0.02, 0.45, 5), 11.9, 1.05, q * 1.68, 0, 0, PI / 2); const blade = prism([[-0.35, 0], [0.35, 0], [0.12, 0.5], [-0.2, 0.5]], 0.05); p.add(dark, blade, 6.6, 4.22, 0).add(dark, blade, 8.9, 4.18, 0).add(black, lathe([[0.44, 0], [0.42, 0.1], [0.26, 0.28], [0, 0.34]], 14), 4.4, 4.2, 0); rod(p, black, [8.9, 4.65, 0], [-12.9, 7.4, 0.15], 0.012, 4);
  const label = (t: string, w: number, h: number, x: number, a: number, col?: string) => { const m = stencil(t, col, 256, Math.max(48, Math.round((256 * h) / w))), s = Math.cos(a) < 0 ? -1 : 1, lo = on(x, a - (h / 4.6) * s, 0.015), hi = on(x, a + (h / 4.6) * s, 0.015); p.add(m, quad([x - (s * w) / 2, lo[1], lo[2]], [x + (s * w) / 2, lo[1], lo[2]], [x + (s * w) / 2, hi[1], hi[2]], [x - (s * w) / 2, hi[1], hi[2]])); };
  label('0419', 1.5, 0.56, 8.9, -0.1); label('0419', 1.5, 0.56, 8.9, PI + 0.1); label('RESCUE|CUT HERE', 0.7, 0.3, 6.9, 0.5, '#9a7a34'); label('NO STEP', 0.6, 0.14, 2.6, 0.75);

  /* landing-gear fairings, fat and rounded */
  const pod = (x0: number, x1: number, z: number) => p.add(belly, loft([[x0, 0.12, 0.35, 0.8], [x0 + 0.35, 0.36, 0.05, 1.15], [x0 + 0.8, 0.5, -0.1, 1.34], [(x0 + x1) / 2, 0.52, -0.12, 1.36], [x1 - 0.8, 0.5, -0.1, 1.34], [x1 - 0.35, 0.36, 0.05, 1.15], [x1, 0.12, 0.35, 0.8]], 16, 0.5), 0, 0, z); pod(-4.4, 2, -2.5); pod(-4.3, -1.9, 2.5); pod(-0.4, 3, 2.5); for (const x of [-3, -1.4, 0.6]) p.add(dark, uvBox(1.1, 0.5, 0.02), x, 0.55, -3.02);

  /* the gun: cradle, breech, barrel out through its port, shells beside it */
  const gx = -1.15; p.add(dark, bevel(1.3, 0.12, 1.3, 0.03), gx - 0.4, H.floor + 0.06, 0.95).add(torn, bevel(0.46, 0.5, 0.95, 0.06), gx, 1.32, 0.55).add(dark, cyl(0.19, 0.19, 1, 14), gx, 1.36, 1.4, PI / 2).add(dark, cyl(0.12, 0.095, 2.6, 14), gx, 1.39, 3, PI / 2 - 0.03).add(dark, lathe([[0.1, -0.25], [0.17, -0.2], [0.17, 0.2], [0.12, 0.25]], 14), gx, 1.43, 4.3, PI / 2 - 0.03).add(char, bevel(1.24, 1.05, 0.06, 0.02), gx, 1.45, 2.22, -0.2);
  for (const q of [-1, 1]) p.add(dark, bevel(0.12, 0.85, 0.9, 0.03), gx + q * 0.42, 0.87, 1).add(torn, cyl(0.075, 0.075, 1.7, 8), gx + q * 0.24, 1.55, 1.1, PI / 2).add(dark, bevel(0.1, 1.2, 0.14, 0.02), gx + q * 0.64, 1.45, 2.27, -0.2).add(dark, bevel(1.36, 0.1, 0.14, 0.02), gx, 1.45 + q * 0.56, 2.27 - q * 0.1, -0.2); for (let i = 0; i < 6; i++) p.add(metal('#7c6a3e', 0.4), cyl(0.05, 0.06, 0.6, 9), gx - 1 + (i % 3) * 0.13, H.floor + 0.42, 1.2 + (i > 2 ? 0.14 : 0));
  p.add(dark, cyl(0.045, 0.045, 1.4, 10), 3.05, 1.7, 2.6, PI / 2 - 0.06).add(dark, bevel(0.6, 0.5, 0.08, 0.02), 3.05, 1.7, 2.26, -0.1);

  /* inside: floor, ramp, bulkhead */
  p.add(treads(), uvBox(H.front - H.back, 0.03, 3.5, 1), (H.front + H.back) / 2, H.floor, 0).add(belly, uvBox(H.front - H.back, 0.3, 3.5, 0.5), (H.front + H.back) / 2, H.floor - 0.17, 0); for (const z of [-0.9, 0.9]) p.add(torn, uvBox(H.front - H.back, 0.02, 0.07), (H.front + H.back) / 2, H.floor + 0.02, z); for (let x = -7.6; x < 7.8; x += 1.1) for (const z of [-1.5, 0, 1.5]) p.add(dark, cyl(0.06, 0.06, 0.012, 8), x, H.floor + 0.022, z);
  for (const [x, h, w] of [[H.back - 0.9, 0.24, 1.8], [H.back - 2.6, 0.12, 1.6]]) p.add(treads(), uvBox(w + 0.05, 0.05, 3.05, 1), x, h - 0.02, 0, 0, 0, 0.055).add(belly, bevel(w, h, 3.1, 0.03, 0.5), x, h / 2 - 0.06, 0); for (const q of [-1, 1]) rod(p, dark, [H.back - 2.2, 0.2, q * 1.6], [H.back - 1.2, 3.2, q * 1.9], 0.045, 7);
  p.add(lining, prism(Array.from({ length: 20 }, (_, i) => { const a = -0.77 + ((PI + 1.54) * i) / 19; return [Math.cos(a) * 2.14, H.mid + Math.sin(a) * 2.14] as P2; }), 0.08, 0.5).rotateY(PI / 2), 7.95, 0, 0).add(dark, bevel(0.05, 1.85, 0.8, 0.02), 7.88, 1.3, -0.5).add(torn, bevel(0.06, 0.05, 0.14), 7.82, 1.3, -0.2).add(dark, bevel(0.14, 0.6, 0.7, 0.02), 7.85, 2.3, 1.2).add(glow('#b7472e', 1.3), bevel(0.02, 0.04, 0.04), 7.77, 2.5, 1.2); for (let i = 0; i < 7; i++) p.add(torn, cyl(0.015, 0.015, 0.4, 5), 7.8, 0.7 + i * 0.3, 0.3, PI / 2); for (const q of [-1, 1]) p.add(torn, uvBox(0.03, 2.2, 0.03), 7.8, 1.6, 0.3 + q * 0.2);
  // fold-down seats of red webbing along the north side
  for (const [q0, q1] of [[-7.8, -6.2], [-4.2, 1.1], [3.1, 5.6]]) { const l = q1 - q0, m = (q0 + q1) / 2; p.add(torn, cyl(0.022, 0.022, l, 6), m, H.floor + 0.46, -1.52, 0, 0, PI / 2).add(torn, cyl(0.022, 0.022, l, 6), m, H.floor + 1.35, -1.88, 0, 0, PI / 2).add(web, bevel(l, 0.03, 0.36, 0.01), m, H.floor + 0.44, -1.68, -0.1); for (let i = 0; i < l / 0.32; i++) p.add(web, uvBox(0.09, 0.95, 0.015), q0 + 0.16 + i * 0.32, H.floor + 0.9, -1.84, -0.08); }
  // cargo on pallets, under nets
  for (const [x, z, w, d, h] of [[2.1, -1.05, 1.5, 1.2, 1.55], [-5.3, -1.05, 1.4, 1.2, 1.3], [7.2, 0.95, 1.2, 1.4, 1.5]]) {
    const top = H.floor + h; p.add(torn, bevel(w, 0.06, d, 0.015), x, H.floor + 0.06, z).add(K.steel(), bevel(w * 0.98, 0.05, d * 0.98, 0.01), x, H.floor + 0.1, z); hardCase(p as never, x, H.floor + 0.12, z, w * 0.95, h * 0.5, d * 0.92, '#5c6352'); hardCase(p as never, x - w * 0.19, H.floor + 0.12 + h * 0.5, z, w * 0.54, h * 0.4, d * 0.84, '#4b5247'); hardCase(p as never, x + w * 0.27, H.floor + 0.12 + h * 0.5, z, w * 0.36, h * 0.3, d * 0.74, '#6b6852');
    for (let i = 0; i <= 5; i++) { const k = -0.5 + i / 5; p.add(K.yellow(), pipe([[x + k * w, H.floor + 0.08, z + d / 2 + 0.02], [x + k * w * 0.98, H.floor + h * 0.55, z + d / 2 + 0.015], [x + k * w * 0.8, top + 0.03, z + d * 0.32], [x + k * w * 0.8, top + 0.03, z - d * 0.32], [x + k * w * 0.98, H.floor + h * 0.55, z - d / 2 - 0.015], [x + k * w, H.floor + 0.08, z - d / 2 - 0.02]], 0.01, 3, false)); } for (let j = 1; j < 4; j++) for (const q of [-1, 1]) p.add(K.yellow(), uvBox(w, 0.018, 0.018), x, H.floor + (j * h) / 6, z + q * (d / 2 + 0.018));
  }
  // cargo netting hung over the wall behind the gun, and lamps along the roof
  for (let i = 0; i < 8; i++) rod(p, K.canvas(), on(-6.1 + i * 0.22, 0.75, -0.24), on(-6.15 + i * 0.22, -0.5, -0.24), 0.012, 3); for (let j = 0; j < 7; j++) rod(p, K.canvas(), on(-6.1, 0.65 - j * 0.18, -0.24), on(-4.55, 0.68 - j * 0.18, -0.24), 0.012, 3); for (const x of [-7.2, -1.8, 1.8, 5.2]) p.add(dark, bevel(0.5, 0.06, 0.16, 0.02), x, 3.92, 0).add(glow('#ffb070', 1.3), bevel(0.42, 0.02, 0.1), x, 3.88, 0);

  /* tail: fin, rudder, the whole half of the tailplane, the snapped half, and its end on the ground */
  p.add(skinM, prism([[-9.6, 4.3], [-11.6, 4.75], [-12.5, 5.7], [-13.7, 10.2], [-14.05, 10.55], [-15.35, 10.55], [-15.75, 10.1], [-15.9, 4.9], [-15.3, 4.4]], 0.4, 0.5, 0.12)).add(dark, prism([[-14.64, 5], [-14.58, 5], [-14.3, 10.3], [-14.36, 10.3]], 0.415)).add(dark, uvBox(1.1, 0.03, 0.415), -15.1, 8.2, 0).add(torn, cyl(0.05, 0.05, 0.5, 6), -15.9, 10.2, 0, 0, 0, PI / 2); for (const q of [-1, 1]) p.add(stencil('0419', undefined, 256, 96), new T.PlaneGeometry(1, 0.43), -13.85, 7.4, q * 0.212, 0, q > 0 ? 0 : PI);
  const T0 = 4.42; p.add(wingM, wing([[0.2, -14.1, 2.5, T0, 0.5], [3, -14.25, 2.15, T0, 0.42], [5.5, -14.45, 1.75, T0 - 0.02, 0.3], [5.8, -14.6, 1.2, T0 - 0.06, 0.16]])).add(wingM, wing([[-0.2, -14.1, 2.5, T0, 0.5], [-2.2, -14.2, 2.25, T0 - 0.06, 0.44], [-3.6, -14.35, 1.9, T0 - 0.24, 0.3]])).add(dark, uvBox(0.03, 0.02, 5), -14.85, T0 - 0.05, 3); for (let i = 0; i < 6; i++) p.add(i % 2 ? torn : wingM, prism([[-0.2, 0], [0.2, 0], [rnd(-0.1, 0.1), 0.35 + r() * 0.4]], 0.015).rotateX(-PI / 2 - 0.3), -15.1 + i * 0.33, T0 - 0.36, -3.55, 0, r() * 0.5);
  at(b, ...world(-11.2, 0.02, -7.4), PLANE.r + 0.7).add(wingM, wing([[-1.5, 0, 1.9, 0.42, 0.34], [0.4, 0, 1.75, 0.38, 0.28], [1.5, 0.1, 1.3, 0.3, 0.14]]), 0, 0, 0, 0, 0, 0.05);

  /* wings */
  const up = W.low + W.thick, slope = Math.atan2(4.25, W.south - W.snap), sta = (v: number, top: number) => [v, W.u, chordAt(v), top, lerp(W.thick, 0.4, Math.abs(v) / 16.5)];
  p.add(wingM, wing([[2.5, W.u, 4.2, up, 0.72], [0, W.u, 4.2, up + 0.02, 0.74], ...[-2.5, -5, -7.5, -10, -12.5, -15].map((v) => sta(v, up)), [W.north + 0.5, W.u, 2.2, up - 0.02, 0.34], [W.north, W.u - 0.1, 1.4, up - 0.08, 0.14]])).add(wingM, wing([...[2.75, 4, 6, 8, 10, 12, 14, 15.4].map((v) => sta(v, fallen(v) + 0.02)), [W.south, W.u - 0.1, 1.4, 0.3, 0.16]]));
  p.add(skinM, loft([[-2.6, 1.9, 3.7, 4.4, 0.3], [-1.9, 2.1, 3.6, 4.7, 0.4], [2.6, 2.1, 3.6, 4.7, 0.4], [3.4, 1.7, 3.8, 4.35, 0.3]], 20, 0.5));
  for (const [v0, v1] of [[-3, -8.2], [-8.6, -15]]) p.add(dark, uvBox(0.03, 0.02, v0 - v1), W.u - 0.95, up - 0.06, (v0 + v1) / 2).add(dark, uvBox(1, 0.02, 0.03), W.u - 1.45, up - 0.17, v1, 0, 0, 0.24); for (let i = 0; i < 4; i++) p.add(torn, bevel(0.6, 0.025, 0.6, 0.01), W.u + 0.35, up, -4 - i * 3);
  for (let i = 0; i < 7; i++) { const x = -1.2 + i * 0.52; p.add(i % 2 ? rib : torn, uvBox(0.07, 0.42 - Math.abs(i - 3) * 0.05, 0.7 + r() * 0.5), x, 4.25, 2.7, 0.2 + r() * 0.3).add(torn, prism([[-0.28, 0], [0.28, 0], [rnd(-0.15, 0.15), 0.4 + r() * 0.5]], 0.015).rotateX(PI / 2), x, 4.6 - Math.abs(i - 3) * 0.06, 2.45, -0.35 - r() * 0.7); if (i < 5) p.add(black, pipe([[-0.7 + i * 0.6, 4.2, 2.4], [-0.7 + i * 0.6, 3.9 - r() * 0.5, 2.9], [-0.6 + i * 0.6, 3.2 - r() * 0.8, 3 + r() * 0.3]], 0.02 + r() * 0.015, 5)); }

  /* engines. `blades` says how far each of the four propeller blades is bent back; over 1 it is also snapped short */
  const engine = (v: number, y: number, tilt: number, blades: number[]) => {
    const G = { add: (m: T.Material, g: T.BufferGeometry, X = 0, Y = 0, Z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateZ(rz).rotateY(ry).rotateX(rx).translate(X, Y, Z).rotateX(tilt); p.add(m, g, 0.35, y, v); return G; } };
    G.add(skinM, loft([[-1.1, 0.12, -0.16, 0.16], [-0.2, 0.36, -0.42, 0.42], [1, 0.55, -0.62, 0.56], [2.6, 0.6, -0.7, 0.58], [3.7, 0.56, -0.68, 0.54], [4.25, 0.44, -0.5, 0.44], [4.4, 0.36, -0.38, 0.36]], 20, 0.5)).add(black, loft([[3.9, 0.26, -0.78, -0.42], [4.36, 0.3, -0.84, -0.4]], 12, 0.5)).add(char, cyl(0.24, 0.2, 0.5, 12), -0.4, -0.3, 0, 0, 0, PI / 2 + 0.25);
    for (const x of [1, 2.5, 3.6]) { const k = Math.abs(x - 2.3); G.add(dark, loft([x, x + 0.03].map((X) => [X, 0.612 - k * 0.04, -0.712 + k * 0.05, 0.592 - k * 0.018]), 20, 0.5, undefined, false, false)); } for (const q of [-1, 1]) for (let i = 0; i < 4; i++) G.add(dark, uvBox(0.28, 0.025, 0.02), 1.5 + i * 0.1, 0.15 - i * 0.07, q * 0.585, 0, 0, 0.3);
    G.add(torn, lathe([[0.31, 0], [0.3, 0.05], [0.24, 0.32], [0.12, 0.54], [0, 0.62]], 16).rotateZ(-PI / 2), 4.4, 0, 0);
    blades.forEach((bend, i) => { const a = PI / 4 + (i * PI) / 2 + 0.06, n = 7, L = bend > 1 ? 1.4 : 1.95, w = [0.1, 0.13, 0.2, 0.235, 0.24, 0.235, 0.22, 0.12], f = (k: number, q: number, s: number): P3 => { const t = k / n, tw = 0.9 - t * 0.65, R0 = 0.24 + t * L, e = bend * t * t, R = Math.cos(e) * R0, X = 4.62 - Math.sin(e) * R0 * 0.8 + q * Math.sin(tw) * w[k] + s * 0.02, U = q * Math.cos(tw) * w[k]; return [X, Math.sin(a) * R + Math.cos(a) * U, Math.cos(a) * R - Math.sin(a) * U]; }; for (let k = 0; k < n; k++) { const m = k === n - 1 ? K.yellow() : black, q = quad(f(k, -1, 1), f(k, 1, 1), f(k + 1, 1, 1), f(k + 1, -1, 1)), o = quad(f(k, 1, -1), f(k, -1, -1), f(k + 1, -1, -1), f(k + 1, 1, -1)); G.add(m, q).add(m, o); } });
  };
  engine(-W.engines[0], 3.52, 0, [0.35, 0.9, 0.25, 1.1]); engine(-W.engines[1], 3.55, 0, [0.2, 0.5, 1.2, 0.3]); engine(W.engines[0], fallen(W.engines[0]) - 0.98, slope, [0.4, 1.3, 1.5, 0.5]); engine(W.engines[1], 0.85, slope * 0.6, [0.5, 1.5, 1.5, 0.9]);

  /* soot on it and round it */
  const wash = (x: number, y: number, z: number, w: number, d: number, tilt = 0) => p.add(sootM(), new T.PlaneGeometry(w, d).rotateX(-PI / 2), x, y, z, tilt); wash(1, up + 0.03, -8, 3, 5); wash(0.4, up + 0.03, -11.4, 2.4, 4); wash(0.3, fallen(6) + 0.05, 6, 2.6, 5, slope); wash(0.4, fallen(11) + 0.05, 11, 2.2, 4, slope);
  all(sootM(), [...patch(-3.4, 1.5, 0.35, 1.4, 0.02, 5), ...patch(5.9, 9, 0.1, 1.2, 0.02, 5), ...patch(-8.2, -6.5, 1.8, 3, 0.02, 5)]);
  for (const [x, z, w, d] of [[4.6, 4, 6, 5], [-1, 5, 7, 6], [2.4, 10.6, 6, 5], [1.5, -4.4, 8, 5], [-9.6, 0, 9, 7], [-14, 0.5, 9, 6], [11, 0, 8, 6], [3, -11, 6, 5]]) soot(b, ...world(x, 0.012, z), PLANE.r + r(), w, d);
}
