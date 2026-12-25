// Bargain Morty's, shared pieces: one sheet that every sign, label and screen is drawn on, the goods on the shelves, the polished and the wet floor, and the rain.
import * as T from 'three';
import { Batch, Q, glow, hex, mix, noise, rng, skin, ss, std, surface, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';
import * as X from './kit_out';
import { cleanPaint } from './kit_in';
import { STORE_SOLIDS } from '../sim/map_store';
import type { Solid } from '../sim/solid';

export type B = Batch; export type Mat = T.Material; export type Spot = ReturnType<typeof at>;
export const PI = Math.PI, HP = PI / 2, K = X.K, bev = X.bevel, fine = () => Q.level > 0;
export const all = (...k: string[]): Solid[] => STORE_SOLIDS.filter((q) => k.includes(q.kind));
type O = [number, number, number, number, number, number];
const surf = (key: string, bump: number, make: (n: number) => (i: number, x: number, y: number, o: O) => void): Mat => std('shop' + key, () => new T.MeshStandardMaterial(surface(make(Q.tex) as never, bump, Q.tex) as T.MeshStandardMaterialParameters));
const put = (o: O, p: number[], k = 1) => { for (let q = 0; q < 3; q++) o[q] = p[q] * k; }, into = (o: O, p: number[], t: number) => { for (let q = 0; q < 3; q++) o[q] = mix(o[q], p[q], t); };
/** a surface under shop lights: a little of the light that bounces round a bright room */
const lifted = (m: Mat, c: string, k: number) => { const q = m as T.MeshStandardMaterial; q.emissive.set(c); q.emissiveIntensity = k; return m; };
/** shop floor: big pale tiles, buffed every night until the machine stopped halfway. 2.4 m */
export const buffed = (col = '#8b8981') => lifted(surf('floor' + col, 0.3, (n) => { const a = noise(n, 4, 5, 9), b = noise(n, 128, 2, 17), c = noise(n, 9, 4, 33), r = rng(5), tone = Array.from({ length: 16 }, r), P = hex(col), D = P.map((v: number) => v * 0.6); return (i, x, y, o) => { const u = x * 4, v = y * 4, e = Math.min(u % 1, v % 1, 1 - (u % 1), 1 - (v % 1)), j = e < 0.012 ? 1 : 0; put(o, P, 0.94 + tone[(u | 0) + (v | 0) * 4] * 0.08 + (b[i] - 0.5) * 0.12); into(o, D, j * 0.5 + ss(0.55, 0.85, a[i]) * 0.22 + ss(0.66, 0.8, c[i]) * 0.14); o[3] = 0.5 - j * 0.3; o[4] = 0.26 + a[i] * 0.2 + j * 0.3; o[5] = 0; }; }), '#cfd6d8', 0.02);
/** painted board wall inside the shop. 3 m */
export const board = (col = '#a39e90') => lifted(surf('board' + col, 0.35, (n) => { const a = noise(n, 4, 5, 19), b = noise(n, 128, 2, 7), c = noise(n, 8, 5, 3), P = hex(col), D = hex('#5a554a'); return (i, x, y, o) => { const u = (x * 2.5) % 1, j = Math.min(u, 1 - u) < 0.008 ? 1 : 0; put(o, P, 0.95 + b[i] * 0.08); into(o, D, j * 0.6 + ss(0.6, 0.9, a[i]) * 0.14 + ss(0.7, 0.8, c[i]) * 0.1); void y; o[3] = 0.5 - j * 0.4; o[4] = 0.6 + a[i] * 0.2; o[5] = 0; }; }), '#d8d8cc', 0.03);
/** the outside of the building: tall steel cladding, rain running down it. 2 m */
export const clad = (col = '#4b5258') => surf('clad' + col, 1.6, (n) => { const a = noise(n, 4, 5, 13), b = noise(n, 90, 2, 5), e = noise(n, 48, 2, 21), P = hex(col), D = hex('#1a1d20'), L = hex('#8d979c'); return (i, x, y, o) => { const u = (x * 6) % 1, rib = ss(0, 0.05, u) * (1 - ss(0.12, 0.17, u)), run = e[((x * n) | 0) + n * 3]; put(o, P, 0.9 + b[i] * 0.14 + rib * 0.16); into(o, D, ss(0.45, 0.8, a[i]) * 0.3 + (u < 0.02 ? 0.5 : 0)); into(o, L, ss(0.6, 0.72, run) * 0.1); void y; o[3] = rib; o[4] = 0.34 + a[i] * 0.2; o[5] = 0.3; }; });
/** wet asphalt, patched and worn. 6 m */
export const road = () => surf('road', 0.4, (n) => { const a = noise(n, 3, 5, 61), b = noise(n, 128, 2, 23), c = noise(n, 8, 5, 9), e = noise(n, 4, 5, 97), P = hex('#3d4146'), D = hex('#14171b'), S = hex('#74767a'); return (i, x, y, o) => { const wet = ss(0.4, 0.7, a[i]), cr = Math.abs(e[i] - 0.5) < 0.0024 && c[i] > 0.55 ? 1 : 0, patch = x > 0.58 && x < 0.86 && y > 0.12 && y < 0.36 ? 1 : 0; put(o, P, 0.82 + b[i] * 0.3 - patch * 0.16); into(o, S, ss(0.72, 0.82, b[i]) * 0.2 * (1 - wet)); into(o, D, wet * 0.5 + cr * 0.6); o[3] = 0.5 + b[i] * 0.2 * (1 - wet) - cr * 0.4; o[4] = 0.55 - wet * 0.3; o[5] = 0; }; });
export const red = () => cleanPaint('#93301f'), cream = () => cleanPaint('#c9bd9e'), led = () => glow('#fff1d8', 2.6), cool = () => glow('#e2f3ff', 2.5), tube = () => glow('#fff4e2', 1.45), amber = () => glow('#ff9a3c', 2.4), cyan = () => glow('#8fe6f2', 2.2), green = () => glow('#6fe0a8', 2);

/* ---------- one sheet for everything written ---------- */
type Ctx = CanvasRenderingContext2D; interface Cell { x: number; y: number; w: number; h: number }
const SW = 2048, SH = 2816; let page: { c: HTMLCanvasElement; t: T.CanvasTexture; cells: Map<string, Cell>; rows: { x: number; y: number; h: number }[]; y: number } | null = null;
const sheet = () => { if (!page) { const c = document.createElement('canvas'); const k = fine() ? 1 : 0.5; c.width = SW * k; c.height = SH * k; const g = c.getContext('2d')!; g.scale(k, k); g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, SW, SH); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; page = { c, t, cells: new Map(), rows: [], y: 0 }; } return page; };
function cell(key: string, w: number, h: number, draw: (g: Ctx, w: number, h: number) => void): Cell {
  const p = sheet(), had = p.cells.get(key); if (had) return had; let q = p.rows.filter((v) => v.h >= h && v.h <= h * 1.5 + 8 && v.x + w <= SW).sort((a, c) => a.h - c.h)[0]; if (!q) { q = { x: 0, y: p.y, h }; p.rows.push(q); p.y += h; } const o = { x: q.x, y: q.y, w, h }; q.x += w; p.cells.set(key, o);
  const g = p.c.getContext('2d')!; g.save(); g.beginPath(); g.rect(o.x, o.y, w, h); g.clip(); g.translate(o.x, o.y); g.textBaseline = 'middle'; g.textAlign = 'center'; draw(g, w, h); g.restore(); p.t.needsUpdate = true; return o;
}
/** on paper or board */
export const printed = () => std('shopprint', () => new T.MeshStandardMaterial({ map: sheet().t, roughness: 0.6, emissive: '#ffffff', emissiveMap: sheet().t, emissiveIntensity: 0.16 })) as Mat;
/** lit from behind */
export const lit = () => std('shoplit', () => new T.MeshBasicMaterial({ map: sheet().t, color: new T.Color(1.35, 1.35, 1.35) })) as Mat;
const stick = (g: T.BufferGeometry, c: Cell) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c.x + 1 + u.getX(i) * (c.w - 2)) / SW, 1 - (c.y + 1 + (1 - u.getY(i)) * (c.h - 2)) / SH); return g; };
const F = (g: Ctx, s: number, w = 700) => { g.font = `${w} ${s}px 'Saira Condensed'`; };
type Style = 'price' | 'red' | 'cream' | 'unit' | 'lit' | 'dark' | 'paper' | 'green' | 'cold';
const LOOK: Record<Style, [string, string]> = { price: ['#ecd37a', '#7a1f12'], red: ['#93301f', '#f3e6c2'], cream: ['#efe4c6', '#8a2a1b'], unit: ['#05080a', '#eef8fa'], lit: ['#fff3d6', '#8a2a1b'], dark: ['#23282c', '#efe4c6'], paper: ['#e9e6dc', '#3a3936'], green: ['#2f5a45', '#f0ecd8'], cold: ['#16364a', '#d9f1ff'] };
/** lines of lettering, the first biggest. Returns a flat piece `w` metres wide */
export function sign(words: string, style: Style, w: number, ratio = 0.4, px = 256): T.BufferGeometry {
  const L = words.split('|'); return stick(new T.PlaneGeometry(w, w * ratio), cell(words + style + ratio, px, Math.round(px * ratio), (g, W, H) => {
    const [bg, fg] = LOOK[style]; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = fg; const m = H * 0.07; if (style === 'unit') { g.lineWidth = 2; g.strokeRect(m, m, W - m * 2, H - m * 2); g.fillRect(m, m, m, H - m * 2); }
    const big = L.length > 1 ? 0.62 : 0.8, rest = L.slice(1), hb = (H - m * 3) * (rest.length > 1 ? 0.42 : big); F(g, hb * 0.98); g.fillText(L[0], W / 2 + (style === 'unit' ? m / 2 : 0), m * 1.5 + hb / 2, W - m * 5); rest.forEach((t, i) => { const h = (H - m * 3 - hb) / rest.length; F(g, h * 0.9, 600); g.fillText(t, W / 2 + (style === 'unit' ? m / 2 : 0), m * 1.5 + hb + h * (i + 0.5), W - m * 5); });
  }));
}
/** any other drawing */
export const art = (key: string, pw: number, ph: number, w: number, h: number, draw: (g: Ctx, w: number, h: number) => void) => stick(new T.PlaneGeometry(w, h), cell(key, pw, ph, draw));
/** a hanging or fixed panel with a frame: front at +z, and the back too if it hangs */
export function panel(p: Spot, g: T.BufferGeometry, x: number, y: number, z: number, o: { lit?: boolean; both?: boolean; ry?: number; rx?: number; t?: number; frame?: Mat } = {}) {
  g.computeBoundingBox(); const bb = g.boundingBox!, w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, t = o.t ?? 0.03, ry = o.ry ?? 0, rx = o.rx ?? 0, s = Math.sin(ry), c = Math.cos(ry), m = o.lit ? lit() : printed(), e = t / 2 + 0.003, up = Math.sin(rx), k = Math.cos(rx);
  p.add(o.frame ?? K.dark(), bev(w + 0.03, h + 0.03, t, 0.006), x, y, z, rx, ry).add(m, g, x + s * e * k, y - up * e, z + c * e * k, rx, ry); if (o.both) p.add(m, g, x - s * e, y, z - c * e, 0, ry + PI);
}

/** cold glass: fogged from the bottom up and in at the edges, beads running down it, one patch wiped by a sleeve. One picture is one door */
export const fogged = () => std('shopfog', () => { const w = 256, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), a = noise(256, 5, 5, 77), e = noise(256, 60, 2, 9); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = a[(j >> 1) * 256 + i], v = j / h, side = Math.min(i, w - i) / w, wipe = ss(0.25, 0.1, Math.hypot((i / w - 0.55) * 0.9, (v - 0.62) * 1.7)), k = Math.min(1, ss(0.52, 1.08, v + (n - 0.5) * 0.5) * 0.8 + ss(0.13, 0, side + (n - 0.5) * 0.09) * 0.75 + ss(0.08, 0, v) * 0.3) * (1 - wipe * 0.85), o = (j * w + i) * 4; im.data[o] = 214; im.data[o + 1] = 233; im.data[o + 2] = 244; im.data[o + 3] = 150 * k * (0.72 + e[(j >> 1) * 256 + i] * 0.4); } x.putImageData(im, 0, 0); const r = rng(4); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 24; i++) { let X0 = r() * w, y = h * (0.35 + r() * 0.4); const L = 40 + r() * 170; for (let k = 0; k < L; k += 3) { x.globalAlpha = 0.55 * (k / L); x.fillRect(X0, y + k, 1.6 + (k / L) * 1.6, 4); X0 += (r() - 0.5) * 0.9; } } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }) as Mat;
/* ---------- the goods. Everything is Morty's own label ---------- */
const NAMES: string[][] = [
  ['OAT RINGS', 'CORN FLAKES', 'BRAN BITS', 'RICE PUFFS', 'WHEAT PILLOWS', 'HONEY LOOPS', 'PLAIN PASTA', 'LONG RICE', 'RED LENTILS', 'TEA BAGS', 'INSTANT MASH', 'CRACKERS', 'GINGER SNAPS', 'JAM ROUNDS', 'SALT', 'SUGAR'],
  ['READY SALTED', 'CHEESE PUFFS', 'ONION HOOPS', 'SEA SALT', 'CORN CHIPS', 'PORK BITS', 'POPCORN', 'MIXED NUTS', 'PITTA THINS', 'HOT CRISPS', 'GUMMY FISH', 'MINTS', 'TOFFEES', 'WINE GUMS', 'DOG BISCUITS', 'CAT CRUNCH'],
  ['TOMATO SOUP', 'BAKED BEANS', 'SWEETCORN', 'CHICKPEAS', 'TUNA', 'PEACHES', 'PLUM TOMATOES', 'KIDNEY BEANS', 'PEA SOUP', 'CUSTARD', 'PINEAPPLE', 'SARDINES', 'COCONUT MILK', 'STEW', 'COFFEE', 'DOG FOOD'],
  ['COLA-ISH', 'LEMONADE', 'STILL WATER', 'FIZZY WATER', 'ORANGE POP', 'GINGER BEER', 'ICED TEA', 'CHERRY POP', 'LIME SQUASH', 'APPLE JUICE', 'ROOT BEER', 'TONIC', 'CREAM SODA', 'ENERGY. SORT OF', 'BERRY POP', 'BARLEY WATER'],
  ['WHOLE MILK', 'HALF MILK', 'OAT MILK', 'ORANGE JUICE', 'APPLE JUICE', 'SOUR CREAM', 'YOGHURT', 'BUTTERMILK', 'TOMATO JUICE', 'CHOC MILK', 'SOY MILK', 'EGG WHITES', 'PEAR JUICE', 'KEFIR', 'CREAM', 'SMOOTHIE'],
  ['BLEACH', 'WASH POWDER', 'DISH SOAP', 'SPONGES', 'FLOOR WAX', 'BIN BAGS', 'KITCHEN ROLL', 'TOILET ROLL', 'SHAMPOO', 'BAR SOAP', 'WINDOW SPRAY', 'BATTERIES', 'LIGHT BULBS', 'CANDLES', 'FOIL', 'NAPPIES'],
  ['FISH FINGERS', 'OVEN CHIPS', 'PEAS', 'PIZZA', 'ICE CREAM', 'WAFFLES', 'PIES', 'BERRIES', 'PRAWNS', 'LASAGNE', 'SPINACH', 'DUMPLINGS', 'ICE', 'ONION RINGS', 'CURRY FOR ONE', 'TRIFLE'],
  ['8', '7', '6', '5', '4', '3', '2', '1', '', '', '', '', '', '', '', ''],
];
const HUES = ['#a03a28', '#c78f35', '#3f6b4e', '#33597a', '#7a4a63', '#b8693a', '#8a8d3e', '#4d7f86', '#d8cba6', '#5a4b78', '#c2563f', '#2f4d57', '#d1a95a', '#6d3b2c', '#87a08c', '#30363d'];
/** kinds of pack: which row of the picture, how wide, high and deep, and what shape */
export const PACK = { box: 0, bag: 1, tin: 2, bottle: 3, carton: 4, clean: 5, frozen: 6, unit: 7 } as const; export type Pack = keyof typeof PACK;
const SIZE: Record<Pack, [number, number, number]> = { box: [0.19, 0.28, 0.07], bag: [0.2, 0.26, 0.09], tin: [0.085, 0.12, 0.085], bottle: [0.095, 0.29, 0.095], carton: [0.095, 0.24, 0.095], clean: [0.15, 0.26, 0.09], frozen: [0.23, 0.17, 0.1], unit: [0.2, 0.26, 0.1] };
const packs = () => std('shoppacksmap', () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d')!, r = rng(77); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let v = 0; v < 8; v++) for (let u = 0; u < 16; u++) { g.save(); g.translate(u * 128, v * 128); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); const col = HUES[(u * 5 + v * 3) % 16], pale = '#e6ddc4', t = NAMES[v][u], ink = v === 7 ? '' : (u + v) % 3 === 0 ? col : pale, bg = (u + v) % 3 === 0 ? pale : col;
    if (v === 7) { const white = u < 8 || u === 10 || u === 11; g.fillStyle = u >= 12 ? '#93301f' : white ? '#e9efee' : '#0b0e10'; g.fillRect(0, 0, 128, 128); g.fillStyle = white ? '#0b0e10' : '#e9efee'; F(g, 74); if (t) g.fillText(t, 64, 66); if (u < 8 || u > 11) g.fillRect(12, 112, 104, 3); }
    else { g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = HUES[(u * 7 + v * 5 + 3) % 16]; const k = u % 4; if (k === 0) { g.beginPath(); g.arc(64, 92, 30, 0, 7); g.fill(); } else if (k === 1) g.fillRect(0, 74, 128, 30); else if (k === 2) { g.beginPath(); g.moveTo(0, 128); g.lineTo(128, 62); g.lineTo(128, 128); g.fill(); } else for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(18 + r() * 92, 74 + r() * 42, 8 + r() * 7, 0, 7); g.fill(); }
      g.fillStyle = '#93301f'; g.fillRect(0, 0, 128, 21); g.fillStyle = '#f3e6c2'; F(g, 17); g.fillText('MORTY’S', 64, 12); g.fillStyle = ink; const W = t.split(' '), two = W.length > 1 && t.length > 7; F(g, two ? 27 : 33); if (two) { const h = Math.ceil(W.length / 2); g.fillText(W.slice(0, h).join(' '), 64, 38, 116); g.fillText(W.slice(h).join(' '), 64, 60, 116); } else g.fillText(t, 64, 48, 116); g.fillStyle = 'rgba(20,18,15,.35)'; g.fillRect(8, 118, 44, 3); g.fillRect(96, 112, 22, 10); } g.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t }); }) as T.MeshStandardMaterial;
export const goodsM = () => std('shopgoods', () => { const t = packs().map; return new T.MeshStandardMaterial({ map: t, roughness: 0.42, emissive: '#fff4e4', emissiveMap: t, emissiveIntensity: 0.1 }); }) as Mat;
/** the same goods behind lit glass */
export const chilled = () => std('shopchill', () => { const t = packs().map; return new T.MeshStandardMaterial({ map: t, roughness: 0.35, emissive: '#eaf6ff', emissiveMap: t, emissiveIntensity: 0.34 }); }) as Mat;
/** a pile of packs being built, each only the faces anyone can see */
export class Goods {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c = 1; private s = 0; private ox = 0; private oy = 0; private oz = 0;
  /** where the shelf stands. Fronts face +z before turning */
  from(x: number, y: number, z: number, turn = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(turn); this.s = Math.sin(turn); return this; }
  private q(v: number[][], n: number[][], u: number[][]) { for (const i of [0, 1, 2, 0, 2, 3]) { const [x, y, z] = v[i], m = n[i % n.length === i ? i : 0]; this.p.push(this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c); this.n.push(m[0] * this.c + m[2] * this.s, m[1], -m[0] * this.s + m[2] * this.c); this.u.push(...u[i]); } }
  /** one pack, `k` 0 to 15 says which */
  pack(kind: Pack, k: number, x: number, y: number, z: number, w = SIZE[kind][0], h = SIZE[kind][1], d = SIZE[kind][2], yaw = 0) {
    const U0 = (k % 16) / 16 + 0.0015, U1 = U0 + 1 / 16 - 0.003, V1 = 1 - PACK[kind] / 8 - 0.003, V0 = V1 - 1 / 8 + 0.006, uv = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], cy = Math.cos(yaw), sy = Math.sin(yaw), P = (a: number, b: number, c: number) => [x + a * cy + c * sy, y + b, z - a * sy + c * cy], N = (a: number, b: number, c: number) => [a * cy + c * sy, b, -a * sy + c * cy];
    if (kind === 'tin' || kind === 'bottle') { const n = fine() ? 5 : 3, neck = kind === 'bottle', H = neck ? h * 0.66 : h, R = w / 2, um = (t: number) => U0 + (U1 - U0) * t; for (let i = 0; i < n; i++) { const a = -HP + (i / n) * PI, e = -HP + ((i + 1) / n) * PI, A = [Math.sin(a), Math.cos(a)], E = [Math.sin(e), Math.cos(e)]; this.q([P(A[0] * R, 0, A[1] * R), P(E[0] * R, 0, E[1] * R), P(E[0] * R, H, E[1] * R), P(A[0] * R, H, A[1] * R)], [N(A[0], 0, A[1]), N(E[0], 0, E[1]), N(E[0], 0, E[1]), N(A[0], 0, A[1])], [[um(i / n), V0], [um((i + 1) / n), V0], [um((i + 1) / n), V1], [um(i / n), V1]]); if (neck) { const S = 0.3, v = V0 + 0.01; this.q([P(A[0] * R, H, A[1] * R), P(E[0] * R, H, E[1] * R), P(E[0] * R * S, h, E[1] * R * S), P(A[0] * R * S, h, A[1] * R * S)], [N(A[0], 0.5, A[1]), N(E[0], 0.5, E[1]), N(E[0], 0.5, E[1]), N(A[0], 0.5, A[1])], [[um(0.1), v], [um(0.3), v], [um(0.3), v + 0.004], [um(0.1), v + 0.004]]); } }
      const v = V1 - 0.004; this.q([P(-R * 0.8, neck ? h : H, R * 0.8), P(R * 0.8, neck ? h : H, R * 0.8), P(R * 0.8, neck ? h : H, -R * 0.8), P(-R * 0.8, neck ? h : H, -R * 0.8)].map((p, i) => (neck ? P([-1, 1, 1, -1][i] * R * 0.34, h, [1, 1, -1, -1][i] * R * 0.34) : p)), [N(0, 1, 0)], [[um(0.4), v], [um(0.5), v], [um(0.5), v + 0.002], [um(0.4), v + 0.002]]); return; }
    const X = w / 2, Z = d / 2, t = kind === 'bag' ? 0.35 : 1, e = V0 + 0.012, side = [[U0 + 0.004, V0], [U0 + 0.012, V0], [U0 + 0.012, V1], [U0 + 0.004, V1]]; this.q([P(-X, 0, Z), P(X, 0, Z), P(X, h, Z * t), P(-X, h, Z * t)], [N(0, 0, 1)], uv); this.q([P(X, 0, Z), P(X, 0, -Z), P(X, h, -Z * t), P(X, h, Z * t)], [N(1, 0, 0)], side); this.q([P(-X, 0, -Z), P(-X, 0, Z), P(-X, h, Z * t), P(-X, h, -Z * t)], [N(-1, 0, 0)], side); if (kind !== 'bag') this.q([P(-X, h, Z), P(X, h, Z), P(X, h, -Z), P(-X, h, -Z)], [N(0, 1, 0)], [[U0, e], [U1, e], [U1, e + 0.01], [U0, e + 0.01]]);
  }
  /** a stocked shelf: runs of the same thing two to five wide, a gap where someone bought the last one */
  row(kinds: Pack[], x0: number, x1: number, y: number, z: number, room: number, r: () => number, full = 0.94) {
    let x = x0; while (x < x1 - 0.05) { const kind = kinds[Math.floor(r() * kinds.length)], k = Math.floor(r() * 16), [w0, h0, d] = SIZE[kind], s = 0.86 + ((k * 7) % 5) * 0.07, w = w0 * s, h = Math.min(room - 0.02, h0 * (0.82 + ((k * 3) % 7) * 0.05)), n = 2 + Math.floor(r() * 4), up = kind === 'tin' && room > h * 2 + 0.03 ? 2 : 1; for (let i = 0; i < n && x + w < x1; i++, x += w + 0.008) { const gone = r() > full; if (gone) continue; for (let j = 0; j < up; j++) this.pack(kind, k, x + w / 2, y + j * h, z - (r() < 0.12 ? 0.07 : r() * 0.015), w, h, d, (r() - 0.5) * 0.05); if (fine() && kind !== 'tin' && kind !== 'bottle' && r() < 0.5) this.pack(kind, k, x + w / 2, y, z - d - 0.02, w, h, d); } x += 0.02 + r() * 0.03; }
  }
  into(b: B, m: Mat) { if (!this.p.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); b.add(m, g); }
}

/* ---------- floors that give the light back ---------- */
/** what a floor can see itself in: [x0, z0, x1, z1, top, kind]. Kinds: 0 dark, 1 a lit fridge, 2 a stocked shelf, 3 a warm shop window */
export type Seen = [number, number, number, number, number, number];
const MIRROR = `uniform sampler2D sky,front,bumps;uniform float time;uniform vec4 bx[NB];uniform vec2 bk[NB];varying vec3 W;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.17);}
vec3 look(vec3 o,vec3 R,float soft){
  float best=1e4;vec3 c=OUT;
  for(int i=0;i<NB;i++){vec2 inv=1./(R.xz+vec2(1e-5)),a=(bx[i].xy-o.xz)*inv,b=(bx[i].zw-o.xz)*inv,lo=min(a,b),hi=max(a,b);float n=max(lo.x,lo.y),f=min(hi.x,hi.y);if(n>f||n<0.||n>best)continue;vec3 p=o+R*n;if(p.y>bk[i].x)continue;best=n;float side=lo.x>lo.y?p.z:p.x,k=bk[i].y;
    if(k<.5)c=vec3(.012,.014,.017);
    else if(k<1.5){float d=abs(fract(side/.78)-.5),m=smoothstep(.5-soft*.12,.44-soft*.2,d),s=.75+.25*smoothstep(0.,.06+soft*.1,abs(fract(p.y/.4)-.5));vec3 q=mix(vec3(.72,.9,1.),vec3(.95,.72,.5)*(.5+h2(floor(vec2(side*4.,p.y/.4)))),.35);c=q*(.15+m*s*1.05)*step(.12,p.y);}
    else if(k<2.5){vec2 g=floor(vec2(side*5.,p.y*3.));c=(vec3(.16,.13,.1)+.16*vec3(h2(g),h2(g+3.),h2(g+7.)))*smoothstep(.0,.2,p.y);}
    else c=vec3(1.,.8,.52)*.8;}
  EXTRA
  return c;}
void main(){vec2 P=W.xz;vec3 V=normalize(W-cameraPosition);vec4 bp=texture2D(bumps,P*.045);float pool=WET;vec2 n=(texture2D(bumps,P*.61+.3).rg-.5)*ROUGH;
  RAIN
  vec3 N=normalize(vec3(n.x,1.,n.y)),R=reflect(V,N);R.y=max(R.y,.02);R=normalize(R);float f=BASE+(1.-BASE)*pow(1.-max(0.,dot(-V,N)),POWER),soft=1.-pool;vec3 o=W,c=vec3(0.);
  for(int i=0;i<TAPS;i++){float q=(float(i)+.5)/float(TAPS)-.5;vec3 r=R;r.y=max(.015,r.y*(1.+q*soft*STRETCH)+q*soft*.05);c+=look(o,normalize(r),soft);}c/=float(TAPS);
  gl_FragColor=vec4(c,clamp(f*(SHOW),0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function mirror(d: Record<string, string>, u: Record<string, T.IUniform>, list: Seen[]): T.ShaderMaterial {
  let f = MIRROR; for (const k of Object.keys(d)) f = f.replace(new RegExp(`\\b${k}\\b`, 'g'), d[k]); return new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, defines: { NB: list.length, TAPS: fine() ? 5 : 2 }, uniforms: { ...u, bx: { value: list.map((s) => new T.Vector4(s[0], s[1], s[2], s[3])) }, bk: { value: list.map((s) => new T.Vector2(s[4], s[5])) } }, vertexShader: 'varying vec3 W;void main(){vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: f });
}
let bumpT: T.DataTexture | null = null; const bumps = () => { if (!bumpT) { const n = 256, a = noise(n, 6, 5, 71), b = noise(n, 7, 5, 13), c = noise(n, 4, 6, 29), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; } bumpT = new T.DataTexture(d, n, n); bumpT.wrapS = bumpT.wrapT = T.RepeatWrapping; bumpT.magFilter = T.LinearFilter; bumpT.minFilter = T.LinearMipmapLinearFilter; bumpT.generateMipmaps = true; bumpT.needsUpdate = true; } return bumpT; };
export const clock = { value: 0 };
/** the wire of a basket: thin bars, a cross wire every hand's width. One picture is 9 cm */
export const wireM = () => std('shopwire', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#c3c8c9'; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 12, 0, 8, 128); x.fillRect(0, 58, 128, 10); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, alphaTest: 0.22, side: T.DoubleSide, roughness: 0.3, metalness: 0.6 }); }) as Mat;
const SKYUV = 'vec2(atan(R.z,-R.x)/6.2831853,.5+asin(clamp(R.y,-1.,1.))/3.1415927)';
/** standing water and wet asphalt outside: the shop front, the lit canopy and the sky, dragged out long, with rain landing in it */
export const wet = (sky: T.Texture, front: T.Texture, canopy: number[], list: Seen[]) => mirror({
  OUT: `textureLod(sky,${SKYUV},2.).rgb*1.1`, WET: 'smoothstep(.50,.60,bp.b)', ROUGH: '(.055+.05*(1.-pool))', BASE: '.10', POWER: '3.2', STRETCH: '1.1', SHOW: '.62+.36*pool',
  EXTRA: `if(R.z<0.&&o.z>6.75){float t=(6.75-o.z)/R.z;vec3 p=o+R*t;if(t<best&&p.y<9.&&abs(p.x)<18.){c=textureLod(front,vec2((p.x+18.)/36.,p.y/9.),soft*2.6+t*.03).rgb*1.5;best=t;}}
  {float t=(${canopy[4].toFixed(2)}-o.y)/R.y;vec3 p=o+R*t;if(t<best&&p.x>(${canopy[0].toFixed(2)})&&p.x<${canopy[2].toFixed(2)}&&p.z>${canopy[1].toFixed(2)}&&p.z<${canopy[3].toFixed(2)}){vec2 g=vec2((p.x-(${canopy[0].toFixed(2)}))/2.7333,(p.z-(${canopy[1].toFixed(2)}))/2.2),q=abs(fract(g)-.5);float e=.05+soft*.12;c=mix(vec3(.05,.048,.044),vec3(1.35,1.2,.98),smoothstep(.30+e,.30-e,q.x)*smoothstep(.17+e,.17-e,q.y));}}`,
  RAIN: fine() ? 'for(int k=0;k<2;k++){vec2 g=P*(1.9+float(k)*1.3)+float(k)*7.3,i=floor(g),e=fract(g)-.5;float a=h2(i+13.),t=fract(time*(.8+a*.5)+a*7.);vec2 z=e-(vec2(h2(i+.3+floor(time*(.8+a*.5)+a*7.)),h2(i+5.7+floor(time*(.8+a*.5)+a*7.)))-.5)*.5;float l=length(z)+1e-4,w=l-t*.32;n+=z/l*sin(w*70.)*exp(-abs(w)*34.)*(1.-t)*(.05+.16*pool);}' : '',
}, { sky: { value: sky }, front: { value: front }, bumps: { value: bumps() }, time: clock }, list);
/** the shop's buffed floor: ceiling panels, fridges and shelves in it */
export const gloss = (list: Seen[], lamps: string) => mirror({ OUT: 'vec3(.13,.125,.115)', WET: '.55+.4*smoothstep(.4,.6,bp.b)', ROUGH: '.012', BASE: '.07', POWER: '3.6', STRETCH: '.55', SHOW: '.95', RAIN: '', EXTRA: `{float t=(3.88-o.y)/R.y;vec3 p=o+R*t;if(t<best){${lamps}}}` }, { sky: { value: null }, front: { value: null }, bumps: { value: bumps() }, time: clock }, list);

/* ---------- rain ---------- */
/** falling streaks. Each drop is [x, z, top, bottom, brightness, warmth] and loops for ever */
export function rain(drops: number[][]): T.Mesh {
  const n = drops.length, a = new Float32Array(n * 18), c = new Float32Array(n * 24), d = new Float32Array(n * 12), cs = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]; drops.forEach(([x, z, y1, y0], i) => cs.forEach(([s, e], j) => { const q = i * 6 + j; a.set([x, 0, z], q * 3); c.set([s, e, (i * 0.618034) % 1, 0.8 + ((i * 7) % 5) * 0.1], q * 4); d.set([y1, y0], q * 2); })); const l = new Float32Array(n * 12); drops.forEach(([, , , , k, w], i) => { for (let j = 0; j < 6; j++) l.set([k, w], (i * 6 + j) * 2); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('c', new T.BufferAttribute(c, 4)); g.setAttribute('d', new T.BufferAttribute(d, 2)); g.setAttribute('l', new T.BufferAttribute(l, 2));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: clock }, vertexShader: 'attribute vec4 c;attribute vec2 d,l;uniform float time;varying vec2 U;varying vec3 C;void main(){float h=d.x-d.y,y=d.x-mod(c.z*h+time*8.5*c.w,h);vec3 p=vec3(position.x+(y-d.y)*.05,y+c.y*.55,position.z+(y-d.y)*.02);vec4 e=viewMatrix*vec4(p,1.);e.x+=c.x*max(.0045,-e.z*.0011);U=c.xy;float far=smoothstep(.6,2.5,-e.z)*1.7;C=mix(vec3(.55,.68,.85),vec3(1.,.82,.58),l.y)*l.x*far;gl_Position=projectionMatrix*e;}', fragmentShader: 'varying vec2 U;varying vec3 C;void main(){vec2 u=clamp(U,vec2(-1.,0.),vec2(1.));float k=(1.-abs(u.x))*u.y*(1.-u.y)*4.;gl_FragColor=vec4(C*k,1.);}' }));
  m.frustumCulled = false; m.renderOrder = 4; m.userData.name = 'rain'; return m;
}
export { T, Q, at, cyl, glow, rng, skin, std, uvBox, noise, Batch, X };
export { cb } from './kit_in';
/** four soft lights to lay on floors and walls, so they cost four draws and not forty */
import { shine } from './kit_in';
export const spill = { warm: () => shine('#ffd29a', 0.27), faint: () => shine('#ffd9a0', 0.12), white: () => shine('#dfeaff', 0.2), cold: () => shine('#8cc6ff', 0.12) };
