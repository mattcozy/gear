// The far side of a bullet hole: what it broke, knocked out and left in the surface. Built before the match, never on Ultra-Light.
import * as T from 'three';
import { Q } from './materials.js';
import type { Vec3 } from '../sim/solid';

const BITS = 84, MARKS = 36;
type Shape = 'pit' | 'petal' | 'crack';
interface Way { /** what flies, in two shades */ chips: [string, string]; /** how it is cut: thick, wide, long */ cut: [number, number, number]; n: number; speed: number; /** how much the air holds it back */ air: number; hole: Shape | null; rim: string; size: number; dust: string; /** how much of it, 0 to 1 */ cloud: number }
const WAYS: Record<string, Way> = {
  crate: { chips: ['#b48c5e', '#6f5033'], cut: [0.35, 0.5, 2.6], n: 11, speed: 3.6, air: 0.6, hole: 'pit', rim: '#c39a68', size: 0.17, dust: '#a78d6c', cloud: 0.6 },
  barrier: { chips: ['#a8a399', '#77736b'], cut: [0.9, 0.8, 1.1], n: 12, speed: 3.2, air: 0.3, hole: 'pit', rim: '#b3aea3', size: 0.23, dust: '#a7a298', cloud: 1 },
  plaster: { chips: ['#e4dfd3', '#c9c3b5'], cut: [0.45, 1.3, 1.4], n: 12, speed: 2.7, air: 0.9, hole: 'pit', rim: '#ded8ca', size: 0.24, dust: '#d8d3c7', cloud: 1 },
  metal: { chips: ['#9aa0a3', '#4c5154'], cut: [0.25, 0.9, 1.1], n: 5, speed: 5, air: 0.2, hole: 'petal', rim: '#c3c8ca', size: 0.15, dust: '#8f8a7e', cloud: 0.3 },
  glass: { chips: ['#dff1f2', '#9fc4c8'], cut: [0.16, 1.2, 1.5], n: 16, speed: 2.6, air: 0.2, hole: 'crack', rim: '#e8f4f4', size: 0.42, dust: '#dfe9e9', cloud: 0.25 },
  cloth: { chips: ['#c9c1b0', '#8d8576'], cut: [0.5, 1.1, 1.3], n: 8, speed: 1.9, air: 4.5, hole: null, rim: '#000', size: 0, dust: '#b8b0a1', cloud: 0.45 },
  leaf: { chips: ['#5d7a3a', '#33491f'], cut: [0.12, 1.1, 2], n: 11, speed: 2.1, air: 4, hole: null, rim: '#000', size: 0, dust: '#6d7657', cloud: 0.2 },
};
export const wayOf = (kind: string) => WAYS[kind] ?? WAYS.metal;

/** pale broken edges round a black middle. White here takes the colour of whatever was broken */
function picture(what: Shape) {
  let seed = what === 'pit' ? 5 : what === 'petal' ? 9 : 13; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) r();
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; x.translate(N / 2, N / 2);
  const blob = (size: number, rough: number, n: number) => { x.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, l = size * (1 - rough + r() * rough * 2); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); } x.closePath(); x.fill(); }, grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
  if (what === 'pit') {
    for (let i = 0; i < 5; i++) { x.fillStyle = grey(225 - i * 9, 0.34); blob(54 - i * 4, 0.14, 15); }
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 24 + r() * 24; x.fillStyle = grey(r() < 0.5 ? 120 : 250, 0.5); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 2.4, 0, 7); x.fill(); }
    x.fillStyle = grey(96, 0.85); blob(28, 0.16, 12); x.fillStyle = grey(34); blob(22, 0.16, 11); x.fillStyle = grey(3); blob(17, 0.16, 10);
  } else if (what === 'petal') {
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 62); g.addColorStop(0, grey(8, 0.75)); g.addColorStop(1, grey(8, 0)); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + r() * 0.3, l = 36 + r() * 16, w = 0.36; for (const [s, v] of [[-1, 255], [1, 112]]) { x.fillStyle = grey(v); x.beginPath(); x.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); x.lineTo(Math.cos(a + s * w) * 23, Math.sin(a + s * w) * 23); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.fill(); } }
    x.fillStyle = grey(2); blob(20, 0.14, 12);
  } else {
    x.lineCap = 'round'; const arms = Array.from({ length: 13 }, (_, i) => (i / 13) * 6.283 + (r() - 0.5) * 0.3), line = (a: number, d: number, b: number, e: number) => { x.beginPath(); x.moveTo(Math.cos(a) * d, Math.sin(a) * d); x.lineTo(Math.cos(b) * e, Math.sin(b) * e); x.stroke(); };
    for (const a of arms) { const far = 32 + r() * 28; let d = 5, b = a; while (d < far) { const was = d, from = b; d += 7 + r() * 6; b += (r() - 0.5) * 0.14; x.strokeStyle = grey(255, 0.95 * (1 - was / 70)); x.lineWidth = 1.8 * (1 - was / 90); line(from, was, b, Math.min(d, 63)); } }
    for (const d of [15, 27]) arms.forEach((a, i) => { if (r() < 0.35) return; x.strokeStyle = grey(255, 0.6); x.lineWidth = 1.1; line(a, d * (0.85 + r() * 0.3), arms[(i + 1) % arms.length], d); });
    x.fillStyle = grey(255, 0.55); blob(12, 0.3, 14); x.fillStyle = grey(20, 0.95); blob(6, 0.2, 9);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

interface Bit { t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; sx: number; sy: number; sz: number; spin: number; air: number; floor: number }
export class Punch {
  readonly root = new T.Group(); private shards: T.InstancedMesh; private bits: Bit[] = []; private bi = 0; private live = 0; private holes = {} as Record<Shape, { m: T.InstancedMesh; i: number }>; private o = new T.Object3D(); private c = new T.Color(); private gone = new T.Matrix4().makeScale(0, 0, 0);
  constructor() {
    this.shards = new T.InstancedMesh(new T.IcosahedronGeometry(0.016, 0), new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, flatShading: true }), BITS); this.add(this.shards, BITS); for (let i = 0; i < BITS; i++) this.bits.push({ t: 1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, sx: 1, sy: 1, sz: 1, spin: 0, air: 0, floor: 0 });
    for (const s of ['pit', 'petal', 'crack'] as const) { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: picture(s), transparent: true, depthWrite: false, roughness: s === 'pit' ? 0.95 : 0.4, metalness: s === 'petal' ? 0.35 : 0, polygonOffset: true, polygonOffsetFactor: -4 }), MARKS); m.receiveShadow = true; this.add(m, MARKS); this.holes[s] = { m, i: 0 }; }
  }
  /** not drawn until the first one is needed */
  private add(m: T.InstancedMesh, n: number) { for (let i = 0; i < n; i++) { m.setMatrixAt(i, this.gone); m.setColorAt(i, this.c.set('#ffffff')); } m.frustumCulled = false; m.visible = false; this.root.add(m); }
  clear() { for (const k of Object.values(this.holes)) { for (let i = 0; i < MARKS; i++) k.m.setMatrixAt(i, this.gone); k.m.instanceMatrix.needsUpdate = true; k.m.visible = false; } this.bits.forEach((b, i) => { b.t = b.life; this.shards.setMatrixAt(i, this.gone); }); this.live = 0; this.shards.visible = false; }
  hole(at: Vec3, n: Vec3, kind: string, size: number) {
    const w = wayOf(kind); if (!w.hole) return; const h = this.holes[w.hole], i = (h.i = (h.i + 1) % MARKS), o = this.o; o.position.set(at.x + n.x * 0.008, at.y + n.y * 0.008, at.z + n.z * 0.008); o.rotation.set(0, 0, 0); o.lookAt(at.x + n.x, at.y + n.y, at.z + n.z); o.rotateZ(Math.random() * 6.28); const k = size * (0.88 + Math.random() * 0.24); o.scale.set(k, k * (0.84 + Math.random() * 0.2), 1); o.updateMatrix();
    h.m.setMatrixAt(i, o.matrix); h.m.setColorAt(i, this.c.set(w.rim)); h.m.instanceMatrix.needsUpdate = h.m.instanceColor!.needsUpdate = true; h.m.visible = true;
  }
  /** pieces thrown out of it, tumbling, that come down and lie there a moment. `way`: where they go */
  chips(at: Vec3, way: Vec3, kind: string, much: number, floor: number) {
    const w = wayOf(kind), r = () => Math.random() * 2 - 1;
    for (let n = Math.round(w.n * much * Math.max(0.5, Q.parts)); n > 0; n--) {
      const i = (this.bi = (this.bi + 1) % BITS), b = this.bits[i], s = w.speed * (0.35 + Math.random() ** 2 * 1.1), k = 0.45 + Math.random() ** 2 * 1.15; if (b.t >= b.life) this.live++;
      Object.assign(b, { t: 0, life: 1.3 + Math.random() * 1.2, x: at.x + r() * 0.03, y: at.y + r() * 0.03, z: at.z + r() * 0.03, vx: (way.x + r() * 0.5) * s, vy: (way.y + 0.22 + r() * 0.5) * s, vz: (way.z + r() * 0.5) * s, rx: Math.random() * 6, ry: Math.random() * 6, sx: w.cut[0] * k, sy: w.cut[1] * k, sz: w.cut[2] * k, spin: (8 + Math.random() * 18) * (Math.random() < 0.5 ? -1 : 1), air: w.air, floor: floor + 0.006 });
      this.shards.setColorAt(i, this.c.set(w.chips[Math.random() < 0.65 ? 0 : 1]));
    }
    this.shards.instanceColor!.needsUpdate = true; this.shards.visible = true;
  }
  update(dt: number) {
    if (!this.live) return; const o = this.o;
    this.bits.forEach((b, i) => {
      if (b.t >= b.life) return; b.t += dt; if (b.t >= b.life) { this.live--; this.shards.setMatrixAt(i, this.gone); return; }
      if (b.y > b.floor || b.vy > 0) { const k = Math.exp(-b.air * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.spin * dt; b.ry += b.spin * 0.6 * dt; if (b.y <= b.floor) { b.y = b.floor; if (b.vy < -1.2 && b.air < 2) { b.vy *= -0.28; b.vx *= 0.45; b.vz *= 0.45; b.spin *= 0.5; } else { b.vx = b.vy = b.vz = 0; b.rx = 0; } } }
      const k = Math.min(1, (b.life - b.t) / 0.25); o.position.set(b.x, b.y, b.z); o.rotation.set(b.rx, b.ry, 0); o.scale.set(b.sx * k, b.sy * k, b.sz * k); o.updateMatrix(); this.shards.setMatrixAt(i, o.matrix);
    });
    this.shards.instanceMatrix.needsUpdate = true; if (!this.live) this.shards.visible = false;
  }
}
