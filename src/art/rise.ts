// What Rise looks like: a hospital roof at first light, wet concrete, white and teal paint, warm rooms, the city a long way down.
import * as T from 'three';
import { Batch, Q, earth, glow, metal, paint, rng, skin, uvBox } from './materials.js';
import { cyl, puddles, sky, sun } from './pieces.js';
import { RISE } from '../sim/maps';
import { BITE, HELI, PAD, PIT, ROOF, ROOM, SUITE, SUITE_GAPS, WARD, WARD_GAPS, ground } from '../sim/map_rise';
import type { Solid } from '../sim/solid';

const PI = Math.PI, DOWN = -62;
type G2 = CanvasRenderingContext2D;
/** a drawing that repeats every so many metres */
const tiled = (draw: (g: G2, w: number, h: number) => void, w: number, h: number, o = {}) => { const m = paint(draw, w, h, o) as T.MeshStandardMaterial; m.map!.wrapS = m.map!.wrapT = T.RepeatWrapping; return m; };

function city(s: T.Scene, far: Batch) {
  const r = rng(77), W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, d = g.createLinearGradient(0, 0, 0, H);
  for (const [k, q] of [[0, '#4d6175'], [0.3, '#8296a4'], [0.5, '#c9b7a8'], [0.57, '#b9b4b0'], [0.68, '#8c9aa3'], [1, '#76858f']] as const) d.addColorStop(k, q); g.fillStyle = d; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.42, l = 60 + r() * 220; g.fillStyle = `rgba(${r() < 0.5 ? '60,76,92' : '222,200,186'},.07)`; for (const q of [-W, 0, W]) { g.beginPath(); g.ellipse(x + q, y, l, 4 + r() * 12, 0, 0, 7); g.fill(); } }
  // three rows of rooftops, paler the further off
  for (const [n, y, tall, col] of [[70, 0.56, 90, '#a5abb0'], [48, 0.6, 105, '#8b969e'], [34, 0.66, 110, '#72808a']] as const) for (let i = 0; i < n; i++) { const x = r() * W, w = 10 + r() * 24, h = tall * (0.25 + r() * r()); g.fillStyle = col; g.fillRect(x, y * H - h, w, H); g.fillStyle = 'rgba(255,214,150,.4)'; for (let k = 0; k < 7; k++) if (r() < 0.6) g.fillRect(x + 2 + r() * (w - 4), y * H - h + 4 + r() * h, 1.5, 2); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; const dome = new T.Mesh(new T.CylinderGeometry(170, 170, 300, 32, 1, true), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false })); dome.position.y = 25; dome.userData.own = 1; s.add(dome);
  const lid = new T.Mesh(new T.CircleGeometry(170, 24).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#4d6175', fog: false })); lid.position.y = 150; s.add(lid);
  // one block of streets, repeated: the lights of early traffic
  const street = tiled((x, w, h) => { x.fillStyle = '#39434a'; x.fillRect(0, 0, w, h); x.fillStyle = '#4e5a61'; x.fillRect(40, 40, w - 40, h - 40); for (let i = 0; i < 14; i++) { x.fillStyle = ['#5c686e', '#465157', '#66716f'][i % 3]; x.fillRect(48 + r() * 150, 48 + r() * 150, 20 + r() * 36, 20 + r() * 36); } x.fillStyle = '#ffe2b0'; for (let i = 0; i < 9; i++) x.fillRect(10, r() * h, 4, 6), x.fillRect(r() * w, 10, 6, 4); x.fillStyle = '#ff6a50'; for (let i = 0; i < 9; i++) x.fillRect(26, r() * h, 4, 6), x.fillRect(r() * w, 26, 6, 4); }, 256, 256);
  far.add(street, uvBox(340, 0.2, 340, 1 / 36), 0, DOWN, 0);
  const face = tiled((x, w, h) => { x.fillStyle = '#77848b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = r() < 0.22 ? '#ffd9a0' : ['#3a4850', '#46565e', '#33414a'][Math.floor(r() * 3)]; x.fillRect(i * 32 + 5, j * 32 + 7, 22, 18); } }, 128, 128);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2 + r() * 0.15, l = 46 + r() * 58, w = 12 + r() * 11, h = 24 + r() * 30 + (l > 75 ? r() * 24 : 0); far.add(face, uvBox(w, h, w * (0.7 + r() * 0.6), 1 / 13), Math.cos(a) * l, DOWN + h / 2, Math.sin(a) * l, 0, r() < 0.5 ? 0 : 0.3); }
  // the hospital's own sides, going down
  const side = tiled((x, w, h) => { x.fillStyle = '#c3c9c6'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f7a77'; x.fillRect(0, h - 14, w, 9); for (let i = 0; i < 4; i++) { x.fillStyle = r() < 0.4 ? '#ffd9a0' : '#3b4a52'; x.fillRect(i * 32 + 4, 30, 24, 60); } }, 128, 128);
  const wall = (x0: number, z0: number, x1: number, z1: number) => far.add(side, uvBox(Math.abs(x1 - x0) || 0.1, -DOWN, Math.abs(z1 - z0) || 0.1, 1 / 4.4), (x0 + x1) / 2, DOWN / 2 - 0.02, (z0 + z1) / 2), { x0, x1, z0, z1 } = ROOF, B = BITE;
  wall(x0, z0, x1, z0); wall(x1, z0, x1, z1); wall(x0, z1, x1, z1); wall(x0, z0, x0, B.z0); wall(x0, B.z1, x0, z1); wall(x0, B.z0, B.x1, B.z0); wall(B.x1, B.z0, B.x1, B.z1); wall(x0, B.z1, B.x1, B.z1);
}

export function rise(s: T.Scene) {
  const b = new Batch(), far = new Batch(), r = rng(61); sky(s, '#8c9aa3', '#8f9ba2', 0.0085);
  const conc = earth('concrete'), roof = earth('asphalt'), white = skin('#d3d8d4', 0.42), teal = skin('#2b7f7b', 0.45), steel = metal('#98a2a4', 0.3), dark = skin('#20262a', 0.6), yellow = metal('#c98a1a', 0.35), red = skin('#a8402c', 0.5), linen = skin('#b9cfd0', 0.9), glass = skin('#121d24', 0.08, 0.5), warm = glow('#ffc37a', 1.7), cool = glow('#d5f4ff', 2.2), nano = glow('#5fe6ff', 2.4), black = skin('#0d1012', 0.35, 0.6);
  city(s, far);
  // floors: strips round the yard, the bite left out, vinyl indoors
  const floor = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y = 0, k = 0.22) => b.add(m, uvBox(x1 - x0, 0.1, z1 - z0, k), (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2), P = PIT, B = BITE, R = ROOF;
  floor(roof, R.x0, R.x1, R.z0, P.z0); floor(roof, R.x0, P.x0, P.z0, P.z1); floor(roof, P.x1, R.x1, P.z0, P.z1); floor(roof, R.x0, R.x1, P.z1, B.z0); floor(roof, B.x1, R.x1, B.z0, B.z1); floor(roof, R.x0, R.x1, B.z1, R.z1); floor(conc, P.x0, P.x1, P.z0, P.z1, P.y);
  const vinyl = tiled((x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 176 + r() * 18; x.fillStyle = (i + j) % 4 ? `rgb(${v - 12},${v},${v - 4})` : '#6fa39e'; x.fillRect(i * 32, j * 32, 31, 31); } for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(40,50,48,.12)'; x.fillRect(r() * w, r() * h, 2 + r() * 20, 1.5); } }, 128, 128, { roughness: 0.3 });
  for (const q of [WARD, SUITE]) floor(vinyl, q.x - q.w / 2 + 0.1, q.x + q.w / 2 - 0.1, q.z - q.d / 2 + 0.1, q.z + q.d / 2 - 0.1, 0.012, 0.42);
  puddles(s, b, Array.from({ length: 46 }, () => [(r() - 0.5) * 38, -19 + r() * 39, 0.5 + r() * 1.3, r() * 9]).filter(([x, z, q]) => [[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].every(([i, j]) => ground(x + i, z + j) === 0) && ![WARD, SUITE].some((w) => Math.abs(x - w.x) < w.w / 2 + q && Math.abs(z - w.z) < w.d / 2 + q)));

  const box = (m: T.Material, q: Solid, y0 = q.b ?? 0, y1 = q.h, grow = 0, k = 0.4) => b.add(m, uvBox(q.w + grow, y1 - y0, q.d + grow, k), q.x, (y0 + y1) / 2, q.z, 0, q.r ?? 0);
  /** a part placed in a solid's own frame */
  const on = (m: T.Material, g: T.BufferGeometry, q: Solid, x: number, y: number, z: number, rx = 0, rz = 0) => { const a = q.r ?? 0, c = Math.cos(a), n = Math.sin(a); b.add(m, g, q.x + x * c + z * n, y, q.z - x * n + z * c, rx, a, rz); };
  const fan = (q: Solid, x: number, z: number, y: number, R0: number) => { on(dark, cyl(R0, R0, 0.05, 18), q, x, y + 0.02, z); on(steel, new T.TorusGeometry(R0, 0.045, 5, 18).rotateX(PI / 2), q, x, y + 0.05, z); for (let i = 0; i < 2; i++) on(steel, uvBox(i ? 0.09 : R0 * 1.9, 0.02, i ? R0 * 1.9 : 0.09), q, x, y + 0.055, z); };
  const mast = (q: Solid, dir: number, len: number) => {
    box(dark, q, 0, q.h, -0.62); for (const i of [-1, 1]) for (const j of [-1, 1]) b.add(yellow, uvBox(0.16, q.h, 0.16), q.x + i * 0.67, q.h / 2, q.z + j * 0.67);
    for (let y = 0.8, k = 0; y < q.h; y += 1.35, k++) for (const a of [0, 1, 2, 3]) { const c = Math.cos((a * PI) / 2), n = Math.sin((a * PI) / 2); b.add(yellow, uvBox(1.34, 0.08, 0.08), q.x + n * 0.67, y, q.z + c * 0.67, 0, (a * PI) / 2); if (y + 1.3 < q.h) b.add(yellow, uvBox(1.86, 0.07, 0.07), q.x + n * 0.67, y + 0.67, q.z + c * 0.67, 0, (a * PI) / 2, k % 2 ? 0.78 : -0.78); }
    // cab, boom, counterweight, hook: far over everyone's head
    const put = (m: T.Material, g: T.BufferGeometry, l: number, y: number, o = 0, rz = 0) => far.add(m, g, q.x + Math.cos(dir) * l + Math.sin(dir) * o, q.h + y, q.z - Math.sin(dir) * l + Math.cos(dir) * o, 0, dir, rz);
    put(yellow, uvBox(2, 0.6, 2), 0, 0.3); put(white, uvBox(1.5, 1.7, 1.3), 0.6, 1.4, 1.5); put(glass, uvBox(0.1, 1, 1.1), 1.36, 1.5, 1.5); put(yellow, uvBox(0.3, 4.4, 0.3), 0, 2.6); for (const o of [-0.55, 0.55]) put(yellow, uvBox(len + 6, 0.16, 0.16), len / 2 - 3, 0.9, o); put(yellow, uvBox(len, 0.14, 0.14), len / 2, 1.9);
    for (let l = 0.8; l < len - 1; l += 1.5) { put(yellow, uvBox(1.75, 0.08, 0.08), l, 1.4, 0.28, (l / 1.5) % 2 < 1 ? 0.65 : -0.65); put(yellow, uvBox(0.08, 0.08, 1.1), l, 0.9); } put(conc, uvBox(2, 1.8, 1.6), -5, 0.2); const a = Math.atan2(2.9, len * 0.72); put(dark, uvBox(Math.hypot(2.9, len * 0.72), 0.05, 0.05), len * 0.36, 3.3, 0, -a); put(dark, uvBox(6, 0.05, 0.05), -2.6, 2.9, 0, 0.72); put(dark, uvBox(0.04, 4.5, 0.04), len * 0.62, -1.4); put(red, uvBox(0.5, 0.7, 0.3), len * 0.62, -3.8); put(glow('#ff4a30', 3), uvBox(0.2, 0.2, 0.2), 0, 4.9);
  };
  let cranes = 0;
  for (const q of RISE.solids) { const lo = q.b ?? 0, L = q.w > q.d; switch (q.kind) {
    case 'wall': case 'lintel': case 'sill': box(white, q, Math.max(0, lo)); if (lo < 0.5) box(teal, q, 0, 0.95, 0.014); box(dark, q, Math.max(0, lo), Math.max(0, lo) + 0.09, 0.024); break;
    case 'parapet': box(conc, q, 0); b.add(steel, uvBox(q.w + 0.08, 0.05, q.d + 0.08), q.x, q.h + 0.005, q.z); break;
    case 'kerb': b.add(yellow, uvBox(q.w, 0.02, q.d), q.x, 0.005, q.z); break;
    case 'rail': for (const y of [q.h - 0.04, (q.h + lo) / 2]) b.add(yellow, uvBox(Math.max(0.05, q.w), 0.05, Math.max(0.05, q.d)), q.x, y, q.z); { const l = Math.max(q.w, q.d), n = Math.max(1, Math.round(l / 1.3)); for (let i = 0; i <= n; i++) b.add(yellow, uvBox(0.05, q.h - lo, 0.05), q.x + (L ? (i / n - 0.5) * (l - 0.05) : 0), (q.h + lo) / 2, q.z + (L ? 0 : (i / n - 0.5) * (l - 0.05))); } break;
    case 'grate': case 'platform': box(steel, q); for (let i = 0.3; i < Math.max(q.w, q.d); i += 0.3) b.add(dark, uvBox(L ? 0.04 : q.w, 0.012, L ? q.d : 0.04), q.x + (L ? i - q.w / 2 : 0), q.h, q.z + (L ? 0 : i - q.d / 2)); break;
    case 'deck': { box(conc, q); const top = paint((g: G2, w: number) => { g.fillStyle = '#566167'; g.fillRect(0, 0, w, w); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,28,32' : '150,160,162'},.08)`; g.fillRect(r() * w, r() * w, r() * 60, r() * 20); } g.strokeStyle = '#e4e8e4'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, w - 28); g.strokeStyle = '#d9a43a'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w * 0.34, 0, 7); g.stroke(); g.fillStyle = '#e4e8e4'; g.font = `700 ${w * 0.42}px "Saira Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, w / 2); }, 512, 512, { roughness: 0.4 }); b.add(top, new T.PlaneGeometry(q.w, q.d).rotateX(-PI / 2), q.x, q.h + 0.006, q.z); for (let i = 0; i < 7; i++) for (const e of [-1, 1]) b.add(cool, uvBox(0.1, 0.05, 0.1), q.x + (i / 6 - 0.5) * (q.w - 0.2), q.h + 0.02, q.z + e * (q.d / 2 - 0.06)); break; }
    case 'plant': box(white, q); for (let y = 0.3; y < 2; y += 0.17) b.add(steel, uvBox(q.w * 0.6, 0.05, q.d + 0.02), q.x, y, q.z); for (const i of [-1, 1]) for (const j of [-1, 1]) b.add(steel, uvBox(0.26, q.h, 0.26), q.x + i * (q.w / 2 - 0.12), q.h / 2, q.z + j * (q.d / 2 - 0.12)); b.add(teal, uvBox(q.w + 0.02, 0.18, q.d + 0.02), q.x, 2.1, q.z); break;
    case 'landing': box(conc, q); box(teal, q, 2.3, 2.6, 0.02); break;
    case 'stair': box(conc, q); b.add(yellow, uvBox(q.w + 0.01, 0.03, q.d + 0.01), q.x, q.h - 0.02, q.z); b.add(steel, uvBox(q.w - 0.06, 0.012, q.d - 0.06), q.x, q.h, q.z); break;
    case 'rim': box(conc, q); b.add(teal, uvBox(q.w + 0.05, 0.07, q.d + 0.05), q.x, q.h - 0.03, q.z); break;
    case 'lip': box(conc, q, lo, q.h - 0.002); break;
    case 'low': box(conc, q); b.add(steel, uvBox(q.w + 0.06, 0.05, q.d + 0.06), q.x, q.h - 0.02, q.z); break;
    case 'hut': box(white, q); box(teal, q, 0, 0.5, 0.02); b.add(steel, uvBox(q.w + 0.2, 0.12, q.d + 0.2), q.x, q.h, q.z); b.add(dark, uvBox(0.95, 2, q.d + 0.03), q.x, 1.02, q.z); b.add(warm, uvBox(0.4, 0.12, q.d + 0.1), q.x, 2.18, q.z); break;
    case 'crane-leg': mast(q, cranes++ ? 2.75 : -0.12, 17); break;
    case 'footing': box(conc, q); break;
    case 'stand': box(steel, q, 0, 1.7); for (let x = -1; x <= 1; x += 0.4) b.add(dark, uvBox(0.05, 1.6, q.d + 0.02), q.x + x, 0.85, q.z); box(yellow, q, 1.7, 1.8, 0.02); break;
    case 'tank': case 'oxygen': { const m = q.kind === 'tank' ? teal : white, R0 = Math.min(q.w, q.d) / 2, l = Math.max(q.w, q.d), y = q.h - R0; box(dark, q, 0, 0.25); box(steel, q, 0.25, y, -0.12); const g = new T.CapsuleGeometry(R0, l - R0 * 1.3, 5, 16).rotateX(PI / 2); b.add(m, L ? g.rotateY(PI / 2) : g, q.x, y, q.z); for (const e of [-0.3, 0, 0.3]) { const t = new T.TorusGeometry(R0 + 0.005, 0.04, 5, 18); b.add(q.kind === 'tank' ? steel : teal, L ? t.rotateY(PI / 2) : t, q.x + (L ? e * l : 0), y, q.z + (L ? 0 : e * l)); } break; }
    case 'power': box(teal, q, 0.12, q.h, -0.02); box(dark, q, 0, 0.12); for (let y = 0.5; y < 1.6; y += 0.16) b.add(dark, uvBox(q.w, 0.07, q.d * 0.5), q.x - 0.01, y, q.z + 0.4); fan(q, 0, -0.6, q.h - 0.02, 0.5); b.add(nano, uvBox(q.w, 0.05, 0.25), q.x - 0.01, 1.5, q.z - 0.9); break;
    case 'skylight': box(steel, q, 0, 0.5); box(warm, q, 0.5, q.h - 0.04, -0.1); for (let i = -2; i <= 2; i++) on(steel, uvBox(q.w, 0.56, 0.06), q, 0, 0.77, (i / 2) * (q.d / 2 - 0.03)); box(steel, q, q.h - 0.06, q.h, -0.02); break;
    case 'cooler': box(steel, q); for (let y = lo + 0.3; y < q.h - 0.3; y += 0.18) box(dark, q, y, y + 0.08, 0.015); for (const i of [-0.55, 0.55]) for (const j of [-0.55, 0.55]) fan(q, i, j, q.h, 0.45); break;
    case 'duct': box(steel, q); for (const e of [-0.32, 0, 0.32]) b.add(steel, uvBox(L ? 0.06 : q.w + 0.05, q.h - lo, L ? q.d + 0.05 : 0.06), q.x + (L ? e * q.w : 0), (q.h + lo) / 2, q.z + (L ? 0 : e * q.d)); break;
    case 'vent': box(steel, q, lo, q.h - 0.02, -0.04); for (let y = lo + 0.3; y < q.h - 0.2; y += 0.2) box(dark, q, y, y + 0.09); fan(q, 0, 0, q.h - 0.03, Math.min(q.w, q.d) * 0.36); break;
    case 'crate': box(steel, q); box(teal, q, lo + 0.35, lo + 0.65, 0.01); break;
    case 'drums': for (const i of [-0.45, 0.4]) for (const j of [-0.32, 0.32]) b.add(j > 0 ? teal : red, cyl(0.33, 0.33, q.h, 14), q.x + i, q.h / 2, q.z + j); break;
    case 'bed': { const z = q.label === 'z'; box(steel, q, 0.2, 0.42, -0.1); box(white, q, 0.42, 0.62); box(linen, q, 0.62, q.h, -0.05); b.add(white, uvBox(z ? 0.6 : 0.4, 0.08, z ? 0.4 : 0.6), q.x - (z ? 0 : 0.75), q.h, q.z - (z ? 0.75 : 0)); for (const i of [-1, 1]) for (const j of [-1, 1]) b.add(dark, uvBox(0.08, 0.2, 0.08), q.x + i * (q.w / 2 - 0.1), 0.1, q.z + j * (q.d / 2 - 0.1)); break; }
    case 'screen': box(teal, q, 0.06, q.h - 0.05, 0); box(steel, q, q.h - 0.06, q.h, 0.03); for (const e of [-0.5, 0.5]) b.add(steel, uvBox(0.06, q.h, 0.06), q.x + (L ? e * q.w : 0), q.h / 2, q.z + (L ? 0 : e * q.d)); break;
    case 'cabinet': box(white, q); b.add(glass, uvBox(q.w * 0.8, 0.8, q.d * (L ? 1.03 : 0.8)), q.x, 1.35, q.z); b.add(glass, uvBox(q.w * (L ? 0.8 : 1.03), 0.8, q.d * 0.8), q.x, 1.35, q.z); break;
    case 'desk': box(white, q, 0, q.h - 0.08, -0.04); box(teal, q, q.h - 0.08, q.h); b.add(dark, uvBox(0.4, 0.28, 0.06), q.x, q.h + 0.16, q.z); break;
    case 'trolley': box(steel, q, 0.12, q.h, -0.02); box(red, q, 0.5, 0.75, 0); break;
    case 'table': box(steel, q, 0, 0.7, -0.3); box(teal, q, 0.7, q.h); // the lamp hangs under the skylight frame, clear of heads
      b.add(steel, uvBox(0.07, 0.5, 0.07), q.x, 2.85, q.z); b.add(white, cyl(0.5, 0.42, 0.14, 16), q.x, 2.56, q.z).add(cool, cyl(0.36, 0.36, 0.02, 14), q.x, 2.48, q.z); break;
    case 'sinks': box(steel, q); for (const e of [-0.32, 0, 0.32]) b.add(dark, uvBox(0.55, 0.02, 0.34), q.x + e * q.w, q.h, q.z).add(white, uvBox(0.04, 0.3, 0.04), q.x + e * q.w, q.h + 0.14, q.z + 0.2); break;
    case 'monitor': box(white, q, 0, 1.05, -0.12); box(dark, q, 1.05, q.h); b.add(nano, uvBox(0.44, 0.03, 0.62), q.x, 1.38, q.z).add(nano, uvBox(0.62, 0.03, 0.44), q.x, 1.28, q.z); break;
    case 'chairs': box(steel, q, 0, 0.4, -0.12); box(teal, q, 0.4, q.h); break;
    case 'post': box(white, q); box(teal, q, 0, 0.95, 0.02); break;
    case 'heli': break;
    case 'ceiling': if (!q.soft) { box(white, q, lo, lo + 0.06); box(roof, q, lo + 0.06, q.h); } break;
  } }

  // roof openings: bent bars over the ward, glazing bars over the suite. The net is what keeps people in
  for (const [gaps, step, t, m] of [[WARD_GAPS, 0.5, 0.025, dark], [SUITE_GAPS, 0.8, 0.05, white]] as const) for (const g of gaps) { for (let x = g.x - g.w / 2; x <= g.x + g.w / 2 + 0.01; x += step) b.add(m, uvBox(t, t, g.d), x, ROOM + 0.3, g.z); for (let z = g.z - g.d / 2; z <= g.z + g.d / 2 + 0.01; z += step) b.add(m, uvBox(g.w, t, t), g.x, ROOM + 0.32, z); if (t < 0.03) for (let i = 0; i < 16; i++) { const e = i % 4, u = r() - 0.5; b.add(conc, uvBox(0.3 + r() * 0.5, 0.2 + r() * 0.15, 0.3 + r() * 0.5), g.x + (e < 2 ? u * g.w : (e - 2.5) * g.w), ROOM + 0.2, g.z + (e < 2 ? (e - 0.5) * g.d : u * g.d), 0, r() * 3); } }
  // strip lights along the ceilings
  for (const [x, z] of [[-1.6, -12.4], [4.6, -12], [-5.3, -12], [9.4, -12.2], [-3.9, 11.6], [2.4, 11.8], [8.7, 11.6], [2, 17.4]]) b.add(warm, uvBox(1.3, 0.04, 0.2), x, ROOM - 0.03, z);

  // the medevac helicopter, in its own frame: +z is the nose
  const H: Solid = { x: HELI.x, z: HELI.z, r: HELI.r, w: 1, d: 1, h: 0, kind: '' }, Y = PAD.h, h = (m: T.Material, w: number, t: number, d: number, x: number, y: number, z: number, rx = 0) => on(m, uvBox(w, t, d), H, x, Y + y, z, rx);
  h(white, 1.9, 1.35, 4.2, 0, 1.05, 0); h(teal, 1.92, 0.3, 4.21, 0, 0.75, 0); h(white, 1.5, 0.36, 3.4, 0, 1.9, -0.2); h(white, 1.5, 0.75, 1, 0, 0.75, 2.6); h(glass, 1.42, 0.62, 0.7, 0, 1.2, 2.4, 0.55); h(glass, 1.93, 0.55, 1.1, 0, 1.4, 1.1); h(glass, 1.93, 0.55, 1.3, 0, 1.4, -0.6); h(dark, 1.94, 1.1, 0.04, 0, 1, 0.3); h(white, 0.5, 0.5, 2.8, 0, 1.6, -3.5); h(teal, 0.16, 1.6, 0.9, 0, 2.1, -4.75); h(dark, 0.05, 1.3, 0.14, 0.16, 2.2, -4.8);
  for (const x of [-0.85, 0.85]) { h(dark, 0.1, 0.1, 3.6, x, 0.06, 0.2); h(dark, 0.08, 0.4, 0.08, x, 0.25, 1.2); h(dark, 0.08, 0.4, 0.08, x, 0.25, -0.9); } h(dark, 1.7, 0.36, 3, 0, 0.3, 0); h(steel, 0.18, 0.5, 0.18, 0, 2.3, -0.2);
  for (let i = 0; i < 4; i++) b.add(dark, uvBox(4.6, 0.05, 0.26), H.x + Math.cos(i * PI / 2 + 0.3) * 2.3, Y + 2.55, H.z - Math.sin(i * PI / 2 + 0.3) * 2.3, 0, i * PI / 2 + 0.3);

  // the machine's plating, climbing the near crane and the helipad's legs
  const hex = (x: number, y: number, z: number, side: number, k: number) => { const g = cyl(k, k * 0.92, 0.09, 6).rotateX(PI / 2); b.add(black, g, x, y, z, 0, side); if (r() < 0.22) b.add(nano, cyl(k * 0.45, k * 0.45, 0.1, 6).rotateX(PI / 2), x, y, z, 0, side); };
  for (let i = 0; i < 90; i++) { const y = 3.4 + r() * r() * 10, a = Math.floor(r() * 4), u = (r() - 0.5) * 1.35, c = Math.cos((a * PI) / 2), n = Math.sin((a * PI) / 2); hex(-14.8 + n * 0.73 + c * u, y, -10.7 + c * 0.73 - n * u, (a * PI) / 2, 0.12 + r() * 0.14); }
  for (const q of RISE.solids) if (q.kind === 'plant') for (let i = 0; i < 26; i++) { const sx = q.x < PAD.x ? 1 : -1, sz = q.z < PAD.z ? 1 : -1, y = r() * r() * 2.1 + 0.1, u = r() ** 1.6 * 1.7; if (i % 2) hex(q.x + sx * (q.w / 2 - u), y, q.z + sz * q.d / 2, 0, 0.1 + r() * 0.13); else hex(q.x + sx * q.w / 2, y, q.z + sz * (q.d / 2 - u), PI / 2, 0.1 + r() * 0.13); }

  const name = (w: number, hh: number, x: number, y: number, z: number, ry: number, a: string, sub = '') => { const m = paint((g: G2, W: number, Hh: number) => { g.fillStyle = '#e6ebe7'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#1f6f6c'; g.fillRect(0, Hh - 14, W, 14); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '700 84px "Saira Condensed"'; g.fillText(a, W / 2, sub ? 58 : 66, W - 40); if (sub) { g.font = '500 32px "Saira Condensed"'; g.fillText(sub, W / 2, 116, W - 40); } }, 1024, Math.round((1024 * hh) / w), { roughness: 0.5 }); b.add(m, uvBox(w, hh, 0.06, 1), x, y, z, 0, ry); const uv = b.m.get(m)![0].attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / hh); };
  name(9, 1.3, 1.5, 4.25, -11.5, 0, 'KESTREL POINT HOSPITAL', 'ROOFTOP WARD AND HELIPAD'); for (const x of [-2, 5]) b.add(steel, uvBox(0.1, 1, 0.1), x, 3.8, -11.6); name(3.4, 0.5, 1.9, 2.66, 10.58, PI, 'SURGERY');

  b.build(s); far.build(s, false);
  sun(s, [38, 26, 24], 24, 24, '#ffd2ae', 2.9, ['#b9cbdc', '#4f5557', 1.5]);
  for (const [x, z, k] of [[2, -13.4, 16], [-3.9, 13, 13], [8.7, 13, 13]]) { const l = new T.PointLight('#ffc588', k, 11, 1.8); l.position.set(x, 2.5, z); s.add(l); } void Q;
  return { tick() {} };
}
