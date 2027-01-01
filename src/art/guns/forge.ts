// The workbench for Matt's second set of guns: steel, polymer, wood and cloth, shapes with worn edges, and the parts many guns share.
// Everything steel shares one material and everything matte shares another; the shade of each piece is stored in its corners, so a whole gun draws in a handful of calls.
// Side outlines are [u, y] points, where u is metres toward the muzzle.
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMO } from '../guns.js';
import { COATS, stir } from '../camos';
import { Batch, Q, cloth, gunmetal, poly, rbox } from '../materials.js';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { isEarned, type Camo } from '../../sim/weapons';
import type { PartId } from '../../sim/parts';

export type P2 = [number, number, number?];
type V3 = [number, number, number];
/** what a piece is made of: a shared material, its own shade, and how bright its edges have worn */
export interface Ink { mat: T.Material; c: T.Color; edge: number; /** paint: what shows where the edges have chipped */ chip?: T.Color }
const BASE = '#c8c8c8', LIFT = 1 / new T.Color(BASE).r;
const made = new Map<string, T.Material>();
const shared = (key: string, from: () => T.Material, set: Partial<T.MeshStandardMaterial> = {}) => { let m = made.get(key); if (!m) { m = from().clone(); Object.assign(m, { vertexColors: true }, set); made.set(key, m); } return m; };
const steelOf = () => shared('steel', () => drawn(0.4), { metalness: 0.62, envMapIntensity: 1.6 }), matteOf = () => shared('matte', () => poly(BASE, 0.7)), clothOf = () => shared('cloth', () => cloth(BASE));
const tone = (hex: string) => new T.Color(hex).multiplyScalar(LIFT);
/** an Obsidian gun is black from end to end: while one is being built every metal, plastic and wood comes out as polished black */
let night = false;
export function inBlack<R>(on: boolean, build: () => R): R { const was = night; night = on; try { return build(); } finally { night = was; } }
const jet = (hex: string): Ink => { const c = new T.Color(hex), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, k = (0.006 + 0.022 * Math.sqrt(l)) * LIFT; return { mat: steelOf(), c: new T.Color(k, k, k * 1.05), edge: 2.6 }; };
const steel = (hex: string, edge = 1.9): Ink => night ? jet(hex) : ({ mat: steelOf(), c: tone(hex).multiplyScalar(0.94), edge: edge * 1.25 }), matte = (hex: string, edge = 1.45): Ink => night && hex !== '#8e231a' && hex !== '#cfd0ca' ? jet(hex) : ({ mat: matteOf(), c: tone(hex), edge });
/** bare steel drawn out along the gun: fine brush lines and a few long scratches, no blotches */
let grain: CanvasTexture | null = null;
function brushLines() {
  if (grain) return grain; const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d')!; let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; x.fillStyle = '#d2d2d2'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 1500; i++) { const v = r() < 0.5 ? 0 : 255, y = r() * n, l = 60 + r() * 420, a = r() * n; x.fillStyle = `rgba(${v},${v},${v},${0.02 + r() * 0.055})`; for (const o of [0, -n]) x.fillRect(a + o, y, l, 0.6 + r() * 1.3); }
  x.lineCap = 'round'; for (let i = 0; i < 16; i++) { const a = r() * n, y = r() * n, l = 40 + r() * 150, d = (r() - 0.5) * 34; for (const [k, s, w] of [[1.2, 'rgba(40,42,46,.35)', 1.6], [0, 'rgba(255,255,255,.62)', 1]] as const) { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.moveTo(a, y + k); x.lineTo(a + l, y + d + k); x.stroke(); } }
  grain = new CanvasTexture(c); grain.colorSpace = SRGBColorSpace; grain.wrapS = grain.wrapT = RepeatWrapping; grain.anisotropy = 8; return grain;
}
const drawn = (rough: number) => { const m = gunmetal(BASE, rough).clone() as T.MeshStandardMaterial; if (m.map) m.map = brushLines(); m.normalScale?.set(0.12, 0.12); m.bumpScale = 0.1; return m; };
export const brushed = (hex: string, edge = 2): Ink => night ? jet(hex) : ({ mat: shared('brushed', () => drawn(0.36), { metalness: 0.62, envMapIntensity: 1.5 }), c: tone(hex).multiplyScalar(0.68), edge: edge * 1.32 });
/** real paint over steel: a dull coat, thin where it has been handled, with small chips down to the metal, scratches and oily dirt. Chipped bare along its edges */
export function painted(hex: string, lite = false): Ink {
  if (night) return jet(hex);
  if (lite) return { ...brushed(hex, 1.2), c: tone(hex) };
  return { mat: shared('paint' + hex, () => {
    const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d')!; let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, all = (f: (a: number, b: number) => void, a: number, b: number) => { for (const p of [0, -n, n]) for (const q of [0, -n, n]) if (a + p > -90 && a + p < n + 90 && b + q > -90 && b + q < n + 90) f(a + p, b + q); };
    x.fillStyle = hex; x.fillRect(0, 0, n, n); for (let i = 0; i < 70; i++) { const w = 26 + r() * 62, dark = r() < 0.78, k = 0.08 + r() * 0.16; all((a, b) => { const g = x.createRadialGradient(a, b, 0, a, b, w); g.addColorStop(0, dark ? `rgba(22,18,14,${k})` : `rgba(190,180,165,${k * 0.6})`); g.addColorStop(1, 'rgba(22,18,14,0)'); x.fillStyle = g; x.fillRect(a - w, b - w, w * 2, w * 2); }, r() * n, r() * n); }
    for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.6 ? 'rgba(10,8,6,.13)' : 'rgba(255,240,220,.07)'; x.fillRect(r() * n, r() * n, 1 + r() * 1.6, 1 + r() * 1.6); }
    for (let i = 0; i < 26; i++) { const w = 1.4 + r() * r() * 7, P = Array.from({ length: 7 }, (_, j) => [Math.cos(j * 0.9) * w * (0.5 + r() * 0.9) * 1.5, Math.sin(j * 0.9) * w * (0.5 + r() * 0.7)]); all((a, b) => { for (const [d, col] of [[1.1, 'rgba(18,14,12,.75)'], [0, '#8d9296']] as const) { x.fillStyle = col; x.beginPath(); for (const [u, v] of P) x.lineTo(a + u, b + v + d); x.fill(); } }, r() * n, r() * n); }
    x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const l = 30 + r() * 110, d = (r() - 0.5) * 26; all((a, b) => { x.strokeStyle = 'rgba(150,152,152,.6)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(a, b); x.lineTo(a + l, b + d); x.stroke(); }, r() * n, r() * n); }
    const m = drawn(0.62), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (m.map) m.map = t; else m.color.set(hex); m.roughnessMap = null; m.metalnessMap = null; return m;
  }, { color: new T.Color(1, 1, 1), roughness: 0.66, metalness: 0.18, envMapIntensity: 0.9 }), c: new T.Color(1, 1, 1), edge: 1.1, chip: new T.Color('#6f767b').multiply(new T.Color(1 / new T.Color(hex).r, 1 / new T.Color(hex).g, 1 / new T.Color(hex).b)) };
}
/** the shades on the rack */
export const inks = () => ({
  black: steel('#3b4045', 2.3), blued: steel('#31373f', 2.4), grey: steel('#565b60'), pale: steel('#9a9fa3', 1.3), ash: steel('#767d80', 1.45), bright: steel('#c9ccce', 1.1), brass: steel('#d0a04a', 1.2), copper: steel('#b5693a', 1.2),
  park: steel('#4c5347', 1.8), hole: matte('#060607', 1), rubber: matte('#1c1d1f', 1.3), polymer: matte('#2a2c2f', 1.5), tan: matte('#7b6a4e', 1.3), olive: matte('#4b5040', 1.35), red: matte('#8e231a', 1.3), white: matte('#cfd0ca', 1),
  canvas: { mat: clothOf(), c: tone('#8a8064'), edge: 1.1 } as Ink, strap: { mat: clothOf(), c: tone('#5c4a33'), edge: 1.2 } as Ink,
});
export type Inks = ReturnType<typeof inks>;
/** does this gun lose its own sights? */
export const bared = (parts: readonly PartId[], scope = false) => parts.includes('dot') || parts.includes('holo') || (!scope && parts.includes('lens'));
/** moulded plastic and rubber: a fine, shallow pebble that reads as texture, never as creases. The first guns' matte is coarser */
let pebble: CanvasTexture | null = null;
function stipple() {
  if (pebble) return pebble; const n = 256, c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = n; const d = x.createImageData(n, n), h = new Float32Array(n * n); let seed = 23; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, at = (a: number, b: number) => h[((b + n) % n) * n + ((a + n) % n)];
  for (let i = 0; i < 5200; i++) { const a = Math.floor(r() * n), b = Math.floor(r() * n), k = 0.35 + r() * 0.65; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const w = Math.max(0, 1 - Math.hypot(p, q) / 2.4) * k, j = ((b + q + n) % n) * n + ((a + p + n) % n); if (w > h[j]) h[j] = w; } }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const j = (b * n + a) * 4; d.data[j] = 128 + (at(a - 1, b) - at(a + 1, b)) * 70; d.data[j + 1] = 128 + (at(a, b + 1) - at(a, b - 1)) * 70; d.data[j + 2] = 235; d.data[j + 3] = 255; }
  x.putImageData(d, 0, 0); pebble = new CanvasTexture(c); pebble.wrapS = pebble.wrapT = RepeatWrapping; pebble.repeat.set(3.2, 3.2); pebble.anisotropy = 8; return pebble;
}
const mouldedOf = () => shared('moulded', () => { const m = poly(BASE, 0.62).clone() as T.MeshStandardMaterial; if (m.normalMap || m.bumpMap) { m.bumpMap = null; m.normalMap = stipple(); m.normalScale.set(0.42, 0.42); } return m; });
export const moulded = (k: Ink): Ink => night ? k : ({ ...k, mat: mouldedOf() });
/** the painted parts. 'issue' is how the gun leaves the factory, so each gun says what that is. */
export const coat = (camo: Camo, issue: Ink): Ink => camo === 'issue' ? issue : { mat: stir(shared('camo' + camo, () => CAMO(camo)), camo), c: new T.Color(1, 1, 1), edge: isEarned(camo) ? COATS[camo].edge : camo === 'walnut' || camo === 'obsidian' ? 1.25 : 1.5 };
export const timber = (): Ink => night ? jet('#4a4a4a') : ({ mat: shared('timber', () => CAMO('walnut'), { roughness: 0.46 }), c: new T.Color(1.25, 1.12, 0.98), edge: 1.35 });

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2;
function trace<S extends T.Path>(pts: P2[], r: number, s: S): S {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], c = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), q = Math.min(p[2] ?? r, la * 0.48, lc * 0.48);
    s[i ? 'lineTo' : 'moveTo'](p[0] + ((a[0] - p[0]) * q) / la, p[1] + ((a[1] - p[1]) * q) / la); s.quadraticCurveTo(p[0], p[1], p[0] + ((c[0] - p[0]) * q) / lc, p[1] + ((c[1] - p[1]) * q) / lc);
  }
  s.closePath(); return s;
}
export const ring = (cx: number, cy: number, r: number, n = 14): P2[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((-i / n) * TAU) * r, cy + Math.sin((-i / n) * TAU) * r, r * 0.3] as P2);

/** how letters are cut: seven strokes like a counter's, and a few leaning ones */
const STROKE: Record<string, [number, number, number, number]> = { a: [0, 4, 2, 4], b: [2, 4, 2, 2], c: [2, 2, 2, 0], d: [0, 0, 2, 0], e: [0, 0, 0, 2], f: [0, 2, 0, 4], g: [0, 2, 2, 2], r: [0.6, 2, 2, 0], m: [0, 4, 1, 2.2], n: [1, 2.2, 2, 4], i: [1, 0, 1, 4], p: [0.8, 0, 1.2, 0], h: [1, 2, 2, 2], k: [0, 2, 2, 4], v: [1, 0, 1, 2.2], w: [0, 0, 1, 1.8], x: [1, 1.8, 2, 0] };
const GLYPH: Record<string, string> = { '0': 'abcdef', '1': 'i', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', A: 'abcefg', B: 'abcdefg', C: 'afed', D: 'abcdef', E: 'afged', F: 'afge', G: 'afedch', H: 'fegbc', K: 'fekr', L: 'fed', M: 'femnbc', N: 'efbcm', O: 'abcdef', P: 'abfge', Q: 'abcdefr', R: 'abfger', S: 'afgcd', T: 'ai', U: 'fedcb', W: 'fewxbc', Y: 'mnv', '-': 'g', '.': 'p' };
const SOOT = () => matte('#0d0d0e', 1);
interface Cut { /** lean the piece: how far back it runs for every metre up */ rake?: number; r?: number; b?: number; x?: number; holes?: P2[][]; hr?: number; seg?: number; /** steps in a rounded edge, for wood */ soft?: number }
/** one body of the gun. Moving parts each get their own, with the point they turn about. */
export class Bench {
  private b = new Batch(); readonly group = new T.Group(); private n = 0;
  /** everything put on while this is above 1 comes out that much broader, side to side */
  wide = 1;
  /** dirt gathers low on each piece, in its cut edges and round its bolts, and leaves the rubbed edges bright */
  grime: boolean;
  /** burnt powder: darkens from the first point along the gun to the second */
  soot: [number, number] | null = null;
  constructor(readonly lite: boolean, readonly pivot: V3 = [0, 0, 0]) { this.grime = !lite; this.group.position.set(...pivot); }
  /** lay a texture straight on, shade the piece, and brighten the edges hands and slings have rubbed. `edge` tells which faces those are. */
  put(k: Ink, g: T.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, edge?: (n: T.Vector3) => boolean) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, count = p.count, col = new Float32Array(count * 3), uv = new Float32Array(count * 2), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), v = 0.93 + ((this.n++ * 0.618) % 1) * 0.14, worn: boolean[] = [], dirt: number[] = [];
    for (let t = 0; t < count; t += 3) { A.fromBufferAttribute(p, t); B.fromBufferAttribute(p, t + 1).sub(A); C.fromBufferAttribute(p, t + 2).sub(A); const w = !!edge && edge(B.cross(C).normalize()) && !(k.chip && Math.max(Math.abs(B.x), Math.abs(B.y), Math.abs(B.z)) > 0.93); worn.push(w); if (this.grime) dirt.push(w ? 1 : edge && Math.abs(B.x) < 0.12 && B.y < 0.5 ? 0.6 : 0.92); } let lo = Infinity, hi = -Infinity; if (this.grime) for (let i = 0; i < count; i++) { const Y = p.getY(i); if (Y < lo) lo = Y; if (Y > hi) hi = Y; }
    const y0 = this.grime ? Array.from({ length: count }, (_, i) => p.getY(i)) : [];
    g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1))); if (this.wide !== 1) g.applyMatrix4(new T.Matrix4().makeScale(this.wide, 1, 1));
    const s = (k.mat as T.Material).userData.camo ? 3.4 : 5;
    for (let t = 0; t < count; t += 3) {
      A.fromBufferAttribute(p, t); B.fromBufferAttribute(p, t + 1).sub(A); C.fromBufferAttribute(p, t + 2).sub(A); B.cross(C); const nx = Math.abs(B.x), ny = Math.abs(B.y), nz = Math.abs(B.z), end = nz > nx && nz > ny;
      for (let j = t; j < t + 3; j++) {
        const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); uv[j * 2] = (end ? X : Z) * s; uv[j * 2 + 1] = (end ? Y : ny > nx * 1.4 ? X : Y - Math.abs(X)) * s;
        // wear comes and goes along an edge
        const rub = worn[t / 3] ? 1 + (k.edge - 1) * (0.45 + 0.55 * Math.sin(Z * 61 + Y * 43 + this.n) ** 2) : this.grime ? dirt[t / 3] * (hi - lo > 0.012 ? 0.66 + 0.4 * Math.min(1, (y0[j] - lo) / (hi - lo) / 0.6) : 1) : 1; const burnt = this.soot ? 1 - 0.68 * Math.max(0, Math.min(1, (-Z - this.soot[0]) / (this.soot[1] - this.soot[0]))) : 1, ink = k.chip && worn[t / 3] && Math.sin(Z * 47 + Y * 31 + this.n * 1.7) > 0.15 ? k.chip : k.c, lit = v * rub * burnt; col[j * 3] = ink.r * lit; col[j * 3 + 1] = ink.g * lit; col[j * 3 + 2] = ink.b * lit;
      }
      }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.translate(-this.pivot[0], -this.pivot[1], -this.pivot[2]);
    // Batch keeps only positions, normals and uvs, so go round it
    const m = (this.b as unknown as { m: Map<T.Material, T.BufferGeometry[]> }).m; if (!m.has(k.mat)) m.set(k.mat, []); m.get(k.mat)!.push(g);
  }
  /** something that keeps its own material and its own shape, such as a lit bead */
  raw(m: T.Material, g: T.BufferGeometry, x = 0, y = 0, z = 0) { this.b.add(m, g, x, y, z); }
  private solid(sh: T.Shape, d: number, o: Cut) {
    const bv = this.lite ? 0 : Math.min(o.b ?? 0.003, d * 0.45); return toCreasedNormals(new T.ExtrudeGeometry(sh, { depth: d - bv * 2, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: o.soft && !this.lite ? o.soft : bv > 0.007 ? 3 : 1, curveSegments: o.seg ?? (this.lite ? 1 : 3) }).translate(0, 0, -d / 2 + bv), 0.75);
  }
  /** side outline, `w` wide */
  P(k: Ink, pts: P2[], w: number, o: Cut = {}) { const s = trace(pts, o.r ?? 0.004, new T.Shape()); if (!this.lite || (o.holes && o.b !== 0)) for (const h of o.holes ?? []) s.holes.push(trace(h, o.hr ?? 0.005, new T.Path())); this.put(k, this.solid(s, w, o).rotateY(Math.PI / 2), o.x ?? 0, 0, 0, 0, 0, 0, (n) => Math.abs(n.x) > 0.12 && Math.abs(n.x) < 0.94); }
  /** the same on both sides, `x` out */
  PP(k: Ink, pts: P2[], w: number, x: number, o: Cut = {}) { this.P(k, pts, w, { ...o, x }); this.P(k, pts, w, { ...o, x: -x }); }
  /** front outline, run along the barrel from u0 to u1 */
  F(k: Ink, pts: P2[], u0: number, u1: number, o: Cut = {}) { const s = trace(pts, o.r ?? 0.003, new T.Shape()); for (const h of o.holes ?? []) s.holes.push(trace(h, o.hr ?? 0.003, new T.Path())); const G = this.solid(s, Math.abs(u1 - u0), { b: 0.0018, ...o }); if (o.rake) { G.applyMatrix4(new T.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, o.rake, 1, 0, 0, 0, 0, 1)); G.computeVertexNormals(); } this.put(k, G, o.x ?? 0, 0, -(u0 + u1) / 2, 0, 0, 0, (n) => Math.abs(n.z) > 0.12 && Math.abs(n.z) < 0.94); }
  /** seen from above: [u, x] points, `h` thick */
  T(k: Ink, pts: P2[], h: number, y: number, o: Cut = {}) { const s = trace(pts.map(([u, x, r]) => [x, u, r] as P2), o.r ?? 0.003, new T.Shape()); for (const q of o.holes ?? []) s.holes.push(trace(q.map(([u, x, r]) => [x, u, r] as P2), o.hr ?? 0.003, new T.Path())); this.put(k, this.solid(s, h, { b: 0.0018, ...o }).rotateX(-Math.PI / 2), 0, y, 0, 0, 0, 0, (n) => Math.abs(n.y) > 0.12 && Math.abs(n.y) < 0.94); }
  B(k: Ink, w: number, h: number, l: number, x: number, y: number, u: number, r = 0.002, rx = 0, rz = 0, ry = 0) { this.put(k, this.lite || r <= 0.0001 ? new T.BoxGeometry(w, h, l) : rbox(w, h, l, r, 1), x, y, -u, rx, ry, rz, (n) => Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) < 0.96); }
  /** a box on both sides */
  BB(k: Ink, w: number, h: number, l: number, x: number, y: number, u: number, r = 0.002, rx = 0, rz = 0) { this.B(k, w, h, l, x, y, u, r, rx, rz); this.B(k, w, h, l, -x, y, u, r, rx, -rz); }
  /** a turned piece: [u, radius] points along the barrel, with crisp shoulders */
  C(k: Ink, pts: [number, number][], y: number, x = 0, n = 20) {
    const cut: [number, number][] = []; if (this.lite) { n = Math.max(6, Math.round(n * 0.4)); cut.push(...pts); } else pts.forEach((p, i) => { const a = pts[i - 1], c = pts[i + 1], q = 0.0009; if (!a || !c || p[1] < 0.002) { cut.push(p); return; } const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), turn = Math.abs((a[0] - p[0]) * (c[1] - p[1]) - (a[1] - p[1]) * (c[0] - p[0])) / (la * lc || 1); if (turn < 0.5 || la < q * 2.4 || lc < q * 2.4) cut.push(p); else cut.push([p[0] + ((a[0] - p[0]) * q) / la, p[1] + ((a[1] - p[1]) * q) / la], [p[0] + ((c[0] - p[0]) * q) / lc, p[1] + ((c[1] - p[1]) * q) / lc]); });
    if (cut[0][0] > cut[cut.length - 1][0]) cut.reverse();
    this.put(k, toCreasedNormals(new T.LatheGeometry(cut.map(([u, r]) => new T.Vector2(r, u)), n), 0.5).rotateX(-Math.PI / 2), x, y, 0, 0, 0, 0, (q) => Math.abs(q.z) > 0.3 && Math.abs(q.z) < 0.9);
  }
  /** a plain rod or tube with closed ends */
  R(k: Ink, r: number, u0: number, u1: number, y: number, x = 0, n = 20) { this.C(k, [[Math.min(u0, u1), 0], [Math.min(u0, u1), r], [Math.max(u0, u1), r], [Math.max(u0, u1), 0]], y, x, n); }
  /** pin across the gun */
  X(k: Ink, r: number, l: number, x: number, y: number, u: number, n = 12) { this.put(k, new T.CylinderGeometry(r, r, l, this.lite ? 6 : n), x, y, -u, 0, 0, Math.PI / 2); }
  /** letters and numbers cut into the metal: thin flat strokes, from `at`, running along `run` with their tops towards `up`. `h` is how tall */
  etch(k: Ink, text: string, h: number, at: V3, run: V3, up: V3) {
    if (this.lite || Q.lite) return; const q = h / 4, t = h * 0.075, r = V(...run).normalize(), v = V(...up).normalize(), n = r.clone().cross(v), o = V(...at), pos: number[] = [];
    [...text].forEach((c, i) => { for (const s of GLYPH[c] ?? '') { const [a, b, x, y] = STROKE[s], d = V(x - a, y - b, 0).normalize(), P = (e: number, f: number, w: number) => o.clone().addScaledVector(r, (i * 3.1 + e) * q - d.y * t * w).addScaledVector(v, f * q + d.x * t * w), A = P(a, b, 1), B = P(x, y, 1), C = P(x, y, -1), D = P(a, b, -1); for (const z of [A, D, C, A, C, B]) pos.push(z.x, z.y, z.z); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => n.getComponent(i % 3)), 3)); this.put(k, g);
  }
  /** an oblong hole let into a face: `tip` is which way that face leans */
  vent(k: Ink, rim: Ink, r: number, l: number, x: number, y: number, u: number, tip = 0) { if (this.lite) return; for (const [c, e, d] of (Q.lite ? [[k, 1, 0.24]] : [[rim, 1.28, 0.16], [k, 1, 0.24]]) as [Ink, number, number][]) this.put(c, new T.CapsuleGeometry(r * e, l, 1, 8).rotateX(Math.PI / 2).scale(1, d, 1), x, y, -u, 0, 0, tip); }
  /** a wheel across the gun with its rim cut to be turned by hand */
  knurl(k: Ink, r: number, w: number, x: number, y: number, u: number, n = 22) { this.X(k, r * 0.95, w, x, y, u, 24); if (!this.lite && !Q.lite) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.B(k, w * 0.84, r * 0.13, r * 0.13, x, y + Math.sin(a) * r * 0.95, u + Math.cos(a) * r * 0.95, 0.0001, a); } }
  /** upright post */
  U(k: Ink, r: number, l: number, x: number, y: number, u: number, r0 = r, n = 12) { this.put(k, new T.CylinderGeometry(r, r0, l, this.lite ? 6 : n), x, y, -u); }
  /** a rounded bar between two points, in gun space */
  L(k: Ink, r: number, a: V3, c: V3, n = 8) { const A = V(...a), D = V(...c).sub(A), l = D.length(), g = new T.CapsuleGeometry(r, l, this.lite ? 1 : 3, this.lite ? 5 : n).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, D.clone().normalize())); this.put(k, g, A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2); }
  /** a ribbon bent along a line: slings and straps */
  ribbon(k: Ink, at: V3[], w: number, thick: number, across: (t: number) => V3, steps = 26) {
    const c = new T.CatmullRomCurve3(at.map((p) => V(...p))), pos: number[] = [], idx: number[] = []; if (this.lite) steps = 8;
    for (let i = 0; i <= steps; i++) { const t = i / steps, p = c.getPoint(t), d = c.getTangent(t), a = V(...across(t)).normalize(), up = a.clone().cross(d).normalize(); for (const [q, e] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const v = p.clone().addScaledVector(a, (q * w) / 2).addScaledVector(up, (e * thick) / 2); pos.push(v.x, v.y, v.z); } if (i < steps) for (let j = 0; j < 4; j++) { const o = i * 4, n = (j + 1) % 4; idx.push(o + j, o + 4 + j, o + n, o + n, o + 4 + j, o + 4 + n); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); this.put(k, flat);
  }

  /* ---------- pieces many guns share ---------- */
  /** screw heads or pins showing on both sides */
  pins(k: Ink, at: [number, number][], x: number, r = 0.0035, dark?: Ink) { if (this.lite) return; for (const [u, y] of at) { if (this.grime) this.X(SOOT(), r * 1.5, x * 2 - 0.0002, 0, y, u, 14); this.X(k, r, x * 2, 0, y, u, 10); if (dark) for (const q of [-1, 1]) this.B(dark, 0.0006, r * 0.42, r * 1.5, q * (x + 0.0001), y, u, 0.0001, 0.6 + u * 40); } }
  /** dark recess on both sides */
  slot(k: Ink, l: number, h: number, x: number, y: number, u: number, rx = 0) { if (this.lite && l * h < 0.0003) return; this.BB(k, 0.002, h, l, x, y, u, 0.0009, rx); }
  /** a proper cross-slotted top rail: dovetail underneath, bevelled teeth above */
  rail(k: Ink, y: number, u0: number, u1: number, w = 0.0215) {
    const h = w / 2, n = Math.round((u0 - u1) / 0.0102), s = (u0 - u1) / n;
    if (this.lite) { this.F(k, [[-h, y], [h, y], [h, y + 0.0092], [-h, y + 0.0092]], u0, u1, { r: 0 }); return; }
    this.F(k, [[-h * 0.74, y], [h * 0.74, y], [h * 0.74, y + 0.003], [h, y + 0.0055], [h * 0.93, y + 0.0062], [-h * 0.93, y + 0.0062], [-h, y + 0.0055], [-h * 0.74, y + 0.003]], u0, u1, { r: 0.0002, b: 0.0004 });
    for (let i = 0; i < n; i++) { const u = u0 - i * s - 0.0004; this.F(k, [[-h, y + 0.0052], [h, y + 0.0052], [h, y + 0.0066], [h * 0.76, y + 0.0092], [-h * 0.76, y + 0.0092], [-h, y + 0.0066]], u, u - s * 0.53, { r: 0.0003, b: 0.0006 }); }
  }
  /** front flip-up sight: a post between two ears, its tip exactly on `sy` */
  post(k: Ink, pin: Ink, y: number, u: number, sy: number, w = 0.024) {
    const e = sy + 0.007; this.P(k, [[u + 0.016, y], [u + 0.011, y + 0.011], [u - 0.012, y + 0.011], [u - 0.016, y]], w, { r: 0.0015, b: 0.0012 });
    this.F(k, [[-0.0105, y + 0.009], [0.0105, y + 0.009], [0.0095, sy - 0.013], [0.0135, sy - 0.004, 0.004], [0.0125, e, 0.002], [0.0085, e, 0.002], [0.0088, sy - 0.004, 0.004], [0.0058, sy - 0.0125], [-0.0058, sy - 0.0125], [-0.0088, sy - 0.004, 0.004], [-0.0085, e, 0.002], [-0.0125, e, 0.002], [-0.0135, sy - 0.004, 0.004], [-0.0095, sy - 0.013]], u - 0.004, u + 0.004, { r: 0.002, b: 0.0008 });
    const t = sy - 0.014; this.U(pin, 0.00115, sy - t, 0, (sy + t) / 2, u, 0.0014, 8); this.X(pin, 0.003, w + 0.003, 0, y + 0.006, u + 0.002);
  }
  /** rear flip-up sight: tall wings either side of a ring whose middle sits exactly on `sy` */
  peep(k: Ink, pin: Ink, y: number, u: number, sy: number, hole = 0.0062, w = 0.034) {
    const h = w / 2; this.P(k, [[u + 0.02, y], [u + 0.015, y + 0.012], [u - 0.011, y + 0.012], [u - 0.016, y]], w * 0.92, { r: 0.0015, b: 0.0015 });
    for (const q of [-1, 1]) { this.P(k, [[u + 0.007, y + 0.009], [u + 0.009, sy - 0.006, 0.004], [u + 0.004, sy + 0.01, 0.004], [u - 0.004, sy + 0.01, 0.004], [u - 0.007, sy - 0.006, 0.004], [u - 0.007, y + 0.009]], 0.0042, { b: 0.0009, x: q * (h - 0.004) }); this.X(pin, 0.0062, 0.005, q * (h + 0.0012), sy - 0.014, u, 16); if (!this.lite) for (let i = 0; i < 8; i++) this.X(k, 0.0008, 0.0054, q * (h + 0.0012) , sy - 0.014 + Math.sin((i / 8) * TAU) * 0.0062, u + Math.cos((i / 8) * TAU) * 0.0062, 5); }
    const r = hole + 0.0026, by = y + 0.008; this.F(k, [[-0.007, by], [0.007, by], [0.0062, sy - r * 0.95], ...Array.from({ length: 11 }, (_, i) => { const a = -0.9 + (i / 10) * (Math.PI + 1.8); return [Math.cos(a) * r, sy + Math.sin(a) * r, 0.001] as P2; }), [-0.0062, sy - r * 0.95]], u - 0.0024, u + 0.0014, { r: 0.0012, b: 0.0006, holes: [ring(0, sy, hole, 18)] });
    this.X(pin, 0.0026, w + 0.004, 0, y + 0.0055, u + 0.008);
  }
  /** slotted flash hider with a real bore */
  birdcage(k: Ink, dark: Ink, u0: number, u1: number, y: number, r: number, slots = 5) {
    const bore = r * 0.46; this.C(k, [[u0, 0], [u0, r * 0.86], [u0 + 0.004, r * 0.86], [u0 + 0.005, r], [u1 - 0.002, r], [u1, r * 0.9], [u1, bore], [u1 - 0.012, bore], [u1 - 0.012, 0]], y, 0, 22); this.R(dark, bore * 1.02, u1 - 0.013, u1 - 0.011, y, 0, 12); if (this.lite) return;
    const l = (u1 - u0) * 0.52, u = u0 + (u1 - u0) * 0.58; for (let i = 0; i < slots; i++) { const a = Math.PI / 2 + ((i - (slots - 1) / 2) * TAU) / (slots + 1.4); this.put(dark, rbox(0.0036, 0.0016, l, 0.0007, 1), Math.cos(a) * r * 0.985, y + Math.sin(a) * r * 0.985, -u, 0, 0, a - Math.PI / 2); }
  }
  /** trigger and its guard */
  guard(k: Ink, t: Ink, u0: number, u1: number, y0: number, y1: number, w = 0.013) {
    const e = 0.0042; this.P(k, [[u0, y0, 0.002], [u0 - 0.001, y1 + 0.013, 0.012], [u0 - 0.013, y1, 0.012], [u1 + 0.016, y1, 0.016], [u1, y1 + 0.02, 0.014], [u1, y0, 0.002]], w, { b: 0.0016, holes: [[[u0 - e, y0 - 0.002, 0.002], [u0 - 0.001 - e, y1 + 0.015, 0.01], [u0 - 0.015, y1 + e, 0.01], [u1 + 0.018, y1 + e, 0.012], [u1 + e, y1 + 0.022, 0.011], [u1 + e, y0 - 0.002, 0.002]]] });
    const m = u0 + (u1 - u0) * 0.56, h = Math.min(0.03, (y0 - y1) * 0.72); this.P(t, [[m + 0.006, y0], [m + 0.001, y0 - h * 0.42, 0.006], [m + 0.007, y0 - h, 0.002], [m + 0.0035, y0 - h * 1.03, 0.002], [m - 0.005, y0 - h * 0.46, 0.006], [m - 0.005, y0]], 0.0068, { r: 0.003, b: 0.0012 });
  }
  /** pistol grip with finger swells, a pebbled panel each side and a beavertail */
  grip(k: Ink, panel: Ink, u: number, y: number, h: number, w = 0.034, rake = 0.042) {
    this.P(k, [[u + 0.021, y], [u + 0.0175, y - h * 0.2, 0.008], [u + 0.0195, y - h * 0.32, 0.008], [u + 0.007, y - h * 0.5, 0.012], [u + 0.007, y - h * 0.62, 0.01], [u - rake * 0.52, y - h * 0.99, 0.006], [u - rake * 0.62 - 0.036, y - h, 0.006], [u - rake * 0.36 - 0.033, y - h * 0.5, 0.03], [u - 0.031, y - h * 0.17, 0.014], [u - 0.044, y - 0.004, 0.006], [u - 0.044, y]], w, { r: 0.006, b: 0.0095 }); if (this.lite) return;
    const at = (f: number, q: number): P2 => [u - 0.012 - rake * 0.75 * f + q, y - h * f]; this.PP(panel, [at(0.28, 0.018), at(0.88, 0.014), at(0.9, -0.012), at(0.28, -0.011)], 0.002, w / 2 + 0.0003, { r: 0.006, b: 0.0008 });
    for (let i = 0; i < 6; i++) { const f = 0.36 + i * 0.09, [a, b] = at(f, 0.001); this.BB(k, 0.0012, 0.0022, 0.022, w / 2 + 0.0012, b, a, 0.0005); }
  }
  /** a box magazine that bends: down `len`, sweeping forward by `bend`. Ribs run its length. Rounds show at the top. */
  mag(k: Ink, rib: Ink, foot: Ink, R: Inks, u: number, y: number, len: number, bend: number, deep: number, w: number, o: { ribs?: number[]; across?: number; bottom?: number; straight?: number } = {}) {
    const st = o.straight ?? 0, c = (t: number): [number, number] => { const q = Math.max(0, (t - st) / (1 - st)); return [u + bend * q * q, y - len * t]; }, nr = (t: number): [number, number] => { const q = Math.max(0, (t - st) / (1 - st)), du = (2 * bend * q) / (1 - st), l = Math.hypot(du, len); return [len / l, du / l]; }, steps = this.lite ? 4 : 10;
    const band = (off: number, half: number, m: Ink, wide: number, t0: number, t1: number, bv: number) => { const A: P2[] = [], Z: P2[] = []; for (let i = 0; i <= steps; i++) { const t = t0 + ((t1 - t0) * i) / steps, p = c(t), n = nr(t); A.push([p[0] + n[0] * (off + half), p[1] + n[1] * (off + half), 0.002]); Z.unshift([p[0] + n[0] * (off - half), p[1] + n[1] * (off - half), 0.002]); } this.P(m, A.concat(Z), wide, { b: bv }); };
    band(0, deep / 2, k, w, 0, 1, 0.003); if (!this.lite) { for (const f of o.ribs ?? [-0.26, 0.26]) band(f * deep, 0.0016, rib, w + 0.0018, 0.08, 0.95, 0.0005); for (let i = 1; i <= (o.across ?? 0); i++) { const t = 0.12 + (i / ((o.across ?? 0) + 1)) * 0.85, p = c(t), n = nr(t); this.P(rib, [[p[0] + n[0] * deep * 0.5, p[1] + n[1] * deep * 0.5], [p[0] - n[0] * deep * 0.5, p[1] - n[1] * deep * 0.5], [p[0] - n[0] * deep * 0.5 + 0.001, p[1] - n[1] * deep * 0.5 - 0.0028], [p[0] + n[0] * deep * 0.5 + 0.001, p[1] + n[1] * deep * 0.5 - 0.0028]], w + 0.0016, { r: 0.0005, b: 0.0005 }); } }
    const e = c(1), n = nr(1), d = deep / 2 + 0.003, bt = o.bottom ?? 0.012; this.P(foot, [[e[0] + n[0] * d, e[1] + n[1] * d], [e[0] - n[0] * d, e[1] - n[1] * d], [e[0] - n[0] * d + n[1] * bt, e[1] - n[1] * d - n[0] * bt], [e[0] + n[0] * (d + 0.002) + n[1] * bt, e[1] + n[1] * d - n[0] * bt]], w + 0.005, { r: 0.0025, b: 0.0018 });
    if (!this.lite) for (const [q, dy] of [[1, 0.001], [-1, -0.006]]) this.round(R, q * 0.0035, y + 0.004 + dy, u + deep * 0.42, deep * 0.86, 0.0052);
  }
  /** one cartridge lying along the gun, tip at `u` */
  round(R: Inks, x: number, y: number, u: number, l: number, r: number) { this.C(R.brass, [[u - l, 0], [u - l, r], [u - l + 0.0015, r], [u - l + 0.002, r * 0.86], [u - l + 0.003, r], [u - l * 0.42, r * 0.95], [u - l * 0.35, r * 0.62], [u - l * 0.29, r * 0.62]], y, x, 10); this.C(R.copper, [[u - l * 0.29, r * 0.56], [u - l * 0.15, r * 0.48], [u - l * 0.04, r * 0.2], [u, 0]], y, x, 10); }
  build() { this.b.build(this.group); return this.group; }
}

/** what a finished gun hands over */
export interface Made { group: T.Group; parts: Record<string, T.Group>; sy: number; mz: V3; lh: V3; rh: V3; lm?: string; rm?: string; /** how far sideways from the barrel the sight line is */ sx?: number; /** how wide the front hand has to open */ span?: number; /** where the front arm's elbow is, from its wrist */ elbow?: V3; live?: (s: Live) => void }
/** what a gun is told every frame while you hold it */
export interface Live { ammo: number; most: number; reload: number; dt: number; aim: number; cam: T.Camera; since: number; drawn: number; /** rounds fired on this pull, and how many it takes the gun to reach its speed */ pull?: number; ramp?: number }
export type Maker = (camo: Camo, lite: boolean, parts?: readonly PartId[]) => Made;
/** put the moving parts on the body */
export function assemble(body: Bench, parts: Record<string, Bench>, rest: Omit<Made, 'group' | 'parts'>): Made {
  const group = body.build(), out: Record<string, T.Group> = {}; for (const [k, b] of Object.entries(parts)) { out[k] = b.build(); group.add(out[k]); } return { group, parts: out, ...rest };
}
