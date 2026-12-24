// Mujin Auto-Rail's look: a Japanese metro that runs itself. White tile and blue-white light below, a maple park at dusk at one end, wet neon streets at the other.
// Every solid in the layout is drawn from the layout itself, so what looks solid is solid. The rest is trim, scenery and light.
import { T, Q, flatMetal, glow, uvBox, rbox, rng, Batch } from './materials.js';
import { cyl, sun } from './pieces.js';
import { mapOf } from '../sim/maps';
import { COURT, D, H, HX, HZ, P, POND, POND_Z, TRAIN, WELLS, Z } from '../sim/map_mujin';
import type { Solid } from '../sim/solid';

const M = {
  white: () => flatMetal('#c9d0d2', 0.42, 0), body: () => flatMetal('#b7c0c4', 0.3, 0.55), dark: () => flatMetal('#15191d', 0.35, 0.2), glass: () => flatMetal('#0a1118', 0.08, 0.5), steel: () => flatMetal('#6c767c', 0.42, 0.65), slate: () => flatMetal('#363f46', 0.6, 0), grey: () => flatMetal('#7e888c', 0.7, 0),
  floor: () => flatMetal('#8d979a', 0.32, 0), bed: () => flatMetal('#23282b', 0.9, 0), wet: () => flatMetal('#1b2027', 0.16, 0.15), kerb: () => flatMetal('#5a6167', 0.3, 0), ramp: () => flatMetal('#6d7276', 0.35, 0), roof: () => flatMetal('#20262b', 0.85, 0), ceil: () => flatMetal('#aab4b8', 0.7, 0), sand: () => flatMetal('#6f6657', 0.95, 0), stone: () => flatMetal('#57595a', 0.9, 0), bark: () => flatMetal('#2f241d', 0.95, 0), hedge: () => flatMetal('#26372a', 1, 0), wood: () => flatMetal('#6b4c33', 0.7, 0), amber: () => flatMetal('#c98a1e', 0.5, 0), blue: () => flatMetal('#2c5872', 0.7, 0), solar: () => flatMetal('#0e1f3d', 0.12, 0.6),
  leaf: (i: number) => flatMetal(['#8f2a1b', '#b4461d', '#c4702a'][i % 3], 0.95, 0), lamp: () => glow('#dcefff', 1.5), route: () => glow('#ffa726', 1.1), cyan: () => glow('#5fd8ff', 1.3), red: () => glow('#ff5a2a', 1.8),
};
const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
/** every sign on one sheet, so they all cost one draw */
const SIGNS = [['自動運行線', 'Automated Transit Line', '#0f2a3d', '#eaf6ff'], ['無人', 'MUJIN', '#d98a12', '#14181a'], ['東口', 'East Exit', '#e0b01c', '#14181a'], ['自動運行基地', 'Automated Depot', '#233038', '#ffc25a'], ['無人', 'Every seat is watched', '#10151a', '#7fe3ff'], ['東口', 'City Plaza', '#10151a', '#ffc25a'], ['自動運行線', 'Next train 0 min, 0 aboard', '#0b0f12', '#ffb03a'], ['無人', '', '#0b0f12', '#7fe3ff']];
const sheet = () => { const t = canvas(1024, 1024, (x) => { x.textAlign = 'center'; x.textBaseline = 'middle'; SIGNS.forEach(([ja, en, bg, fg], i) => { const y = i * 128; x.fillStyle = bg; x.fillRect(0, y, 1024, 128); x.fillStyle = '#ffa726'; if (i !== 1 && i !== 2) x.fillRect(0, y + 119, 1024, 9); x.fillStyle = fg; x.font = "600 66px 'Hiragino Sans','Yu Gothic','Noto Sans CJK JP','Noto Sans JP',sans-serif"; x.fillText(ja, en ? 270 : 512, y + 64, 440); x.font = "600 50px 'Saira Condensed',sans-serif"; x.fillText(en, 750, y + 66, 460); }); }); return new T.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.75, roughness: 0.4 }); };
/** lit windows, for the city beyond the edge */
const windows = () => { const r = rng(41), t = canvas(128, 256, (x) => { x.fillStyle = '#0c1016'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const k = r(); x.fillStyle = k < 0.16 ? '#ffd9a0' : k < 0.3 ? '#a9d6ff' : k < 0.36 ? '#ff7a4a' : '#19212a'; x.fillRect(i * 16 + 2, j * 16 + 3, 12, 9); } }); return new T.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 }); };
/** clean white tile, 25 cm across */
const whiteTile = () => { const r = rng(5); return new T.MeshStandardMaterial({ roughness: 0.28, map: canvas(256, 256, (x) => { x.fillStyle = '#8d989c'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 64; i++) { const k = 196 + Math.floor(r() * 14); x.fillStyle = `rgb(${k - 4},${k + 2},${k + 4})`; x.fillRect((i % 8) * 32 + 1, Math.floor(i / 8) * 32 + 1, 30, 30); } }) }); };
const grass = () => { const r = rng(9); return new T.MeshStandardMaterial({ roughness: 1, map: canvas(256, 256, (x) => { x.fillStyle = '#36422e'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { x.fillStyle = ['#2b3626', '#445238', '#4d5a3a', '#3a4530'][Math.floor(r() * 4)]; x.fillRect(r() * 256, r() * 256, 1.5, 3 + r() * 4); } for (let i = 0; i < 130; i++) { x.fillStyle = i % 2 ? '#8f2a1b' : '#b4561d'; x.fillRect(r() * 256, r() * 256, 4, 3); } }) }); };
const V = (x: number, z: number) => new T.Vector3(x, 0, z);
const shore = (pad = 0) => { const n = POND.length, z = (i: number) => POND_Z + i + 0.5 + (i ? (i === n - 1 ? 0.5 + pad : 0) : -0.5 - pad), L = POND.map(([a], i) => V(a - pad, z(i))), R = POND.map(([, b], i) => V(b + pad, z(i))); return new T.CatmullRomCurve3([...R, ...L.reverse()], true, 'centripetal').getPoints(64).slice(0, 64); };
const flat = (pts: T.Vector3[], holes: T.Vector3[][] = []) => { const v = (p: T.Vector3) => new T.Vector2(p.x, -p.z), s = new T.Shape(pts.map(v)); s.holes.push(...holes.map((h) => new T.Path(h.map(v)))); return new T.ShapeGeometry(s).rotateX(-Math.PI / 2); };

export function mujin(s: T.Scene) {
  const map = mapOf('mujin'), b = new Batch(), R = rng(77), signs = sheet(), city = windows(), turf = grass(), tiles = whiteTile(), N = Math.PI;
  // one solid's own space: x across, y up from its foot, z along
  const part = (q: Solid) => { const r = q.r ?? 0, c = Math.cos(r), n = Math.sin(r); return (m: T.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, round = 0) => b.add(m, round && Q.level > 0 ? rbox(w, h, d, round) : uvBox(w, h, d, 0.5), q.x + x * c + z * n, (q.b ?? 0) + y + h / 2, q.z - x * n + z * c, 0, r); };
  const board = (i: number, x: number, y: number, z: number, w: number, turn = 0) => { const g = new T.PlaneGeometry(w, w / 8), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setY(k, 1 - (i + 1 - u.getY(k)) / 8); b.add(signs, g, x, y, z, 0, turn); };
  const strip = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number, t = 0.02) => b.box(m, x1 - x0, t, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);

  for (const q of map.solids) {
    const p = part(q), { w, d } = q, top = q.h - (q.b ?? 0), wide = w > d, ew = wide ? 0 : 0.03, ed = wide ? 0.03 : 0;
    switch (q.kind) {
      case 'wall': case 'lintel': p(tiles, w, top, d); if (q.kind === 'lintel') p(M.route(), w + ew, 0.05, d + ed, 0, 0.12); else if (!q.b) p(M.blue(), w + ew, 0.18, d + ed); break;
      case 'ceiling': if (!q.soft) { p(M.ceil(), w, 0.12, d); p(M.roof(), w, 0.28, d, 0, 0.12); } break;
      case 'ground': if (q.z > 0) p(M.wet(), w, top, d); break;
      case 'curve': p(M.wet(), w, top, d); break;
      case 'ramp': p(M.ramp(), w, top, d); break;
      case 'landing': p(M.floor(), w, top, d); break;
      case 'step': case 'esc': { const [dx, dz] = q.label!.split(',').map(Number), e = q.kind === 'esc'; p(e ? M.dark() : M.grey(), w, top, d); p(e ? M.route() : M.amber(), dx ? 0.05 : w, 0.012, dz ? 0.05 : d, -dx * 0.17, top, -dz * 0.17); break; }
      case 'psd': case 'cab': p(M.body(), w, top, d); if (q.b) { p(M.route(), w + ew, 0.06, d + ed, 0, 0.1); break; } if (Math.max(w, d) > 0.7) p(M.glass(), wide ? w - 0.3 : w + 0.03, 1.05, wide ? d + 0.03 : d - 0.3, 0, 1.05); p(M.route(), w + ew, 0.07, d + ed, 0, 0.82); p(M.dark(), w + ew, 0.3, d + ed); p(M.dark(), w + ew, 0.42, d + ed, 0, 2.45); break;
      case 'carroof': case 'depot': p(q.kind === 'depot' ? M.roof() : M.white(), w, q.kind === 'depot' ? top : 0.1, d); for (const k of [-1, 1]) p(M.lamp(), 0.13, 0.03, d - 1, k * w * 0.2, -0.03); break;
      case 'seat': p(M.blue(), w, 0.12, d, 0, 0.33); p(M.steel(), w * 0.8, 0.33, d); break;
      case 'pillar': p(M.white(), w, top, d); p(M.route(), w + 0.02, 0.07, d + 0.02, 0, 2.3); p(M.dark(), w + 0.03, 0.25, d + 0.03); break;
      case 'control': p(M.dark(), w, top, d); p(M.glass(), w + 0.03, 1.1, d + 0.03, 0, 1); for (const y of [0.96, 2.12]) p(M.cyan(), w + 0.04, 0.03, d + 0.04, 0, y); for (let i = 0; i < 5; i++) p(M.route(), 0.32, 0.05 + 0.1 * (i % 3), d + 0.05, -1.2 + i * 0.6, 1.3); break;
      case 'board': p(M.dark(), w, top, d); p(M.cyan(), w + 0.02, 0.03, d + 0.02, 0, 0.5); for (const k of [1, -1]) { board(6, q.x, 1.75, q.z + k * (d / 2 + 0.012), w - 0.1, k > 0 ? 0 : N); board(q.z > Z.hall ? 5 : 4, q.x, 2.12, q.z + k * (d / 2 + 0.012), w - 0.1, k > 0 ? 0 : N); } break;
      case 'bench2': p(M.steel(), w * 0.9, 0.42, d * 0.7); p(M.wood(), w, 0.1, d, 0, 0.42); p(M.wood(), wide ? w : 0.1, 0.45, wide ? 0.1 : d, 0, top - 0.45); break;
      case 'bench': p(M.stone(), w * 0.8, top - 0.1, d * 0.7); p(M.wood(), w, 0.1, d, 0, top - 0.1); break;
      case 'bot': p(M.dark(), w, 0.3, d, 0, 0, 0, 0.05); p(M.white(), w * 0.92, top - 0.55, d * 0.92, 0, 0.28, 0, 0.09); p(M.glass(), w * 0.8, 0.27, d * 0.8, 0, top - 0.27, 0, 0.06); p(M.route(), w * 0.82, 0.035, d * 0.82, 0, top - 0.17); break;
      case 'crate': case 'cradle': case 'desk': p(M.slate(), w, top, d, 0, 0, 0, 0.04); p(M.steel(), w + 0.02, 0.07, d + 0.02, 0, top * 0.72); p(M.amber(), w * 0.3, 0.07, d + 0.03, 0, top * 0.4); break;
      case 'part': p(M.white(), w, top, d); p(M.cyan(), w + 0.02, 0.03, d + 0.02, 0, 1.6); break;
      case 'rack': case 'charger': case 'power': case 'cabinet': case 'vent': p(M.dark(), w, top, d, 0, 0, 0, 0.03); for (let y = 0.25; y < top - 0.15; y += 0.24) p(q.kind === 'rack' ? (R() < 0.3 ? M.red() : M.cyan()) : M.steel(), w + 0.02, q.kind === 'rack' ? 0.025 : 0.07, d * 0.8, 0, y); break;
      case 'pipes': for (let y = 0; y < 3; y++) p(y === 1 ? M.amber() : M.steel(), w, top / 3 - 0.04, d, 0, (y * top) / 3 + 0.02, 0, 0.18); break;
      case 'core': b.add(M.dark(), cyl(0.94, 0.94, top, 8), q.x, top / 2, q.z, 0, N / 8); [0.5, 1.15, 1.8, 2.45, 3.3].forEach((y, i) => b.add(i % 2 ? M.cyan() : M.red(), cyl(0.96, 0.96, 0.06, 8), q.x, y, q.z, 0, N / 8)); break;
      case 'gate': p(M.white(), w, top - 0.05, d, 0, 0, 0, 0.05); p(M.cyan(), w * 0.7, 0.05, d * 0.8, 0, top - 0.05); p(M.dark(), w + 0.02, 0.4, d * 0.6, 0, 0.3); break;
      case 'vend': p(M.body(), w, top, d, 0, 0, 0, 0.04); p(M.lamp(), wide ? w * 0.8 : w + 0.03, 0.55, wide ? d + 0.03 : d * 0.8, 0, 1.15); p(M.blue(), wide ? w * 0.8 : w + 0.03, 0.5, wide ? d + 0.03 : d * 0.8, 0, 0.45); break;
      case 'solar': p(M.slate(), w * 0.96, top - 0.42, d * 0.9); b.add(M.solar(), uvBox(w, 0.06, d), q.x, q.h - 0.2, q.z, 0.22); for (let i = -2; i <= 2; i++) b.add(M.steel(), uvBox(0.03, 0.02, d), q.x + (i * w) / 5, q.h - 0.16, q.z, 0.22); break;
      case 'hedge': p(M.hedge(), w, top, d, 0, 0, 0, 0.14); for (let i = 0; i < 12; i++) p(M.hedge(), 0.24, 0.24, 0.24, (R() - 0.5) * w * 0.92, R() * (top - 0.24), (R() - 0.5) * d * 0.92); break;
      case 'planter': p(M.kerb(), w, top * 0.55, d); p(M.hedge(), w * 0.92, top * 0.45, d * 0.92, 0, top * 0.55, 0, 0.12); p(M.route(), w + 0.02, 0.03, d + 0.02, 0, top * 0.45); break;
      case 'island': b.add(M.stone(), new T.DodecahedronGeometry(0.8, 1).scale(1, 0.75, 1), q.x, q.b! + 0.14, q.z); break;
      case 'tree': { b.add(M.bark(), cyl(0.14, 0.23, 3.6, 7), q.x, P + 1.8, q.z); const turn = R() * 6; for (let i = 0; i < 9; i++) { const a = turn + i * 2.4, far = i < 6 ? 0.75 + R() * 0.55 : R() * 0.4, g = new T.IcosahedronGeometry(0.62 + R() * 0.4, 1), v = g.attributes.position; for (let k = 0; k < v.count; k++) { const e = Math.sin(v.getX(k) * 13 + v.getY(k) * 17 + v.getZ(k) * 11) * 0.14 + 1; v.setXYZ(k, v.getX(k) * e, v.getY(k) * e * 0.62, v.getZ(k) * e); } g.computeVertexNormals(); b.add(M.leaf(i), g, q.x + Math.cos(a) * far, P + 3 + (i < 6 ? R() * 0.8 : 1 + R() * 0.5), q.z + Math.sin(a) * far, 0, a); } break; }
      case 'rail': p(M.steel(), w, 0.06, d, 0, top - 0.06); for (const y of [0.25, 0.55]) p(M.steel(), w * 0.5, 0.03, d, 0, y); for (let i = 0; i < 4; i++) p(M.steel(), w * 0.7, top, 0.06, 0, 0, (i / 3 - 0.5) * (d - 0.08)); break;
      case 'bus': case 'pod': { const u = q.kind === 'bus' ? 1 : 0.5; p(M.white(), w, top - 0.3, d, 0, 0.3, 0, 0.16); p(M.glass(), w + 0.03, 1.05 * u, d - 0.5, 0, top - 1.35 * u); p(M.glass(), w - 0.4, 1.05 * u, d + 0.03, 0, top - 1.35 * u); p(M.route(), w + 0.02, 0.05, d + 0.02, 0, 0.62 * u + 0.2); p(M.dark(), w * 0.94, 0.3, d * 0.9); for (const a of [-1, 1]) for (const c of [-1, 1]) p(M.dark(), 0.25, 0.62 * (u + 0.2), 0.7 * (u + 0.2), a * (w / 2 - 0.11), 0, c * d * 0.31, 0.1); break; }
      case 'shelter': p(M.glass(), w, top, d); p(M.lamp(), w + 0.02, 0.05, d + 0.02, 0, top - 0.3); break;
      case 'hub': p(M.slate(), w, top - 0.3, d); p(M.white(), w, 0.3, d, 0, top - 0.3); p(M.cyan(), w + 0.04, 0.04, d + 0.04, 0, top - 0.36); for (let i = 0; i < 3; i++) p(M.dark(), w + 0.03, 0.6, 1, 0, 0.3 + (i % 2) * 0.85, -1.25 + i * 1.25); break;
    }
  }

  // the ground: turf with the pond cut out, paths, the depot's slab, the station floor
  const pond = shore(), g0 = flat([V(-HX, -HZ - 0.4), V(HX, -HZ - 0.4), V(HX, Z.portal + 0.15), V(-HX, Z.portal + 0.15)], [pond]), uv = g0.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3, uv.getY(i) * 0.3); b.add(turf, g0, 0, P, 0);
  b.add(M.stone(), flat(shore(0.4)), 0, P - 0.42, 0); pond.forEach((a, i) => { const c = pond[(i + 1) % pond.length], l = Math.hypot(a.x - c.x, a.z - c.z); b.add(M.stone(), uvBox(0.34, 0.47, l + 0.08), (a.x + c.x) / 2, P - 0.2, (a.z + c.z) / 2, 0, Math.atan2(c.x - a.x, c.z - a.z)); });
  let lift = 0.006; const path = (list: [number, number][], w: number) => { const pt = new T.CatmullRomCurve3(list.map(([x, z]) => V(x, z))).getPoints(40), side = (k: number) => pt.map((p, i) => { const q = pt[Math.min(40, i + 1)], o = pt[Math.max(0, i - 1)], l = Math.hypot(q.x - o.x, q.z - o.z) || 1; return V(p.x - (k * w * (q.z - o.z)) / l / 2, p.z + (k * w * (q.x - o.x)) / l / 2); }); b.add(M.sand(), flat([...side(1), ...side(-1).reverse()]), 0, P + (lift += 0.003), 0); };
  path([[-2.8, -28], [-2.6, -24.9], [-1.3, -22.6], [-2.6, -20], [-1.4, -17], [0, -14.7]], 1.5); path([[-10, -27.7], [-12.2, -25], [-11.7, -21], [-12.3, -18.5], [-10.4, -15.9], [-8.5, -14.7]], 1.3); path([[8, -28], [6.6, -24.4], [6.7, -21.4], [6.9, -19.7]], 1.6); path([[-1.5, -22.2], [2, -21.6], [6.6, -22]], 1.2);
  strip(M.kerb(), 4.8, HX, -19.6, Z.portal, P + 0.012); strip(M.floor(), -HX, HX, Z.portal, Z.exit, -0.01); strip(M.wet(), -COURT, COURT, Z.exit, 25.8, -0.01);
  for (const k of [-1, 1]) {
    const x = k * TRAIN.x, lamp = (x0: number, x1: number, z0: number, z1: number) => strip(M.lamp(), Math.min(k * x0, k * x1), Math.max(k * x0, k * x1), z0, z1, H - 0.02, 0.04);
    for (const [a, c] of [[-12.35, TRAIN.z0], [TRAIN.z1, 3.2]]) { strip(M.bed(), x - 1.3, x + 1.3, a, c, 0.004); for (const r of [-0.72, 0.72]) strip(M.steel(), x + r - 0.04, x + r + 0.04, a, c, 0.025, 0.05); }
    strip(M.amber(), k * 5.75 - 0.15, k * 5.75 + 0.15, TRAIN.z0, TRAIN.z1, 0.006); lamp(4.5, 4.64, -10.2, 0.6); lamp(11.2, 11.34, -11.5, 0.6); lamp(8, 11, 5.9, 6.02); lamp(8, 11, 10.2, 10.32); lamp(8, 11, 2.6, 2.72); lamp(5.5, 5.62, 13.5, 18.2); lamp(0, 3, 14.2, 14.34); lamp(0, 5, 2.2, 2.32); lamp(0, 5, 11.8, 11.92);
    // amber lines on the floor lead from the platform to the way out
    strip(M.amber(), k * 3.1 - 0.05, k * 3.1 + 0.05, -9, 5.4, 0.006); strip(M.amber(), k * 1.6 - 0.05, k * 1.6 + 0.05, 5.4, Z.exit, 0.006); strip(M.amber(), k * 2.35 - 0.8, k * 2.35 + 0.8, 5.35, 5.45, 0.005);
    for (const g of WELLS) { b.box(M.lamp(), 0.06, 0.06, g.d, g.x + (k * g.w) / 2, H + 0.03, g.z); b.box(M.lamp(), g.w, 0.06, 0.06, g.x, H + 0.03, g.z + (k * g.d) / 2); b.box(M.white(), 0.14, 0.9, g.d + 0.3, g.x + k * (g.w / 2 + 0.07), H + 0.85, g.z); b.box(M.white(), g.w + 0.3, 0.9, 0.14, g.x, H + 0.85, g.z + k * (g.d / 2 + 0.07)); }
    board(k < 0 ? 0 : 4, k * 5.88, 3.3, -5.5, 3.6, (-k * N) / 2);
    // the edge: a hedge round the park, a barrier round the plaza
    b.box(M.hedge(), 0.7, 1.7, 14, k * 13.4, P + 0.85, -21.5); b.box(M.kerb(), 0.5, 1.1, 15.5, k * 13.3, P + 0.55, 20.8); strip(M.wet(), k * 28 - 15, k * 28 + 15, 10, 60, P - 0.05); strip(M.hedge(), k * 30 - 17, k * 30 + 17, -60, 10, P - 0.05);
  }
  b.box(M.hedge(), 28, 1.7, 0.7, 0, P + 0.85, -28.5); b.box(M.kerb(), 28, 1.1, 0.5, 0, P + 0.55, 28.35); strip(M.wet(), -13, 13, 28, 60, P - 0.05); strip(M.hedge(), -13, 13, -60, -28, P - 0.05);
  // the mainframe creeping out of its room
  for (let i = 0; i < 9; i++) { const a = i * 0.7, l = 1.2 + R() * 1.4; b.box(i % 3 ? M.dark() : M.red(), 0.05, 0.03, l, -9.7 + Math.sin(a) * (0.9 + l / 2), 0.012, 6.4 + Math.cos(a) * (0.9 + l / 2), 0.5, 0, a); }
  for (const [w, z, k] of [[27, Z.portal, -1], [15.8, Z.exit + 0.15, 1]]) { b.box(M.roof(), w, 0.5, 0.5, 0, H + 0.55, z); b.box(M.route(), w, 0.05, 0.04, 0, H + 0.36, z + k * 0.27); }
  board(1, -4.6, 3.55, Z.portal - 0.17, 3.2, N); board(0, 0, H + 0.56, Z.portal - 0.27, 4, N); board(3, 7.2, P + 2.66, -19.77, 4, N); board(0, 0, 3.2, -9.58, 3.2); board(0, 0, 3.2, -11.22, 3.2, N); board(1, 0, 2.5, 0.84, 2.4, N); board(0, 0, 2.9, 1.17, 3.6);
  board(2, 0, 2.85, 12.84, 3.6, N); board(5, 6.03, 2.8, 6, 2, -N / 2); board(4, -6.03, 2.8, 6.15, 2, N / 2); board(2, 0, H - 0.55, Z.exit + 0.31, 4.4); board(1, 0, H + 0.62, Z.exit + 0.42, 4);

  // dark woods behind the park, lit towers behind the plaza
  for (let i = 0; i < 26; i++) { const a = -2.95 + (i / 25) * 2.75, x = Math.cos(a) * (17 + R() * 5), z = -18 + Math.sin(a) * (14 + R() * 5); if (z > -13) continue; b.add(M.bark(), cyl(0.16, 0.26, 4, 5), x, P + 2, z); for (let j = 0; j < 3; j++) b.add(M.leaf(i + j), new T.IcosahedronGeometry(1.5 + R() * 0.7, 1).scale(1, 0.7, 1), x + (R() - 0.5) * 2, P + 4.2 + R(), z + (R() - 0.5) * 2); }
  for (const [x, z, w, d, h] of [[-19, 17, 8, 9, 13], [-20, 28, 9, 9, 19], [19, 16, 8, 8, 16], [20, 27, 9, 10, 12], [-9, 39, 9, 8, 15], [3, 42, 10, 8, 22], [14, 38, 8, 8, 14], [-26, 40, 10, 10, 26], [27, 40, 10, 10, 24], [-24, 4, 9, 9, 14], [24, 3, 9, 9, 18], [-30, -44, 12, 9, 12], [12, -48, 14, 9, 15], [32, -30, 9, 12, 13]]) { b.box(city, w, h, d, x, P + h / 2, z, 0.09); b.box(M.roof(), w + 0.3, 0.5, d + 0.3, x, P + h, z); b.box(M.kerb(), w + 0.15, 0.9, d + 0.15, x, P + 0.45, z); }
  for (const [i, x, y, z, t, w] of [[1, -14.9, 7.5, 17, 1, 5], [5, 14.9, 6.2, 17, -1, 6], [0, 15.4, 5.6, 26, -1, 7], [2, -15.4, 6.4, 28, 1, 6], [1, -8, 9, 34.9, 2, 7], [4, 3, 8, 37.9, 2, 8]]) board(i, x, y, z, w, (t * N) / 2);
  for (const [x, z] of [[-14.9, 14], [-14.9, 20], [14.9, 13], [14.9, 19.4]]) b.box(x < 0 ? M.red() : M.cyan(), 0.12, 7, 0.12, x, P + 6, z);
  b.build(s, true);
  const water = new T.Mesh(flat(pond), new T.MeshStandardMaterial({ color: '#16303a', roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.82, depthWrite: false })); water.position.y = P - 0.13; s.add(water);

  // things that move for no one: door leaves twitching in their pockets, and drones over the hub, above everyone's reach
  const leaves = [-1, 1].map((e) => { const l = new Batch(); for (const q of map.solids) if (q.kind === 'psd' && q.b) l.box(M.glass(), 0.12, D - 0.02, 0.16, q.x, D / 2, q.z + (e * q.d) / 2); return l.build(s, false)[0] as T.Mesh; });
  const drones = new Batch(); for (const [x, z, y] of [[10.3, 22.4, 0], [12.1, 24.4, 0.7], [7, 20, 2.4]]) { drones.box(M.dark(), 0.5, 0.16, 0.34, x, 6.1 + y, z).box(M.slate(), 0.34, 0.24, 0.26, x, 5.9 + y, z); for (const a of [-1, 1]) for (const c of [-1, 1]) drones.add(M.dark(), cyl(0.2, 0.2, 0.02, 10), x + a * 0.42, 6.16 + y, z + c * 0.22); }
  const fly = drones.build(s, false) as T.Mesh[];
  // orange behind the park, violet over the city
  const dome = new T.SphereGeometry(80, 24, 12), pos = dome.attributes.position, col = new Float32Array(pos.count * 3), lo = new T.Color('#b0603c'), hi = new T.Color('#1b2036'), mid = new T.Color('#4a3a58'), c = new T.Color(); for (let i = 0; i < pos.count; i++) { const n = 0.5 - pos.getZ(i) / 160; c.copy(mid).lerp(lo, n * n).lerp(hi, Math.min(1, Math.max(0, pos.getY(i)) / 36)).toArray(col, i * 3); }
  dome.setAttribute('color', new T.BufferAttribute(col, 3)); const sky = new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); s.add(sky);
  s.background = new T.Color('#33304a'); s.fog = new T.FogExp2('#3a3448', 0.0085); sun(s, [-14, 22, -34], HX, HZ, '#ffb48a', 1.5, ['#b9cbe6', '#57534f', 1.5]);
  for (const [x, y, z, hue, k, far] of [[0, 3.6, -5, '#dcecff', 26, 17], [0, 3.6, 7, '#dcecff', 26, 17], [-9.7, 2.4, 4.9, '#ff6a35', 12, 9], [0, 5.6, 24, '#8fd0ff', 26, 20]] as const) { const l = new T.PointLight(hue, k, far, 1.6); l.position.set(x, y, z); s.add(l); }
  let t = 0; return { moving: [...leaves, ...fly, water, sky] as T.Object3D[], tick(dt: number) { t += dt; const w = t % 7, k = w < 1 ? w : w < 2 ? 1 : w < 3 ? 3 - w : 0; leaves.forEach((l, i) => (l.position.z = (i ? 1 : -1) * (0.07 - k * 0.12))); for (const f of fly) f.position.y = Math.sin(t * 0.9) * 0.12; } };
}
