// Interior kit: furniture, fittings, windows, ceilings and plants in real sizes, all drawn in code.
// Every piece adds itself to a Batch at x, y, z with a turn. Its front faces +z before turning, and x, z is the middle of its footprint on the floor.
// Everything shares a few materials, so a hundred desks cost no more draws than one.
import * as T from 'three';
import { Q, Batch, cloth, earth, flatMetal, glow, hex, metal, mix, noise, poly, rbox, rng, ss, std, surface, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';

type Mat = T.Material; type Out = [number, number, number, number, number, number];
const PI = Math.PI, full = Q.level > 0;
const flat = (c: string, r = 0.55, m = 0) => flatMetal(c, r, m) as Mat;
const face = (key: string, bump: number, f: (n: number) => (i: number, x: number, y: number, o: Out) => void): Mat => std('kit' + key, () => new T.MeshStandardMaterial(surface(f(Q.tex), bump) as T.MeshStandardMaterialParameters)) as Mat;

/* ---------- surfaces: how many metres one picture covers is in each comment, `UV` is one over that ---------- */
export const UV = { carpet: 0.5, tile: 0.625, terrazzo: 0.5, flags: 0.4, brick: 1 / 0.9, stone: 0.5, wood: 1, paint: 0.5, ceiling: 1 / 2.4 };
/** 2 m: loop-pile carpet in half metre tiles, laid quarter-turned */
export const carpet = (col = '#5b6063') => face('carpet' + col, 1.1, (n) => { const c = noise(n, n >> 1, 1, 4), a = noise(n, 5, 4, 8), r = rng(5), tone = Array.from({ length: 16 }, r), P = hex(col); return (i, x, y, o) => { const u = x * 4, v = y * 4, id = (u | 0) + (v | 0) * 4, tn = ((u | 0) + (v | 0)) % 2, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), j = 1 - ss(0.004, 0.016, e), rib = Math.sin((tn ? x : y) * 6.283 * 64), k = 0.8 + tone[id] * 0.13 + c[i] * 0.24 + rib * 0.045 - ss(0.56, 0.8, a[i]) * 0.16; for (let q = 0; q < 3; q++) o[q] = P[q] * k * (1 - j * 0.4); o[3] = c[i] * 0.55 + rib * 0.18 - j * 0.6; o[4] = 0.97; o[5] = 0; }; });
/** 1.6 m: matt kitchen floor tiles, 40 cm */
export const floorTile = () => face('tile', 1.2, (n) => { const a = noise(n, 4, 5, 21), b = noise(n, 20, 4, 12), r = rng(4), tone = Array.from({ length: 16 }, r), P = hex('#a3a096'), D = hex('#5d584d'); return (i, x, y, o) => { const u = x * 4, v = y * 4, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), g = 1 - ss(0.008, 0.02, e), t = tone[(u | 0) + (v | 0) * 4], d = ss(0.5, 0.85, a[i]) * 0.3 + (1 - ss(0.02, 0.12, e)) * 0.14; for (let q = 0; q < 3; q++) o[q] = mix(P[q] * (0.88 + t * 0.14 + (b[i] - 0.5) * 0.14), D[q], Math.max(g * 0.85, d)); o[3] = 0.7 - g * 0.7 + b[i] * 0.08; o[4] = mix(0.42, 0.9, Math.max(g, d)) + b[i] * 0.1; o[5] = 0; }; });
/** 2 m: terrazzo in metre slabs with brass joints */
export const terrazzo = () => face('terrazzo', 0.35, (n) => { const a = noise(n, 4, 5, 33), c = noise(n, 64, 2, 7), d = noise(n, 64, 2, 71), P = hex('#9d9a92'), L = hex('#c6c1b4'), D = hex('#6a6a68'), B = hex('#8d7548'); return (i, x, y, o) => { const u = x * 2, v = y * 2, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), g = e < 0.005 ? 1 : 0, l = ss(0.6, 0.64, c[i]), k = ss(0.6, 0.64, d[i]) * (1 - l), w = ss(0.5, 0.8, a[i]); for (let q = 0; q < 3; q++) o[q] = mix(mix(mix(P[q], L[q], l * 0.75), D[q], k * 0.8) * (1 - w * 0.14), B[q], g * 0.8); o[3] = 0.5 - g * 0.3; o[4] = 0.36 + w * 0.3 + c[i] * 0.06; o[5] = g * 0.6; }; });
/** 2.5 m: garden flagstones in uneven courses, moss in the joints */
export const flags = () => face('flags', 2.2, (n) => { const a = noise(n, 4, 6, 12), b = noise(n, 24, 4, 3), c = noise(n, 96, 2, 9), r = rng(77), rows = [0, 0.2, 0.45, 0.64, 0.86, 1], cuts = rows.map(() => { const s = [r() * 0.12]; while (s[s.length - 1] < 0.74) s.push(s[s.length - 1] + 0.2 + r() * 0.16); return s; }), tone = Array.from({ length: 60 }, r), P = hex('#8f887b'), W = hex('#a69a85'), G = hex('#4d5236'); return (i, x, y, o) => { const wx = x + (b[i] - 0.5) * 0.012, wy = Math.min(0.9999, Math.max(0, y + (a[i] - 0.5) * 0.012)); let k = 0; while (k < 4 && wy >= rows[k + 1]) k++; const s = cuts[k]; let j = 0, e = Math.min(wy - rows[k], rows[k + 1] - wy); for (const q of s) { const f = Math.abs(((wx - q + 1.5) % 1) - 0.5); e = Math.min(e, f); if (wx >= q) j++; } const t = tone[k * 9 + (j % s.length)], g = 1 - ss(0.003, 0.012, e), moss = Math.max(g, ss(0.58, 0.75, a[i]) * (1 - ss(0.01, 0.07, e))) * 0.9; for (let q = 0; q < 3; q++) o[q] = mix(mix(P[q], W[q], t) * (0.84 + b[i] * 0.22 + (c[i] - 0.5) * 0.2), G[q] * (0.7 + c[i] * 0.6), moss); o[3] = (1 - g) * 0.7 + b[i] * 0.22 + c[i] * 0.1 + t * 0.1; o[4] = 0.88; o[5] = 0; }; });
/** 0.9 m: weathered brick, four long and twelve high */
export const brick = () => face('brick', 2, (n) => { const a = noise(n, 3, 5, 14), b = noise(n, 40, 3, 3), r = rng(31), tone = Array.from({ length: 48 }, r), P = hex('#8b6f5d'), W = hex('#6d5449'), L = hex('#a48d78'), J = hex('#908a7e'); return (i, x, y, o) => { const v = y * 12, row = v | 0, u = (x * 4 + (row % 2) * 0.5) % 4, e = Math.min((u % 1) * 0.225, (1 - (u % 1)) * 0.225, (v % 1) * 0.075, (1 - (v % 1)) * 0.075), g = 1 - ss(0.003, 0.0065, e + (b[i] - 0.5) * 0.003), t = tone[(u | 0) + row * 4], s = ss(0.5, 0.8, a[i]); for (let q = 0; q < 3; q++) o[q] = mix(mix(P[q], t > 0.5 ? L[q] : W[q], Math.abs(t - 0.5) * 1.6) * (0.85 + b[i] * 0.3), J[q] * (0.8 + b[i] * 0.3), g) * (1 - s * 0.2); o[3] = (1 - g) * 0.7 + b[i] * 0.3; o[4] = 0.93; o[5] = 0; }; });
/** 2 m: honed limestone, faint beds and rain streaks */
export const stone = () => face('stone', 0.7, (n) => { const a = noise(n, 4, 6, 41), b = noise(n, 14, 5, 13), c = noise(n, 128, 1, 29), P = hex('#aaa08c'), D = hex('#7d7564'); return (i, x, y, o) => { const bed = Math.sin((y * 9 + a[i] * 1.6) * 6.283) * 0.5 + 0.5, s = ss(0.45, 0.85, a[i]) * 0.45 + bed * 0.1; for (let q = 0; q < 3; q++) o[q] = mix(P[q], D[q], s) * (0.9 + b[i] * 0.14) + (c[i] - 0.5) * 24; o[3] = b[i] * 0.4 + c[i] * 0.4 + bed * 0.08; o[4] = 0.88; o[5] = 0; }; });
/** 1 m: veneer with the grain running up the picture */
export const wood = (col = '#94714d', dark = '#5e4128') => face('wood' + col, 0.5, (n) => { const a = noise(n, 3, 4, 52), b = noise(n, 6, 3, 18), P = hex(col), D = hex(dark), g = noise(n, n >> 2, 1, 5); return (i, x, y, o) => { const row = ((y * n) | 0) >> 5, ring = Math.abs(((x * 7 + a[i] * 2.6) % 1) - 0.5) * 2, fine = g[((x * n) | 0) + ((row * 7) % n) * n], k = ss(0.2, 0.95, ring) * 0.5 + (fine - 0.5) * 0.55 + (b[i] - 0.5) * 0.3; for (let q = 0; q < 3; q++) o[q] = mix(P[q], D[q], Math.max(0, Math.min(1, k + 0.12))); o[3] = 0.5 - k * 0.3; o[4] = 0.5 + k * 0.16; o[5] = 0; }; });
/** 2 m: rolled wall paint, rubbed and marked where people were */
export const paintwork = (col = '#b9b7ae') => face('paint' + col, 0.35, (n) => { const a = noise(n, 3, 6, 37), b = noise(n, 128, 1, 6), c = noise(n, 9, 5, 88), P = hex(col); return (i, x, y, o) => { const s = ss(0.52, 0.85, a[i]) * 0.12 + ss(0.66, 0.8, c[i]) * 0.09; for (let q = 0; q < 3; q++) o[q] = P[q] * (1 - s * (q === 2 ? 1.25 : 1)) + (b[i] - 0.5) * 7; o[3] = b[i] * 0.7; o[4] = 0.72 + b[i] * 0.14; o[5] = 0; }; });
/** 2.4 m: a 60 cm mineral-fibre ceiling, grid and all */
export const ceilingTile = () => face('ceiling', 1.3, (n) => { const a = noise(n, 5, 5, 44), c = noise(n, n >> 2, 2, 5), r = rng(9), tone = Array.from({ length: 16 }, r), P = hex('#c3c1b8'), S = hex('#8a744f'); return (i, x, y, o) => { const u = x * 4, v = y * 4, id = (u | 0) + (v | 0) * 4, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), bar = 1 - ss(0.016, 0.022, e), gap = ss(0.016, 0.022, e) * (1 - ss(0.03, 0.04, e)), h = c[i] > 0.68 ? 1 : 0, wet = id === 6 ? 1 - ss(0.2, 0.42, Math.hypot((u % 1) - 0.45, (v % 1) - 0.55) + (a[i] - 0.5) * 0.6) : 0, rim = wet > 0.05 && wet < 0.6 ? 0.3 : 0; for (let q = 0; q < 3; q++) o[q] = bar ? 206 - q * 3 : mix(P[q] * (0.92 + tone[id] * 0.1), S[q], wet * 0.4 + rim) * (1 - h * 0.26) * (1 - gap * 0.55); o[3] = bar * 0.8 + (1 - bar) * 0.45 - h * 0.35 - gap * 0.4; o[4] = 0.93; o[5] = 0; }; });

/* ---------- plain materials ---------- */
export const M = {
  dark: () => flat('#25292b', 0.55), black: () => flat('#131516', 0.45), white: () => flat('#c9c9c3', 0.5), cream: () => flat('#b5b0a2', 0.6), grey: () => flat('#7e8486', 0.55), lam: () => flat('#bdbab0', 0.42), steel: () => flat('#90979a', 0.32, 0.75), chrome: () => flat('#b7bcbe', 0.18, 0.95), iron: () => flat('#23272a', 0.5, 0.45), brass: () => flat('#8f7443', 0.35, 0.8), paper: () => flat('#dad8cf', 0.9), card: () => flat('#8f7450', 0.92), tape: () => flat('#a99263', 0.6), red: () => flat('#8e2f25', 0.45), blue: () => flat('#33505e', 0.6), seat: () => cloth('#343b40') as Mat, tweed: () => cloth('#5e6660') as Mat, leather: () => poly('#4a3527', 0.48) as Mat, soil: () => earth('dirt') as Mat, slab: () => earth('concrete') as Mat, clay: () => poly('#7b5342', 0.8) as Mat, tin: () => metal('#8d9496', 0.05) as Mat, lamp: () => glow('#dfeaf2', 1.7) as Mat, led: () => glow('#63d6e6', 2) as Mat, amber: () => glow('#ff9d45', 1.8) as Mat,
  glass: () => std('kitglass', () => new T.MeshStandardMaterial({ color: '#a9c6c8', transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0.3, depthWrite: false, side: T.DoubleSide, forceSinglePass: true })) as Mat,
};

/* ---------- shapes ---------- */
/** a box with its edges taken off and soft light over them: 44 triangles. `s` is pictures per metre */
export function cb(w: number, h: number, d: number, c = 0.008, s = 1): T.BufferGeometry {
  if (Math.min(w, h, d) < c * 2.5 || (!full && Math.max(w, h, d) < 0.35)) return uvBox(w, h, d, s);
  const X = w / 2, Y = h / 2, Z = d / 2, p: number[] = [], n: number[] = [], u: number[] = [];
  const V = (ax: number, i: number, j: number, k: number) => ({ v: [i * (ax === 0 ? X : X - c), j * (ax === 1 ? Y : Y - c), k * (ax === 2 ? Z : Z - c)], n: [ax === 0 ? i : 0, ax === 1 ? j : 0, ax === 2 ? k : 0] });
  type P = ReturnType<typeof V>; const tri = (a: P, b: P, e: P) => { const A = a.v, B = b.v, C = e.v, cx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), cy = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), cz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), out = cx * (A[0] + B[0] + C[0]) + cy * (A[1] + B[1] + C[1]) + cz * (A[2] + B[2] + C[2]) > 0, ax = Math.abs(cx) > Math.abs(cy) && Math.abs(cx) > Math.abs(cz) ? 0 : Math.abs(cy) >= Math.abs(cz) ? 1 : 2; for (const q of out ? [a, b, e] : [a, e, b]) { p.push(...q.v); n.push(...q.n); u.push((ax === 0 ? q.v[2] + Z : q.v[0] + X) * s, (ax === 1 ? q.v[2] + Z : q.v[1] + Y) * s); } };
  const quad = (a: P, b: P, e: P, f: P) => { tri(a, b, e); tri(a, e, f); }, I = [-1, 1];
  for (const q of I) { quad(V(0, q, -1, -1), V(0, q, 1, -1), V(0, q, 1, 1), V(0, q, -1, 1)); quad(V(1, -1, q, -1), V(1, 1, q, -1), V(1, 1, q, 1), V(1, -1, q, 1)); quad(V(2, -1, -1, q), V(2, 1, -1, q), V(2, 1, 1, q), V(2, -1, 1, q));
    for (const r of I) { quad(V(0, q, r, -1), V(0, q, r, 1), V(1, q, r, 1), V(1, q, r, -1)); quad(V(0, q, -1, r), V(0, q, 1, r), V(2, q, 1, r), V(2, q, -1, r)); quad(V(1, -1, q, r), V(1, 1, q, r), V(2, 1, q, r), V(2, -1, q, r)); for (const t of I) tri(V(0, q, r, t), V(1, q, r, t), V(2, q, r, t)); } }
  return shape(p, n, u);
}
const shape = (p: number[], n: number[] | null, u: number[] | null) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u ?? new Array((p.length / 3) * 2).fill(0), 2)); if (n) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); else g.computeVertexNormals(); return g; };
/** a round bar through some points */
export const tube = (pts: number[][], r: number, seg = 10, sides = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), full ? seg : Math.max(3, seg >> 1), r, full ? sides : Math.max(4, sides - 2));
/** a turned shape: [radius, height] from the bottom up */
export const turned = (pts: number[][], n = 14) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), full ? n : Math.max(7, n >> 1));
const soft = (w: number, h: number, d: number, r = 0.04) => rbox(w, h, d, r, full ? 2 : 1) as T.BufferGeometry;
const rod = (r: number, l: number, n = 8, r2 = r) => cyl(r, r2, l, full ? n : Math.max(5, n >> 1)) as unknown as T.BufferGeometry;
export type Put = ReturnType<typeof at>;

/* ---------- pictures: one sheet for everything printed, one for everything lit ---------- */
const board = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
/** cells of the printed sheet, eight across. Use with `print` */
export const PRINT = { page: 0, form: 1, chart: 2, memo: 3, keys: 4, poster1: 5, poster2: 6, poster3: 7, spines: 8, spines2: 9, map: 10, calendar: 11, label: 12, fire: 13, clock: 14, art1: 16, art2: 17, rota: 18, note: 19, snacks: 20, vent: 21, snacks2: 22, grille: 23, directory: 24, exit: 25, lab: 26, conference: 27, admin: 28, pantry: 29, mail: 30, warn: 31, mujin: 32, parking: 33 };
const words = (g: CanvasRenderingContext2D, r: () => number, x: number, y: number, w: number, n: number, gap = 7, c = 'rgba(40,44,48,.75)') => { g.fillStyle = c; for (let i = 0; i < n; i++) { let X = x; const end = x + w * (i % 5 === 4 ? 0.5 : 0.88 + r() * 0.12); while (X < end) { const l = 3 + r() * 12; g.fillRect(X, y + i * gap, Math.min(l, end - X), 2); X += l + 2.5; } } };
const say = (g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, c: string, w = 112, weight = 700, al: CanvasTextAlign = 'left') => { g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.font = `${weight} ${size}px "Saira Condensed",sans-serif`; g.fillText(t, x, y, w); g.textAlign = 'left'; };
export const printed = () => std('kitprint', () => new T.MeshStandardMaterial({ roughness: 0.82, map: board(1024, 1024, (g) => {
  g.fillStyle = '#c9c7bd'; g.fillRect(0, 0, 1024, 1024); const r = rng(11);
  const cell = (n: number, bg: string, f: () => void) => { g.save(); g.translate((n % 8) * 128, Math.floor(n / 8) * 128); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 128, 128); f(); g.restore(); }, mid = (t: string, y: number, s: number, c: string, k = 700) => say(g, t, 64, y, s, c, 112, k, 'center');
  cell(0, '#dcdad1', () => { words(g, r, 16, 14, 60, 2, 8, 'rgba(20,24,28,.9)'); words(g, r, 16, 36, 96, 12); });
  cell(1, '#dcdad1', () => { say(g, 'LEAVE REQUEST', 12, 14, 13, '#23292d'); for (let i = 0; i < 7; i++) { g.strokeStyle = '#7d8286'; g.strokeRect(12.5, 26.5 + i * 13, 104, 13); } words(g, r, 16, 32, 80, 6, 13); say(g, 'DENIED', 38, 78, 24, 'rgba(150,40,30,.75)'); });
  cell(2, '#dedcd4', () => { say(g, 'OUTPUT PER HEAD', 12, 14, 12, '#23292d'); for (let i = 0; i < 8; i++) { g.fillStyle = i > 5 ? '#8a4034' : '#50727c'; g.fillRect(14 + i * 13, 110 - i * i * 1.45 - 6, 9, i * i * 1.45 + 6); } });
  cell(3, '#d8d3bd', () => { say(g, 'MEMO', 12, 16, 18, '#23292d'); words(g, r, 14, 32, 98, 11, 8); });
  cell(4, '#1f2223', () => { for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) { g.fillStyle = j === 4 && i > 3 && i < 10 ? '#34393b' : (i + j) % 9 ? '#383d40' : '#46565a'; g.fillRect(4 + i * 8.1, 6 + j * 24, j === 4 && i > 3 && i < 9 ? 8.1 : 6.9, 21); } });
  cell(5, '#0b0d0e', () => { mid('YOUR BEST WORK', 40, 19, '#e6e8e8'); mid('IS BEHIND YOU', 62, 19, '#e6e8e8'); mid('Unit 14 will continue.', 96, 13, '#aeb4b5', 500); });
  cell(6, '#b8ad92', () => { g.fillStyle = '#5d4a3a'; g.beginPath(); g.arc(64, 46, 26, 0, 7); g.fill(); g.fillStyle = '#b8ad92'; g.fillRect(48, 40, 32, 5); mid('EMPLOYEE OF', 86, 15, '#31302b', 600); mid('THE MONTH: UNIT 14', 104, 15, '#31302b'); });
  cell(7, '#0b0d0e', () => { mid('REPLACED,', 40, 26, '#e6e8e8'); mid('NOT RETIRED', 68, 26, '#e6e8e8'); mid('Unit 14. Please carry on.', 100, 13, '#aeb4b5', 500); });
  for (const [n, set] of [[8, ['#39474d', '#5e4a3b', '#6b6a62', '#2f3b34', '#7a3c31']], [9, ['#a7a498', '#50606a', '#8a8576', '#3a3f44']]] as [number, string[]][]) cell(n, '#17191a', () => { let x = 1; while (x < 126) { const w = 8 + r() * 9; g.fillStyle = set[Math.floor(r() * set.length)]; const t = r() * 14; g.fillRect(x, t, w, 128); g.fillStyle = 'rgba(225,220,205,.8)'; g.fillRect(x + 2, t + 22, w - 4, 22); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 1.5, t, 1.5, 128); x += w + 0.6; } });
  cell(10, '#d5d2c5', () => { say(g, 'YOU ARE HERE', 12, 12, 11, '#8a2f25'); g.strokeStyle = '#39424a'; g.lineWidth = 2; for (const q of [[10, 26, 26, 26], [10, 62, 26, 40], [92, 26, 26, 26], [92, 62, 26, 40], [46, 34, 36, 22], [46, 66, 36, 22]]) g.strokeRect(q[0], q[1], q[2], q[3]); g.fillStyle = '#8a2f25'; g.fillRect(38, 58, 5, 5); });
  cell(11, '#dad7cc', () => { g.fillStyle = '#7a3c31'; g.fillRect(0, 0, 128, 26); mid('MARCH', 14, 17, '#e4dfce'); g.strokeStyle = '#a09c90'; for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) { g.strokeRect(5.5 + i * 17, 33.5 + j * 18, 17, 18); if (j * 7 + i < 17) { g.strokeStyle = '#6d3a30'; g.beginPath(); g.moveTo(9 + i * 17, 37 + j * 18); g.lineTo(18 + i * 17, 48 + j * 18); g.stroke(); g.strokeStyle = '#a09c90'; } } });
  cell(12, '#cfc9b6', () => { words(g, r, 14, 24, 60, 2, 10, 'rgba(20,24,28,.9)'); say(g, 'RECORDS 04', 14, 60, 22, '#25292b'); for (let i = 0; i < 26; i++) { g.fillStyle = '#25292b'; g.fillRect(14 + i * 3.6, 82, 1 + r() * 2, 26); } });
  cell(13, '#7c2a21', () => { mid('FIRE', 30, 28, '#e6ddca'); mid('POINT', 58, 28, '#e6ddca'); words(g, r, 20, 82, 88, 4, 9, 'rgba(230,221,202,.75)'); });
  cell(14, '#dedcd2', () => { g.fillStyle = '#25292b'; for (let i = 0; i < 12; i++) { g.save(); g.translate(64, 64); g.rotate((i / 12) * 6.283); g.fillRect(-2, -58, 4, i % 3 ? 7 : 13); g.restore(); } g.save(); g.translate(64, 64); g.rotate(2.62); g.fillRect(-3, -32, 6, 36); g.restore(); g.fillRect(62, 18, 4, 50); });
  cell(16, '#8f8874', () => { for (let i = 0; i < 9; i++) { g.fillStyle = ['#4c5a57', '#a9977a', '#6b4b3a', '#c0b69c'][i % 4]; g.fillRect(r() * 90, r() * 90, 20 + r() * 60, 12 + r() * 50); } });
  cell(17, '#5d6a6c', () => { for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(${190 - i * 18},${180 - i * 16},${150 - i * 10},.9)`; g.beginPath(); g.moveTo(0, 50 + i * 12); for (let x = 0; x <= 128; x += 8) g.lineTo(x, 50 + i * 12 + Math.sin(x * 0.05 + i * 1.7) * 9); g.lineTo(128, 128); g.lineTo(0, 128); g.fill(); } });
  cell(18, '#d9d7cd', () => { say(g, 'CLEANING ROTA', 12, 13, 13, '#23292d'); for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { g.strokeStyle = '#8a8f92'; g.strokeRect(10.5 + i * 18, 25.5 + j * 12, 18, 12); if (r() < 0.6) { g.fillStyle = '#4e7480'; g.fillRect(14 + i * 18, 29 + j * 12, 10, 4); } } });
  cell(19, '#c9b765', () => words(g, r, 16, 28, 92, 6, 13));
  for (const n of [20, 22]) cell(n, '#1a1c1d', () => { for (let i = 0; i < 6; i++) { g.fillStyle = ['#8b4a35', '#66713f', '#48606c', '#a68b4a', '#7d7a72', '#5b3f55'][(i * 5 + n) % 6]; g.fillRect(4 + i * 21, 18, 17, 96); g.fillStyle = 'rgba(235,228,210,.75)'; g.fillRect(6 + i * 21, 40, 13, 16); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(4 + i * 21, 108, 17, 6); } g.fillStyle = '#6d7274'; g.fillRect(0, 116, 128, 4); });
  cell(21, '#8b8f8f', () => { for (let i = 0; i < 12; i++) { g.fillStyle = '#25292a'; g.fillRect(8, 8 + i * 9.6, 112, 5); g.fillStyle = '#b3b7b6'; g.fillRect(8, 13 + i * 9.6, 112, 1.5); } });
  cell(23, '#3a3f41', () => { g.fillStyle = '#101213'; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(4 + i * 8 + (j % 2) * 4, 4 + j * 8, 2.7, 0, 7); g.fill(); } });
  cell(24, '#263235', () => { say(g, 'LEVEL 9', 12, 18, 22, '#d9d0b8'); ['Tech Lab', 'Sky Bridge', 'Gardens', 'Conference', 'Admin', 'Pantry'].forEach((t, i) => { say(g, t, 12, 42 + i * 14, 13, '#c5c6be', 90, 500); say(g, i % 2 ? '>' : '<', 108, 42 + i * 14, 13, '#c9a35a'); }); });
  cell(25, '#2e6a4b', () => mid('EXIT', 66, 56, '#e4efe4'));
  ['TECH LAB', 'CONFERENCE', 'ADMIN', 'PANTRY'].forEach((t, i) => cell(26 + i, '#4b4a42', () => { mid(t, 50, 27, '#d9d3c0'); mid(['Badge required', 'In session since March', 'Closed 5 pm', 'Take five. Only five.'][i], 82, 14, '#a3a89f', 500); }));
  cell(30, '#d6cfbb', () => { g.strokeStyle = '#8d8674'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 60); g.lineTo(128, 0); g.stroke(); words(g, r, 40, 84, 50, 3, 9); });
  cell(31, '#0b0d0e', () => { mid('NO ENTRY', 38, 28, '#e6e8e8'); mid('Work continues without you.', 70, 14, '#c6cbcc', 500); mid('Unit 14', 98, 13, '#aeb4b5', 500); });
  cell(32, '#c4a583', () => { g.fillStyle = '#7a4a38'; g.beginPath(); g.arc(86, 40, 22, 0, 7); g.fill(); g.fillStyle = '#5f5a4c'; g.beginPath(); g.moveTo(0, 96); g.lineTo(50, 58); g.lineTo(76, 82); g.lineTo(128, 66); g.lineTo(128, 128); g.lineTo(0, 128); g.fill(); g.fillStyle = '#d9cbb0'; g.fillRect(0, 90, 128, 9); say(g, 'MUJIN AUTO-RAIL', 10, 110, 17, '#e2d6bd', 108); say(g, 'Home before dark', 10, 14, 13, '#5c3b2d', 100, 600); });
  cell(33, '#d3cbb2', () => { say(g, 'STAFF PARKING', 12, 18, 17, '#3a322a'); say(g, 'Mayday Raceway, Gate 3', 12, 42, 13, '#3a322a', 106, 600); say(g, 'Shuttle leaves on the hour', 12, 58, 12, '#5a5044', 106, 500); words(g, r, 14, 78, 96, 4, 9); });
}) })) as Mat;
const pane = (n: number, w: number, h: number, cols: number, rows: number) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, ((n % cols) + 0.02 + u.getX(i) * 0.96) / cols, 1 - (Math.floor(n / cols) + 0.02 + (1 - u.getY(i)) * 0.96) / rows); return g; };
export const print = (n: number, w: number, h: number) => pane(n, w, h, 8, 8);
/** lit screens, four across: what the machines are still working on */
export const screens = () => std('kitscreens', () => new T.MeshBasicMaterial({ map: board(1024, 512, (g) => { const r = rng(6); for (let n = 0; n < 8; n++) { g.save(); g.translate((n % 4) * 256, Math.floor(n / 4) * 256); const pale = n % 3 === 1 && n < 7; g.fillStyle = n === 7 ? '#04070a' : pale ? '#aab3b4' : '#0c1c22'; g.fillRect(0, 0, 256, 256); const ink = pale ? '#27343a' : '#9ccbd4', dim = pale ? '#67797f' : '#2f6470'; if (n < 7) { g.fillStyle = pale ? '#55707a' : '#12333c'; g.fillRect(0, 0, 256, 22); }
  if (n === 0 || n === 5) { say(g, 'HEADCOUNT', 12, 48, 26, ink, 230); say(g, '0', 12, 104, 76, n ? '#d39a55' : ink, 200); for (let i = 0; i < 9; i++) { g.fillStyle = dim; const h = 10 + i * i * 1.5; g.fillRect(96 + i * 17, 236 - h, 12, h); } words(g, r, 12, 150, 70, 9, 9, dim); }
  if (n === 1 || n === 4) for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? 'rgba(40,70,80,.12)' : 'transparent'; g.fillRect(0, 28 + i * 19, 256, 19); words(g, r, 10, 36 + i * 19, 60, 1, 9, ink); words(g, r, 90, 36 + i * 19, 150, 1, 9, dim); }
  if (n === 2) { say(g, 'TIMESHEETS', 12, 44, 22, ink, 230); say(g, 'EVERYONE IS LATE', 12, 68, 16, '#d39a55', 230); for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) { g.fillStyle = r() < 0.3 ? '#6d3a30' : dim; g.globalAlpha = 0.4 + r() * 0.6; g.fillRect(12 + i * 19.6, 88 + j * 17, 16, 13); } }
  if (n === 3) for (let i = 0; i < 25; i++) words(g, r, 10 + (i % 4) * 12, 32 + i * 8.8, 60 + r() * 120, 1, 9, i % 6 ? dim : ink);
  if (n === 6) { say(g, 'QUARTERLY REVIEW', 12, 46, 24, ink, 230); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 24; i++) g.lineTo(14 + i * 10, 220 - i * i * 0.27 - r() * 14); g.stroke(); words(g, r, 14, 70, 90, 5, 9, dim); }
  if (n === 7) say(g, 'NO SIGNAL', 128, 128, 22, '#365059', 220, 600, 'center'); g.restore(); } }) })) as Mat;
export const screen = (n: number, w: number, h: number) => pane(n % 8, w, h, 4, 2);

/* ---------- soft dirt and soft light: painted sheets that lie just off a surface ---------- */
const sheet = (f: (q: number, u: number, v: number, i: number, x: number, y: number) => [number, number, number, number]) => board(256, 256, (g) => { const im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) im.data.set(f((x > 127 ? 1 : 0) + (y > 127 ? 2 : 0), (x % 128) / 127, (y % 128) / 127, y * 256 + x, x, y), (y * 256 + x) * 4); g.putImageData(im, 0, 0); });
/** cells of the grime sheet, 2 x 2. `edge` is darkest along its top */
export const DIRT = { blob: 0, edge: 1, stain: 2, scuff: 3 };
export const grime = () => std('kitgrime', () => { const a = noise(256, 6, 5, 3), c = noise(256, 32, 3, 9); return new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, map: sheet((q, u, v, i, x, y) => { const R = Math.hypot(u - 0.5, v - 0.5) * 2, k = q === 0 ? ss(1, 0.2, R) * 0.72 : q === 1 ? (1 - v) ** 2.2 * 0.6 : q === 2 ? ss(0.95, 0.3, R + (a[i] - 0.5) * 1.3) * ss(1, 0.85, R) * 0.5 : ss(0.55, 0.75, c[y * 256 + (x >> 3)]) * ss(1, 0.4, R) * 0.4; return q === 2 ? [38, 29, 18, k * 255] : [12, 13, 14, k * 255]; }) }); }) as Mat;
/** cells of the light sheet: a lamp's pool, a wash that fades down, a window's bright patch with its bars, a plain soft square */
export const LIGHT = { pool: 0, wash: 1, window: 2, soft: 3 };
export const shine = (c = '#dcecf5', k = 0.2) => std('kitshine' + c + k, () => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, color: new T.Color(c).multiplyScalar(k), polygonOffset: true, polygonOffsetFactor: -4, map: sheet((q, u, v) => { const R = Math.hypot(u - 0.5, v - 0.5) * 2, e = Math.min(u, 1 - u, v, 1 - v), k = (q === 0 ? ss(1, 0, R) ** 1.4 : q === 1 ? (1 - v) ** 1.6 * Math.sin(u * PI) ** 0.7 : q === 2 ? ss(0.03, 0.1, e) * ss(0.012, 0.035, Math.abs(u - 0.5)) * (0.72 + 0.28 * Math.sin(v * 60)) : ss(0, 0.3, e)) * 255; return [k, k, k, 255]; }) })) as Mat;
/** a sheet lying on the floor at height `y`, or hung on a wall facing `turn` */
export const lay = (b: Batch, m: Mat, cell: number, x: number, z: number, w: number, d: number, turn = 0, y = 0.012) => b.add(m, pane(cell, w, d, 2, 2), x, y, z, -PI / 2, turn, 0);
export const hang = (b: Batch, m: Mat, cell: number, x: number, y: number, z: number, w: number, h: number, turn = 0) => b.add(m, pane(cell, w, h, 2, 2), x, y, z, 0, turn, 0);
/** shadow gathered under something standing on the floor */
export const contact = (b: Batch, x: number, z: number, w: number, d: number, turn = 0, y = 0) => lay(b, grime(), DIRT.blob, x, z, w * 1.5 + 0.15, d * 1.5 + 0.15, turn, y + 0.012);

/* ---------- small things ---------- */
/** A4 sheets lying about */
export function papers(b: Batch, x: number, y: number, z: number, n: number, spread: number, r: () => number) { for (let i = 0; i < n; i++) b.add(printed(), print([0, 1, 2, 3, 0][Math.floor(r() * 5)], 0.21, 0.297), x + (r() - 0.5) * spread, y + 0.004 + i * 0.0012, z + (r() - 0.5) * spread, -PI / 2, r() * 6.28, 0); }
/** a squared-up pile of paper, `h` high */
export const stack = (p: Put, x: number, y: number, z: number, h = 0.05, turn = 0) => p.add(M.paper(), uvBox(0.21, h, 0.297), x, y + h / 2, z, 0, turn).add(printed(), print(h > 0.04 ? 0 : 2, 0.206, 0.29), x, y + h + 0.001, z, -PI / 2, turn);
export const mug = (p: Put, x: number, y: number, z: number, m = M.cream()) => p.add(m, rod(0.04, 0.095, 10, 0.035), x, y + 0.048, z).add(M.black(), rod(0.034, 0.004, 8), x, y + 0.094, z).add(m, new T.TorusGeometry(0.026, 0.007, 4, 8), x + 0.045, y + 0.05, z);
/** cardboard box, taped, with a label */
export function box(b: Batch, x: number, y: number, z: number, a: number, w = 0.42, h = 0.3, d = 0.34, open = false) { const p = at(b, x, y, z, a); p.add(M.card(), cb(w, h, d, 0.006), 0, h / 2, 0).add(printed(), print(PRINT.label, 0.14, 0.12), 0, h * 0.55, d / 2 + 0.002); if (open) p.add(M.black(), uvBox(w - 0.03, 0.004, d - 0.03), 0, h + 0.001, 0).add(M.card(), uvBox(w, 0.005, 0.15), 0, h + 0.03, d / 2 + 0.05, 0.6).add(M.card(), uvBox(w, 0.005, 0.15), 0, h + 0.03, -d / 2 - 0.05, -0.6); else p.add(M.tape(), uvBox(0.05, 0.003, d + 0.003), 0, h, 0); }
/** round bin, 30 cm across and 60 high */
export function bin(b: Batch, x: number, y: number, z: number, m = M.grey()) { at(b, x, y, z).add(m, turned([[0.12, 0], [0.13, 0.01], [0.145, 0.52], [0.15, 0.54]], 16)).add(M.dark(), turned([[0.15, 0.54], [0.152, 0.56], [0.11, 0.6], [0, 0.61]], 16)); contact(b, x, z, 0.3, 0.3, 0, y); }
/** a lead trailing along the floor through some points */
export const cable = (b: Batch, pts: number[][], r = 0.008, m = M.black()) => b.add(m, tube(pts, r, pts.length * 5, 5));
/** a 62 cm monitor on its stand. `n` picks what it shows */
export function monitor(p: Put, x: number, y: number, z: number, n: number, turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn), q = (m: Mat, g: T.BufferGeometry, X: number, Y: number, Z: number, rx = 0) => p.add(m, g, x + X * c + Z * s, y + Y, z - X * s + Z * c, rx, turn);
  q(M.black(), cb(0.62, 0.37, 0.028, 0.006), 0, 0.33, 0); q(screens(), screen(n, 0.596, 0.336), 0, 0.336, 0.0155); q(M.dark(), cb(0.3, 0.2, 0.03, 0.008), 0, 0.33, -0.027); q(M.steel(), uvBox(0.05, 0.24, 0.018), 0, 0.15, -0.05, 0.08); q(M.steel(), cb(0.24, 0.012, 0.18, 0.004), 0, 0.006, -0.03);
}

/* ---------- desks and seats ---------- */
/** where the monitors stand on a desk this wide, measured along it. A layout can give them collision from this */
export const MONITORS = (w: number) => (w > 2.5 ? [-0.72, 0, 0.88] : w > 2.1 ? [-0.55, 0.12] : [-0.2]);
/** office desk 74 high, `w` x `d`: steel frame, drawers, screens, everything that collects on one. The sitter is on the +z side */
export function desk(b: Batch, x: number, y: number, z: number, a: number, o: { w: number; d: number; n?: number; top?: Mat }) {
  const p = at(b, x, y, z, a), { w, d } = o, H = 0.74, n = o.n ?? 1, r = rng(n * 131 + 7), side = n % 2 ? 1 : -1, f = M.dark();
  p.add(o.top ?? M.lam(), cb(w, 0.028, d, 0.006), 0, H - 0.014, 0).add(f, uvBox(w - 0.02, 0.006, d - 0.02), 0, H - 0.031, 0);
  for (const e of [-1, 1]) p.add(f, cb(0.05, H - 0.06, 0.07, 0.006), e * (w / 2 - 0.09), (H - 0.03) / 2, -0.05).add(f, cb(0.055, 0.03, d - 0.08, 0.006), e * (w / 2 - 0.09), 0.015, 0).add(f, uvBox(0.04, 0.035, d - 0.12), e * (w / 2 - 0.09), H - 0.05, 0);
  p.add(f, uvBox(w - 0.2, 0.04, 0.03), 0, H - 0.055, -d / 2 + 0.12).add(M.grey(), cb(w - 0.24, 0.34, 0.016, 0.004), 0, H - 0.27, -d / 2 + 0.06).add(f, uvBox(w * 0.6, 0.05, 0.1), 0, H - 0.1, -d / 2 + 0.2);
  // drawers on castors
  const dx = side * (w / 2 - 0.36); p.add(M.grey(), cb(0.42, 0.56, 0.56, 0.008), dx, 0.33, 0.04).add(M.black(), uvBox(0.36, 0.05, 0.48), dx, 0.025, 0.04); for (const [Y, h] of [[0.54, 0.13], [0.395, 0.13], [0.19, 0.25]]) p.add(M.white(), cb(0.4, h, 0.02, 0.005), dx, Y, 0.325).add(M.steel(), uvBox(0.13, 0.012, 0.02), dx, Y + h / 2 - 0.035, 0.343);
  const ms = MONITORS(w), kx = ms.length > 1 ? (ms[0] + ms[1]) / 2 : ms[0]; ms.forEach((m, i) => monitor(p, m, H, -d * 0.2, n * 3 + i, ms.length > 1 && i !== 1 ? (m < 0 ? 0.24 : -0.24) : 0));
  p.add(M.black(), cb(0.45, 0.018, 0.15, 0.005), kx, H + 0.009, d * 0.2).add(printed(), print(PRINT.keys, 0.43, 0.13), kx, H + 0.0185, d * 0.2, -PI / 2).add(M.black(), uvBox(0.22, 0.003, 0.19), kx + 0.38, H + 0.002, d * 0.2).add(f, soft(0.06, 0.03, 0.1, 0.014), kx + 0.38, H + 0.016, d * 0.2);
  const free = -side * (w / 2 - 0.32); stack(p, free, H, -d * 0.12, 0.02 + r() * 0.09, r() - 0.5); mug(p, kx - 0.36, H, d * 0.1, r() < 0.5 ? M.cream() : M.red());
  p.add(M.black(), cb(0.19, 0.42, 0.42, 0.008), -dx, 0.25, -0.08).add(M.led(), uvBox(0.012, 0.012, 0.004), -dx, 0.42, 0.133).add(f, uvBox(0.15, 0.2, 0.004), -dx, 0.24, 0.132);
  if (full) {
    const W = ms[ms.length - 1] + 0.45; if (Math.abs(W - free) > 0.3 && W < w / 2 - 0.15) p.add(f, cb(0.17, 0.035, 0.2, 0.01), W, H + 0.03, d * 0.08, 0.2, 0.2).add(M.black(), soft(0.05, 0.035, 0.2, 0.015), W - 0.055, H + 0.06, d * 0.08, 0.2, 0.2);
    const q = free + 0.17 * side; p.add(f, rod(0.035, 0.1), q, H + 0.05, -d * 0.36); for (let i = 0; i < 4; i++) p.add(i % 2 ? M.red() : M.black(), uvBox(0.006, 0.14, 0.006), q + (r() - 0.5) * 0.03, H + 0.12, -d * 0.36, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4);
    for (let i = 0; i < 3; i++) p.add(printed(), print(r() < 0.3 ? PRINT.form : Math.floor(r() * 4), 0.2, 0.28), free + (r() - 0.5) * 0.5, H + 0.003 + i * 0.001, d * 0.22 + (r() - 0.5) * 0.1, -PI / 2, (r() - 0.5) * 1.4);
    for (const m of ms) p.add(M.black(), tube([[m, H + 0.1, -d * 0.2 - 0.05], [m + 0.03, H + 0.01, -d * 0.36], [m + 0.02, H - 0.06, -d * 0.42], [m * 0.8, H - 0.12, -d / 2 + 0.18]], 0.006, 8, 4));
    p.add(M.black(), tube([[-dx, 0.2, -0.3], [-dx * 0.7, 0.04, -0.34], [-dx * 0.2, 0.02, -0.26], [0.1 * side, 0.3, -d / 2 + 0.16], [0.1 * side, H - 0.1, -d / 2 + 0.18]], 0.008, 20, 5));
  }
  contact(b, x, z, w * 0.86, d * 0.9, a, y);
}
/** swivel chair on five castors, 56 cm across, seat at 47. The sitter looks along +z */
export function officeChair(b: Batch, x: number, y: number, z: number, a: number, m = M.seat()) {
  const p = at(b, x, y, z, a), f = M.black();
  for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 + 0.3, c = Math.sin(t), s = Math.cos(t); p.add(f, cb(0.045, 0.03, 0.27, 0.008), c * 0.135, 0.085, s * 0.135, 0.09, t).add(f, rod(0.028, 0.04), c * 0.255, 0.03, s * 0.255, 0, t, PI / 2); }
  p.add(f, rod(0.045, 0.07, 10, 0.05), 0, 0.1, 0).add(M.steel(), rod(0.024, 0.24), 0, 0.26, 0).add(f, cb(0.24, 0.045, 0.24, 0.01), 0, 0.395, 0).add(f, uvBox(0.16, 0.012, 0.02), 0.19, 0.39, 0.05).add(m, soft(0.5, 0.09, 0.49, 0.04), 0, 0.46, 0.02);
  // the back curves round you: three pads on a bent stem
  p.add(f, tube([[0, 0.39, -0.1], [0, 0.4, -0.24], [0, 0.52, -0.285], [0, 0.72, -0.27]], 0.02, 8, 6)); for (const [X, t] of [[-0.145, 0.3], [0, 0], [0.145, -0.3]]) p.add(m, soft(0.17, 0.48, 0.055, 0.025), X, 0.75, -0.235 + Math.abs(X) * 0.17, -0.09, t);
  for (const e of [-1, 1]) p.add(f, tube([[e * 0.17, 0.4, 0], [e * 0.265, 0.42, 0], [e * 0.27, 0.62, -0.02]], 0.014, 6, 5)).add(f, soft(0.055, 0.03, 0.25, 0.012), e * 0.27, 0.64, 0.03);
  contact(b, x, z, 0.5, 0.5, 0, y);
}
/** meeting chair 60 x 58 cm: padded shell on a bent steel frame */
export function meetingChair(b: Batch, x: number, y: number, z: number, a: number, m = M.leather()) {
  const p = at(b, x, y, z, a), f = M.steel(); p.add(m, soft(0.5, 0.085, 0.48, 0.035), 0, 0.45, 0.02).add(m, soft(0.48, 0.46, 0.07, 0.03), 0, 0.69, -0.235, -0.13);
  for (const e of [-1, 1]) p.add(f, tube([[e * 0.26, 0.64, -0.2], [e * 0.27, 0.645, 0.12], [e * 0.27, 0.6, 0.23], [e * 0.265, 0.05, 0.25], [e * 0.265, 0.014, 0.2], [e * 0.265, 0.014, -0.25]], 0.013, 18, 6)).add(m, soft(0.045, 0.028, 0.26, 0.012), e * 0.265, 0.665, 0); p.add(f, rod(0.013, 0.53, 6), 0, 0.014, -0.25, 0, 0, PI / 2).add(f, rod(0.012, 0.53, 6), 0, 0.4, 0.2, 0, 0, PI / 2);
  contact(b, x, z, 0.5, 0.5, a, y);
}
/** bar stool, 42 cm across and 70 high */
export function stool(b: Batch, x: number, y: number, z: number, a: number, m = wood()) { const p = at(b, x, y, z, a), f = M.iron(); p.add(m, turned([[0, 0.655], [0.17, 0.655], [0.19, 0.67], [0.19, 0.69], [0.175, 0.7], [0, 0.692]], 18)); for (let i = 0; i < 4; i++) { const t = (i / 4) * 6.283 + 0.785, c = Math.cos(t), s = Math.sin(t); p.add(f, tube([[c * 0.12, 0.655, s * 0.12], [c * 0.2, 0, s * 0.2]], 0.011, 2, 6)); } p.add(f, new T.TorusGeometry(0.178, 0.009, 5, full ? 18 : 10), 0, 0.24, 0, PI / 2); contact(b, x, z, 0.36, 0.36, 0, y); }
/** sofa or armchair `w` wide, 85 deep, 78 high */
export function sofa(b: Batch, x: number, y: number, z: number, a: number, w = 2.1, m = M.tweed()) {
  const p = at(b, x, y, z, a), n = Math.max(1, Math.round((w - 0.3) / 0.75)), s = (w - 0.32) / n; p.add(m, soft(w - 0.04, 0.24, 0.8, 0.04), 0, 0.23, 0).add(m, soft(w - 0.3, 0.52, 0.2, 0.06), 0, 0.51, -0.31, -0.1);
  for (const e of [-1, 1]) { p.add(m, soft(0.16, 0.46, 0.82, 0.05), e * (w / 2 - 0.085), 0.36, 0.005); for (const f of [-1, 1]) p.add(M.iron(), rod(0.018, 0.12, 8, 0.014), e * (w / 2 - 0.12), 0.06, f * 0.32); }
  for (let i = 0; i < n; i++) { const X = -w / 2 + 0.16 + (i + 0.5) * s; p.add(m, soft(s - 0.012, 0.15, 0.6, 0.055), X, 0.41, 0.1, 0.02).add(m, soft(s - 0.03, 0.38, 0.16, 0.06), X, 0.6, -0.18, -0.2); } contact(b, x, z, w * 0.84, 0.8, a, y);
}
/** slatted bench `w` long, 50 deep, 46 high */
export function bench(b: Batch, x: number, y: number, z: number, a: number, w = 2.4, m = wood()) { const p = at(b, x, y, z, a), f = M.iron(); for (let i = 0; i < 5; i++) p.add(m, cb(0.085, 0.035, w, 0.008), 0, 0.442, -0.2 + i * 0.1, 0, PI / 2); const n = Math.max(2, Math.round(w / 1.2) + 1); for (let i = 0; i < n; i++) { const X = -w / 2 + 0.2 + (i * (w - 0.4)) / (n - 1); for (const e of [-1, 1]) p.add(f, cb(0.05, 0.4, 0.04, 0.006), X, 0.21, e * 0.19); p.add(f, cb(0.05, 0.03, 0.46, 0.005), X, 0.41, 0).add(f, cb(0.05, 0.02, 0.44, 0.005), X, 0.012, 0); } contact(b, x, z, w * 0.88, 0.45, a, y); }
/** meeting table, `w` x `d`, 74 high */
export function meetingTable(b: Batch, x: number, y: number, z: number, a: number, w: number, d: number, m = wood('#6f4f35', '#3a281b')) {
  const p = at(b, x, y, z, a), r = rng(17); p.add(m, cb(d, 0.045, w, 0.012), 0, 0.7175, 0, 0, PI / 2).add(M.dark(), uvBox(w - 0.1, 0.03, d - 0.1), 0, 0.68, 0); for (const e of [-1, 1]) p.add(M.dark(), cb(0.09, 0.62, 0.9, 0.012), e * w * 0.3, 0.36, 0).add(M.steel(), cb(0.42, 0.03, 1.15, 0.008), e * w * 0.3, 0.03, 0); p.add(M.dark(), cb(w * 0.6, 0.16, 0.05, 0.008), 0, 0.5, 0);
  p.add(M.black(), cb(1.1, 0.008, 0.16, 0.003), 0, 0.744, 0).add(M.black(), turned([[0.13, 0], [0.12, 0.03], [0.05, 0.05], [0, 0.052]], 12), 0, 0.748, 0); for (const e of [-1, 1]) p.add(M.steel(), uvBox(0.2, 0.004, 0.1), e * 0.35, 0.75, 0);
  for (const s of [-1, 1]) for (const X of [-0.33, 0, 0.33]) { stack(p, X * w * 0.95, 0.741, s * (d / 2 - 0.26), 0.006 + r() * 0.012, r() * 0.3 + (s < 0 ? PI : 0)); if (r() < 0.7) mug(p, X * w * 0.95 + 0.24, 0.741, s * (d / 2 - 0.34)); else p.add(M.glass(), rod(0.032, 0.12, 8, 0.028), X * w * 0.95 + 0.24, 0.8, s * (d / 2 - 0.34)); } contact(b, x, z, w * 0.82, d * 0.8, a, y);
}

/* ---------- walls: these run along x with the room on +z and the wall's face at z 0. `p` is at(b, x, 0, z, turn) ---------- */
export const skirting = (p: Put, x: number, w: number, m = M.dark(), h = 0.12) => p.add(m, cb(w, h, 0.022, 0.006), x, h / 2, 0.011);
export const cornice = (p: Put, x: number, w: number, y: number, m = M.cream()) => p.add(m, cb(w, 0.07, 0.05, 0.012), x, y - 0.035, 0.025).add(M.black(), uvBox(w, 0.012, 0.02), x, y - 0.078, 0.01);
/** double socket, 15 x 9 cm */
export const socket = (p: Put, x: number, y = 0.32) => { p.add(M.white(), cb(0.15, 0.088, 0.012, 0.004), x, y, 0.007); for (const e of [-1, 1]) p.add(M.dark(), uvBox(0.03, 0.03, 0.002), x + e * 0.035, y - 0.004, 0.0138); };
export const lightSwitch = (p: Put, x: number, y = 1.15) => p.add(M.white(), cb(0.088, 0.088, 0.012, 0.004), x, y, 0.007).add(M.cream(), cb(0.03, 0.05, 0.01, 0.003), x, y, 0.014, 0.12);
/** steel conduit from one height to another, with clips */
export const conduit = (p: Put, x: number, y0: number, y1: number, m = M.steel()) => { p.add(m, rod(0.011, y1 - y0), x, (y0 + y1) / 2, 0.02); for (let y = y0 + 0.25; y < y1; y += 0.7) p.add(m, uvBox(0.04, 0.016, 0.026), x, y, 0.014); };
export const extinguisher = (p: Put, x: number) => { p.add(M.red(), turned([[0, 0], [0.075, 0], [0.08, 0.02], [0.08, 0.4], [0.03, 0.47], [0.02, 0.5], [0, 0.5]], 14), x, 0.62, 0.1).add(M.black(), tube([[x, 1.12, 0.1], [x + 0.09, 1.1, 0.12], [x + 0.095, 0.95, 0.12], [x + 0.085, 0.8, 0.12]], 0.011, 8, 6)).add(M.black(), cb(0.03, 0.04, 0.12, 0.005), x, 1.15, 0.12).add(M.steel(), uvBox(0.17, 0.03, 0.02), x, 0.95, 0.012).add(M.cream(), uvBox(0.09, 0.13, 0.002), x, 0.86, 0.182).add(printed(), print(PRINT.fire, 0.2, 0.2), x, 1.55, 0.006); };
/** something printed, framed or bare. `n` is a cell of PRINT */
export const notice = (p: Put, x: number, y: number, n: number, w: number, h: number, frame = true, tilt = 0) => { if (frame) p.add(M.dark(), cb(w + 0.05, h + 0.05, 0.022, 0.005), x, y, 0.011, 0, 0, tilt); p.add(printed(), print(n, w, h), x, y, frame ? 0.0235 : 0.004, 0, 0, tilt); };
/** cork board covered in paper */
export function noticeBoard(p: Put, x: number, y: number, w: number, h: number, seed = 1) { const r = rng(seed * 57 + 3), all = [0, 1, 2, 3, 11, 18, 19, 33]; p.add(M.steel(), cb(w + 0.05, h + 0.05, 0.02, 0.005), x, y, 0.01).add(flat('#7e6a4d', 0.95), uvBox(w, h, 0.004), x, y, 0.021); for (let i = 0; i < w * h * 11; i++) { const n = all[i % 8], s = n === 19 ? 0.09 : 0.2, X = x + (r() - 0.5) * (w - 0.24), Y = y + (r() - 0.5) * (h - 0.3); p.add(printed(), print(n, s, n === 19 ? 0.09 : 0.26), X, Y, 0.0245 + i * 0.0006, 0, 0, (r() - 0.5) * 0.16).add(M.red(), uvBox(0.012, 0.012, 0.01), X, Y + (n === 19 ? 0.03 : 0.11), 0.034); } }
/** whiteboard with a tray, still covered in planning */
export function whiteboard(p: Put, x: number, y: number, w: number, h: number) { const r = rng(5), c = [M.dark(), M.blue(), M.red()]; p.add(M.steel(), cb(w + 0.04, h + 0.04, 0.022, 0.005), x, y, 0.011).add(flat('#c4c7c4', 0.25), uvBox(w, h, 0.004), x, y, 0.022).add(M.steel(), cb(w * 0.7, 0.02, 0.08, 0.004), x, y - h / 2 - 0.03, 0.04); for (let i = 0; i < 4; i++) p.add(c[i % 3], rod(0.008, 0.12, 6), x - 0.3 + i * 0.16, y - h / 2 - 0.013, 0.05, 0, 0, PI / 2); const col = (X: number, W: number, k: number) => { for (let i = 0; i < k; i++) p.add(c[i ? 0 : 1], uvBox(W * (0.5 + r() * 0.5), 0.008, 0.001), x + X, y + h / 2 - 0.12 - i * 0.075, 0.025); }; col(-w * 0.36, w * 0.2, 8); col(w * 0.38, w * 0.16, 6); for (const [X, Y, W, H] of [[-0.12, 0.2, 0.3, 0.16], [0.24, 0.2, 0.26, 0.16], [0.06, -0.12, 0.34, 0.18]]) for (const e of [-1, 1]) p.add(c[1], uvBox(W, 0.008, 0.001), x + X, y + Y + (e * H) / 2, 0.025).add(c[1], uvBox(0.008, H, 0.001), x + X + (e * W) / 2, y + Y, 0.025); p.add(c[2], uvBox(0.1, 0.008, 0.001), x + 0.07, y + 0.2, 0.025).add(c[2], uvBox(0.008, 0.14, 0.001), x + 0.06, y + 0.04, 0.025); }
/** upright timber battens on a dark backing */
export function slats(p: Put, x: number, w: number, y0: number, y1: number, m = wood()) { const n = Math.floor(w / (full ? 0.075 : 0.12)), s = w / n; p.add(M.black(), uvBox(w, y1 - y0, 0.012), x, (y0 + y1) / 2, 0.006); for (let i = 0; i < n; i++) p.add(m, uvBox(s * 0.6, y1 - y0, 0.03), x - w / 2 + (i + 0.5) * s, (y0 + y1) / 2, 0.026); }
/** padded cloth panels with shadow gaps */
export function softPanels(p: Put, x: number, w: number, y0: number, y1: number, m = M.tweed()) { const n = Math.max(1, Math.round(w / 0.9)), s = w / n; for (let i = 0; i < n; i++) p.add(m, cb(s - 0.015, y1 - y0, 0.035, 0.012, 2), x - w / 2 + (i + 0.5) * s, (y0 + y1) / 2, 0.018); }
/** wall grille */
export const grille = (p: Put, x: number, y: number, w = 0.5, h = 0.25) => p.add(M.grey(), cb(w + 0.04, h + 0.04, 0.02, 0.005), x, y, 0.01).add(printed(), print(PRINT.vent, w, h), x, y, 0.0215);
/** radiator, `w` x 60 */
export function radiator(p: Put, x: number, w: number) { const n = Math.round(w / 0.07); for (let i = 0; i < n; i++) p.add(M.cream(), uvBox(0.045, 0.56, 0.05), x - w / 2 + (i + 0.5) * (w / n), 0.46, 0.07); for (const y of [0.2, 0.72]) p.add(M.cream(), cb(w, 0.045, 0.07, 0.01), x, y, 0.07); p.add(M.chrome(), rod(0.01, 0.18, 6), x + w / 2 - 0.03, 0.09, 0.07); }
export function clock(p: Put, x: number, y: number) { p.add(M.black(), rod(0.17, 0.03, 24), x, y, 0.016, PI / 2).add(printed(), print(PRINT.clock, 0.2, 0.2), x, y, 0.0335).add(flat('#dedcd2', 0.6), new T.CircleGeometry(0.155, 24), x, y, 0.032); }

/* ---------- openings: middle of the wall at x, z, wall `t` thick, `w` wide ---------- */
/** lined opening with architrave both sides. `leaf` hangs an open door in it, turned that far */
export function doorway(b: Batch, x: number, z: number, a: number, w: number, h: number, t: number, o: { m?: Mat; leaf?: number; k?: number } = {}) {
  const p = at(b, x, 0, z, a), m = o.m ?? M.dark(), k = o.k ?? 0.07; for (const e of [-1, 1]) { p.add(m, cb(0.03, h, t + 0.05, 0.006), e * (w / 2 - 0.015), h / 2, 0); for (const f of [-1, 1]) p.add(m, cb(k, h + k, 0.024, 0.007), e * (w / 2 + k / 2 - 0.01), (h + k) / 2, f * (t / 2 + 0.012)); p.add(m, cb(w + k * 2 - 0.02, k, 0.024, 0.007), 0, h + k / 2, e * (t / 2 + 0.012)); }
  p.add(m, cb(w, 0.03, t + 0.05, 0.006), 0, h - 0.015, 0).add(M.steel(), uvBox(w - 0.06, 0.006, t), 0, 0.004, 0);
  if (o.leaf !== undefined) { const L = Math.min(0.95, w / 2 - 0.05), c = Math.cos(o.leaf), s = Math.sin(o.leaf), hx = -w / 2 + 0.05, hz = t / 2 - 0.03, q = (mt: Mat, g: T.BufferGeometry, X: number, Y: number, Z: number) => p.add(mt, g, hx + X * c + Z * s, Y, hz - X * s + Z * c, 0, o.leaf); q(wood(), cb(L, h - 0.04, 0.042, 0.006), L / 2, h / 2, 0); q(M.steel(), cb(L - 0.1, 0.22, 0.046, 0.004), L / 2, 0.15, 0); q(M.black(), cb(0.14, 0.8, 0.046, 0.004), L - 0.22, 1.5, 0); for (const e of [-1, 1]) { q(M.chrome(), rod(0.011, 0.13).rotateZ(PI / 2), L - 0.12, 1.02, e * 0.065); q(M.chrome(), rod(0.026, 0.04, 12).rotateX(PI / 2), L - 0.07, 1.02, e * 0.04); } }
}
/** framed window: sill board and blind on +z, stone sill on the far side. `blind` 0 to 1 is how far it is down, `back` a panel behind the glass of a dead one */
export function windowUnit(b: Batch, x: number, z: number, a: number, w: number, y0: number, y1: number, t: number, o: { blind?: number; back?: boolean; frame?: Mat; bars?: number } = {}) {
  const p = at(b, x, 0, z, a), f = o.frame ?? M.dark(), h = y1 - y0, y = (y0 + y1) / 2, gz = t / 2 - 0.09, n = o.bars ?? Math.max(1, Math.round(w / 1.2)), W = M.white();
  for (const e of [-1, 1]) p.add(W, uvBox(0.02, h, t), e * (w / 2 - 0.01), y, 0).add(W, uvBox(w, 0.02, t), 0, y + e * (h / 2 - 0.01), 0);
  p.add(M.cream(), cb(w + 0.12, 0.035, 0.17, 0.01), 0, y0 + 0.012, t / 2 - 0.005).add(stone(), cb(w + 0.1, 0.07, 0.22, 0.012, UV.stone), 0, y0 - 0.02, -t / 2 - 0.03);
  for (const e of [-1, 1]) p.add(f, cb(0.06, h, 0.07, 0.008), e * (w / 2 - 0.045), y, gz).add(f, cb(w - 0.04, 0.06, 0.07, 0.008), 0, y + e * (h / 2 - 0.045), gz); for (let i = 1; i < n; i++) p.add(f, cb(0.055, h - 0.1, 0.06, 0.006), -w / 2 + (i * w) / n, y, gz); if (h > 1.3) p.add(f, cb(w - 0.1, 0.04, 0.055, 0.006), 0, y0 + h * 0.7, gz);
  if (o.back) p.add(M.dark(), uvBox(w, h, 0.02), 0, y, gz - 0.06); p.add(M.glass(), new T.PlaneGeometry(w - 0.1, h - 0.1), 0, y, gz); for (let i = 0; i < n; i++) p.add(M.steel(), cb(0.1, 0.018, 0.018, 0.004), -w / 2 + ((i + 0.5) * w) / n, y0 + 0.09, gz + 0.045);
  for (const s of [1, -1]) for (const e of [-1, 1]) p.add(f, cb(0.06, h + 0.12, 0.016, 0.004), e * (w / 2 + 0.02), y, s * (t / 2 + 0.008)).add(f, cb(w + 0.1, 0.06, 0.016, 0.004), 0, e > 0 ? y1 + 0.03 : y0 - 0.03, s * (t / 2 + 0.008));
  const k = o.blind ?? 0, rows = Math.floor((h * k) / 0.05), bz = t / 2 - 0.025; if (k > 0) { p.add(W, cb(w - 0.06, 0.05, 0.05, 0.006), 0, y1 - 0.04, bz).add(W, uvBox(w - 0.1, 0.018, 0.03), 0, y1 - 0.09 - rows * 0.05, bz); for (let i = 0; i < rows; i++) p.add(M.cream(), uvBox(w - 0.1, 0.003, 0.045), 0, y1 - 0.09 - i * 0.05, bz, 0.55); for (const e of [-1, 1]) p.add(W, uvBox(0.004, rows * 0.05, 0.004), e * (w / 2 - 0.3), y1 - 0.08 - (rows * 0.05) / 2, bz + 0.022); }
}
