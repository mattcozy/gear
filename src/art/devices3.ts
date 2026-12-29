// Mag Plate and Pulse Glasses in the world: a square of lit magnetic floor, and the outlines the glasses show through walls.
// Cold blue, because both are the machine's light. Everything here is made once and shared.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GX } from '../sim/kit';

const BLUE = '#56c8ff';
const tex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
let floor: T.Texture | null = null, band: T.Texture | null = null, wall: T.Texture | null = null;
/** the square itself: a hard border with corner brackets, a fine grid, and coils marked in the middle */
const floorTex = () => (floor ??= tex(256, 256, (x) => {
  x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1.5; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 8); x.lineTo(i * 32, 248); x.moveTo(8, i * 32); x.lineTo(248, i * 32); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 3; x.strokeRect(6, 6, 244, 244); x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = 7;
  for (const [a, b, sx, sy] of [[6, 6, 1, 1], [250, 6, -1, 1], [6, 250, 1, -1], [250, 250, -1, -1]]) { x.beginPath(); x.moveTo(a, b + sy * 40); x.lineTo(a, b); x.lineTo(a + sx * 40, b); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2.5; for (const r of [26, 44, 62]) { x.beginPath(); x.rect(128 - r, 128 - r, r * 2, r * 2); x.stroke(); } x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(8, 8, 240, 240);
}));
/** a bright line that runs across it, over and over */
const bandTex = () => (band ??= (() => { const t = tex(4, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.47, 'rgba(255,255,255,0.15)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(0.53, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); }); t.wrapT = T.RepeatWrapping; return t; })());
/** the low shimmer standing at its edges */
const wallTex = () => (wall ??= tex(4, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.8)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); }));
const glow = (map: T.Texture) => new T.MeshBasicMaterial({ map, color: new T.Color(BLUE).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });

export class MagPlate {
  readonly root = new T.Group(); private base: T.MeshBasicMaterial; private sweep: T.MeshBasicMaterial; private edge: T.MeshBasicMaterial; private flash = 0;
  constructor() {
    const S = GX.plate.half * 2, flat = new T.PlaneGeometry(S, S).rotateX(-Math.PI / 2); this.base = glow(floorTex()); this.sweep = glow(bandTex()); this.edge = glow(wallTex());
    const a = new T.Mesh(flat, this.base), b = new T.Mesh(flat, this.sweep); a.position.y = 0.03; b.position.y = 0.035; a.renderOrder = b.renderOrder = 3; this.root.add(a, b);
    const side = new T.PlaneGeometry(S, 0.32); for (let i = 0; i < 4; i++) { const m = new T.Mesh(side, this.edge), r = (i * Math.PI) / 2; m.position.set(Math.sin(r) * (S / 2), 0.16, Math.cos(r) * (S / 2)); m.rotation.y = r; m.renderOrder = 3; this.root.add(m); }
  }
  /** someone was just caught */
  catch() { this.flash = 1; }
  /** `age` in seconds since it went down */
  set(age: number, t: number, dt: number) {
    const life = GX.plate.life, k = Math.min(1, age / 0.25) * Math.min(1, (life - age) / 0.8), dying = life - age < 3 ? 0.65 + 0.35 * Math.sign(Math.sin(t * 22)) : 1; this.flash = Math.max(0, this.flash - dt * 2.5);
    const on = k * dying * (0.85 + 0.15 * Math.sin(t * 5)) + this.flash * 0.6; this.base.opacity = Math.min(1, on * 0.75); this.sweep.opacity = on * 0.5; this.edge.opacity = on * (0.35 + this.flash * 0.4); this.sweep.map!.offset.y = -t * 0.45; this.root.visible = k > 0.01;
  }
  dispose() { this.base.dispose(); this.sweep.dispose(); this.edge.dispose(); }
}

/* ---------- Pulse Glasses ---------- */
const MOST = 32;
let body: T.BufferGeometry | null = null;
/** a plain person: head, chest, hips, arms and legs, all rounded. Feet at 0, 1.8 m tall */
const bodyGeo = () => (body ??= (() => {
  const cap = (r: number, l: number, x: number, y: number, z = 0, rz = 0) => { const g = new T.CapsuleGeometry(r, l, 4, 10); g.rotateZ(rz); g.translate(x, y, z); return g; }, head = new T.SphereGeometry(0.12, 14, 10); head.translate(0, 1.66, 0);
  return mergeGeometries([head, cap(0.19, 0.38, 0, 1.25), cap(0.16, 0.12, 0, 0.92), cap(0.075, 0.62, -0.1, 0.42), cap(0.075, 0.62, 0.1, 0.42), cap(0.06, 0.52, -0.28, 1.2, 0, 0.15), cap(0.06, 0.52, 0.28, 1.2, 0, -0.15)].map((g) => g.toNonIndexed()))!;
})());
/** where each enemy stood at a pulse: an outline that shows through walls and fades */
export class Ghosts {
  readonly mesh: T.InstancedMesh; private list = Array.from({ length: MOST }, () => ({ t: 9, x: 0, y: 0, z: 0, tall: 1, yaw: 0 })); private i = 0; private o = new T.Object3D(); private c = new T.Color(); private idle = true;
  constructor() {
    this.mesh = new T.InstancedMesh(bodyGeo(), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false }), MOST); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.count = MOST; for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, this.c.set(0)); this.mesh.visible = false;
  }
  /** `tall` 0 to 1: a crouch is shorter. They face you */
  add(p: { x: number; y: number; z: number }, tall: number, from: { x: number; z: number }) { const g = this.list[(this.i = (this.i + 1) % MOST)]; Object.assign(g, { t: 0, x: p.x, y: p.y, z: p.z, tall: Math.max(0.5, Math.min(1, tall / 0.9)), yaw: Math.atan2(from.x - p.x, from.z - p.z) }); this.idle = false; }
  update(dt: number) {
    if (this.idle) return; let any = false; this.list.forEach((g, i) => {
      g.t += dt / GX.specs.shown; const on = g.t < 1; if (on) any = true; const k = on ? Math.min(1, g.t * 12) * (1 - g.t) ** 1.2 * (0.8 + 0.2 * Math.sin(g.t * 60)) : 0;
      this.o.position.set(g.x, g.y, g.z); this.o.rotation.set(0, g.yaw, 0); this.o.scale.set(on ? 1 : 1e-4, on ? g.tall : 1e-4, on ? 1 : 1e-4); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c.setRGB(0.2 * k, 0.55 * k, 0.8 * k));
    }); this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true; this.mesh.visible = any; this.idle = !any;
  }
  clear() { for (const g of this.list) g.t = 9; this.mesh.visible = false; this.idle = true; }
}

/** one of each, for the hidden frame before a match */
export function showpieces3(): T.Object3D[] { const p = new MagPlate(); p.set(1, 0, 0.01); const g = new Ghosts(); g.add({ x: 0, y: 0, z: 0 }, 1, { x: 0, z: 1 }); g.update(0.1); return [p.root, g.mesh]; }
