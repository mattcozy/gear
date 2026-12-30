// The close-up work on Operation 55: stair flights with stringers, nosings and handrails, the watchtower's cabin, the solar unit on the road,
// and the small things that make a place look used: kerbs, drains, downpipes, conduit, dead lamps, formwork lines, puddles that hold the sky.
import * as T from 'three';
import { paint, std, uvBox } from './materials.js';
import { at, cyl, pallet } from './pieces.js';
import { K, airUnit, bevel, cone, downpipe, ladder, pane, pipe, scorch, sheet, stencil, wallLamp, type P3 } from './kit_out';
import { puddle, water } from './mujin_sky';
import { FAB1, FAB1B, FLOOR, ROAD, ROOF1, ROOF2, ROOF3, SOLAR, STORE, TOWER } from '../sim/map_op55';
import type { Solid } from '../sim/solid';
import { CROSS, HP, M, OP, PI, all, dice, fine, spray, type B, type Mat } from './op55_bits';

export const DETAILED = ['stair', 'tleg', 'tdeck', 'twall', 'tpost', 'troof', 'ladder', 'bess', 'solar', 'inverter'];

/* ---------- stair flights ---------- */
/** each run of steps the map lists, drawn as one flight: concrete in the bunker yard, steel everywhere else */
function flights(b: B) {
  const groups = new Map<string, Solid[]>(); for (const q of all('stair')) { const k = `${q.label}:${(q.label ?? '').includes('x') ? q.z.toFixed(1) : q.x.toFixed(1)}`; groups.set(k, [...(groups.get(k) ?? []), q]); }
  for (const list of groups.values()) {
    list.sort((a, c) => a.h - c.h); const q0 = list[0], n = list.length, lab = q0.label ?? '+z', ax = lab.includes('x'), sg = lab[0] === '-' ? -1 : 1, run = ax ? q0.w : q0.d, w = ax ? q0.d : q0.w, top = list[n - 1].h, rise = top / n;
    const turn = Math.atan2(ax ? sg : 0, ax ? 0 : sg), p = at(b, q0.x - (ax ? sg * run / 2 : 0), 0, q0.z - (ax ? 0 : sg * run / 2), turn), L = run * n, slope = Math.atan2(top, L), len = Math.hypot(top, L), concrete = q0.x < -15;
    for (let i = 0; i < n; i++) { const z = run * (i + 0.5), y = rise * (i + 1);
      if (concrete) { p.add(M.conc(), bevel(w, y, run + 0.02, 0.02, 0.5), 0, y / 2, z).add(K.yellow(), uvBox(w - 0.1, 0.012, 0.06), 0, y + 0.004, z - run / 2 + 0.05).add(M.dirty(), bevel(w + 0.02, 0.03, 0.05, 0.01), 0, y - 0.015, z - run / 2 + 0.01); }
      else { p.add(K.galv(), bevel(w - 0.1, 0.04, run - 0.02, 0.008), 0, y - 0.02, z).add(K.yellow(), uvBox(w - 0.12, 0.03, 0.04), 0, y - 0.025, z - run / 2 + 0.03); for (let k = 1; k < 4; k++) p.add(K.dark(), uvBox(w - 0.12, 0.006, 0.012), 0, y + 0.001, z - run / 2 + k * (run / 4)); }
    }
    // stringers (steel) or a raking cheek (concrete), and a handrail on posts both sides
    for (const e of [-1, 1]) { const x = e * (w / 2 + (concrete ? 0.08 : 0.03));
      if (concrete) p.add(M.conc(), bevel(0.16, 0.36, len, 0.02, 0.5), x, top / 2 + 0.08, L / 2, -slope); else p.add(K.dark(), bevel(0.04, 0.3, len + 0.1, 0.01), x, top / 2 - 0.05, L / 2, -slope);
      const rail: P3[] = [[x, 0.95, -0.15], [x, 0.95 + rise * 0.5, run * 0.5], [x, top + 0.95, L - run * 0.5]]; p.add(K.steel(), pipe(rail, 0.025, 6, false)); for (const t of [0, 0.5, 1]) { const zz = (L - run) * t + run * 0.5, yy = rise * (Math.round(((L - run) * t) / run) + 1); p.add(K.steel(), cyl(0.02, 0.02, 0.95, 6), x, yy + 0.475, zz); }
    }
    if (concrete) { p.add(M.conc(), bevel(w + 0.3, 0.2, 0.5, 0.03), 0, 0.1, -0.25); spray(p, OP(), -w / 2 - 0.17, top * 0.45, L * 0.45, 0.9, 0.34, -HP); }
  }
}
/* ---------- the watchtower ---------- */
function tower(b: B, r: () => number) {
  const { x, z, s, cab: y } = TOWER, st = K.steel(), wall = sheet('#5f6663', 0.7);
  for (const q of all('tleg')) b.add(st, bevel(0.2, q.h, 0.2, 0.02), q.x, q.h / 2, q.z).add(M.conc(), bevel(0.6, 0.3, 0.6, 0.04), q.x, 0.15, q.z);
  for (let k = 0; k < 3; k++) for (const [x0, z0, x1, z1] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) { const y0 = k * 2.07, y1 = (k + 1) * 2.07; for (const [a, c] of [[[x0, y0, z0], [x1, y1, z1]], [[x1, y0, z1], [x0, y1, z0]]] as [number[], number[]][]) b.add(st, pipe([[x + a[0], a[1], z + a[2]], [x + c[0], c[1], z + c[2]]], 0.03, 4, false)); b.add(st, pipe([[x + x0, y1, z + z0], [x + x1, y1, z + z1]], 0.035, 4, false)); }
  // the deck, the waist-high wall, posts, and a roof with a lip
  for (const q of all('tdeck')) b.add(K.galv(), bevel(q.w, 0.06, q.d, 0.01), q.x, q.h - 0.03, q.z).add(K.dark(), bevel(q.w + 0.06, 0.16, q.d + 0.06, 0.02), q.x, q.h - 0.12, q.z);
  for (const q of all('twall')) { b.add(wall, uvBox(q.w, q.h - (q.b ?? 0), q.d, 0.5), q.x, ((q.b ?? 0) + q.h) / 2, q.z).add(K.dark(), bevel(q.w + 0.04, 0.06, q.d + 0.04, 0.01), q.x, q.h + 0.03, q.z); }
  for (const q of all('tpost')) b.add(K.dark(), bevel(q.w, q.h - (q.b ?? 0), q.d, 0.01), q.x, ((q.b ?? 0) + q.h) / 2, q.z);
  for (const q of all('troof')) { b.add(M.roof(), bevel(q.w, 0.14, q.d, 0.02), q.x, q.h - 0.07, q.z).add(K.dark(), uvBox(q.w - 0.1, 0.06, q.d - 0.1), q.x, (q.b ?? 0) + 0.03, q.z); }
  // glass long gone from the frames above the wall; a dead searchlight, a mast, a chair, the radio they left
  for (const [a, c, turn] of [[0, -1.63, 0], [-1.63, 0, HP], [1.63, 0, HP]] as const) { const p = at(b, x + a, y + 1.05, z + c, turn); for (let i = 0; i < 3; i++) p.add(K.dark(), bevel(0.04, 1.4, 0.04, 0.008), -1 + i, 0.7, 0); p.add(K.dark(), bevel(3.2, 0.04, 0.05, 0.008), 0, 0.72, 0); if (r() < 0.6) p.add(K.glass(), uvBox(0.4 + r() * 0.3, 0.3, 0.01), -0.5 + r(), 1.2, 0, 0, 0, r()); }
  const lamp = at(b, x + 1.3, y + 2.7, z - 1.3, -0.6); lamp.add(K.dark(), cyl(0.06, 0.06, 0.4, 6), 0, 0.2, 0).add(K.dark(), cyl(0.28, 0.24, 0.5, 12), 0, 0.55, 0.05, HP).add(K.glass(), new T.CircleGeometry(0.25, 12), 0, 0.55, 0.31);
  b.add(K.dark(), cyl(0.02, 0.02, 2.2, 4), x - 1.4, y + 3.8, z + 1.4).add(M.red(), new T.SphereGeometry(0.07, 6, 4), x - 1.4, y + 4.9, z + 1.4);
  const ch = at(b, x - 0.6, y, z - 0.5, 2.4); ch.add(K.dark(), bevel(0.45, 0.04, 0.45, 0.01), 0, 0.46, 0).add(K.dark(), bevel(0.45, 0.45, 0.04, 0.01), 0, 0.7, -0.21); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ch.add(K.steel(), cyl(0.012, 0.012, 0.46, 4), u * 0.2, 0.23, v * 0.2);
  b.add(M.olive(), bevel(0.42, 0.26, 0.3, 0.02), x + 1.2, y + 1.18, z - 1.35).add(K.black(), cyl(0.006, 0.006, 0.5, 3), x + 1.32, y + 1.55, z - 1.35);
  ladder(b, x, 0, z + 1.7, 0, y, true); spray(at(b, x, 0, z + 1.72), CROSS(), 0.95, 1.6, 0, 0.5, 0.5);
}
/* ---------- the solar unit ---------- */
/** cells under glass: deep blue squares in silver lines, a crack across some */
const cells = () => std('op55cells', () => { const m = paint(((x: CanvasRenderingContext2D, w: number, h: number) => { x.fillStyle = '#c3c7c9'; x.fillRect(0, 0, w, h); const n = 6, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { const g = x.createLinearGradient(0, j * (h / (n * 2)), 0, (j + 1) * (h / (n * 2))); g.addColorStop(0, '#16233a'); g.addColorStop(1, '#0e1828'); x.fillStyle = g; x.fillRect(i * s + 2, j * (h / (n * 2)) + 2, s - 4, h / (n * 2) - 4); x.fillStyle = 'rgba(160,170,190,0.35)'; for (let k = 1; k < 3; k++) x.fillRect(i * s + 2, j * (h / (n * 2)) + (k * h) / (n * 6), s - 4, 1); } x.strokeStyle = 'rgba(220,230,240,0.55)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(w * 0.2, h * 0.1); x.lineTo(w * 0.45, h * 0.32); x.lineTo(w * 0.38, h * 0.6); x.moveTo(w * 0.45, h * 0.32); x.lineTo(w * 0.8, h * 0.28); x.stroke(); }) as never, 256, 512, { roughness: 0.18, metalness: 0.45 } as never) as T.MeshStandardMaterial; return m; }) as Mat;
function solar(b: B, r: () => number) {
  const U = SOLAR, cx = (U.x0 + U.x1) / 2, cz = (U.z0 + U.z1) / 2, L = U.x1 - U.x0, D = U.z1 - U.z0, H = U.top, body = sheet('#a9adab', 0.35), frame = K.dark(), cell = cells();
  // the enclosure: ribbed sides, a heavy frame, a plinth, and its doors, half of them open on empty racks
  b.add(body, uvBox(L - 0.2, H - 0.32, D - 0.1, 0.5), cx, H / 2 + 0.06, cz).add(frame, bevel(L, 0.18, D, 0.02), cx, 0.09, cz).add(frame, bevel(L, 0.16, D, 0.02), cx, H - 0.08, cz); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(frame, bevel(0.16, H, 0.16, 0.02), cx + u * (L / 2 - 0.08), H / 2, cz + v * (D / 2 - 0.08));
  for (const side of [-1, 1]) { const p = at(b, cx, 0, cz + side * (D / 2), side > 0 ? 0 : PI); for (let i = 0; i < 6; i++) { const u = -L / 2 + 0.5 + i * ((L - 1) / 5) - (L - 1) / 10 + 0.06, open = r() < 0.5; p.add(K.dark(), uvBox(1.02, 1.95, 0.02), u, 1.13, 0.02); if (open) { p.add(K.black(), pane(0.94, 1.86), u, 1.13, 0.035); for (let k = 0; k < 4; k++) p.add(K.steel(), uvBox(0.9, 0.025, 0.3), u, 0.4 + k * 0.45, -0.14); p.add(body, uvBox(0.96, 1.9, 0.03, 0.5), u + 0.48 + Math.cos(1.1) * 0.48, 1.13, 0.06 + Math.sin(1.1) * 0.48, 0, -1.1); } else { p.add(body, uvBox(0.96, 1.9, 0.03, 0.5), u, 1.13, 0.05); p.add(K.steel(), uvBox(0.04, 0.24, 0.05), u + 0.38, 1.1, 0.08); } } spray(p, side > 0 ? OP() : hv(), 0, 1.35, 0.075, 1.4, 0.5); }
  for (const e of [-1, 1]) airUnit(b, cx + e * (L / 2 + 0.22), 0.5, cz, e * HP, 1.4, 1.1, 0.42);
  // panels: on the roof and out on both wings, in rows, a few gone and only their rails left
  const panel = (x: number, y: number, z: number) => { if (r() < 0.12) { for (const e of [-0.45, 0.45]) b.add(K.galv(), uvBox(1.0, 0.05, 0.05), x, y - 0.02, z + e); return; } b.add(frame, bevel(1.02, 0.05, 1.02, 0.008), x, y, z).add(cell, new T.PlaneGeometry(0.96, 0.96).rotateX(-HP), x, y + 0.027, z); };
  for (let i = 0; i < Math.floor(L / 1.04); i++) { const x = U.x0 + 0.56 + i * 1.04; for (let j = 0; j < 2; j++) panel(x, H + 0.06, U.z0 + 0.62 + j * 1.06); for (const e of [-1, 1]) panel(x, H + 0.06, e < 0 ? U.z0 - U.wing / 2 : U.z1 + U.wing / 2); }
  for (const e of [-1, 1]) { const zz = e < 0 ? U.z0 : U.z1, out = zz + e * U.wing; b.add(frame, bevel(L, 0.08, 0.08, 0.01), cx, H + 0.02, out - e * 0.04); for (let i = 0; i <= 4; i++) { const x = U.x0 + 0.3 + i * ((L - 0.6) / 4); b.add(K.steel(), pipe([[x, 1.35, zz + e * 0.02], [x, H - 0.02, out - e * 0.08]], 0.035, 5, false)); } }
  // the inverter on top, cables hanging off the edge, cut ends on the road
  for (const q of all('inverter')) { b.add(M.shell(), bevel(q.w, q.h - (q.b ?? 0), q.d, 0.03), q.x, ((q.b ?? 0) + q.h) / 2, q.z); for (let i = 0; i < 5; i++) b.add(K.dark(), uvBox(q.w * 0.7, 0.02, 0.01), q.x, (q.b ?? 0) + 0.3 + i * 0.12, q.z + q.d / 2 + 0.006); spray(at(b, q.x, 0, q.z - q.d / 2 - 0.01, PI), CROSS(), 0, (q.b ?? 0) + 0.75, 0, 0.45, 0.45); }
  for (let i = 0; i < 4; i++) { const x = U.x0 + 1 + i * 1.8, z = i % 2 ? U.z0 - 0.02 : U.z1 + 0.02; b.add(K.black(), pipe([[x, H - 0.3, z], [x + 0.1, 1.2, z + (i % 2 ? -0.08 : 0.08)], [x + 0.4, 0.03, z + (i % 2 ? -0.5 : 0.5)], [x + 1.1, 0.02, z + (i % 2 ? -0.9 : 1.0)]], 0.025, 4)); }
  b.add(K.yellow(), uvBox(0.06, 0.03, D + 2 * U.wing), U.x1 + 0.15, 0.02, cz);
}
const hv = () => stencil('高压危险|HIGH VOLTAGE', '#d8b23a', 384, 144);
/* ---------- the small things ---------- */
function dress(b: B, r: () => number) {
  // kerbs along both sides of the plant road, with gaps where the yards open off it
  const kerb = M.dirty(); for (const z of [ROAD[0] - 0.08, ROAD[1] + 0.08]) for (let x = -28.5; x < 35.5; x += 1) { if (r() < 0.06) continue; b.add(kerb, bevel(0.98, 0.13, 0.16, 0.02), x + 0.5, 0.06, z, 0, r() * 0.02); }
  for (const [x, z] of [[-12, -5.4], [9.5, -5.4], [-24, -5.4], [27, -5.4], [-6, 2.2], [16, 6.8]]) { b.add(K.dark(), new T.CylinderGeometry(0.34, 0.34, 0.03, fine() ? 18 : 10), x, 0.015, z); for (let i = -2; i <= 2; i++) b.add(K.black(), uvBox(0.5, 0.032, 0.04), x, 0.016, z + i * 0.1); }
  // the buildings' outsides: downpipes at the corners, conduit along the walls, dead lamps over the doors, a plinth of darker concrete
  for (const [[x0, x1, z0, z1], top] of [[FAB1, ROOF1], [FAB1B, ROOF1], [STORE, ROOF2], [FLOOR, ROOF3]] as [readonly number[], number][]) { for (const [x, z, t] of [[x0 - 0.22, z0 - 0.22, PI], [x1 + 0.22, z0 - 0.22, PI], [x1 + 0.22, z1 + 0.22, 0], [x0 - 0.22, z1 + 0.22, 0]]) downpipe(b, x, 0, z, t, top + 0.4); for (const [a, c, zz, turn] of [[x0, x1, z1 + 0.16, 0], [x0, x1, z0 - 0.16, PI]] as const) { b.add(M.dirty(), uvBox(c - a + 0.3, 0.4, 0.04, 0.5), (a + c) / 2, 0.2, zz); b.add(K.galv(), pipe([[a + 0.4, top - 0.6, zz + (turn ? -0.06 : 0.06)], [c - 0.4, top - 0.6, zz + (turn ? -0.06 : 0.06)]], 0.04, 6, false)); for (let x = a + 1; x < c - 0.5; x += 2.2) b.add(K.dark(), uvBox(0.06, 0.12, 0.1), x, top - 0.6, zz + (turn ? -0.05 : 0.05)); } }
  for (const q of all('lintel')) { const ax = q.w > q.d, o = 0.18; for (const s of [-1, 1]) { const x = q.x + (ax ? 0 : s * o), z = q.z + (ax ? s * o : 0); wallLamp(b, x, 2.75, z, ax ? (s > 0 ? 0 : PI) : (s > 0 ? HP : -HP), false); } }
  // the bunkers' formwork lines, and rust run down from their vents
  for (const q of all('bunker')) { const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2; for (let y = 0.8; y < q.h - 0.2; y += 0.8) { for (const z of [z0 - 0.005, z1 + 0.005]) b.add(K.dark(), uvBox(q.w, 0.02, 0.012), q.x, y, z); for (const x of [x0 - 0.005, x1 + 0.005]) b.add(K.dark(), uvBox(0.012, 0.02, q.d), x, y, q.z); } for (let i = 0; i < 3; i++) { const z = z0 + 0.6 + r() * (q.d - 1.2), x = r() < 0.5 ? x0 - 0.01 : x1 + 0.01; scorch(b, x, 1.4 + r() * 0.8, z, x < q.x ? -HP : HP, 0.4, 1.6); } }
  // things left lying about
  for (let i = 0; i < (fine() ? 9 : 5); i++) cone(b, -20 + r() * 44, 0, -7.8 + r() * 5, r() < 0.5); for (const [x, z] of [[-14.6, -6.8], [11.4, -2.9], [-27.6, 3.8], [19.6, 12.6], [-17, -26.2]]) pallet(b, x, 0, z, r() * 3);
}
/** puddles on the road and in the yards that look up at the moon */
export function puddles(s: T.Scene, sky: T.Texture): T.Mesh {
  const r = dice(31), g: T.BufferGeometry[] = []; for (const [x, z, R] of [[-18, -6.2, 1.6], [-7.4, -3.4, 1.2], [6.6, -7, 1.4], [18.4, -5, 1.7], [30.6, -6.6, 1.1], [-22, 3.2, 1.3], [3.4, 1.8, 1.1], [17.4, -16.6, 1.6], [-24, -16.4, 1.2], [21.4, 6.8, 1.2]]) g.push(puddle(R, r() * 9).rotateY(r() * 6).translate(x, 0.018, z));
  const num = g.reduce((a, q) => a + q.attributes.position.count, 0), pp = new Float32Array(num * 3), uu = new Float32Array(num * 2); let o = 0; for (const q of g) { pp.set(q.attributes.position.array as Float32Array, o * 3); uu.set(q.attributes.uv.array as Float32Array, o * 2); o += q.attributes.position.count; }
  const all2 = new T.BufferGeometry(); all2.setAttribute('position', new T.BufferAttribute(pp, 3)); all2.setAttribute('uv', new T.BufferAttribute(uu, 2)); const m = new T.Mesh(all2, water(sky, '#06090f', 0.85, 0.06, true)); m.renderOrder = 1; s.add(m); return m;
}
export function detail(b: B) { const r = dice(91); flights(b); tower(b, r); solar(b, r); dress(b, r); }
