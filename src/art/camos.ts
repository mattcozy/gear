// The fifteen earned camos, and the thirty from GEAR Cases. Each is a plain sum over (u, v), so it comes out the same at any size: big on your own gun, small on other people's and in the menus.
// u runs along the gun and v round it. One tile is 29 cm, and a receiver is only a quarter of a tile high, so shapes are kept to a few centimetres.
import * as T from 'three';
import { Q } from './materials.js';
import { isEarned, type Drop, type Earned, type Mark, type Rare } from '../sim/weapons';

type RGB = [number, number, number];
type Look = (u: number, v: number) => RGB;
interface Coat {
  rough: number; metal: number; /** how bright rubbed edges get */ edge: number; at: Look;
  /** the five that move: how much light, when it comes round, and how high the liquid stands there */
  glow?: { hue: string; k: number; /** waves across the pattern, waves a second, how sharp, and how much stays on */ wave: [number, number, number, number]; at: Look; liquid?: true };
}
const TAU = Math.PI * 2, { sin, floor, abs, max, min, hypot } = Math;
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lit = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const step = (a: number, b: number, x: number) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (a: number, n: number) => ((a % n) + n) % n, frac = (x: number) => x - floor(x);
const dice = (i: number, j: number, s: number) => { let h = Math.imul(i + 17, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15) ^ (j + 31), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13) ^ (s + 7), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** soft noise, 0 to 1, that repeats every tile */
const noise = (u: number, v: number, fx: number, fy: number, s: number) => {
  const x = u * fx, y = v * fy, i = floor(x), j = floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i0 = mod(i, fx), i1 = mod(i + 1, fx), j0 = mod(j, fy), j1 = mod(j + 1, fy);
  const c = dice(i0, j0, s), d = dice(i0, j1, s); return c + (dice(i1, j0, s) - c) * p + (d + (dice(i1, j1, s) - d) * p - c - (dice(i1, j0, s) - c) * p) * q;
};
const cloud = (u: number, v: number, fx: number, fy: number, s: number) => noise(u, v, fx, fy, s) * 0.55 + noise(u, v, fx * 2, fy * 2, s + 1) * 0.29 + noise(u, v, fx * 5, fy * 5, s + 2) * 0.16;
/** broken plates: how far from the nearest crack, which plate, and how far from its middle */
const plates = (u: number, v: number, fx: number, fy: number, s: number) => {
  const x = u * fx, y = v * fy, i = floor(x), j = floor(y); let d = 9, e = 9, id = 0, mx = 0, my = 0;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = mod(i + a, fx), q = mod(j + b, fy), X = i + a + 0.1 + dice(p, q, s) * 0.8 - x, Y = j + b + 0.1 + dice(p, q, s + 9) * 0.8 - y, h = X * X + Y * Y; if (h < d) { e = d; d = h; id = p * 97 + q; mx = X; my = Y; } else if (h < e) e = h; }
  return { gap: Math.sqrt(e) - Math.sqrt(d), id, mx, my };
};
/** what every one of them shares: fine grit, and a few long scratches from being dragged about */
const grit = (u: number, v: number, k = 1) => 1 + k * ((noise(u, v, 18, 150, 71) - 0.5) * 0.16 + (dice(floor(u * 256) & 255, floor(v * 256) & 255, 5) - 0.5) * 0.09);
const scratch = (u: number, v: number, s = 3) => { const w = v + 0.01 * sin(TAU * (u + s)), r = floor(w * 34), on = dice(mod(r, 34), 1, s) > 0.45 && noise(u, r / 34, 5, 34, s) > 0.6; return on ? 1 - step(0.02, 0.07, abs(frac(w * 34) - 0.5)) : 0; };

const C = (...l: string[]) => l.map(hex);
const [OLIVE, BARK, SAND, DEEP] = C('#565a38', '#3a2c1f', '#948360', '#1f231b'), [ZINC, OCHRE, BARE, DIRT] = C('#868a72', '#696c55', '#8d9294', '#43291b'), SLATE = C('#2b3640', '#5d6d7a', '#8d9ba4', '#c6cbc9', '#74838d'), [WASH, FIELD, FIELD2] = C('#d6d5cb', '#3d4633', '#272d23'), [CLOTH, CLOTH2, STAIN] = C('#a4906a', '#86744f', '#3c3022');
const HEAT = C('#7f8487', '#a58d58', '#855337', '#54374f', '#33465f', '#5c7280', '#7f8487'), [RUSTY, CHALK, INK] = C('#6e4431', '#d9d2c0', '#17130f'), [COPPER, ROT, ROT2, CRUST] = C('#4d2d20', '#47675d', '#2c4642', '#93a899'), [CUT0, CUT1] = C('#373b3f', '#a3a8ab'), [BOARD, BOARD2, TRACK] = C('#101416', '#1c2422', '#b0743f');
const [HIDE, HIDE2, VEIN] = C('#191314', '#2b2021', '#5e1a14'), [TAR, CHROME] = C('#0d0e10', '#ccd4d9'), [ASH, GRAIN] = C('#1a1816', '#6b6150'), [BONE, BONE2, VOID] = C('#dcd6c8', '#b9b09d', '#0b0b0c'), [SCALE, TIP] = C('#1b1d21', '#8a8272');

/* a board laid in squares: pairs of tracks that run on, turn a corner at 45 degrees, stop in pads, or go into a chip. Each side of a square is met at the same two places, so they always join */
const BN = 8, circuit = (u: number, v: number) => {
  const x = frac(u * BN), y = frac(v * BN), i = mod(floor(u * BN), BN), j = mod(floor(v * BN), BN), t = dice(i, j, 40), W = 0.034; let d = 1, pad = 1, chip = 0; const tr = (q: number) => { d = min(d, abs(q)); };
  const ends = (a: number, b: number, len: number) => { for (const e of [0.33, 0.67]) for (const q of [b, 1 - b]) { if (q < len) tr(a - e); pad = min(pad, hypot(a - e, q - len)); } };
  if (t < 0.2) { const q = x + y; for (const e of [0.33, 0.67, 1.33, 1.67]) tr((q - e) * 0.707); } else if (t < 0.4) { const q = 1 - x + y; for (const e of [0.33, 0.67, 1.33, 1.67]) tr((q - e) * 0.707); }
  else if (t < 0.66) { tr(y - 0.33); tr(y - 0.67); ends(x, y, 0.12); } else if (t < 0.82) { tr(x - 0.33); tr(x - 0.67); ends(y, x, 0.12); } else { ends(x, y, 0.22); ends(y, x, 0.22); if (abs(x - 0.5) < 0.27 && abs(y - 0.5) < 0.27) { chip = 1; d = pad = 1; } }
  return { track: 1 - step(W, W + 0.03, d), pad: 1 - step(0.08, 0.1, pad), hole: 1 - step(0.03, 0.05, pad), chip };
};
/** scales laid like roof tiles, tips toward the muzzle */
const NX = 10, NY = 14, scales = (u: number, v: number) => {
  const x = u * NX, top = floor(x) - 1; for (let i = top; ; i++) { const y = v * NY + mod(i, 2) / 2, X = x - i, Y = (frac(y) - 0.5) * 2, d = hypot(max(0, X - 0.95) / 0.95, Y); if (d < 1 || i > top) return { d: min(1, d), X: X / 1.9, i: mod(i, NX), j: mod(floor(y), NY) }; }
};
/** pockets milled out of a block, each cut in steps, no two the same depth. How deep, and how far to the next step */
const pocket = (u: number, v: number) => {
  let best = 0; for (let s = 0; s < 2; s++) { const fx = 5 - s, fy = 9 - s * 2, x = u * fx + s * 0.4, y = v * fy + s * 0.3, i = mod(floor(x), fx), j = mod(floor(y), fy), w = 0.62 + dice(i, j, 121 + s) * 0.34, h = 0.6 + dice(i, j, 123 + s) * 0.36, a = max(0, abs(frac(x) * 2 - 1) - w + 0.5) * 2, b = max(0, abs(frac(y) * 2 - 1) - h + 0.5) * 2, r = 1 - (a ** 4 + b ** 4) ** 0.25, k = r * (2.5 + floor(dice(i, j, 125 + s) * 4)); if (dice(i, j, 127 + s) > 0.3) best = max(best, k); } return best;
};
const flow = (u: number, v: number) => v + 0.09 * sin(TAU * (u + 0.2 * sin(TAU * v))) + 0.04 * sin(TAU * (3 * u - v));

const KILL_COATS: Record<Mark | Rare, Coat> = {
  scrim: { rough: 0.82, metal: 0.05, edge: 2.1, at: (u, v) => {
    const drag = (noise(u, v, 7, 88, 1) - 0.5) * 0.26, a = cloud(u, v, 4, 9, 2) + drag, b = cloud(u, v, 5, 8, 12) + drag, c = cloud(u, v, 4, 10, 22) + drag; let q = OLIVE; if (a > 0.6) q = BARK; if (b > 0.62) q = SAND; if (c > 0.65) q = DEEP; return lit(q, grit(u, v, 1.5));
  } },
  primer: { rough: 0.7, metal: 0.15, edge: 2.3, at: (u, v) => {
    const k = cloud(u, v, 6, 9, 31), s = max(scratch(u, v, 5), 0), d = k + (noise(u, v, 40, 60, 33) - 0.5) * 0.12; let q = mix(ZINC, OCHRE, step(0.35, 0.65, cloud(u, v, 3, 5, 35))); q = mix(q, DIRT, step(0.55, 0.605, d) * 0.85); if (d > 0.61) q = lit(BARE, 0.8 + noise(u, v, 8, 120, 36) * 0.35); return lit(mix(q, BARE, s * 0.8), grit(u, v));
  } },
  splinter: { rough: 0.68, metal: 0.12, edge: 2.1, at: (u, v) => { const p = plates(u + v, v * 2 - u, 3, 4, 50), r = plates(u - v, v * 2 + u, 3, 3, 60), k = p.id * 7 + (r.id % 2) * 3; return lit(SLATE[k % 5], (0.93 + 0.1 * p.mx) * grit(u, v, 1.2) + scratch(u, v, 8) * 0.35); } },
  whitewash: { rough: 0.86, metal: 0.04, edge: 1.7, at: (u, v) => {
    const k = cloud(u, v, 5, 6, 70) * 0.8 + noise(u + v * 0.0, v, 74, 7, 73) * 0.36, q = mix(FIELD, FIELD2, step(0.4, 0.6, cloud(u, v, 5, 7, 75))); return lit(mix(q, lit(WASH, 0.86 + noise(u, v, 90, 9, 74) * 0.18), step(0.5, 0.57, k) * (1 - scratch(u, v, 6) * 0.8)), grit(u, v));
  } },
  wrapped: { rough: 0.95, metal: 0, edge: 1.5, at: (u, v) => {
    const wob = (noise(u, v, 9, 14, 80) - 0.5) * 0.12, fray = (noise(u, v, 110, 70, 83) - 0.5) * 0.07, a = u * 6 + v * 4 + wob, b = u * 5 - v * 6 - wob, A = mod(floor(a), 2), B = mod(floor(b), 5), p = frac(a) + fray, q = frac(b) + fray, over = B !== 1 && B !== 3;
    const top = over && q > 0.06 && q < 0.94, id = top ? B + 7 : A, edge = top ? min(q - 0.06, 0.94 - q) : p, weave = 0.88 + 0.12 * sin(TAU * 78 * u) * sin(TAU * 78 * v) + (noise(u, v, 14, 128, 82) - 0.5) * 0.2; let c = mix(CLOTH, CLOTH2, id > 6 ? dice(id, 1, 84) * 0.5 : 0.7 + id * 0.6); c = mix(c, STAIN, step(0.52, 0.75, cloud(u, v, 4, 6, 85)) * 0.7);
    // the lip of each turn catches the light and throws a shadow on the one below
    return lit(c, weave * (top ? 1 + 0.35 * (1 - step(0.02, 0.07, edge)) : (0.35 + 0.65 * step(0, 0.2, p)) * (over ? 0.32 : 1) * (1 + 0.3 * step(0.9, 0.97, p))));
  } },
  heat: { rough: 0.34, metal: 0.72, edge: 1.9, at: (u, v) => {
    const h = abs(frac(u * 3 + 0.12 * sin(TAU * v) + (cloud(u, v, 5, 5, 90) - 0.5) * 0.7) * 2 - 1), t = h * 6.2 - 0.1, i = max(0, min(5, floor(t))); return lit(mix(HEAT[i], HEAT[i + 1], max(0, min(1, t - i))), grit(u, v, 1.6) * (h > 0.965 ? 0.55 + 0.5 * noise(u, v, 4, 110, 92) : 1) + scratch(u, v, 9) * 0.45);
  } },
  tagged: { rough: 0.74, metal: 0.08, edge: 2.2, at: (u, v) => {
    const base = mix(RUSTY, lit(RUSTY, 0.62), step(0.4, 0.68, cloud(u, v, 4, 7, 100))), i = mod(floor(u * 6), 6), y = v * 9 + (i % 2) * 0.5, j = mod(floor(y), 9), a = frac(u * 6) * 14 - 2, b = frac(y) * 9.3 - 1, d = dice(i, j, 101); let q = base;
    if (d > 0.5 && a >= 0 && b >= 0 && b < 7 && a < 7) { const A = floor(a), B = floor(b), rim = A === 0 || B === 0 || A === 6 || B === 6; q = rim || dice(A + i * 7, B + j * 7, 102) > 0.5 ? CHALK : INK; } else if (d > 0.22 && d <= 0.5 && a >= 0 && a < 11 && b > 1.6 && b < 5.6) q = dice(floor(a * 3), i * 9 + j, 103) > 0.46 ? CHALK : base;
    return lit(mix(q, base, step(0.55, 0.64, cloud(u, v, 8, 14, 104)) * 0.85), grit(u, v, 1.2) + scratch(u, v, 4) * 0.5);
  } },
  verdigris: { rough: 0.76, metal: 0.3, edge: 2.4, at: (u, v) => {
    const k = cloud(u, v, 6, 9, 110) + (noise(u, v, 34, 48, 113) - 0.5) * 0.18, pit = noise(u, v, 60, 80, 114) > 0.83 ? 0.55 : 1; let q = mix(COPPER, lit(COPPER, 1.75), noise(u, v, 9, 12, 115)); q = mix(q, mix(ROT2, ROT, noise(u, v, 14, 20, 116)), step(0.44, 0.5, k)); q = mix(q, CRUST, step(0.45, 0.48, k) * (1 - step(0.49, 0.53, k)) * 0.75); return lit(q, pit * grit(u, v, 1.4));
  } },
  toolpath: { rough: 0.36, metal: 0.65, edge: 1.8, at: (u, v) => {
    const h = pocket(u, v), l = floor(h), q = h - l, lay = 0.9 + 0.12 * sin((l % 2 ? u * 52 : v * 90) * TAU); return lit(mix(CUT1, CUT0, h <= 0 ? 0 : min(1, 0.42 + l * 0.24)), lay * (h > 0 && q < 0.09 ? 1.75 : h > 0 && q < 0.2 ? 0.5 : 1) * grit(u, v, 1.1) + scratch(u, v, 7) * 0.3);
  } },
  circuit: { rough: 0.46, metal: 0.45, edge: 2, at: (u, v) => { const c = circuit(u, v), wear = step(0.6, 0.7, cloud(u, v, 5, 8, 130)); let q = mix(BOARD, BOARD2, cloud(u, v, 4, 6, 131)); q = mix(q, lit(TRACK, 0.85 + noise(u, v, 12, 90, 132) * 0.35), max(c.track * (1 - wear * 0.72), c.pad)); if (c.chip) q = CUT0; return lit(mix(q, BOARD, c.hole), grit(u, v)); } },
  capillary: { rough: 0.5, metal: 0.1, edge: 2, at: (u, v) => { const k = vein(u, v); return lit(mix(mix(HIDE, HIDE2, cloud(u, v, 14, 20, 140)), VEIN, k), grit(u, v, 1.2)); }, glow: { hue: '#d11f10', k: 0.85, wave: [2, 0.32, 3, 0.12], at: (u, v) => [vein(u, v), noise(u, v, 2, 3, 141) * 0.6 + noise(u, v, 4, 6, 142) * 0.4, 0] } },
  quicksilver: { rough: 0.24, metal: 0.55, edge: 1.5, at: (u, v) => { const h = pool(u, v); return lit(CHROME, 0.22 + 0.84 * step(0.5, 0.95, h) + (noise(u, v, 4, 30, 151) - 0.5) * 0.25); }, glow: { hue: '#000000', k: 0, wave: [2, 0.09, 1, 0], at: (u, v) => [0, noise(u, v, 2, 3, 152), pool(u, v)], liquid: true } },
  swarm: { rough: 0.42, metal: 0.5, edge: 2, at: (u, v) => mix(ASH, GRAIN, grains(u, v) * 0.9), glow: { hue: '#c8ae80', k: 0.55, wave: [3, 0.22, 5, 0.03], at: (u, v) => [grains(u, v), frac01(flow(u, v) * 1 + u), 0] } },
  porcelain: { rough: 0.24, metal: 0.02, edge: 1.25, at: (u, v) => {
    const p = shell(u, v); if (p.out) return lit(VOID, 1 + 2.2 * noise(u, v, 60, 84, 162)); return lit(mix(BONE2, BONE, step(0, 0.35, p.gap)), (p.gap < 0.05 ? 0.12 : 0.97 + p.mx * 0.09) * grit(u, v, 0.5) * (1 - 0.25 * step(0.6, 0.78, cloud(u, v, 5, 7, 163))));
  }, glow: { hue: '#f0541c', k: 0.9, wave: [2, 0.16, 2, 0.1], at: (u, v) => { const p = shell(u, v), ember = p.out ? step(0.52, 0.8, noise(u, v, 60, 84, 162)) * 0.8 : 0; return [max(ember, p.gap < 0.045 ? 0.4 : 0), noise(u, v, 2, 3, 164) * 0.6 + noise(u, v, 5, 7, 165) * 0.4, 0]; } } },
  awake: { rough: 0.3, metal: 0.4, edge: 1.9, at: (u, v) => { const s = scales(u, v), rim = step(0.72, 0.92, s.d) * step(0.4, 0.6, s.X); return lit(mix(SCALE, TIP, rim * 0.9), (0.35 + 1.1 * s.X + dice(s.i, s.j, 170) * 0.35) * (s.d > 0.96 ? 0.25 : 1) * grit(u, v, 0.8)); }, glow: { hue: '#efe0c0', k: 0.4, wave: [2, 0.2, 6, 0], at: (u, v) => { const s = scales(u, v), a = s.i / NX, b = s.j / NY; return [step(0.35, 1, s.X) * (s.d > 0.96 ? 0 : 1) * (0.35 + 0.65 * dice(s.i, s.j, 171)), noise(a, b, 2, 2, 172) * 0.75 + dice(s.i, s.j, 173) * 0.12, 0]; } } },
};
function vein(u: number, v: number) { const a = u + (noise(u, v, 9, 12, 143) - 0.5) * 0.07, b = v + (noise(u, v, 9, 12, 144) - 0.5) * 0.07, r = abs(cloud(a, b, 5, 8, 145) - 0.5), f = abs(noise(a, b, 16, 24, 147) - 0.5); return max(1 - step(0.008, 0.026, r), (1 - step(0.02, 0.07, f)) * 0.5 * step(0.14, 0.02, r)); }
function pool(u: number, v: number) { const a = noise(u, v, 4, 7, 153) * 0.8 + noise(u, v, 13, 21, 154) * 0.2, bead = noise(u, v, 19, 31, 155); return max(0, 1 - abs(a - 0.52) * 4.3, bead * 0.95 - 0.2);  }
function grains(u: number, v: number) { const f = flow(u, v), n = noise(u, f, 34, 150, 160), band = step(0.3, 0.62, noise(u, f, 3, 12, 161)); return step(0.6, 0.74, n) * (0.18 + 0.82 * band); }
function shell(u: number, v: number) { const p = plates(u, v, 9, 15, 166); return { ...p, out: dice(p.id, 1, 167) > 0.84 && p.gap > 0.03 }; }
/** a value that has to wrap round the tile, folded so that its two ends meet */
function frac01(x: number) { return abs(frac(x) * 2 - 1); }

/* ---------- the thirty from GEAR Cases. A few kinds of pattern, each given its own colours ---------- */
const pal = (...l: string[]) => C(...l);
const pickOf = (cs: RGB[], t: number) => cs[Math.max(0, Math.min(cs.length - 1, floor(t * cs.length)))];
/** squares on a grid, three or four greys or colours */
const digital = (cs: RGB[], s: number): Look => (u, v) => { const a = floor(u * 28) / 28, b = floor(v * 48) / 48, k = cloud(a, b, 4, 8, s) * 0.7 + dice(mod(floor(u * 28), 28), mod(floor(v * 48), 48), s) * 0.3; return lit(pickOf(cs, step(0.25, 0.75, k) * 0.999), grit(u, v, 0.8)); };
/** soft blobs laid over each other */
const blotch = (cs: RGB[], s: number): Look => (u, v) => { let q = cs[0]; for (let i = 1; i < cs.length; i++) if (cloud(u, v, 4, 8, s + i * 10) > 0.6 - i * 0.02) q = cs[i]; return lit(q, grit(u, v, 1.3)); };
/** long torn stripes round the gun */
const stripes = (cs: RGB[], s: number): Look => (u, v) => { const w = frac(v * 5 + (cloud(u, v, 3, 6, s) - 0.5) * 1.1 + u * 0.4), t = step(0.42, 0.46, w) * (1 - step(0.6 + cloud(u, v, 6, 9, s + 3) * 0.2, 0.66 + cloud(u, v, 6, 9, s + 3) * 0.2, w)); return lit(mix(cs[0], cs[1], t), grit(u, v, 1.1) * (cs[2] && noise(u, v, 8, 16, s + 5) > 0.7 ? 0.8 : 1)); };
/** sharp broken plates */
const shards = (cs: RGB[], s: number): Look => (u, v) => { const p = plates(u + v * 0.5, v * 2 - u, 3, 4, s); return lit(cs[mod(p.id * 7 + s, cs.length)], (0.94 + 0.08 * p.mx) * grit(u, v)); };
/** one colour, brushed or polished */
const metal = (c: RGB, brush: number): Look => (u, v) => lit(c, 0.9 + (noise(u, v, 3, 220, 9) - 0.5) * brush + (noise(u, v, 2, 3, 8) - 0.5) * 0.12 + scratch(u, v, 2) * 0.2);
/** woven strands */
const weave = (a: RGB, b: RGB): Look => (u, v) => { const i = floor(u * 30), j = floor(v * 52), over = mod(i + j, 2) === 0, t = over ? frac(u * 30) : frac(v * 52); return lit(mix(a, b, over ? 0.15 : 0.55), (0.62 + 0.5 * sin(Math.PI * t)) * grit(u, v, 0.4)); };
/** veined stone */
const marble = (a: RGB, b: RGB, s: number): Look => (u, v) => { const r = abs(cloud(u + noise(u, v, 4, 6, s) * 0.2, v, 4, 7, s + 1) - 0.5); return lit(mix(b, a, step(0.004, 0.05, r)), 0.94 + noise(u, v, 9, 14, s + 2) * 0.12); };
/** lines of height, like a survey map */
const contour = (a: RGB, b: RGB, s: number): Look => (u, v) => { const h = cloud(u, v, 3, 5, s) * 12, d = abs(frac(h) - 0.5); return lit(mix(b, a, step(0.4, 0.46, d)), grit(u, v, 0.6) * (floor(h) % 2 ? 0.92 : 1)); };
/** folded steel */
const folded = (a: RGB, b: RGB, s: number): Look => (u, v) => { const h = frac((v + (cloud(u, v, 3, 5, s) - 0.5) * 0.6 + u * 0.25) * 16); return lit(mix(a, b, 0.5 + 0.5 * sin(TAU * h)), 0.92 + scratch(u, v, 4) * 0.25); };
/** a colour that turns into another round the gun */
const fade = (cs: RGB[], s: number): Look => (u, v) => { const t = frac01(v + u * 0.3 + (cloud(u, v, 3, 4, s) - 0.5) * 0.3), i = min(cs.length - 2, floor(t * (cs.length - 1))); return lit(mix(cs[i], cs[i + 1], t * (cs.length - 1) - i), 0.95 + noise(u, v, 4, 200, s) * 0.08); };
/** six-sided cells: how far from the edge, and which cell */
const HX = 9, HY = 16, cells = (u: number, v: number) => { const y = v * HY, j = floor(y), x = u * HX + (mod(j, 2) ? 0.5 : 0), i = floor(x), X = abs(frac(x) - 0.5) * 2, Y = abs(frac(y) - 0.5) * 2; return { edge: 1 - max(X * 0.866 + Y * 0.5, Y), id: mod(i, HX) * 31 + mod(j, HY) }; };
/** bands across, pushed sideways at random, as if the picture lost its signal */
const bands = (u: number, v: number) => { const r = floor(v * 26), o = dice(mod(r, 26), 3, 200) > 0.7 ? (dice(mod(r, 26), 4, 201) - 0.5) * 0.3 : 0; return { u: u + o, r, cut: o !== 0 }; };

const [DUSK, TUN, MESA, PINE, CONC, RUSTL] = [pal('#1f2327', '#383f45', '#555e66', '#7a838a'), pal('#eef0f1', '#c4cacd', '#8e979c', '#5a6266'), pal('#c3a674', '#9b7b4c', '#e0cca2', '#6b5434'), pal('#2c3a25', '#4d6036', '#19211a', '#6e6b45'), pal('#77797a', '#5d6062', '#9b9d9c', '#434648'), pal('#3a2418', '#9a4a24', '#1c120c')];
const [ARC, BRU, AUR] = [pal('#e8f1f6', '#9fc3db', '#4f7f9f', '#22384a'), pal('#2a1f36', '#4b3366', '#1d5560', '#120e18'), pal('#0e2a33', '#167a7a', '#4b3f9e', '#a35bd6')];
const DROP_COATS: Record<Drop, Coat> = {
  dusk: { rough: 0.7, metal: 0.1, edge: 2, at: digital(DUSK, 300) },
  tundra: { rough: 0.75, metal: 0.05, edge: 1.6, at: digital(TUN, 310) },
  mesa: { rough: 0.85, metal: 0.02, edge: 1.8, at: blotch(MESA, 320) },
  pine: { rough: 0.85, metal: 0.02, edge: 2, at: blotch(PINE, 330) },
  concrete: { rough: 0.8, metal: 0.05, edge: 1.7, at: shards(CONC, 340) },
  rustline: { rough: 0.78, metal: 0.1, edge: 2.1, at: stripes(RUSTL, 350) },
  navy: { rough: 0.45, metal: 0.2, edge: 1.8, at: weave(C('#0e1a2e')[0], [36, 58, 92]) },
  drab: { rough: 0.9, metal: 0.02, edge: 1.9, at: (u, v) => lit(C('#4b5132')[0], grit(u, v, 1.8) * (0.94 + cloud(u, v, 5, 8, 360) * 0.12)) },
  graphite: { rough: 0.38, metal: 0.8, edge: 1.6, at: metal(C('#3d4144')[0], 0.25) },
  dune: { rough: 0.8, metal: 0.04, edge: 1.7, at: fade(pal('#e2cda0', '#c19a62', '#8f6a3c'), 370) },
  cobalt: { rough: 0.3, metal: 0.85, edge: 1.5, at: metal(C('#1f4fa8')[0], 0.18) },
  ember: { rough: 0.6, metal: 0.15, edge: 2, at: stripes(pal('#e0651f', '#140d0a'), 380) },
  arctic: { rough: 0.7, metal: 0.08, edge: 1.7, at: shards(ARC, 390) },
  jade: { rough: 0.22, metal: 0.05, edge: 1.3, at: marble(C('#2f8f6a')[0], C('#d8efe2')[0], 400) },
  oxblood: { rough: 0.3, metal: 0.82, edge: 1.5, at: metal(C('#5a1014')[0], 0.18) },
  topo: { rough: 0.7, metal: 0.05, edge: 1.8, at: contour(C('#2e3a2c')[0], C('#c9b98a')[0], 410) },
  carbon: { rough: 0.25, metal: 0.3, edge: 1.4, at: weave([14, 15, 17], [58, 60, 64]) },
  bruise: { rough: 0.6, metal: 0.1, edge: 1.9, at: digital(BRU, 420) },
  hexcore: { rough: 0.45, metal: 0.55, edge: 1.7, at: (u, v) => { const h = cells(u, v); return lit(mix(C('#14191e')[0], C('#2b333b')[0], dice(h.id, 1, 430)), h.edge < 0.08 ? 0.5 : 1); }, glow: { hue: '#4fc3ff', k: 0.8, wave: [2, 0.25, 4, 0.15], at: (u, v) => { const h = cells(u, v); return [1 - step(0.02, 0.09, h.edge), dice(h.id, 2, 431) * 0.5 + v * 0.5, 0]; } } },
  damascus: { rough: 0.32, metal: 0.85, edge: 1.4, at: folded(C('#2c3034')[0], C('#a7adb2')[0], 440) },
  mirror: { rough: 0.08, metal: 1, edge: 1.2, at: (u, v) => lit(C('#dfe5ea')[0], 0.92 + (noise(u, v, 2, 3, 450) - 0.5) * 0.12) },
  tracer: { rough: 0.5, metal: 0.4, edge: 1.8, at: (u, v) => { const c = circuit(u, v); return lit(mix(C('#111315')[0], C('#2a2620')[0], c.track), grit(u, v)); }, glow: { hue: '#ffad33', k: 1, wave: [3, 0.35, 6, 0.2], at: (u, v) => { const c = circuit(u, v); return [max(c.track, c.pad * 0.8), frac01(u + v * 0.3), 0]; } } },
  aurora: { rough: 0.28, metal: 0.7, edge: 1.5, at: fade(AUR, 460) },
  glitch: { rough: 0.5, metal: 0.2, edge: 1.8, at: (u, v) => { const b = bands(u, v), k = cloud(b.u, v, 4, 8, 470); let q = mix(C('#16181c')[0], C('#3a4048')[0], step(0.45, 0.55, k)); if (b.cut) q = dice(mod(b.r, 26), 5, 471) > 0.5 ? mix(q, C('#e0347a')[0], 0.55) : mix(q, C('#1fd0e0')[0], 0.55); return lit(q, 0.9 + 0.1 * sin(TAU * v * 104)); } },
  voidglass: { rough: 0.06, metal: 0.35, edge: 1.15, at: (u, v) => lit(C('#050607')[0], 1 + vein(u, v) * 2), glow: { hue: '#3fa9ff', k: 0.6, wave: [1, 0.12, 3, 0.25], at: (u, v) => [vein(u, v), noise(u, v, 2, 3, 480), 0] } },
  molten: { rough: 0.7, metal: 0.2, edge: 2.2, at: (u, v) => { const p = plates(u, v, 6, 10, 490); return lit(mix(C('#1a1512')[0], C('#3b2b22')[0], dice(p.id, 1, 491)), p.gap < 0.06 ? 0.3 : 0.9 + p.mx * 0.1); }, glow: { hue: '#ff5a14', k: 1.1, wave: [2, 0.2, 2, 0.3], at: (u, v) => { const p = plates(u, v, 6, 10, 490); return [1 - step(0.01, 0.07, p.gap), noise(u, v, 2, 3, 492), 0]; } } },
  scanline: { rough: 0.35, metal: 0.5, edge: 1.6, at: (u, v) => lit(mix(C('#0d1014')[0], C('#1c2530')[0], step(0.5, 0.6, frac(v * 64))), 1), glow: { hue: '#57c8ff', k: 0.9, wave: [1, 0.4, 14, 0.12], at: (u, v) => [step(0.5, 0.6, frac(v * 64)) * 0.8 + 0.2, frac(u), 0] } },
  nanoweave: { rough: 0.3, metal: 0.6, edge: 1.6, at: (u, v) => { const s = scales(u, v); return lit(mix(C('#101418')[0], C('#4f6170')[0], step(0.6, 1, s.X)), s.d > 0.95 ? 0.35 : 0.9); }, glow: { hue: '#5fd2ff', k: 0.7, wave: [2, 0.3, 5, 0.05], at: (u, v) => { const s = scales(u, v); return [s.d > 0.92 ? 0.9 : 0, frac01(s.i / NX + s.j / NY), 0]; } } },
  overmind: { rough: 0.3, metal: 0.7, edge: 1.7, at: (u, v) => { const c = circuit(u * 2, v * 2); return lit(mix(C('#1a1206')[0], C('#8a6220')[0], max(c.track, c.pad)), 0.9 + cloud(u, v, 3, 5, 500) * 0.2); }, glow: { hue: '#ffb238', k: 1.3, wave: [3, 0.5, 4, 0.25], at: (u, v) => { const c = circuit(u * 2, v * 2); return [max(c.track, c.pad), frac01(flow(u, v) * 2 + u), 0]; } } },
  phantom: { rough: 0.1, metal: 0.9, edge: 1.2, at: (u, v) => { const t = cloud(u, v, 3, 5, 510); return lit(mix(mix(C('#8fd4ff')[0], C('#c7a4ff')[0], step(0.3, 0.6, t)), C('#ffe0a8')[0], step(0.6, 0.85, t)), 0.85); }, glow: { hue: '#9fdcff', k: 0.5, wave: [2, 0.12, 2, 0.1], at: (u, v) => [0.6, noise(u, v, 2, 3, 511), pool(u, v)], liquid: true } },
};
export const COATS: Record<Earned, Coat> = { ...KILL_COATS, ...DROP_COATS };

const canvas = (n: number, f: Look, w = n, h = n) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), d = im.data; for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) { const q = f((k + 0.5) / n, (j + 0.5) / n); d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } x.putImageData(im, 0, 0); return c; };
const frozen = (E: Coat): Look => { const g = E.glow; if (!g) return E.at; const h = hex(g.hue), [f, , p, b] = g.wave; return (u, v) => { const [r, s, l] = g.at(u, v), w = (b + (1 - b) * (0.5 + 0.5 * sin(TAU * s * f)) ** p) * r * g.k * 255; let q = E.at(u, v); if (g.liquid) q = mix(TAR, q, step(0.47, 0.5, l)); return [min(255, q[0] + h[0] / 255 * w), min(255, q[1] + h[1] / 255 * w), min(255, q[2] + h[2] / 255 * w)]; }; };
/** one tile, standing still, with its light painted in: for menus and for guns seen from outside */
const stills = new Map<string, HTMLCanvasElement>();
export function stillOf(k: Earned, n = 128): HTMLCanvasElement { const key = k + n; let c = stills.get(key); if (!c) stills.set(key, (c = canvas(n, frozen(COATS[k])))); return c; }

/** a piece of it for a button, quick enough to paint fifteen at once */
export const stripOf = (k: Earned) => canvas(170, frozen(COATS[k]), 132, 100);

/* ---------- the five that move share one clock and one shader, whatever they are ---------- */
const clock = { value: 0 }, calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** copying a material drops its shader changes, so whoever copies one asks for them again */
export function stir(m: T.Material, k: string) {
  const g = isEarned(k) ? COATS[k].glow : undefined; if (!g) return m; const wave = { value: new T.Vector4(...g.wave) }, wet = { value: g.liquid ? 1 : 0 };
  m.onBeforeRender = () => { clock.value = calm?.matches ? 0 : (performance.now() / 1000) % 1000; };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cClock: clock, cWave: wave, cWet: wet }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cClock,cWet;uniform vec4 cWave;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec4 cq=texture2D(emissiveMap,vEmissiveMapUv);float cw=.5+.5*sin(6.28318*(cq.g*cWave.x-cClock*cWave.y)),cd=smoothstep(.47,.5,cq.b+.07*(cw-.5));cd=mix(1.,cd,cWet);diffuseColor.rgb*=mix(.05,1.,cd);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.55,roughnessFactor,cd);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=cq.r*(cWave.w+(1.-cWave.w)*pow(cw,cWave.z));');
  };
  m.customProgramCacheKey = () => 'stir'; return m;
}
const wrap = (c: HTMLCanvasElement, colour: boolean) => { const t = new T.CanvasTexture(c); if (colour) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
/** the paint for your own gun. Phones on the light setting get a smaller one */
export function earnedCoat(k: Earned): T.MeshStandardMaterial {
  const E = COATS[k], n = Q.lite ? 128 : Q.tex >= 512 ? 512 : 256, m = new T.MeshStandardMaterial({ map: wrap(canvas(n, E.at), true), roughness: E.rough, metalness: E.metal }); m.userData.edge = E.edge;
  if (E.glow) { m.emissiveMap = wrap(canvas(min(n, 256), (u, v) => lit(E.glow!.at(u, v), 255)), false); m.emissive.set(E.glow.hue); m.emissiveIntensity = E.glow.k; stir(m, k); } return m;
}
