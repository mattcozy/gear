// What Augments put on your screen: lines in the air, outlines through walls, and light at the edges. One shape, one draw call, made up front.
import * as T from 'three';
import type { Sensed } from '../sim/augments';
import type { Vec3 } from '../sim/solid';

const TRACES = 6, BOXES = 12, QUADS = TRACES + BOXES * 24 + 208, OUT = 1.2, AMBER = new T.Color('#ffd28a'), FOE = new T.Color('#ff7a45');
const a = new T.Vector3(), b = new T.Vector3(), side = new T.Vector3(), p0 = new T.Vector3(), p1 = new T.Vector3();
export class Senses {
  private at = new Float32Array(QUADS * 12); private ink = new Float32Array(QUADS * 16); private mesh: T.Mesh; private n = 0;
  private traces = Array.from({ length: TRACES }, () => ({ from: { x: 0, y: 0, z: 0 } as Vec3, to: { x: 0, y: 0, z: 0 } as Vec3, left: 0, all: 1 })); private next = 0;
  private edges: HTMLElement[]; private lit = [0, 0, 0]; private calm: HTMLElement; private rush: HTMLElement; private had = ['', '', '', '', ''];
  constructor(stage: T.Object3D, root: HTMLElement) {
    const g = new T.BufferGeometry(), index: number[] = []; for (let i = 0; i < QUADS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(index); g.setAttribute('position', new T.BufferAttribute(this.at, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.ink, 4).setUsage(T.DynamicDrawUsage));
    this.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8; stage.add(this.mesh);
    const lay = (css: string) => { const e = document.createElement('div'); e.style.cssText = `position:absolute;pointer-events:none;opacity:0;${css}`; root.prepend(e); return e; }, soft = 'rgba(255,170,96,.85),rgba(255,140,70,.28) 38%,transparent 72%';
    this.edges = [lay(`left:0;top:18%;bottom:18%;width:11vmin;background:radial-gradient(100% 50% at 0 50%,${soft})`), lay(`right:0;top:18%;bottom:18%;width:11vmin;background:radial-gradient(100% 50% at 100% 50%,${soft})`), lay(`bottom:0;left:24%;right:24%;height:11vmin;background:radial-gradient(50% 100% at 50% 100%,${soft})`)];
    this.calm = lay('inset:0;background:radial-gradient(75% 75% at 50% 50%,transparent 55%,rgba(8,16,22,.7))'); this.rush = lay('inset:0;background:radial-gradient(72% 72% at 50% 50%,transparent 62%,rgba(196,96,40,.42))');
  }
  trace(from: Vec3, to: Vec3, seconds: number) { const t = this.traces[(this.next = (this.next + 1) % TRACES)]; Object.assign(t, { from: { ...from }, to: { ...to }, left: seconds, all: seconds }); }
  /** 0 left, 1 right, 2 behind */
  pulse(edge: number) { if (this.lit[edge] !== undefined) this.lit[edge] = 1; }
  clear() { for (const t of this.traces) t.left = 0; this.lit = [0, 0, 0]; this.mesh.visible = false; this.edges.forEach((e, i) => this.show(i, e, 0)); this.show(3, this.calm, 0); this.show(4, this.rush, 0); }
  /** show everything once, behind the loading picture */
  parade(on: boolean) { this.mesh.visible = on; this.mesh.geometry.setDrawRange(0, on ? 6 : 0); }
  private show(i: number, e: HTMLElement, v: number) { const s = v.toFixed(2); if (s !== this.had[i]) e.style.opacity = this.had[i] = s; }
  /** a line, drawn just past your hands so the gun stays in front of it and walls don't hide it */
  private line(cam: T.PerspectiveCamera, from: Vec3, to: Vec3, wide: number, c: T.Color, near: number, far: number) {
    if (this.n >= QUADS) return; p0.set(from.x, from.y, from.z).sub(cam.position); p1.set(to.x, to.y, to.z).sub(cam.position); const l0 = p0.length() || 1, l1 = p1.length() || 1; p0.multiplyScalar(OUT / l0); p1.multiplyScalar(OUT / l1);
    side.crossVectors(p0, p1); if (side.lengthSq() < 1e-10) return; side.normalize().multiplyScalar(wide / 2); const n = this.n++, A = this.at, I = this.ink; [p0, p1].forEach((p, e) => { for (let s = 0; s < 2; s++) { const k = n * 4 + e * 2 + s, q = s ? 1 : -1; A[k * 3] = cam.position.x + p.x + side.x * q; A[k * 3 + 1] = cam.position.y + p.y + side.y * q; A[k * 3 + 2] = cam.position.z + p.z + side.z * q; I[k * 4] = c.r; I[k * 4 + 1] = c.g; I[k * 4 + 2] = c.b; I[k * 4 + 3] = e ? far : near; } });
  }
  update(cam: T.PerspectiveCamera, high: number, dt: number, seen: Sensed[], calm: boolean, rush: number, clock: number, path: Vec3[]) {
    this.n = 0; const px = (2 * OUT * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, high);
    if (path.length > 1) {
      for (let i = 1; i < path.length; i++) this.line(cam, path[i - 1], path[i], px * 1.7, AMBER, 0.8, 0.8);
      const end = path[path.length - 1], radius = Math.max(0.12, cam.position.distanceTo(a.set(end.x, end.y, end.z)) * px * 4);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4, next = angle + Math.PI / 4;
        this.line(cam, a.set(end.x + radius * Math.cos(angle), end.y, end.z + radius * Math.sin(angle)), b.set(end.x + radius * Math.cos(next), end.y, end.z + radius * Math.sin(next)), px * 2, AMBER, 1, 1);
      }
    }
    for (const t of this.traces) { if (t.left <= 0) continue; t.left -= dt; const k = Math.max(0, t.left / t.all); this.line(cam, t.from, t.to, px * (1 + 1.4 * k), AMBER, Math.min(0.8, k), 0); }
    const away = (q: Vec3) => (q.x - cam.position.x) ** 2 + (q.y - cam.position.y) ** 2 + (q.z - cam.position.z) ** 2; if (seen.length > BOXES) seen = [...seen].sort((q, r) => away(q) - away(r)).slice(0, BOXES);
    const breathe = 0.62 + Math.sin(clock * 3.2) * 0.14;
    for (const s of seen) { // the corners of a box around it, a third of each side long
      const w = Math.max(0.12, s.wide / 2), h = Math.max(0.12, s.high), fade = breathe * Math.max(0.45, 1 - Math.hypot(s.x - cam.position.x, s.z - cam.position.z) / 60);
      for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) { a.set(s.x + x * w, s.y - 0.03 + y * h, s.z + z * w); this.line(cam, a, b.set(a.x - x * w * 0.6, a.y, a.z), px * 2, FOE, fade, fade); this.line(cam, a, b.set(a.x, a.y + (y ? -1 : 1) * h * 0.3, a.z), px * 2, FOE, fade, fade); this.line(cam, a, b.set(a.x, a.y, a.z - z * w * 0.6), px * 2, FOE, fade, fade); }
    }
    this.mesh.visible = this.n > 0; if (this.n) { const g = this.mesh.geometry; g.setDrawRange(0, this.n * 6); for (const k of ['position', 'color']) { const t = g.getAttribute(k) as T.BufferAttribute; t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4 * t.itemSize); t.needsUpdate = true; } }
    this.edges.forEach((e, i) => { this.lit[i] = Math.max(0, this.lit[i] - dt * 1.7); this.show(i, e, Math.sin(Math.min(1, this.lit[i] * 1.25) * Math.PI / 2)); });
    this.soft += ((calm ? 1 : 0) - this.soft) * Math.min(1, dt * 3); this.show(3, this.calm, this.soft); this.show(4, this.rush, rush > 0 ? Math.min(1, rush) * (0.65 + 0.35 * Math.max(0, Math.sin(clock * 13)) ** 3) : 0);
  }
  private soft = 0;
}
