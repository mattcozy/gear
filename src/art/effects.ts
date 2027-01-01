// Sparks, smoke, bullet holes, tracers and shell casings. Everything is made up front so nothing stalls mid-fight.
import * as T from 'three';
import { Q, gunmetal, puff } from './materials.js';
import { rocketModel } from './guns/eviction';
import { Punch, wayOf } from './punch';
import type { Vec3 } from '../sim/solid';
import type { Round } from '../sim/match';

const WET = 90;
const HOLES = 90, TRACERS = 20, SHELLS = 14, PUFFS = 110, ROUNDS = 12, ROCKETS = 6, PRINTS = 80;
interface Bit { life: number; max: number; vx: number; vy: number; vz: number; r: number; g: number; b: number; drag: number }
interface Puff { s: T.Sprite; t: number; life: number; a: number; b: number; o: number; vy: number; vx: number; vz: number }
interface Tracer { m: T.Mesh; from: Vec3; dir: Vec3; len: number; at: number; size: number; /** where it goes on to, past the first thing it went through */ on: Vec3 | null }
/** hit by a bullet, these give off dust of their own instead of sparks */
const SOFT: Record<string, [chip: string, dust: string]> = { glass: ['#a9cfd2', '#dfe9e9'], plaster: ['#8d887c', '#d8d3c7'], cloth: ['#57503f', '#b8b0a1'], leaf: ['#3f5a24', '#6d7657'] };
interface Shell { m: T.Mesh; v: T.Vector3; life: number; floor: number }

export class Effects {
  private n: number; private bits: Bit[]; private pos: Float32Array; private col: Float32Array; private geo = new T.BufferGeometry(); private next = 0;
  private puffs: Puff[] = []; private pi = 0; private holes: T.InstancedMesh; private hi = 0; private tracers: Tracer[] = []; private ti = 0; private shells: Shell[] = []; private metal: T.Material[] = []; private si = 0; private lump: T.InstancedMesh; private blast = new T.PointLight('#ff9a42', 0, 20, 1.5); private heat = 0; private flashes: { s: T.Sprite; t: number }[] = []; private fi = 0; private trail = 0; private c = new T.Color(); private o = new T.Object3D();
  constructor(scene: T.Object3D) {
    this.n = Math.round(360 * Q.parts); this.pos = new Float32Array(this.n * 3).fill(-99); this.col = new Float32Array(this.n * 3);
    this.bits = Array.from({ length: this.n }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0, drag: 0 }));
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute('color', new T.BufferAttribute(this.col, 3));
    const pts = new T.Points(this.geo, new T.PointsMaterial({ map: puff('dot'), size: 0.05, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); pts.frustumCulled = false; scene.add(pts);
    this.wgeo.setAttribute('position', new T.BufferAttribute(this.wpos, 3)); this.wgeo.setAttribute('color', new T.BufferAttribute(new Float32Array(WET * 3).map((_, i) => [0.1, 0.006, 0.005][i % 3]), 3)); const wet = new T.Points(this.wgeo, new T.PointsMaterial({ map: puff('dot'), size: 0.062, vertexColors: true, transparent: true, depthWrite: false })); wet.frustumCulled = false; scene.add(wet);
    for (let i = 0; i < PUFFS; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); this.puffs.push({ s, t: 1, life: 1, a: 0, b: 0, o: 0, vy: 0, vx: 0, vz: 0 }); }
    const hm = new T.MeshBasicMaterial({ map: puff('dot'), color: '#0a0908', transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); this.holes = new T.InstancedMesh(new T.PlaneGeometry(0.11, 0.11), hm, HOLES); this.holes.frustumCulled = false; this.o.position.y = -99; this.o.updateMatrix(); for (let i = 0; i < HOLES; i++) this.holes.setMatrixAt(i, this.o.matrix); scene.add(this.holes);
    const tm = new T.MeshBasicMaterial({ color: new T.Color('#ffd089').multiplyScalar(3.5), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false }), tg = new T.BoxGeometry(0.012, 0.012, 1);
    for (let i = 0; i < TRACERS; i++) { const m = new T.Mesh(tg, tm); m.visible = false; m.frustumCulled = false; scene.add(m); this.tracers.push({ m, from: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 }, len: 0, at: 1, size: 1, on: null }); }
    const rm = new T.MeshStandardMaterial({ color: '#d9a22a', emissive: '#ff7a1c', emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.5 }), sg = new T.CylinderGeometry(0.0055, 0.006, 0.036, 8), sm = gunmetal('#b08a3c', 0.25), shot = sm.clone(); shot.color.set('#9c2417'); shot.metalness = 0.1; this.metal = [sm, shot]; for (let i = 0; i < SHELLS; i++) { const m = new T.Mesh(sg, this.metal[0]); m.visible = false; scene.add(m); this.shells.push({ m, v: new T.Vector3(), life: 0, floor: 0 }); }
    this.lump = new T.InstancedMesh(new T.CapsuleGeometry(0.045, 0.05, 4, 10), rm, ROUNDS); this.lump.count = 0; this.lump.frustumCulled = false; scene.add(this.lump, this.blast);
    const model = rocketModel(); for (let i = 0; i < ROCKETS; i++) { const g = new T.Group(), body = model.clone(), fire = new T.Sprite(new T.SpriteMaterial({ map: puff('flash'), color: new T.Color('#ffa347').multiplyScalar(5), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); body.scale.setScalar(1.3); fire.position.z = 0.23; g.add(body, fire); g.visible = false; g.traverse((o) => { o.castShadow = o.receiveShadow = false; }); scene.add(g); this.rockets.push({ g, body, fire, id: -1, seen: false, at: new T.Vector3(), way: new T.Vector3(), left: 0 }); }
    const pc = document.createElement('canvas'); pc.width = 32; pc.height = 64; const px = pc.getContext('2d')!; px.fillStyle = '#fff'; px.beginPath(); px.ellipse(16, 20, 10, 18, 0, 0, 7); px.fill(); px.beginPath(); px.ellipse(16, 52, 8, 9, 0, 0, 7); px.fill();
    this.steps = new T.InstancedMesh(new T.PlaneGeometry(0.2, 0.42), new T.MeshBasicMaterial({ map: new T.CanvasTexture(pc), color: new T.Color(2.6, 0.55, 0.12), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), PRINTS); this.steps.frustumCulled = false; this.o.position.set(0, -99, 0); this.o.updateMatrix(); for (let i = 0; i < PRINTS; i++) this.steps.setMatrixAt(i, this.o.matrix); scene.add(this.steps);
    for (let i = 0; i < 6; i++) { const f = new T.Sprite(new T.SpriteMaterial({ map: puff('flash'), color: new T.Color('#ffb35a').multiplyScalar(6), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); f.visible = false; scene.add(f); this.flashes.push({ s: f, t: 1 }); }
  }
  spray(at: Vec3, n: number, color: string, speed: number, life: number, dir: Vec3, gravity = 9) {
    this.c.set(color); const r = () => Math.random() * 2 - 1;
    for (let i = 0; i < n * Q.parts; i++) { const k = (this.next = (this.next + 1) % this.n), l = life * (0.5 + Math.random() * 0.7); this.bits[k] = { life: l, max: l, vx: (dir.x + r() * 0.7) * speed, vy: (dir.y + r() * 0.7) * speed, vz: (dir.z + r() * 0.7) * speed, r: this.c.r, g: this.c.g, b: this.c.b, drag: gravity }; this.pos.set([at.x, at.y, at.z], k * 3); }
  }
  smoke(at: Vec3, from: number, to: number, life: number, color: string, opacity: number, vy = 0.4, dir: Vec3 = { x: 0, y: 0, z: 0 }) {
    const p = this.puffs[(this.pi = (this.pi + 1) % PUFFS)]; p.s.material.color.set(color); p.s.material.rotation = Math.random() * 6.3; p.s.position.set(at.x, at.y, at.z); p.s.visible = true; Object.assign(p, { t: 0, life, a: from, b: to, o: opacity, vy, vx: dir.x, vz: dir.z });
  }
  impact(at: Vec3, n: Vec3, kind: string) {
    const off = { x: at.x + n.x * 0.05, y: at.y + n.y * 0.05, z: at.z + n.z * 0.05 }, wood = kind === 'crate' || kind === 'pallets', stone = kind === 'ground' || kind === 'barrier';
    if (kind === 'foam') { this.spray(at, 7, '#8d8468', 1.8, 0.55, { x: n.x, y: n.y + 0.4, z: n.z }); this.smoke(off, 0.05, 0.35, 0.5, '#cfc3a0', 0.5, 0.1, n); }
    else if (wood) { this.spray(at, 8, '#5f452c', 2.4, 0.5, { x: n.x, y: n.y + 0.4, z: n.z }); this.smoke(off, 0.06, 0.4, 0.5, '#8a745a', 0.45, 0.3, n); }
    else if (stone) { this.spray(at, 5, '#8a867c', 2.6, 0.4, { x: n.x, y: n.y + 0.5, z: n.z }); this.smoke(off, 0.08, 0.6, 0.65, '#8f8c84', 0.5, 0.5, n); }
    else if (SOFT[kind]) { this.spray(at, 7, SOFT[kind][0], 2.4, 0.4, { x: n.x, y: n.y + 0.4, z: n.z }); this.smoke(off, 0.06, 0.42, 0.5, SOFT[kind][1], 0.4, 0.2, n); }
    else { this.spray(at, 11, '#ffb454', 4, 0.32, { x: n.x, y: n.y + 0.3, z: n.z }); this.smoke(off, 0.05, 0.32, 0.4, '#8f8a7e', 0.3, 0.3, n); }
    this.hole(at, n);
  }
  hole(at: Vec3, n: Vec3, k = 1) { this.o.position.set(at.x + n.x * 0.006, at.y + n.y * 0.006, at.z + n.z * 0.006); this.o.lookAt(at.x + n.x, at.y + n.y, at.z + n.z); this.o.rotateZ(Math.random() * 6); this.o.scale.setScalar(k); this.o.updateMatrix(); this.o.scale.setScalar(1); this.holes.setMatrixAt((this.hi = (this.hi + 1) % HOLES), this.o.matrix); this.holes.instanceMatrix.needsUpdate = true; }
  private punch: Punch | null = null;
  /** before a match: the pieces and broken edges for the far side of a wall. Ultra-Light makes do with the plain marks */
  ready(stage: T.Object3D) { if (this.punch) { this.punch.clear(); this.punch.root.visible = !Q.lite; } else if (!Q.lite) stage.add((this.punch = new Punch()).root); }
  /** a bullet that carries on through something. `out`: this is the side it comes out of. `d`: the way it goes. `big`: how much gun is behind it. `room`: how much of the full-size mark fits here */
  through(at: Vec3, n: Vec3, d: Vec3, kind: string, out: boolean, big: number, room: number, floor: number) {
    const w = wayOf(kind), P = Q.lite ? null : this.punch; if (!P) return this.impact(at, n, kind);
    if (!out) { this.impact(at, n, kind); if (kind === 'glass' || kind === 'plaster') P.hole(at, n, kind, w.size * room * big * (kind === 'glass' ? 0.85 : 0.55)); if (kind === 'glass') P.chips(at, n, kind, 0.35, floor); return; }
    const way = { x: n.x * 0.5 + d.x * 0.6, y: n.y * 0.5 + d.y * 0.6, z: n.z * 0.5 + d.z * 0.6 }, off = { x: at.x + n.x * 0.06, y: at.y + n.y * 0.06, z: at.z + n.z * 0.06 }; P.chips(off, way, kind, big, floor);
    if (w.hole) P.hole(at, n, kind, w.size * room * big); else this.hole(at, n, 1.2);
    if (kind === 'metal') this.spray(off, 16 * big, '#ffb454', 5.5, 0.36, { x: way.x, y: way.y + 0.15, z: way.z }); else if (kind === 'glass') this.spray(off, 8 * big, '#cfe8ea', 3, 0.4, way);
    // a jet that goes with the bullet, then what hangs in the air after it
    const jet = 2 + w.cloud * 1.4; this.smoke(off, 0.05, 0.28 + 0.34 * w.cloud * big, 0.34, w.dust, 0.3 + 0.35 * w.cloud, 0.1, { x: way.x * jet * 1.5, y: 0, z: way.z * jet * 1.5 }); if (w.cloud > 0.4) this.smoke(off, 0.1, 0.5 + 0.55 * w.cloud * big, 0.95, w.dust, 0.2 + 0.2 * w.cloud, 0.12, { x: way.x * jet * 0.55, y: 0, z: way.z * jet * 0.55 });
  }
  /** a round going through someone: dust knocked off their clothes on the near side, a dark mist and drops out of the far side. `kill` is the round that put them down */
  flesh(at: Vec3, dir: Vec3, head: boolean, kill = false) {
    const k = kill ? 1.5 : head ? 1.25 : 1, r = () => Math.random() * 2 - 1, out = { x: at.x + dir.x * 0.16, y: at.y + dir.y * 0.16, z: at.z + dir.z * 0.16 };
    if (!head) this.smoke({ x: at.x - dir.x * 0.1, y: at.y, z: at.z - dir.z * 0.1 }, 0.07, 0.3 * k, 0.36, '#a39a89', 0.3, 0.35, { x: -dir.x * 0.9, y: 0, z: -dir.z * 0.9 }); // the mist has to be seen from the gun's side too, not just behind them
    this.smoke({ x: at.x - dir.x * 0.16, y: at.y, z: at.z - dir.z * 0.16 }, 0.1, 0.4 * k, 0.3, '#64100d', 0.9, -0.35, { x: -dir.x * 0.5 + r() * 0.5, y: 0, z: -dir.z * 0.5 + r() * 0.5 });
    this.smoke(out, 0.09, 0.42 * k, 0.3, '#5c0f0c', 0.85, -0.2, { x: dir.x * 1.6, y: 0, z: dir.z * 1.6 });
    for (let i = Math.ceil((kill ? 20 : head ? 14 : 9) * Math.max(0.5, Q.parts)); i > 0; i--) { const n = (this.wn = (this.wn + 1) % WET), s = 1.4 + Math.random() * 3.2 * k, back = Math.random() < 0.4 ? -0.6 : 1; this.wet[n] = { life: 0.55, vx: (dir.x * back + r() * 0.55) * s, vy: (dir.y * back + 0.18 + r() * 0.34) * s, vz: (dir.z * back + r() * 0.55) * s }; this.wpos.set([at.x + r() * 0.04, at.y + r() * 0.04, at.z + r() * 0.04], n * 3); }
  }
  private wet = Array.from({ length: WET }, () => ({ life: 0, vx: 0, vy: 0, vz: 0 })); private wpos = new Float32Array(WET * 3).fill(-99); private wgeo = new T.BufferGeometry(); private wn = 0; private dry = true;
  private drip(dt: number) { let any = false; this.wet.forEach((b, k) => { const i = k * 3; if (b.life <= 0) { this.wpos[i + 1] = -99; return; } any = true; b.life -= dt; b.vy -= 11 * dt; this.wpos[i] += b.vx * dt; this.wpos[i + 1] += b.vy * dt; this.wpos[i + 2] += b.vz * dt; }); if (any || !this.dry) this.wgeo.attributes.position.needsUpdate = true; this.dry = !any; }
  /** hits on a training dummy: sparks and grey dust, no blood */
  body(at: Vec3, dir: Vec3, head: boolean) { this.spray(at, head ? 16 : 9, '#ffd9a0', 3.4, 0.3, { x: -dir.x * 0.6, y: 0.4, z: -dir.z * 0.6 }); this.smoke(at, 0.06, 0.4, 0.4, '#b9bdbd', 0.55, 0, { x: dir.x, y: 0, z: dir.z }); }
  /** launcher rounds in flight, drawn straight from the match */
  rounds(all: Round[], dt: number) {
    let n = 0; this.trail += dt; const puffNow = this.trail > 0.035; if (puffNow) this.trail = 0; for (const k of this.rockets) k.seen = false;
    for (const r of all) {
      if (r.rocket) { this.rocket(r, dt); continue; } if (n >= ROUNDS) continue;
      this.o.position.set(r.x, r.y, r.z); this.o.rotation.set(r.age * 9, r.age * 5, 0); this.o.updateMatrix(); this.lump.setMatrixAt(n++, this.o.matrix); if (puffNow) this.smoke(r, 0.05, 0.22, 0.4, '#b8b2a4', 0.35, 0.1);
    }
    for (const k of this.rockets) if (!k.seen) { k.id = -1; k.g.visible = false; } this.lump.count = n; this.lump.instanceMatrix.needsUpdate = true;
  }
  private rockets: { g: T.Group; body: T.Group; fire: T.Sprite; id: number; seen: boolean; at: T.Vector3; way: T.Vector3; left: number }[] = [];
  /** a rocket points wherever it has just come from, so it needs no speed: online there isn't one. Fire at its tail, and grey smoke laid down behind it by the metre */
  private rocket(r: Round, dt: number) {
    let k = this.rockets.find((q) => q.id === r.id); const fresh = !k; if (!k) { k = this.rockets.find((q) => q.id < 0 && !q.seen); if (!k) return; k.id = r.id; k.left = 1.6; k.at.set(r.x, r.y, r.z); k.way.set(r.vx, r.vy, r.vz); } k.seen = true;
    const dx = r.x - k.at.x, dy = r.y - k.at.y, dz = r.z - k.at.z, far = Math.hypot(dx, dy, dz); if (far > 0.02) k.way.set(dx, dy, dz); if (k.way.lengthSq() < 1e-6) { k.g.visible = false; return; }
    k.way.normalize(); k.g.visible = !fresh || r.age > 0.02; k.g.position.set(r.x, r.y, r.z); k.g.lookAt(r.x - k.way.x, r.y - k.way.y, r.z - k.way.z); k.body.rotation.z += dt * 7; k.fire.scale.setScalar(0.36 + Math.random() * 0.24); k.fire.material.rotation = Math.random() * 6;
    const gap = Q.level < 1 ? 0.75 : 0.4; for (let d = k.left; d < far; d += gap) { const f = d / far, x = k.at.x + dx * f - k.way.x * 0.3, y = k.at.y + dy * f - k.way.y * 0.3, z = k.at.z + dz * f - k.way.z * 0.3, j = () => (Math.random() - 0.5) * 0.5; this.smoke({ x, y, z }, 0.42, 1.1 + Math.random() * 0.4, 0.8, Math.random() < 0.35 ? '#e2dccf' : '#a8a499', 0.85, 0.18, { x: j(), y: 0, z: j() }); k.left = d + gap; }
    k.left = Math.max(0, k.left - far); if (far > 0.02) this.spray({ x: r.x - k.way.x * 0.2, y: r.y - k.way.y * 0.2, z: r.z - k.way.z * 0.2 }, 2, '#ffab52', 5, 0.22, { x: -k.way.x, y: -k.way.y, z: -k.way.z }, 3); k.at.set(r.x, r.y, r.z);
  }
  /** what comes out of the back of the tube, and hangs round whoever fired */
  backblast(at: Vec3, yaw: number, pitch: number) {
    const c = Math.cos(pitch), b = { x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c }, a = { x: at.x + b.x * 0.7, y: at.y + b.y * 0.7, z: at.z + b.z * 0.7 }; this.spray(a, 14, '#ffab52', 8, 0.3, b, 3);
    for (let i = 0; i < 6; i++) this.smoke({ x: a.x + b.x * i * 0.22, y: a.y + b.y * i * 0.22, z: a.z + b.z * i * 0.22 }, 0.2, 1 + i * 0.12, 0.9, i % 2 ? '#a5a096' : '#d2ccc0', 0.5, 0.25, { x: b.x * (3 + i) + Math.random() - 0.5, y: 0, z: b.z * (3 + i) + Math.random() - 0.5 });
  }
  /** a big brake: fire and grey gas thrown out of both sides of the muzzle, and dust lifted off the floor under it */
  sides(at: Vec3, yaw: number, floor: number) {
    if (Q.lite || Q.level < 1) return; for (const q of [-1, 1]) { const d = { x: Math.cos(yaw) * q + Math.sin(yaw) * 0.45, y: 0.05, z: -Math.sin(yaw) * q + Math.cos(yaw) * 0.45 }; this.spray(at, 5, '#ffc680', 7, 0.13, d, 2); for (let i = 0; i < 2; i++) this.smoke({ x: at.x + d.x * (0.1 + i * 0.16), y: at.y, z: at.z + d.z * (0.1 + i * 0.16) }, 0.07, 0.42 + i * 0.16, 0.3 + i * 0.12, i ? '#a8a398' : '#e6d6b8', 0.4, 0.15, { x: d.x * (3.4 - i), y: 0, z: d.z * (3.4 - i) }); this.smoke({ x: at.x + d.x * 0.5, y: floor + 0.08, z: at.z + d.z * 0.5 }, 0.2, 1.1, 0.75, '#a39a89', 0.3, 0.12, { x: d.x * 1.8, y: 0, z: d.z * 1.8 }); }
  }
  /** thermite: call every frame while it burns */
  fire(at: Vec3, dt: number) { this.burnT += dt; if (this.burnT < 0.03) return; this.burnT = 0; const R = () => Math.random() - 0.5; this.smoke({ x: at.x + R() * 1.6, y: at.y + 0.1, z: at.z + R() * 1.6 }, 0.35, 1, 0.45, Math.random() < 0.4 ? '#ffe2a0' : '#ff7d24', 0.9, 2.1); if (Math.random() < 0.35) this.smoke({ x: at.x + R(), y: at.y + 0.9, z: at.z + R() }, 0.5, 1.6, 1, '#4a4540', 0.35, 1.2); this.spray({ x: at.x, y: at.y + 0.1, z: at.z }, 2, '#ffd27a', 3.4, 0.5, { x: 0, y: 0.9, z: 0 }); }
  private burnT = 0;
  burst(at: Vec3) { this.heat = 1.6; this.blast.color.set('#ff9a42'); this.blast.position.set(at.x, at.y + 0.4, at.z); const f = this.flashes[(this.fi = (this.fi + 1) % this.flashes.length)]; f.t = 0; f.s.visible = true; f.s.material.color.set('#ffb35a').multiplyScalar(6); f.s.position.set(at.x, at.y + 0.2, at.z); this.spray(at, 30, '#ffffff', 6, 0.4, { x: 0, y: 0.4, z: 0 }); for (let i = 0; i < 4; i++) this.smoke({ x: at.x, y: at.y + 0.2, z: at.z }, 0.3, 1.8, 0.9, '#d9dcdc', 0.5, 0.4, { x: Math.random() - 0.5, y: 0, z: Math.random() - 0.5 }); }
  /** ankle jets */
  jet(at: Vec3, back: Vec3, dt: number) { this.jetT += dt; if (this.jetT < 0.014) return; this.jetT = 0; const R = () => (Math.random() - 0.5) * 0.5; this.smoke({ x: at.x, y: at.y, z: at.z }, 0.1, 0.42, 0.18, Math.random() < 0.35 ? '#ffe9b8' : '#ff8a2e', 0.95, 0.2, { x: back.x * 5 + R(), y: 0, z: back.z * 5 + R() }); this.spray(at, 1, '#ffb45c', 4, 0.3, { x: back.x, y: 0.25, z: back.z }); if (Math.random() < 0.12) this.smoke(at, 0.2, 0.9, 0.7, '#8d8a84', 0.22, 0.5, { x: back.x * 2, y: 0, z: back.z * 2 }); }
  private jetT = 0;
  /** a ring of dust pushed outwards along the ground */
  ring(at: Vec3, color: string, size: number) { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + Math.random() * 0.4; this.smoke({ x: at.x + Math.cos(a) * 0.2, y: at.y + 0.08, z: at.z + Math.sin(a) * 0.2 }, 0.15, 0.55 * size, 0.42, color, 0.4, 0.25, { x: Math.cos(a) * 3 * size, y: 0, z: Math.sin(a) * 3 * size }); } }
  /** Magnetic Repulsion: rings of blue running from the fist to whoever it caught */
  pulse(from: Vec3, d: Vec3, far: number) { this.heat = 0.5; this.blast.color.set('#ff9a42'); this.blast.position.set(from.x + d.x, from.y + d.y, from.z + d.z); const n = Math.min(16, Math.ceil(far / 0.8)); for (let i = 1; i <= n; i++) { const t = (i / n) * far, at = { x: from.x + d.x * t, y: from.y + d.y * t - 0.1, z: from.z + d.z * t }; this.smoke(at, 0.12, 0.5 + i * 0.05, 0.22 + i * 0.012, i % 2 ? '#8fd0ff' : '#dff1ff', 0.7, 0); this.spray(at, 3, '#a9dcff', 2.4, 0.35, { x: 0, y: 0, z: 0 }, 1); } }
  /** Tracking: where an enemy just stepped */
  print(x: number, y: number, z: number, yaw: number, left: boolean) { const p = this.prints[(this.pn = (this.pn + 1) % PRINTS)], d = left ? -0.12 : 0.12; p.t = 0; p.x = x + Math.cos(yaw) * d; p.y = y + 0.025; p.z = z - Math.sin(yaw) * d; p.yaw = yaw; }
  private prints = Array.from({ length: PRINTS }, () => ({ t: 9, x: 0, y: 0, z: 0, yaw: 0 })); private pn = 0; private steps!: T.InstancedMesh;
  boom(at: Vec3) {
    this.heat = 1; this.blast.color.set('#ff9a42'); this.blast.position.set(at.x, at.y + 0.7, at.z); const f = this.flashes[(this.fi = (this.fi + 1) % this.flashes.length)]; f.t = 0; f.s.visible = true; f.s.material.color.set('#ffb35a').multiplyScalar(6); f.s.position.set(at.x, at.y + 0.5, at.z); f.s.material.rotation = Math.random() * 6; const R = () => Math.random() * 2 - 1;
    for (let i = 0; i < 7; i++) this.smoke({ x: at.x + R() * 0.7, y: at.y + 0.3 + Math.random() * 0.8, z: at.z + R() * 0.7 }, 0.5, 1.9, 0.26 + Math.random() * 0.2, '#ff8a2e', 0.95, 1.6, { x: R(), y: 0, z: R() });
    for (let i = 0; i < 9; i++) this.smoke({ x: at.x + R() * 0.9, y: at.y + 0.4 + Math.random(), z: at.z + R() * 0.9 }, 0.8, 3, 1.2 + Math.random() * 0.9, i % 3 ? '#3a3632' : '#6d675e', 0.62, 0.9, { x: R() * 1.6, y: 0, z: R() * 1.6 });
    this.spray(at, 60, '#ffab45', 9, 0.8, { x: 0, y: 0.8, z: 0 }); this.spray(at, 24, '#6b655b', 6, 0.9, { x: 0, y: 1, z: 0 });
  }
  /** a Digi-Charge going off: a blue-white flash, forks of lightning out along the ground and up, and a shower of sparks. No fire, no smoke */
  zap(at: Vec3) {
    this.heat = 1.3; this.blast.color.set('#6fb4ff'); this.blast.position.set(at.x, at.y + 0.6, at.z); const f = this.flashes[(this.fi = (this.fi + 1) % this.flashes.length)]; f.t = 0; f.s.visible = true; f.s.position.set(at.x, at.y + 0.4, at.z); f.s.material.color.set('#9fd2ff').multiplyScalar(6); f.s.material.rotation = Math.random() * 6; const R = () => Math.random() * 2 - 1;
    for (let k = 0; k < 9; k++) { let x = at.x, y = at.y + 0.3, z = at.z; const a = (k / 9) * 6.283 + R() * 0.3, up = k % 3 === 0 ? 0.9 : 0.15, dx = Math.cos(a), dz = Math.sin(a); for (let i = 0; i < 12; i++) { x += dx * 0.28 + R() * 0.16; y += up * 0.22 + R() * 0.14; z += dz * 0.28 + R() * 0.16; this.spray({ x, y, z }, 2, i % 3 ? '#8fcbff' : '#ffffff', 0.4, 0.16 + Math.random() * 0.12, { x: 0, y: 0, z: 0 }, 0); } }
    this.spray(at, 46, '#b8e2ff', 8, 0.5, { x: 0, y: 0.7, z: 0 }); this.spray(at, 18, '#ffffff', 4, 0.3, { x: 0, y: 0.5, z: 0 });
    for (let i = 0; i < 4; i++) this.smoke({ x: at.x + R() * 0.4, y: at.y + 0.3 + Math.random() * 0.5, z: at.z + R() * 0.4 }, 0.4, 1.6, 0.22, i % 2 ? '#5aa2ff' : '#cfe8ff', 0.8, 0.5, { x: R(), y: 0, z: R() });
  }
  /** a Digi-Charge in the air: a few blue sparks peel off it */
  crackle(at: Vec3, dt: number) { this.crackT += dt; if (this.crackT < 0.03) return; this.crackT = 0; this.spray(at, 1, Math.random() < 0.3 ? '#ffffff' : '#7fc0ff', 0.9, 0.18, { x: 0, y: 0.2, z: 0 }, 0); }
  private crackT = 0;
  /** `via`: the first thing it goes through on the way. One streak draws both legs, and the far one starts from the hole */
  tracer(from: Vec3, to: Vec3, via?: Vec3) { const near = via && Math.hypot(via.x - from.x, via.y - from.y, via.z - from.z) < 3, a = near ? via : from, b = via && !near ? via : to, t = this.tracers[(this.ti + 1) % TRACERS]; if (!this.streak(t, a, b, 3)) return; this.ti = (this.ti + 1) % TRACERS; t.on = b === to ? null : to; }
  private streak(t: Tracer, from: Vec3, to: Vec3, least: number) { const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz); if (len < least) return false; Object.assign(t, { from, dir: { x: dx / len, y: dy / len, z: dz / len }, len, at: 0, size: Math.min(3.6, len * 0.4), on: null }); t.m.scale.z = t.size; t.m.position.set(from.x, from.y, from.z); t.m.lookAt(to.x, to.y, to.z); t.m.visible = true; return true; }
  shell(at: Vec3, yaw: number, floor: number, kind: 'brass' | 'long' | 'red' | 'slug' = 'brass') { if (Q.level < 1) return; const s = this.shells[(this.si = (this.si + 1) % SHELLS)], v = kind === 'red' ? 0.3 + Math.random() * 0.5 : 1.6 + Math.random(); s.m.material = this.metal[kind === 'red' || kind === 'slug' ? 1 : 0]; s.m.scale.setScalar(kind === 'red' || kind === 'slug' ? 1.8 : kind === 'long' ? 1.35 : 1); s.m.position.set(at.x, at.y, at.z); s.v.set(Math.cos(yaw) * v, 1.7 + Math.random(), -Math.sin(yaw) * v); s.life = 1.6; s.floor = floor + 0.01; s.m.visible = true; }
  update(dt: number) {
    if (!Q.lite) this.punch?.update(dt);
    this.prints.forEach((p, i) => { if (p.t > 2) return; p.t += dt; const k = p.t >= 2 ? 0.0001 : Math.min(1, (2 - p.t) / 0.7); this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(-Math.PI / 2, 0, p.yaw); this.o.scale.setScalar(k); this.o.updateMatrix(); this.steps.setMatrixAt(i, this.o.matrix); this.steps.instanceMatrix.needsUpdate = true; }); this.o.scale.setScalar(1); this.o.rotation.set(0, 0, 0);
    this.heat *= Math.exp(-dt * 7); this.blast.intensity = this.heat > 0.02 ? Math.min(1.5, this.heat) * 120 : 0; for (const f of this.flashes) if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.2); f.s.scale.setScalar(1.2 + f.t * 3.4); f.s.material.opacity = 1 - f.t; if (f.t >= 1) f.s.visible = false; }
    this.drip(dt); for (let k = 0; k < this.n; k++) { const b = this.bits[k], i = k * 3; if (b.life <= 0) { this.pos[i + 1] = -99; continue; } b.life -= dt; b.vy -= b.drag * dt; this.pos[i] += b.vx * dt; this.pos[i + 1] += b.vy * dt; this.pos[i + 2] += b.vz * dt; const f = Math.max(0, b.life / b.max) * 2.3; this.col[i] = b.r * f; this.col[i + 1] = b.g * f; this.col[i + 2] = b.b * f; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
    for (const p of this.puffs) { if (p.t >= 1) continue; p.t = Math.min(1, p.t + dt / p.life); const e = 1 - (1 - p.t) ** 2; p.s.scale.setScalar(p.a + (p.b - p.a) * e); p.s.material.opacity = p.o * (1 - p.t) * Math.min(1, p.t * 12 + 0.3); p.s.position.y += p.vy * dt; p.s.position.x += p.vx * dt * (1 - e); p.s.position.z += p.vz * dt * (1 - e); if (p.t >= 1) p.s.visible = false; }
    for (const t of this.tracers) { if (!t.m.visible) continue; t.at += dt * 190; if (t.at > t.len - t.size / 2) { const on = t.on; t.m.visible = false; if (!on || !this.streak(t, { x: t.from.x + t.dir.x * t.len, y: t.from.y + t.dir.y * t.len, z: t.from.z + t.dir.z * t.len }, on, 1)) continue; } t.m.position.set(t.from.x + t.dir.x * t.at, t.from.y + t.dir.y * t.at, t.from.z + t.dir.z * t.at); }
    for (const s of this.shells) { if (s.life <= 0) continue; s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 19; s.m.rotation.z += dt * 13; if (s.m.position.y < s.floor) { s.m.position.y = s.floor; s.v.set(s.v.x * 0.4, -s.v.y * 0.35, s.v.z * 0.4); } if (s.life <= 0) s.m.visible = false; }
  }
}
