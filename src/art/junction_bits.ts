// What every part of Junction shares: surfaces, the sign sheet, walls that know inside from outside, windows, roofs and fences.
import * as T from 'three';
import { Batch, Q, flatMetal, glow, hex, noise, paint, rng, ss, std, surface, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';
import { K, bevel, boards, pane, pipe, quad, type P3 } from './kit_out';
import { JUNCTION } from '../sim/maps';
import { TILT, line } from '../sim/map_junction';
import type { Solid } from '../sim/solid';

export type B = Batch; export type Mat = T.Material; export type Put = ReturnType<typeof at>;
export const PI = Math.PI, HP = PI / 2, fine = () => Q.level > 0;
export const all = (...k: string[]) => JUNCTION.solids.filter((q) => k.includes(q.kind));
/** a solid's own space, y from where its underside is */
export const own = (b: B, q: Solid) => at(b, q.x, q.b ?? 0, q.z, q.r ?? 0);
/** a place on the railway: u along, v across */
export const rail = (b: B, u: number, v: number, y = 0, turn = 0) => { const [x, z] = line(u, v); return at(b, x, y, z, TILT + turn); };
export const flat = (c: string, r = 0.7, m = 0) => flatMetal(c, r, m) as Mat;

type Out = [number, number, number, number, number, number];
const surf = (key: string, bump: number, f: (n: number) => (i: number, x: number, y: number, o: Out) => void): Mat => std('jun' + key, () => new T.MeshStandardMaterial(surface(f(Q.tex), bump) as T.MeshStandardMaterialParameters)) as Mat;
/** painted lap siding, boards 13 cm. 1.04 m a picture */
export const siding = (col: string) => surf('side' + col, 2.2, (n) => { const a = noise(n, 4, 5, 12), g = noise(n, 60, 2, 5), P = hex(col); return (i, _x, y, o) => { const v = (y * 8) % 1, k = (0.93 + a[i] * 0.1 + g[i] * 0.05) * (v > 0.9 ? 0.5 : 1); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = v > 0.9 ? 0 : 0.5 + (1 - v) * 0.4; o[4] = 0.72; o[5] = 0; }; });
/** asphalt shingles, 25 cm tabs in 14 cm rows. 2 m a picture */
export const shingle = (col = '#55565a') => surf('shin' + col, 2.4, (n) => { const a = noise(n, 5, 4, 3), g = noise(n, 128, 1, 8), r = rng(4), tone = Array.from({ length: 112 }, r), P = hex(col); return (i, x, y, o) => { const row = Math.floor(y * 14), u = x * 8 + (row % 2) * 0.5, v = (y * 14) % 1, e = Math.min(u % 1, 1 - (u % 1)), t = tone[((Math.floor(u) % 8) + row * 8) % 112], gap = e < 0.03 || v < 0.1, k = (0.74 + t * 0.34 + a[i] * 0.12 + g[i] * 0.16) * (gap ? 0.45 : 1); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = gap ? 0 : 0.4 + (1 - v) * 0.5; o[4] = 0.93; o[5] = 0; }; });
/** hand-floated stucco, warm and patchy. 3 m a picture */
export const stucco = (col = '#a97f5c') => surf('stuc' + col, 1.1, (n) => { const a = noise(n, 3, 5, 41), b = noise(n, 40, 3, 7), c = noise(n, 7, 4, 19), P = hex(col), L = hex('#bd9a77'), D = hex('#81604a'); return (i, _x, _y, o) => { const l = ss(0.5, 0.75, a[i]) * 0.45, d = ss(0.58, 0.8, c[i]) * 0.4; for (let q = 0; q < 3; q++) o[q] = ((P[q] * (1 - l) + L[q] * l) * (1 - d) + D[q] * d) * (0.93 + b[i] * 0.14); o[3] = b[i]; o[4] = 0.92; o[5] = 0; }; });
/** rough-coursed field stone. 1.6 m a picture */
export const rubbleStone = () => surf('stone', 3, (n) => { const r = rng(9), pts = Array.from({ length: 46 }, () => [r(), r(), r()]), g = noise(n, 40, 3, 5), A = hex('#8b8170'), C = hex('#6b665d'), M = hex('#4c463c'); return (i, x, y, o) => { let d1 = 9, d2 = 9, t = 0; for (const p of pts) { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]) * 1.5; dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1.5 - dy); const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; t = p[2]; } else if (d < d2) d2 = d; } const j = ss(0.008, 0.035, d2 - d1); for (let q = 0; q < 3; q++) o[q] = (A[q] * t + C[q] * (1 - t)) * j * (0.85 + g[i] * 0.3) + M[q] * (1 - j); o[3] = j * (0.6 + g[i] * 0.4); o[4] = 0.92; o[5] = 0; }; });
/** mown lawn going dry. 3 m a picture */
export const lawn = () => surf('lawn', 1.6, (n) => { const a = noise(n, 4, 5, 6), b = noise(n, 100, 2, 3), c = noise(n, 9, 4, 27), P = hex('#66693f'), D = hex('#8c7c52'), S = hex('#4a4e2e'); return (i, _x, _y, o) => { const d = ss(0.5, 0.74, a[i]) * 0.7, s = ss(0.55, 0.8, c[i]) * 0.5; for (let q = 0; q < 3; q++) o[q] = ((P[q] * (1 - d) + D[q] * d) * (1 - s) + S[q] * s) * (0.66 + b[i] * 0.68); o[3] = b[i]; o[4] = 1; o[5] = 0; }; });
/** trodden earth with small stones. 3 m a picture */
export const soil = () => surf('soil', 1.8, (n) => { const a = noise(n, 4, 6, 8), b = noise(n, 70, 3, 5), c = noise(n, 26, 3, 14), P = hex('#7d6a52'), D = hex('#5c4b38'), S = hex('#9a8c78'); return (i, _x, _y, o) => { const d = ss(0.4, 0.75, a[i]) * 0.7, s = ss(0.68, 0.76, c[i]) * 0.7; for (let q = 0; q < 3; q++) o[q] = ((P[q] * (1 - d) + D[q] * d) * (1 - s) + S[q] * s) * (0.82 + b[i] * 0.34); o[3] = b[i] * 0.6 + s * 0.4; o[4] = 1; o[5] = 0; }; });
/** wind-rippled sand. 7 m a picture */
export const sand = () => surf('sand', 1.2, (n) => { const a = noise(n, 3, 5, 16), b = noise(n, 90, 2, 3), P = hex('#ab9168'), D = hex('#967b54'); return (i, x, y, o) => { const w = 0.5 + 0.5 * Math.sin((y * 22 + a[i] * 3.4 + Math.sin(x * 6.28) * 0.3) * 6.28), d = ss(0.35, 0.8, a[i]) * 0.25; for (let q = 0; q < 3; q++) o[q] = (P[q] * (1 - d) + D[q] * d) * (0.9 + b[i] * 0.13 + w * 0.05); o[3] = w * 0.5 + b[i] * 0.4; o[4] = 1; o[5] = 0; }; });
/** worn asphalt, rolled smooth: almost even, a paler driven track, sealed cracks and one darker patch. 6 m a picture */
export const asphalt = () => surf('asph', 0.35, (n) => { const a = noise(n, 3, 5, 61), b = noise(n, 128, 1, 23), c = noise(n, 5, 5, 97), P = hex('#484a4c'); return (i, x, y, o) => { const crack = ss(0.011, 0.003, Math.abs(c[i] - 0.5)) * ss(0.48, 0.6, a[i]), pat = x > 0.58 && x < 0.86 && y > 0.2 && y < 0.42 ? 0.94 : 1, k = (0.93 + a[i] * 0.16 + b[i] * 0.05) * pat * (1 - crack * 0.5); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = b[i] * 0.25 + (1 - crack) * 0.4; o[4] = 0.88 - crack * 0.25; o[5] = 0; }; });
/** plain car paint under a film of desert dust: no blotches. 4 m a picture */
export const paintwork = (col: string) => surf('carp' + col, 0.12, (n) => { const b = noise(n, 90, 1, 4), a = noise(n, 2, 2, 6), P = hex(col), D = hex('#a8997c'); return (i, _x, _y, o) => { const d = 0.1 + a[i] * 0.06; for (let q = 0; q < 3; q++) o[q] = (P[q] * (1 - d) + D[q] * d) * (0.985 + b[i] * 0.03); o[3] = 0.5; o[4] = 0.5 + d; o[5] = 0.1; }; });
/** the street through filthy train glass: light and colour come in, shapes do not */
export const daylight = () => std('junday', () => { const m = paint(((x: CanvasRenderingContext2D, w: number, h: number) => { const r = rng(17), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b9cbd2'); g.addColorStop(0.5, '#dccfae'); g.addColorStop(0.56, '#a99a7c'); g.addColorStop(1, '#6f6a5e'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.filter = 'blur(7px)'; for (let i = 0; i < 16; i++) { const X = r() * w, W = 22 + r() * 46, H = 24 + r() * 40; x.fillStyle = ['#b9b6a8', '#8f5f4a', '#a7b0b0', '#66704a', '#b08a5c'][i % 5]; x.fillRect(X, h * 0.62 - H, W, H); x.fillStyle = '#6a625a'; x.fillRect(X - 3, h * 0.62 - H - 9, W + 6, 11); } x.filter = 'none'; for (const [X, Y, W, H] of [[0, 0, w, 10], [0, h - 16, w, 16]]) { x.fillStyle = 'rgba(70,60,45,.35)'; x.fillRect(X, Y, W, H); } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '90,76,56' : '240,232,210'},${r() * 0.12})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 4 + r() * 30); } }) as never, 512, 128) as T.MeshStandardMaterial; m.map!.wrapS = T.RepeatWrapping; return new T.MeshBasicMaterial({ map: m.map, color: '#c9c4b8' }); }) as Mat;
/** wide pale paving kept quiet, so people stand out against it: 2 m slabs, thin joints. 4 m a picture */
export const paving = () => surf('pave', 0.6, (n) => { const a = noise(n, 3, 4, 31), b = noise(n, 90, 2, 7), P = hex('#85827a'); return (i, x, y, o) => { const u = (x * 2) % 1, v = (y * 2) % 1, j = ss(0.009, 0.004, Math.min(u, v, 1 - u, 1 - v)), k = (0.93 + a[i] * 0.1 + b[i] * 0.05) * (1 - j * 0.35); for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = 0.5 + b[i] * 0.2 - j * 0.5; o[4] = 0.92; o[5] = 0; }; });
/** broken granite between the rails. 1.4 m a picture */
export const ballast = () => surf('ballast', 3.2, (n) => { const a = noise(n, 30, 2, 4), b = noise(n, 64, 2, 8), c = noise(n, 5, 4, 2), P = hex('#8a7f70'), D = hex('#6b5745'); return (i, _x, _y, o) => { const h = ss(0.3, 0.75, a[i]), k = 0.66 + h * 0.36 + b[i] * 0.2, w = ss(0.48, 0.8, c[i]) * 0.55; for (let q = 0; q < 3; q++) o[q] = (P[q] * (1 - w) + D[q] * w) * k; o[3] = h; o[4] = 0.96; o[5] = 0; }; });
/** fluted stainless side of a passenger car: seven ribs in 0.5 m a picture */
export const fluted = () => surf('flute', 2.6, (n) => { const a = noise(n, 5, 4, 9), P = hex('#a3abaf'); return (i, _x, y, o) => { const v = (y * 7) % 1, h = Math.sin(v * PI), k = 0.8 + h * 0.2 - ss(0.5, 0.85, a[i]) * 0.14; for (let q = 0; q < 3; q++) o[q] = P[q] * k; o[3] = h; o[4] = 0.34 + a[i] * 0.16; o[5] = 0.62; }; });
/** oxide-red steel with vertical ribs 40 cm apart, bleeding rust. 1.6 m a picture */
export const boxcar = () => surf('boxcar', 3.4, (n) => { const a = noise(n, 4, 6, 9), b = noise(n, 40, 3, 4), c = noise(n, 14, 4, 21), P = hex('#6b4034'), R = hex('#40281f'), L = hex('#8a614c'); return (i, x, _y, o) => { const u = (x * 4) % 1, rib = ss(0.1, 0.16, u) * ss(0.34, 0.28, u), r = ss(0.5, 0.72, a[i] * 0.6 + c[i] * 0.45), l = ss(0.55, 0.8, b[i]) * 0.35; for (let q = 0; q < 3; q++) o[q] = ((P[q] * (1 - l) + L[q] * l) * (1 - r) + R[q] * r) * (0.86 + rib * 0.16 + b[i] * 0.08); o[3] = rib * 0.8 + b[i] * 0.2; o[4] = 0.72 + r * 0.2; o[5] = 0.12; }; });

/* ---------- signs: one sheet, 2048 x 1024, cells of 512 x 128 (four across, eight down); wide ones span two ---------- */
type Sg = [col: number, row: number, span: number, tall: number, bg: string, fg: string, look: 'neon' | 'shop' | 'unit' | 'old', ...text: string[]];
const SIGNS: Record<string, Sg> = {
  nolan: [0, 0, 2, 2, '#16110e', '#ffb27a', 'neon', 'Nolan’s'], beer: [2, 0, 2, 1, '#22352c', '#e6d8b0', 'shop', 'Cold beer, hot food'], bella: [2, 1, 2, 1, '#7c2a22', '#f0e2c2', 'shop', 'Bella Pizza'],
  rest: [0, 2, 1, 1, '#0b0d0e', '#e8ebea', 'unit', 'This home is resting.', 'Please try again tomorrow.'], held: [1, 2, 1, 1, '#0b0d0e', '#e8ebea', 'unit', 'Train 0417 is held', 'Reason: not available'], away: [2, 2, 1, 1, '#0b0d0e', '#e8ebea', 'unit', 'You have been moved out', 'Your things are safe with us'], line0: [3, 2, 1, 1, '#d8d4c6', '#222725', 'old', 'Danger: trains', 'Do not stand on the line'],
  check: [0, 3, 1, 1, '#a8872f', '#1b1a16', 'old', 'Checkpoint', 'Residents: have your key ready'], closed: [1, 3, 1, 1, '#7c2a22', '#efe6d2', 'old', 'Road closed', 'Homes are not letting people in'], hut: [2, 3, 1, 1, '#2f4a3c', '#e6dcc0', 'old', 'Junction Signal Hut', 'No. 4'], menu: [3, 3, 1, 2, '#1d1f1e', '#e3ddcb', 'shop', 'Margherita  9', 'Four cheese  11', 'Diavola  12'],
  led: [0, 4, 2, 1, '#060707', '#ff9d2e', 'unit', 'Not in service. Do not wait.'], car: [2, 4, 1, 1, '#a3abaf', '#28333a', 'old', '0417'], tap: [0, 5, 1, 1, '#3b2a1d', '#dcc79a', 'shop', 'Quiz night Thursday'], stop: [1, 5, 1, 1, '#0b0d0e', '#ffb35c', 'unit', 'Junction Close', 'No services'], rust: [2, 5, 1, 1, '#74382a', '#cbb9a4', 'old', 'LDX 40417', 'Load limit 70 t'], crew: [3, 5, 1, 1, '#c98a2f', '#1b1a16', 'old', 'Track repair', 'Unit 12'],
  van: [0, 6, 1, 1, '#c9c9c2', '#7c2a22', 'old', 'Bella Pizza', 'We come to you'], harlow: [2, 6, 1, 1, '#2f4a3c', '#e8e4d6', 'old', 'Harlow  6'], next: [3, 6, 1, 1, '#0b0d0e', '#e8ebea', 'unit', 'Harlow is next.', 'You will like it.'], second: [0, 7, 1, 1, '#7c2a22', '#f0e2c2', 'shop', 'Our second shop'], freight: [1, 7, 1, 1, '#74382a', '#cbb9a4', 'old', 'LDX Freight 40417', 'Load limit 70 t'],
  street: [1, 6, 1, 1, '#2f4a3c', '#e8e4d6', 'old', 'Junction Close'],
};
export const signs = () => std('junsigns', () => { const m = paint(((x: CanvasRenderingContext2D) => {
  const r = rng(6), E = '"Saira Condensed",sans-serif'; x.fillStyle = '#111'; x.fillRect(0, 0, 2048, 1024);
  for (const [c, row, span, tall, bg, fg, look, ...L] of Object.values(SIGNS)) { const X = c * 512, Y = row * 128, W = span * 512, H = tall * 128; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = bg; x.fillRect(X, Y, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
    if (look === 'neon') { x.font = 'italic 700 190px Georgia, serif'; x.shadowColor = '#ff6a35'; x.shadowBlur = 42; x.strokeStyle = '#ff8a4e'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeText(L[0], X + W / 2, Y + 118, W - 120); x.shadowBlur = 14; x.strokeStyle = '#ffe2c4'; x.lineWidth = 4; x.strokeText(L[0], X + W / 2, Y + 118, W - 120); x.fillStyle = '#ff9a5e'; x.fillRect(X + 190, Y + 222, W - 380, 7); }
    else { if (look === 'shop') { x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(X + 9, Y + 9, W - 18, H - 18); } const big = L.length === 1; L.forEach((t, i) => { const s = big ? H * 0.6 : L.length > 2 ? H * 0.2 : i ? 34 : 54; x.font = `${look === 'shop' ? 700 : i ? 500 : 700} ${s}px ${E}`; x.globalAlpha = i && look === 'unit' ? 0.75 : 1; x.fillText(t, X + W / 2, Y + (big ? H * 0.54 : L.length > 2 ? H * (0.24 + i * 0.27) : i ? 96 : 45), W - 44); }); x.globalAlpha = 1; }
    if (look === 'old' || look === 'shop') for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(40,28,18,${r() * 0.22})`; x.fillRect(X + r() * W, Y + (r() < 0.5 ? r() * 12 : H - r() * 12), 2 + r() * 26, 1 + r() * 6); } x.restore(); }
}) as never, 2048, 1024) as T.MeshStandardMaterial; m.roughness = 0.6; return m; }) as Mat;
export const signsLit = () => std('junsignslit', () => new T.MeshBasicMaterial({ map: (signs() as T.MeshStandardMaterial).map, color: new T.Color(1.3, 1.3, 1.3), fog: false })) as Mat;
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
/** a brick chimney from y0 to y1 */
export const chimney = (p: Put, x: number, z: number, y0: number, y1: number, m: Mat, w = 0.9, d = 0.7) => p.add(m, uvBox(w, y1 - y0, d, 1.1), x, (y0 + y1) / 2, z).add(m, uvBox(w + 0.14, 0.18, d + 0.14, 1.1), x, y1 - 0.12, z).add(K.concrete(), bevel(w + 0.2, 0.08, d + 0.2, 0.02), x, y1, z).add(flat('#7a4b38', 0.9), cyl(0.12, 0.15, 0.4, 10), x, y1 + 0.22, z);
/** white picket fence along x of the piece, L long */
export function picket(p: Put, L: number, h = 0.95, m: Mat = white()) { const s = fine() ? 0.13 : 0.2, n = Math.max(2, Math.round(L / s)), v = [[-0.036, 0.05], [0.036, 0.05], [0.036, h - 0.06], [0, h], [-0.036, h - 0.06]] as const, g = new T.BufferGeometry(), a: number[] = [], w = s > 0.15 ? 1.35 : 1; const f = (z: number, q: number) => { for (const [i, j, k] of [[0, 1, 2], [0, 2, 4], [4, 2, 3]]) for (const e of q > 0 ? [i, j, k] : [i, k, j]) a.push(v[e][0] * w, v[e][1], z); }; f(0.035, 1); f(0.012, -1); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array((a.length / 3) * 2).fill(0.1), 2)); g.computeVertexNormals(); for (let i = 0; i < n; i++) p.add(m, g, -L / 2 + (i + 0.5) * (L / n), 0, 0); for (const y of [0.28, h - 0.28]) p.add(m, uvBox(L, 0.07, 0.03), 0, y, -0.005); for (let i = 0; i <= Math.max(1, Math.round(L / 2.2)); i++) p.add(m, bevel(0.1, h + 0.08, 0.1, 0.015), -L / 2 + (i * L) / Math.max(1, Math.round(L / 2.2)), (h + 0.08) / 2, -0.03); }
/** close-boarded wooden fence, h high */
export function boarded(p: Put, L: number, h = 1.8, m: Mat = plank()) { const n = Math.max(1, Math.round(L / 2.4)); p.add(m, uvBox(L, h - 0.1, 0.03, 0.9), 0, h / 2, 0); for (let i = 0; i <= n; i++) p.add(m, bevel(0.11, h + 0.1, 0.11, 0.02), -L / 2 + (i * L) / n, h / 2 + 0.05, -0.04); for (const y of [0.35, h - 0.35]) p.add(m, uvBox(L, 0.09, 0.05), 0, y, -0.04); p.add(m, bevel(L, 0.04, 0.12, 0.01), 0, h, -0.01); }
export const plank = () => boards('#8d6b48'), grey = () => boards('#77706a');
/** a run of anything along x, from one point of the ground to the next */
export const along = (b: B, p: readonly [number, number], q: readonly [number, number], f: (at: Put, L: number) => void) => f(at(b, (p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0])), Math.hypot(q[0] - p[0], q[1] - p[1]));

/** black plating: six-sided tiles lying on a face, thick near (0,0) and thinning out by R. The piece's y is the face's normal */
export function plates(p: { add: Put['add'] }, w: number, d: number, seed: number, dense: (x: number, z: number) => number, s = 0.085) {
  const r = rng(seed), k = fine() ? 1 : 1.5, S = s * k, m = flat('#14181b', 0.32, 0.65), m2 = flat('#20272b', 0.42, 0.55), lit = glow('#8fe4f2', 1.5) as Mat, top = new T.CylinderGeometry(S * 0.94, S, 0.03, 6, 1); let j = 0;
  for (let z = -d / 2; z < d / 2; z += S * 1.52, j++) for (let x = -w / 2 + (j & 1) * S * 0.88; x < w / 2; x += S * 1.76) { const q = dense(x, z), n = r(); if (n > q) continue; p.add(n < q * 0.35 ? m2 : m, top, x, 0.004 + r() * 0.03 * q, z, 0, HP / 3); if (r() < 0.035 * q) p.add(lit, new T.BoxGeometry(S * 1.7, 0.008, 0.014), x, 0.05, z, 0, Math.floor(r() * 3) * 1.047 + 0.52); }
}
