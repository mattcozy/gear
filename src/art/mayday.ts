// What Mayday Raceway looks like. Everything solid is drawn from the same list the collision uses.
import * as T from 'three';
import { Q, Batch, earth, glow, metal, poly, puff, rng, skin, uvBox, rbox } from './materials.js';
import { at, container, crate, cyl, fences, pallet, puddles, sign, sun } from './pieces.js';
import { overcast } from './yard';
import { HULL, MAYDAY, PLANE, RAMP_WING } from '../sim/map_mayday';

const PI = Math.PI, COLD = '#7fd6e8', font = { font: 'Saira Condensed' };
type Ring = [number, number, number, number];
/** a body through rings of [u, half width, bottom, top], squarish so it fills its boxes */
function loft(rings: Ring[], n = 20): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], ix: number[] = [], f = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
  rings.forEach(([u, w, lo, hi]) => { for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2; p.push(u, (lo + hi) / 2 + (f(Math.sin(a)) * (hi - lo)) / 2, f(Math.cos(a)) * w); uv.push(u * 0.4, i * 0.25); } });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [k, turn] of [[0, 1], [rings.length - 1, 0]]) { const c = p.length / 3, r = rings[k]; p.push(r[0], (r[2] + r[3]) / 2, 0); uv.push(0, 0); for (let i = 0; i < n; i++) { const a = k * (n + 1) + i; turn ? ix.push(c, a + 1, a) : ix.push(c, a, a + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** a flat outline given in u (or v) and height, pushed out to a thickness and centred on it */
const cut = (pts: number[][], thick: number) => { const s = new T.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2); };
/** a painted strip on the ground along a curve, from `a` to `b` metres off its middle */
function strip(c: T.CatmullRomCurve3, a: number, b: number, y: number, n: number, only?: number): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], nor: number[] = [], P = c.getSpacedPoints(n), L = c.getLength() / n, q = P.map((o, i) => { const s = P[Math.max(0, i - 1)], e = P[Math.min(n, i + 1)], l = Math.hypot(e.x - s.x, e.z - s.z); return [o.x, o.z, -(e.z - s.z) / l, (e.x - s.x) / l]; });
  for (let i = 0; i < n; i++) { if (only !== undefined && i % 2 !== only) continue; const s = q[i], e = q[i + 1], A = (o: number[], k: number) => [o[0] + o[2] * k, y, o[1] + o[3] * k], v = [A(s, a), A(s, b), A(e, b), A(s, a), A(e, b), A(e, a)], t = [[i, a], [i, b], [i + 1, b], [i, a], [i + 1, b], [i + 1, a]]; v.forEach((w, k) => { p.push(...w); nor.push(0, 1, 0); uv.push(t[k][0] * L * 0.16, t[k][1] * 0.16); }); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}

export function mayday(scene: T.Scene) {
  const b = new Batch(), far = new Batch(), r = rng(51), { solids, halfX: HX, halfZ: HZ } = MAYDAY;
  scene.background = new T.Color('#8f9699'); scene.fog = new T.FogExp2('#8d9292', 0.0095); scene.add(overcast());
  const asphalt = earth('asphalt'), concrete = earth('concrete'), steel = metal('#6c7376', 0.6), dark = metal('#2b2d2c', 0.4), grate = metal('#474d50', 0.55), hull = metal('#69716f', 0.16), belly = metal('#4b5251', 0.35), rubber = poly('#141516', 0.92), red = poly('#a3281f', 0.55), white = poly('#c9c7bd', 0.6), yellow = metal('#c99a24', 0.5), char = poly('#1a1816', 0.95), glass = poly('#0d1417', 0.12), nano = metal('#0c1013', 0.05), cold = glow(COLD, 1.6), wood = skin('#6b4f33', 0.9), warmLamp = glow('#ffd9a0', 2);
  const wallOf: Record<string, T.Material> = { garage: metal('#77503c', 0.45), burger: skin('#8c3a2c', 0.7), tower: poly('#8d9490', 0.8), ruin: poly('#988c78', 0.92), plot: concrete, yard: concrete };
  const AD = [['HOLD MUSIC|YOUR CALL MATTERS', '#1f5fa8', '#f4f1e6'], ['MILD|THE ENERGY DRINK', '#e0b21c', '#1a1a18'], ['GRAVEL|BY DENNIS', '#e6e2d6', '#a3281f'], ['TERMS APPLY|INSURANCE, PROBABLY', '#c2331f', '#f7f2e4'], ['BEIGE|A PAINT COMPANY', '#cbb994', '#2a251d'], ['SECOND PLACE|TROPHIES AND REPAIRS', '#157a62', '#f4f1e6']].map(([t, bg, fg]) => sign(t, bg, fg, 512, 160, 0, font)); let ad = 0;
  const pane = (w: number, h: number) => new T.PlaneGeometry(w, h), tyre = cyl(0.34, 0.34, 0.22, 14);

  // ground, track, kerbs
  b.add(concrete, uvBox(HX * 2 + 60, 0.1, HZ * 2 + 50, 0.14), 0, -0.05, 0);
  const curve = (l: number[][]) => new T.CatmullRomCurve3(l.map(([x, z]) => new T.Vector3(x, 0, z)));
  const tracks = [curve([[-15.4, -24], [-14.2, -15], [-10, -8.6], [0, -2.4], [8, 4.6], [15.5, 9.4], [30, 11.6]]), curve([[-12.6, -11], [-13.7, -4], [-14.5, 5], [-14.4, 13], [-11.8, 24]]), curve([[9, -25], [9.8, -14], [13.4, -6.6], [14.4, 1], [12.6, 6.4], [9.4, 7]])];
  tracks.forEach((c, k) => { const L = c.getLength(), n = Math.round(L / 0.7), y = 0.008 + k * 0.003; b.add(asphalt, strip(c, -2.7, 2.7, y, n)); for (const q of [-1, 1]) { const lo = q > 0 ? 2.7 : -3.15, hi = q > 0 ? 3.15 : -2.7; b.add(red, strip(c, lo, hi, 0.02, n, 0)).add(white, strip(c, lo, hi, 0.02, n, 1)); } b.add(rubber, strip(c, -1.1, -0.8, y + 0.012, n)).add(rubber, strip(c, 0.8, 1.05, y + 0.012, n)); });
  for (let i = 0; i < 6; i++) for (const q of [0, 1]) b.add((i + q) % 2 ? white : rubber, uvBox(0.5, 0.006, 0.5), -14.3 + q * 0.5, 0.034, -2.2 + i * 0.5);
  puddles(scene, b, Array.from({ length: 34 }, () => [(r() - 0.5) * 49, (r() - 0.5) * 38, 0.7 + r() * 1.9, r() * 9]));

  for (const s of solids) {
    const base = s.b ?? 0, h = s.h - base, y = base, p = at(b, s.x, base, s.z, s.r ?? 0), W = s.w, D = s.d, L = Math.max(W, D);
    switch (s.kind) {
      case 'wall': case 'lintel': case 'sill': {
        const m = wallOf[s.label ?? ''] ?? concrete; p.add(m, uvBox(W, h, D, 0.35), 0, h / 2, 0); if (s.kind === 'sill') p.add(steel, uvBox(W + 0.06, 0.05, D + 0.06), 0, h, 0);
        if (s.kind === 'wall' && s.label === 'burger') p.add(white, uvBox(W + 0.02, 0.22, D + 0.02), 0, 1, 0); if (s.label === 'yard' || s.label === 'plot') { p.add(dark, uvBox(W + 0.08, 0.1, D + 0.08), 0, h - 0.05, 0); }
        if (s.kind === 'wall' && s.label === 'ruin' && s.b) for (let i = 0; i < L / 0.6; i++) p.add(m, uvBox(D > W ? D * 0 + 0.3 : 0.5, 0.2 + r() * 0.5, D > W ? 0.5 : 0.3, 0.35), D > W ? 0 : -W / 2 + 0.3 + i * 0.6, h, D > W ? -D / 2 + 0.3 + i * 0.6 : 0); break;
      }
      case 'slab': p.add(s.label === 'tower' ? wallOf.tower : concrete, uvBox(W, h, D, 0.3), 0, h / 2, 0); if (s.label !== 'ruin' && s.label !== 'tower') for (const q of [-1, 1]) p.add(dark, uvBox(W + 0.1, 0.4, 0.08), 0, h + 0.1, (q * D) / 2).add(dark, uvBox(0.08, 0.4, D), (q * W) / 2, h + 0.1, 0); break;
      case 'board': { const m = AD[ad++ % AD.length], m2 = AD[ad++ % AD.length], along = W > D, w = L; p.add(concrete, uvBox(W + (along ? 0 : 0.1), 0.35, D + (along ? 0.1 : 0)), 0, 0.17, 0).add(dark, uvBox(W, h, D), 0, h / 2, 0);
        const n = Math.max(1, Math.round(w / 3)), sw = w / n - 0.1; for (let i = 0; i < n; i++) { const o = -w / 2 + (i + 0.5) * (w / n), H = Math.min(h - 0.5, sw * 0.55), Y = h - H / 2 - 0.1; along ? p.add(m, pane(sw, H), o, Y, D / 2 + 0.012).add(m2, pane(sw, H), o, Y, -D / 2 - 0.012, 0, PI) : p.add(m, pane(sw, H), W / 2 + 0.012, Y, o, 0, PI / 2).add(m2, pane(sw, H), -W / 2 - 0.012, Y, o, 0, -PI / 2); } break; }
      case 'jersey': { const along = W > D, q = at(b, s.x, 0, s.z, (s.r ?? 0) + (along ? PI / 2 : 0)); q.add(concrete, uvBox(0.6, 0.28, L, 0.5), 0, 0.14, 0).add(concrete, uvBox(0.4, 0.5, L, 0.5), 0, 0.5, 0).add(concrete, uvBox(0.28, 0.32, L, 0.5), 0, 0.89, 0); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) q.add(i % 2 ? red : white, uvBox(0.012, 0.2, L / 6), e * 0.145, 0.9, -L / 2 + (i + 0.5) * (L / 6)); break; }
      case 'tyres': { const nx = Math.max(1, Math.round(W / 0.62)), nz = Math.max(1, Math.round(D / 0.62)), ny = Math.floor(h / 0.23); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let k = 0; k < ny; k++) p.add(k === ny - 1 ? ((i + j) % 2 ? red : white) : rubber, cyl(0.33, 0.33, 0.21, 10), -W / 2 + ((i + 0.5) * W) / nx, 0.12 + k * (h / ny), -D / 2 + ((j + 0.5) * D) / nz); break; }
      case 'car': { const m = metal(s.color, 0.4); p.add(m, rbox(W, 0.55, D, 0.12), 0, 0.6, 0).add(glass, rbox(W * 0.84, 0.5, D * 0.5, 0.14), 0, 1.06, 0.15).add(m, rbox(W * 0.8, 0.07, D * 0.38, 0.03), 0, h - 0.04, 0.15).add(dark, uvBox(W * 0.96, 0.16, 0.12), 0, 0.42, -D / 2).add(dark, uvBox(W * 0.96, 0.16, 0.12), 0, 0.42, D / 2); for (const q of [-1, 1]) for (const e of [-1, 1]) p.add(rubber, tyre, q * (W / 2 - 0.1), 0.33, e * D * 0.31, 0, 0, PI / 2); p.add(white, uvBox(W * 0.5, 0.01, D * 0.98), 0, 0.88, 0); break; }
      case 'trailer': { const big = s.label === 'big', m = metal(s.color, 0.3), q = at(b, s.x, 0, s.z, (s.r ?? 0) + (W > D ? PI / 2 : 0)), w = Math.min(W, D); q.add(m, uvBox(w, h - 1, L, 0.3), 0, 1 + (h - 1) / 2, 0).add(dark, uvBox(w * 0.96, 1, L * 0.96), 0, 0.5, 0); for (const e of [-1, 1]) { for (const z of [-0.36, -0.24, 0.34]) q.add(rubber, cyl(0.46, 0.46, 0.1, 14), e * (w / 2 - 0.03), 0.47, z * L, 0, 0, PI / 2); for (let i = 0; i <= L; i++) q.add(steel, uvBox(0.03, h - 1.1, 0.06), (e * w) / 2, 1 + (h - 1) / 2, -L / 2 + i * (L / Math.ceil(L))); q.add(AD[big ? 5 : ad++ % 6], pane(L * (big ? 0.55 : 0.7), L * (big ? 0.17 : 0.22)), e * (w / 2 + 0.04), 2.3, 0, 0, (e * PI) / 2); } break; }
      case 'container': container(b, s.x, 0, s.z, s.r ?? 0, s.color, s.label); break;
      case 'crate': crate(b, s.x, base, s.z, W, s.r ?? 0); break;
      case 'crates': crate(b, s.x, 0, s.z, W, s.r ?? 0); crate(b, s.x, W, s.z, h - W, (s.r ?? 0) + 0.06); break;
      case 'cargo': p.add(wood, uvBox(W, h - 0.1, D, 0.8), 0, h / 2, 0).add(yellow, uvBox(0.06, h, D + 0.03), -0.3, h / 2, 0).add(yellow, uvBox(0.06, h, D + 0.03), 0.3, h / 2, 0); break;
      case 'pallets': for (let i = 0; i < Math.round(h / 0.15); i++) pallet(b, s.x, i * 0.15, s.z, (s.r ?? 0) + (r() - 0.5) * 0.12); break;
      case 'leg': case 'mast': case 'pole': p.add(steel, uvBox(W, h, D, 0.8), 0, h / 2, 0); break;
      case 'deck': case 'bridge': p.add(grate, uvBox(W, 0.06, D, 0.9), 0, h - 0.03, 0).add(steel, uvBox(W, h - 0.06, D, 0.6), 0, (h - 0.06) / 2, 0); if (s.kind === 'bridge') for (const q of [-1, 1]) p.add(AD[1 + q], pane(4.6, 0.95), 0, h + 0.62, q * (D / 2 + 0.03), 0, q > 0 ? 0 : PI); break;
      case 'stair': case 'bridge-step': { const x = s.kind[0] === 'b' || s.label![1] === 'x', up = s.label![0] === '+' ? 1 : -1; p.add(grate, uvBox(W, h, D, 0.9), 0, h / 2, 0).add(yellow, x ? uvBox(0.05, 0.02, D) : uvBox(W, 0.02, 0.05), x ? -up * (W / 2 - 0.03) : 0, h + 0.004, x ? 0 : -up * (D / 2 - 0.03)); for (const e of [-1, 1]) p.add(steel, cyl(0.022, 0.022, 0.95, 5), x ? 0 : (e * W) / 2, h + 0.45, x ? (e * D) / 2 : 0); break; }
      case 'rail': case 'bridge-rail': { const x = W > D, n = Math.max(1, Math.round(L / 1.3)); for (let i = 0; i <= n; i++) p.add(steel, cyl(0.025, 0.025, h, 6), x ? -L / 2 + (i * L) / n : 0, h / 2, x ? 0 : -L / 2 + (i * L) / n); for (const Y of [0.12, 0.55, h]) p.add(Y > 1 ? yellow : steel, cyl(0.025, 0.025, L, 6), 0, Y, 0, x ? 0 : PI / 2, 0, x ? PI / 2 : 0); break; }
      case 'row': p.add(concrete, uvBox(W, h, D, 0.4), 0, h / 2, 0); if (s.label !== 'walk') for (let i = 0; i < 9; i++) if (r() < 0.86) p.add(i % 3 ? wallSeat : seat2, rbox(0.44, 0.05, 0.3, 0.02, 1), -W / 2 + (i + 0.5) * (W / 9), h + 0.03, -0.14).add(i % 3 ? wallSeat : seat2, uvBox(0.44, 0.24, 0.03), -W / 2 + (i + 0.5) * (W / 9), h + 0.14, -0.31); break;
      case 'standback': case 'standside': p.add(steel, uvBox(W, h, D, 0.4), 0, h / 2, 0); if (s.kind === 'standback') p.add(AD[ad++ % 6], pane(W * 0.9, W * 0.28), 0, 3.7, D / 2 + 0.02).add(AD[ad++ % 6], pane(W * 0.9, W * 0.28), 0, 3.2, -D / 2 - 0.02, 0, PI); break;
      case 'standroof': p.add(white, uvBox(W, h, D, 0.3), 0, h / 2, 0).add(sign('GRANDSTAND C|ALL SEATS REMOTE', '#22282a', '#d8d4c6', 512, 160, 0, font), pane(4, 1), 0, h / 2 + 0.25, D / 2 + 0.03); for (let i = 0; i < 6; i++) p.add(steel, uvBox(0.1, 0.2, D), -W / 2 + 1 + i * ((W - 2) / 5), -0.1, 0); break;
      case 'canopy': p.add(skin('#5d6a55', 0.95), uvBox(W, 0.05, D, 0.6), 0, 0.03, 0).add(skin('#5d6a55', 0.95), cut([[-W / 2, 0], [W / 2, 0], [0, h]], D), 0, 0.04, 0); break;
      case 'hut': case 'kiosk': { const m = s.kind === 'hut' ? (s.label === 'a' ? poly('#6f7b78', 0.85) : poly('#8a7a62', 0.88)) : white; p.add(m, uvBox(W, h, D, 0.4), 0, h / 2, 0).add(dark, uvBox(W + 0.2, 0.12, D + 0.2), 0, h - 0.06, 0).add(glass, uvBox(W * 0.45, 0.8, D + 0.03), -W * 0.2, 1.6, 0).add(glass, uvBox(W + 0.03, 0.8, D * 0.5), 0, 1.6, 0).add(dark, uvBox(0.8, 2, D + 0.04), W * 0.28, 1, 0); if (s.kind === 'kiosk') for (let i = 0; i < 4; i++) p.add(i % 2 ? white : red, uvBox(W + 0.02, 0.1, D + 0.02), 0, 0.15 + i * 0.1, 0); break; }
      case 'counter': case 'desk': case 'bench': case 'booth': case 'table': case 'pitbox': case 'dump': case 'bin': case 'lift': { const m = s.kind === 'pitbox' ? red : s.kind === 'dump' ? metal('#3f5a48', 0.6) : s.kind === 'counter' || s.kind === 'booth' ? white : dark; p.add(m, rbox(W, h, D, 0.04, 1), 0, h / 2, 0).add(steel, uvBox(W + 0.05, 0.05, D + 0.05), 0, h - 0.02, 0); if (s.kind === 'desk') p.add(glass, uvBox(0.5, 0.34, 0.04), 0, h + 0.2, 0).add(cold, uvBox(0.42, 0.02, 0.05), 0, h + 0.1, 0); break; }
      case 'rubble': for (let i = 0; i < 12; i++) { const k = 0.35 + r() * 0.5; p.add(i % 3 ? wallOf.ruin : concrete, uvBox(k, k * 0.7, k), (r() - 0.5) * (W - k), r() * (h - k * 0.4), (r() - 0.5) * (D - k), r(), r() * 3, r()); } p.add(wallOf.ruin, uvBox(W * 0.9, h * 0.7, D * 0.9), 0, h * 0.35, 0); break;
      case 'wreck': p.add(belly, cyl(D * 0.42, D * 0.36, W, 14), 0, h * 0.42, 0, 0, 0, PI / 2).add(char, cyl(D * 0.44, D * 0.44, 0.3, 14), W * 0.4, h * 0.42, 0, 0, 0, PI / 2).add(char, uvBox(W * 0.94, h * 0.3, D * 0.95), 0, h * 0.15, 0).add(hull, uvBox(W * 0.8, h * 0.9, 0.07), 0, h * 0.47, -D * 0.4, 0.15).add(hull, uvBox(0.07, h * 0.85, D * 0.8), -W * 0.42, h * 0.45, 0, 0, 0, 0.12); break;
      case 'engine': p.add(belly, cyl(D * 0.5, D * 0.42, W * 0.86, 14), -W * 0.06, h / 2, 0, 0, 0, -PI / 2, ).add(dark, new T.ConeGeometry(D * 0.24, 0.4, 10), W / 2 - 0.12, h / 2, 0, 0, 0, -PI / 2); if (!base) p.add(char, uvBox(W * 0.9, h * 0.45, D * 0.96), 0, h * 0.22, 0); for (let i = 0; i < 4; i++) p.add(dark, uvBox(0.05, 0.95, 0.17), W / 2 - 0.16, h / 2 + Math.cos(i * 1.57 + 0.6) * 0.5, Math.sin(i * 1.57 + 0.6) * 0.5, i * 1.57 + 0.6); break;
      case 'growth': for (let i = 0; i < 22; i++) { const k = 0.18 + r() * 0.34, x = (r() - 0.5) * (W - k), z = (r() - 0.5) * (D - k), t = h * (0.35 + 0.6 * r()); p.add(nano, uvBox(k, t, k), x, t / 2, z, 0, r() * 1.5).add(i % 4 ? nano : cold, uvBox(k * 0.7, 0.03, k * 0.7), x, t + 0.012, z, 0, 0.4); } p.add(nano, uvBox(W * 0.9, h * 0.6, D * 0.9), 0, h * 0.3, 0); break;
      case 'hull': { const q = at(b, s.x, 0, s.z, s.r ?? 0); q.add(hull, uvBox(W, Math.min(s.h, 2.55) - y, D, 0.4), 0, (Math.min(s.h, 2.55) + y) / 2, 0); if (y > 1) q.add(char, uvBox(W, 0.42, D), 0, 2.76, 0); break; }
      case 'hull-floor': p.add(grate, uvBox(W, 0.05, D - 0.5, 0.8), 0, h - 0.025, 0).add(belly, uvBox(W, h - 0.05, D - 0.04, 0.5), 0, h / 2 - 0.03, 0); break;
      case 'hull-top': { const e = HULL.half, arc = [[-e, -0.42], [-e, -0.1], [-e + 0.25, 0.15], [-e + 0.6, h], [e - 0.6, h], [e - 0.25, 0.15], [e, -0.1], [e, -0.42], [e - 0.26, -0.42], [e - 0.4, -0.05], [e - 0.75, 0.03], [-e + 0.75, 0.03], [-e + 0.4, -0.05], [-e + 0.26, -0.42]]; p.add(hull, cut(arc, W), 0, 0, 0, 0, PI / 2); for (let i = 0; i <= W / 1.1; i++) p.add(belly, uvBox(0.09, 0.07, D - 0.7), -W / 2 + 0.05 + i * 1.1, 0.01, 0); p.add(red, uvBox(W * 0.8, 0.05, 0.05), 0, -0.02, -0.7).add(warmLamp, uvBox(0.5, 0.03, 0.1), 0, -0.02, 0); break; }
      case 'wing-stub': p.add(hull, uvBox(W, h, D, 0.4), 0, h / 2, 0).add(char, uvBox(W * 0.9, h * 0.8, 0.3), 0, h / 2, -D / 2); break;
      case 'wing-low': p.add(hull, uvBox(W, 0.32, D, 0.4), 0, h - 0.17, 0).add(char, uvBox(W * 0.96, h - 0.3, D * 0.96), 0, (h - 0.3) / 2, 0).add(red, uvBox(W * 0.9, 0.01, 0.3), 0, h, D * 0.3); break;
      case 'tailplane': p.add(hull, uvBox(W, h, D, 0.4), 0, h / 2, 0); break;
      case 'fin': p.add(hull, cut([[-W / 2, 0], [W / 2, 0], [-W * 0.1, h], [-W / 2, h]], D), 0, 0, 0).add(red, uvBox(W * 0.36, 0.5, D + 0.02), -W * 0.3, h - 0.9, 0).add(sign('MAYDAY 04', '#69716f', '#1c1f1e', 512, 160, 0, font), pane(1.5, 0.45), -0.4, 1.2, D / 2 + 0.01).add(sign('MAYDAY 04', '#69716f', '#1c1f1e', 512, 160, 0, font), pane(1.5, 0.45), -0.4, 1.2, -D / 2 - 0.01, 0, PI); break;
    }
  }
  // the plane's curved parts, its running-board wing and the scar it cut
  const P = (u: number, v: number, y = 0) => at(b, PLANE.x(u, v), y, PLANE.z(u, v), PLANE.r), F = HULL.front;
  P(0, 0).add(hull, loft([[F, 1.85, 0, 3.3], [F + 1.6, 1.8, 0, 3.2], [F + 2.3, 1.5, 0, 2.7], [F + 3.3, 1.2, 0, 2.2], [F + 4.1, 0.85, 0.15, 1.95], [F + 4.3, 0.5, 0.4, 1.6]])).add(glass, uvBox(0.9, 0.55, 3.0), F + 1.95, 2.6, 0, 0, 0, -0.5).add(hull, loft([[HULL.back - 3.5, 0.55, 3.1, 3.9], [HULL.back - 1.5, 1.1, 2.8, 3.9], [HULL.back, 1.7, 2.75, 3.35]])).add(grate, uvBox(2.65, 0.08, 3.1, 0.7), HULL.back - 1.3, 0.16, 0, 0, 0, 0.13);
  const w = RAMP_WING, LV = w.n * w.run, tilt = Math.atan2(w.rise, w.run), top = (v: number) => HULL.top - w.rise * (v / w.run + 0.5); P(w.u, HULL.half + LV / 2, top(LV / 2)).add(hull, uvBox(w.chord, 0.3, LV / Math.cos(tilt), 0.4), 0, -0.16, 0, tilt).add(yellow, uvBox(0.1, 0.02, LV / Math.cos(tilt)), -w.chord / 2 + 0.2, 0, 0, tilt); const V0 = 2 * w.run;
  P(w.u, HULL.half).add(char, cut([[V0, 0], [LV, 0], [LV, top(LV) - 0.1], [V0, top(V0) - 0.15]], w.chord - 0.04), 0, 0, 0, 0, -PI / 2);
  P(-3.4, HULL.half + 0.8, 1.5).add(dark, cyl(0.09, 0.11, 1.5, 10), 0, 0.1, 0.4, PI / 2).add(dark, cyl(0.05, 0.05, 1.6, 8), 0.45, 0.05, 0.4, PI / 2);
  for (let i = 0; i < 26; i++) { const u = -8 + r() * 14, q = r() < 0.5 ? 1 : -1; P(u, q * (2 + r() * 2.4), 0.03).add(i % 2 ? hull : char, uvBox(0.2 + r() * 0.5, 0.03, 0.15 + r() * 0.4), 0, 0, 0, r() * 0.2, r() * 3); }
  // shop signs, tower cab, stand lamps
  b.add(sign('JALAL’S AUTO', '#1d2b3a', '#f0c23a', 512, 160, 0, font), pane(3.4, 1.05), -21.4, 4.15, -8.02).add(dark, uvBox(3.6, 1.2, 0.1), -21.4, 4.15, -8.09).add(sign('MELTDOWN BURGERS|OPEN UNTIL FURTHER NOTICE', '#e0b21c', '#8c2318', 512, 160, 0.35, font), pane(4.2, 1.3), -6.6, 4.3, -12.12).add(dark, uvBox(4.4, 1.45, 0.12), -6.6, 4.3, -12.2).add(sign('RACE CONTROL', '#22282a', '#d8d4c6', 512, 160, 0, font), pane(3, 0.9), 2.5, 7, -12.2);
  for (const Y of [6.4, 8]) b.add(glass, uvBox(5.4, 0.9, 5.7), 2.5, Y + (Y > 7 ? 0.5 : 0), -15.15); b.add(steel, uvBox(7.4, 0.3, 6.8), 2.5, 9.7, -15.15).add(glass, uvBox(7, 1.9, 6.4), 2.5, 10.9, -15.15).add(white, uvBox(7.6, 0.4, 7), 2.5, 12.9, -15.15); for (const x of [0.6, 2.5, 4.4]) b.add(steel, cyl(0.03, 0.04, 3, 5), x, 14.4, -15); b.add(glow('#ff5a3a', 2.4), uvBox(0.18, 0.18, 0.18), 2.5, 15.9, -15);
  for (const [x, z] of [[-21.4, -11.7], [-6.6, -15], [2.5, -15]]) b.add(warmLamp, uvBox(1.4, 0.05, 0.16), x, x < -20 ? 3.62 : x < 0 ? 3.44 : 2.74, z); b.add(cold, uvBox(1.4, 0.05, 0.16), 2.5, 5.72, -15);

  // edges and the city behind them
  const X = HX - 0.05, Z = HZ - 0.05; fences(scene, b, [[-X, Z, -X, -Z], [-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z]]);
  for (const q of [-1, 1]) { b.add(concrete, uvBox(0.35, 0.9, HZ * 2, 0.4), q * (HX + 0.12), 0.45, 0).add(concrete, uvBox(HX * 2, 0.9, 0.35, 0.4), 0, 0.45, q * (HZ + 0.12)); for (let i = 0; i < 6; i++) b.add(AD[(i * 5 + (q > 0 ? 2 : 0)) % 6], pane(5, 1.4), q * (-21 + i * 8.4), 1.75, q * (HZ + 0.02) - q * 0.12, 0, q > 0 ? PI : 0); for (let i = 0; i < 3; i++) b.add(AD[(i * 2 + 3) % 6], pane(5, 1.4), q * (HX - 0.1), 1.75, -9 + i * 9.5, 0, -q * PI * 0.5); }
  const city = [poly('#5c6264', 0.9), poly('#6e6a62', 0.9), poly('#4b5256', 0.9)], lit = glow('#ffcf90', 0.9), litCold = glow(COLD, 0.9);
  for (let i = 0; i < 34; i++) { const s = i % 4, o = -44 + ((i / 4) | 0) * 10.5 + r() * 3, d = 34 + r() * 9, x = s < 2 ? o : s === 2 ? -d - 6 : d + 6, z = s === 0 ? -d : s === 1 ? d : o * 0.8, w = 6 + r() * 5, h = 8 + r() * 19; far.add(city[i % 3], uvBox(w, h, w, 0.2), x, h / 2, z); for (let k = 2.5; k < h - 1; k += 2.6) far.add(glass, uvBox(w + 0.06, 1.1, w * 0.8), x, k, z).add(glass, uvBox(w * 0.8, 1.1, w + 0.06), x, k, z); if (r() < 0.7) far.add(r() < 0.5 ? lit : litCold, uvBox(w * 0.3, 0.9, w + 0.1), x, 2.5 + 2.6 * Math.floor(r() * (h / 3.2)), z); }
  b.build(scene); far.build(scene, false);

  // timing boards, still counting laps
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const face = new T.MeshBasicMaterial({ map: tex }); let lap = -1;
  const count = (t: number) => { const n = 41877 + Math.floor(t / 7); if (n === lap) return; lap = n; g.fillStyle = '#080b0c'; g.fillRect(0, 0, 512, 160); g.textBaseline = 'middle'; g.font = '700 74px "Saira Condensed"'; g.fillStyle = '#ffb347'; g.fillText(`LAP ${n} / 58`, 22, 52, 468); g.font = '500 40px "Saira Condensed"'; g.fillStyle = '#d8d4c6'; g.fillText('P1  NO DRIVER    P2  NO DRIVER', 22, 122, 468); tex.needsUpdate = true; }; count(0);
  const boards = new Batch(); boards.add(face, pane(4.6, 1.44), -8, 5.2, HZ + 0.2, 0, PI).add(face, pane(4.6, 1.44), 12, 5.2, -HZ - 0.2).add(face, pane(4.6, 1.44), HX + 0.2, 5.2, 2, 0, -PI / 2); boards.build(scene, false);

  // fire and smoke at the burning engine
  const fires = [[9.8, 2, -6.4], [10.3, 1.7, -6.1], [12.2, 0.9, -7], [3.4, 0.9, 5.9]].map(([x, y, z]) => { const m = new T.Sprite(new T.SpriteMaterial({ map: puff('fire'), color: new T.Color('#ff8a2a').multiplyScalar(2.2), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); m.position.set(x, y + 0.3, z); scene.add(m); return m; });
  const smoke = Array.from({ length: 7 }, (_, i) => { const m = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), color: '#1d1c1b', transparent: true, depthWrite: false, opacity: 0.5 })); m.userData.o = i / 7; scene.add(m); return m; });
  const lamp = new T.PointLight('#ff7a2a', 26, 11, 1.8); lamp.position.set(10, 2.9, -5.6); scene.add(lamp); const gun = new T.PointLight(COLD, 9, 7, 1.8); gun.position.set(PLANE.x(-3.6, 0), 2.3, PLANE.z(-3.6, 0)); scene.add(gun);
  sun(scene, [-32, 40, 24], HX, HZ, '#ffe0b8', Q.shadow ? 2.5 : 3.4, ['#c3ced6', '#5e5a52', 1.45]);
  return { update: (t: number) => { count(t); fires.forEach((f, i) => { const k = 1 + Math.sin(t * 9 + i * 2) * 0.18 + Math.sin(t * 23 + i) * 0.1; f.scale.set(0.9 * k, 1.5 * k, 1); }); lamp.intensity = 26 + Math.sin(t * 11) * 4 + Math.sin(t * 27) * 3; for (const m of smoke) { const a = (t * 0.11 + m.userData.o) % 1; m.position.set(9.8 + a * 3.4, 2.2 + a * 9, -6.4 - a * 1.5); m.scale.setScalar(1.2 + a * 5); m.material.opacity = 0.55 * Math.min(1, a * 6) * (1 - a); m.material.rotation = a * 1.4 + m.userData.o * 6; } } };
}
const wallSeat = poly('#27587a', 0.6), seat2 = poly('#a3281f', 0.6);
