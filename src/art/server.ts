// Lockout's two models: the server cabinet and the key. Dark steel, lit from inside; the state it is in decides what the lights do.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CABINET } from '../sim/sites';

type Put = (geo: T.BufferGeometry, color: string, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => void;
/** many plain shapes in one, each its own colour */
function build(f: (add: Put) => void) {
  const parts: T.BufferGeometry[] = [], c = new T.Color(); f((geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)), n = q.attributes.position.count, a = new Float32Array(n * 3); c.set(color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); parts.push(q); }); return mergeGeometries(parts)!;
}
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d), cyl = (r: number, h: number, n = 12) => new T.CylinderGeometry(r, r, h, n), Q = Math.PI / 2;
const { w: W, d: D, h: H } = CABINET, F = -D / 2;
const steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }), glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), vein = new T.MeshBasicMaterial({ color: '#ff2a12', toneMapped: false });
/** eleven drawers, each with a row of lights */
const ROWS = 11, COLS = 9, rowY = (r: number) => 0.2 + r * 0.142;

let body: T.BufferGeometry | null = null, lights: T.BufferGeometry | null = null, veins: { g: T.BufferGeometry; n: number } | null = null; const signs = new Map<string, T.MeshStandardMaterial>();
const cabinet = () => (body ??= build((add) => {
  add(box(W, H - 0.1, D - 0.05), '#3b444a', 0, H / 2, 0.02); add(box(W + 0.02, 0.1, D), '#1d2225', 0, 0.05, 0); add(box(W + 0.03, 0.07, D + 0.02), '#4d585f', 0, H - 0.035, 0);
  // the door's frame, standing proud of the drawers
  for (const s of [-1, 1]) { add(box(0.07, H - 0.2, 0.06), '#566168', s * (W / 2 - 0.035), H / 2 - 0.01, F + 0.02); for (const y of [0.35, 1.05, 1.7]) add(cyl(0.017, 0.1, 8), '#6e777c', s * (W / 2 - 0.01), y, F - 0.004); }
  add(box(W - 0.14, 0.05, 0.05), '#566168', 0, 0.125, F + 0.02); add(box(W - 0.14, 0.2, 0.05), '#454f55', 0, H - 0.17, F + 0.02);
  for (let r = 0; r < ROWS; r++) { const y = rowY(r); add(box(W - 0.15, 0.122, 0.03), r % 3 ? '#2c3338' : '#3a4349', 0, y, F + 0.028); add(box(0.018, 0.09, 0.022), '#59626a', -W / 2 + 0.1, y, F + 0.006); add(box(0.018, 0.09, 0.022), '#59626a', W / 2 - 0.1, y, F + 0.006); for (let i = 0; i < 7; i++) add(box(0.022, 0.006, 0.006), '#0b0d0e', -0.27 + i * 0.034, y - 0.035, F + 0.012); }
  // where the key goes, at chest height
  add(box(0.26, 0.17, 0.05), '#4a5358', 0.16, rowY(7), F + 0.004); add(box(0.19, 0.09, 0.03), '#08090a', 0.16, rowY(7), F - 0.012); add(box(0.26, 0.018, 0.058), '#d9a22a', 0.16, rowY(7) + 0.077, F + 0.001); add(box(0.26, 0.018, 0.058), '#d9a22a', 0.16, rowY(7) - 0.077, F + 0.001);
  // side vents, a cable tray up the back and thick leads into the floor
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(box(0.012, 0.03, D * 0.6), '#101315', s * (W / 2 + 0.002), 0.35 + i * 0.075, 0.02);
  for (const x of [-0.3, -0.21, -0.12]) { add(cyl(0.024, 0.14, 8), '#101214', x, H + 0.05, 0.12); add(cyl(0.024, 0.26, 8), '#101214', x, H + 0.11, 0.24, Q); }
  for (const s of [-1, 1]) for (const z of [-1, 1]) add(cyl(0.03, 0.03, 10), '#8d959a', s * (W / 2 - 0.09), H + 0.012, z * (D / 2 - 0.09));
}));
/** two triangles for each light, coloured one by one */
function lamps() {
  if (lights) return lights; const pos: number[] = []; const quad = (x: number, y: number, w: number, h: number, z: number) => { const a = [x + w, y - h, z], b = [x - w, y - h, z], c = [x - w, y + h, z], d = [x + w, y + h, z]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) quad(-0.03 + i * 0.043, rowY(r) + 0.02, 0.013, 0.007, F + 0.0115); quad(0, H - 0.17, 0.33, 0.012, F - 0.006);
  lights = new T.BufferGeometry(); lights.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lights.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); return lights;
}
/** hard right-angled lines that grow out of the key slot and over the whole thing, laid down in the order they arrive */
function crawl() {
  if (veins) return veins; let s = 41; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, bits: { at: number; g: T.BufferGeometry }[] = [], z = F - 0.014, seg = (x0: number, y0: number, x1: number, y1: number, face: number, at: number) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l / 0.06)); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * a, w = Math.abs(x1 - x0) / n + 0.011, h = Math.abs(y1 - y0) / n + 0.011, g = (face === 0 ? box(w, h, 0.006) : box(0.006, h, w)).toNonIndexed(); g.translate(face === 0 ? x : face * (W / 2 + 0.012), y, face === 0 ? z : x); g.deleteAttribute('uv'); g.deleteAttribute('normal'); bits.push({ at: at + (l * i) / n, g }); } return at + l; };
  for (let k = 0; k < 17; k++) { let x = 0.16, y = rowY(7) + (R() - 0.5) * 0.12, at = 0, flat = k % 2 === 0, dirX = R() < 0.62 ? -1 : 1, dirY = R() < 0.62 ? -1 : 1; for (let i = 0; i < 13; i++) { let nx = x, ny = y; if (flat) nx = x + dirX * (0.05 + R() * 0.2); else ny = y + dirY * (0.06 + R() * 0.24); flat = !flat; if (ny < 0.12 || ny > H - 0.05) { dirY *= -1; ny = Math.max(0.12, Math.min(H - 0.05, ny)); }
      if (Math.abs(nx) > W / 2) { const side = Math.sign(nx); at = seg(x, y, side * W / 2, y, 0, at); let zz = F, up = R() < 0.5 ? 1 : -1; for (let j = 0; j < 7; j++) { const to = Math.min(D / 2 - 0.03, zz + 0.05 + R() * 0.14); at = seg(zz, y, to, y, side, at); zz = to; if (zz > D / 2 - 0.05) break; const ty = Math.max(0.12, Math.min(H - 0.06, y + up * (0.08 + R() * 0.3))); at = seg(zz, y, zz, ty, side, at); y = ty; if (R() < 0.35) up *= -1; } break; }
      at = seg(x, y, nx, ny, 0, at); x = nx; y = ny; } }
  bits.sort((a, b) => a.at - b.at); const g = mergeGeometries(bits.map((b) => b.g))!; veins = { g, n: bits.length }; return veins;
}
function sign(letter: string) {
  let m = signs.get(letter); if (m) return m; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#d9a22a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#14181a'; g.lineWidth = 7; g.strokeRect(8, 8, 112, 112); g.fillStyle = '#14181a'; g.font = '700 108px "Saira Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 64, 71); g.globalAlpha = 0.16; for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? '#14181a' : '#f3dca0'; g.fillRect((i * 53) % 128, (i * 37) % 128, 1 + (i % 9), 1 + (i % 2)); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; m = new T.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1 }); signs.set(letter, m); return m;
}

/** idle: working away. using: amber, racing with `k` from 0 to 1. locked: red lines crawl over it. dead: nothing. open: green for a moment, then idle again */
export type ServerState = 'idle' | 'using' | 'locked' | 'dead' | 'open';
export class ServerModel {
  readonly root = new T.Group(); private lamp: T.Mesh; private lines: T.Mesh; private grown = 0; private clock = 0; private since = 0; private was: ServerState = 'idle'; private red = vein.clone();
  constructor(letter: string) {
    const b = new T.Mesh(cabinet(), steel); b.castShadow = b.receiveShadow = true; this.lamp = new T.Mesh(lamps().clone(), glow); this.lines = new T.Mesh(crawl().g.clone(), this.red); this.lines.geometry.setDrawRange(0, 0); this.lines.frustumCulled = false; this.root.add(b, this.lamp, this.lines);
    const plate = new T.PlaneGeometry(0.42, 0.42), P = (x: number, y: number, z: number, ry: number) => { const m = new T.Mesh(plate, sign(letter)); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; this.root.add(m); }; P(W / 2 + 0.006, 1.5, 0.02, Q); P(-W / 2 - 0.006, 1.5, 0.02, -Q); P(0, H + 0.24, F + 0.16, Math.PI); P(0, H + 0.24, F + 0.172, 0);
  }
  /** `beat` runs faster as the lockout nears: 0 calm, 1 at the end */
  update(state: ServerState, k: number, beat: number, dt: number) {
    this.clock += dt; this.since = state === this.was ? this.since + dt : 0; this.was = state; const t = this.clock, C = this.lamp.geometry.attributes.color as T.BufferAttribute, put = (i: number, r: number, g: number, b: number) => { for (let q = 0; q < 6; q++) C.setXYZ(i * 6 + q, r, g, b); }, n = ROWS * COLS, tick = Math.floor(t * (state === 'using' ? 24 : 9)), pulse = 0.55 + 0.45 * Math.sin(t * (5 + beat * 14));
    // the lights go out one drawer at a time from the top when it dies, with a last stutter
    const alive = state !== 'dead' ? 1 : this.since < 0.9 ? 1 - this.since / 0.9 : 0;
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / COLS), c = i % COLS, h = Math.sin((i * 12.9898 + (tick + ((i * 7) % 5)) * 78.233) * 43.7) * 0.5 + 0.5, on = h > 0.45 ? 1 : 0.1;
      if (state === 'dead') { const a = r / ROWS < alive && h > 0.4 ? 1 : 0; put(i, a, a * 0.05, 0.01); }
      else if (state === 'locked') { const a = (r + tick) % 4 === 0 ? 1.5 : 0.35 + pulse * 0.45; put(i, a, a * 0.07, 0.01); }
      else if (state === 'using') { const a = (r + c / COLS) / ROWS < k ? 1.35 : on * 0.4; put(i, a, a * 0.52, a * 0.03); }
      else if (state === 'open' && this.since < 2.2) { const a = this.since * 9 > r ? 1.1 : 0.1; put(i, a * 0.2, a, a * 0.5); }
      else if (c > 6) put(i, on, on * 0.55, 0.04); else put(i, on * 0.16, on * 0.95, on * (c === 0 ? 0.35 : 0.72));
    }
    const s = state === 'dead' ? (alive > 0 && tick % 2 ? 0.8 : 0) : state === 'locked' ? 0.6 + pulse : 0.8; if (state === 'using') put(n, s * 1.4, s * 0.72, 0.05); else if (state === 'locked' || state === 'dead') put(n, s, s * 0.06, 0.01); else put(n, 0.12, s * 0.8, s * 0.65); C.needsUpdate = true;
    this.grown = state === 'locked' ? Math.min(1, this.grown + dt / 7) : state === 'dead' ? 1 : Math.max(0, this.grown - dt * 1.6); const V = crawl(), each = 36; this.lines.geometry.setDrawRange(0, Math.floor(this.grown ** 0.8 * V.n) * each); const f = state === 'dead' ? (alive > 0 ? (tick % 3 ? 1.6 : 0.1) : 0.035) : 0.75 + pulse * 0.9; this.red.color.setRGB(f, f * 0.075, f * 0.025);
  }
  /** everything showing, for the first drawing before a match */
  parade(on: boolean) { this.lines.geometry.setDrawRange(0, on ? Infinity : 0); }
}

let keyG: T.BufferGeometry | null = null, keyL: T.BufferGeometry | null = null; const lit = new T.MeshBasicMaterial({ color: '#ffae2b', toneMapped: false });
/** a small rugged drive: rubber corners, ribbed steel, a handle and one amber light. Lies on its back, y up */
export function keyModel() {
  keyG ??= build((add) => {
    add(box(0.23, 0.066, 0.3), '#394146'); for (let i = 0; i < 7; i++) add(box(0.2, 0.012, 0.014), '#22282b', 0, 0.037, -0.085 + i * 0.03); add(box(0.16, 0.014, 0.05), '#d9a22a', 0, 0.036, 0.122);
    for (const x of [-1, 1]) { for (const z of [-1, 1]) { add(box(0.062, 0.088, 0.066), '#d9a22a', x * 0.095, 0, z * 0.13); add(cyl(0.011, 0.094, 8), '#1a1e20', x * 0.1, 0, z * 0.135); } add(box(0.014, 0.05, 0.14), '#14181a', x * 0.118, 0, 0); add(cyl(0.01, 0.07, 8), '#15191b', x * 0.06, 0, -0.19, Q); }
    add(cyl(0.013, 0.14, 10), '#15191b', 0, 0, -0.222, 0, 0, Q); add(box(0.12, 0.036, 0.05), '#8d969b', 0, 0, 0.17); add(box(0.1, 0.018, 0.02), '#0a0c0d', 0, 0, 0.19);
  }); keyL ??= mergeGeometries([box(0.05, 0.012, 0.014).translate(0.055, 0.042, -0.118), box(0.012, 0.02, 0.09).translate(0.126, 0.012, 0), box(0.012, 0.02, 0.09).translate(-0.126, 0.012, 0)])!;
  const g = new T.Group(), b = new T.Mesh(keyG, steel); b.castShadow = true; g.add(b, new T.Mesh(keyL, lit)); return g;
}
