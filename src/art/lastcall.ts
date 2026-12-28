// What Last Call looks like: a station yard in the last normal town on a sunny day, a bar one side of it and a pizzeria the other, and the first new things being put in.
// Sky and light here; the town round the yard in lastcall_town.ts, both rail cars and the turntable in lastcall_train.ts, the two rooms in lastcall_rooms.ts, shared surfaces and signs in lastcall_bits.ts.
import * as T from 'three';
import { Batch, Q, noise, ss, uvBox } from './materials.js';
import { K } from './kit_out';
import { skyDome } from './mujin_sky';
import { LASTCALL } from '../sim/maps';
import { TRAINED, train } from './lastcall_train';
import { TOWNED, town } from './lastcall_town';
import { ROOMED, rooms } from './lastcall_rooms';

const SUN = new T.Vector3(-27, 62, 24), KNOWN = new Set(['edge', ...TRAINED, ...TOWNED, ...ROOMED]);
/** clear blue with a few fat summer clouds */
function skyPicture(): T.CanvasTexture {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 3, 6, 57), f = noise(256, 11, 5, 23), s = SUN.clone().normalize(), g = (a: Float32Array, u: number, v: number) => a[(((v % 256) + 256) % 256 | 0) * 256 + (((u % 256) + 256) % 256 | 0)], top = [58, 118, 186], mid = [120, 172, 214], low = [206, 222, 226];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * Math.PI, sy = Math.sin((0.5 - j / h) * Math.PI), el = Math.max(0, sy), k0 = Math.sqrt(1 - Math.min(1, el) ** 2), X = -Math.cos(th) * k0, Z = Math.sin(th) * k0, d = Math.max(0, X * s.x + sy * s.y + Z * s.z), k = 34 / (el + 0.22), q = g(n, X * k + 40, Z * k + 90) * 0.72 + g(f, X * k * 1.7, Z * k * 1.7) * 0.32, cl = ss(0.56, 0.68, q) * ss(0.05, 0.2, el), sh = ss(0.6, 0.86, q) * 0.22, a = ss(0, 0.26, el), e = ss(0.18, 0.85, el), o = (j * w + i) * 4; for (let t = 0; t < 3; t++) { const b = (low[t] * (1 - a) + mid[t] * a) * (1 - e) + top[t] * e; im.data[o + t] = b * (1 - cl) + [250, 248, 243][t] * (1 - sh) * cl + d ** 500 * 200 + d ** 12 * [30, 26, 18][t]; } im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}
export function lastcall(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#b9d3e0'); s.fog = new T.FogExp2('#c4d8e2', 0.0026); s.add(skyDome(skyPicture()));
  town(b); train(b); rooms(b);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of LASTCALL.solids) if (!KNOWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s);
  s.add(new T.HemisphereLight('#d3e4f4', '#b89f7c', low ? 2.2 : 1.7)); const l = new T.DirectionalLight('#fff0d2', Q.shadow ? 4.4 : 2.6); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 5, far: 130 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  // four lamps that matter: two over the bar, one in Bella's kitchen and one over her tables. The day outside does the rest
  for (const [c, k, d, x, y, z] of [['#ffc98c', 16, 13, 17, 2.6, -10.6], ['#ffb069', 15, 12, -16.6, 2.3, 6.5], ['#ffd29a', 13, 12, 19, 2.3, 0.6], ['#ffd6a0', 12, 12, -17, 2.4, 11.8]].slice(0, low ? 2 : 4) as [string, number, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.4); p.position.set(x, y, z); s.add(p); }
  return { moving: [] as T.Object3D[], tick(_dt: number) {} };
}
