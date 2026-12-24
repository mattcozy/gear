// What Mayday Raceway looks like: ground and circuit here, the plane in mayday_plane.ts, the places round it in mayday_places.ts. Solid things are drawn from the same list the collision uses.
import * as T from 'three';
import { Q, Batch, noise, paint, puff, rng } from './materials.js';
import { puddles } from './pieces.js';
import { K, bevel, slabs, tarmac } from './kit_out';
import { gunship } from './mayday_plane';
import { places } from './mayday_places';
import { buildings } from './mayday_walls';
import { MAYDAY, PLANE, TRACK, type Path } from '../sim/map_mayday';

const PI = Math.PI;
type B = InstanceType<typeof Batch>;
/** a ribbon on the ground along a track between `a` and `b` metres right of its middle. `h` lifts each edge; `every` paints one block in two that long */
export function ribbon(t: Path, a: number, b: number, s0: number, s1: number, o: { y?: number; ya?: number; yb?: number; s?: number; step?: number; block?: number; on?: number } = {}): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], n = Math.max(1, Math.round((s1 - s0) / (o.block ?? o.step ?? 0.8))), d = (s1 - s0) / n, ya = o.ya ?? o.y ?? 0.01, yb = o.yb ?? o.y ?? 0.01, k = o.s ?? 1 / 3, P = (v: number, w: number, y: number) => { const [x, z, dx, dz] = t.at(v); return [x - dz * w, y, z + dx * w]; };
  for (let i = 0; i < n; i++) { if (o.block && i % 2 !== (o.on ?? 0)) continue; const u = s0 + i * d, v = u + d, q = [P(u, a, ya), P(u, b, yb), P(v, b, yb), P(v, a, ya)], w = [[u, a], [u, b], [v, b], [v, a]]; for (const j of [0, 1, 2, 0, 2, 3]) { p.push(...q[j]); uv.push(w[j][0] * k, w[j][1] * k); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** rubber laid down in long streaks, thickest on the racing line */
const skid = () => { const n = 256, a = noise(n, 6, 5, 33), b = noise(n, 40, 2, 5); const m = paint(((x: CanvasRenderingContext2D) => { const im = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, e = Math.min(1, Math.min(j, n - 1 - j) / 60); im.data[k] = im.data[k + 1] = im.data[k + 2] = 12; im.data[k + 3] = e * Math.max(0, a[((j * 7) % n) * n + ((i / 5) | 0)] * 1.7 - 0.5) * (0.6 + b[j * n + i] * 0.6) * 170; } x.putImageData(im, 0, 0); }) as never, n, n, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.7 } as never) as T.MeshStandardMaterial; m.map!.wrapS = T.RepeatWrapping; return m; };

/** heavy broken cloud after rain, seen in proper perspective: a pale strip along the horizon and a warm gap low in the south-west where the sun is */
function sky(): T.Mesh {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 4, 6, 71), f = noise(256, 9, 5, 19), at = (g: Float32Array, u: number, v: number) => { const i = ((u % 256) + 256) % 256, j = ((v % 256) + 256) % 256, a = i | 0, b = j | 0, p = i - a, q = j - b, A = (a + 1) % 256, B = (b + 1) % 256; return (g[b * 256 + a] * (1 - p) + g[b * 256 + A] * p) * (1 - q) + (g[B * 256 + a] * (1 - p) + g[B * 256 + A] * p) * q; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * PI, el = Math.max(0.012, Math.sin((0.5 - j / h) * PI)), X = -Math.cos(th) * Math.sqrt(1 - Math.min(1, el) ** 2), Z = Math.sin(th) * Math.sqrt(1 - Math.min(1, el) ** 2), k = 34 / (el + 0.16), a = at(n, X * k + 40, Z * k + 90) * 0.65 + at(f, X * k * 2.2, Z * k * 2.2) * 0.35, under = Math.min(1, Math.max(0, (a - 0.36) * 3.6)), low = Math.exp(-el * 7), sun = Math.exp(-(((X + 0.8) ** 2 + (Z - 0.6) ** 2) * 3.4 + (el - 0.2) ** 2 * 9)), o = (j * w + i) * 4, g = 176 - under * 74 + low * 14; im.data[o] = g * 0.97 + sun * 62 * (1.1 - under * 0.6); im.data[o + 1] = g + sun * 38 * (1.1 - under * 0.6); im.data[o + 2] = g * 1.045 + sun * 4 - low * 5; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; const m = new T.Mesh(new T.SphereGeometry(180, 40, 20), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; m.frustumCulled = false; return m;
}

function circuit(b: B, r: () => number) {
  const road = tarmac('#414345'), old = tarmac('#5f5e5a'), yard = slabs('#77756d'), white = K.kerbWhite(), red = K.kerbRed(), rubber = skid(), { main, west, east } = TRACK;
  const sheet = (w: number, d: number, x: number, z: number, m: T.Material, y: number, s: number) => { const g = new T.PlaneGeometry(w, d).rotateX(-PI / 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - 0.5) * w * s + x * s, (u.getY(i) - 0.5) * d * s - z * s); b.add(m, g, x, y, z); };
  sheet(260, 240, 0, 0, old, 0, 1 / 3); sheet(17, 34, -29.6, 12, yard, 0.006, 1 / 4); sheet(12, 9.6, -31.5, -2.2, yard, 0.0065, 1 / 4); sheet(24, 9.4, -0.6, -24.6, yard, 0.006, 1 / 4); sheet(9, 18, 35.8, -0.5, yard, 0.006, 1 / 4);
  for (const [t, y, a0, a1] of [[main, 0.014, 0, main.len], [west, 0.018, 0.5, west.len], [east, 0.02, 0, east.len - 1]] as [Path, number, number, number][]) {
    b.add(road, ribbon(t, -t.half, t.half, a0, a1, { y }));
    for (const q of [-1, 1]) b.add(white, ribbon(t, q * (t.half - 0.32), q * (t.half - 0.2), a0, a1, { y: y + 0.004 }).scale(1, 1, 1)); 
    for (const [c, w] of [[-0.95, 0.75], [0.85, 0.75]]) b.add(rubber, ribbon(t, c - w, c + w, a0, a1, { y: y + 0.006, s: 1 }).applyMatrix4(new T.Matrix4()));
  }
  // kerbs on the bends: a ramp up from the road and a drop behind, in worn red and white
  const kerb = (t: Path, q: 1 | -1, x0: number, z0: number, x1: number, z1: number) => { const s0 = t.near(x0, z0), s1 = t.near(x1, z1), e = t.half; for (const on of [0, 1]) for (const [a, w, ya, yb] of [[e, e + 0.62, 0.022, 0.085], [e + 0.62, e + 0.74, 0.085, 0.012]]) { const g = ribbon(t, q > 0 ? a : -w, q > 0 ? w : -a, s0, s1, { ya: q > 0 ? ya : yb, yb: q > 0 ? yb : ya, block: 0.95, on, s: 1 }); b.add(on ? white : red, g); } };
  kerb(main, -1, -30, -21, -8, -11); kerb(main, 1, -34, -21.6, -20, -20); kerb(main, 1, 12, 8, 33, 17); kerb(main, -1, 16, 11, 34, 17); kerb(main, 1, -9, -11.5, -3, -7); kerb(west, 1, -14.6, -13.4, -17.3, 8); kerb(west, -1, -17.2, 4, -13, 24); kerb(west, 1, -16.6, 13, -11, 27); kerb(east, 1, 16.4, -26, 25, -4); kerb(east, -1, 19, -16, 25.2, 5);
  // the grid by the plane's nose, and the finish line under the bridge
  const s0 = main.near(20, 13.5); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const s = s0 + 4 + i * 4 + (q > 0 ? 2 : 0); b.add(white, ribbon(main, q * 2 - 1, q * 2 + 1, s, s + 0.14, { y: 0.021 })).add(white, ribbon(main, q * 2 - 1, q * 2 - 0.88, s - 1.2, s, { y: 0.021 })).add(white, ribbon(main, q * 2 + 0.88, q * 2 + 1, s - 1.2, s, { y: 0.021 })); } for (let j = 0; j < 2; j++) for (let i = 0; i < 18; i++) b.add((i + j) % 2 ? white : K.rubber(), ribbon(main, -4.5 + i * 0.5, -4 + i * 0.5, s0 - 3 + j * 0.5, s0 - 2.5 + j * 0.5, { y: 0.021 }));
  // repairs: squares of newer and older road, each with a sealed edge
  const patchA = tarmac('#333537'), patchB = tarmac('#525252'); for (let i = 0; i < 26; i++) { const t = [main, main, west, east][i % 4], s = t.near(t === main ? -30 + r() * 66 : t === west ? -17 : 22, t === main ? 0 : -20 + r() * 44) + r() * 6, l = 1.2 + r() * 3.5, c = (r() - 0.5) * 6, w = 0.6 + r() * 1.1; b.add(K.rubber(), ribbon(t, c - w - 0.05, c + w + 0.05, s - 0.05, s + l + 0.05, { y: 0.0225 + i * 0.0001 })).add(i % 2 ? patchA : patchB, ribbon(t, c - w, c + w, s, s + l, { y: 0.0245 + i * 0.0001 })); }
  for (let i = 0; i < 9; i++) { const [x, z] = main.at(main.near(-26 + i * 7.4, -18 + i * 4.4)); b.add(K.dark(), bevel(0.5, 0.03, 0.7, 0.01), x + 4 * (i % 2 ? 1 : -1), 0.02, z + 3.6 * (i % 2 ? -1 : 1), 0, 0.7); }
}

export function mayday(scene: T.Scene) {
  const b = new Batch(), r = rng(51);
  scene.background = new T.Color('#8f9699'); scene.fog = new T.FogExp2('#8b9091', 0.0085); scene.add(sky());
  circuit(b, r); puddles(scene, b, Array.from({ length: 30 }, () => [(r() - 0.5) * 70, (r() - 0.5) * 54, 0.7 + r() * 1.9, r() * 9])); gunship(b); buildings(b); places(b);
  b.build(scene);
  void puff; void PLANE; void MAYDAY;
  // light: a low break in the cloud from the south-west, cool sky everywhere else
  scene.add(new T.HemisphereLight('#aebcc8', '#5a564e', 1.5)); const l = new T.DirectionalLight('#ffd9ae', Q.shadow ? 3.1 : 2.2); l.position.set(-46, 44, 34); scene.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -47, right: 47, top: 40, bottom: -40, near: 10, far: 135 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; }
  return { update: (_t: number) => {} };
}
