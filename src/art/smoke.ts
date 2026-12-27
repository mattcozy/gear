// Smoke grenades: a few dozen big soft sprites placed where the rules say the smoke is, and as thick as the rules say it is, whatever the graphics setting.
import * as T from 'three';
import type { Space } from '../sim/solid';
import { PUFFS, puffAt, spreadAt, thickAt, thickHere, type Cloud } from '../sim/smoke';
import { FX } from '../sim/kit';

const MOST = PUFFS * (FX.smoke.clouds + 2), WALL = 2.6;
/** billows: a few octaves of soft noise that meets itself at the edges */
function billow(): T.DataTexture {
  const N = 128, out = new Uint8Array(N * N * 4), oct = [4, 8, 16, 32].map((n) => ({ n, v: Array.from({ length: n * n }, () => Math.random()) })), ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 0.5; for (const { n, v } of oct) { const u = (x / N) * n, w = (y / N) * n, i = Math.floor(u), j = Math.floor(w), k = ease(u - i), l = ease(w - j), at = (p: number, q: number) => v[(q % n) * n + (p % n)]; s += a * (1 - Math.abs(2 * ((at(i, j) * (1 - k) + at(i + 1, j) * k) * (1 - l) + (at(i, j + 1) * (1 - k) + at(i + 1, j + 1) * k) * l) - 1)); a /= 2; } const o = (y * N + x) * 4; out[o] = out[o + 1] = out[o + 2] = Math.min(255, s * 272); out[o + 3] = 255; }
  const t = new T.DataTexture(out, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const VERT = `attribute vec4 at; attribute vec4 how; varying vec2 vUv; varying vec4 vHow; varying float vHigh;
void main() { vUv = position.xy; vHow = how; vec4 c = viewMatrix * vec4(at.xyz, 1.0); c.xy += position.xy * at.w; vHigh = at.y + (viewMatrix[1].x * position.x + viewMatrix[1].y * position.y) * at.w - how.w; gl_Position = projectionMatrix * c; }`;
// 1-d2 is the same measure the rules add up, so where they add up to a wall this does too. The billows only eat at the rim and along the floor, and shade the middle
const FRAG = `uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying vec4 vHow; varying float vHigh;
void main() { float d2 = dot(vUv, vUv); if (d2 > 1.0) discard; float c = cos(vHow.y), s = sin(vHow.y); vec2 q = mat2(c, -s, s, c) * vUv; float n = texture2D(map, q * 0.24 + vHow.z).r, m = texture2D(map, q * 0.62 - vHow.zz * vec2(1.7, 1.1) + n * 0.12).r; float body = 1.0 - d2, rim = smoothstep(0.3, 0.95, d2);
  float a = (1.0 - exp(-4.2 * body * vHow.x * mix(1.0, clamp(n * 1.3 + m * 1.1 - 0.75, 0.06, 1.5), rim))) * smoothstep(-0.03, 0.05 + 0.4 * m * m, vHigh);
  float lit = 0.3 + 0.62 * n + 0.34 * (m - 0.5) + 0.075 * clamp(vHigh, 0.0, 3.8) + 0.13 * vUv.y;
  gl_FragColor = vec4(tint * lit, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
interface One { x: number; y: number; z: number; r: number; a: number; turn: number; seed: number; foot: number; far: number }
export class Smoke {
  readonly root = new T.Group(); private mesh: T.Mesh; private at = new Float32Array(MOST * 4); private how = new Float32Array(MOST * 4); private geo = new T.InstancedBufferGeometry(); private mat: T.ShaderMaterial; private list: One[] = [];
  /** the grey all round you once you are inside: nothing further off than an arm or two gets through it */
  private wall: T.Mesh; private wallMat: T.MeshBasicMaterial; private kept = new WeakMap<T.FogExp2, { d: number; c: T.Color }>(); private grey = new T.Color(); /** how deep in it your eyes are, 0 to 1 */ inside = 0;
  constructor() {
    this.geo.setIndex([0, 1, 2, 2, 1, 3]); this.geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); this.geo.setAttribute('at', new T.InstancedBufferAttribute(this.at, 4).setUsage(T.DynamicDrawUsage)); this.geo.setAttribute('how', new T.InstancedBufferAttribute(this.how, 4).setUsage(T.DynamicDrawUsage)); this.geo.instanceCount = 0;
    this.mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: billow() }, tint: { value: this.grey } }, transparent: true, depthWrite: false }); this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
    this.wallMat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.BackSide, fog: false }); this.wall = new T.Mesh(new T.SphereGeometry(WALL, 20, 14), this.wallMat); this.wall.frustumCulled = false; this.wall.renderOrder = 5; this.wall.visible = false; this.root.add(this.mesh, this.wall);
  }
  /** seen once before the match, so nothing has to be built when the first one pops */
  parade(on: boolean, cam: T.Camera) { this.mesh.visible = this.wall.visible = on; if (on) { this.at.set([cam.position.x, cam.position.y, cam.position.z - 2, 0.5]); this.how.set([1, 0, 0, 0]); this.send(1); this.wall.position.copy(cam.position); } else this.geo.instanceCount = 0; }
  private send(n: number) { this.geo.instanceCount = n; for (const k of ['at', 'how']) { const a = this.geo.getAttribute(k) as T.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  /** the map's own fog, back as it was */
  clear(fog: T.Fog | T.FogExp2 | null) { this.inside = 0; this.mesh.visible = this.wall.visible = false; this.thicken(fog); }
  private thicken(fog: T.Fog | T.FogExp2 | null) { if (!(fog instanceof T.FogExp2)) return; let k = this.kept.get(fog); if (!k) { if (!this.inside) return; this.kept.set(fog, (k = { d: fog.density, c: fog.color.clone() })); } const v = this.inside; fog.density = k.d + (0.62 - k.d) * v * v; fog.color.copy(k.c).lerp(this.grey, Math.min(1, v * 4)); }
  update(clouds: readonly Cloud[], cam: T.PerspectiveCamera, space: Space, fog: T.Fog | T.FogExp2 | null) {
    if (!clouds.length && !this.inside) { if (this.mesh.visible) this.clear(fog); return; }
    // grey, in this map's own light: the haze it already has says how bright and how warm that is
    const air = fog instanceof T.FogExp2 ? this.kept.get(fog)?.c ?? fog.color : null; this.grey.set('#8b8e8f'); if (air) { const l = air.r * 0.3 + air.g * 0.59 + air.b * 0.11; this.grey.lerp(air, 0.3).multiplyScalar(0.42 + Math.min(1, l * 1.7) * 0.58); }
    const p = cam.position, was = this.inside; this.inside = clouds.length ? Math.min(1, thickHere(space, clouds, p)) : 0; if (was || this.inside) this.thicken(fog); this.wall.visible = this.inside > 0.01; this.wall.position.copy(p); this.wallMat.color.copy(this.grey).multiplyScalar(0.84); this.wallMat.opacity = 1 - Math.exp(-4.2 * this.inside * 0.95);
    const L = this.list; L.length = 0; for (const c of clouds) { const k = spreadAt(c.age), f = thickAt(c.age); c.puffs.forEach((o, i) => { const q = puffAt(c, o, k), far = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), near = Math.min(1, Math.max(0, (far - 0.35) / 0.6)); /* well inside, whatever is behind the grey costs nothing */ if (near <= 0 || (this.inside > 0.97 && far > WALL + 0.4)) return; L.push({ ...q, a: f * near, turn: i * 2.4 + c.id + c.age * (i % 2 ? 0.06 : -0.05), seed: ((i * 7 + c.id * 3) % 17) / 17 + c.age * 0.006, foot: c.y - 0.05, far }); }); }
    L.sort((a, b) => b.far - a.far); const n = Math.min(MOST, L.length); for (let i = 0; i < n; i++) { const o = L[L.length - n + i]; this.at.set([o.x, o.y, o.z, o.r], i * 4); this.how.set([o.a, o.turn, o.seed, o.foot], i * 4); } this.mesh.visible = n > 0; this.send(n);
  }
}
