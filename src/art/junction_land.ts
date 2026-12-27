// The ground of Junction and everything past it: circle, kerbs, tracks, level crossings, desert, pylons, sky.
import * as T from 'three';
import { Q, noise, rng, ss, uvBox } from './materials.js';
import { cyl } from './pieces.js';
import { K, bevel, quad, rod, slabs, wire, bush, type P2, type P3 } from './kit_out';
import { CIRCLE, HX, ROAD, TILT, TRACK, line } from '../sim/map_junction';
import { asphalt, ballast, boarded, along, fine, flat, lawn, level, sand, soil, type B, type Mat } from './junction_bits';
import { at } from './pieces.js';

export const SUN = new T.Vector3(-46, 40, 38);
/** a warm afternoon with thin cloud, table hills along the edge */
export function skyPicture(): T.CanvasTexture {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 4, 6, 57), f = noise(256, 10, 5, 23), s = SUN.clone().normalize(), g = (a: Float32Array, u: number, v: number) => a[(((v % 256) + 256) % 256 | 0) * 256 + (((u % 256) + 256) % 256 | 0)], top = [92, 128, 160], mid = [158, 176, 180], low = [222, 198, 156];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * Math.PI, sy = Math.sin((0.5 - j / h) * Math.PI), el = Math.max(0, sy), k0 = Math.sqrt(1 - Math.min(1, el) ** 2), X = -Math.cos(th) * k0, Z = Math.sin(th) * k0, d = Math.max(0, X * s.x + sy * s.y + Z * s.z), k = 26 / (el + 0.14), cl = ss(0.5, 0.78, g(n, X * k + 40, Z * k * 2.2 + 30) * 0.7 + g(f, X * k * 1.6, Z * k * 3) * 0.34) * ss(0.03, 0.16, el) * 0.7, a = ss(0, 0.22, el), e = ss(0.14, 0.8, el), o = (j * w + i) * 4; for (let q = 0; q < 3; q++) { const b = (low[q] * (1 - a) + mid[q] * a) * (1 - e) + top[q] * e; im.data[o + q] = b * (1 - cl) + [236, 224, 204][q] * cl + d ** 340 * 200 + d ** 10 * [46, 34, 16][q]; } im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const r = rng(5); for (const [y0, col, num] of [[15, '#b9a084', 9], [8, '#a28a6c', 13]] as const) for (let i = 0; i < num; i++) { const X = r() * w, W = 30 + r() * 90, H = y0 * (0.5 + r() * 0.8); x.fillStyle = col; for (const o of [-w, 0, w]) { x.beginPath(); x.moveTo(X + o - W * 0.68, h / 2 + 3); x.lineTo(X + o - W * 0.44, h / 2 - H * 0.6); x.lineTo(X + o - W * 0.38, h / 2 - H); x.lineTo(X + o + W * 0.34, h / 2 - H * 0.96); x.lineTo(X + o + W * 0.42, h / 2 - H * 0.55); x.lineTo(X + o + W * 0.7, h / 2 + 3); x.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}
/** a flat ring or disc, its picture in world metres */
const disc = (r0: number, r1: number, y: number, s: number, a0 = 0, a1 = Math.PI * 2, seg = 64) => { const g = new T.RingGeometry(r0, r1, seg, 1, a0, a1 - a0).rotateX(-Math.PI / 2).translate(0, y, 0), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * s, p.getZ(i) * s); return g; };
/** a strip of ground between two points */
export const strip = (b: B, m: Mat, p: P2, q: P2, w: number, y: number, s: number) => along(b, p, q, (a, L) => { const g = quad([-L / 2, y, w / 2], [L / 2, y, w / 2], [L / 2, y, -w / 2], [-L / 2, y, -w / 2], L * s, w * s); a.add(m, g); });
const KERB = () => flat('#9a968c', 0.9), PAINT = () => flat('#b3ac96', 0.85);

export function ground(b: B) {
  const [r0, r1] = ROAD, mid = (r0 + r1) / 2, tar = asphalt(), pav = slabs('#8f8c83');
  level(b, sand(), -190, 190, -170, 170, -0.09, 1 / 7); level(b, lawn(), -38, 38, -34, 36, -0.05, 1 / 3);
  // pavement: the ring, and the two lanes along the front gardens
  b.add(pav, disc(CIRCLE, 17.3, 0.004, 0.25)); strip(b, pav, [-HX, -15], [-4.6, -15.7], 3.8, 0.001, 0.25); strip(b, pav, [4.6, -15.8], [HX, -14.6], 3.8, 0.001, 0.25); strip(b, pav, [HX, 15], [4.6, 15.7], 3.8, 0.001, 0.25); strip(b, pav, [-10.6, 15.2], [-HX, 14.6], 3.6, 0.001, 0.25); level(b, pav, 0.6, 7, 6.4, 17.6, 0.013, 0.25); level(b, pav, 9, 20.1, -14, -8, 0.0025, 0.25); level(b, pav, -20, -14, -16, -2, 0.0035, 0.25); level(b, pav, 14, 20, 2, 16, 0.0035, 0.25); level(b, pav, 6, 16, 1, 7, 0.0035, 0.25); level(b, soil(), -21.4, -6.9, -6.5, -1.4, 0.0065, 0.33);
  b.add(tar, disc(0.01, CIRCLE, 0.009, 1 / 6)); level(b, tar, r0, r1, 8, 46, 0.0085, 1 / 6); level(b, tar, -190, 190, 44, 51, 0.002, 1 / 6); for (const s of [r0 - 2, r1]) level(b, pav, s, s + 2, 14.5, 44, 0.0045, 0.25);
  // yards at the two far corners: gravel drives to the shed and the signal hut
  const dirt = soil(), gravel = ballast(); level(b, dirt, -29.2, -17, 9.4, 13.6, -0.004, 0.4); level(b, gravel, -26, -19, 9.8, 12.8, 0.002, 0.7); level(b, dirt, 17, 29.2, -13.6, -9.4, -0.004, 0.4); level(b, gravel, 18.6, 25, -13.8, -9, 0.002, 0.7); level(b, dirt, -HX, -26.2, -14, 0, -0.004, 0.4); level(b, dirt, 26.2, HX, 0, 14, -0.004, 0.4);
  // kerbs: short stones round the circle, dropped where the road and the tracks go through
  const n = 78; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * CIRCLE, z = Math.sin(a) * CIRCLE, v = x * Math.sin(TILT) + z * Math.cos(TILT); if (Math.abs(v) < 4.8 || (z > 0 && x > r0 && x < r1) || (z > 6.2 && x > 0.4) || (z < -6.2 && x < -6.6)) continue; b.add(KERB(), bevel(0.14, 0.09, 0.97, 0.02), x, 0.02, z, 0, -a); }
  for (const e of [r0, r1]) for (let z = 12; z < 44; z += 1.2) b.add(KERB(), bevel(0.14, 0.09, 1.17, 0.02), e, 0.02, z);
  for (let z = 19; z < 44; z += 3) level(b, PAINT(), mid - 0.06, mid + 0.06, z, z + 1.5, 0.014, 1); for (let x = -80; x < 80; x += 5) level(b, PAINT(), x, x + 2, 47.4, 47.55, 0.008, 1);
  tracks(b); beyond(b);
}
function tracks(b: B) {
  const bal = ballast(), L = 190, slp = K.concrete(), st = flat('#5f4c3f', 0.8, 0.2), top = flat('#8d8983', 0.62, 0.45);
  for (const v of [-TRACK, TRACK]) { const P = (u: number, q: number, y: number): P3 => { const [x, z] = line(u, v + q); return [x, y, z]; };
    for (const [a, c] of [[-L / 2, -12.6], [-12.6, 12.6], [12.6, L / 2]]) { const y = 0.018; b.add(bal, quad(P(a, 1.45, y), P(c, 1.45, y), P(c, -1.45, y), P(a, -1.45, y), (c - a) * 0.7, 2.03)); if (Math.abs(a + c) > 1) for (const s of [-1, 1]) { const q = s > 0 ? quad(P(a, 1.9, -0.03), P(c, 1.9, -0.03), P(c, 1.45, y), P(a, 1.45, y), (c - a) * 0.7, 0.4) : quad(P(c, -1.9, -0.03), P(a, -1.9, -0.03), P(a, -1.45, y), P(c, -1.45, y), (c - a) * 0.7, 0.4); b.add(bal, q); } }
    const step = fine() ? 0.64 : 0.8; for (let u = -44; u < 44; u += step) { const [x, z] = line(u, v); b.add(slp, uvBox(0.24, 0.05, 2.3, 0.5), x, 0.036, z, 0, TILT); }
    for (const e of [-0.72, 0.72]) { const [x, z] = line(0, v + e); b.add(st, uvBox(L, 0.07, 0.13), x, 0.05, z, 0, TILT).add(st, uvBox(L, 0.1, 0.03), x, 0.09, z, 0, TILT).add(top, uvBox(L, 0.03, 0.07), x, 0.125, z, 0, TILT); if (fine()) for (let u = -30; u < 30; u += 1.28) { const [X, Z] = line(u, v + e); b.add(K.dark(), uvBox(0.1, 0.035, 0.24), X, 0.075, Z, 0, TILT); } }
    // rubber crossing decks flush with the rails: for the circle's two sides, and for the path at each end
    for (const [u, w] of [[-12.2, 1.9], [11.4, 2.6], [-26.4, 1.8], [26.4, 1.8], [-5.2, 0], [7.7, 0]]) if (w) for (const [q, d] of [[0, 1.24], [-1.18, 0.74], [1.18, 0.74]]) for (let i = 0; i < Math.round(w / 0.62); i++) { const s = w / Math.round(w / 0.62), [x, z] = line(u - w / 2 + (i + 0.5) * s, v + q); b.add(flat('#4b4842', 0.92), bevel(s - 0.015, 0.1, d, 0.012), x, 0.075, z, 0, TILT); } }
  for (const [a, c] of [[-95, -12.6], [12.6, 95]]) { const g = 1.55; const P = (u: number, q: number): P3 => { const [x, z] = line(u, q); return [x, 0.012, z]; }; b.add(bal, quad(P(a, g), P(c, g), P(c, -g), P(a, -g), (c - a) * 0.7, 2.2)); }
}
/** a lattice pylon 25 m tall. Every one is the same */
const PYLON = 25, ARMS: [number, number][] = [[17, 5], [20, 4.2], [23, 3.2]];
function pylon(b: B, x: number, z: number, turn: number) { const p = at(b, x, 0, z, turn), m = flat('#747b7b', 0.6, 0.4), W = (y: number) => (y < 15 ? 2.6 - (y / 15) * 1.9 : 0.7 - ((y - 15) / 10) * 0.45), lv = [0, 4.5, 8.2, 11.2, 13.4, 15, 17, 18.5, 20, 21.5, 23, PYLON]; for (let i = 0; i + 1 < lv.length; i++) { const a = lv[i], c = lv[i + 1], A = W(a), C = W(c); for (const [sx, sz, tx, tz] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) { rod(p, m, [sx * A, a, sz * A], [sx * C, c, sz * C], i < 5 ? 0.075 : 0.05, 4); rod(p, m, [sx * A, a, sz * A], [tx * C, c, tz * C], 0.035, 3); rod(p, m, [tx * A, a, tz * A], [sx * C, c, sz * C], 0.035, 3); rod(p, m, [sx * C, c, sz * C], [tx * C, c, tz * C], 0.03, 3); } } for (const [y, l] of ARMS) for (const s of [-1, 1]) { const q = W(y); for (const e of [-1, 1]) rod(p, m, [s * q, y, e * q], [s * l, y + 0.2, 0], 0.045, 4), rod(p, m, [s * q, y + 1.1, e * q], [s * l, y + 0.2, 0], 0.03, 3); p.add(flat('#5f4438', 0.5), cyl(0.09, 0.05, 1, 7), s * l, y - 0.35, 0); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(K.concrete(), bevel(0.9, 0.7, 0.9, 0.05, 0.5), sx * 2.6, 0.25, sz * 2.6); }
function beyond(b: B) {
  // one line of pylons behind the crescent, wired to each other and off both ends of the world
  const xs = [-126, -78, -30, 18, 66, 114], Z = -52; for (const x of xs.slice(1, 5)) pylon(b, x, Z, Math.PI / 2 * 0 + Math.PI / 2); for (let i = 0; i + 1 < xs.length; i++) for (const [y, l] of ARMS) for (const s of [-1, 1]) wire(b, [xs[i], y - 0.85, Z + s * l], [xs[i + 1], y - 0.85, Z + s * l], 1.7, 0.028);
  // the estate's own fence, whole, with gaps only for the road and the line
  const X = 38, N = -34, S = 36, F = (p: P2, q: P2) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 12)); for (let i = 0; i < n; i++) along(b, [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n], [p[0] + ((q[0] - p[0]) * (i + 1)) / n, p[1] + ((q[1] - p[1]) * (i + 1)) / n], (a, l) => boarded(a, l, 1.8)); };
  F([-X, N], [X, N]); F([-X, 1.6], [-X, N]); F([-X, S], [-X, 10.6]); F([X, N], [X, -10.6]); F([X, -1.6], [X, S]); F([ROAD[0] - 2.4, S], [-X, S]); F([X, S], [ROAD[1] + 2.4, S]);
  const r = rng(12), rk = flat('#9a8468', 0.95), rk2 = flat('#87725a', 0.95), low = Q.level > 0 ? 1 : 0; for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 48 + r() * 70, x = Math.cos(a) * d * 1.2, z = Math.sin(a) * d; if (Math.abs(z) < 34 && Math.abs(x) < 42) continue; if (Math.abs(x * Math.sin(TILT) + z * Math.cos(TILT)) < 7 || (z > 42 && z < 53)) continue; if (i % 3) bush(b, x, 0, z, 0.7 + r() * 0.9, i); else { const s = 0.6 + r() * 1.8, g = new T.IcosahedronGeometry(s, low); b.add(i % 2 ? rk : rk2, g, x, s * 0.12, z, r(), r() * 6, 0); b.add(rk, new T.IcosahedronGeometry(s * 0.55, low), x + s, 0.05, z + s * 0.4, r(), r() * 6, 0); } }
}
