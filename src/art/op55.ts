// What Operation 55 looks like: Fab 55, a chip plant on the coast, five years after a foreign army raided it and carried its machines away. A clear night with a high moon over the sea.
// Sky, sea and light here; the two fabs in op55_fabs.ts, everything outdoors in op55_yard.ts, shared surfaces and stencils in op55_bits.ts.
import * as T from 'three';
import { Batch, Q, noise, rng, ss, uvBox } from './materials.js';
import { K } from './kit_out';
import { skyDome, water } from './mujin_sky';
import { OP55 } from '../sim/maps';
import { FABBED, fabs } from './op55_fabs';
import { SEA, YARDED, yard } from './op55_yard';
import { DETAILED, detail, puddles } from './op55_detail';

const MOON = new T.Vector3(46, 44, 30), KNOWN = new Set(['edge', 'ceiling', ...FABBED, ...YARDED, ...DETAILED]);
/** deep blue overhead, stars, the moon and its halo over the sea, thin cloud it lights from behind, and the orange of a city low on the landward side */
function nightSky(): T.CanvasTexture {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 4, 6, 71), f = noise(256, 12, 5, 19), m = MOON.clone().normalize(), r = rng(55), g = (a: Float32Array, u: number, v: number) => a[(((v % 256) + 256) % 256 | 0) * 256 + (((u % 256) + 256) % 256 | 0)];
  const top = [6, 10, 22], mid = [16, 26, 48], low = [36, 48, 72], city = [92, 62, 44];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * Math.PI, sy = Math.sin((0.5 - j / h) * Math.PI), el = Math.max(0, sy), k0 = Math.sqrt(1 - Math.min(1, el) ** 2), X = -Math.cos(th) * k0, Z = Math.sin(th) * k0, d = Math.max(0, X * m.x + sy * m.y + Z * m.z), land = ss(0.1, -0.7, X * 0.7 + Z * 0.7) * ss(0.16, 0, el);
    const k = 26 / (el + 0.2), q = g(n, X * k + 30, Z * k + 70) * 0.7 + g(f, X * k * 1.8, Z * k * 1.8) * 0.35, cl = ss(0.58, 0.74, q) * ss(0.04, 0.22, el) * 0.7, o = (j * w + i) * 4;
    for (let t = 0; t < 3; t++) { const a = ss(0, 0.3, el), e = ss(0.2, 0.9, el), base = (low[t] * (1 - a) + mid[t] * a) * (1 - e) + top[t] * e, sky = base + land * (city[t] - base) * 0.6; im.data[o + t] = sky * (1 - cl) + [44, 52, 70][t] * cl + d ** 1400 * 250 + d ** 60 * [60, 70, 90][t] + d ** 8 * cl * [50, 56, 66][t]; } im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); for (let i = 0; i < 1600; i++) { const X = r() * w, Y = r() * r() * h * 0.46, s = r() < 0.06 ? 1.6 : 0.9; x.fillStyle = `rgba(230,236,255,${0.3 + r() * 0.6})`; x.fillRect(X, Y, s, s); }
  // the coast across the water, a few lights on it
  for (let i = 0; i < 80; i++) { const X = w * 0.58 + r() * w * 0.4, H = 2 + r() * r() * 10; x.fillStyle = '#0b1018'; x.fillRect(X, h / 2 - H, 6 + r() * 12, H + 4); if (r() < 0.5) { x.fillStyle = '#ffc27a'; x.fillRect(X + r() * 8, h / 2 - H * r(), 1.2, 1); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}
export function op55(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0), sky = nightSky(); s.background = new T.Color('#0d1524'); s.fog = new T.FogExp2('#111b2c', 0.0105); s.add(skyDome(sky));
  fabs(b); yard(b); detail(b);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of OP55.solids) if (!KNOWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s);
  // the sea: one still surface that looks up the same sky
  const sea = new T.Mesh(new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), water(sky, '#04080e', 0.9, 0.22, false)); sea.position.set(60, SEA, 60); sea.receiveShadow = false; s.add(sea); const wet = puddles(s, sky);
  // moonlight: cold and from the sea, enough to fight by, with the dark kept under the walls
  s.add(new T.HemisphereLight('#7d93bf', '#29282a', low ? 1.9 : 1.5)); const l = new T.DirectionalLight('#b4c8ff', Q.shadow ? 3 : 1.9); l.position.copy(MOON); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -44, right: 44, top: 36, bottom: -36, near: 5, far: 150 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  // four lamps that matter: the floodlight over the pad, the one by the gate, and the raiders' work lamps in each fab
  for (const [c, k, d, x, y, z] of [['#fff1d6', 34, 26, 21.4, 6.6, -12.4], ['#ffe2b8', 22, 16, -6.6, 2.2, -18.2], ['#ffd29a', 26, 22, -27.4, 6.4, -9.6], ['#ffe2b8', 18, 14, -9.4, 2.2, 7.4]].slice(0, low ? 2 : 4) as [string, number, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.4); p.position.set(x, y, z); s.add(p); }
  const mats = [sea, wet].map((m) => m.material as T.ShaderMaterial);
  return { moving: [sea, wet] as T.Object3D[], tick(dt: number) { for (const m of mats) m.uniforms.time.value += dt; } };
}
