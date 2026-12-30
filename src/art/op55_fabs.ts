// Fab 1 and Fab 2 inside and out. Fab 1 was the tool hall: white machine housings with their insides cut out, a cleanroom wall with the glass kicked in. Fab 2 was stores and assembly: racks stripped bare, a forklift, a mezzanine.
// Five years of nobody: the windows are holes, the doors hang open, the ceiling is coming down a panel at a time.
import { uvBox } from './materials.js';
import { at, crate, cyl, forklift, pallet } from './pieces.js';
import { K, airUnit, bevel, debris, doorFrame, litter, pane, pipe, railing, roofVent, rollerDoor, scorch, shade, stain, waterTank, windowFrame } from './kit_out';
import { exitSign } from './kit_in';
import { level, side } from './lastcall_bits';
import { FAB1, FAB1B, FLOOR, HEAD, MEZZ, ROOF1, ROOF2, ROOF3, STORE } from '../sim/map_op55';
import type { Solid } from '../sim/solid';
import { CROSS, FAB, HP, M, OP, PI, all, along, block, dice, fine, olive, own, spray, type B, type Mat } from './op55_bits';

export const FABBED = ['wall', 'sill', 'head', 'lintel', 'iwall', 'upper', 'column', 'clean', 'tool', 'bench', 'stocker', 'cabinet', 'crate', 'mezz', 'leg', 'stair', 'rack', 'forklift', 'dock'];
const RECTS = [FAB1, FAB1B, STORE, FLOOR], inside = (x: number, z: number) => RECTS.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
const roofOver = (x: number, z: number) => (inside(x, z) ? (x > STORE[0] && x < STORE[1] && z > STORE[2] && z < STORE[3] ? ROOF2 : x > FLOOR[0] && z > FLOOR[2] ? ROOF3 : ROOF1) : 0);

/** every face of a wall: concrete where it looks out, paint where it looks in, a dado of darker paint low down inside */
function skin(b: B, q: Solid, out: Mat, inn: Mat, low: Mat) {
  const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2, y0 = q.b ?? 0, y1 = q.h;
  for (const [n, v, a, c, px, pz] of [[0, x1, z0, z1, x1 + 0.2, q.z], [1, x0, z0, z1, x0 - 0.2, q.z], [2, z1, x0, x1, q.x, z1 + 0.2], [3, z0, x0, x1, q.x, z0 - 0.2]] as const) {
    if (!inside(px, pz)) { side(b, out, n, v, a, c, y0, y1, 0.34); continue; } const top = Math.min(y1, 1.2); if (y0 < top) side(b, low, n, v, a, c, y0, top, 0.5); if (y1 > top) side(b, inn, n, v, a, c, Math.max(y0, top), y1, 0.5);
  }
  if (y0 > 0.1) level(b, inn, x0, x1, z0, z1, y0, 0.5, true); level(b, out, x0, x1, z0, z1, y1, 0.34);
}
/** the storeys above the roof line: rows of empty window holes, black inside, a few still holding shards */
function upper(b: B, q: Solid, r: () => number) {
  const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2, y0 = q.b ?? 0, rows = q.h - y0 < 2.6 ? 0 : Math.floor((q.h - y0) / 2.9), dark = K.black();
  block(b, q, M.dirty(), 0.34); b.add(K.concrete(), bevel(q.w + 0.3, 0.3, q.d + 0.3, 0.03), q.x, q.h + 0.15, q.z);
  for (const [cx, cz, L, turn] of [[q.x, z1, q.w, 0], [q.x, z0, q.w, PI], [x1, q.z, q.d, HP], [x0, q.z, q.d, -HP]] as const) {
    const n = Math.floor(L / 3.4), c = Math.cos(turn), s = Math.sin(turn); for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const u = -L / 2 + (i + 0.5) * (L / n), x = cx + u * c + 0.02 * s, z = cz - u * s + 0.02 * c, y = y0 + 0.9 + k * 3;
      b.add(dark, pane(1.7, 1.5), x, y + 0.75, z, 0, turn); if (fine() || r() < 0.5) windowFrame(b, x, y, z, turn, 1.8, 1.55, 0.12, { glass: r() < 0.3 ? 'shards' : 'none', bars: 3 }); if (r() < 0.25) scorch(b, x + 0.01 * s, y + 2.1, z + 0.01 * c, turn, 2, 1.6); }
  }
  // what stands on the roof: plant, vents, a tank
  for (let i = 0; i < (fine() ? 4 : 2); i++) { const u = (r() - 0.5) * (q.w - 3), v = (r() - 0.5) * (q.d - 3); if (i === 0) airUnit(b, q.x + u, q.h + 0.3, q.z + v, r() * 3, 1.8, 1.2, 1); else roofVent(b, q.x + u, q.h + 0.3, q.z + v, i % 3, r() * 3); } if (q.w > 12) waterTank(b, q.x - q.w / 2 + 2.6, q.h + 0.3, q.z - q.d / 2 + 2.6);
}
/** a window hole in the wall below: its frame, what glass is left, and the sill outside */
const holes = (b: B, r: () => number) => { for (const q of all('sill')) { const head = all('head').find((h) => Math.abs(h.x - q.x) < 0.01 && Math.abs(h.z - q.z) < 0.01), top = head?.b ?? HEAD; windowFrame(b, q.x, q.h, q.z, along(q), Math.max(q.w, q.d), top - q.h, 0.3, { glass: r() < 0.55 ? 'shards' : 'none', bars: 2 }); } };
/** every door: its frame, and a leaf left hanging open, or torn off and dropped beside it */
function doors(b: B, r: () => number) {
  for (const q of all('lintel')) { const w = Math.max(q.w, q.d), t = along(q); if (w > 2.2) { rollerDoor(b, q.x, 0, q.z, t, w, q.b ?? 2.4, 0.86, '#6f7476'); continue; } const open = 0.5 + r() * 1.3, s = r() < 0.5 ? 1 : -1;
    if (r() < 0.25) { doorFrame(b, q.x, 0, q.z, t, w, q.b ?? 2.4, 0.3); const c = Math.cos(t), sn = Math.sin(t), off = s * 1.2; b.add(K.steel(), bevel(0.92, 0.045, 2.05, 0.01), q.x + off * sn + 0.4 * c, 0.03, q.z + off * c - 0.4 * sn, 0, t + r() * 0.5); } else doorFrame(b, q.x, 0, q.z, t, w, q.b ?? 2.4, 0.3, open, '#5d676c', s); }
}
/** floors, ceilings and what hangs from them */
function rooms(b: B, r: () => number) {
  const clean = M.clean(), yard = M.yard(), roof = M.roof(), beam = K.dark();
  for (const [x0, x1, z0, z1] of [FAB1, FAB1B]) { level(b, clean, x0, x1, z0, z1, 0.006, 0.25); level(b, roof, x0, x1, z0, z1, ROOF1, 0.5, true); }
  level(b, yard, ...STORE, 0.006, 0.25); level(b, roof, ...STORE, ROOF2, 0.5, true); level(b, yard, ...FLOOR, 0.006, 0.25); level(b, roof, ...FLOOR, ROOF3, 0.5, true);
  // steel beams across every roof, a light fitting hanging off every other one, some on their cables
  for (const [x0, x1, z0, z1] of RECTS) { const y = roofOver((x0 + x1) / 2, (z0 + z1) / 2); for (let x = x0 + 2.2; x < x1 - 0.5; x += 2.9) { b.add(beam, bevel(0.22, 0.36, z1 - z0, 0.02), x, y - 0.18, (z0 + z1) / 2); for (let z = z0 + 2; z < z1 - 1; z += 4.4) { if (r() < 0.4) continue; const fall = r() < 0.3 ? 0.6 + r() * 1.2 : 0.3; b.add(K.dark(), cyl(0.006, 0.006, fall, 3), x, y - 0.36 - fall / 2, z).add(K.white(), bevel(1.3, 0.08, 0.3, 0.02), x, y - 0.4 - fall, z, r() < 0.3 ? (r() - 0.5) * 1.2 : 0, 0, fall > 0.4 ? 0.5 : 0); } } }
  // the ceiling's own panels, down on the floor, and the dirt of five years
  const panels = [K.white(), M.cream()]; for (const [x0, x1, z0, z1] of RECTS) { const n = Math.round(((x1 - x0) * (z1 - z0)) / 14); for (let i = 0; i < n; i++) { const x = x0 + 0.6 + r() * (x1 - x0 - 1.2), z = z0 + 0.6 + r() * (z1 - z0 - 1.2); b.add(panels[i % 2], bevel(0.6, 0.015, 1.2, 0.004), x, 0.02 + i * 0.0004, z, r() * 0.2, r() * 3, r() * 0.15); } debris(b, (x0 + x1) / 2, (z0 + z1) / 2, Math.min(x1 - x0, z1 - z0) * 0.45, fine() ? 70 : 30); litter(b, (x0 + x1) / 2, (z0 + z1) / 2, Math.min(x1 - x0, z1 - z0) * 0.4, fine() ? 40 : 16); for (let i = 0; i < 3; i++) stain(b, x0 + r() * (x1 - x0), 0, z0 + r() * (z1 - z0), r() * 3, 2 + r() * 3, 1.5 + r() * 2); }
  // emergency signs still lit off their batteries, and cables they cut and left dangling from the ceiling
  exitSign(b, -14 + 0.25, 2.6, -19.7, HP); exitSign(b, 3.6 - 0.25, 2.6, -23.5, -HP); exitSign(b, -8, 2.6, -2.2 + 0.25, 0); exitSign(b, 10 - 0.25, 2.5, 7.3, -HP);
  for (let i = 0; i < (fine() ? 14 : 6); i++) { const x = FAB1[0] + 1 + r() * (FAB1[1] - FAB1[0] - 2), z = FAB1[2] + 1 + r() * (FAB1[3] - FAB1[2] - 2), drop = 1 + r() * 2.2; b.add(K.black(), pipe([[x, ROOF1 - 0.3, z], [x + (r() - 0.5) * 0.3, ROOF1 - 0.3 - drop * 0.6, z + (r() - 0.5) * 0.3], [x + (r() - 0.5) * 0.6, ROOF1 - 0.3 - drop, z + (r() - 0.5) * 0.6]], 0.02, 4)); }
}
/** a machine housing with its side cut open and nothing inside */
function tool(b: B, q: Solid, r: () => number) {
  const p = own(b, q), h = q.h, w = q.w, d = q.d, shell = M.white(), dark = K.black();
  p.add(shell, bevel(w, h * 0.7, d, 0.05), 0, h * 0.35, 0).add(M.shell(), bevel(w * 0.94, h * 0.3, d * 0.9, 0.06), 0, h * 0.85, 0).add(dark, pane(w * 0.7, h * 0.5), 0, h * 0.42, d / 2 + 0.006);
  p.add(shell, bevel(w * 0.68, h * 0.48, 0.03, 0.01), w * 0.62, h * 0.3, d / 2 + 0.35, 0.3, 0.6, 1.4); for (let i = 0; i < 4; i++) p.add(K.black(), pipe([[(r() - 0.5) * w * 0.6, h * 0.65, d / 2 - 0.05], [(r() - 0.5) * w * 0.6, h * 0.4, d / 2 + 0.05], [(r() - 0.5) * w, 0.04, d / 2 + 0.3 + r() * 0.4]], 0.018, 3));
  spray(p, CROSS(), 0, h * 0.8, d / 2 + 0.01, 0.6, 0.6); if (r() < 0.5) spray(p, OP(), 0, h * 0.3, -d / 2 - 0.01, 1, 0.36, PI); shade(b, q.x, 0, q.z, q.r ?? 0, w, d);
}
/** pallet racking with nothing on it; one is down on its face */
function rack(b: B, q: Solid) { const p = own(b, q), L = q.w, down = q.h < 1.5, up = K.red(), beam = K.orange(); if (down) { p.add(up, bevel(L, 0.08, 0.08, 0.01), 0, 0.85, -0.4).add(up, bevel(L, 0.08, 0.08, 0.01), 0, 0.85, 0.4); for (let i = 0; i < 3; i++) p.add(beam, bevel(0.1, 0.1, 0.9, 0.01), -L / 2 + 0.1 + i * (L - 0.2) / 2, 0.05 + i * 0.3, 0); p.add(beam, bevel(L, 0.12, 0.06, 0.01), 0, 0.12, 0.45).add(beam, bevel(L, 0.12, 0.06, 0.01), 0, 0.5, -0.45); return; }
  for (const x of [-L / 2 + 0.05, 0, L / 2 - 0.05]) for (const z of [-0.4, 0.4]) p.add(up, bevel(0.08, q.h, 0.08, 0.01), x, q.h / 2, z); for (const y of [0.15, 1.2, 2.3]) for (const z of [-0.43, 0.43]) p.add(beam, bevel(L, 0.12, 0.05, 0.01), 0, y, z); pallet(b, q.x + 0.5, 1.26, q.z, q.r ?? 0);
}
function insides(b: B, r: () => number) {
  const st = K.steel();
  for (const q of all('tool')) tool(b, q, r);
  for (const q of all('stocker')) { const p = own(b, q); p.add(M.white(), bevel(q.w, q.h, q.d, 0.04), 0, q.h / 2, 0); for (let i = 0; i < 6; i++) p.add(K.black(), pane(q.d * 0.8, 0.22), -q.w / 2 - 0.006, 0.35 + i * 0.34, 0, 0, -HP); spray(p, CROSS(), q.w / 2 + 0.01, 1.5, 0, 0.7, 0.7, HP); }
  for (const q of all('bench')) { const p = own(b, q); p.add(st, bevel(q.w, 0.06, q.d, 0.01), 0, q.h - 0.03, 0).add(M.white(), bevel(q.w - 0.1, q.h - 0.3, q.d - 0.15, 0.02), 0, (q.h - 0.3) / 2 + 0.05, 0); for (let i = 0; i < 2; i++) p.add(K.black(), uvBox(0.55, 0.02, q.d * 0.6), -q.w / 4 + (i * q.w) / 2, q.h + 0.002, 0); }
  for (const q of all('cabinet')) { const p = own(b, q); p.add(M.shell(), bevel(q.w, q.h, q.d, 0.02), 0, q.h / 2, 0); for (let i = 0; i < 3; i++) p.add(K.dark(), uvBox(q.w * 0.28, 0.03, 0.02), -q.w / 3 + (i * q.w) / 3, q.h * 0.5, q.d / 2 + 0.01); }
  for (const q of all('crate')) { crate(b, q.x, 0, q.z, Math.min(q.w, q.h), q.r ?? 0, olive()); spray(own(b, q), OP(), 0, q.h * 0.55, q.d / 2 + 0.012, q.w * 0.8, q.w * 0.3); }
  for (const q of all('column')) { block(b, q, M.paint(), 0.5); b.add(M.cream(), uvBox(q.w + 0.02, 1.2, q.d + 0.02, 0.5), q.x, 0.6, q.z); }
  // the cleanroom's low wall: white panels, and glass all round it on the floor
  for (const q of all('clean')) { block(b, q, M.white(), 0.5); for (let i = 0; i < (fine() ? 18 : 8); i++) b.add(K.glass(), uvBox(0.2 + r() * 0.3, 0.008, 0.15 + r() * 0.3), q.x + (r() - 0.5) * q.w, 0.012, q.z + (r() - 0.5) * 2.4, 0, r() * 3); }
  for (const q of all('rack')) rack(b, q);
  for (const q of all('forklift')) forklift(b, q.x, q.z, (q.r ?? 0) + HP);
  for (const q of all('dock')) { block(b, q, M.conc(), 0.4); b.add(K.yellow(), uvBox(0.06, 0.12, q.d, 1), q.x - q.w / 2 - 0.01, q.h - 0.06, q.z); for (const z of [q.z - q.d / 3, q.z + q.d / 3]) b.add(K.rubber(), bevel(0.12, 0.4, 0.3, 0.02), q.x - q.w / 2 - 0.06, 0.6, z); }
  // the mezzanine: grating on steel, its stairs and its rail
  for (const q of all('mezz')) { b.add(K.galv(), uvBox(q.w, 0.06, q.d, 1), q.x, q.h - 0.03, q.z).add(K.dark(), bevel(q.w, 0.14, q.d, 0.01), q.x, q.h - 0.13, q.z); railing(b, MEZZ.x1 - 0.03, MEZZ.y, (MEZZ.z0 + MEZZ.z1) / 2, HP, MEZZ.z1 - MEZZ.z0); railing(b, (MEZZ.x0 + MEZZ.stair[0]) / 2, MEZZ.y, MEZZ.z1 - 0.03, 0, MEZZ.stair[0] - MEZZ.x0); railing(b, (MEZZ.stair[1] + MEZZ.x1) / 2, MEZZ.y, MEZZ.z1 - 0.03, 0, MEZZ.x1 - MEZZ.stair[1]); }
  for (const q of all('leg')) b.add(K.dark(), bevel(q.w, q.h, q.d, 0.01), q.x, q.h / 2, q.z);
  for (const q of all('stair')) { if (q.x < -15) { block(b, q, M.conc(), 0.5); continue; } b.add(K.galv(), uvBox(q.w, 0.05, q.d, 1), q.x, q.h - 0.025, q.z); for (const e of [-1, 1]) b.add(K.dark(), uvBox(0.06, 0.32, q.d, 1), q.x + e * (q.w / 2 - 0.03), q.h - 0.16, q.z); }
  // stores: pallets, wafer boxes spilled out of a broken crate, a tripod lamp the raiders worked by
  for (let i = 0; i < 5; i++) pallet(b, -10 + r() * 6, 0, 8 + r() * 3.4, r() * 3); for (let i = 0; i < (fine() ? 30 : 12); i++) b.add(M.white(), bevel(0.32, 0.14, 0.32, 0.02), -6.4 + (r() - 0.5) * 2.6, 0.07 + (i % 3) * 0.002, 9.6 + (r() - 0.5) * 2.2, 0, r() * 3);
  for (const [x, z] of [[-6.6, -18.6], [-9.4, 7.6]]) { const p = at(b, x, 0, z, r() * 3); for (let k = 0; k < 3; k++) p.add(K.dark(), cyl(0.02, 0.02, 1.9, 4), Math.cos(k * 2.1) * 0.4, 0.92, Math.sin(k * 2.1) * 0.4, Math.sin(k * 2.1) * 0.22, 0, -Math.cos(k * 2.1) * 0.22); p.add(K.dark(), bevel(0.5, 0.36, 0.2, 0.04), 0, 1.95, 0.05, 0.4).add(M.lamp(), pane(0.42, 0.28), 0, 1.92, 0.17, 0.4); }
}
/** big names on the outside */
function names(b: B) { const p1 = at(b, -1, 0, FAB1B[3] + 0.17, 0); spray(p1, FAB(1), 0, ROOF1 + 1.3, 0, 4.2, 1.4); const p2 = at(b, -7, 0, STORE[2] - 0.17, PI); spray(p2, FAB(2), 0, ROOF2 + 1.1, 0, 4.2, 1.4); const p3 = at(b, FAB1[0] - 0.17, 0, -18.2, -HP); spray(p3, FAB(55), 0, 6.6, 0, 7, 2.3); }

export function fabs(b: B) {
  const r = dice(55), out = M.conc(), inn = M.paint(), low = M.cream();
  for (const q of all('wall', 'sill', 'head', 'lintel', 'iwall')) skin(b, q, out, inn, low);
  for (const q of all('upper')) upper(b, q, r);
  holes(b, r); doors(b, r); rooms(b, r); insides(b, r); names(b);
}
