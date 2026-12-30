// Everything outside the two fabs: the plant road and its yards, the bunkers, the main gate and its checkpoint, the pad, the tank yard, the wall round it all with wire on top,
// and past the wall the steel arrays, the power lines and the sea. Five years of weeds in every crack.
import * as T from 'three';
import { Q, paint, std, uvBox } from './materials.js';
import { at, container, cyl } from './pieces.js';
import { K, bevel, car, drum, floodMast, krail, ladder, lathe, pane, pipe, rubble, sandbags, scorch, shade, stain, streetLamp, wire, type P3 } from './kit_out';
import { bush, grass } from './kit_in';
import { level, side } from './lastcall_bits';
import { ADMIN, BOOM, BUNKERS, GATE, HX, PAD, PLINTH, ROAD, SHORE, TANK, TOWER, TUNNEL } from '../sim/map_op55';
import { DANGER, FAB, HP, M, NOENTRY, OP, PI, all, block, dice, fine, own, razor, spray, type B, type Mat } from './op55_bits';

export const YARDED = ['bunker', 'vault', 'hatch', 'retain', 'barrier', 'krail', 'pillar', 'gate', 'pwall', 'kiosk', 'island', 'boom', 'admin', 'lanewall', 'jeep', 'hut', 'sandbag', 'kiosk2', 'gen', 'rubble', 'tleg', 'tcab', 'truckbox', 'truckcab', 'van', 'plinth', 'lowwall', 'planter', 'drum2', 'tank', 'pad', 'xfmr', 'box', 'seawall', 'rail', 'mast', 'pole'];
/** the sea's level, below the shore wall */
export const SEA = -1.7;
/** the ground: where the land is, the rest is sea */
const LAND: [number, number, number, number][] = [[-160, 60, -160, -9.7], [-160, 36.2, -9.7, 1.2], [-160, 24.7, 1.2, 14.2], [-160, -3.3, 14.2, 20.2], [-160, -18.8, 20.2, 22.2], [-160, -25.2, 22.2, 80]];
/** where people walk: the plant's own ground, inside its walls */
const PLANT: [number, number, number, number][] = [[-36, 36, -29.5, 1], [-36, 24.5, 1, 14], [-15, -3.5, 14, 20], [-25, -19, 14, 22]];
const flatPic = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) => std(key, () => paint(draw as never, w, h, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.9 } as never) as T.Material);
/** the pad's markings, worn half away */
const padPic = () => flatPic('op55pad', 512, 512, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = 'rgba(214,206,176,0.8)'; x.lineWidth = 26; x.beginPath(); x.arc(w / 2, w / 2, w * 0.4, 0, 6.283); x.stroke(); x.fillStyle = 'rgba(214,206,176,0.8)'; x.fillRect(w * 0.34, w * 0.28, 40, w * 0.44); x.fillRect(w * 0.58, w * 0.28, 40, w * 0.44); x.fillRect(w * 0.34, w * 0.47, w * 0.3, 40); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.7})`; x.fillRect(Math.random() * w, Math.random() * w, 3 + Math.random() * 30, 2 + Math.random() * 8); } });
const line55 = () => flatPic('op55dash', 256, 32, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(200,194,170,0.55)'; x.fillRect(0, 8, w * 0.55, h - 16); });
/** the round wall plate by the gate, number 55, like the sketch's */
const plate = () => flatPic('op55plate', 256, 256, (x, w) => { x.clearRect(0, 0, w, w); x.fillStyle = '#d8d3c4'; x.beginPath(); x.arc(w / 2, w / 2, w * 0.46, 0, 6.283); x.fill(); x.lineWidth = 14; x.strokeStyle = '#2a2c2c'; x.stroke(); x.fillStyle = '#2a2c2c'; x.font = "700 120px 'Saira Condensed'"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('55', w / 2, w / 2 + 6); });
const stripes = () => flatPic('op55stripe', 256, 32, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e8e2d6' : '#b3291f'; x.fillRect((i * w) / 8, 0, w / 8, h); } });

/* ---------- the ground ---------- */
function ground(b: B, r: () => number) {
  const earth = M.sand(), yard = M.yard(), road = M.road(), conc = M.conc();
  for (const [x0, x1, z0, z1] of LAND) level(b, earth, x0, x1, z0, z1, -0.02, 0.2);
  for (const [x0, x1, z0, z1] of PLANT) level(b, yard, x0, x1, z0, z1, -0.004, 0.25); level(b, road, -36, 36, ROAD[0], ROAD[1], 0.004, 1 / 3);
  for (let x = -27; x < 35; x += 4) b.add(line55(), new T.PlaneGeometry(2.4, 0.16).rotateX(-HP), x, 0.012, (ROAD[0] + ROAD[1]) / 2);
  b.add(padPic(), new T.PlaneGeometry(PAD.r * 2.2, PAD.r * 2.2).rotateX(-HP), PAD.x, 0.014, PAD.z); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(K.yellow(), bevel(0.3, 0.12, 0.3, 0.03), PAD.x + x * 6, 0.06, PAD.z + z * 6).add(M.lamp(), uvBox(0.12, 0.02, 0.12), PAD.x + x * 6, 0.13, PAD.z + z * 6);
  // weeds through every crack: along the walls, round the cover, in the middle of the road
  const leaves = fine() ? 140 : 60; for (let i = 0; i < leaves; i++) { const x = (r() - 0.5) * 70, z = -28 + r() * 49; if (Math.abs(x) > HX - 0.5) continue; grass(b, x, 0, z, 0.3 + r() * 0.5, 0.25 + r() * 0.5, r); }
  for (let i = 0; i < (fine() ? 22 : 9); i++) bush(b, -14 + r() * 26, 0, 15 + r() * 4, 0.4 + r() * 0.5, 0.5 + r() * 0.6, r);
  for (let i = 0; i < 14; i++) stain(b, (r() - 0.5) * 66, 0, -26 + r() * 44, r() * 3, 2 + r() * 4, 1.5 + r() * 3);
  // the shore: the plant's edge wall going down to the rocks, and the rocks into the sea
  for (const [x0, z0, x1, z1] of SHORE) { const L = Math.hypot(x1 - x0, z1 - z0), n = x0 === x1 ? 0 : 2, out = x0 === x1 ? x0 + 0.2 : z0 + 0.2; side(b, conc, n, out, Math.min(x0 === x1 ? z0 : x0, x0 === x1 ? z1 : x1) - 0.2, Math.max(x0 === x1 ? z0 : x0, x0 === x1 ? z1 : x1) + 0.2, SEA - 0.4, 0.02, 0.34);
    for (let k = 0; k < L * (fine() ? 1.6 : 0.8); k++) { const t = r(), x = x0 + (x1 - x0) * t + (x0 === x1 ? 0.8 + r() * 3.2 : 0), z = z0 + (z1 - z0) * t + (x0 === x1 ? 0 : 0.8 + r() * 3.2), s = 0.5 + r() * 1.1; b.add(M.dirty(), new T.DodecahedronGeometry(s, 0), x, SEA + s * 0.2 + r() * 0.5, z, r() * 3, r() * 3, r()); } }
}
/* ---------- the bunkers ---------- */
function bunkers(b: B) {
  const c = M.conc(), dark = K.black();
  for (const q of all('bunker')) block(b, q, c, 0.34);
  for (const [i, k] of BUNKERS.entries()) { const cx = (k.x0 + k.x1) / 2, R = TUNNEL.w / 2, y0 = TUNNEL.h - R;
    // the arch inside, its mouth at each end, and the lamp box over it
    b.add(c, new T.CylinderGeometry(R, R, k.z1 - k.z0, fine() ? 16 : 10, 1, true, -HP, PI).rotateX(HP), cx, y0, (k.z0 + k.z1) / 2); for (const e of [-1, 1]) b.add(c, uvBox(0.06, y0, k.z1 - k.z0, 0.34), cx + e * (R - 0.03), y0 / 2, (k.z0 + k.z1) / 2);
    for (const z of [k.z0 - 0.06, k.z1 + 0.06]) { b.add(c, new T.TorusGeometry(R + 0.12, 0.14, 4, fine() ? 16 : 10, PI), cx, y0, z); b.add(K.dark(), bevel(0.5, 0.26, 0.2, 0.03), cx, TUNNEL.top - 0.32, z + (z < k.z0 ? -0.08 : 0.08)).add(M.lamp(), pane(0.36, 0.12), cx, TUNNEL.top - 0.32, z + (z < k.z0 ? -0.19 : 0.19), 0, z < k.z0 ? PI : 0); for (const e of [-1.6, 1.6]) b.add(dark, uvBox(0.5, 0.24, 0.04), cx + e * 1.6, 0.4, z); }
    b.add(c, bevel(k.x1 - k.x0 + 0.3, 0.22, k.z1 - k.z0 + 0.3, 0.04), cx, TUNNEL.top + 0.11, (k.z0 + k.z1) / 2); if (i === 0) spray(at(b, cx, 0, k.z1 + 0.02), DANGER(), 2.6, 1.6, 0, 1.4, 1.05);
  }
  // razor wire round the north bunker's roof, where its rail stands
  for (const q of all('rail').filter((q) => q.x < -15)) razor(b, q.x - q.w / 2 + 0.15, q.z - q.d / 2 + 0.15, q.w > q.d ? q.x + q.w / 2 - 0.15 : q.x - q.w / 2 + 0.15, q.w > q.d ? q.z - q.d / 2 + 0.15 : q.z + q.d / 2 - 0.15, q.b ?? 0);
  for (const q of all('hatch')) { block(b, q, M.conc(), 0.5); b.add(K.black(), pane(q.w - 0.4, q.d - 0.4), q.x, q.h + 0.005, q.z, -HP); ladder(b, q.x, q.h - 1.4, q.z - q.d / 2 + 0.3, 0, 1.4, false); b.add(K.steel(), bevel(q.w - 0.3, 0.04, q.d - 0.3, 0.01), q.x + q.w * 0.6, 0.03, q.z + 0.4, 0, 0.5); }
  for (const q of all('retain')) { block(b, q, M.conc(), 0.34); razor(b, q.x, q.z - q.d / 2, q.x, q.z + q.d / 2, q.h); }
}
/* ---------- gate, checkpoint, gatehouse ---------- */
function gate(b: B) {
  for (const q of all('pillar')) { block(b, q, M.conc(), 0.4); b.add(K.concrete(), bevel(q.w + 0.16, 0.2, q.d + 0.16, 0.03), q.x, q.h + 0.1, q.z); }
  // the main gate: one heavy leaf still shut, the other torn off and lying in the road
  const leaf = (p: ReturnType<typeof at>, w: number, h: number) => { const m = K.steel(), f = K.dark(); p.add(m, bevel(w - 0.1, h - 0.2, 0.06, 0.01), 0, h / 2, 0); for (const y of [0.1, h - 0.1]) p.add(f, bevel(w, 0.14, 0.16, 0.02), 0, y, 0); for (const x of [-w / 2 + 0.07, w / 2 - 0.07]) p.add(f, bevel(0.14, h, 0.16, 0.02), x, h / 2, 0); const d = Math.hypot(w, h) * 0.95; for (const s of [-1, 1]) p.add(f, bevel(0.12, d, 0.1, 0.02), 0, h / 2, 0.04, 0, 0, s * Math.atan2(w, h)); p.add(f, bevel(0.9, 0.9, 0.12, 0.03), 0, h / 2, 0.06); };
  for (const q of all('gate')) leaf(at(b, q.x, 0, q.z, HP), q.d, q.h); const fallen = at(b, -26.6, 0.08, -3.9, HP + 0.25); fallen.add(K.steel(), bevel(2.8, 0.06, 3.2, 0.01), 0, 0, 0).add(K.dark(), bevel(2.9, 0.14, 0.16, 0.02), 0, 0.04, -1.5).add(K.dark(), bevel(2.9, 0.14, 0.16, 0.02), 0, 0.04, 1.5); scorch(b, GATE.x + 0.26, 1.6, -4.2, HP, 2.4, 2.6);
  // the outer gate on the far wall, chained shut
  const outer = at(b, -35.78, 0, -5.4, HP); leaf(outer, 5.6, 3.2);
  // the kiosk on its island, the boom, signs
  for (const q of all('kiosk')) { const p = own(b, q), h = q.h; p.add(M.white(), bevel(q.w, 1, q.d, 0.03), 0, 0.5, 0).add(K.glass(), uvBox(q.w - 0.1, 1.1, q.d - 0.1), 0, 1.55, 0).add(M.shell(), bevel(q.w + 0.3, 0.2, q.d + 0.3, 0.03), 0, h - 0.1, 0); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.add(K.dark(), bevel(0.08, 1.2, 0.08, 0.01), x * (q.w / 2 - 0.04), 1.6, z * (q.d / 2 - 0.04)); p.add(M.white(), bevel(1.2, 0.8, 1.2, 0.03), 0, h + 0.4, 0).add(K.black(), uvBox(1.12, 0.36, 1.12), 0, h + 0.5, 0); for (const s of [-1, 1]) p.add(K.steel(), cyl(0.02, 0.02, 1.4, 4), s * 0.75, h + 0.7, 0, 0, 0, HP); p.add(M.sodium(), uvBox(0.3, 0.05, 0.2), 0, h - 0.24, q.d / 2 + 0.2); }
  for (const q of all('island')) { block(b, q, M.conc(), 0.5); for (let i = 0; i < 6; i++) b.add(i % 2 ? K.yellow() : K.black(), uvBox(0.44, 0.17, 0.02), q.x - q.w / 2 + 0.22 + i * 0.44, 0.085, q.z + q.d / 2 + 0.005); }
  for (const q of all('boom')) { const L = q.d; b.add(stripes(), new T.BoxGeometry(0.1, 0.1, L), q.x, (q.b! + q.h) / 2, q.z); b.add(M.white(), bevel(0.36, 1.05, 0.36, 0.03), q.x, 0.52, BOOM.z[1] + 0.2).add(K.red(), bevel(0.3, 0.3, 0.3, 0.03), q.x, 1.15, BOOM.z[1] + 0.2); }
  const sign = (x: number, z: number, turn: number, m: Mat) => { const p = at(b, x, 0, z, turn); p.add(K.galv(), cyl(0.03, 0.03, 2.4, 6), 0, 1.2, 0).add(K.white(), new T.CylinderGeometry(0.4, 0.4, 0.03, 18), 0, 2.2, 0.03, HP).add(m, new T.CircleGeometry(0.38, 18), 0, 2.2, 0.05); };
  sign(-30.2, -8.0, -HP, plateNo()); sign(-30.2, -2.4, -HP, plateNo());
  b.add(plate(), new T.PlaneGeometry(0.8, 0.8), GATE.x + 0.22, 2.4, -1.5, 0, HP); spray(at(b, -36 + 0.22, 0, -0.4, HP), NOENTRY(), 0, 2.3, 0, 2.6, 0.65);
  // the gatehouse, two storeys, its front door boarded
  for (const q of all('admin')) { const [x0, x1, z0, z1] = ADMIN, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; block(b, q, M.conc(), 0.34); b.add(K.concrete(), bevel(q.w + 0.3, 0.3, q.d + 0.3, 0.03), cx, q.h + 0.15, cz);
    for (const [y, row] of [[0.9, 0], [4.1, 1]]) for (let i = 0; i < 3; i++) { const x = x0 + 0.9 + i * 1.7; if (row === 0 && i === 2) continue; b.add(K.black(), pane(1.1, 1.4), x, y + 0.7, z0 - 0.02, 0, PI); b.add(K.dark(), bevel(1.24, 0.08, 0.16, 0.02), x, y - 0.04, z0 - 0.06); } for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { const z = z0 + 1.2 + i * 1.9; b.add(K.black(), pane(1.1, 1.4), x1 + 0.02, k * 3.2 + 1.6, z, 0, HP); }
    b.add(M.shell(), bevel(2.2, 0.16, 1.2, 0.03), x1 - 1.3, 2.7, z0 - 0.6); for (let i = 0; i < 4; i++) b.add(K.wood(), bevel(1.1, 0.16, 0.04, 0.01), x1 - 1.3, 0.5 + i * 0.5, z0 - 0.03, 0, 0, (i % 2 ? 0.1 : -0.12)); }
}
const plateNo = () => flatPic('op55sign', 128, 128, (x, w) => { x.fillStyle = '#b3291f'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, 6.283); x.fill(); x.fillStyle = '#e8e2d6'; x.fillRect(w * 0.18, w * 0.42, w * 0.64, w * 0.16); });
/* ---------- walls ---------- */
function walls(b: B, r: () => number) {
  const c = M.block(), cap = K.concrete();
  for (const q of all('pwall')) { block(b, q, c, 0.4); b.add(cap, bevel(q.w + 0.12, 0.16, q.d + 0.12, 0.03), q.x, q.h + 0.08, q.z, 0, q.r ?? 0); const L = Math.max(q.w, q.d), ax = q.w > q.d; for (let t = -L / 2; t <= L / 2; t += 3.6) b.add(cap, bevel(0.56, q.h + 0.1, 0.56, 0.03), q.x + (ax ? t : 0), (q.h + 0.1) / 2, q.z + (ax ? 0 : t));
    // posts bent outwards on top, three strands, and the coil on the inner side
    for (let t = -L / 2; t <= L / 2; t += fine() ? 2.4 : 4.8) b.add(K.dark(), bevel(0.05, 0.7, 0.05, 0.01), q.x + (ax ? t : 0), q.h + 0.45, q.z + (ax ? 0 : t)); if (L > 1.5 && (fine() || r() < 0.6)) razor(b, q.x - (ax ? L / 2 : 0), q.z - (ax ? 0 : L / 2), q.x + (ax ? L / 2 : 0), q.z + (ax ? 0 : L / 2), q.h + 0.16, 0.26); }
  for (const q of all('seawall')) { block(b, q, M.conc(), 0.4); b.add(cap, bevel(q.w + 0.1, 0.12, q.d + 0.1, 0.03), q.x, q.h + 0.06, q.z); }
  for (const q of all('lanewall', 'lowwall')) { block(b, q, M.conc(), 0.34); b.add(cap, bevel(q.w + 0.1, 0.1, q.d + 0.1, 0.02), q.x, q.h + 0.05, q.z); if (q.h > 2) { scorch(b, q.x + (q.w < q.d ? q.w / 2 + 0.01 : 0), 1, q.z + (q.w < q.d ? 0 : q.d / 2 + 0.01), q.w < q.d ? HP : 0, 2, 1.6); if (r() < 0.6) spray(at(b, q.x, 0, q.z, q.w < q.d ? HP : 0), OP(), 0, 1.4, Math.min(q.w, q.d) / 2 + 0.01, 1.4, 0.5); } }
  for (const q of all('barrier', 'krail')) krail(b, q.x, 0, q.z, (q.w > q.d ? 0 : HP) + (q.r ?? 0), Math.max(q.w, q.d), 1);
  for (const q of all('sandbag')) sandbags(b, q.x, 0, q.z, (q.w > q.d ? 0 : HP) + (q.r ?? 0), Math.max(q.w, q.d), q.h, Math.min(q.w, q.d));
}
/* ---------- the pad, the tower, the tank yard, the road ---------- */
function things(b: B, r: () => number) {
  for (const q of all('jeep')) car(b, q.x, 0, q.z, q.r ?? 0, 'pickup', { paint: M.olive(), stripped: r() < 0.5, flat: true });
  for (const q of all('van')) car(b, q.x, 0, q.z, (q.r ?? 0) + HP, 'van', { col: '#7a7d78', flat: true });
  car(b, 0.15, 0, -5.6, HP, 'truck', { col: '#5f6a5c', words: '' }, 7.3); spray(at(b, -1, 0, -6.85 - 0.02, PI), OP(), 0, 1.9, 0, 1.6, 0.6);
  for (const q of all('hut')) { block(b, q, M.block(), 0.4); b.add(M.roof(), bevel(q.w + 0.4, 0.14, q.d + 0.5, 0.02), q.x, q.h + 0.07, q.z); b.add(K.steel(), uvBox(2.4, 2.2, 0.06), q.x - 1.5, 1.1, q.z + q.d / 2 + 0.03); spray(at(b, q.x + 1.8, 0, q.z + q.d / 2 + 0.02), DANGER(), 0, 1.6, 0, 1.1, 0.8); }
  for (const q of all('kiosk2')) { block(b, q, M.shell(), 0.5); b.add(K.dark(), pane(q.w * 0.8, q.h * 0.7), q.x + q.w / 2 + 0.01, q.h * 0.5, q.z, 0, HP); }
  for (const q of all('gen')) { block(b, q, metalGreen(), 0.5); b.add(K.dark(), cyl(0.06, 0.06, 0.6, 6), q.x + 0.6, q.h + 0.3, q.z); for (const s of [-1, 1]) b.add(K.rubber(), new T.TorusGeometry(0.28, 0.1, 5, 10), q.x + s * 0.5, 0.3, q.z + q.d / 2 + 0.05); }
  for (const q of all('rubble')) rubble(b, q.x, 0, q.z, q.r ?? 0, q.w, q.d, q.h);
  for (const q of all('drum2')) drum(b, q.x, 0, q.z, '#3e5a43');
  for (const q of all('box')) container(b, q.x, 0, q.z, q.r ?? 0, '#5a4a40', 'OP 55', true);
  for (const q of all('pad')) { block(b, q, M.conc(), 0.5); }
  for (const q of all('xfmr')) { const p = own(b, q); p.add(metalGreen(), bevel(q.w, q.h - 0.3, q.d, 0.04), 0, (q.h - 0.3) / 2 + 0.35, 0); for (const x of [-0.45, 0, 0.45]) { p.add(K.white(), lathe([[0.05, 0], [0.14, 0.05], [0.06, 0.12], [0.15, 0.18], [0.06, 0.26], [0.13, 0.32], [0.05, 0.42], [0, 0.42]], 8), x, q.h, 0); } }
  for (const q of all('plinth')) { block(b, q, M.conc(), 0.5); const p = at(b, PLINTH.x, q.h, PLINTH.z, 0.2); p.add(M.dirty(), bevel(1.3, 1.6, 0.36, 0.04), 0, 0.8, 0).add(M.dirty(), bevel(1.25, 0.8, 0.36, 0.04), 0.3, 0.2, 0.6, -HP + 0.15, 0.2, 0.3); spray(p, FAB(55), 0, 1.1, 0.19, 1.1, 0.37); }
  for (const q of all('planter')) { block(b, q, M.conc(), 0.5); level(b, M.sand(), q.x - q.w / 2 + 0.15, q.x + q.w / 2 - 0.15, q.z - q.d / 2 + 0.15, q.z + q.d / 2 - 0.15, q.h + 0.005, 0.3); for (let i = 0; i < (fine() ? 12 : 6); i++) bush(b, q.x + (r() - 0.5) * (q.w - 0.6), q.h, q.z + (r() - 0.5) * (q.d - 0.6), 0.5 + r() * 0.6, 0.6 + r() * 0.8, r); }
  // the tank on its saddles, a ladder up its end, a pipe to nowhere
  { const p = at(b, TANK.x, 0, TANK.z, HP), R = TANK.r; p.add(M.tank(), new T.CylinderGeometry(R, R, TANK.l - 0.4, fine() ? 24 : 14), 0, R + 0.3, 0, HP); for (const e of [-1, 1]) p.add(M.tank(), new T.SphereGeometry(R, fine() ? 18 : 10, 8, 0, PI * 2, 0, HP).scale(1, 0.4, 1), 0, R + 0.3, e * (TANK.l / 2 - 0.2), e * HP); for (const z of [-2.2, 2.2]) p.add(M.conc(), uvBox(R * 1.8, 0.8, 0.5, 0.5), 0, 0.4, z); p.add(K.steel(), pipe([[0, R * 2 + 0.2, 1.2], [0, R * 2 + 0.7, 1.2], [1.6, R * 2 + 0.7, 1.2]], 0.08)); stain(b, TANK.x, 0, TANK.z, 0, TANK.l, 3.4); spray(p, DANGER(), R + 0.02, R + 0.3, 0, 1.3, 1, HP); }
  // the watchtower: four legs, cross braces, a cabin with its glass gone, and a ladder
  { const s = TOWER.s, y = TOWER.cab; for (const q of all('tleg')) b.add(K.steel(), uvBox(0.18, q.h, 0.18), q.x, q.h / 2, q.z); for (let k = 0; k < 3; k++) for (const [x0, z0, x1, z1] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) { const a: P3 = [TOWER.x + x0, k * 2.1, TOWER.z + z0], c: P3 = [TOWER.x + x1, (k + 1) * 2.1, TOWER.z + z1]; b.add(K.steel(), pipe([a, c], 0.035, 4, false)); }
    b.add(M.shell(), bevel(3.4, 0.2, 3.4, 0.03), TOWER.x, y + 0.1, TOWER.z).add(M.shell(), bevel(3.4, 1, 3.4, 0.03), TOWER.x, y + 0.7, TOWER.z).add(K.black(), uvBox(3.2, 1, 3.2), TOWER.x, y + 1.7, TOWER.z).add(M.shell(), bevel(3.8, 0.24, 3.8, 0.05), TOWER.x, y + 2.4, TOWER.z); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(K.dark(), uvBox(0.1, 1, 0.1), TOWER.x + x * 1.6, y + 1.7, TOWER.z + z * 1.6); ladder(b, TOWER.x + s + 0.1, 0, TOWER.z + 0.4, HP, y, true); b.add(K.dark(), cyl(0.02, 0.02, 2, 4), TOWER.x + 1, y + 3.4, TOWER.z).add(M.red(), new T.SphereGeometry(0.08, 6, 4), TOWER.x + 1, y + 4.4, TOWER.z); }
  // the lights the raiders left running off the generator, and the plant's own dead street lamps
  floodMast(b, 21.6, 0, -11.6, PI + 0.4, 7); floodMast(b, -28.4, 0, -9.4, PI - 0.7, 7); for (const [x, z, t] of [[-15, -2.2, 0], [5, -8.8, PI], [24, -8.8, PI], [-22, -8.8, PI]] as const) streetLamp(b, x, 0, z, t, 6.5, false); wire(b, [23.6, 1.6, -10.6], [21.6, 6.4, -11.6], 0.5, 0.02); shade(b, 21.6, 0, -11.6, 0, 0.5, 0.5);
}
const metalGreen = () => std('op55green', () => new T.MeshStandardMaterial({ color: '#3d4a3c', roughness: 0.6, metalness: 0.3 }));
/* ---------- past the wall ---------- */
/** a tall steel lattice: a grid of columns and beams, braced corner to corner. It faces +z */
function lattice(b: B, x: number, z: number, turn: number, w: number, h: number, d: number, bay = 3) {
  const p = at(b, x, 0, z, turn), m = K.galv(), nx = Math.round(w / bay), ny = Math.round(h / bay), arms = Q.level > 1 ? 2 : 1;
  for (let i = 0; i <= nx; i++) for (const e of [-d / 2, d / 2]) p.add(m, uvBox(0.16, h, 0.16), -w / 2 + i * bay, h / 2, e);
  for (let j = 1; j <= ny; j++) for (const e of [-d / 2, d / 2]) p.add(m, uvBox(w, 0.12, 0.12), 0, j * bay, e);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j += arms > 1 ? 1 : 2) { const L = Math.hypot(bay, bay); p.add(m, uvBox(0.08, L, 0.08), -w / 2 + (i + 0.5) * bay, (j + 0.5) * bay, d / 2, 0, 0, (i + j) % 2 ? PI / 4 : -PI / 4); }
  for (let j = 2; j <= ny; j += 3) for (let i = 0; i <= nx; i += 2) p.add(m, uvBox(0.1, 0.1, d), -w / 2 + i * bay, j * bay, 0);
  p.add(M.red(), new T.SphereGeometry(0.14, 6, 4), -w / 2, h + 0.3, d / 2).add(M.red(), new T.SphereGeometry(0.14, 6, 4), w / 2, h + 0.3, d / 2);
}
/** a power pylon, its arms along x */
function pylon(b: B, x: number, z: number, h: number) { const m = K.galv(), s = 2.6; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(m, pipe([[x + i * s, 0, z + j * s], [x + i * 0.6, h, z + j * 0.6]], 0.08, 4, false)); for (let k = 1; k < 6; k++) { const y = (k / 6) * h, q = s - (s - 0.6) * (k / 6); b.add(m, uvBox(q * 2, 0.1, 0.1), x, y, z + q).add(m, uvBox(q * 2, 0.1, 0.1), x, y, z - q).add(m, uvBox(0.1, 0.1, q * 2), x + q, y, z).add(m, uvBox(0.1, 0.1, q * 2), x - q, y, z); } for (const y of [h * 0.72, h * 0.86]) b.add(m, uvBox(9, 0.3, 0.3), x, y, z); b.add(M.red(), new T.SphereGeometry(0.16, 6, 4), x, h + 0.3, z); }
function beyond(b: B) {
  // the steel arrays behind the plant to the north and west, as tall as the sketches have them
  lattice(b, -8, -40, 0, 30, 27, 6); lattice(b, 22, -42, 0.08, 24, 24, 6); lattice(b, -44, -14, HP, 27, 21, 6, 3); lattice(b, -46, 14, HP - 0.1, 18, 18, 6);
  // a dish on its own lattice, the power line coming in from the hills
  { const p = at(b, 34, 0, -36, -0.6); p.add(K.galv(), new T.CylinderGeometry(0.4, 1.6, 9, 6, 1, true), 0, 4.5, 0); const g = new T.SphereGeometry(5, 12, 6, 0, PI * 2, 0, 0.75); p.add(K.galv(), g, 0, 12, 0, -1.1, 0, 0); }
  pylon(b, -30, -46, 30); pylon(b, 6, -60, 30); pylon(b, -58, -30, 30); for (const y of [30 * 0.72, 30 * 0.86]) for (const e of [-4.3, 4.3]) { wire(b, [-30 + e, y, -46], [6 + e, y, -60], 3, 0.03); wire(b, [-58 + e * 0.3, y, -30 + e], [-30 + e, y, -46], 3, 0.03); }
  // far off: the next plant along, dark, and the town on the hill with its lights
  for (const [x, z, w, h] of [[-90, -70, 40, 14], [-40, -95, 30, 18], [40, -100, 50, 12], [-110, 10, 20, 22]] as const) b.add(K.dark(), uvBox(w, h, 14), x, h / 2, z, 0, Math.atan2(x, z));
}
export function yard(b: B) { const r = dice(77); ground(b, r); bunkers(b); gate(b); walls(b, r); things(b, r); beyond(b); }
