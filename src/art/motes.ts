// Drifting motes of light around anyone wearing a machine-mind skin. High and Ultra only: lower settings never build them, so they cost nothing there.
import * as T from 'three';

const MAXW = 12;
let dotTex: T.DataTexture | null = null;
const dot = () => { if (dotTex) return dotTex; const n = 16, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 7.5, y - 7.5) / 7.5, a = Math.max(0, 1 - r) ** 2 * 255, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a; } dotTex = new T.DataTexture(d, n, n); dotTex.needsUpdate = true; return dotTex; };
const hash = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export class Motes {
  readonly points: T.Points; private pos: Float32Array; private col: Float32Array; private n = 0; private c = new T.Color();
  constructor(readonly each: number) {
    const g = new T.BufferGeometry(), N = MAXW * each; this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 3);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const m = new T.PointsMaterial({ size: 0.06, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true });
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 2; g.setDrawRange(0, 0);
  }
  begin() { this.n = 0; }
  /** one wearer: motes rise and circle around the body between `feet` and `head`, in `colour` */
  add(feet: T.Vector3, head: T.Vector3, colour: string, seed: number) {
    if (this.n >= MAXW * this.each) return; const t = performance.now() / 1000; this.c.set(colour || '#9fdcff');
    const h = head.y - feet.y + 0.25;
    for (let k = 0; k < this.each; k++) {
      const s = seed * 31 + k * 7.3, a = hash(s) * 6.283 + t * (0.25 + hash(s + 1) * 0.5) * (hash(s + 5) < 0.5 ? -1 : 1), r = 0.28 + hash(s + 2) * 0.32, f = (t * (0.08 + hash(s + 3) * 0.12) + hash(s + 4)) % 1, glow = Math.sin(f * Math.PI) * (0.55 + 0.45 * Math.sin(t * 3 + s)), i = this.n * 3;
      this.pos[i] = feet.x + Math.cos(a) * r; this.pos[i + 1] = feet.y + f * h; this.pos[i + 2] = feet.z + Math.sin(a) * r; this.col[i] = this.c.r * glow; this.col[i + 1] = this.c.g * glow; this.col[i + 2] = this.c.b * glow; this.n++;
    }
  }
  end() { const g = this.points.geometry; g.setDrawRange(0, this.n); if (this.n) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; } this.points.visible = this.n > 0; }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); (this.points.material as T.Material).dispose(); }
}
