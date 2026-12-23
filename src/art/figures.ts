// The stand-in soldier: a plain grey training dummy until Matt's character design arrives.
// Everything is posed from fifteen joints, so the same drawing code shows a running player or a falling one.
import * as T from 'three';
import { rbox, skin } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Player } from '../sim/player';
import { holdOf } from './armory';
import type { Space, Vec3 } from '../sim/solid';
import { gearOf } from '../sim/kit';

const V = T.Vector3;
export const J = { head: 0, neck: 1, pelvis: 2, shL: 3, shR: 4, elL: 5, elR: 6, haL: 7, haR: 8, hipL: 9, hipR: 10, knL: 11, knR: 12, ftL: 13, ftR: 14 } as const;
export type Joints = T.Vector3[];
const UPPER_ARM = 0.29, FOREARM = 0.28, THIGH = 0.45, SHIN = 0.45, MAX = 24;
export const newJoints = (): Joints => Array.from({ length: 15 }, () => new V());

/** solve an elbow or knee: where the middle joint goes so both bones reach */
function bend(a: T.Vector3, target: T.Vector3, l1: number, l2: number, pole: T.Vector3, mid: T.Vector3, end: T.Vector3) {
  const d = target.clone().sub(a), L = Math.min(l1 + l2 - 0.004, Math.max(0.05, d.length())); d.normalize(); end.copy(a).addScaledVector(d, L);
  const along = (l1 * l1 - l2 * l2 + L * L) / (2 * L), out = Math.sqrt(Math.max(0, l1 * l1 - along * along)), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  mid.copy(a).addScaledVector(d, along).addScaledVector(side, out);
}

export class Figure {
  joints = newJoints();
  gunPos = new V(); gunQuat = new T.Quaternion();
  private phase = 0; private crouch = 0; private slide = 0; private run = 0; private air = 0; private speed = 0; private mx = 0; private mz = 0; private hurt = 0;
  /** 1 = rifle held across the chest, standing easy (the menu) */
  ready = 0;
  flinch() { this.hurt = 1; }

  pose(p: Player, x: number, y: number, z: number, yaw: number, pitch: number, dt: number) {
    const k = (r: number) => 1 - Math.exp(-r * dt), sin = Math.sin(yaw), cos = Math.cos(yaw), sp = Math.hypot(p.vx, p.vz);
    this.crouch += ((p.roll > 0 || (p.crouching && p.slide <= 0) ? 1 : p.rig >= 0 && ['boots', 'stim', 'knees'].includes(p.kit.gear) ? 0.4 : 0) - this.crouch) * k(13); this.slide += ((p.slide > 0 ? 1 : 0) - this.slide) * k(16); this.run += ((p.sprinting ? 1 : 0) - this.run) * k(10); this.air += ((p.grounded ? 0 : 1) - this.air) * k(14); this.hurt *= Math.exp(-dt * 9);
    this.speed += ((p.grounded ? sp : 0) - this.speed) * k(12);
    // movement direction as seen by the body, so strafing legs cross properly
    const lx = p.vx * cos - p.vz * sin, lz = p.vx * sin + p.vz * cos; if (sp > 0.3) { this.mx += (lx / sp - this.mx) * k(12); this.mz += (lz / sp - this.mz) * k(12); }
    const stride = 0.55 + this.speed * 0.13; this.phase += (this.speed * dt * Math.PI) / (stride * 1.25);

    const c = this.crouch, s = this.slide, run = this.run, m = Math.min(1, this.speed / 3), bob = Math.abs(Math.sin(this.phase)) * 0.045 * m;
    const headY = p.height > 1.5 && c < 0.5 ? 1.63 : 0, hy = (headY || 1.63) * (1 - Math.max(c, s)) + 1.05 * c * (1 - s) + 0.85 * s - bob * 0.5, lean = 0.05 + run * 0.2 + this.speed * 0.012 - s * 0.32 + this.hurt * -0.08;
    const j = this.joints, L = (i: number, X: number, Y: number, Z: number) => j[i].set(x + X * cos + Z * sin, y + Y, z - X * sin + Z * cos);
    const pelvisY = 1.0 * (1 - Math.max(c, s)) + 0.52 * c * (1 - s) + 0.3 * s - bob, tw = 0.35 * (1 - Math.max(run, this.ready) * 0.6), sway = Math.sin(this.phase) * 0.05 * m;
    L(J.pelvis, 0, pelvisY, 0.03 + c * 0.1 + s * 0.05); L(J.neck, 0, hy - 0.19, -lean + 0.02); L(J.head, 0, hy, -lean - 0.05);
    const shY = hy - 0.225, shZ = -lean + 0.03; L(J.shL, -0.2 * Math.cos(tw), shY - sway * 0.3, shZ - 0.2 * Math.sin(tw)); L(J.shR, 0.2 * Math.cos(tw), shY + sway * 0.3, shZ + 0.2 * Math.sin(tw));
    L(J.hipL, -0.1, pelvisY - 0.06, 0.03 + c * 0.1); L(J.hipR, 0.1, pelvisY - 0.06, 0.03 + c * 0.1);

    const fwd = new V(-sin, 0, -cos), right = new V(cos, 0, -sin), foot = new V();
    for (const q of [-1, 1]) {
      const a = this.phase + (q > 0 ? Math.PI : 0), sw = Math.cos(a) * stride * 0.62 * m, lift = Math.max(0, Math.sin(a)) * (0.13 + this.speed * 0.028) * m;
      let fx = q * (0.13 + c * 0.05) + this.mx * sw, fy = 0.07 + lift, fz = this.mz * sw + (1 - m) * q * 0.13;
      fy += this.air * (q > 0 ? 0.32 : 0.16); fz += this.air * (q > 0 ? -0.2 : 0.16); if (s > 0) { fx += (q * 0.12 - fx) * s; fy += ((q > 0 ? 0.12 : 0.2) - fy) * s; fz += ((q > 0 ? -0.78 : -0.52) - fz) * s; }
      foot.set(x + fx * cos + fz * sin, y + fy, z - fx * sin + fz * cos);
      bend(j[q < 0 ? J.hipL : J.hipR], foot, THIGH, SHIN, fwd.clone().addScaledVector(right, q * 0.15), j[q < 0 ? J.knL : J.knR], j[q < 0 ? J.ftL : J.ftR]);
    }

    // the rifle: shouldered, or carried across the chest while sprinting
    const rn = Math.max(this.run, this.ready), hold = holdOf(p.weapon.id), rl = p.reload > 0 ? Math.sin(Math.min(1, p.reload / p.reloadAll) * Math.PI) : 0, gp = (pitch * (1 - rn)) - rn * 0.35 - rl * 0.3, gy = yaw + rn * 0.75;
    this.gunQuat.setFromEuler(new T.Euler(gp, gy, rn * 0.25 - rl * 0.35, 'YXZ'));
    const ahead = hold.ahead - rn * (hold.ahead - 0.23), gX = 0.1 - rn * 0.02, gY = shY + 0.0 - rn * 0.13 - rl * 0.06 + Math.sin(pitch) * 0.2, gZ = shZ - ahead; this.gunPos.set(x + gX * cos + gZ * sin, y + gY, z - gX * sin + gZ * cos);
    const grip = (h: number[]) => new V(h[0], h[1], h[2]).applyQuaternion(this.gunQuat).add(this.gunPos), down = new V(0, -1, 0);
    bend(j[J.shR], grip(hold.rh), UPPER_ARM, FOREARM, down.clone().addScaledVector(right, 0.7), j[J.elR], j[J.haR]);
    const hand = grip(hold.lh); hand.y -= rl * 0.12; 
    // the off hand works the GEAR: down to a foot, up in a fist, or across to the other wrist
    if (p.rig >= 0 || (p.active > 0 && p.kit.gear === 'magnet')) {
      const id = p.kit.gear, u = p.rig >= 0 ? Math.sin(Math.min(1, (p.rig / gearOf(id).rig) * 1.4) * Math.PI * 0.5) : 1, to = id === 'magnet' ? [-0.2, hy + 0.12, -0.42] : id === 'kickback' ? [0.05, hy - 0.4, -0.36] : id === 'stick' ? [-0.34, hy - 0.3, -0.1] : id === 'snapback' ? [-0.04, pelvisY + 0.05, -0.2] : [-0.12, pelvisY - 0.35, -0.3];
      hand.lerp(new V(x + to[0] * cos + to[2] * sin, y + to[1], z - to[0] * sin + to[2] * cos), u);
    }
    bend(j[J.shL], hand, UPPER_ARM, FOREARM, down.clone().addScaledVector(right, -0.45), j[J.elL], j[J.haL]);
    // whole-body turns: head over heels in a roll, leaning back when thrown or stuck to a wall
    const tip = (ax: number, az: number, angle: number, cy: number) => { const q = new T.Quaternion().setFromAxisAngle(new V(ax, 0, az).normalize(), angle), c0 = new V(x, y + cy, z); for (const v of j) v.sub(c0).applyQuaternion(q).add(c0); this.gunPos.sub(c0).applyQuaternion(q).add(c0); this.gunQuat.premultiply(q); };
    if (p.roll > 0) tip(p.slideZ, -p.slideX, (1 - p.roll / p.rollAll) * Math.PI * 2, 0.55); else if (p.shove > 0) tip(p.shoveZ, -p.shoveX, 0.5, 1); else if (p.cling && p.cling.y === 0) tip(p.cling.z, -p.cling.x, 0.42, 1.25);
  }
}

/* ---------- falling over ---------- */
const STICKS: [number, number][] = [[0, 1], [1, 3], [1, 4], [3, 4], [1, 2], [3, 9], [4, 10], [3, 10], [4, 9], [2, 9], [2, 10], [9, 10], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14], [0, 3], [0, 4], [0, 2]];
const SIZE = [0.13, 0.12, 0.14, 0.09, 0.09, 0.06, 0.06, 0.05, 0.05, 0.1, 0.1, 0.07, 0.07, 0.06, 0.06];
export class Corpse {
  joints: Joints; age = 0; private prev: Joints; private rest: number[];
  constructor(from: Joints, public accent: number, vel: Vec3, dir: Vec3, head: boolean) {
    this.joints = from.map((v) => v.clone()); const dt = 1 / 60;
    this.prev = this.joints.map((v, i) => { const hit = head ? (i === 0 ? 5.5 : i < 5 ? 2.2 : 0.4) : i < 5 ? 3.2 : 0.7; return new V(v.x - (vel.x * 0.8 + dir.x * hit) * dt, v.y - (vel.y * 0.4 + 0.5 + (head && i === 0 ? 1.2 : 0)) * dt, v.z - (vel.z * 0.8 + dir.z * hit) * dt); });
    this.rest = STICKS.map(([a, b]) => this.joints[a].distanceTo(this.joints[b]));
  }
  step(space: Space, dt: number) {
    this.age += dt; if (this.age > 3.2) return;
    this.joints.forEach((p, i) => { const q = this.prev[i], vx = (p.x - q.x) * 0.992, vy = (p.y - q.y) * 0.992, vz = (p.z - q.z) * 0.992; q.copy(p); p.x += vx; p.y += vy - 15 * dt * dt; p.z += vz; });
    for (let n = 0; n < 6; n++) {
      STICKS.forEach(([a, b], k) => { const A = this.joints[a], B = this.joints[b], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l = Math.hypot(dx, dy, dz) || 1e-5, e = ((l - this.rest[k]) / l) * 0.5; A.x += dx * e; A.y += dy * e; A.z += dz * e; B.x -= dx * e; B.y -= dy * e; B.z -= dz * e; });
      // knees and elbows can't fold flat, legs can't cross through each other
      const apart = (a: number, b: number, min: number) => { const A = this.joints[a], B = this.joints[b], d = B.clone().sub(A), l = d.length() || 1e-5; if (l < min) { d.multiplyScalar(((l - min) / l) * 0.5); A.add(d); B.sub(d); } };
      apart(9, 13, 0.5); apart(10, 14, 0.5); apart(3, 7, 0.28); apart(4, 8, 0.28); apart(11, 12, 0.16); apart(13, 14, 0.16); apart(0, 9, 0.62); apart(0, 10, 0.62);
    }
    this.joints.forEach((p, i) => {
      const r = SIZE[i], q = this.prev[i], was = { x: p.x, z: p.z }, body = { x: p.x, y: p.y - r, z: p.z };
      space.resolve(body, r * 2, 0.12, r); p.x = body.x; p.z = body.z; if (p.x !== was.x || p.z !== was.z) { q.x += (p.x - q.x) * 0.6; q.z += (p.z - q.z) * 0.6; }
      const f = space.floor(p.x, p.y - r, p.z, 0.2, 0.02) + r; if (p.y < f) { p.y = f; q.y = p.y + (p.y - q.y) * -0.1; q.x += (p.x - q.x) * 0.35; q.z += (p.z - q.z) * 0.35; }
    });
  }
}

/* ---------- drawing: one draw call per body part, however many people are on screen ---------- */
type Part = { shell: T.InstancedMesh; accent?: T.InstancedMesh; n: number };
export class Crowd {
  private parts: Record<string, Part> = {}; private m = new T.Matrix4(); private c = new T.Color();
  constructor(scene: T.Object3D) {
    const shell = skin('#8f9698', 0.62, 0.1), dark = '#2a2e31';
    // a cheap second colour: dark joints are part of the same mesh, painted through vertex colours
    const mat = shell.clone(); mat.vertexColors = true; const glowing = new T.MeshBasicMaterial({ color: '#ffffff' });
    const tint = (g: T.BufferGeometry, col: string) => { const G = g.index ? g.toNonIndexed() : g, k = new T.Color(col), n = G.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); G.setAttribute('color', new T.BufferAttribute(a, 3)); return G; };
    const ball = (r: number, y: number, z = 0) => tint(new T.SphereGeometry(r, 12, 8).translate(0, y, z), dark), tube = (r1: number, r2: number, a: number, b: number, col = '#ffffff') => tint(new T.CylinderGeometry(r2, r1, b - a, 12).translate(0, (a + b) / 2, 0), col), slab = (w: number, h: number, d: number, x: number, y: number, z: number, r: number, col = '#ffffff') => tint(rbox(w, h, d, r).translate(x, y, z) as T.BufferGeometry, col);
    const part = (name: string, per: number, geos: T.BufferGeometry[], accents?: T.BufferGeometry[]) => {
      const mk = (g: T.BufferGeometry, m: T.Material) => { const I = new T.InstancedMesh(g, m, MAX * per); I.count = 0; I.frustumCulled = false; scene.add(I); return I; };
      const sh = mk(mergeGeometries(geos)!, mat); sh.castShadow = sh.receiveShadow = true; const p: Part = { shell: sh, n: 0 };
      if (accents) { p.accent = mk(mergeGeometries(accents.map((g) => (g.index ? g.toNonIndexed() : g)))!, glowing); p.accent.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * per * 3).fill(1), 3); }
      this.parts[name] = p;
    };
    // +y runs along the bone, -z faces forward
    part('head', 1, [slab(0.19, 0.24, 0.23, 0, 0.02, 0, 0.085), slab(0.2, 0.09, 0.24, 0, 0.075, 0.004, 0.04, '#6f777a'), slab(0.165, 0.075, 0.03, 0, 0.012, -0.108, 0.014, dark), slab(0.1, 0.07, 0.05, 0, -0.07, -0.095, 0.02, dark), tube(0.05, 0.05, -0.2, -0.08, dark)], [rbox(0.13, 0.012, 0.012, 0.004).translate(0, 0.018, -0.124)]);
    part('chest', 1, [slab(0.4, 0.37, 0.22, 0, 0.305, 0, 0.07), slab(0.36, 0.26, 0.1, 0, 0.3, -0.1, 0.03, '#565d5f'), slab(0.28, 0.32, 0.12, 0, 0.3, 0.14, 0.03, '#4a5052'), slab(0.29, 0.2, 0.19, 0, 0.1, 0, 0.06, dark), ...[-0.11, 0, 0.11].map((x) => slab(0.09, 0.11, 0.06, x, 0.14, -0.13, 0.015, '#3d4345'))], [rbox(0.2, 0.022, 0.01, 0.004).translate(0, 0.38, -0.152), rbox(0.05, 0.2, 0.01, 0.004).translate(0, 0.3, 0.203)]);
    part('pelvis', 1, [slab(0.3, 0.2, 0.2, 0, -0.02, 0, 0.06), slab(0.33, 0.06, 0.23, 0, 0.06, 0, 0.02, dark), slab(0.08, 0.13, 0.1, 0.17, -0.04, 0, 0.02, dark)]);
    part('upperArm', 2, [ball(0.075, 0), tube(0.062, 0.05, 0.02, 0.27)], [new T.CylinderGeometry(0.0625, 0.064, 0.035, 14).translate(0, 0.09, 0)]);
    part('foreArm', 2, [ball(0.052, 0), tube(0.05, 0.036, 0.03, 0.24), slab(0.075, 0.12, 0.045, 0, 0.31, 0, 0.02, dark)]);
    part('thigh', 2, [ball(0.088, 0), tube(0.088, 0.062, 0.02, 0.42)]);
    part('shin', 2, [ball(0.064, 0), slab(0.1, 0.12, 0.06, 0, 0.01, -0.05, 0.02, '#565d5f'), tube(0.058, 0.042, 0.03, 0.42)]);
    part('foot', 2, [slab(0.095, 0.1, 0.27, 0, -0.015, -0.055, 0.035, dark)]);
  }
  begin() { for (const p of Object.values(this.parts)) p.n = 0; }
  private put(name: string, at: T.Vector3, up: T.Vector3, front: T.Vector3, accent: number) {
    const p = this.parts[name]; if (p.n >= p.shell.instanceMatrix.count) return;
    const y = up.clone().normalize(), z = front.clone().negate(); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-6) z.set(y.y, -y.x, 0.01); z.normalize(); const x = y.clone().cross(z);
    this.m.makeBasis(x, y, z).setPosition(at); p.shell.setMatrixAt(p.n, this.m); if (p.accent) { p.accent.setMatrixAt(p.n, this.m); p.accent.setColorAt(p.n, this.c.setHex(accent)); } p.n++;
  }
  draw(j: Joints, accent: number, headFront?: T.Vector3) {
    const across = j[J.shR].clone().sub(j[J.shL]), spine = j[J.neck].clone().sub(j[J.pelvis]), front = spine.clone().cross(across).normalize().negate(); front.negate();
    const f = across.clone().cross(spine).normalize().negate(); const facing = headFront ? (f.dot(headFront) < 0 ? f.negate() : f) : front;
    this.put('head', j[J.head], headFront ? new V(0, 1, 0) : j[J.head].clone().sub(j[J.neck]), headFront ?? facing, accent); this.put('chest', j[J.pelvis], spine, facing, accent);
    const hips = j[J.hipR].clone().sub(j[J.hipL]), hf = spine.clone().cross(hips).normalize(); if (hf.dot(facing) < 0) hf.negate(); this.put('pelvis', j[J.pelvis], spine, hf, accent);
    for (const [a, b, c, d, e, g] of [[J.shL, J.elL, J.haL, J.hipL, J.knL, J.ftL], [J.shR, J.elR, J.haR, J.hipR, J.knR, J.ftR]]) {
      this.put('upperArm', j[a], j[b].clone().sub(j[a]), facing, accent); this.put('foreArm', j[b], j[c].clone().sub(j[b]), facing, accent);
      const shin = j[g].clone().sub(j[e]); this.put('thigh', j[d], j[e].clone().sub(j[d]), hf, accent); this.put('shin', j[e], shin, hf, accent); this.put('foot', j[g], shin.clone().negate().lerp(new V(0, 1, 0), headFront ? 0.75 : 0.1), hf, accent);
    }
  }
  end() { for (const p of Object.values(this.parts)) for (const m of [p.shell, p.accent]) if (m) { m.count = p.n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}
