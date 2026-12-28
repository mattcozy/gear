// The passenger car nobody has moved, the boxcar that brought the machines, the turntable it stands on, and the control box where the black plating starts.
import * as T from 'three';
import { Q, glow, rng, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';
import { K, bevel, boards, courierBox, lathe, pipe, prism, shade, type P3 } from './kit_out';
import { CAR, DECK, FREIGHT, GATE_N, GATE_S, TABLE, onTable } from '../sim/map_lastcall';
import { HP, PI, all, ballast, boxcar, daylight, face, fine, flat, level, own, pane0, plates, siding, signs, signsLit, type B, type Mat, type Put } from './lastcall_bits';
import { M } from './kit_in';

/** both rail cars in their own frame: u along, v across, the middle of the car at 0 */
const CAR_W = 3, SILVER = { u0: CAR.z0, u1: CAR.z1, v: 0, doors: CAR.doors, cab: 99, in: CAR.in } as const, RUST = { u0: -FREIGHT.l / 2, u1: FREIGHT.l / 2, v: 0, doors: [[-FREIGHT.door, FREIGHT.door]], in: FREIGHT.in } as const;
const rail = (b: B, u: number, _v: number) => at(b, CAR.x, 0, u, -HP), table = (b: B, u = 0, v = 0, y = 0) => { const [x, z] = onTable(u, v); return at(b, x, y, z, TABLE.turn); };
const under = () => flat('#2a2725', 0.85, 0.2), iron = () => flat('#4a3f38', 0.7, 0.4), grab = () => flat('#b08a35', 0.45, 0.2);
/** a wheel set and frame: x along the car */
function bogie(p: Put, x: number, z = 0) { const n = fine() ? 20 : 12; for (const w of [-0.9, 0.9]) { p.add(under(), cyl(0.07, 0.07, 1.6, 8), x + w, 0.47, z, HP); for (const s of [-1, 1]) p.add(iron(), cyl(0.45, 0.45, 0.12, n), x + w, 0.47, z + s * 0.72, HP).add(K.steel(), cyl(0.38, 0.38, 0.14, n), x + w, 0.47, z + s * 0.72, HP).add(under(), cyl(0.12, 0.14, 0.2, 10), x + w, 0.47, z + s * 0.86, HP); } for (const s of [-1, 1]) { p.add(under(), prism([[-1.35, 0.5], [-1.2, 0.72], [-0.4, 0.72], [-0.25, 0.42], [0.25, 0.42], [0.4, 0.72], [1.2, 0.72], [1.35, 0.5], [1.1, 0.36], [0.5, 0.36], [0.35, 0.26], [-0.35, 0.26], [-0.5, 0.36], [-1.1, 0.36]], 0.12), x, 0, z + s * 0.96); for (const q of [-0.16, 0, 0.16]) p.add(iron(), cyl(0.055, 0.055, 0.26, 7), x + q, 0.54, z + s * 0.98); } }
const couple = (p: Put, x: number, s: number) => p.add(under(), bevel(0.7, 0.2, 0.24, 0.04), x + s * 0.3, 0.78, 0).add(iron(), bevel(0.26, 0.3, 0.34, 0.06), x + s * 0.68, 0.78, 0).add(K.black(), pipe([[x, 0.72, 0.5], [x + s * 0.3, 0.42, 0.5], [x + s * 0.5, 0.36, 0.42]], 0.028));

function silver(b: B) {
  const c = SILVER, L = c.u1 - c.u0, m = (c.u0 + c.u1) / 2, p = rail(b, m, c.v), W = CAR_W / 2, X = (u: number) => u - m, fl = siding('#2f5b49'), st = flat('#d9cda9', 0.55), y0 = DECK, d = c.doors;
  shade(b, ...((): [number, number, number, number] => { const q = all('cardeck')[0]; return [q.x, 0.02, q.z, q.r!]; })(), L, CAR_W + 0.4);
  // underneath: deep skirts, tanks and boxes between the wheels, so nothing looks open that isn't
  p.add(under(), uvBox(L - 0.3, 0.5, 2.1), 0, 0.62, 0); for (const s of [-1, 1]) { p.add(under(), uvBox(L - 7.6, 0.58, 0.06), 0, 0.47, s * (W - 0.18)); for (let i = 0; i < 5; i++) p.add(i % 2 ? iron() : K.dark(), bevel(1.3, 0.46, 0.12, 0.03), -3.5 + i * 1.7, 0.5, s * (W - 0.14)).add(under(), uvBox(0.9, 0.02, 0.02), -3.5 + i * 1.7, 0.6, s * (W - 0.07)); }
  bogie(p, -L / 2 + 2.1); bogie(p, L / 2 - 2.1); couple(p, -L / 2, -1); couple(p, L / 2, 1);
  p.add(st, bevel(L, 0.12, CAR_W, 0.03), 0, y0 - 0.06, 0).add(flat('#5e6668', 0.8), uvBox(L - 0.1, 0.02, CAR_W - 0.2), 0, y0 + 0.004, 0).add(flat('#3d4c50', 0.9), uvBox(L - 2.6, 0.012, 0.9), -0.6, y0 + 0.016, 0);
  // sides, between doors: fluted below, blue band, windows, letter board
  const spans: [number, number][] = [[c.u0, d[0][0]], [d[0][1], d[1][0]], [d[1][1], c.u1]];
  for (const s of [-1, 1]) for (const [a, e] of spans) { const w = e - a, x = X((a + e) / 2), z = s * (W - 0.05), n = Math.max(1, Math.round((w - 0.3) / 1.45)), ww = (w - 0.3) / n; p.add(fl, uvBox(w, 0.78, 0.1, 2), x, y0 + 0.39, z).add(flat('#b8893c', 0.4, 0.3), uvBox(w, 0.12, 0.112), x, y0 + 0.84, z).add(st, uvBox(w, 0.1, 0.1), x, y0 + 0.95, z).add(fl, uvBox(w, 0.42, 0.1, 2), x, y0 + 2.09, z); p.add(flat('#b9bcb5', 0.6), uvBox(w, 0.95, 0.02), x, y0 + 0.5, z - s * 0.06).add(flat('#b9bcb5', 0.6), uvBox(w, 0.45, 0.02), x, y0 + 2.08, z - s * 0.06);
    for (let i = 0; i <= n; i++) p.add(st, uvBox(i % n ? 0.26 : 0.17, 0.9, 0.1), x - w / 2 + 0.15 + i * ww + (i ? 0 : -0.065) + (i === n ? 0.065 : 0), y0 + 1.44, z); for (let i = 0; i < n; i++) { const wx = x - w / 2 + 0.15 + (i + 0.5) * ww, cab = a + (wx - (x - w / 2)) > c.cab - 0.4 && s; p.add(cab ? K.black() : pane0(), uvBox(ww - 0.24, 0.86, 0.03), wx, y0 + 1.44, z - s * 0.012); if (!cab) { const g = new T.PlaneGeometry(ww - 0.24, 0.84), q = g.attributes.uv; for (let k = 0; k < 4; k++) q.setX(k, (wx + (q.getX(k) - 0.5) * s * -ww) * 0.13 + s * 0.31); p.add(daylight(), g, wx, y0 + 1.44, z - s * 0.031, 0, s > 0 ? PI : 0); } for (const q of [-1, 1]) p.add(K.rubber(), uvBox(ww - 0.2, 0.035, 0.112), wx, y0 + 1.44 + q * 0.42, z).add(K.rubber(), uvBox(0.035, 0.86, 0.112), wx + q * (ww / 2 - 0.12), y0 + 1.44, z); }
  }
  // doors: pocket leaves half out, posts, the lit strip over them, fold-down steps
  for (const s of [-1, 1]) for (const [a, e] of d) { const x = X((a + e) / 2), z = s * (W - 0.05), w = e - a; for (const q of [-1, 1]) p.add(grab(), bevel(0.06, 2.15, 0.16, 0.015), x + q * (w / 2 + 0.01), y0 + 1.07, z).add(st, bevel(0.16, 2.08, 0.045, 0.01), x + q * (w / 2 - 0.08), y0 + 1.05, z - s * 0.03).add(pane0(), uvBox(0.09, 0.8, 0.05), x + q * (w / 2 - 0.08), y0 + 1.5, z - s * 0.03); p.add(st, uvBox(w, 0.17, 0.1), x, y0 + 2.215, z).add(M.amber(), uvBox(w - 0.3, 0.03, 0.02), x, y0 + 2.2, z + s * 0.055).add(grab(), uvBox(w - 0.1, 0.012, 0.1), x, y0 + 0.012, z - s * 0.03); }
  // ends: a blunt nose with a gangway door in the west, the driving end (nobody drives) in the east
  for (const s of [-1, 1]) { const x = (s * L) / 2; p.add(fl, uvBox(0.1, 0.95, CAR_W - 0.1, 2), x - s * 0.05, y0 + 0.47, 0).add(st, uvBox(0.1, 1.35, CAR_W - 0.1), x - s * 0.05, y0 + 1.63, 0).add(K.dark(), bevel(0.08, 2.05, 0.86, 0.02), x, y0 + 1.05, 0).add(K.rubber(), bevel(0.12, 2.2, 0.1, 0.03), x + s * 0.02, y0 + 1.1, 0.52).add(K.rubber(), bevel(0.12, 2.2, 0.1, 0.03), x + s * 0.02, y0 + 1.1, -0.52).add(pane0(), uvBox(0.02, 0.7, 0.5), x + s * 0.045, y0 + 1.55, 0); for (const q of [-1, 1]) p.add(pane0(), uvBox(0.03, 0.72, 0.62), x + s * 0.005, y0 + 1.6, q * 0.98).add(q * s > 0 ? K.head() : K.tail(), cyl(0.09, 0.09, 0.05, 12), x + s * 0.02, y0 + 0.62, q * 1.12, 0, 0, HP); p.add(K.rubber(), bevel(0.06, 0.12, CAR_W - 0.2, 0.02), x + s * 0.02, y0 + 0.02, 0); }
  p.add(signsLit(), face('dest', 1.3), L / 2 + 0.012, y0 + 2.12, 0, 0, HP).add(signsLit(), face('dest', 1.05), -L / 2 - 0.012, y0 + 2.1, 0, 0, -HP);
  for (const s of [-1, 1]) for (const u of [-9.1]) p.add(signs(), face('car', 0.8), X(u), y0 + 2.1, s * (W + 0.002), 0, s > 0 ? 0 : PI);
  // roof: rolled edges, ribs, air units
  const prof: [number, number][] = [[-W, c.in], [W, c.in], [W, c.in + 0.1], [W - 0.1, c.in + 0.24], [W - 0.4, c.in + 0.33], [-W + 0.4, c.in + 0.33], [-W + 0.1, c.in + 0.24], [-W, c.in + 0.1]]; p.add(flat('#8f9799', 0.42, 0.45), prism(prof, L, 0.5).rotateY(HP), 0, 0, 0); for (let i = 1; i < 12; i++) p.add(st, uvBox(0.04, 0.02, 2.1), -L / 2 + (i * L) / 12, c.in + 0.335, 0); for (let i = 0; i < 5; i++) p.add(flat('#8f9799', 0.42, 0.45), lathe([[0.16, 0], [0.18, 0.12], [0.26, 0.2], [0, 0.26]], 10), -L / 2 + 1.6 + i * 2.35, c.in + 0.32, 0);
  // inside: ceiling, light strips, poles, seats, a luggage rack
  p.add(flat('#c3c4bd', 0.6), uvBox(L - 0.2, 0.03, CAR_W - 0.24), 0, c.in - 0.02, 0); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) p.add(i === 4 ? K.white() : M.lamp(), uvBox(1.5, 0.03, 0.12), -L / 2 + 1.7 + i * 2.25, c.in - 0.05, s * 0.72); p.add(grab(), cyl(0.018, 0.018, L - 3, 7), -1, y0 + 1.98, s * 0.55, 0, 0, HP); }
  for (const u of [-13.3, -10.7, -7.5, -5.1]) for (const s of [-1, 1]) p.add(grab(), cyl(0.018, 0.018, 2.28, 8), X(u), y0 + 1.14, s * 0.62);
  for (const q of all('seat')) { const s = Math.sign(q.x - CAR.x), e = at(b, q.x, DECK, q.z, -s * HP), cl = flat('#7c2f28', 0.9), n = 4, w = q.d / n; e.add(boards('#6b4a30'), uvBox(q.d, 0.34, 0.4, 1), 0, 0.17, -0.02); for (let i = 0; i < n; i++) e.add(cl, bevel(w - 0.02, 0.12, 0.54, 0.035), -q.d / 2 + (i + 0.5) * w, 0.4, 0).add(cl, bevel(w - 0.02, 0.5, 0.09, 0.035), -q.d / 2 + (i + 0.5) * w, 0.72, -0.22, -0.1); }
}

function rust(b: B) {
  const c = RUST, L = c.u1 - c.u0, m = (c.u0 + c.u1) / 2, p = table(b), W = CAR_W / 2, X = (u: number) => u - m, bx = boxcar(), y0 = DECK, [a, e] = c.doors[0], red = flat('#7f3d2c', 0.75, 0.1), wd = boards('#6b543c');
  shade(b, ...((): [number, number, number, number] => { const q = all('boxdeck')[0]; return [q.x, 0.02, q.z, q.r!]; })(), L, CAR_W + 0.4);
  p.add(under(), uvBox(L - 0.4, 0.46, 1.7), 0, 0.6, 0).add(red, bevel(L, 0.16, CAR_W, 0.02), 0, y0 - 0.08, 0).add(wd, uvBox(L - 0.2, 0.02, CAR_W - 0.24, 0.8), 0, y0 + 0.006, 0); for (const s of [-1, 1]) p.add(under(), uvBox(L - 7, 0.5, 0.08), 0, 0.45, s * (W - 0.24)).add(red, prism([[-L / 2 + 3.2, 0.76], [L / 2 - 3.2, 0.76], [L / 2 - 3.8, 0.36], [-L / 2 + 3.8, 0.36]], 0.06), 0, 0, s * (W - 0.12)); bogie(p, -L / 2 + 1.9); bogie(p, L / 2 - 1.9); couple(p, -L / 2, -1); couple(p, L / 2, 1); p.add(iron(), cyl(0.2, 0.2, 1.3, 12), 0.8, 0.5, W - 0.34, 0, 0, HP);
  for (const s of [-1, 1]) { const z = s * (W - 0.05); for (const [q, t] of [[c.u0, a], [e, c.u1]]) p.add(bx, uvBox(t - q, c.in - y0, 0.1, 0.625), X((q + t) / 2), (y0 + c.in) / 2, z).add(wd, uvBox(t - q, c.in - y0 - 0.1, 0.03, 0.8), X((q + t) / 2), (y0 + c.in) / 2, z - s * 0.06); p.add(red, uvBox(e - a, 0.36, 0.1), X((a + e) / 2), c.in - 0.18, z);
    // the door slid back along its rails
    const dx = X(s > 0 ? e + 1.25 : a - 1.25), D = 2.4; p.add(bx, uvBox(D, 2.2, 0.07, 0.625), dx, y0 + 1.12, z + s * 0.1).add(red, bevel(D, 0.1, 0.1, 0.02), dx, y0 + 0.06, z + s * 0.12).add(red, bevel(D, 0.1, 0.1, 0.02), dx, y0 + 2.2, z + s * 0.12); for (const q of [-1, 1]) p.add(red, bevel(0.1, 2.2, 0.1, 0.02), dx + q * (D / 2 - 0.05), y0 + 1.12, z + s * 0.12).add(iron(), rodG(D - 0.2, 2), dx, y0 + 1.12, z + s * 0.14, 0, 0, q * Math.atan2(2, D - 0.2)); p.add(iron(), uvBox(6.4, 0.06, 0.08), X((a + e) / 2) + (s > 0 ? 1.2 : -1.2), y0 + 2.29, z + s * 0.14).add(iron(), uvBox(6.4, 0.05, 0.08), X((a + e) / 2) + (s > 0 ? 1.2 : -1.2), y0 - 0.02, z + s * 0.14);
    for (const q of [a, e]) p.add(red, bevel(0.12, 2.3, 0.14, 0.02), X(q), y0 + 1.15, z);
    for (const q of [-L / 2 + 0.06, L / 2 - 0.06]) p.add(red, bevel(0.14, c.in - y0, 0.14, 0.02), q, (y0 + c.in) / 2, z); for (let i = 0; i < 6; i++) p.add(K.white(), uvBox(0.42, 0.025, 0.025), L / 2 - 0.42, y0 + 0.2 + i * 0.36, z + s * 0.12); p.add(signs(), face('rust', 1.5), X(s > 0 ? -2.6 : 3.6), y0 + 1.62, z + s * 0.056, 0, s > 0 ? 0 : PI); }
  for (const s of [-1, 1]) { const x = (s * L) / 2; p.add(bx, uvBox(0.06, c.in - y0, CAR_W - 0.1, 0.625), x - s * 0.06, (y0 + c.in) / 2, 0).add(wd, uvBox(0.03, c.in - y0 - 0.1, CAR_W - 0.24, 0.8), x - s * 0.11, (y0 + c.in) / 2, 0); for (let i = 0; i < 6; i++) p.add(red, bevel(0.09, 0.09, CAR_W - 0.2, 0.025), x - s * 0.01, y0 + 0.25 + i * 0.42, 0); p.add(iron(), cyl(0.3, 0.3, 0.03, 16, true), x + s * 0.12, y0 + 1.5, 0.7, 0, 0, HP).add(iron(), cyl(0.02, 0.02, 0.2, 6), x + s * 0.06, y0 + 1.5, 0.7, 0, 0, HP); for (let i = 0; i < 7; i++) p.add(K.steel(), uvBox(0.02, 0.025, 0.4), x + s * 0.08, y0 + 0.2 + i * 0.36, -1.1); }
  p.add(red, prism([[-W - 0.04, c.in], [W + 0.04, c.in], [W + 0.04, c.in + 0.08], [0, c.in + 0.34], [-W - 0.04, c.in + 0.08]], L + 0.1, 0.5).rotateY(HP)); for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) p.add(red, uvBox(0.05, 0.04, W + 0.02), -L / 2 + (i * L) / 14, c.in + 0.225, s * (W / 2), s * 0.17); p.add(flat('#7d7f7c', 0.6, 0.4), uvBox(L - 0.4, 0.03, 0.5), 0, c.in + 0.38, 0);
  for (const s of [-1, 1]) machines(at2(p, s * (L / 2 - 0.68), y0, 0, s * -HP));
}
const rodG = (w: number, h: number) => uvBox(Math.hypot(w, h), 0.05, 0.02);
const at2 = (p: Put, x: number, y: number, z: number, a: number): Put => { const o = { add(m: Mat, g: T.BufferGeometry, X = 0, Y = 0, Z = 0, rx = 0, ry = 0, rz = 0) { const c = Math.cos(a), s = Math.sin(a); p.add(m, g, x + X * c + Z * s, y + Y, z - X * s + Z * c, rx, ry + a, rz); return o; } }; return o as unknown as Put; };
const pale = () => flat('#e4e9e9', 0.32, 0.05), seam = () => flat('#9fabad', 0.5), inky = () => flat('#12181b', 0.12, 0.5), glim = () => glow('#a9ecf5', 1.7) as Mat;
/** a rack of white machines waiting their turn, 2.7 wide and 2.2 high, facing +z */
function machines(p: Put) {
  p.add(seam(), uvBox(2.72, 2.2, 0.9), 0, 1.12, -0.12); for (let i = 0; i < 4; i++) { const x = -1.02 + i * 0.68; p.add(pale(), bevel(0.64, 2.12, 0.96, 0.09), x, 1.14, 0.02).add(inky(), bevel(0.4, 0.62, 0.03, 0.02), x, 1.72, 0.505).add(glim(), uvBox(0.26, 0.014, 0.01), x, 1.5, 0.524).add(seam(), uvBox(0.5, 0.01, 0.01), x, 1.2, 0.502).add(seam(), uvBox(0.5, 0.01, 0.01), x, 0.62, 0.502).add(pale(), bevel(0.09, 0.5, 0.1, 0.035), x - 0.24, 0.92, 0.53).add(pale(), bevel(0.09, 0.5, 0.1, 0.035), x + 0.24, 0.92, 0.53).add(inky(), cyl(0.06, 0.06, 0.12, fine() ? 14 : 8), x - 0.24, 1.2, 0.52, HP).add(inky(), cyl(0.06, 0.06, 0.12, fine() ? 14 : 8), x + 0.24, 1.2, 0.52, HP); }
}
/** an open crate: slatted wood, pale foam, and one of them lying in it with its lid off */
function openCrate(p: Put, w: number, h: number, d: number) {
  const wd = boards('#c09a68'), t = 0.04, foam = flat('#cfd6d6', 0.95); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const H = (h - 0.12) / 4; p.add(wd, bevel(w, H - 0.03, t, 0.008, 1), 0, 0.1 + (i + 0.5) * H, s * (d / 2 - t)).add(wd, bevel(t, H - 0.03, d - 0.08, 0.008, 1), s * (w / 2 - t), 0.1 + (i + 0.5) * H, 0); } for (const x of [-1, 1]) p.add(wd, bevel(0.1, h, 0.09, 0.01, 1), x * (w / 2 - 0.05), h / 2, s * (d / 2 - 0.045)); p.add(signs(), face('load', 0.72), 0, h * 0.6, s * (d / 2 + 0.001), 0, s > 0 ? 0 : PI); }
  p.add(wd, uvBox(w - 0.06, 0.08, d - 0.06, 1), 0, 0.06, 0).add(foam, uvBox(w - 0.12, h - 0.34, d - 0.12), 0, (h - 0.34) / 2 + 0.1, 0).add(pale(), bevel(w - 0.5, 0.3, d - 0.55, 0.1), 0, h - 0.17, 0).add(inky(), bevel(0.5, 0.04, 0.32, 0.015), w * 0.12, h - 0.015, 0).add(glim(), uvBox(0.3, 0.008, 0.016), w * 0.12, h + 0.008, 0.1); p.add(wd, bevel(w, 0.05, d * 0.8, 0.01, 1), -w / 2 - 0.1, h * 0.45, 0.12, 0, 0.1, HP - 0.18);
}

function steps(b: B) {
  // a plank stair to every rail-car door
  for (const q of all('carstep', 'boxstep')) { const long = q.w > q.d, W = long ? q.w : q.d, D = long ? q.d : q.w, p = at(b, q.x, 0, q.z, (q.r ?? 0) + (long ? 0 : HP)), wd = boards('#84694a'); p.add(wd, bevel(W, 0.05, D, 0.012, 1), 0, q.h - 0.025, 0); for (const x of [-1, 0, 1]) p.add(wd, uvBox(0.07, q.h - 0.05, D - 0.04, 1), x * (W / 2 - 0.06), (q.h - 0.05) / 2, 0); p.add(flat('#c0a04a'), uvBox(W - 0.04, 0.006, 0.05), 0, q.h + 0.002, 0).add(K.black(), uvBox(W - 0.1, q.h - 0.08, 0.02), 0, q.h / 2 - 0.03, 0); }
}


/** a flat ring or disc, its picture in world metres */
const disc = (r0: number, r1: number, y: number, s: number, seg = 72) => { const g = new T.RingGeometry(r0, r1, seg, 1).rotateX(-HP).translate(TABLE.x, y, TABLE.z), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * s, p.getZ(i) * s); return g; };
/** rails along the piece's x, L long, on sleepers in stone (or, `deck`, let into planks) */
function track(p: Put, L: number, deck = false) { const st = flat('#a89f92', 0.35, 0.6), n = Math.round(L / 0.62); if (!deck) for (let i = 0; i < n; i++) p.add(boards('#5b4a3a'), bevel(0.24, 0.07, 2.3, 0.015, 1), -L / 2 + (i + 0.5) * (L / n), 0.025, 0); for (const s of [-1, 1]) p.add(iron(), uvBox(L, 0.03, 0.15), 0, 0.05, s * 0.75).add(st, bevel(L, 0.05, 0.065, 0.012), 0, 0.085, s * 0.75); }
function ground(b: B) {
  const R = TABLE.r, rim = flat('#6d6a63', 0.6, 0.4), k = (g: readonly number[]) => (g[0] + g[1]) / 2;
  level(b, ballast(), k(GATE_N) - 1.35, k(GATE_N) + 1.35, -19, CAR.z1 + 1.1, 0.014, 0.7); level(b, ballast(), k(GATE_S) - 1.35, k(GATE_S) + 1.35, TABLE.z + R, 19, 0.014, 0.7);
  track(at(b, k(GATE_N), 0, (CAR.z1 + 1 - 19) / 2, HP), CAR.z1 + 20); track(at(b, k(GATE_S), 0, (TABLE.z + R + 19) / 2, HP), 19 - TABLE.z - R);
  // the turntable: a brass-worn steel rim, a gap you can see the pit through, then the planked deck with the boxcar's own rails let into it
  const seg = Q.level > 0 ? 96 : 48; b.add(rim, disc(R - 0.22, R, 0.03, 0.5, seg)).add(K.black(), disc(R - 0.3, R - 0.22, 0.022, 0.5, seg)).add(flat('#8a8274', 0.5, 0.5), disc(R - 0.42, R - 0.3, 0.034, 0.5, seg)); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; b.add(iron(), cyl(0.045, 0.045, 0.02, 8), TABLE.x + Math.cos(a) * (R - 0.11), 0.04, TABLE.z + Math.sin(a) * (R - 0.11)); }
  const wd = boards('#8b7459'), n = 26, r0 = R - 0.42, tr = rng(8); for (let i = 0; i < n; i++) { const u = -r0 + ((i + 0.5) * 2 * r0) / n, h = Math.sqrt(Math.max(0, r0 * r0 - u * u)), w = (2 * r0) / n; if (h < 0.3) continue; const g = uvBox(w - 0.016, 0.03, h * 2, 0.9); table(b, u, 0).add(i % 5 === 3 ? boards('#7a6650') : tr() < 0.12 ? boards('#a08a6c') : wd, g, 0, 0.018, 0); } track(table(b, 0, 0, 0.0), r0 * 2, true);
}
/** the one source: a clean black cabinet bolted on where the turntable's old lever box was. Plating works outward from it, along the rim and the rails, and up to the billboard */
function source(b: B) {
  const core = flat('#101417', 0.3, 0.7), lit = glow('#8fe4f2', 1.6) as Mat, r = rng(41); for (const q of all('control')) { const p = own(b, q); p.add(core, bevel(q.w, q.h - 0.06, q.d, 0.05), 0, q.h / 2 + 0.03, 0).add(flat('#20272b', 0.4, 0.55), bevel(q.w + 0.08, 0.1, q.d + 0.08, 0.03), 0, 0.05, 0); for (const s of [-1, 1]) { p.add(lit, uvBox(q.w * 0.62, 0.016, 0.01), 0, 1.42, s * (q.d / 2 + 0.004)); for (let i = 0; i < 5; i++) p.add(flat('#1e2529', 0.4, 0.6), uvBox(q.w * 0.7, 0.03, 0.02), 0, 0.5 + i * 0.12, s * (q.d / 2 + 0.006)); } for (let i = 0; i < 9; i++) p.add(i % 3 ? core : flat('#1e2529', 0.4, 0.6), cyl(0.12, 0.14, 0.24 + r() * 0.5, 6), (r() - 0.5) * (q.w - 0.1), 0.14, (i % 2 ? 1 : -1) * (q.d / 2 - 0.02 + r() * 0.06), 0, r()); shade(b, q.x, 0.02, q.z, q.r ?? 0, q.w, q.d);
    // the rusted lever it replaced still stands beside it, pinned down
    p.add(iron(), bevel(0.3, 0.05, 0.3, 0.01), 0.72, 0.03, 0.1).add(flat('#8a3a2c', 0.7, 0.2), cyl(0.022, 0.028, 0.5, 7), 0.72, 0.2, 0.1, 0, 0, -0.9);
    plates(at(b, q.x, 0.02, q.z), 5.2, 5.2, 51, (x, z) => 1.15 - Math.hypot(x, z) / 2, 0.1);
    // round the rim to the rails, and along both of them
    for (let i = 0; i < 15; i++) { const a = -2.44 + i * 0.13, k = 0.5 - i * 0.03; plates(at(b, TABLE.x + Math.cos(a) * (TABLE.r - 0.1), 0.04, TABLE.z + Math.sin(a) * (TABLE.r - 0.1), -a - HP), 0.9, 0.5, 70 + i, () => k, 0.07); }
    for (const e of [-0.75, 0.75]) plates(at(b, CAR.x + e, 0.1, -2.6, HP), 2.2, 0.3, 60 + e, () => 0.5, 0.06); for (const e of [-0.75, 0.75]) plates(table(b, 5.2, e, 0.1), 1.6, 0.3, 64 + e, () => 0.4, 0.06);
    // along the foot of the west wall to the billboard's near leg, up it, and out over the paper
    for (let i = 0; i < 13; i++) plates(at(b, -8.55 + Math.sin(i * 1.7) * 0.12, 0.02, -1.6 - i * 1.08), 0.6, 1.2, 90 + i, (x) => 0.75 - Math.abs(x) * 1.1, 0.075); b.add(core, pipe([[q.x, 0.08, q.z], [-7.6, 0.05, -1.4], [-8.5, 0.05, -4], [-8.55, 0.05, -10], [-8.45, 0.05, -14.6], [-8.05, 0.12, -15.4]] as P3[], 0.045, 6)); }
}
export const TRAINED = new Set(['car', 'cardeck', 'carroof', 'cartop', 'box', 'boxdeck', 'boxroof', 'boxstep', 'carstep', 'seat', 'cargo', 'control', 'machine']);
export function train(b: B) { ground(b); silver(b); rust(b); steps(b); source(b); for (const q of all('cargo')) openCrate(own(b, q), q.w, q.h - (q.b ?? 0), q.d); const [x, z] = onTable(2.4, -1.05); courierBox(b, x, DECK + 0.02, z, TABLE.turn + 0.25, '9 to 5'); }
