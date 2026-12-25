// Bargain Morty's, the building: walls finished to suit the room they face, floors, ceilings and their panels, the glass front and its sign, the smashed corner, the roof.
import { BACK, DOORS, FRONT, GLASS, HALL, HEAD, HOLE, LOW, MID, OFFICE, ROLLER, SILL, STAFF, STORE_GAPS, T as THICK, WASH, WASH_H, X0, X1, YARDDOOR } from '../sim/map_store';
import { STORE } from '../sim/maps';
import type { Solid } from '../sim/solid';
import * as I from './kit_in';
import { HP, K, PI, T, X, all, amber, art, at, bev, board, buffed, clad, cool, cream, cyl, fine, led, lit, panel, red, rng, sign, skin, std, tube, uvBox, type B, type Mat, type Spot } from './store_bits';

const { M } = I; const TOP = HALL + 0.5;
type Zone = 'shop' | 'stock' | 'office' | 'staff' | 'wash' | 'out';
const zone = (x: number, z: number): Zone => (x > X0 && x < X1 && z > MID && z < FRONT ? 'shop' : x > X0 && x < X1 && z > BACK && z < MID ? (x < STAFF ? 'staff' : x < OFFICE ? 'office' : 'stock') : x < X0 && z > WASH.z0 && z < WASH.z1 ? 'wash' : 'out');
const block = () => X.blockwork('#9b9a91'), white = () => { const m = I.paintwork('#c4c3ba') as T.MeshStandardMaterial; return m; }, washT = () => X.plates('#b9c2c4', 0.12), plinth = () => X.render('#77777a', 0.5);
/** one face, L long, seen from +z of `p`, from b0 up to t0 */
function face(p: Spot, zn: Zone, L: number, b0: number, t0: number) {
  const band = (m: Mat, y0: number, y1: number, t: number, s: number) => { const lo = Math.max(y0, b0), hi = Math.min(y1, t0); if (hi - lo > 0.01) p.add(m, uvBox(L, hi - lo, t, s), 0, (lo + hi) / 2, t / 2); }, line = (m: Mat, y: number, h: number, t = 0.04) => { if (y > b0 && y < t0) p.add(m, uvBox(L, h, t), 0, y, t / 2); };
  if (zn === 'shop') { band(board(), 0, 2.55, 0.02, 1 / 3); band(red(), 2.55, 3.05, 0.03, 1); band(board('#cdc9bb'), 3.05, HALL, 0.02, 1 / 3); line(cream(), 2.52, 0.03); line(cream(), 3.07, 0.03); }
  else if (zn === 'stock') { band(block(), 0, HALL, 0.02, 1 / 1.6); band(skin('#5a6266', 0.6), 0, 1.15, 0.026, 1); line(K.yellow(), 1.17, 0.06, 0.028); }
  else if (zn === 'office') { band(white(), 0, LOW, 0.02, 0.5); }
  else if (zn === 'staff') { band(white(), 0, LOW, 0.02, 0.5); band(I.paintwork('#5d7468'), 0, 1.1, 0.024, 0.5); line(M.white(), 1.11, 0.03, 0.03); }
  else if (zn === 'wash') { band(washT(), 0, WASH_H, 0.03, 0.5); line(red(), 1.5, 0.3, 0.036); line(skin('#2f5b78', 0.4), 1.18, 0.16, 0.036); line(K.galv(), 0.12, 0.2, 0.06); }
  else { band(clad(), 0, TOP, 0.03, 0.5); band(plinth(), 0, 0.55, 0.05, 0.4); line(K.galv(), 0.57, 0.04, 0.06); line(red(), TOP - 0.28, 0.3, 0.05); }
  if (b0 < 0.05 && zn !== 'out' && zn !== 'wash') { p.add(zn === 'shop' ? K.galv() : K.dark(), uvBox(L, 0.12, 0.012), 0, 0.06, 0.03).add(I.grime(), I.patch(I.DIRT.edge, L, 0.45), 0, 0.015, 0.25, -HP); if (fine()) p.add(I.grime(), I.patch(I.DIRT.edge, L, 0.5), 0, 0.26, 0.037, 0, 0, PI); }
  if (b0 < 0.05 && zn === 'out') p.add(I.grime(), I.patch(I.DIRT.edge, L, 0.7), 0, 0.016, 0.36, -HP);
}
const WALLS = new Set(['mwallin', 'mwallout', 'mlint', 'mpier', 'msill', 'mhead', 'mjag', 'washwall']);
/** long walls pass several rooms: cut them where the rooms change */
const split = (q: Solid): Solid[] => { const along = q.w > q.d, a = along ? q.x - q.w / 2 : q.z - q.d / 2, e = a + (along ? q.w : q.d), cuts = (along ? [STAFF, OFFICE] : [MID, WASH.z0, WASH.z1]).filter((c) => c > a + 0.05 && c < e - 0.05), xs = [a, ...cuts, e]; return xs.slice(1).map((v, i) => { const m = (v + xs[i]) / 2, l = v - xs[i]; return along ? { ...q, x: m, w: l } : { ...q, z: m, d: l }; }); };
function walls(b: B) {
  for (const q of all(...WALLS).flatMap(split)) {
    const b0 = Math.max(0, q.b ?? 0), h = q.h - b0; b.add(K.dark(), uvBox(q.w - 0.01, h - 0.01, q.d - 0.01), q.x, b0 + h / 2, q.z);
    for (const [L, D, a] of [[q.w, q.d, 0], [q.w, q.d, PI], [q.d, q.w, HP], [q.d, q.w, -HP]] as const) { const dx = Math.sin(a), dz = Math.cos(a); let zn = zone(q.x + dx * (D / 2 + 0.2), q.z + dz * (D / 2 + 0.2)); const back = q.h > 3.6 && q.z - q.d / 2 < BACK + 0.2 && zn === 'out'; void back; if (L < 0.4 && q.h > 2.4 && b0 > 1) continue; face(at(b, q.x + dx * (D / 2 - 0.012), 0, q.z + dz * (D / 2 - 0.012), a), zn, L + (zn === 'out' ? 0.05 : 0), b0, q.h); }
    if (b0 > 0.5) { b.add(K.dark(), uvBox(q.w, 0.03, q.d + 0.02), q.x, b0 + 0.005, q.z); }
    if (q.kind === 'mjag') for (let i = 0; i < 9; i++) { const u = Math.sin(i * 7.1) * 0.45, v = Math.cos(i * 4.3) * 0.45; b.add(i % 3 ? X.render('#8b887e', 0.35) : K.steel(), i % 3 ? uvBox(0.1 + (i % 4) * 0.05, 0.12, 0.12, 0.6) : cyl(0.012, 0.012, 0.6, 5), q.x + u * q.w, q.h + 0.02, q.z + v * q.d, i, i * 2, i % 3 ? 0 : 0.5); }
  }
  // coping round the top, with the soft red line the shop is known by
  const cope = (x0: number, z0: number, x1: number, z1: number, y: number) => { const L = Math.hypot(x1 - x0, z1 - z0); at(b, (x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)).add(K.galv(), bev(L + 0.4, 0.07, 0.42, 0.015), 0, 0.03, 0); };
  cope(X0 - 0.15, FRONT, X1 + 0.15, FRONT, TOP); cope(X1 + 0.15, FRONT, X1 + 0.15, BACK, TOP); cope(OFFICE, BACK, X1 + 0.15, BACK, TOP); cope(X0 - 0.15, FRONT, X0 - 0.15, MID, TOP); cope(X0 - 0.15, MID, X0 - 0.15, BACK, LOW + 0.5); cope(X0, BACK, OFFICE, BACK, LOW + 0.5);
  // door linings
  for (const q of all('mlint')) { const X = q.w > q.d, w = X ? q.w : q.d, t = (X ? q.d : q.w) + 0.06, p = at(b, q.x, 0, q.z, X ? 0 : HP), y = q.b!; for (const e of [-1, 1]) p.add(K.galv(), bev(0.07, y, t, 0.01), e * (w / 2 - 0.035), y / 2, 0); p.add(K.galv(), bev(w, 0.07, t, 0.01), 0, y - 0.035, 0); }
}
/** a flat ceiling or floor with holes in it */
const plane = (b: B, m: Mat, x0: number, z0: number, x1: number, z1: number, y: number, s: number, down = false, holes: { x: number; z: number; w: number; d: number }[] = []) => { let L = [[x0, z0, x1, z1]]; for (const h of holes) { const [a, c, e, f] = [h.x - h.w / 2, h.z - h.d / 2, h.x + h.w / 2, h.z + h.d / 2]; L = L.flatMap((r) => (a >= r[2] || e <= r[0] || c >= r[3] || f <= r[1] ? [r] : [[r[0], r[1], r[2], c], [r[0], f, r[2], r[3]], [r[0], Math.max(c, r[1]), a, Math.min(f, r[3])], [e, Math.max(c, r[1]), r[2], Math.min(f, r[3])]].filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01))); } for (const r of L) I.level(b, m, r[0], r[1], r[2], r[3], y, s, down, r[0] * s, r[1] * s); };
/** where the shop's light panels hang, and which are dead */
export const PANEL = { x0: -11.2, dx: 2.62, nx: 9, z0: -5, dz: 2.35, nz: 5, w: 1.25, d: 0.32 };
export const panels = () => { const out: { x: number; z: number; on: 0 | 1 | 2 }[] = []; for (let i = 0; i < PANEL.nx; i++) for (let j = 0; j < PANEL.nz; j++) { const x = PANEL.x0 + i * PANEL.dx, z = PANEL.z0 + j * PANEL.dz; if (STORE_GAPS.some((g) => Math.abs(x - g.x) < g.w / 2 + 0.4 && Math.abs(z - g.z) < g.d / 2 + 0.3)) continue; const k = (i * 7 + j * 5) % 13; out.push({ x, z, on: k === 4 ? 0 : k === 9 ? 2 : 1 }); } return out; };
function floors(b: B) {
  plane(b, buffed(), X0, MID, X1, FRONT + 0.2, 0.004, 1 / 2.4); plane(b, X.render('#7f7f7a', 0.2), OFFICE, BACK - 0.15, X1, MID, 0.004, 0.3); plane(b, I.carpet('#4c5559'), STAFF, BACK, OFFICE, MID, 0.005, I.UV.carpet); plane(b, I.floorTile(), X0, BACK - 0.15, STAFF, MID, 0.004, I.UV.tile);
  const tileC = I.ceilingTile(); plane(b, tileC, X0, MID, X1, FRONT, HALL, I.UV.ceiling, true, STORE_GAPS); plane(b, tileC, X0, BACK, OFFICE, MID, LOW, I.UV.ceiling, true); plane(b, X.sheet('#8b9092', 0.2), OFFICE, BACK, X1, MID, HALL, 0.4, true);
  // ceiling grid, so the tiles sit in something, and the panels with their housings
  const g = M.white(); if (fine()) { for (let x = X0; x <= X1; x += 1.2) for (const [z0, z1] of STORE_GAPS.some((q) => Math.abs(x - q.x) < q.w / 2) ? [[MID, STORE_GAPS.find((q) => Math.abs(x - q.x) < q.w / 2)!.z - STORE_GAPS.find((q) => Math.abs(x - q.x) < q.w / 2)!.d / 2], [STORE_GAPS.find((q) => Math.abs(x - q.x) < q.w / 2)!.z + STORE_GAPS.find((q) => Math.abs(x - q.x) < q.w / 2)!.d / 2, FRONT]] : [[MID, FRONT]]) b.add(g, uvBox(0.03, 0.02, z1 - z0), x, HALL - 0.008, (z0 + z1) / 2); }
  for (const q of panels()) { b.add(M.dark(), uvBox(PANEL.w + 0.1, 0.05, PANEL.d + 0.1), q.x, HALL - 0.02, q.z); if (q.on === 1) b.add(tube(), uvBox(PANEL.w, 0.02, PANEL.d), q.x, HALL - 0.045, q.z); else if (!q.on) b.add(M.cream(), uvBox(PANEL.w, 0.02, PANEL.d), q.x, HALL - 0.045, q.z); }
  for (const [x, z] of [[-9.7, -10], [-4.3, -10]]) I.ceilingLamp(b, x, LOW, z, true, 1.2, 0.6); for (const [x, z] of [[1.2, -8.2], [6.2, -8.2], [1.2, -11.7], [6.2, -11.7], [10, -11.4]]) at(b, x, HALL - 0.35, z).add(K.galv(), bev(1.6, 0.08, 0.22, 0.02), 0, 0.04, 0).add(cool(), uvBox(1.5, 0.02, 0.12), 0, -0.01, 0).add(K.steel(), cyl(0.006, 0.006, 0.35, 4), -0.6, 0.22, 0).add(K.steel(), cyl(0.006, 0.006, 0.35, 4), 0.6, 0.22, 0);
  // services: sprinklers, air grilles, one long duct in the stockroom, cable tray
  for (const [x, z] of [[-9.8, -3.2], [-9.8, 3], [1.4, -3], [1.4, 3.8], [9.4, -4], [-5.8, 4.8]]) I.sprinkler(b, x, HALL, z); for (const [x, z] of [[-7.2, 3.4], [2.8, 3.7], [10, 0.6], [2.2, -5.2]]) I.ceilingVent(b, x, HALL, z); I.duct(b, -1.4, -8.9, 11, -8.9, HALL - 0.5, 0.2, HALL); if (fine()) I.pipes(b, -1.6, -13, 11.2, -13, HALL - 0.25);
}
/** the two rooflights: a deep white lining, a steel frame, a few panes left */
function rooflights(b: B) {
  const r = rng(9), f = K.dark(), g = M.glass(); for (const q of STORE_GAPS) { const w = q.w, d = q.d, y0 = HALL, y1 = TOP + 0.25, my = (y0 + y1) / 2, h = y1 - y0, m = X.render('#b4b1a6', 0.2);
    for (const e of [-1, 1]) { b.add(m, uvBox(w + 0.2, h, 0.1, 0.4), q.x, my, q.z + e * (d / 2 + 0.05)).add(m, uvBox(0.1, h, d, 0.4), q.x + e * (w / 2 + 0.05), my, q.z).add(f, bev(w + 0.2, 0.1, 0.14, 0.02), q.x, y1, q.z + e * (d / 2 + 0.04)).add(f, bev(0.14, 0.1, d + 0.2, 0.02), q.x + e * (w / 2 + 0.04), y1, q.z).add(M.black(), uvBox(w + 0.1, 0.03, 0.05), q.x, y0 + 0.005, q.z + e * d / 2).add(M.black(), uvBox(0.05, 0.03, d + 0.1), q.x + e * w / 2, y0 + 0.005, q.z); }
    const nx = Math.round(w / 1.1), nz = Math.round(d / 1.8); for (let i = 1; i < nx; i++) b.add(f, bev(0.06, 0.09, d, 0.01), q.x - w / 2 + (i * w) / nx, y1, q.z, (i === 2 ? 0.05 : 0)); for (let j = 1; j < nz; j++) b.add(f, bev(w, 0.07, 0.05, 0.01), q.x, y1 - 0.02, q.z - d / 2 + (j * d) / nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cx = q.x - w / 2 + ((i + 0.5) * w) / nx, cz = q.z - d / 2 + ((j + 0.5) * d) / nz, edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1; if (edge && r() < 0.6) b.add(g, new T.PlaneGeometry(w / nx - 0.06, d / nz - 0.06).rotateX(HP), cx, y1, cz); else if (r() < 0.7) { const s = new T.Shape([[-0.5, -0.5], [0.1 + r() * 0.3, -0.5], [-0.2 + r() * 0.2, -0.1], [-0.5, 0.1 + r() * 0.3]].map(([a, c]) => new T.Vector2(a * (w / nx - 0.06), c * (d / nz - 0.06)))); b.add(g, new T.ShapeGeometry(s).rotateX(HP), cx, y1, cz, 0, r() < 0.5 ? PI : 0); } }
    for (let i = 0; i < (fine() ? 26 : 8); i++) { const a = r() * 6.3, k = r(); b.add(g, new T.CircleGeometry(0.03 + r() * 0.1, 3).rotateX(-HP), q.x + Math.cos(a) * k * w * 0.42, 0.012, q.z + Math.sin(a) * k * d * 0.42, 0, r() * 6); } if (fine()) for (let i = 0; i < 3; i++) b.add(I.ceilingTile(), uvBox(0.58, 0.015, 0.58, 0.4), q.x + (r() - 0.5) * w * 0.7, 0.02 + i * 0.012, q.z + (r() - 0.5) * d * 0.7, 0.05, r() * 6);
    for (const e of [-1, 1]) I.cable(b, [[q.x + e * w * 0.4, TOP, q.z + d * 0.3], [q.x + e * w * 0.42, 3.4, q.z + d * 0.28], [q.x + e * w * 0.36, 2.95, q.z + d * 0.2]], 0.012);
  }
}
/** shop windows: dark frames, glass, bills stuck on the inside */
function front(b: B) {
  const f = K.dark(), g = M.glass(); GLASS.forEach(([a, e], n) => { const w = e - a, k = Math.max(2, Math.round(w / 1.25)), p = at(b, (a + e) / 2, 0, FRONT), h = HEAD - SILL; for (let i = 0; i <= k; i++) p.add(f, bev(0.06, h, 0.12, 0.012), -w / 2 + 0.03 + (i * (w - 0.06)) / k, SILL + h / 2, 0); for (const y of [SILL + 0.03, HEAD - 0.03, 2.45]) p.add(f, bev(w, 0.06, 0.11, 0.012), 0, y, 0); p.add(g, new T.PlaneGeometry(w, h), 0, SILL + h / 2, 0.01).add(K.galv(), bev(w + 0.06, 0.04, 0.5, 0.01), 0, SILL + 0.02, 0.02);
    const bills = [[['2 FOR 1|PLAIN CRISPS', 'red'], ['OPEN|ALL NIGHT', 'cream']], [['HOT PIES|WARM-ISH', 'red'], ['BREAD|TODAY’S. PROBABLY', 'price'], ['NOW HIRING|NOBODY', 'cream']], [['CHARGE|WHILE YOU SHOP', 'green'], ['MILK 1.09|WAS 1.10', 'price']], [['FRESH FRUIT|FROM SOMEWHERE', 'green'], ['OPEN|ALL NIGHT', 'red']]][n] as [string, 'red'][]; bills.forEach(([t, s], i) => { const X = -w / 2 + ((i + 0.55) * w) / bills.length, W = 0.85; p.add(lit(), sign(t, s, W, 0.5), X, 2.78, 0.02, 0, 0).add(M.paper(), new T.PlaneGeometry(W, W * 0.5), X, 2.78, 0.005, 0, PI); }); });
  // the doorway: leaves slid open behind the glass, a header with its sensor and what it has to say
  const cx = (DOORS.x0 + DOORS.x1) / 2, w = DOORS.x1 - DOORS.x0, p = at(b, cx, 0, FRONT); p.add(f, bev(w + 1.8, 0.22, 0.2, 0.02), 0, DOORS.h + 0.13, -0.24).add(K.galv(), uvBox(w, 0.012, 0.36), 0, 0.012, 0).add(M.black(), bev(0.24, 0.09, 0.1, 0.02), 0, DOORS.h + 0.02, 0.26).add(amber(), uvBox(0.03, 0.02, 0.01), 0.06, DOORS.h + 0.02, 0.315).add(lit(), sign('WELCOME|PLEASE KEEP MOVING', 'unit', 1.5, 0.2, 384), 0, DOORS.h + 0.28, 0.19).add(lit(), sign('THANK YOU FOR SHOPPING|8 REMAIN', 'unit', 1.7, 0.24, 384), 0, DOORS.h + 0.32, -0.36, 0, PI);
  for (const e of [-1, 1]) { const x = e * (w / 2 + 0.42); for (const q of [-0.42, 0.42]) p.add(f, bev(0.06, DOORS.h, 0.05, 0.01), x + q, DOORS.h / 2, -0.26); for (const y of [0.08, 1.05, DOORS.h - 0.05]) p.add(f, bev(0.84, y > 1 && y < 2 ? 0.05 : 0.1, 0.05, 0.01), x, y, -0.26); p.add(g, new T.PlaneGeometry(0.8, DOORS.h), x, DOORS.h / 2, -0.26); } b.add(K.rubber(), uvBox(w - 0.2, 0.014, 1.3), cx, 0.012, FRONT - 1).add(K.rubber(), uvBox(w - 0.2, 0.014, 1), cx, 0.012, FRONT + 0.95);
  // steel awning the length of the front, light under its lip
  const L = X1 - X0 + 0.6, A = at(b, (X0 + X1) / 2, 0, FRONT); A.add(clad('#3a4046'), uvBox(L, 0.1, 1.5, 0.5), 0, 3.26, 0.95).add(red(), bev(L, 0.24, 0.06, 0.015), 0, 3.27, 1.72).add(led(), uvBox(L - 0.1, 0.03, 0.03), 0, 3.14, 1.7).add(I.cleanPaint('#8f8d84'), uvBox(L, 0.02, 1.44), 0, 3.195, 0.95); for (let i = 0; i < 9; i++) { const x = -L / 2 + 1.4 + (i * (L - 2.8)) / 8; A.add(led(), cyl(0.1, 0.1, 0.02, 10), x, 3.185, 1).add(M.black(), new T.TorusGeometry(0.12, 0.02, 4, 12).rotateX(HP), x, 3.185, 1); X.rod(A, K.steel(), [x, 3.3, 1.6], [x, 4.15, 0.2], 0.018); I.lay(b, I.shine('#ffd9a0', 0.3), I.LIGHT.pool, (X0 + X1) / 2 + x, FRONT + 1, 3.6, 3, 0, 0.03); }
  // the name, standing on the parapet
  const N = at(b, cx, 4.5, FRONT + 0.32); N.add(red(), bev(9.4, 1.7, 0.26, 0.04), 0, 0, 0).add(led(), uvBox(9.2, 0.05, 0.05), 0, -0.83, 0.16).add(led(), uvBox(9.2, 0.05, 0.05), 0, 0.83, 0.16).add(lit(), art('name', 1024, 160, 8.9, 1.39, (c, W, H) => { c.fillStyle = '#8b2617'; c.fillRect(0, 0, W, H); c.font = "800 138px 'Saira Condensed'"; c.shadowColor = '#ffb45c'; c.shadowBlur = 26; c.fillStyle = '#fff1cf'; for (let i = 0; i < 2; i++) c.fillText('BARGAIN MORTY’S', W / 2, H / 2 + 8, W - 60); }), 0, 0, 0.14); for (const e of [-3.6, 0, 3.6]) N.add(K.steel(), bev(0.12, 0.9, 0.5, 0.02), e, -0.3, -0.35);
  A.add(lit(), sign('OPEN ALL NIGHT', 'lit', 2.6, 0.17, 512), 8.6, 3.8, 0.24).add(lit(), sign('COFFEE   BREAD   CHARGING', 'lit', 4.6, 0.1, 512), -8.2, 3.8, 0.24);
  // the corner that got driven through
  const q = rng(4), jag = (x: number, y: number, z: number, a: number, s: number) => b.add(g, new T.ShapeGeometry(new T.Shape([[0, 0], [s, 0], [s * 0.3, s * (1 + q())]].map(([u, v]) => new T.Vector2(u, v)))), x, y, z, 0, a); for (let i = 0; i < 6; i++) { jag(HOLE.x + 0.1 + i * 0.3, SILL + 0.04, FRONT, 0, 0.22 + q() * 0.2); jag(HOLE.x + 0.4 + i * 0.3, HEAD - 0.03, FRONT, PI, 0); }
  b.add(f, bev(0.06, 1.7, 0.1, 0.01), HOLE.x + 0.05, SILL + 0.85, FRONT).add(f, bev(0.06, 1.5, 0.1, 0.01), HOLE.x + 1.05, 2.45, FRONT - 0.12, -0.25, 0, 0.3).add(K.galv(), bev(X1 - HOLE.x, 0.04, 0.45, 0.01), (HOLE.x + X1) / 2 - 0.1, SILL + 0.02, FRONT); X.rubble(b, X1 + 0.75, 0, HOLE.z - 0.2, 0.4, 1.1, 0.7, 0.24); X.debris(b, X1 - 0.3, 5, 2, fine() ? 60 : 16, [X.render('#8b887e', 0.35), K.dark()], 0, 0.06); for (let i = 0; i < 26; i++) b.add(g, new T.CircleGeometry(0.03 + q() * 0.07, 3).rotateX(-HP), X1 - 0.4 + (q() - 0.5) * 3, 0.02, 5 + (q() - 0.5) * 3, 0, q() * 6);
  for (const y of [1.1, 1.8, 2.3]) b.add(K.steel(), cyl(0.01, 0.01, 0.5, 4), X1 + 0.15, y, HOLE.z + 0.15, 0.9 + y * 0.2, 0.2);
}
/** what stands on the roof, seen from the drones and the Crow's Nest */
function roofs(b: B) {
  const m = X.render('#55585a', 0.2); plane(b, m, X0 - 0.3, MID, X1 + 0.3, FRONT, TOP - 0.12, 0.3, false, STORE_GAPS); plane(b, m, OFFICE, BACK - 0.1, X1 + 0.3, MID, TOP - 0.12, 0.3); plane(b, m, X0 - 0.3, BACK - 0.1, OFFICE, MID, LOW + 0.38, 0.3);
  for (const [x, z] of [[-9.6, -3.6], [-9.6, 1.6], [2.6, -4.6], [9.6, -9], [4, -10.4]]) { X.airUnit(b, x, TOP - 0.12, z, 0.1, 1.9, 1.2, 1.2); if (fine()) b.add(K.galv(), bev(0.4, 0.3, 2.2, 0.02), x + 1.3, TOP + 0.1, z); } X.roofVent(b, 1.6, TOP - 0.12, 4.6, 1); X.roofVent(b, -6.4, TOP - 0.12, 4.4, 2); X.roofVent(b, -9.6, LOW + 0.38, -10, 0); X.antenna(b, 9.6, TOP - 0.12, -12.4, 0, 3.4, 1);
}
/** the way to the yard, roller half way up its rails, lamps outside */
function backs(b: B) {
  const x = (ROLLER[0] + ROLLER[1]) / 2, w = ROLLER[1] - ROLLER[0]; X.rollerDoor(b, x, 0, BACK - 0.16, PI, w, 3, 0.96); for (const e of [-1, 1]) b.add(K.yellow(), bev(0.14, 1.1, 0.14, 0.02), x + e * (w / 2 + 0.12), 0.55, BACK - 0.32); panel(at(b, x, 0, BACK - 0.17, PI), sign('DELIVERIES|NO DRIVERS BEYOND THIS POINT', 'unit', 1.7, 0.3, 384), 0, 3.45, 0.04, { lit: true });
  for (const [X2, y] of [[ROLLER[0] - 0.9, 3.3], [ROLLER[1] + 0.9, 3.3], [YARDDOOR[0] - 0.6, 2.7], [YARDDOOR[1] + 3, 2.7]]) X.wallLamp(b, X2, y, BACK - 0.17, PI); for (const z of [-11.5, -7.2, -1, 2.6]) X.wallLamp(b, X1 + THICK + 0.02, 3.2, z, HP);
  if (fine()) for (const z of [-9, 0.6]) X.downpipe(b, X1 + THICK + 0.03, TOP - 0.2, z, HP, TOP - 0.2);
  panel(at(b, (YARDDOOR[0] + YARDDOOR[1]) / 2, 0, BACK - 0.17, PI), sign('STAFF', 'red', 0.9, 0.24), 0, 2.72, 0.02);
  // a door leaf pushed back against the wall by each opening
  const leaf = (x: number, z: number, a: number, w: number, h: number, col: string, glass = false) => { const p = at(b, x, 0, z, a); p.add(skin(col, 0.55), bev(w, h, 0.05, 0.01), 0, h / 2 + 0.01, 0.03).add(K.galv(), bev(w * 0.86, 0.24, 0.06, 0.006), 0, 0.2, 0.032).add(K.galv(), bev(0.05, 0.3, 0.1, 0.01), w * 0.38, 1.05, 0.05); if (glass) p.add(M.dark(), bev(0.36, 0.6, 0.06, 0.02), 0, 1.6, 0.032); }; leaf(YARDDOOR[1] + 0.7, BACK - 0.19, PI, 1.3, 2.3, '#59636a'); leaf(STAFF - 0.12, -9.75, -HP, 1.2, 2.25, '#6d5a44', true); leaf(X0 - THICK - 0.05, 3.75, -HP, 1.2, 2.2, '#7f3527'); panel(at(b, X0 + 0.02, 0, 5.1, HP), sign('FIRE EXIT|MIND THE BRUSHES', 'green', 0.9, 0.34), 0, 2.62, 0.02, { lit: true });
}
export function building(b: B) { walls(b); floors(b); rooflights(b); front(b); roofs(b); backs(b); void STORE; void std; }
