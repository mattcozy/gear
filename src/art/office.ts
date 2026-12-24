// What 9 to 5 looks like: a corporate floor that kept working after the people stopped coming in. Golden evening in two overgrown gardens, cool light indoors.
import * as T from 'three';
import { Q, Batch, earth, rng, uvBox } from './materials.js';
import { at } from './pieces.js';
import { roofs } from './roofs.js';
import * as K from './kit_in';
import { area, OFFICE_CORES, OFFICE_H as H, OFFICE_ROOF as RF, OFFICE_THINGS, OFFICE_WALLS, OFFICE_X as X, OFFICE_Z as Z, type Hole, type Thing } from '../sim/map_office';
import { OFFICE } from '../sim/maps';

const PI = Math.PI, S = 0.06, { M, UV } = K;
type Box = [number, number, number, number]; type Put = K.Put; type Mat = T.Material;
/** which room a spot on the drawing belongs to; the first match wins */
const ROOMS: [string, Box[]][] = [
  ['conf', [[971, 185, 1148, 325]]], ['alcove', [[351, 150, 432, 202]]], ['copy', [[893, 150, 971, 202]]], ['lab', [[197, 185, 351, 318], [351, 284, 356, 318]]], ['pantry', [[197, 455, 356, 621], [222, 621, 326, 653]]], ['kitchen', [[797, 316, 910, 380]]],
  ['entry', [[197, 318, 356, 455], [971, 325, 1148, 455]]], ['admin', [[971, 455, 1148, 621], [1017, 621, 1122, 653]]], ['nook', [[436, 316, 547, 380]]], ['garden', [[515, 260, 829, 303], [547, 303, 797, 377], [515, 443, 829, 570]]], ['bridge', [[547, 377, 797, 443]]], ['walk', [[515, 570, 829, 650]]],
  ['corr', [[515, 202, 829, 260], [611, 177, 733, 202]]], ['hall', [[351, 202, 515, 303], [356, 303, 436, 621], [436, 380, 547, 456], [436, 526, 515, 621], [829, 202, 971, 303], [797, 380, 971, 456], [910, 303, 971, 456], [829, 442, 901, 621], [901, 526, 971, 621]]],
];
const zoneOf = (x: number, z: number) => { const u = x / S + 672, v = z / S + 402; for (const [n, l] of ROOMS) if (l.some(([a, b, c, d]) => u >= a && u < c && v >= b && v < d)) return n; return 'out'; };
const OPEN = new Set(['garden', 'bridge']), CEILED = (z: string) => z !== 'out' && !OPEN.has(z);
/** the building's footprint, for the roof */
const PLAN: Box[] = [[193, 198, 1152, 625], [193, 181, 355, 198], [347, 146, 436, 198], [607, 173, 737, 198], [889, 146, 977, 198], [969, 181, 1152, 198], [218, 625, 330, 657], [1013, 625, 1126, 657], [506, 625, 838, 657]];
const cut = (a: Box, q: Box): Box | null => { const r: Box = [Math.max(a[0], q[0]), Math.max(a[1], q[1]), Math.min(a[2], q[2]), Math.min(a[3], q[3])]; return r[2] - r[0] > 0.02 && r[3] - r[1] > 0.02 ? r : null; };
const metres = ([x0, z0, x1, z1]: Box): Box => [X(x0), Z(z0), X(x1), Z(z1)];

export function office(s: T.Scene) {
  const b = new Batch(), r = rng(905), gaps = OFFICE.gaps!, low = !Q.shadow, fine = Q.level > 0;
  const plaster = K.paintwork(), accent = K.paintwork('#6c7775'), oak = K.wood(), walnut = K.wood('#6f4f35', '#3a281b'), brick = K.brick(), limestone = K.stone(), tile = K.floorTile(), con = earth('concrete') as Mat, grime = K.grime(), cool = K.shine(), gold = K.shine('#ffbf78', 0.34);
  const blocks: Box[] = [...OFFICE_WALLS.map((w): Box => { const e = w.t / 2 / S; return metres([w.x0 - e, w.z0 - e, w.x1 + e, w.z1 + e]); }), ...OFFICE_CORES.map((c) => metres(c.q))];
  const solid = (x: number, z: number, not = -1) => blocks.some((q, i) => i !== not && x > q[0] && x < q[2] && z > q[1] && z < q[3]);
  const near = (x: number, z: number, y: number) => OFFICE_THINGS.some((t) => t.h > y && Math.abs(x - t.x) < (Math.abs(Math.cos(t.a)) * t.w + Math.abs(Math.sin(t.a)) * t.d) / 2 + 0.05 && Math.abs(z - t.z) < (Math.abs(Math.sin(t.a)) * t.w + Math.abs(Math.cos(t.a)) * t.d) / 2 + 0.05);

  /* ---------- walls ---------- */
  type Cut = { x: number; w: number; h: Hole };
  /** the free stretches of a face between two heights */
  const free = (L: number, cuts: Cut[], y0: number, y1: number, pad = 0) => cuts.filter((c) => c.h.y0 < y1 - 0.01 && c.h.y1 > y0 + 0.01).reduce((l, c) => l.flatMap(([p, q]) => { const a = c.x - c.w / 2 - pad, e = c.x + c.w / 2 + pad; return e <= p || a >= q ? [[p, q]] : [[p, a], [e, q]].filter(([m, n]) => n - m > 0.03); }), [[0, L]]);
  let count = 0;
  function dress(zone: string, p: Put, L: number, cuts: Cut[], where: (x: number, o: number) => [number, number]) {
    const seed = ++count, band = (m: Mat, y0: number, y1: number, t: number, k: number) => { const ys = [y0, ...cuts.flatMap((c) => [c.h.y0, c.h.y1]).filter((y) => y > y0 && y < y1).sort((i, j) => i - j), y1]; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > 0.01) for (const [a, e] of free(L, cuts, ys[i - 1], ys[i])) K.facing(p, m, a, e, ys[i - 1], ys[i], t, k); }, line = (m: Mat, y: number, h: number, t: number) => { for (const [a, e] of free(L, cuts, y - h / 2, y + h / 2)) p.add(m, K.cb(e - a, h, t, 0.006), (a + e) / 2, y, t / 2); }, joints = (m: Mat, gap: number, y0: number, y1: number, t: number, w = 0.012) => { const n = Math.round(L / gap); for (let i = 1; i < n; i++) { const x = (i * L) / n; if (free(L, cuts, y0, y1).some(([a, e]) => x > a && x < e)) p.add(m, uvBox(w, y1 - y0, 0.006), x, (y0 + y1) / 2, t); } };
    let th = 0.012; const foot = (h = 0.12, m = M.dark()) => { for (const [a, e] of free(L, cuts, 0, h)) p.add(m, K.cb(e - a, h, th + 0.02, 0.006), (a + e) / 2, h / 2, (th + 0.02) / 2); };
    if (zone === 'out') return;
    if (OPEN.has(zone) || zone === 'walk') { th = 0.03; band(brick, 0, RF, th, UV.brick); for (const [a, e] of free(L, cuts, 0, 0.42)) p.add(limestone, K.cb(e - a, 0.42, 0.07, 0.012, UV.stone), (a + e) / 2, 0.21, 0.035); line(limestone, 0.45, 0.06, 0.1); if (L > 0.5) line(limestone, 2.72, 0.1, 0.07); }
    else if (zone === 'conf') { band(walnut, 0, 2.5, th, UV.wood); band(plaster, 2.5, H + 0.1, 0.008, UV.paint); joints(M.black(), 1.15, 0.12, 2.48, th); line(M.brass(), 2.5, 0.018, 0.024); foot(0.12, M.black()); }
    else if (zone === 'pantry' || zone === 'kitchen') { band(tile, 0, 1.55, th, UV.tile * 2); band(plaster, 1.55, H + 0.1, 0.008, UV.paint); line(M.steel(), 1.56, 0.02, 0.02); foot(0.1, M.grey()); }
    else if (zone === 'entry') { th = 0.024; band(limestone, 0, H + 0.1, th, UV.stone); joints(M.black(), 1.2, 0.12, H, th); line(M.black(), 1.07, 0.012, 0.027); line(M.black(), 2.14, 0.012, 0.027); foot(0.14, M.iron()); }
    else if (zone === 'lab' || zone === 'alcove' || zone === 'nook' || zone === 'copy') { band(accent, 0, 1.06, th, UV.paint); band(plaster, 1.06, H + 0.1, 0.008, UV.paint); line(M.dark(), 1.07, 0.035, 0.026); joints(M.dark(), 1.2, 0.12, 1.05, th, 0.008); joints(M.grey(), 2.4, 1.09, H, 0.008, 0.01); foot(); }
    else { band(plaster, 0, H + 0.1, th, UV.paint); line(oak, 0.95, 0.12, 0.034); joints(M.grey(), 2.4, 0.12, H, th, 0.01); foot(0.14); }
    if (CEILED(zone) && zone !== 'walk' && L > 0.6) p.add(M.cream(), K.cb(L, 0.06, 0.05, 0.012), L / 2, H - 0.03, 0.025 + th / 2);
    // dirt in the corners, under the ceiling and along the floor
    for (const [a, e] of free(L, cuts, 0, 0.5)) if (e - a > 0.3) p.add(grime, K.patch(K.DIRT.edge, e - a, 0.7), (a + e) / 2, 0.014, 0.35 + th, -PI / 2).add(grime, K.patch(K.DIRT.edge, e - a, 0.55), (a + e) / 2, 0.275, th + 0.024, 0, 0, PI);
    if (L > 0.6 && zone !== 'garden' && zone !== 'bridge') p.add(grime, K.patch(K.DIRT.edge, L, 0.6), L / 2, H - 0.32, th + 0.006);
    if (L < 1.1 || OPEN.has(zone)) return;
    // what people fixed to it, where there is room
    const q = rng(seed * 37 + 5), taken: [number, number][] = cuts.map((c) => [c.x - c.w / 2 - 0.12, c.x + c.w / 2 + 0.12]), room = (x: number, w: number, y: number) => x - w / 2 > 0.12 && x + w / 2 < L - 0.12 && !taken.some(([a, e]) => x + w / 2 > a && x - w / 2 < e) && ![-w / 2, 0, w / 2].some((d) => { const [wx, wz] = where(x + d, 0.25); return near(wx, wz, y); }), fix = (w: number, y: number, f: (g: Put, x: number) => void) => { for (let k = 0; k < 7; k++) { const x = 0.2 + w / 2 + q() * Math.max(0, L - w - 0.4); if (!room(x, w, y)) continue; taken.push([x - w / 2 - 0.15, x + w / 2 + 0.15]); f({ add(m: Mat, g: T.BufferGeometry, a = 0, y0 = 0, z = 0, rx = 0, ry = 0, rz = 0) { p.add(m, g, a, y0, z + th, rx, ry, rz); return this; } } as unknown as Put, x); return true; } return false; };
    for (const c of cuts) if (c.h.type === 'win' && c.h.y0 > 0.8 && zone !== 'walk' && !near(...where(c.x, 0.2), 0.7)) K.radiator({ add(m: Mat, g: T.BufferGeometry, a = 0, y0 = 0, z = 0, rx = 0, ry = 0, rz = 0) { p.add(m, g, a, y0, z + th, rx, ry, rz); return this; } } as unknown as Put, c.x, Math.min(1.8, c.w - 0.3));
    for (const c of cuts) if (c.h.type === 'door' && room(c.x + c.w / 2 + 0.25, 0.1, 1)) K.lightSwitch(p, c.x + c.w / 2 + 0.25);
    const P = K.PRINT, n = Math.max(1, Math.round(L / 2.4)), art = (g: Put, x: number, k: number, w = 0.7, h = 0.95) => K.notice(g, x, 1.65, k, w, h);
    for (let i = 0; i < n; i++) { const k = q();
      if (zone === 'lab') { if (seed % 2 ? k < 0.4 : k < 0.3) fix(1.8, 1, (g, x) => K.whiteboard(g, x, 1.65, 1.8, 1.05)); else if (k < 0.55) fix(1.2, 1, (g, x) => K.noticeBoard(g, x, 1.65, 1.2, 0.85, seed)); else if (k < 0.85) fix(1.8, 1.2, (g, x) => K.softPanels(g, x, 1.8, 1.25, 2.55)); else fix(0.7, 1, (g, x) => art(g, x, P.poster1)); }
      else if (zone === 'pantry' || zone === 'kitchen') { if (k < 0.5) fix(1.2, 1, (g, x) => K.noticeBoard(g, x, 1.95, 1.2, 0.7, seed + 2)); else if (k < 0.8) fix(0.5, 1, (g, x) => K.notice(g, x, 1.9, P.parking, 0.42, 0.42)); else fix(0.4, 1, (g, x) => K.clock(g, x, 2.3)); }
      else if (zone === 'conf') fix(1, 1, (g, x) => K.notice(g, x, 1.65, k < 0.5 ? P.art1 : P.art2, 1.1, 0.8));
      else if (zone === 'corr') fix(0.9, 1, (g, x) => art(g, x, i % 2 ? P.mujin : P.poster3, 0.8, 1.05));
      else if (zone === 'walk') fix(0.5, 1, (g, x) => K.grille(g, x, 0.75));
      else if (k < 0.2) fix(0.3, 0.5, (g, x) => K.extinguisher(g, x)); else if (k < 0.42) fix(1.3, 1, (g, x) => K.noticeBoard(g, x, 1.65, 1.3, 0.85, seed)); else if (k < 0.6) fix(0.6, 1, (g, x) => art(g, x, P.directory, 0.6, 0.6)); else if (k < 0.8) fix(0.75, 1, (g, x) => art(g, x, [P.poster1, P.poster2, P.mujin][seed % 3])); else fix(2.2, 0.1, (g, x) => K.slats(g, x, 2.2, 0.14, H - 0.08));
    }
    if (zone !== 'walk' && fine) { for (let i = 0; i < Math.round(L / 2.8); i++) { const x = 0.4 + q() * (L - 0.8); if (free(L, cuts, 0.2, 0.4).some(([a, e]) => x > a + 0.1 && x < e - 0.1)) K.socket(p, x, 0.3); } if (q() < 0.6) fix(0.55, 2.3, (g, x) => K.grille(g, x, 2.82)); if (q() < 0.4) fix(0.06, 1.2, (g, x) => { K.conduit(g, x, 1.2, H - 0.06); g.add(M.grey(), K.cb(0.11, 0.16, 0.06, 0.006), x, 1.2, 0.03); }); }
  }
  /** cover a face, a stretch at a time: a new stretch starts where the room changes or another wall meets it */
  const side = (i: number, q: Box, nx: number, nz: number, holes: Hole[]) => {
    const a = Math.atan2(nx, nz), c = Math.cos(a), t = Math.sin(a), L = nz ? q[2] - q[0] : q[3] - q[1], ox = nx > 0 ? q[2] : nx < 0 ? q[0] : nz > 0 ? q[0] : q[2], oz = nz > 0 ? q[3] : nz < 0 ? q[1] : nx > 0 ? q[3] : q[1], pt = (u: number, o: number): [number, number] => [ox + u * c + o * nx, oz - u * t + o * nz], kind = (u: number) => { const [x, z] = pt(u, 0.05); if (solid(x, z, i)) return ''; const f = pt(u, 0.32); return zoneOf(f[0], f[1]); };
    const step = 0.05; let from = 0, was = kind(step / 2); for (let u = step; u <= L + 0.001; u += step) { const now = u + step / 2 > L ? '#' : kind(u + step / 2); if (now === was) continue; if (was && u - from > 0.09) { const f0 = from, [x, z] = pt(f0, 0), cuts = holes.map((h): Cut => { const w = (h.at - (nz ? 672 : 402)) * S, m = nz ? (w - ox) * c : -(w - oz) * t; return { x: m - f0, w: h.w, h }; }).filter((k) => k.x + k.w / 2 > 0 && k.x - k.w / 2 < u - f0); dress(was, at(b, x, 0, z, a), u - f0, cuts, (v, o) => pt(f0 + v, o)); } from = u; was = now; }
  };
  OFFICE_WALLS.forEach((w, i) => {
    const q = blocks[i], flat = w.z0 === w.z1, a0 = flat ? q[0] : q[1], a1 = flat ? q[2] : q[3], mid = flat ? (q[1] + q[3]) / 2 : (q[0] + q[2]) / 2, top = w.t > 0.4 ? RF + 0.55 : RF, turn = flat ? (zoneOf((q[0] + q[2]) / 2, mid + 0.6) === 'out' ? PI : 0) : zoneOf(mid + 0.6, w.holes[0] ? (w.holes[0].at - 402) * S : (q[1] + q[3]) / 2) === 'out' ? -PI / 2 : PI / 2;
    const body = (u0: number, u1: number, y0: number, y1: number) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) b.add(plaster, uvBox(flat ? u1 - u0 : w.t, y1 - y0, flat ? w.t : u1 - u0, UV.paint), flat ? (u0 + u1) / 2 : mid, (y0 + y1) / 2, flat ? mid : (u0 + u1) / 2); }; let u = a0;
    for (const h of [...w.holes].sort((m, n) => m.at - n.at)) { const c = (h.at - (flat ? 672 : 402)) * S, e = h.w / 2, x = flat ? c : mid, z = flat ? mid : c, zone = zoneOf(x + Math.sin(turn) * 0.6, z + Math.cos(turn) * 0.6); body(u, c - e, 0, top); body(c - e, c + e, h.y1, top); if (h.y0) body(c - e, c + e, 0, h.y0); u = c + e;
      if (h.type === 'win' || h.type === 'blind') K.windowUnit(b, x, z, h.type === 'blind' ? (x < 0 ? PI / 2 : -PI / 2) : turn, h.w, h.y0, h.y1, w.t, { blind: h.type === 'blind' ? 0.8 : [0, 0.32, 0.12, 0.5][(i * 7 + Math.round(h.at)) % 4], back: h.type === 'blind' });
      else if (h.type === 'entry') K.glassEntry(b, x, z, turn, h.w, h.y1, w.t); else K.doorway(b, x, z, turn, h.w, h.y1, w.t, { m: zone === 'conf' ? walnut : M.dark(), k: h.type === 'way' ? 0.1 : 0.07, ...(h.at === 275 && w.x0 === 971 ? { leaf: 1.1 } : {}) }); }
    body(u, a1, 0, top); if (w.t > 0.4) b.add(limestone, K.cb(flat ? q[2] - q[0] + 0.1 : w.t + 0.12, 0.09, flat ? w.t + 0.12 : q[3] - q[1] + 0.1, 0.012, UV.stone), (q[0] + q[2]) / 2, top + 0.04, (q[1] + q[3]) / 2);
    for (const [nx, nz] of flat ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]) side(i, q, nx, nz, (nz !== 0) === flat ? w.holes : []);
  });
  OFFICE_CORES.forEach((c, k) => { const i = OFFICE_WALLS.length + k, q = blocks[i], g = area(c.q); b.add(c.k === 'pier' ? limestone : plaster, uvBox(g.w, RF, g.d, UV.stone), g.x, RF / 2, g.z); for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) side(i, q, nx, nz, []); });

  /* ---------- floors ---------- */
  const carpet = K.carpet(), rug = K.carpet('#625950'), stoneFloor = K.terrazzo(), flags = K.flags(), FLOOR: Record<string, [Mat, number]> = { lab: [carpet, UV.carpet], alcove: [carpet, UV.carpet], nook: [carpet, UV.carpet], copy: [carpet, UV.carpet], admin: [carpet, UV.carpet], conf: [rug, UV.carpet], pantry: [tile, UV.tile], kitchen: [tile, UV.tile], garden: [flags, UV.flags], bridge: [limestone, UV.stone], walk: [limestone, UV.stone] };
  for (const [n, l] of ROOMS) for (const q of l) { const [x0, z0, x1, z1] = metres(q), [m, k] = FLOOR[n] ?? [stoneFloor, UV.terrazzo]; K.level(b, m, x0, z0, x1, z1, n === 'hall' ? 0 : 0.003, k); }

  /* ---------- ceilings ---------- */
  const board = K.ceilingTile(), g6 = 0.6, sheets = OFFICE.solids.filter((q) => q.kind === 'ceiling' && !q.soft).map((q): Box => [q.x - q.w / 2, q.z - q.d / 2, q.x + q.w / 2, q.z + q.d / 2]), lit = rng(41);
  for (let i = -49; i < 49; i++) for (let j = -27; j < 27; j++) {
    const cx = (i + 0.5) * g6, cz = (j + 0.5) * g6, zone = zoneOf(cx, cz); if (!CEILED(zone) || solid(cx, cz)) continue; const cell: Box = [cx - 0.3, cz - 0.3, cx + 0.3, cz + 0.3], parts = sheets.map((q) => cut(q, cell)).filter((q): q is Box => !!q), whole = parts.reduce((n, q) => n + (q[2] - q[0]) * (q[3] - q[1]), 0) > 0.35, k = lit(), hole = ((i * 7 + j * 13) % 61 + 61) % 61;
    if (whole && (((i % 4) + 4) % 4 === 1 && ((j % 4) + 4) % 4 === 2)) { const on = k > 0.14; K.ceilingLamp(b, cx, H, cz, on); if (on) K.lay(b, cool, K.LIGHT.pool, cx, cz, 3.6, 3.6, 0, 0.02); continue; }
    if (whole && ((i % 8) + 8) % 8 === 5 && ((j % 8) + 8) % 8 === 4) { K.ceilingVent(b, cx, H, cz); continue; }
    if (whole && hole < 2 && zone !== 'conf' && zone !== 'walk') continue;
    for (const q of parts) K.level(b, board, q[0], q[1], q[2], q[3], H, UV.ceiling, true, Math.floor(k * 4) / 4, Math.floor((k * 97) % 4) / 4);
    if (whole && fine) { if (((i % 4) + 4) % 4 === 3 && ((j % 4) + 4) % 4 === 0) K.sprinkler(b, cx, H, cz); if (((i % 9) + 9) % 9 === 7 && ((j % 7) + 7) % 7 === 3) K.smoke(b, cx, H, cz); }
  }
  for (const g of gaps.slice(3)) for (const [w, d, x, z] of [[g.w, 0.04, 0, g.d / 2], [g.w, 0.04, 0, -g.d / 2], [0.04, g.d, g.w / 2, 0], [0.04, g.d, -g.w / 2, 0]]) b.add(M.white(), uvBox(w, RF - H, d), g.x + x, (H + RF) / 2, g.z + z).add(M.white(), K.cb(w + (w > d ? 0.12 : 0.08), 0.03, d + (d > w ? 0.12 : 0.08), 0.006), g.x + x, H - 0.012, g.z + z);

  /* ---------- furniture ---------- */
  let no = 0; const put: Record<string, (t: Thing) => void> = {
    desk: (t) => K.desk(b, t.x, 0, t.z, t.a, { w: t.w, d: t.d, n: ++no }), chair: (t) => K.officeChair(b, t.x, 0, t.z, t.a + (r() - 0.5) * 0.5), rack: (t) => K.serverRack(b, t.x, 0, t.z, t.a), cab: (t) => K.cabinet(b, t.x, 0, t.z, t.a, t.w, t.d, t.h), sofa: (t) => K.sofa(b, t.x, 0, t.z, t.a, t.w), armchair: (t) => K.sofa(b, t.x, 0, t.z, t.a, t.w), stool: (t) => K.stool(b, t.x, 0, t.z, t.a), bench: (t) => K.bench(b, t.x, 0, t.z, t.a, t.w), table: (t) => K.meetingTable(b, t.x, 0, t.z, t.a, t.w, t.d), meet: (t) => K.meetingChair(b, t.x, 0, t.z, t.a + (r() - 0.5) * 0.2),
  };
  for (const t of OFFICE_THINGS) (put[t.k] ?? ((q: Thing) => at(b, q.x, 0, q.z, q.a).add(M.grey(), K.cb(q.w, q.h, q.d), 0, q.h / 2, 0)))(t);
  // where it got in
  K.nano(b, X(217), 2.05, Z(306), 0, 1.5, 0.9, 0.2, r); K.nano(b, X(237.5), 0, Z(306), 0, 0.5, 1, 0.8, r); K.nano(b, X(222), 0, Z(293), 0, 1.7, 0.6, 0.07, r);

  /* ---------- roof, sky and light ---------- */
  const lids = sheets.flatMap((q) => PLAN.map((p) => cut(metres(p), q)).filter((k): k is Box => !!k)).map(([x0, z0, x1, z1]) => ({ kind: 'ceiling', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }));
  roofs(s, b, { ...OFFICE, solids: lids, gaps: gaps.slice(3) } as never, RF, { kinds: ['glass', 'hole', 'glass', 'glass', 'glass', 'glass', 'hole'], slab: con, broken: con, lean: [0.9, -0.8], sky: ['#6f87a0', '#f2c890', '#e6a868'], light: '#ffd9a0' } as never);
  b.add(earth('asphalt') as Mat, uvBox(170, 0.1, 150, 0.12), 0, -0.09, 0);
  // the sun's own patch through each west and south window, for phones that can't draw shadows
  const SUN = new T.Vector3(-30, 25, 26); if (low) for (const w of OFFICE_WALLS) for (const h of w.holes) { const flat = w.z0 === w.z1; if (w.t < 0.4 || h.type === 'blind' || (flat ? w.z0 < 402 : w.x0 > 300)) continue; const x = X(flat ? h.at : w.x0), z = Z(flat ? w.z0 : h.at), k0 = h.y0, k1 = h.y1, e = h.w / 2, d = [-SUN.x / SUN.y, -SUN.z / SUN.y], P = (u: number, y: number) => [x + (flat ? u : 0) + d[0] * y, 0.022, z + (flat ? 0 : u) + d[1] * y], g = K.patch(K.LIGHT.window, 1, 1), a = g.attributes.position, c = [P(-e, k1), P(e, k1), P(-e, k0), P(e, k0)]; c.forEach((v, i) => a.setXYZ(i, v[0], v[1], v[2])); b.add(gold, g); }
  b.build(s);

  s.background = new T.Color('#c9a77f'); s.fog = new T.FogExp2('#c2a583', 0.008); s.add(new T.HemisphereLight('#c3d6e2', '#5b5a55', 1.3));
  const sun = new T.DirectionalLight('#ffb968', low ? 0.5 : 6); sun.position.copy(SUN); s.add(sun, sun.target);
  if (Q.shadow) { sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 24, bottom: -24, near: 4, far: 95 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; }
  for (const [c, k, d, x, z] of [['#cfe6ee', 13, 11, 270, 250], ['#dcecff', 22, 14, 400, 400], ['#dcecff', 22, 14, 1000, 380], ['#ffe2b8', 16, 12, 270, 545]] as [string, number, number, number, number][]) { const l = new T.PointLight(c, k, d, 1.5); l.position.set(X(x), H - 0.5, Z(z)); s.add(l); }
  return { tick: () => {} };
}
