// What Dockyard Grid looks like: a port that runs itself, in the last blue hour before sunrise, just after rain. Ground, light and the containers here;
// shared pieces in dockyard_bits.ts, machines in dockyard_gear.ts, port control and the site office in dockyard_house.ts, quay, ship, sky and everything beyond in dockyard_ship.ts.
import * as T from 'three';
import { Batch, Q } from './materials.js';
import * as I from './kit_in';
import * as X from './kit_out';
import { DOCKYARD } from '../sim/dockyard';
import { CL, HX, HZ, LEGS, QUAY } from '../sim/map_dockyard';
import { HP, K, PI, apron, crateBox, fine, rng, uvBox, word, words, type B } from './dockyard_bits';
import { all, bridge, decks, furniture, straddle, welded, yardCrane } from './dockyard_gear';
import { cabin, office } from './dockyard_house';
import { beyond, quay, ship, skyPicture, wet } from './dockyard_ship';
import { puddle, skyDome } from './mujin_sky';

const DRAWN = new Set(['edge', 'box', 'tunnel', 'tunnel-part', 'tw', 'agv', 'cage', 'pack', 'charger', 'reel', 'kiosk', 'barrier', 'straddle', 'crane-leg', 'crane-post', 'deck', 'leg', 'stair', 'rail', 'panel', 'cabwall', 'cabroof', 'console', 'offwall', 'offroof', 'offdesk', 'rack']);
/** the containers in play. Same colours, numbers and doors every time */
function boxes(b: B) {
  const r = rng(12); for (const q of [...all('box'), ...all('tunnel')]) { const [brand, , what] = q.label!.split(' '), X0 = q.w > q.d, flip = r() < 0.5 ? PI : 0, base = q.b && q.kind === 'box' ? q.b : 0; if (what === 'hung') continue; crateBox(b, q.x, base, q.z, (q.r ?? 0) + (X0 ? HP : 0) + flip, X0 ? q.w : q.d, q.color!, brand, { open: q.kind === 'tunnel', reefer: what === 'reefer' ? 1 + Math.floor(r() * 3) : 0 }); if (!base) X.shade(b, q.x, 0, q.z, q.r ?? 0, q.w, q.d); }
}
function ground(b: B, s: T.Scene, pool: T.ShaderMaterial) {
  const y = K.yellow(), w = K.white(), r = rng(64), con = X.slabs('#6f716d'), solid = (x: number, z: number, R: number) => DOCKYARD.solids.some((q) => (q.b ?? 0) < 0.4 && q.kind !== 'edge' && Math.hypot(q.x - x, q.z - z) < R + Math.min(q.w, q.d) * 0.5);
  I.level(b, apron(), -95, -95, 72, 27.1, 0, 1 / 6); I.level(b, con, -95, 25.1, 72, 27.1, 0.006, 1 / 4); for (const x of [-16, 16]) I.level(b, con, x - 0.9, -95, x + 0.9, 25.1, 0.004, 1 / 4);
  const line = (x0: number, z0: number, x1: number, z1: number, m = w, t = 0.12, gap = 0) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = gap ? Math.floor(L / (gap * 2)) : 1, l = gap || L; for (let i = 0; i < n; i++) { const t0 = gap ? (i * 2 + 0.5) * gap / L : 0.5; b.add(m, uvBox(t, 0.006, l), x0 + (x1 - x0) * t0, 0.011, z0 + (z1 - z0) * t0, 0, a); } };
  // three guide lanes along the yard, dashed, with transponders set in the middle; crossings at each end of the grid
  for (const [z, name] of [[-13.6, 'A'], [7.2, 'B'], [21.6, 'C']] as const) { for (const e of [-1.7, 1.7]) line(-HX, z + e, HX, z + e, w, 0.12, 1.5); for (let x = -28; x < 29; x += 2) b.add(K.steel(), uvBox(0.12, 0.012, 0.12), x, 0.01, z); if (name !== 'C') for (const [x, a] of [[-20.2, HP], [6.4, -HP], [21.4, -HP]]) b.add(words(), word(name + (x < 0 ? '1' : '2'), 4.4), x, 0.014, z, -HP, a); }
  for (const x of [-20.6, 20.6]) for (const e of [-1.5, 1.5]) line(x + e, -25, x + e, 24.5, y, 0.1, 1.2); for (const [t, x, z, a, W] of [['C1', -20.4, 22.6, HP, 4], ['C2', 3.4, 22, HP, 4], ['STOP', -20.6, 6.9, 0, 3], ['STOP', 20.6, -8, PI, 3], ['NO PERSONS', 0.2, 6.9, 0, 5], ['12', -9.6, -4.6, 0, 3.4], ['14', 6, -4.8, 0, 3.4], ['WAIT HERE', 15, 6.6, HP, 3.6], ['QUAY', -9, 26.1, 0, 5], ['BERTH 7', 9.5, 26.1, 0, 6], ['AUTO LANE', -1, -21.8, HP, 4], ['CHARGE', -27.4, -18.6, 0, 3], ['CHARGE', 27.4, 18.4, PI, 3]] as [string, number, number, number, number][]) b.add(words(), word(t, W), x, 0.0145, z, -HP, a);
  // keep-out hatching round the crane's feet, and boxes painted where boxes stand
  for (const [x, z] of LEGS) { for (let i = 0; i < 7; i++) b.add(y, uvBox(0.14, 0.006, 1.9), x - 1.8 + i * 0.6, 0.009, z, 0, 0.7); for (const e of [-1, 1]) { line(x - 2.2, z + e * 0.95, x + 2.2, z + e * 0.95, y, 0.1); line(x + e * 2.2, z - 0.95, x + e * 2.2, z + 0.95, y, 0.1); } }
  for (const q of all('box')) if (!q.b && q.d < 7) { const c = Math.cos(q.r ?? 0), s2 = Math.sin(q.r ?? 0); for (const e of [-1, 1]) for (const f of [-1, 1]) { const lx = e * 1.45, lz = f * (CL / 2 + 0.2); b.add(w, uvBox(0.5, 0.006, 0.09), q.x + (lx - e * 0.2) * c + lz * s2, 0.012, q.z - (lx - e * 0.2) * s2 + lz * c, 0, q.r).add(w, uvBox(0.09, 0.006, 0.6), q.x + lx * c + (lz - f * 0.25) * s2, 0.012, q.z - lx * s2 + (lz - f * 0.25) * c, 0, q.r); } }
  // drains, covers, joints, tyre polish, what gets dropped
  for (const z of [-10.4, 3.9, 16.4]) { b.add(K.dark(), uvBox(56, 0.012, 0.3), 0, 0.004, z); for (let i = 0; i < 28; i++) b.add(X.treads(), uvBox(1.9, 0.014, 0.24, 1), -27 + i * 2, 0.006, z); } for (const [x, z] of [[-9, 6.6], [14.6, -11.6], [-20.4, 1.4], [6.8, 20.8], [0.4, -13.8]]) b.add(K.steel(), I.turned([[0, 0.014], [0.36, 0.014], [0.4, 0.004]], 18), x, 0, z).add(K.dark(), uvBox(0.5, 0.004, 0.04), x, 0.015, z);
  for (let i = 0; i < (fine() ? 60 : 24); i++) X.stain(b, (r() - 0.5) * 58, 0, (r() - 0.5) * 52, r() * 6, 1 + r() * 3, 0.6 + r() * 1.4); X.debris(b, 0, 0, 28, fine() ? 130 : 30, [K.concrete()], 0, 0.035); if (fine()) X.litter(b, 0, 2, 25, 26); I.cable(b, [[-24.4, 0.02, -25.9], [-25.2, 0.02, -24.8], [-26.1, 0.3, -23.8]], 0.035, K.rubber()); I.cable(b, [[24.6, 0.02, 25.8], [25.4, 0.02, 24.8], [26.1, 0.3, 23.6]], 0.035, K.rubber());
  const P = new Batch(); let n = 0; for (let i = 0; i < 400 && n < (fine() ? 58 : 30); i++) { const x = (r() - 0.5) * 57, z = -26 + r() * 51, R = 0.6 + r() * r() * 2.4; if (solid(x, z, R * 0.75)) continue; n++; P.add(pool, puddle(R, r() * 9), x, 0.0165 + (i % 7) * 0.0004, z, 0, r() * 6); } P.build(s, false);
  // light lying on the wet: under the crane's strips, by the office, along the quay
  const pad = (c: string, k: number, x: number, z: number, W: number, D: number) => I.lay(b, I.shine(c, k), I.LIGHT.pool, x, z, W, D, 0, 0.024); for (const [x, z] of LEGS) pad('#dbe8ff', 0.16, x, z - Math.sign(z) * 1.6, 6, 6); pad('#ffb765', 0.3, -17.3, 0.4, 6, 8); pad('#ffb765', 0.3, 1.2, -17.8, 11, 6); pad('#ffb765', 0.3, -18, 21.6, 5, 5); pad('#ffb765', 0.3, -7, 23.6, 5, 5); for (let i = 0; i < 6; i++) pad('#ffb765', 0.3, -24 + i * 9.6, 26.4, 5, 3); pad('#dbe8ff', 0.16, 13.8, 22.5, 11, 5); pad('#ffb765', 0.3, -5.4, 24.6, 4, 3);
}
export function dockyard(s: T.Scene) {
  const b = new Batch(), far = new Batch(), low = !(Q.level > 0), sky = skyPicture(), sea = wet(sky, '#05090d', 0.03, false), pool = wet(sky, '#0a0d10', 0.004, true); s.background = new T.Color('#4a6080'); s.fog = new T.FogExp2('#5a7090', 0.0042); s.add(skyDome(sky));
  ground(b, s, pool); boxes(b); decks(b); yardCrane(b); straddle(b); furniture(b); welded(b); cabin(b); office(b); quay(b, s, sea); ship(b, far); beyond(b, far);
  X.courierBox(b, -20.55, 0, -9.95, 0.5, 'THE STACK');
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of DOCKYARD.solids) if (!DRAWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - (q.b ?? 0), q.d, 0.4), q.x, (q.h + (q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false); const span = new T.Group(), g = new Batch(); bridge(g); g.build(span); s.add(span);
  s.add(new T.HemisphereLight('#8aa8d8', '#5d5548', low ? 2.6 : 2.1)); const l = new T.DirectionalLight('#ffe3bd', Q.shadow ? 3.3 : 2.1); l.position.set(-34, 50, -40); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -42, right: 42, top: 36, bottom: -34, near: 8, far: 130 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  const L: [string, number, number, number, number, number][] = [['#ffb765', 26, 14, -17.3, 5, 0.6], ['#dfeaff', 5, 8, 1.2, 4.7, -17.2], ['#e8eadf', 5.5, 8, -12.5, 1.9, 23], ['#dbe8ff', 22, 13, 13.8, 3.3, 22.5], ['#ffb765', 9, 7, 1.2, 1.5, -17.4]]; for (const [c, k, d, x, y, z] of low ? L.slice(0, 3) : L) { const p = new T.PointLight(c, k, d, 1.4); p.position.set(x, y, z); s.add(p); }
  let t = 0; return { moving: [span] as T.Object3D[], tick(dt: number) { t += dt; span.position.x = Math.sin(t * 0.045) * 11; sea.uniforms.time.value = pool.uniforms.time.value = t; } };
}
void HZ; void QUAY; void PI;
