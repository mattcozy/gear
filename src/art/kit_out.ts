// The outdoor kit: surfaces, vehicles, street furniture and building parts that any map can place.
// Every piece is a function that adds itself to a Batch: (batch, x, y, z, turn, ...). Sizes are real metres, given in each comment. Things face +z before turning.
import * as T from 'three';
import { Q, Batch, flatMetal, glow, hex, metal, mix, noise, paint, poly, rng, sat, skin, ss, std, surface } from './materials.js';
import { at, cyl } from './pieces.js';

type B = InstanceType<typeof Batch>;
type Mat = T.Material;
export type P2 = [number, number];
export type P3 = [number, number, number];
type Spot = ReturnType<typeof at>;
const PI = Math.PI, r = rng(77), any = <X,>(l: X[]): X => l[Math.floor(r() * l.length)];

/* ================= surfaces. The comment says how many metres one picture covers: pass 1 / that as the shape's scale ================= */
type O = [number, number, number, number, number, number];
const surf = (key: string, bump: number, make: (n: number) => (i: number, x: number, y: number, o: O) => void, small = false): T.MeshStandardMaterial => std('out' + key, () => { const n = small ? Math.min(256, Q.tex) : Q.tex; return new T.MeshStandardMaterial(surface(make(n) as never, bump, n) as T.MeshStandardMaterialParameters); });
const tint = (o: O, p: number[], k = 1) => { o[0] = p[0] * k; o[1] = p[1] * k; o[2] = p[2] * k; };
const blend = (o: O, p: number[], t: number) => { for (let k = 0; k < 3; k++) o[k] = mix(o[k], p[k], t); };
/** road surface: crushed stone in tar, damp patches, sealed cracks. 3 m */
export const tarmac = (col = '#4a4c4d') => surf('tar' + col, 1.1, (n) => { const a = noise(n, 3, 5, 61), b = noise(n, 90, 2, 23), c = noise(n, 170, 1, 9), e = noise(n, 4, 5, 97), P = hex(col); return (i, _x, _y, o) => { const damp = ss(0.5, 0.72, a[i]), cr = Math.abs(e[i] - 0.5) < 0.0035 && a[i] > 0.52 ? 1 : 0, st = b[i] * 0.55 + c[i] * 0.45; tint(o, P, 0.62 + st * 0.72 - damp * 0.07 - cr * 0.4); o[3] = st * 0.9 - cr * 0.25; o[4] = 0.93 - damp * 0.3 - cr * 0.25; o[5] = 0; }; });
/** cast concrete ground in panels, joints every 2 m. 4 m */
export const slabs = (col = '#7c7b74') => surf('slab' + col, 1, (n) => { const a = noise(n, 4, 6, 31), b = noise(n, 60, 3, 7), c = noise(n, 9, 4, 19), P = hex(col), D = hex('#3c3a34'), tone = [1, 0.93, 0.95, 1.04]; return (i, x, y, o) => { const u = (x * 2) % 1, v = (y * 2) % 1, e = Math.min(u, v, 1 - u, 1 - v), j = 1 - ss(0.006, 0.012, e), near = (1 - ss(0, 0.16, e)) * 0.3; tint(o, P, (0.82 + b[i] * 0.34) * tone[((x * 2) | 0) + ((y * 2) | 0) * 2]); blend(o, D, sat(ss(0.52, 0.8, a[i]) * 0.55 + near * c[i] * 1.6 + j * 0.75)); o[3] = b[i] * 0.3 + c[i] * 0.2 - j * 0.7; o[4] = 0.9 - ss(0.55, 0.75, a[i]) * 0.35; o[5] = 0; }; });
/** brickwork, eight long and twenty-four high. 1.8 m */
export const brick = (col = '#6f4a3d', mortar = '#8d877b') => surf('brick' + col, 2, (n) => { const a = noise(n, 4, 5, 13), b = noise(n, 70, 2, 3), R = rng(17), tone = Array.from({ length: 24 * 9 }, R), P = hex(col), M = hex(mortar), D = hex('#2b2622'); return (i, x, y, o) => { const row = (y * 24) | 0, X = x * 8 + (row & 1) * 0.5, u = X % 1, v = (y * 24) % 1, e = Math.min(u * 225, (1 - u) * 225, v * 75, (1 - v) * 75), j = 1 - ss(4, 8, e), t = tone[row * 8 + ((X | 0) % 8)]; tint(o, P, 0.7 + t * 0.5 + (b[i] - 0.5) * 0.3); if (t > 0.9) blend(o, D, 0.45); blend(o, M, j * 0.85); blend(o, D, ss(0.5, 0.8, a[i]) * 0.45); o[3] = (1 - j) * 0.8 + b[i] * 0.25; o[4] = 0.9; o[5] = 0; }; });
/** painted render: patches where it has come away, hair cracks, dirt washed down. 3 m */
export const render = (col = '#a39b8a', worn = 0.5) => surf('render' + col + worn, 1.2, (n) => { const a = noise(n, 4, 6, 41), b = noise(n, 70, 3, 5), c = noise(n, 7, 5, 29), e = noise(n, 5, 5, 77), P = hex(col), U = hex('#77716a'), D = hex('#39352e'); return (i, _x, _y, o) => { const lost = ss(0.7 - worn * 0.14, 0.715 - worn * 0.14, a[i] * 0.7 + c[i] * 0.3), run = c[(i % n) + n * ((n * 0.3) | 0)], cr = Math.abs(e[i] - 0.5) < 0.002 && c[i] > 0.5 ? 1 : 0; tint(o, P, 0.86 + b[i] * 0.2); blend(o, U, lost); blend(o, D, sat(ss(0.52, 0.85, run) * 0.5 * worn + ss(0.55, 0.85, a[i]) * 0.2 + cr * 0.4)); o[3] = (1 - lost) * 0.55 + b[i] * 0.25 - cr * 0.3; o[4] = 0.86 + lost * 0.1; o[5] = 0; }; });
/** profiled steel sheet, ribs run up, five to the metre. 2 m */
export const sheet = (col = '#7b8082', rust = 0.4) => surf('sheet' + col + rust, 5, (n) => { const a = noise(n, 5, 6, 31), b = noise(n, 60, 3, 77), P = hex(col), R1 = hex('#6d3d24'), D = hex('#2a2825'); return (i, x, y, o) => { const u = (x * 10) % 1, up = ss(0.12, 0.24, u) * (1 - ss(0.56, 0.68, u)), rr = ss(0.66 - rust * 0.16, 0.74 - rust * 0.16, a[i] * 0.75 + b[i] * 0.25), run = a[(i % n) + n * ((n * 0.7) | 0)], scr = (y * 4) % 1 < 0.03 && Math.abs(u - 0.4) < 0.07 ? 1 : 0; tint(o, P, 0.86 + b[i] * 0.16 + up * 0.06); blend(o, D, ss(0.5, 0.85, run) * 0.35 + scr * 0.5); blend(o, R1, rr * 0.85); o[3] = up * 0.75 + rr * 0.05 + b[i] * 0.03 + scr * 0.08; o[4] = mix(0.5, 0.95, rr) + b[i] * 0.1; o[5] = (1 - rr) * 0.3; }; });
/** aircraft skin: aluminium panels in rows, countersunk rivets, oil and rain streaks. 2 m */
export const plates = (col = '#6e7776', dirt = 0.5) => surf('plate' + col + dirt, 1.5, (n) => { const a = noise(n, 5, 5, 19), b = noise(n, 60, 2, 8), c = noise(n, 24, 3, 53), P = hex(col), D = hex('#2a2926'), R = rng(23), tone = Array.from({ length: 32 }, () => 0.9 + R() * 0.17); return (i, x, y, o) => { const row = (y * 4) | 0, X = x * 2 + (row & 1) * 0.37, u = X % 1, v = (y * 4) % 1, du = Math.min(u, 1 - u) * 1000, dv = Math.min(v, 1 - v) * 500, seam = 1 - ss(2, 5, Math.min(du, dv)), rv = (d: number, along: number) => Math.hypot(d - 22, (along % 42) - 21), rd = 1 - ss(3.5, 6.5, Math.min(rv(du, v * 500), rv(dv, u * 1000))), run = a[(i % n) + n * ((n * 0.4) | 0)]; tint(o, P, tone[row * 2 + ((X | 0) % 2)] * (0.92 + b[i] * 0.14)); blend(o, D, sat(seam * 0.6 + rd * 0.28 + ss(0.45, 0.8, run) * dirt * 0.5 + ss(0.5, 0.75, c[i]) * dirt * 0.22 + (1 - ss(0, 26, Math.min(du, dv))) * 0.12 * dirt)); o[3] = 0.6 - seam * 0.5 - rd * 0.12 + a[i] * 0.14; o[4] = 0.46 + b[i] * 0.12 + ss(0.45, 0.8, run) * 0.25; o[5] = 0.15; }; });
/** concrete blockwork. 1.6 m */
export const blockwork = (col = '#86847c') => surf('cmu' + col, 1.8, (n) => { const a = noise(n, 4, 5, 71), b = noise(n, 90, 2, 3), R = rng(3), tone = Array.from({ length: 40 }, R), P = hex(col), D = hex('#3a3832'); return (i, x, y, o) => { const row = (y * 8) | 0, X = x * 4 + (row & 1) * 0.5, u = X % 1, v = (y * 8) % 1, e = Math.min(u * 400, (1 - u) * 400, v * 200, (1 - v) * 200), j = 1 - ss(5, 10, e); tint(o, P, 0.76 + tone[row * 4 + ((X | 0) % 4)] * 0.2 + b[i] * 0.24); blend(o, D, sat(j * 0.4 + ss(0.5, 0.8, a[i]) * 0.5)); o[3] = (1 - j) * 0.55 + b[i] * 0.35; o[4] = 0.94; o[5] = 0; }; });
/** old boards, eight across, grain runs up. 1.2 m */
export const boards = (col = '#6e5a43') => surf('board' + col, 1.6, (n) => { const g = noise(n, 128, 2, 5), a = noise(n, 6, 5, 9), R = rng(31), tone = Array.from({ length: 8 }, R), P = hex(col), D = hex('#221c15'); return (i, x, y, o) => { const u = (x * 8) % 1, k = (x * 8) | 0, gr = g[(i % n) + n * (((y * n) / 14 + k * 37) % n | 0)], e = 1 - ss(0.02, 0.05, Math.min(u, 1 - u)); tint(o, P, 0.65 + tone[k] * 0.4 + (gr - 0.5) * 0.6); blend(o, D, sat(e * 0.8 + ss(0.5, 0.8, a[i]) * 0.4)); o[3] = (1 - e) * 0.5 + gr * 0.3; o[4] = 0.88; o[5] = 0; }; }, true);
/** steel grating. 1 m */
export const treads = () => surf('tread', 2.4, () => (_i, x, y, o) => { const u = (x * 12) % 1, v = (y * 24) % 1, bar = Math.min(Math.min(u, 1 - u) * 80, Math.min(v, 1 - v) * 40) < 4 ? 1 : 0; tint(o, [84, 88, 88], bar ? 1 : 0.32); o[3] = bar; o[4] = 0.55; o[5] = 0.4; }, true);
/** the front of a building far off: four bays by four storeys, each window its own. 14 m wide by 12.8 m high */
export const facade = (kind: 0 | 1 | 2 | 3) => std('outfac' + kind, () => {
  const n = 512, a = noise(n, 4, 5, 11 + kind), b = noise(n, 90, 2, 5), R = rng(91 + kind * 7), W = Array.from({ length: 16 }, () => ({ blind: R(), lit: R(), tone: R() })), [wall, trim] = [['#7a7266', '#8c857a'], ['#6b5348', '#847c70'], ['#74797a', '#5e6365'], ['#8a857a', '#6f6a60']][kind].map(hex), G = hex('#232a2e'), D = hex('#35322d'), BL = hex('#9b9484'), w0 = [0.24, 0.3, 0.06, 0.2][kind], v0 = [0.22, 0.2, 0.3, 0.24][kind], v1 = [0.8, 0.82, 0.86, 0.78][kind];
  const f = (i: number, x: number, y: number, o: O) => { const c = (x * 4) | 0, q = (y * 4) | 0, u = (x * 4) % 1, v = (y * 4) % 1, w = W[q * 4 + c], inside = u > w0 && u < 1 - w0 && v > v0 && v < v1, eu = Math.min(Math.abs(u - w0), Math.abs(u - 1 + w0)) * 3.5, ev = Math.min(Math.abs(v - v0), Math.abs(v - v1)) * 3.2, fr = inside && (Math.min(eu, ev) < 0.09 || Math.abs(u - 0.5) * 3.5 < 0.04 || (kind === 2 && Math.abs(u - 0.28) * 3.5 < 0.04)), sill = !inside && u > w0 - 0.03 && u < 1 - w0 + 0.03 && v < v0 && v > v0 - 0.05, band = v < 0.045 || (kind === 1 && v > 0.955), run = a[(i % n) + n * 90];
    if (inside && !fr) { const blind = v > v1 - (v1 - v0) * w.blind * 0.8; tint(o, G, 0.7 + ss(v0, v1, v) * 0.9 + w.tone * 0.4); if (blind) blend(o, BL, 0.55 + w.tone * 0.2); if (w.lit > 0.86) blend(o, hex('#d8ac6c'), 0.8); o[3] = 0; o[4] = blind ? 0.5 : 0.18; }
    else { tint(o, fr || sill || band ? trim : wall, 0.84 + b[i] * 0.26); if (!fr) blend(o, D, sat(ss(0.5, 0.85, run) * 0.35 + ss(0.5, 0.8, a[i]) * 0.35 + (!inside && u > w0 && u < 1 - w0 && v < v0 - 0.05 ? ss(0, v0, v) * 0.22 : 0))); o[3] = fr ? 0.35 : sill || band ? 1.25 : 0.85 + b[i] * 0.08; o[4] = 0.88; } o[5] = 0; };
  return new T.MeshStandardMaterial(surface(f as never, 3, n) as T.MeshStandardMaterialParameters);
});
const FAC = { w: 14, h: 12.8 };

/* flat pictures laid on things: one see-through material each */
const cv = (w: number, h: number, f: (x: CanvasRenderingContext2D, w: number, h: number) => void, o: T.MeshStandardMaterialParameters = {}) => paint(f as never, w, h, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.95, ...o } as never) as T.MeshStandardMaterial;
const blob = (n: number, rgb: number[], alpha: (X: number, Y: number, i: number) => number) => (x: CanvasRenderingContext2D) => { const im = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { im.data[i * 4] = rgb[0]; im.data[i * 4 + 1] = rgb[1]; im.data[i * 4 + 2] = rgb[2]; im.data[i * 4 + 3] = alpha(((i % n) / (n - 1)) * 2 - 1, (((i / n) | 0) / (n - 1)) * 2 - 1, i); } x.putImageData(im, 0, 0); };
const shadeM = () => std('outshade', () => cv(128, 128, blob(128, [0, 0, 0], (X, Y) => (1 - Math.min(1, Math.hypot(Math.max(0, Math.abs(X) - 0.55) / 0.45, Math.max(0, Math.abs(Y) - 0.55) / 0.45))) ** 1.6 * 165)));
export const sootM = () => std('outsoot', () => { const a = noise(256, 5, 5, 8), b = noise(256, 22, 4, 4); return cv(256, 256, blob(256, [15, 13, 12], (X, Y, i) => ss(0.95, 0.15, Math.hypot(X, Y) + (a[i] - 0.5) * 1.1 + (b[i] - 0.5) * 0.35) * ss(1, 0.9, Math.max(Math.abs(X), Math.abs(Y))) * 225)); });
const stainM = () => std('outstain', () => { const a = noise(256, 4, 5, 28); return cv(256, 256, blob(256, [22, 20, 17], (X, Y, i) => ss(0.9, 0.55, Math.hypot(X, Y) + (a[i] - 0.5) * 1.3) * ss(1, 0.9, Math.max(Math.abs(X), Math.abs(Y))) * 105), { roughness: 0.32 }); });
/** words sprayed or painted straight on to something: a see-through picture w by h pixels */
export const stencil = (t: string, col = '#2b2f31', w = 256, h = 96) => std('outst' + t + col, () => cv(w, h, (x) => { x.clearRect(0, 0, w, h); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = t.split('|'); x.font = `600 ${(h * 0.92) / L.length}px 'Saira Condensed'`; L.forEach((l, i) => x.fillText(l, w / 2, (h * (i + 0.54)) / L.length, w * 0.96)); const R = rng(t.length * 31 + 7); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.6})`; x.fillRect(R() * w, R() * h, 1 + R() * 9, 1 + R() * 2.5); } }));
let lay = 0;
const flat = (w: number, d: number) => new T.PlaneGeometry(w, d).rotateX(-PI / 2), mark = (m: () => Mat) => (b: B, x: number, y: number, z: number, turn: number, w: number, d = w) => void b.add(m(), flat(w, d), x, y + 0.008 + (lay++ % 9) * 0.0012, z, 0, turn);
/** contact shadow under something w by d */
export const shade = (b: B, x: number, y: number, z: number, turn: number, w: number, d: number) => mark(shadeM)(b, x, y, z, turn, w * 1.22 + 0.35, d * 1.22 + 0.35);
export const soot = mark(sootM);
/** oil or damp */
export const stain = mark(stainM);
/** soot on a wall that faces `turn` */
export const scorch = (b: B, x: number, y: number, z: number, turn: number, w: number, h: number) => void b.add(sootM(), new T.PlaneGeometry(w, h), x, y, z, 0, turn);

/* ================= paints everything shares ================= */
export const K = {
  steel: () => metal('#666c6e', 0.45), dark: () => metal('#2c2f30', 0.35), galv: () => metal('#83898a', 0.3), black: () => poly('#17181a', 0.75), rubber: () => poly('#1b1b1c', 0.95), rubber2: () => poly('#242425', 0.95), white: () => skin('#a9a79e', 0.6), glass: () => flatMetal('#12181c', 0.08, 0.25), chrome: () => skin('#8d9092', 0.25, 0.8), red: () => skin('#84322a', 0.6), kerbRed: () => skin('#8f352b', 0.75), kerbWhite: () => skin('#b7b3a7', 0.8), yellow: () => metal('#a8842f', 0.45), orange: () => skin('#a1502a', 0.7),
  concrete: () => render('#8b887e', 0.35), wood: () => boards('#6e5a43'), lamp: () => glow('#ffd9a0', 2), tail: () => skin('#5c1512', 0.3), head: () => skin('#c8ccc8', 0.15), canvas: () => skin('#6c6f60', 0.95), bark: () => skin('#4a4038', 0.95),
};

/* ================= shapes ================= */
/** a box with its edges cut off, w wide, h high, d deep. 44 triangles. `s` is the picture's repeats per metre */
export function bevel(w: number, h: number, d: number, c = 0.03, s = 1): T.BufferGeometry {
  const k = Math.min(c, w / 2.1, h / 2.1, d / 2.1), H = [w / 2, h / 2, d / 2], I = H.map((v) => v - k), p: number[] = [], nn: number[] = [], uv: number[] = [];
  const tri = (l: P3[], n: P3, ax: number) => { const [a, b, c0] = l, cx = (b[1] - a[1]) * (c0[2] - a[2]) - (b[2] - a[2]) * (c0[1] - a[1]), cy = (b[2] - a[2]) * (c0[0] - a[0]) - (b[0] - a[0]) * (c0[2] - a[2]), cz = (b[0] - a[0]) * (c0[1] - a[1]) - (b[1] - a[1]) * (c0[0] - a[0]); for (const q of cx * n[0] + cy * n[1] + cz * n[2] > 0 ? [a, b, c0] : [a, c0, b]) { p.push(...q); nn.push(...n); uv.push((ax === 0 ? q[2] : q[0]) * s, (ax === 1 ? q[2] : q[1]) * s); } };
  const face = (a: P3, b: P3, c0: P3, e: P3, n: P3, ax: number) => { tri([a, b, c0], n, ax); tri([a, c0, e], n, ax); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c0 = (a + 2) % 3, v = (x: number, y: number, z: number): P3 => { const o: P3 = [0, 0, 0]; o[a] = x; o[b] = y; o[c0] = z; return o; }; for (const q of [-1, 1]) { face(v(q * H[a], -I[b], -I[c0]), v(q * H[a], I[b], -I[c0]), v(q * H[a], I[b], I[c0]), v(q * H[a], -I[b], I[c0]), v(q, 0, 0), a); for (const e of [-1, 1]) face(v(q * H[a], e * I[b], -I[c0]), v(q * H[a], e * I[b], I[c0]), v(q * I[a], e * H[b], I[c0]), v(q * I[a], e * H[b], -I[c0]), v(q * 0.707, e * 0.707, 0), a); } }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) tri([[i * H[0], j * I[1], l * I[2]], [i * I[0], j * H[1], l * I[2]], [i * I[0], j * I[1], l * H[2]]], [i * 0.577, j * 0.577, l * 0.577], 0);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}
export const rescale = (g: T.BufferGeometry, s: number, t = s) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * s, u.getY(i) * t); return g; };
/** a flat sheet w by h standing up, facing +z, its picture in metres times `s` */
export const pane = (w: number, h: number, s = 0) => { const g = new T.PlaneGeometry(w, h); return s ? rescale(g, w * s, h * s) : g; };
/** an outline (across, up) pushed `thick` along z and centred on it, with holes, and a cut edge when `c` is given */
export function prism(pts: P2[], thick: number, s = 1, c = 0, holes: P2[][] = []): T.BufferGeometry {
  const V = (l: P2[]) => l.map(([a, b]) => new T.Vector2(a, b)), sh = new T.Shape(V(pts)); for (const h of holes) sh.holes.push(new T.Path(V(h)));
  return rescale(new T.ExtrudeGeometry(sh, { depth: thick - 2 * c, bevelEnabled: c > 0, bevelSize: c, bevelThickness: c, bevelSegments: 1, bevelOffset: -c }).translate(0, 0, -thick / 2 + c), s);
}
/** a bent pipe or cable through points: `soft` curves, otherwise straight runs */
export const pipe = (pts: P3[], rad: number, sides = 6, soft = true): T.BufferGeometry => { const v = pts.map((p) => new T.Vector3(...p)); if (soft) return new T.TubeGeometry(new T.CatmullRomCurve3(v), Math.max(2, (pts.length - 1) * 4), rad, sides); const c = new T.CurvePath<T.Vector3>(); for (let i = 0; i + 1 < v.length; i++) c.add(new T.LineCurve3(v[i], v[i + 1])); return new T.TubeGeometry(c as unknown as T.Curve<T.Vector3>, Math.max(1, (pts.length - 1) * 3), rad, sides); };
/** a straight rod between two points of a piece */
export const rod = (p: { add: Spot['add'] }, m: Mat, a: P3, c: P3, rad: number, sides = 5) => { const d = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), L = d.length(); p.add(m, cyl(rad, rad, L, sides).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())), (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); };
/** four corners, listed anticlockwise as seen from the front */
export const quad = (a: P3, b: P3, c: P3, d: P3, s = 1, t = 1): T.BufferGeometry => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, s, 0, s, t, 0, 0, s, t, 0, t], 2)); g.computeVertexNormals(); return g; };
/** turned on a lathe: [radius, height] from the bottom up */
export const lathe = (pts: P2[], n: number) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), n);
const tyreG = (R: number, w: number, n = 12) => lathe([[R * 0.56, -w * 0.42], [R * 0.86, -w * 0.5], [R, -w * 0.3], [R, w * 0.3], [R * 0.86, w * 0.5], [R * 0.56, w * 0.42]], n);
/** a wheel on an axle along x: tyre radius R, w wide */
export function wheel(p: Spot, x: number, y: number, z: number, R: number, w: number, rim: Mat | null = K.steel(), n = 14) { p.add(K.rubber(), tyreG(R, w, n), x, y, z, 0, 0, PI / 2); if (rim) p.add(rim, cyl(R * 0.57, R * 0.57, w * 0.62, n), x, y, z, 0, 0, PI / 2).add(K.dark(), cyl(R * 0.2, R * 0.2, w * 0.74, 8), x, y, z, 0, 0, PI / 2); }
/** a body through rings, along x: each ring is [x, half width, bottom, top, squareness 0 round to 1 boxy, sideways shift]. `skip` leaves out panels where it says so: (x, angle) with angle 0 at +z, a quarter turn at the top. `inside` turns it inside out */
export function loft(rings: number[][], n = 24, s = 0.5, skip?: (x: number, a: number) => boolean, inside = false, caps = true): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], ix: number[] = []; let len = 0; rings.forEach(([x, w, lo, hi, sq = 0, sh = 0], k) => { if (k) len += Math.abs(x - rings[k - 1][0]); const e = 1 - sq * 0.55, f = (v: number) => Math.sign(v) * Math.abs(v) ** e; let c = 0, py = 0, pz = 0; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, y = (lo + hi) / 2 + (f(Math.sin(a)) * (hi - lo)) / 2, z = sh + f(Math.cos(a)) * w; if (i) c += Math.hypot(y - py, z - pz); py = y; pz = z; p.push(x, y, z); uv.push(len * s, c * s); } });
  const T3 = (a: number, b: number, c: number) => (inside ? ix.push(a, b, c) : ix.push(a, c, b)); for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { if (skip?.((rings[k][0] + rings[k + 1][0]) / 2, ((i + 0.5) / n) * PI * 2)) continue; const a = k * (n + 1) + i, b = a + n + 1; T3(a, a + 1, b); T3(a + 1, b + 1, b); }
  if (rings[0][0] > rings[rings.length - 1][0]) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  if (caps) for (const k of [0, rings.length - 1]) { const q = rings[k], c = p.length / 3, up = (k === 0) === rings[0][0] < rings[rings.length - 1][0]; p.push(q[0], (q[2] + q[3]) / 2, q[5] ?? 0); uv.push(0, 0); for (let i = 0; i <= n; i++) { const a = (k * (n + 1) + i) * 3; p.push(p[a], p[a + 1], p[a + 2]); uv.push(p[a + 2] * s, p[a + 1] * s); } uv[c * 2] = (q[5] ?? 0) * s; uv[c * 2 + 1] = p[c * 3 + 1] * s; for (let i = 0; i < n; i++) up !== inside ? ix.push(c, c + 1 + i, c + 2 + i) : ix.push(c, c + 2 + i, c + 1 + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
