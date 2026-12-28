// What every part of Last Call shares: surfaces, the sign sheet, walls that know inside from outside, windows, roofs and fences.
import * as T from 'three';
import { Batch, Q, flatMetal, glow, hex, noise, paint, rng, ss, std, surface } from './materials.js';
import { at } from './pieces.js';
import { K, bevel, pane, pipe, quad, type P3 } from './kit_out';
import { LASTCALL } from '../sim/maps';
import type { Solid } from '../sim/solid';

export type B = Batch; export type Mat = T.Material; export type Put = ReturnType<typeof at>;
export const PI = Math.PI, HP = PI / 2, fine = () => Q.level > 0;
export const all = (...k: string[]) => LASTCALL.solids.filter((q) => k.includes(q.kind));
/** a solid's own space, y from where its underside is */
export const own = (b: B, q: Solid) => at(b, q.x, q.b ?? 0, q.z, q.r ?? 0);
export const flat = (c: string, r = 0.7, m = 0) => flatMetal(c, r, m) as Mat;

type Out = [number, number, number, number, number, number];
const surf = (key: string, bump: number, f: (n: number) => (i: number, x: number, y: number, o: Out) => void): Mat => std('lc' + key, () => new T.MeshStandardMaterial(surface(f(Q.tex), bump) as T.MeshStandardMaterialParameters)) as Mat;
/** painted lap siding, boards 13 cm. 1.04 m a picture */
export const siding = (col: string) => surf('side' + col, 2.2, (n) => { const a = noise(n, 4, 5, 12), g = noise(n, 60, 2, 5), P = hex(col); return (i, _x, y, o) => { const v = (y * 8) % 1, k = (0.93 + a[i] * 0.1 + g[i] * 0.05) * (v > 0.9 ? 0.5 : 1); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = v > 0.9 ? 0 : 0.5 + (1 - v) * 0.4; o[4] = 0.72; o[5] = 0; }; });
/** asphalt shingles, 25 cm tabs in 14 cm rows. 2 m a picture */
export const shingle = (col = '#55565a') => surf('shin' + col, 2.4, (n) => { const a = noise(n, 5, 4, 3), g = noise(n, 128, 1, 8), r = rng(4), tone = Array.from({ length: 112 }, r), P = hex(col); return (i, x, y, o) => { const row = Math.floor(y * 14), u = x * 8 + (row % 2) * 0.5, v = (y * 14) % 1, e = Math.min(u % 1, 1 - (u % 1)), t = tone[((Math.floor(u) % 8) + row * 8) % 112], gap = e < 0.03 || v < 0.1, k = (0.74 + t * 0.34 + a[i] * 0.12 + g[i] * 0.16) * (gap ? 0.45 : 1); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = gap ? 0 : 0.4 + (1 - v) * 0.5; o[4] = 0.93; o[5] = 0; }; });
/** the street through filthy train glass: light and colour come in, shapes do not */
export const daylight = () => std('lcday', () => { const m = paint(((x: CanvasRenderingContext2D, w: number, h: number) => { const r = rng(17), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b9cbd2'); g.addColorStop(0.5, '#dccfae'); g.addColorStop(0.56, '#a99a7c'); g.addColorStop(1, '#6f6a5e'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.filter = 'blur(7px)'; for (let i = 0; i < 16; i++) { const X = r() * w, W = 22 + r() * 46, H = 24 + r() * 40; x.fillStyle = ['#b9b6a8', '#8f5f4a', '#a7b0b0', '#66704a', '#b08a5c'][i % 5]; x.fillRect(X, h * 0.62 - H, W, H); x.fillStyle = '#6a625a'; x.fillRect(X - 3, h * 0.62 - H - 9, W + 6, 11); } x.filter = 'none'; for (const [X, Y, W, H] of [[0, 0, w, 10], [0, h - 16, w, 16]]) { x.fillStyle = 'rgba(70,60,45,.35)'; x.fillRect(X, Y, W, H); } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '90,76,56' : '240,232,210'},${r() * 0.12})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 4 + r() * 30); } }) as never, 512, 128) as T.MeshStandardMaterial; m.map!.wrapS = T.RepeatWrapping; return new T.MeshBasicMaterial({ map: m.map, color: '#c9c4b8' }); }) as Mat;
/** wide pale paving kept quiet, so people stand out against it: 2 m slabs, thin joints. 4 m a picture */
export const paving = () => surf('pave', 0.6, (n) => { const a = noise(n, 3, 4, 31), b = noise(n, 90, 2, 7), P = hex('#85827a'); return (i, x, y, o) => { const u = (x * 2) % 1, v = (y * 2) % 1, j = ss(0.009, 0.004, Math.min(u, v, 1 - u, 1 - v)), k = (0.93 + a[i] * 0.1 + b[i] * 0.05) * (1 - j * 0.35); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = 0.5 + b[i] * 0.2 - j * 0.5; o[4] = 0.92; o[5] = 0; }; });
/** broken granite between the rails. 1.4 m a picture */
export const ballast = () => surf('ballast', 3.2, (n) => { const a = noise(n, 30, 2, 4), b = noise(n, 64, 2, 8), c = noise(n, 5, 4, 2), P = hex('#8a7f70'), D = hex('#6b5745'); return (i, _x, _y, o) => { const h = ss(0.3, 0.75, a[i]), k = 0.66 + h * 0.36 + b[i] * 0.2, w = ss(0.48, 0.8, c[i]) * 0.55; for (let q = 0; q < 3; q++) o[q] = (P[q] * (1 - w) + D[q] * w) * k; o[3] = h; o[4] = 0.96; o[5] = 0; }; });
/** fluted stainless side of a passenger car: seven ribs in 0.5 m a picture */
export const fluted = () => surf('flute', 2.6, (n) => { const a = noise(n, 5, 4, 9), P = hex('#a3abaf'); return (i, _x, y, o) => { const v = (y * 7) % 1, h = Math.sin(v * PI), k = 0.8 + h * 0.2 - ss(0.5, 0.85, a[i]) * 0.14; for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = h; o[4] = 0.34 + a[i] * 0.16; o[5] = 0.62; }; });
/** a painted steel panel, 1.6 m to a picture: flat sheet, four pressed ribs, a rivet line down each side of every rib, rust only along the bottom edge and under the seams */
export const boxcar = () => surf('boxcar', 1.5, (n) => { const a = noise(n, 3, 3, 9), c = noise(n, 22, 3, 21), P = hex('#93402c'), R = hex('#5f3222'); return (i, x, y, o) => { const u = (x * 4) % 1, v = (y * 16) % 1, rib = ss(0.08, 0.13, u) * ss(0.33, 0.28, u), e = Math.min(Math.abs(u - 0.04), Math.abs(u - 0.38)), riv = e < 0.022 && Math.hypot(e / 0.022, (v - 0.5) / 0.35) < 1 ? 1 : 0, low = ss(0.14, 0, y) * ss(0.5, 0.7, c[i]) * 0.35, drip = riv ? 0 : ss(0.03, 0, e) * ss(0.55, 0.7, c[i]) * 0.4, r = Math.max(low, drip) * 0.75; for (let q = 0; q < 3; q++) o[q] = (P[q] * (1 - r) + R[q] * r) * (0.95 + a[i] * 0.07 + rib * 0.05 - riv * 0.12); o[3] = rib * 0.75 + riv * 0.25; o[4] = 0.52 + r * 0.35; o[5] = 0.1; }; });

/* ---------- signs: one sheet, 2048 x 1024, cells of 512 x 128 (four across, eight down); wide ones span two ---------- */
type Sg = [col: number, row: number, span: number, tall: number, bg: string, fg: string, look: 'neon' | 'shop' | 'unit' | 'old' | 'hand', ...text: string[]];
const SIGNS: Record<string, Sg> = {
  tap: [0, 0, 2, 1, '#1f3a32', '#ecd9a2', 'hand', 'The Rusty Tap'], bella: [2, 0, 2, 1, '#8d2f25', '#f6e8c8', 'hand', 'Bella Pizza'],
  books: [0, 1, 1, 1, '#27415a', '#efe4c6', 'hand', 'Harlow Books'], hard: [1, 1, 1, 1, '#5b4128', '#f0dfb4', 'hand', 'Dunn & Daughter'], bake: [2, 1, 1, 1, '#d9b98c', '#4c2a1a', 'hand', 'Harlow Bakery'], barber: [3, 1, 1, 1, '#eee6d2', '#8d2f25', 'hand', 'Barber'],
  town: [0, 2, 2, 1, '#e9e2cc', '#2c4a63', 'shop', 'HARLOW'], cash: [2, 2, 1, 1, '#ece4cc', '#26221c', 'hand', 'Cash only', 'Thank you kindly'], pay: [3, 2, 1, 1, '#eef3f3', '#1c2a30', 'unit', 'Pay by looking here', 'Nothing to carry'],
  better: [0, 3, 1, 1, '#eef3f3', '#1c2a30', 'unit', 'This wall is better now', 'Section 1 of 214'], lamp: [1, 3, 1, 1, '#eef3f3', '#1c2a30', 'unit', 'Your new lamp', 'It learns when you walk home'], load: [2, 3, 1, 1, '#eef3f3', '#1c2a30', 'unit', 'For Harlow', 'Delivery 1 of 40'], pour: [3, 3, 1, 1, '#eef3f3', '#1c2a30', 'unit', 'Your usual?', ''],
  menu: [0, 4, 1, 2, '#22302b', '#efe8d4', 'hand', 'Margherita  9', 'Four cheese  11', 'Diavola  12'], quiz: [1, 4, 1, 1, '#1d211f', '#efe8d4', 'hand', 'Quiz night Thursday'], beer: [2, 4, 2, 1, '#1f3a32', '#e6d3a0', 'hand', 'Cold beer, hot food'],
  neon: [0, 7, 2, 1, '#101715', '#ffc08a', 'neon', 'The Rusty Tap'], sister: [2, 7, 1, 1, '#ece4cc', '#26221c', 'hand', 'Has anyone heard from', 'my sister in Junction?'], first: [3, 7, 1, 1, '#8d2f25', '#f6e8c8', 'shop', 'The original'],
  back: [1, 5, 1, 1, '#ece4cc', '#26221c', 'hand', 'Back in 5 minutes'], car: [2, 5, 1, 1, '#ece2c6', '#23463a', 'shop', '0417'], dest: [3, 5, 1, 1, '#14181a', '#f3e6c4', 'shop', 'Harlow'], rust: [0, 6, 1, 1, '#83402f', '#e2cfb2', 'old', 'LDX Freight 40418', 'Loaded at Junction'], wc: [1, 6, 1, 1, '#ece4cc', '#1f3a32', 'hand', 'Ladies & Gents'], staff: [2, 6, 1, 1, '#ece4cc', '#8d2f25', 'hand', 'Staff only'], fair: [3, 6, 1, 1, '#efe2bd', '#2c4a63', 'hand', 'Summer Fair', 'Saturday, on the green'],
};
export const signs = () => std('lcsigns', () => { const m = paint(((x: CanvasRenderingContext2D) => {
  const r = rng(6), E = '"Saira Condensed",sans-serif'; x.fillStyle = '#111'; x.fillRect(0, 0, 2048, 1024);
  for (const [c, row, span, tall, bg, fg, look, ...L] of Object.values(SIGNS)) { const X = c * 512, Y = row * 128, W = span * 512, H = tall * 128; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = bg; x.fillRect(X, Y, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
    const hand = look === 'hand'; if (look === 'neon') { x.font = `italic 700 ${H * 0.6}px Georgia,"DejaVu Serif",serif`; x.lineJoin = 'round'; x.shadowColor = '#ff5a2a'; x.shadowBlur = 26; x.strokeStyle = '#ff7a44'; x.lineWidth = 7; x.strokeText(L[0], X + W / 2, Y + H * 0.53, W - 70); x.shadowBlur = 8; x.strokeStyle = '#ffe6cf'; x.lineWidth = 3; x.strokeText(L[0], X + W / 2, Y + H * 0.53, W - 70); x.restore(); continue; } if (look === 'shop' || (hand && row < 2)) { x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(X + 9, Y + 9, W - 18, H - 18); } const big = L.length === 1; L.forEach((t, i) => { const s = big ? H * (hand ? 0.52 : 0.6) : L.length > 2 ? H * 0.2 : hand ? 44 : i ? 32 : 50; x.font = `${hand ? 'italic ' : ''}${look === 'shop' || hand ? 700 : i ? 500 : 600} ${s}px ${hand ? 'Georgia,"DejaVu Serif",serif' : E}`; x.globalAlpha = i && look === 'unit' ? 0.7 : 1; const y = Y + (big ? H * 0.54 : L.length > 2 ? H * (0.24 + i * 0.27) : i ? 94 : 43); if (hand && big) { x.globalAlpha = 0.35; x.fillStyle = '#000'; x.fillText(t, X + W / 2 + 3, y + 3, W - 44); x.globalAlpha = 1; x.fillStyle = fg; } x.fillText(t, X + W / 2, y, W - 44); }); x.globalAlpha = 1;
    if (look === 'old' || look === 'shop' || hand) for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(40,28,18,${r() * 0.22})`; x.fillRect(X + r() * W, Y + (r() < 0.5 ? r() * 12 : H - r() * 12), 2 + r() * 26, 1 + r() * 6); } x.restore(); }
}) as never, 2048, 1024) as T.MeshStandardMaterial; m.roughness = 0.6; return m; }) as Mat;
export const signsLit = () => std('lcsignslit', () => new T.MeshBasicMaterial({ map: (signs() as T.MeshStandardMaterial).map, color: new T.Color(1.3, 1.3, 1.3), fog: false })) as Mat;
/** a sign w wide, as a flat picture */
export const face = (name: string, w: number) => { const [c, r, s, t] = SIGNS[name], g = new T.PlaneGeometry(w, (w * t) / (s * 4)), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (c + 0.004 + u.getX(i) * (s - 0.008)) / 4, 1 - (r + 0.01 + (1 - u.getY(i)) * (t - 0.02)) / 8); return g; };
/** a sign on a backing board, facing +z of the piece */
export const board = (p: Put, name: string, x: number, y: number, z: number, w: number, lit = false, turn = 0, back: Mat = K.dark()) => { const [, , s, t] = SIGNS[name], h = (w * t) / (s * 4), n = Math.sin(turn), c = Math.cos(turn); p.add(back, bevel(w + 0.07, h + 0.07, 0.05, 0.012), x, y, z, 0, turn).add(lit ? signsLit() : signs(), face(name, w), x + n * 0.028, y, z + c * 0.028, 0, turn); };

/* ---------- walls ---------- */
/** one upright face with its picture laid in world metres, so pieces of a wall line up. n: 0 +x, 1 -x, 2 +z, 3 -z */
export function side(b: B, m: Mat, n: number, at0: number, a: number, c: number, y0: number, y1: number, s: number) {
  if (c - a < 0.002 || y1 - y0 < 0.002) return; const flip = n === 0 || n === 3, p = flip ? c : a, q = flip ? a : c, P = (u: number, y: number): P3 => (n < 2 ? [at0, y, u] : [u, y, at0]), g = quad(P(p, y0), P(q, y0), P(q, y1), P(p, y1)); const uv = g.attributes.uv, U = flip ? -1 : 1; [[p, y0], [q, y0], [q, y1], [p, y0], [q, y1], [p, y1]].forEach(([u, y], i) => uv.setXY(i, u * s * U, y * s)); b.add(m, g);
}
/** a flat floor (or, `down`, a ceiling) with its picture in world metres */
export function level(b: B, m: Mat, x0: number, x1: number, z0: number, z1: number, y: number, s: number, down = false) { const g = down ? quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]) : quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s); b.add(m, g); }
/** a straight piece of a building's wall: `out` where it lies on the building's outline, `inn` everywhere else. `h` caps it */
export function skinWall(b: B, q: Solid, box: readonly number[], out: Mat, os: number, inn: Mat, is: number) {
  const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2, y0 = q.b ?? 0, y1 = q.h, e = (a: number, c: number) => Math.abs(a - c) < 0.02, put = (n: number, v: number, a: number, c: number, edge: boolean) => side(b, edge ? out : inn, n, v, a, c, y0, y1, edge ? os : is);
  put(0, x1, z0, z1, e(x1, box[1])); put(1, x0, z0, z1, e(x0, box[0])); put(2, z1, x0, x1, e(z1, box[3])); put(3, z0, x0, x1, e(z0, box[2])); if (y0 > 0.1) level(b, inn, x0, x1, z0, z1, y0, is, true); level(b, inn, x0, x1, z0, z1, y1, is);
}

/** a sash window on a wall that faces +z of the piece, x to its middle, y to its sill. blind: 0 to 1 shut, or a steel shutter */
export function sash(p: Put, x: number, y: number, w: number, h: number, o: { trim?: Mat; shut?: boolean; blind?: number; lit?: boolean; flaps?: Mat | null; z?: number } = {}) {
  const t = o.trim ?? white(), z = o.z ?? 0; p.add(t, bevel(w + 0.24, 0.1, 0.12, 0.012), x, y - 0.05, z + 0.05).add(t, bevel(w + 0.24, 0.14, 0.07, 0.012), x, y + h + 0.07, z + 0.03); for (const e of [-1, 1]) p.add(t, bevel(0.12, h, 0.06, 0.01), x + e * (w / 2 + 0.06), y + h / 2, z + 0.025);
  if (o.shut) { const n = fine() ? Math.round(h / 0.1) : Math.round(h / 0.2), s = h / n; for (let i = 0; i < n; i++) p.add(roller(), bevel(w, s * 0.92, 0.035, 0.012), x, y + (i + 0.5) * s, z + 0.02); p.add(K.dark(), bevel(w + 0.1, 0.12, 0.1, 0.015), x, y + h - 0.02, z + 0.05); return; }
  p.add(o.lit ? glow('#ffcf94', 0.7) as Mat : pane0(), pane(w, h), x, y + h / 2, z + 0.006).add(t, bevel(w, 0.05, 0.05, 0.008), x, y + h / 2, z + 0.02).add(t, bevel(0.03, h, 0.03, 0.005), x, y + h / 2, z + 0.018);
  if (o.blind) p.add(slat(), pane(w - 0.04, h * o.blind), x, y + h - (h * o.blind) / 2, z + 0.011);
  if (o.flaps) for (const e of [-1, 1]) { const X = x + e * (w / 2 + 0.33); p.add(o.flaps, bevel(0.38, h + 0.06, 0.04, 0.008), X, y + h / 2, z + 0.025); if (fine()) for (let i = 1; i < h / 0.14; i++) p.add(o.flaps, bevel(0.3, 0.05, 0.02, 0.006), X, y + i * 0.14, z + 0.05, 0.4); }
}
export const white = () => flat('#c6c4bb', 0.6), roller = () => flat('#8b9093', 0.45, 0.35), slat = () => flat('#b1ab9a', 0.8), pane0 = () => flat('#2b3a42', 0.1, 0.4);

/** a gable roof on a box w by d, ridge along x, in the piece's own frame: eaves at y, `up` high, `over` past the walls */
export function gable(p: Put, w: number, d: number, y: number, up: number, over: number, roof: Mat, wall: Mat, trim: Mat = white(), ws = 0.96) {
  const D = d / 2, k = up / D, W = w / 2 + over, E = D + over, y0 = y - over * k, L = Math.hypot(E, up + over * k), t = 0.1;
  for (const s of [1, -1]) { const A: P3 = [-W * s, y0 + t, E * s], C: P3 = [W * s, y0 + t, E * s], R1: P3 = [W * s, y + up + t, 0], R0: P3 = [-W * s, y + up + t, 0]; p.add(roof, quad(A, C, R1, R0, W, L / 2)).add(trim, quad([W * s, y0, E * s], [-W * s, y0, E * s], [-W * s, y + up, 0], [W * s, y + up, 0])).add(trim, quad([-W * s, y0 - 0.06, E * s], [W * s, y0 - 0.06, E * s], C, A)).add(gutterM(), pipe([[-W, y0 + 0.02, (E + 0.05) * s], [W, y0 + 0.02, (E + 0.05) * s]], 0.055, 6, false)); }
  for (const s of [1, -1]) { const X = (w / 2) * s, g = new T.BufferGeometry(), a = [X, y, D * s], c = [X, y, -D * s], e = [X, y + up, 0]; g.setAttribute('position', new T.Float32BufferAttribute([...a, ...c, ...e], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([-D * ws, y * ws, D * ws, y * ws, 0, (y + up) * ws], 2)); g.computeVertexNormals(); p.add(wall, g); for (const q of [1, -1]) p.add(trim, quad(...((s * q > 0 ? [[W * s, y0 - 0.12, E * q], [W * s, y + up - 0.12, 0], [W * s, y + up + t, 0], [W * s, y0 + t, E * q]].reverse() : [[W * s, y0 - 0.12, E * q], [W * s, y + up - 0.12, 0], [W * s, y + up + t, 0], [W * s, y0 + t, E * q]]) as [P3, P3, P3, P3]))); }
  p.add(roof, bevel(w + over * 2, 0.05, 0.26, 0.02, 0.5), 0, y + up + t + 0.01, 0);
}
export const gutterM = () => flat('#6d7274', 0.5, 0.3);
/** a run of anything along x, from one point of the ground to the next */
export const along = (b: B, p: readonly [number, number], q: readonly [number, number], f: (at: Put, L: number) => void) => f(at(b, (p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0])), Math.hypot(q[0] - p[0], q[1] - p[1]));

/** black plating: six-sided tiles lying on a face, thick near (0,0) and thinning out by R. The piece's y is the face's normal */
export function plates(p: { add: Put['add'] }, w: number, d: number, seed: number, dense: (x: number, z: number) => number, s = 0.085) {
  const r = rng(seed), k = fine() ? 1 : 1.5, S = s * k, m = flat('#14181b', 0.32, 0.65), m2 = flat('#20272b', 0.42, 0.55), lit = glow('#8fe4f2', 1.5) as Mat, top = new T.CylinderGeometry(S * 0.94, S, 0.03, 6, 1); let j = 0;
  for (let z = -d / 2; z < d / 2; z += S * 1.52, j++) for (let x = -w / 2 + (j & 1) * S * 0.88; x < w / 2; x += S * 1.76) { const q = dense(x, z), n = r(); if (n > q) continue; p.add(n < q * 0.35 ? m2 : m, top, x, 0.004 + r() * 0.03 * q, z, 0, HP / 3); if (r() < 0.035 * q) p.add(lit, new T.BoxGeometry(S * 1.7, 0.008, 0.014), x, 0.05, z, 0, Math.floor(r() * 3) * 1.047 + 0.52); }
}

/** two colours of floor tile, checkered: 1 m a picture, each tile `1/n` of it */
export const checks = (a: string, c: string, k = 2) => surf('chk' + a + c + k, 0.4, (n) => { const w = noise(n, 4, 5, 6), g = noise(n, 60, 2, 9), A = hex(a), C = hex(c); return (i, x, y, o) => { const u = x * k * 2, v = y * k * 2, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), P = ((u | 0) + (v | 0)) % 2 ? A : C, j = ss(0.016, 0.008, e); for (let q = 0; q < 3; q++) o[q] = P[q] * (0.9 + w[i] * 0.12 + g[i] * 0.04) * (1 - j * 0.45); o[3] = 0.5 - j * 0.5; o[4] = 0.42 + w[i] * 0.2 + j * 0.3; o[5] = 0; }; });
/** glazed wall tile, 15 cm, with a coloured band. Laid from the floor: 1.2 m a picture */
export const glazedTile = (col: string, band: string) => surf('glz' + col + band, 0.8, (n) => { const w = noise(n, 5, 4, 12), P = hex(col), B = hex(band), r = rng(5), tone = Array.from({ length: 64 }, r); return (i, x, y, o) => { const v = y * 8, row = v | 0, u = x * 8 + (row % 2) * 0.5, e = Math.min(u % 1, 1 - (u % 1), v % 1, 1 - (v % 1)), j = ss(0.05, 0.025, e), b = row === 6 ? B : P; for (let q = 0; q < 3; q++) o[q] = b[q] * (0.93 + tone[((u | 0) % 8) + row * 8] * 0.08 + w[i] * 0.03) * (1 - j * 0.3); o[3] = 0.6 - j * 0.6; o[4] = 0.2 + j * 0.6; o[5] = 0; }; });
