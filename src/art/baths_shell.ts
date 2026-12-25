// The Baths, the building itself: walls finished to suit the room they face, floors, low ceilings with their lights, windows, doors and the low roofs.
import * as T from 'three';
import { Q, rng, uvBox } from './materials.js';
import * as I from './kit_in';
import { K, airUnit, render, roofVent } from './kit_out';
import { at } from './pieces.js';
import { BATH_GAPS, BATHS_SOLIDS, BAY, ENDS, FAR, HALL, LOW, NORTH, POOL, ROOFS, SOUTH, SUMP } from '../sim/map_baths';
import { BATHS } from '../sim/maps';
import type { Solid } from '../sim/solid';
import { along as grained, beamwood, HP, PI, S, X0, X1, Z0, Z1, board, cedar, clear, cool, deck, edge, frosted, hung, mosaic, oak, plaster, put, slab, slim, stone, warm, word, words, type B, type Mat } from './baths_bits';

const { M } = I;
export type Zone = 'pool' | 'plunge' | 'shower' | 'dark' | 'garden' | 'hot' | 'lobby' | 'change' | 'plant' | 'out';
export const zoneOf = (x: number, z: number): Zone => { const a = Math.abs(x); if (a > ENDS.x + 0.2) return a > FAR || z < ENDS.z0 || z > ENDS.z1 ? 'out' : x < 0 ? 'lobby' : 'change'; if (z > HALL.z1) return z > SOUTH ? 'out' : 'plant'; if (z < HALL.z0) return a < BAY.x + 0.15 ? (z < BAY.z ? 'out' : 'plunge') : z < NORTH ? 'out' : x < 0 ? 'shower' : 'dark'; return a < HALL.x1 ? 'pool' : x < 0 ? 'garden' : 'hot'; };
const GREEN = '#33524a', FROND = '#50705f';
/** a face of a wall piece: `p` faces the room with x running 0 to L, `b0` to `t0` high */
function finish(p: I.Put, zone: Zone, L: number, b0: number, t0: number, w0: number) {
  const band = (m: Mat, y0: number, y1: number, t: number, s: number) => { const lo = Math.max(y0, b0), hi = Math.min(y1, t0); if (hi - lo > 0.01) { const g = uvBox(L, hi - lo, t, s) as T.BufferGeometry, u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) if (Math.abs(q.getZ(i)) > t * 0.49 && Math.abs(q.getX(i)) <= L) u.setXY(i, (q.getX(i) + L / 2 + w0) * s, (q.getY(i) + (lo + hi) / 2) * s); p.add(m, g, L / 2, (lo + hi) / 2, t / 2); } }, foot = b0 < 0.05, top = t0 > LOW - 0.05, line = (y: number, m: Mat, h = 0.02, t = 0.03) => { if (b0 < y && t0 > y) p.add(m, uvBox(L, h, t), L / 2, y, t / 2); };
  switch (zone) {
    case 'out': band(I.brick(), 0, LOW + 0.5, 0.03, I.UV.brick); band(render('#7f7c72', 0.3), 0, 0.5, 0.05, 0.34); return;
    case 'pool': band(slab(), 0, LOW + 0.4, 0.03, S.slab); break;
    case 'plunge': band(slim(GREEN), 0, 2.4, 0.03, S.slim); band(plaster(), 2.4, LOW, 0.015, I.UV.paint); line(2.41, M.brass()); break;
    case 'shower': band(slim('#c9cdbf', 0.16), 0, 2.4, 0.03, S.slim); band(plaster(), 2.4, LOW, 0.015, I.UV.paint); line(2.41, M.brass()); break;
    case 'dark': band(slim('#33403b', 0.5), 0, LOW, 0.03, S.slim); break;
    case 'garden': band(slab('#c3bba9'), 0, 1.1, 0.03, S.slab); band(plaster(), 1.1, LOW, 0.015, I.UV.paint); line(1.11, oak(), 0.05, 0.045); break;
    case 'hot': band(slim(FROND), 0, 1.2, 0.03, S.slim); band(slab('#a9a497'), 1.2, LOW, 0.022, S.slab); line(1.21, M.brass(), 0.02, 0.035); break;
    case 'lobby': band(plaster(), 0, LOW, 0.015, I.UV.paint); break;
    case 'change': band(slab('#b2b1a6'), 0, 2.1, 0.025, S.slab); band(plaster(), 2.1, LOW, 0.015, I.UV.paint); line(2.11, M.steel()); break;
    case 'plant': band(I.paintwork('#a3a69d'), 0, LOW, 0.012, I.UV.paint); band(I.paintwork('#47685a'), 0, 1.05, 0.018, I.UV.paint); line(1.06, M.white(), 0.03, 0.02); break;
  }
  if (foot) { p.add(M.dark(), uvBox(L, 0.09, 0.012), L / 2, 0.05, 0.03).add(I.grime(), I.patch(I.DIRT.edge, L, 0.5), L / 2, 0.014, 0.28, -HP); if (Q.level > 0) p.add(I.grime(), I.patch(I.DIRT.edge, L, 0.4), L / 2, 0.24, 0.036, 0, 0, PI); }
  if (top && zone !== 'plant') p.add(zone === 'pool' ? oak() : M.dark(), uvBox(L, 0.05, 0.035), L / 2, LOW - 0.035, 0.02).add(I.grime(), I.patch(I.DIRT.edge, L, 0.45), L / 2, LOW - 0.27, 0.034);
}
const OPEN: Record<string, [number, number]> = { bwin: [0.5, 2.85], bhigh: [2.1, 2.95], blouvre: [1.3, 2.7], pwin: [0.85, 2.75], bentry: [0, 2.75] };
const WALLS = new Set(['bwall', 'blint', 'endpost', 'stall', ...Object.keys(OPEN)]);
/** long walls pass several rooms, so they are finished a room at a time */
const pieces = (q: Solid): Solid[] => { if (q.kind !== 'bwall' || q.w < q.d) return [q]; const cuts = [-16.8, -15.9, -11.7, -7.9, 7.9, 11.7, 15.9, 16.8].filter((c) => c > X0(q) + 0.02 && c < X1(q) - 0.02), xs = [X0(q), ...cuts, X1(q)]; return xs.slice(1).map((x, i) => ({ ...q, x: (x + xs[i]) / 2, w: x - xs[i] })); };
function walls(b: B) {
  const core = render('#a09c90', 0.2);
  for (const q of BATHS_SOLIDS.filter((s) => WALLS.has(s.kind)).flatMap(pieces)) {
    const X = q.w >= q.d, L = X ? q.w : q.d, t = X ? q.d : q.w, lo = Math.max(0, q.b ?? 0), hole = OPEN[q.kind], own: [number, number][] = hole ? [...(hole[0] ? [[0, hole[0]] as [number, number]] : []), [hole[1], q.h]] : [[lo, q.h]];
    for (const [y0, y1] of own) b.add(core, uvBox(q.w - 0.01, y1 - y0, q.d - 0.01, 0.4), q.x, (y0 + y1) / 2, q.z);
    for (const [dx, dz, a, l] of [[0, q.d / 2, 0, q.w], [0, -q.d / 2, PI, q.w], [q.w / 2, 0, HP, q.d], [-q.w / 2, 0, -HP, q.d]]) { const cx = q.x + dx + Math.sin(a) * 0.35, cz = q.z + dz + Math.cos(a) * 0.35, z = zoneOf(cx, cz); if (!['bwall', 'endpost', 'stall'].includes(q.kind) && Math.abs(Math.sin(a)) === (X ? 1 : 0)) continue; const c = Math.cos(a), s = Math.sin(a), wide = l + 0.058, p = at(b, q.x + dx - (c * wide) / 2, 0, q.z + dz + (s * wide) / 2, a) as I.Put, w0 = a === 0 ? q.x - l / 2 : a === PI ? -q.x - l / 2 : a > 0 ? -q.z - l / 2 : q.z - l / 2; for (const [y0, y1] of own) finish(p, z, wide, y0, y1, w0 + 60 - 0.029); }
    const outN = X ? zoneOf(q.x, q.z + 0.6) === 'out' : zoneOf(q.x + 0.6, q.z) === 'out', a = X ? (outN ? PI : 0) : outN ? -HP : HP, f = std2();
    if (q.kind === 'bwin' || q.kind === 'bhigh') { I.windowUnit(b, q.x, q.z, a, L, hole[0], hole[1], t, { frame: f, bars: Math.max(2, Math.round(L / 1.3)) }); if (q.kind === 'bhigh') b.add(frosted(), new T.PlaneGeometry(L - 0.1, hole[1] - hole[0] - 0.1), q.x, (hole[0] + hole[1]) / 2, q.z, 0, a); }
    if (q.kind === 'bentry') I.glassEntry(b, q.x, q.z, a, L, hole[1], t);
    if (q.kind === 'pwin') { const p = at(b, q.x, 0, q.z, 0), h = hole[1] - hole[0], y = (hole[0] + hole[1]) / 2; for (const e of [-1, 1]) p.add(f, I.cb(0.08, h, t + 0.06, 0.01), e * (L / 2 - 0.04), y, 0).add(f, I.cb(L, 0.08, t + 0.06, 0.01), 0, y + e * (h / 2 - 0.03), 0); for (const e of [-0.63, 0.63]) p.add(f, I.cb(0.05, h, 0.08, 0.008), e, y, 0); p.add(clear(), new T.PlaneGeometry(L, h), 0, y, 0); }
    if (q.kind === 'blouvre') { const p = at(b, q.x, 0, q.z, a), n = 12; for (let i = 0; i < n; i++) p.add(M.steel(), uvBox(L - 0.06, 0.012, 0.16), 0, hole[0] + 0.06 + (i * (hole[1] - hole[0] - 0.1)) / (n - 1), 0, 0.6); for (const e of [-1, 1]) p.add(f, I.cb(0.07, hole[1] - hole[0], t + 0.05, 0.01), e * (L / 2 - 0.035), (hole[0] + hole[1]) / 2, 0); }
    if (q.kind === 'blint') { const plant = q.z > HALL.z1 - 0.3; I.doorway(b, q.x, q.z, X ? 0 : HP, L, 2.45, t, { m: plant ? M.grey() : oak() }); }
  }
}
const std2 = () => I.M.iron();
/** strip light let into a ceiling or a raft: a lit line in a dark channel */
export const strip = (b: B, x0: number, z0: number, x1: number, z1: number, y: number, on = true, m = warm()) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? Math.abs(x1 - x0) : Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2; b.add(M.dark(), uvBox(X ? L : 0.1, 0.05, X ? 0.1 : L), x, y + 0.012, z).add(on ? m : M.cream(), uvBox(X ? L - 0.04 : 0.055, 0.012, X ? 0.055 : L - 0.04), x, y - 0.016, z); };
const flatCut = (b: B, m: Mat, q: [number, number, number, number], y: number, s: number, holes: [number, number, number, number][] = [], down = false) => { let l = [q]; for (const h of holes) l = l.flatMap(([x0, z0, x1, z1]) => (h[0] >= x1 || h[2] <= x0 || h[1] >= z1 || h[3] <= z0 ? [[x0, z0, x1, z1]] : ([[x0, z0, x1, Math.max(z0, h[1])], [x0, Math.min(z1, h[3]), x1, z1], [x0, Math.max(z0, h[1]), Math.max(x0, h[0]), Math.min(z1, h[3])], [Math.min(x1, h[2]), Math.max(z0, h[1]), x1, Math.min(z1, h[3])]] as [number, number, number, number][]).filter((r) => r[2] - r[0] > 0.01 && r[3] - r[1] > 0.01)) as typeof l); for (const [x0, z0, x1, z1] of l) I.level(b, m, x0, z0, x1, z1, y, s, down); };
export const cutOut = flatCut;
function floors(b: B) {
  const P: [number, number, number, number] = [-POOL.x, POOL.z0, POOL.x, POOL.z1], U: [number, number, number, number] = [SUMP.x0, SUMP.z0, SUMP.x1, SUMP.z1], E = ENDS.x, d = deck();
  flatCut(b, d, [-E, HALL.z0, E, HALL.z1], 0, S.deck, [P]); flatCut(b, mosaic('#c3c8bb', 's'), [-E, NORTH, -BAY.x, HALL.z0], 0.002, S.mosaic); flatCut(b, slab('#4a514c', 0.42), [BAY.x, NORTH, E, HALL.z0], 0.002, S.slab); flatCut(b, slab('#8d9186', 0.4), [-BAY.x, BAY.z, BAY.x, HALL.z0], 0.002, S.slab);
  flatCut(b, slab('#b5ad9e', 0.26), [-FAR, ENDS.z0, -E, ENDS.z1], 0.002, S.slab); flatCut(b, slab('#a6a89e', 0.5), [E, ENDS.z0, FAR, ENDS.z1], 0.002, S.slab); flatCut(b, I.paintwork('#767c78'), [-E, HALL.z1, E, SOUTH], 0.002, 0.5, [U]);
  // brass strips where one floor meets the next
  for (const e of [-1, 1]) { put(b, M.brass(), e * E - 0.02, e * E + 0.02, 0, 0.008, ENDS.z0, ENDS.z1); put(b, M.brass(), e * HALL.x1 - 0.02, e * HALL.x1 + 0.02, 0, 0.007, HALL.z0, -5.4); put(b, M.brass(), e * HALL.x1 - 0.02, e * HALL.x1 + 0.02, 0, 0.007, 5.2, HALL.z1); }
  // painted ways and hazard edges in the plant
  for (const z of [10.15, 8.35]) for (const [x0, x1] of [[-20.6, -7.6], [-6.6, 6.6], ...(z > 9 ? [[7.8, 20.6]] : [[7.8, 12.5], [16.2, 20.6]])]) put(b, K.yellow(), x0, x1, 0.003, 0.006, z - 0.035, z + 0.035);
  // the sump: concrete sides, black water, a grating with one panel lifted
  { const w = SUMP.x1 - SUMP.x0, z = SUMP.z1 - SUMP.z0, cx = (SUMP.x0 + SUMP.x1) / 2, cz = (SUMP.z0 + SUMP.z1) / 2, c = K.concrete(); put(b, c, SUMP.x0, SUMP.x1, SUMP.y - 0.1, SUMP.y, SUMP.z0, SUMP.z1, 0.4); for (const e of [-1, 1]) b.add(c, uvBox(w, 0.42, 0.06, 0.4), cx, -0.21, cz + e * (z / 2 + 0.03)).add(c, uvBox(0.06, 0.42, z, 0.4), cx + e * (w / 2 + 0.03), -0.21, cz).add(K.yellow(), uvBox(w + 0.16, 0.012, 0.08), cx, 0.008, cz + e * (z / 2 + 0.04)).add(K.yellow(), uvBox(0.08, 0.012, z), cx + e * (w / 2 + 0.04), 0.008, cz); for (let i = 0; i < 9; i++) b.add(M.steel(), uvBox(0.025, 0.03, z - 0.02), SUMP.x0 + 0.08 + i * 0.09, SUMP.y + 0.06, cz); b.add(M.black(), uvBox(w - 0.9, 0.01, z - 0.02), cx + 0.44, SUMP.y + 0.012, cz).add(M.steel(), new T.CylinderGeometry(0.07, 0.07, 0.5, 10), SUMP.x1 - 0.3, -0.15, SUMP.z0 + 0.3); }
}
/** timber rafts, plaster and their lights over the low rooms. The plant shows its bare slab */
function ceilings(b: B) {
  const holes = BATH_GAPS.map((g): [number, number, number, number] => [g.x - g.w / 2, g.z - g.d / 2, g.x + g.w / 2, g.z + g.d / 2]), E = ENDS.x, Y = LOW - 0.006, pl = plaster();
  for (const e of [-1, 1]) flatCut(b, pl, e < 0 ? [-E, HALL.z0, HALL.x0, HALL.z1] : [HALL.x1, HALL.z0, E, HALL.z1], Y, I.UV.paint, holes, true);
  flatCut(b, pl, [-FAR, ENDS.z0, -E, ENDS.z1], Y, I.UV.paint, [], true); flatCut(b, pl, [E, ENDS.z0, FAR, ENDS.z1], Y, I.UV.paint, [], true); flatCut(b, pl, [-E, NORTH, -BAY.x, HALL.z0], Y, I.UV.paint, [], true); flatCut(b, cedar(), [BAY.x, NORTH, E, HALL.z0], Y, S.wood, [], true); flatCut(b, pl, [-BAY.x, BAY.z, BAY.x, HALL.z0], Y, I.UV.paint, [], true); flatCut(b, K.concrete(), [-E, HALL.z1, E, SOUTH], Y, 0.35, [], true);
  const raft = (x0: number, x1: number, z0: number, z1: number, along: 'x' | 'z', gap = 0.14) => { const m = beamwood(), G = Q.level > 0 ? gap : gap * 1.7; for (let v = (along === 'x' ? z0 : x0) + G / 2; v < (along === 'x' ? z1 : x1); v += G) along === 'x' ? b.add(m, grained(uvBox(x1 - x0, 0.09, 0.035) as T.BufferGeometry, x1 - x0, 0.09, 0.035), (x0 + x1) / 2, LOW - 0.07, v) : b.add(m, grained(uvBox(0.035, 0.09, z1 - z0) as T.BufferGeometry, 0.035, 0.09, z1 - z0), v, LOW - 0.07, (z0 + z1) / 2); };
  raft(-27.2, -21.6, -3, 2.3, 'x'); raft(-7.6, 7.6, -13.9, -12.9, 'x'); raft(-7.6, 7.6, -9.9, -8.9, 'x');
  for (const e of [-1, 1]) { raft(Math.min(e * 12, e * 15.2), Math.max(e * 12, e * 15.2), -7.9, -4, 'z'); strip(b, e * 12.1, 3.2, e * 15.2, 3.2, LOW - 0.02); strip(b, e * 12.1, 6.4, e * 15.2, 6.4, LOW - 0.02, e < 0); strip(b, e * 21, -6.6, e * 15.4, -6.6, LOW - 0.02, e > 0); strip(b, e * 21, 5.4, e * 17.2, 5.4, LOW - 0.02); }
  for (const z of [-5.6, -1.9, 1.2, 4.6]) { strip(b, -27, z, -21.8, z, LOW - 0.12); strip(b, 22, z, 27, z, LOW - 0.02, z !== 4.6, cool()); }
  strip(b, -20.6, -10.6, -8.6, -10.6, LOW - 0.02, true, cool()); strip(b, -7.2, -12.6, 7.2, -12.6, LOW - 0.02); strip(b, 15.6, -9.4, 20.8, -9.4, LOW - 0.02);
  for (const x of [-18.5, -14.5, -9.8, -4, 4, 9.6, 14.4, 18.8]) { const p = at(b, x, LOW - 0.32, 9.6, 0); p.add(M.grey(), I.cb(1.3, 0.09, 0.16, 0.02)).add(x === 9.6 ? M.cream() : cool(), uvBox(1.24, 0.03, 0.1), 0, -0.05, 0); for (const e of [-0.5, 0.5]) p.add(M.steel(), uvBox(0.012, 0.3, 0.012), e, 0.17, 0); }
  // downlights and sprinklers
  for (const [x, z] of [[-24, 5.6], [-26, 3.6], [-24, -6.6], [-26.2, -4.6], [-13.8, 0], [13.8, 0], [-13.8, -1.8], [13.8, -1.8], [-19.6, -7.6], [19.6, -7.6], [-3, -11.5], [3, -11.5]]) b.add(M.white(), new T.CylinderGeometry(0.07, 0.075, 0.03, 12), x, LOW - 0.02, z).add(warm(), new T.CircleGeometry(0.052, 10), x, LOW - 0.038, z, HP);
  for (const [x, z] of [[-23, 0], [23.5, 0.4], [-13, -9.4], [18, -11.4], [-13.4, 5], [13.4, 5], [0, -10], [-24.5, -5], [24.4, -6]]) { I.sprinkler(b, x, LOW - 0.01, z); I.smoke(b, x + 0.7, LOW - 0.01, z + 0.5); }
  for (const [x, z] of [[-19.8, 6.4], [19.8, 6.4], [24, -1], [-17.6, -9], [-9.4, -9]]) I.ceilingVent(b, x, LOW - 0.01, z);
}
/** the low roofs, seen by whatever flies over */
function lids(b: B) {
  const felt = render('#6e706a', 0.55), Y = LOW + 0.42, cap = K.galv(), r = rng(77); for (const q of BATHS.solids) if (q.kind === 'ceiling' && !q.soft && q.b === LOW) { b.add(felt, uvBox(q.w, 0.36, q.d, 0.3), q.x, LOW + 0.2, q.z); }
  const rim = (x0: number, z0: number, x1: number, z1: number) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0); put(b, I.brick(), Math.min(x0, x1) - (X ? 0.15 : 0.13), Math.max(x0, x1) + (X ? 0.15 : 0.13), Y - 0.5, Y + 0.3, Math.min(z0, z1) - 0.13, Math.max(z0, z1) + 0.13, I.UV.brick); put(b, cap, Math.min(x0, x1) - 0.19, Math.max(x0, x1) + 0.19, Y + 0.3, Y + 0.35, Math.min(z0, z1) - 0.19, Math.max(z0, z1) + 0.19); }, F = FAR + 0.25, E = ENDS.x + 0.25;
  for (const e of [-1, 1]) { rim(e * F, ENDS.z0 - 0.25, e * F, ENDS.z1 + 0.25); rim(e * E, ENDS.z0 - 0.25, e * F, ENDS.z0 - 0.25); rim(e * E, ENDS.z1 + 0.25, e * F, ENDS.z1 + 0.25); rim(e * E, NORTH - 0.05, e * E, ENDS.z0); rim(e * E, ENDS.z1, e * E, SOUTH + 0.05); rim(e * 8.15, NORTH - 0.05, e * E, NORTH - 0.05); } rim(-8.1, BAY.z - 0.05, 8.1, BAY.z - 0.05); rim(-E, SOUTH + 0.05, E, SOUTH + 0.05);
  for (const [x, z, k] of [[-14, 10.5, 0], [-10, 10.6, 0], [9, 10.4, 0], [24.5, 3.5, 1], [-24.5, -4, 1], [14, -11, 1], [-12, -11.4, 1]]) k ? roofVent(b, x, Y, z, Math.floor(r() * 3), r() * 6) : airUnit(b, x, Y, z, 0, 1.7, 1.1, 1); void ROOFS;
}
/** signs, doors and the small things fixed to walls */
function fittings(b: B) {
  hung(b, 1, 15, -11.7, -6.8, HP, 1.5); hung(b, 1, 4, 11.7, -6.8, -HP, 1.5); hung(b, 1, 15, -11.7, 6.5, HP, 1.3); hung(b, 1, 4, 11.7, 6.5, -HP, 1.3); hung(b, 2, 1, 5.6, -8.4, PI, 1.7); hung(b, 5, 1, -5.6, -8.4, PI, 1.7);
  const f = (x: number, z: number, a: number) => at(b, x, 0, z, a) as I.Put; board(f(-16.6, HALL.z0 + 0.15, 0), 5, 0, 1.75, 0.9); board(f(16.6, HALL.z0 + 0.15, 0), 3, 0, 1.75, 0.9); board(f(-17.3, HALL.z1 - 0.15, PI), 9, 0, 1.75, 0.9); board(f(17.3, HALL.z1 - 0.15, PI), 9, 0, 1.75, 0.9);
  const north = f(0, HALL.z1 - 0.15, PI); board(north, 11, -8.7, 1.75, 1.1); board(north, 31, 9.6, 1.75, 1.1); board(f(-HALL.x1 + 0.15, -1.6, HP), 10, 0, 2.2, 1.3); board(f(HALL.x1 - 0.15, -1.6, -HP), 16, 0, 2.3, 1.8); board(f(-21.05, -10, HP), 10, 0, 1.8, 1); board(f(-7.75, -13.1, HP), 2, 0.2, 1.8, 0.9);
  for (const [x, z, a] of [[-12.4, HALL.z1 + 0.15, 0], [12.1, HALL.z0 + 0.15, 0], [-21.05, 9, HP]] as [number, number, number][]) I.extinguisher(f(x, z, a), 0); for (const [x, z, a] of [[-HALL.x1 - 0.15, 1.2, -HP], [HALL.x1 + 0.15, 1.2, HP], [-FAR + 0.02, 2.4, HP]] as [number, number, number][]) { const p = f(x, z, a); I.lightSwitch(p, 0); I.socket(p, 0.3); }
  I.clock(f(HALL.x0 + 0.15, 1.4, HP), 0, 2.6); I.exitSign(b, -24.4, LOW - 0.02, -0.4, HP); I.exitSign(b, 19, LOW - 0.02, 7.5, 0); I.exitSign(b, -19, LOW - 0.02, 7.5, 0);
  // where the planted ledge is let into the partition
  for (const q of BATHS_SOLIDS.filter((s) => s.kind === 'ledge')) { put(b, slab(), X0(q), X1(q), 0, q.h - 0.05, Z0(q), Z1(q), S.slab); put(b, stone(), X0(q) - 0.05, X1(q) + 0.05, q.h - 0.05, q.h, Z0(q), Z1(q), S.slab, 0.012); put(b, warm(), X0(q) - 0.015, X1(q) + 0.015, q.h - 0.075, q.h - 0.062, Z0(q) + 0.05, Z1(q) - 0.05); put(b, M.brass(), X0(q) - 0.06, X1(q) + 0.06, 0, 0.02, Z0(q), Z1(q)); }
  // the smashed walls: glass tile, broken along the top, their pieces on the floor
  const r = rng(29); for (const q of BATHS_SOLIDS.filter((s) => s.kind === 'broke')) { const m = q.x < 0 ? slim('#c9cdbf', 0.16) : slim('#33403b', 0.5), c = render('#a09c90', 0.2), n = 9, W = q.d / n; for (let i = 0; i < n; i++) { const h = q.h - 0.02 - (i % 3 === 1 ? 0.2 : r() * 0.14), z = Z0(q) + (i + 0.5) * W; b.add(m, uvBox(q.w, h, W, S.slim), q.x, h / 2, z).add(c, uvBox(q.w * 0.6, 0.12 + r() * 0.08, W * 0.8), q.x, h + 0.02, z, (r() - 0.5) * 0.3); } for (let i = 0; i < 26; i++) b.add(r() < 0.6 ? m : c, uvBox(0.05 + r() * 0.13, 0.02 + r() * 0.05, 0.05 + r() * 0.12, 2), q.x + (r() - 0.5) * 1.7, 0.025, q.z + (r() - 0.5) * 1.9, r() * 0.5, r() * 6); }
  void mosaic; void edge; void words; void word; void Z0;
}
export function shell(b: B) { walls(b); floors(b); ceilings(b); lids(b); fittings(b); }
