// What Rise looks like: a hospital roof at first light. The sun comes low from the east, the city is a long way down and the lamps are still on.
// Ground, edge, sky and light here; the helipad in rise_pad.ts, the two buildings in rise_ward.ts, the roof plant in rise_roof.ts, streets and skyline in rise_city.ts.
import * as T from 'three';
import { Batch, Q, noise, rng, uvBox } from './materials.js';
import { puddles } from './pieces.js';
import { K, bevel, grating, slabs, stain } from './kit_out';
import { RISE } from '../sim/maps';
import { BITE, PIT, ROOF, SUITE, WARD, ground } from '../sim/map_rise';
import { X0, X1, Z0, Z1, all, felt, pad, rails, type B } from './rise_pad';
import { INSIDE, beat, buildings } from './rise_ward';
import { ROOFED, roofscape } from './rise_roof';
import { city, smoke } from './rise_city';

const PI = Math.PI;
const SUN = new T.Vector3(62, 21, 27);
/** clear dawn with thin cloud lit from underneath: rose and gold low in the east, slate blue overhead */
function sky(): T.Mesh {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 4, 6, 71), f = noise(256, 9, 5, 19), at = (g: Float32Array, u: number, v: number) => { const i = ((u % 256) + 256) % 256, j = ((v % 256) + 256) % 256, a = i | 0, b = j | 0, p = i - a, q = j - b, A = (a + 1) % 256, C = (b + 1) % 256; return (g[b * 256 + a] * (1 - p) + g[b * 256 + A] * p) * (1 - q) + (g[C * 256 + a] * (1 - p) + g[C * 256 + A] * p) * q; }, S = SUN.clone().normalize();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * PI, sy = Math.sin((0.5 - j / h) * PI), el = Math.max(0.01, sy), k0 = Math.sqrt(1 - Math.min(1, el) ** 2), X = -Math.cos(th) * k0, Z = Math.sin(th) * k0, k = 26 / (el + 0.13), a = at(n, X * k + 40, Z * k * 1.9 + 90) * 0.6 + at(f, X * k * 1.8, Z * k * 3.4) * 0.4, cl = Math.min(1, Math.max(0, (a - 0.47) * 4.2)) * Math.min(1, el * 9), low = Math.exp(-el * 6.4), d = X * S.x + el * S.y + Z * S.z, side = Math.max(0, d) ** 2.6, disc = Math.max(0, d) ** 90, o = (j * w + i) * 4;
    const R = 98 + low * 88 + side * 70 + cl * (38 + side * 70 + low * 24) + disc * 90, G = 112 + low * 32 + side * 16 + cl * (14 + side * 26) + disc * 80, Bl = 146 + low * 22 - side * 34 + cl * (24 - side * 2) + disc * 40; const mist = Math.max(0, Math.min(1, (0.09 - sy) / 0.12)) ** 1.5; im.data[o] = R + (190 - R) * mist; im.data[o + 1] = G + (163 - G) * mist; im.data[o + 2] = Bl + (158 - Bl) * mist; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; const m = new T.Mesh(new T.SphereGeometry(230, 40, 20), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); m.userData.name = 'dawn'; m.renderOrder = -10; m.frustumCulled = false; return m;
}
/** a level sheet laid in world metres */
export const flat = (b: B, m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number, s: number, turn = false) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const X = p.getX(i) + (x0 + x1) / 2, Z = p.getZ(i) + (z0 + z1) / 2; u.setXY(i, (turn ? Z : X) * s, (turn ? X : -Z) * s); } b.add(m, g, (x0 + x1) / 2, y, (z0 + z1) / 2); };

function groundwork(b: B, s: T.Scene, r: () => number) {
  const f = felt(), old = felt('#6a6a63'), pave = slabs('#8a877c'), R = ROOF, P = PIT, C = BITE, S = 0.25; flat(b, f, R.x0, R.x1, R.z0, P.z0, 0, S); flat(b, f, R.x0, P.x0, P.z0, P.z1, 0, S); flat(b, f, P.x1, R.x1, P.z0, P.z1, 0, S); flat(b, f, R.x0, R.x1, P.z1, C.z0, 0, S); flat(b, f, R.x0, C.x0, C.z0, R.z1, 0, S); flat(b, f, C.x1, R.x1, C.z0, R.z1, 0, S);
  // slab paths where people walk, laid over the felt, and patches of older felt
  for (const [x0, x1, z0, z1] of [[-22, 12, -14.4, -12.8], [-8.7, -7.1, -12.8, 8.4], [-8.7, 24.8, 8.6, 10.2], [13.4, 15, -14, 3.4], [-5, 1.4, 11.6, 13.2], [12.6, 14.6, 10.2, 13.7], [25.3, 27.4, -12, 25], [-10, 25, 25.4, 27.2]]) { if (x0 < C.x0 + 1 && z0 > 20) { flat(b, pave, C.x1, x1, z0, z1, 0.012, 0.25); flat(b, pave, -14, C.x0, z0, z1, 0.012, 0.25); } else flat(b, pave, x0, x1, z0, z1, 0.012, 0.25); }
  for (let i = 0; i < 16; i++) { const x = -26 + r() * 52, z = -13 + r() * 38, w = 1 + r() * 2.4, d = 0.8 + r() * 2; if ([[0, 0], [w, 0], [0, d], [w, d]].some(([a, e]) => ground(x + a, z + e) !== 0) || x + w > SUITE.x - 12 && z + d > 13) continue; flat(b, old, x, x + w, z, z + d, 0.006 + i * 0.0002, 0.25, i % 2 === 0); }
  // rain that hasn't dried and streaks by the edge
  puddles(s, b, Array.from({ length: 70 }, () => [(r() - 0.5) * 53, -14 + r() * 41, 0.5 + r() * 1.6, r() * 9]).filter(([x, z, q]) => [[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].every(([i, j]) => ground(x + i, z + j) === 0) && ![WARD, SUITE].some((w) => Math.abs(x - w.x) < w.w / 2 + q && Math.abs(z - w.z) < w.d / 2 + q)));
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 52, z = -13 + r() * 40; if (ground(x, z) === 0) stain(b, x, 0, z, r() * 6, 0.8 + r() * 2.2, 0.6 + r() * 1.6); }
}
/** parapets with metal copings, kerbs with worn hazard paint where they are missing, the catwalk */
function brink(b: B) {
  const con = K.concrete(), cap = K.galv(), y = K.yellow(), d = K.dark(); for (const q of all('parapet')) { const X = q.w > q.d, L = X ? q.w : q.d; b.add(con, uvBox(q.w, 1.42, q.d, 0.4), q.x, q.h - 0.71, q.z).add(cap, bevel(q.w + 0.12, 0.05, q.d + 0.12, 0.015), q.x, q.h + 0.01, q.z).add(d, uvBox(q.w + 0.03, 0.16, q.d + 0.03), q.x, 0.08, q.z); const n = Math.floor(L / 3); for (let i = 1; i < n; i++) b.add(d, uvBox(X ? 0.02 : q.w + 0.01, 0.9, X ? q.d + 0.01 : 0.02), q.x + (X ? -L / 2 + (i * L) / n : 0), 0.62, q.z + (X ? 0 : -L / 2 + (i * L) / n)); }
  for (const q of all('kerb')) { const X = q.w > q.d, L = X ? q.w : q.d, n = Math.max(2, Math.round(L / 0.3)); b.add(con, uvBox(q.w, 0.4, q.d, 0.4), q.x, -0.19, q.z); for (let i = 0; i < n; i += 2) b.add(y, uvBox(X ? L / n : q.w, 0.012, X ? q.d : L / n), q.x + (X ? -L / 2 + ((i + 0.5) * L) / n : 0), 0.014, q.z + (X ? 0 : -L / 2 + ((i + 0.5) * L) / n)); for (const e of [-1, 1]) b.add(d, bevel(0.05, 1.1, 0.05, 0.01), X ? q.x + e * (L / 2 + 0.03) : q.x, 0.55, X ? q.z : q.z + e * (L / 2 + 0.03)); }
  for (const q of all('grate')) { grating(b, q.x, q.h, q.z, 0, q.w, q.d, 0.24); for (let i = 0; i < 4; i++) b.add(K.steel(), uvBox(0.1, 0.22, q.d), X0(q) + 1.4 + i * 2, -0.36, q.z); }
  for (const q of all('rail').filter((q) => !(q.b ?? 0))) rails(b, q); void X1; void Z0; void Z1;
}
/** solids nobody has drawn yet show as plain blocks, so nothing solid is ever invisible */
const DRAWN = new Set(['parapet', 'kerb', 'grate', 'rail', 'deck', 'strut', 'netting', 'plant', 'pipes', 'landing', 'stair', 'heli', 'air', 'gurney', 'foam', 'crane-leg', 'platform', 'lookdeck', 'lookleg', 'lookside', 'lookroof', 'tank', ...INSIDE, ...ROOFED]);

export function rise(s: T.Scene) {
  const b = new Batch(), far = new Batch(), r = rng(61); s.background = new T.Color('#a4a3a2'); s.fog = new T.FogExp2('#b39d98', 0.0052); s.add(sky());
  groundwork(b, s, r); brink(b); pad(b); buildings(b, s); roofscape(b); city(far); smoke(s);
  for (const q of RISE.solids) if (!DRAWN.has(q.kind) && q.kind !== 'ceiling') b.add(K.concrete(), uvBox(q.w, q.h - Math.max(-2, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(-2, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false);
  s.add(new T.HemisphereLight('#a9bbd6', '#83706a', 1.55)); const l = new T.DirectionalLight('#ffb882', Q.shadow ? 4.9 : 3); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -42, right: 42, top: 34, bottom: -30, near: 5, far: 130 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; }
  // lamps that matter: the ward's two, the lobby's
  for (const [c, k, d, x, z] of [['#bfe0dc', 7, 12, -14.6, -20], ['#8fe8b4', 5, 6, -8.6, -25.2], ['#ffe2b8', 17, 13, 13.6, 17.4], ['#d8ecf0', 11, 11, 5.8, 20]] as [string, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.5); p.position.set(x, z < -25 ? 1.5 : 2.8, z); s.add(p); }
  let t = 0; return { tick: (dt: number) => { t += dt; beat.tick(t); } };
}
