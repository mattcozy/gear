// The Stack: the training tower. Steel frame, white modules, decks and stairs, and the glass room on top.
import * as T from 'three';
import * as I from './kit_in';
import * as X from './kit_out';
import { L1, L2, SILL, TOWER as W } from '../sim/map_stack';
import { HP, K, LIT, M, PI, all, alu, at, cb, char, charL, clad, cladD, concD, cyl, deckM, display, dress, mark, MARK, pane2, fine, led, pv, rng, safe, say, sign, tan, uvBox, white, type B, type Mat } from './stack_bits';

/** a bar from one point to another */
const bar = (b: B, m: Mat, a: number[], c: number[], w = 0.06, h = w) => { const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], L = Math.hypot(dx, dy, dz); b.add(m, uvBox(w, h, L), (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, -Math.asin(dy / L), Math.atan2(dx, dz)); };
/** steps run from `from` towards `to`; sides, treads, a rail each side */
function stairs(b: B, from: number[], to: number[], w: number, n: number, rails = [-1, 1]) {
  const dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, rise = (to[1] - from[1]) / n, run = L / n, a = Math.atan2(ux, uz), H = to[1] - from[1];
  for (let i = 0; i < n; i++) { const k = (i + 0.5) * run, y = from[1] + (i + 1) * rise, x = from[0] + ux * k, z = from[2] + uz * k, p = at(b, x, y, z, a); p.add(X.treads(), uvBox(w - 0.1, 0.045, run + 0.03, 1), 0, -0.024, 0).add(safe(), uvBox(w - 0.1, 0.02, 0.035), 0, -0.008, -run / 2 + 0.01).add(charL(), uvBox(w - 0.1, rise, 0.02), 0, -rise / 2 - 0.03, run / 2 - 0.01); if (i && fine()) p.add(char(), uvBox(w - 0.12, 0.02, run), 0, -0.3, 0); }
  for (const q of [-1, 1]) { const ox = uz * q * (w / 2 - 0.03), oz = -ux * q * (w / 2 - 0.03), A = [from[0] + ox, from[1] + 0.08, from[2] + oz], C = [to[0] + ox, to[1] - 0.12, to[2] + oz]; bar(b, char(), A, C, 0.06, 0.3); if (!rails.includes(q)) continue; bar(b, alu(), [A[0], from[1] + rise + 0.98, A[2]], [C[0], to[1] + 0.98, C[2]], 0.045); bar(b, char(), [A[0], from[1] + rise + 0.55, A[2]], [C[0], to[1] + 0.55, C[2]], 0.02); const m = Math.round(L / 1.25); for (let i = 0; i <= m; i++) { const k = i / m, y = from[1] + rise + k * (H - rise); b.add(char(), uvBox(0.04, 1, 0.04), A[0] + ux * L * k, y + 0.48, A[2] + uz * L * k); } }
}
export function tower(b: B) {
  const X0 = W.x0, X1 = W.x1, Z0 = W.z0, Z1 = W.z1, A = L1 - 0.22, B2 = L2 - 0.22;
  dress(b, 'tmod', { body: clad(), top: B2, floors: [0, L1, L2], cap: null, every: 1.4 });
  // the frame that carries the modules: a steel line at every corner and floor
  for (const x of [-W.rx, W.rx]) for (const z of [W.rz0, W.rz1]) { b.add(char(), cb(0.22, B2, 0.22, 0.015), x, B2 / 2, z); for (const y of [0.06, A - 0.05, L1 + 0.06, B2 - 0.05]) b.add(alu(), cb(0.26, 0.12, 0.26, 0.015), x, y, z); }
  for (const y of [A - 0.09, B2 - 0.09]) { for (const z of [W.rz0, W.rz1]) b.add(char(), uvBox(W.rx * 2, 0.16, 0.2), 0, y, z); for (const x of [-W.rx, W.rx]) b.add(char(), uvBox(0.2, 0.16, W.rz1 - W.rz0), x, y, (W.rz0 + W.rz1) / 2); }
  for (const q of all('tcol')) { b.add(char(), cb(0.24, q.h, 0.1, 0.01), q.x, q.h / 2, q.z).add(char(), cb(0.1, q.h, 0.24, 0.01), q.x, q.h / 2, q.z).add(alu(), cb(0.42, 0.04, 0.42, 0.01), q.x, 0.02, q.z).add(safe(), uvBox(0.255, 0.18, 0.255), q.x, 1.5, q.z); X.shade(b, q.x, 0, q.z, 0, 0.3, 0.3); if (fine()) for (const e of [-1, 1]) for (const f of [-1, 1]) b.add(K.steel(), cyl(0.016, 0.016, 0.05, 6), q.x + e * 0.16, 0.05, q.z + f * 0.16); }
  // decks: timber-look boards on a steel tray, joists and lights underneath
  for (const q of all('tdeck')) { b.add(char(), uvBox(q.w, 0.19, q.d, 0.4), q.x, q.b! + 0.095, q.z).add(deckM(), uvBox(q.w - 0.08, 0.035, q.d - 0.08, 0.9), q.x, q.h - 0.0175, q.z); for (let z = q.z - q.d / 2 + 0.2; z < q.z + q.d / 2 - 0.1; z += 0.2) b.add(K.black(), uvBox(q.w - 0.1, 0.004, 0.012), q.x, q.h, z); }
  for (let z = Z0 + 0.8; z < Z1; z += 1.15) b.add(charL(), uvBox(X1 - X0 - 0.2, 0.09, 0.07), 0, A - 0.045, z);
  for (const [x, z, w, d] of [[-3.6, 0.3, 0.07, 7], [3.6, 0.3, 0.07, 7], [0, 4, 6, 0.07], [0, -4, 6, 0.07]]) b.add(led(), uvBox(w, 0.03, d), x, A - 0.1, z);
  for (const [z, l] of [[Z0 - 0.012, PI], [Z1 + 0.012, 0]]) b.add(white(), cb(X1 - X0 + 0.02, 0.2, 0.03, 0.006), 0, L1 - 0.11, z, 0, l); for (const x of [X0 - 0.012, X1 + 0.012]) b.add(white(), cb(0.03, 0.2, Z1 - Z0 + 0.02, 0.006), x, L1 - 0.11, (Z0 + Z1) / 2);
  // rails: posts, a flat top, three wires
  for (const q of all('trail')) { const ax = q.w > q.d, L = Math.max(q.w, q.d), p = at(b, q.x, q.b!, q.z, ax ? 0 : HP), n = Math.max(1, Math.round(L / 1.3)); p.add(alu(), cb(L, 0.035, 0.07, 0.008), 0, 1.04, 0); for (let i = 0; i <= n; i++) p.add(char(), cb(0.05, 1.03, 0.018, 0.004), -L / 2 + 0.03 + (i * (L - 0.06)) / n, 0.515, 0); for (const y of fine() ? [0.12, 0.33, 0.54, 0.75, 0.9] : [0.3, 0.65]) p.add(K.steel(), uvBox(L, 0.008, 0.008), 0, y, 0); }
  // the ways up
  stairs(b, [W.east.from, 0, W.east.z], [X1, L1, W.east.z], W.east.w, 10); stairs(b, [0, 0, W.south.from], [0, L1, Z1], W.south.w, 10); stairs(b, [3, L1, -4.05], [-1.2, L2, -4.05], 1.4, 10); stairs(b, [-3, L1, 3.25], [1.2, L2, 3.25], 1.4, 10);
  { const L = X0 - W.ramp.from, a = Math.atan2(L1, L), l = Math.hypot(L, L1), cx = (X0 + W.ramp.from) / 2, z = W.ramp.z, w = W.ramp.w; b.add(char(), uvBox(l, 0.2, w, 0.5), cx + 0.03, L1 / 2 - 0.06, z, 0, 0, a).add(X.treads(), uvBox(l, 0.02, w - 0.16, 1), cx, L1 / 2 + 0.05, z, 0, 0, a); for (let i = 1; i < 16; i++) b.add(safe(), uvBox(0.03, 0.02, w - 0.3), W.ramp.from + (i / 16) * L, (i / 16) * L1 + 0.062, z, 0, 0, a);
    for (const q of [-1, 1]) { const Z = z + q * (w / 2 - 0.04); b.add(char(), uvBox(l, 0.34, 0.07), cx, L1 / 2 + 0.04, Z, 0, 0, a); bar(b, alu(), [W.ramp.from + 1.6, 0.6 + 1, Z], [X0, L1 + 1, Z], 0.045); for (let i = 0; i <= 5; i++) { const k = 0.2 + i * 0.16; b.add(char(), uvBox(0.04, 1, 0.04), W.ramp.from + k * L, k * L1 + 0.52, Z); } } for (const k of [0.5, 0.78]) { const x = W.ramp.from + k * L; for (const q of [-0.7, 0.7]) b.add(char(), uvBox(0.1, k * L1 - 0.1, 0.1), x, (k * L1 - 0.1) / 2, z + q); b.add(char(), uvBox(0.08, 0.08, 1.5), x, k * L1 - 0.2, z); } }
  // ground room: core with the power riser, benches, kit cases
  const core = all('tcore')[0], cp = at(b, core.x, 0, core.z); cp.add(charL(), cb(core.w, core.h, core.d, 0.02), 0, core.h / 2, 0).add(safe(), uvBox(core.w + 0.01, 0.06, core.d + 0.01), 0, 2.3, 0); display(cp, LIT.remain, 1.2, 0, 1.6, core.d / 2 + 0.03); display(cp, LIT.runs, 1.2, 0, 1.6, -core.d / 2 - 0.03, PI); say(cp, 'L0', 0.5, core.w / 2 + 0.006, 1.7, 0, HP); say(cp, 'L0', 0.5, -core.w / 2 - 0.006, 1.7, 0, -HP);
  for (const q of all('tcase')) kitCase(b, q.x, q.b ?? 0, q.z, 0, q.w, q.d, q.h - (q.b ?? 0));
  for (const [y, z] of [[A - 0.06, -1.7], [A - 0.06, 1], [B2 - 0.05, -1.7], [B2 - 0.05, 1]]) b.add(led(), uvBox(3.6, 0.03, 0.09), 0, y, z).add(char(), uvBox(3.7, 0.04, 0.15), 0, y + 0.02, z);
  // level one: a screen each side on the closed walls, a bench, scuffs on the boards
  const n1 = at(b, 0, L1, 0); display(n1, LIT.notes, 1.7, 0.9, 1.6, W.rz0 + 0.12); display(n1, LIT.heat, 1.7, -0.9, 1.6, W.rz1 - 0.12, PI); say(n1, 'L1', 0.9, 1.7, 1.75, W.rz1 + 0.09); say(n1, 'L1', 0.9, -0.2, 1.75, W.rz0 - 0.09, PI);
  // outside: the name, level marks, a conduit up each face, the wall clock nobody stopped
  const S = at(b, 0, 0, 0); for (const e of [-1, 1]) say(S, 'THE STACK', 3, e * (W.rx + 0.19), L2 + 0.23, -0.4, e * HP); say(S, 'THE STACK', 3, 0.9, L2 + 0.23, W.rz0 - 0.19, PI); { const Y = L2 + 0.22; for (const e of [-1, 1]) S.add(char(), cb(0.1, 0.9, W.rz1 - W.rz0 + 0.3, 0.012), e * (W.rx + 0.13), Y, -0.4); S.add(char(), cb(W.rx * 2 - 1.9, 0.9, 0.1, 0.012), 0.95, Y, W.rz0 - 0.13); }
  for (const x of [-W.rx - 0.1, W.rx + 0.1]) { const q = Math.sign(x); sign(S, 'TOWER', 1.5, x, 1.9, q > 0 ? 0.9 : -0.9, q * HP); say(S, 'L1', 1, x - q * 0.01, L1 + 0.6, -0.4, q * HP); for (const z of [W.rz0 + 0.35, W.rz1 - 0.35]) S.add(M.steel(), cyl(0.022, 0.022, B2 - 0.2, 6), x + q * 0.02, B2 / 2, z); }
  // wear, vents, downpipes: water from the roof runs down two corners, the plant grilles sit low on the ground room
  X.downpipe(b, -W.rx - 0.06, W.top - 0.3, W.rz1 - 0.6, -HP, W.top - 0.4); X.downpipe(b, W.rx + 0.06, W.top - 0.3, W.rz0 + 0.6, HP, W.top - 0.4); for (const [x, y, z, ry] of [[-W.rx - 0.09, 0.5, -1.4, -HP], [W.rx + 0.09, 0.5, 0.5, HP], [-1.9, 0.5, W.rz0 - 0.09, PI], [1.9, 2.4, W.rz1 + 0.09, 0], [-W.rx - 0.09, L1 + 0.45, 1.9, -HP]]) { S.add(char(), cb(0.8, 0.44, 0.05, 0.01), x, y, z, 0, ry); for (let i = 0; i < 6; i++) S.add(alu(), uvBox(0.7, 0.02, 0.05), x + Math.sin(ry) * 0.025, y - 0.16 + i * 0.065, z + Math.cos(ry) * 0.025, 0.5, ry); }
  for (const e of [-1, 1]) X.airUnit(b, e * 2.1, 0.02, e > 0 ? W.rz1 + 0.35 : W.rz0 - 0.35, e > 0 ? 0 : PI, 0.95, 0.7, 0.35); { const r = rng(15); for (let i = 0; i < (fine() ? 46 : 14); i++) mark(S, [MARK.scuff, MARK.scuff2, MARK.dust, MARK.paint2][i % 4], 0.5 + r() * 1.1, 0.5 + r() * 1.1, X0 + 0.7 + r() * (X1 - X0 - 1.4), L1 + 0.006, Z0 + 0.7 + r() * (Z1 - Z0 - 1.4), r() * 6, -HP); }
  // the observation room: sill, mullions, glass, a slim roof with a deep edge
  dress(b, 'tsill', { body: cladD(), top: L2 + SILL, floors: [L2], cap: alu(), capH: 0.05, base: null });
  for (const q of all('tpost')) b.add(char(), cb(0.13, q.h - q.b!, 0.13, 0.01), q.x, (q.h + q.b!) / 2, q.z);
  for (const q of all('tglass')) { const ax = q.w > q.d, L = Math.max(q.w, q.d), h = q.h - q.b!, p = at(b, q.x, q.b!, q.z, ax ? 0 : HP), n = Math.round(L / 1.35); p.add(pane2(), new T.PlaneGeometry(L, h), 0, h / 2, 0); for (let i = 1; i < n; i++) p.add(char(), cb(0.05, h, 0.08, 0.006), -L / 2 + (i * L) / n, h / 2, 0); p.add(char(), uvBox(L, 0.05, 0.08), 0, h - 0.025, 0); }
  for (const [x, z, q] of [[W.doorN, W.rz0, 1], [W.doorS, W.rz1, 1]]) for (const e of [-1, 1]) b.add(char(), cb(0.06, W.top - 0.3 - L2, 0.12, 0.008), x + e * 0.65 * q, (W.top - 0.3 + L2) / 2, z);
  const r = all('troof')[0], rp = at(b, r.x, r.b!, r.z); rp.add(clad(), uvBox(r.w, 0.1, r.d, 0.3), 0, 0.05, 0).add(char(), cb(r.w + 0.06, 0.18, r.d + 0.06, 0.03), 0, 0.19, 0); for (const e of [-1, 1]) rp.add(led(), uvBox(r.w - 1.2, 0.02, 0.06), 0, -0.004, e * (r.d / 2 - 0.35)).add(led(), uvBox(0.06, 0.02, r.d - 1.2), e * (r.w / 2 - 0.35), -0.004, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) rp.add(pv(), cb(1.2, 0.04, 1.85, 0.004), -2.35 + i * 1.3, 0.42, -2 + j * 2, 0.08); for (const z of [-3, 0, 2.9]) rp.add(alu(), uvBox(5.6, 0.1, 0.05), 0, 0.33, z);
  // the desk up here, and what is on it: nobody has sat at it for a while
  const d = all('tdesk')[0], dp = at(b, d.x, L2, d.z); dp.add(white(), cb(d.w, 0.05, d.d, 0.012), 0, 0.925, 0).add(charL(), cb(d.w - 0.2, 0.86, d.d - 0.24, 0.015), 0, 0.45, 0).add(led(), uvBox(d.w - 0.24, 0.02, 0.02), 0, 0.05, d.d / 2 - 0.1); for (const [x, n, a] of [[-0.62, LIT.cam, 0.2], [0.1, LIT.layout, 0], [0.8, LIT.graph, -0.2]]) { display(dp, n, 0.64, x, 1.2, 0.08, a); dp.add(K.black(), cb(0.05, 0.2, 0.05, 0.005), x, 1, 0.02).add(char(), cb(0.64, 0.4, 0.03, 0.006), x, 1.2, 0.03, 0, a); } I.mug(dp, -1, 0.95, -0.3); dp.add(M.black(), cb(0.42, 0.02, 0.15, 0.004), 0.1, 0.96, 0.32); I.papers(b, d.x + 0.75, L2 + 0.952, d.z - 0.2, 4, 0.2, rng(4));
 
  // the mast on the roof; its head turns by itself (stack.ts)
  rp.add(char(), cyl(0.05, 0.09, 3.6, 10), 2.4, 2.1, -2.7).add(alu(), cyl(0.2, 0.24, 0.12, 12), 2.4, 0.4, -2.7).add(white(), cb(0.24, 0.5, 0.14, 0.02), 2.4, 2.6, -2.55).add(white(), cb(0.24, 0.5, 0.14, 0.02), 2.4, 2.6, -2.85); X.antenna(b, -2.6, W.top, 1.9, 0, 2.2, 0);
  X.shade(b, 0, 0, 0.4, 0, 9, 10.4); I.cable(b, [[-0.6, 0.02, -0.3], [-1.6, 0.02, 0.5], [-2.7, 0.02, 0.9], [-4.6, 0.02, 0.6]], 0.02);
  void tan; void concD;
}
/** the turning head on the mast: a ring of lenses */
export function scanner(b: B) { b.add(char(), cyl(0.34, 0.34, 0.16, 18), 0, 0, 0).add(led(), cyl(0.345, 0.345, 0.03, 18), 0, 0.02, 0).add(white(), cyl(0.2, 0.3, 0.12, 18), 0, 0.14, 0).add(K.black(), cb(0.2, 0.14, 0.2, 0.02), 0, -0.01, 0.3).add(alu(), cb(0.05, 0.05, 0.9, 0.008), 0, 0.24, 0); }
/** moulded equipment case: ribs, latches, corners */
export function kitCase(b: B, x: number, y: number, z: number, turn: number, w: number, d: number, h: number, col: Mat = charL()) { const p = at(b, x, y, z, turn), n = h > 0.9 ? 2 : 1, H = h / n; for (let k = 0; k < n; k++) { const Y = k * H; p.add(col, cb(w - 0.03, H - 0.02, d - 0.03, 0.03), 0, Y + H / 2, 0).add(K.black(), uvBox(w - 0.02, 0.02, d - 0.02), 0, Y + H * 0.66, 0); for (const e of [-1, 1]) { p.add(char(), cb(0.07, H - 0.04, d - 0.005, 0.015), e * (w * 0.3), Y + H / 2, 0).add(safe(), cb(0.09, 0.09, 0.025, 0.006), e * w * 0.16, Y + H * 0.66, d / 2).add(safe(), cb(0.09, 0.09, 0.025, 0.006), e * w * 0.16, Y + H * 0.66, -d / 2); } p.add(K.black(), cb(0.24, 0.035, 0.04, 0.01), 0, Y + H * 0.36, d / 2); } if (!y) X.shade(b, x, 0, z, turn, w, d); }
void W;
