// How a soldier stands, runs, slides and falls. What they look like is in operators.ts.
// Everything is posed from fifteen joints, so the same drawing code shows a running player or a falling one.
import * as T from 'three';
import { BONE, BONES, Squad, type OperatorId } from './operators';
import type { Player } from '../sim/player';
import { holdOf } from './armory';
import { BLADE } from '../sim/weapons';
import type { Space, Vec3 } from '../sim/solid';
import { GX, gearOf } from '../sim/kit';
import { rolled } from '../sim/gear';
import { skinColours, skinFx } from './skins';
import { moteCount } from './skinfx';
import { Motes } from './motes';

const V = T.Vector3;
export const J = { head: 0, neck: 1, pelvis: 2, shL: 3, shR: 4, elL: 5, elR: 6, haL: 7, haR: 8, hipL: 9, hipR: 10, knL: 11, knR: 12, ftL: 13, ftR: 14 } as const;
export type Joints = T.Vector3[];
const UPPER_ARM = 0.275, FOREARM = 0.335, THIGH = 0.45, SHIN = 0.45, MAX = 24;
export const newJoints = (): Joints => Array.from({ length: 15 }, () => new V());

/** throwaway vectors for one pose: handed out from the front again each time, so a match full of people makes no garbage */
const spare = Array.from({ length: 160 }, () => new V()); let used = 0;
const vec = (x: number, y: number, z: number) => spare[used++ % 160].set(x, y, z), dup = (v: T.Vector3) => spare[used++ % 160].copy(v);
const EUL = new T.Euler(), TURN = new T.Quaternion();

/** solve an elbow or knee: where the middle joint goes so both bones reach */
function bend(a: T.Vector3, target: T.Vector3, l1: number, l2: number, pole: T.Vector3, mid: T.Vector3, end: T.Vector3) {
  const d = dup(target).sub(a), L = Math.min(l1 + l2 - 0.004, Math.max(0.05, d.length())); d.normalize(); end.copy(a).addScaledVector(d, L);
  const along = (l1 * l1 - l2 * l2 + L * L) / (2 * L), out = Math.sqrt(Math.max(0, l1 * l1 - along * along)), side = dup(pole).addScaledVector(d, -pole.dot(d)).normalize();
  mid.copy(a).addScaledVector(d, along).addScaledVector(side, out);
}

export class Figure {
  joints = newJoints();
  gunPos = new V(); gunQuat = new T.Quaternion();
  /** Dual wield: the gun in the left hand. It hangs at the hip while that hand is busy */
  twin = false; gun2Pos = new V(); gun2Quat = new T.Quaternion(); private stow = 0;
  private phase = 0; private crouch = 0; private slide = 0; private run = 0; private air = 0; private speed = 0; private mx = 0; private mz = 0; private hurt = 0;
  /** 1 = rifle held across the chest, standing easy (the menu) */
  ready = 0;
  private fed = 0; /** struck by a round going along `d`, which knocks the shoulders that way and twists them, more for the head */ flinch(d?: { x: number; z: number }, head = false) { this.hurt = 1; if (d || !head) { this.hx = d?.x ?? 0; this.hz = d?.z ?? 0; } this.hh = head ? 1 : 0; this.ht = Math.random() < 0.5 ? -1 : 1; } private hx = 0; private hz = 0; private hh = 0; private ht = 1;

  pose(p: Player, x: number, y: number, z: number, yaw: number, pitch: number, dt: number) {
    if (p.climb) yaw = p.climbYaw; used = 0; const k = (r: number) => 1 - Math.exp(-r * dt), sin = Math.sin(yaw), cos = Math.cos(yaw), sp = Math.hypot(p.vx, p.vz);
    this.crouch += ((p.roll > 0 || (p.crouching && p.slide <= 0) ? 1 : p.rig >= 0 && ['boots', 'stim', 'knees'].includes(p.kit.gear) ? 0.4 : p.rig >= 0 && p.kit.gear === 'ear' ? 1 : 0) - this.crouch) * k(13); this.slide += ((p.slide > 0 ? 1 : 0) - this.slide) * k(16); this.run += ((p.sprinting ? 1 : 0) - this.run) * k(10); this.air += ((p.grounded ? 0 : 1) - this.air) * k(14); this.hurt *= Math.exp(-dt * 9);
    this.speed += ((p.grounded && p.roll <= 0 ? sp : 0) - this.speed) * k(p.roll > 0 ? 30 : 12);  this.fed += ((p.reload > 0 ? 0.8 : 0) - this.fed) * k(9);
    // movement direction as seen by the body, so strafing legs cross properly
    const lx = p.vx * cos - p.vz * sin, lz = p.vx * sin + p.vz * cos; if (sp > 0.3) { this.mx += (lx / sp - this.mx) * k(12); this.mz += (lz / sp - this.mz) * k(12); }
    const stride = 0.55 + this.speed * 0.13; this.phase += (this.speed * dt * Math.PI) / (stride * 1.25);

    const c = this.crouch, s = this.slide, run = this.run, m = Math.min(1, this.speed / 3), bob = Math.abs(Math.sin(this.phase)) * 0.045 * m;
    const headY = p.height > 1.5 && c < 0.5 ? 1.63 : 0, hy = (headY || 1.63) * (1 - Math.max(c, s)) + 1.05 * c * (1 - s) + 0.85 * s - bob * 0.5, lean = 0.05 + run * 0.2 + this.speed * 0.012 - s * 0.32 + this.hurt * (this.hx || this.hz ? 0 : -0.08), jx = this.hx * this.hurt, jz = this.hz * this.hurt;
    const j = this.joints, L = (i: number, X: number, Y: number, Z: number) => j[i].set(x + X * cos + Z * sin, y + Y, z - X * sin + Z * cos);
    const pelvisY = 1.0 * (1 - Math.max(c, s)) + 0.52 * c * (1 - s) + 0.3 * s - bob, tw = 0.35 * (1 - Math.max(run, this.ready) * 0.6) + this.ht * this.hurt * 0.34 * (jx || jz ? 1 : 0), sway = Math.sin(this.phase) * 0.05 * m;
    L(J.pelvis, 0, pelvisY, 0.03 + c * 0.1 + s * 0.05); L(J.neck, 0, hy - 0.19, -lean + 0.02); L(J.head, 0, hy, -lean - 0.05); const snap = 0.1 + this.hh * 0.09; j[J.head].x += jx * snap; j[J.head].z += jz * snap; j[J.head].y -= this.hurt * 0.04; j[J.neck].x += jx * 0.085; j[J.neck].z += jz * 0.085;
    const shY = hy - 0.225, shZ = -lean + 0.03; L(J.shL, -0.19 * Math.cos(tw), shY - sway * 0.3, shZ - 0.19 * Math.sin(tw)); L(J.shR, 0.19 * Math.cos(tw), shY + sway * 0.3, shZ + 0.19 * Math.sin(tw)); for (const i of [J.shL, J.shR]) { j[i].x += jx * 0.08; j[i].z += jz * 0.08; }
    L(J.hipL, -0.1, pelvisY - 0.06, 0.03 + c * 0.1); L(J.hipR, 0.1, pelvisY - 0.06, 0.03 + c * 0.1);

    const fwd = vec(-sin, 0, -cos), right = vec(cos, 0, -sin), foot = new V();
    for (const q of [-1, 1]) {
      const a = this.phase + (q > 0 ? Math.PI : 0), sw = Math.cos(a) * stride * 0.62 * m, lift = Math.max(0, Math.sin(a)) * (0.13 + this.speed * 0.028) * m;
      let fx = q * (0.13 + c * 0.05 + this.ready * 0.05) + this.mx * sw, fy = 0.07 + lift, fz = this.mz * sw + (1 - m) * q * 0.13;
      fy += this.air * (q > 0 ? 0.32 : 0.16); fz += this.air * (q > 0 ? -0.2 : 0.16); if (s > 0) { fx += (q * 0.12 - fx) * s; fy += ((q > 0 ? 0.12 : 0.2) - fy) * s; fz += ((q > 0 ? -0.78 : -0.52) - fz) * s; }
      foot.set(x + fx * cos + fz * sin, y + fy, z - fx * sin + fz * cos);
      bend(j[q < 0 ? J.hipL : J.hipR], foot, THIGH, SHIN, dup(fwd).addScaledVector(right, q * 0.15), j[q < 0 ? J.knL : J.knR], j[q < 0 ? J.ftL : J.ftR]);
    }

    // the rifle: shouldered, or carried across the chest while sprinting
    const W = p.blade ? BLADE : p.weapon, rn = Math.max(this.run, this.ready), two = !!W.parts?.includes('dual'), hold = holdOf(W.id), rl = W.shells ? this.fed : p.reload > 0 ? Math.sin(Math.min(1, p.reload / p.reloadAll) * Math.PI) : 0, gp = (pitch * (1 - rn)) - rn * 0.35 - rl * 0.3, gy = yaw + rn * (two ? 0.2 : 0.75);
    this.gunQuat.setFromEuler(EUL.set(gp, gy, rn * 0.25 - rl * 0.35, 'YXZ'));
    const ahead = hold.ahead - rn * (hold.ahead - 0.23), gX = two ? 0.19 : 0.1 - rn * 0.02, gY = shY + 0.0 - rn * 0.13 - rl * 0.06 + Math.sin(pitch) * 0.2, gZ = shZ - ahead; this.gunPos.set(x + gX * cos + gZ * sin, y + gY, z - gX * sin + gZ * cos);
    const grip = (h: number[]) => vec(h[0], h[1], h[2]).applyQuaternion(this.gunQuat).add(this.gunPos), down = vec(0, -1, 0);
    bend(j[J.shR], grip(hold.rh), UPPER_ARM, FOREARM, dup(down).addScaledVector(right, 0.42), j[J.elR], j[J.haR]);
    const hand = grip(hold.lh); hand.y -= rl * 0.12; this.twin = two;
    if (two) {
      // the second gun mirrors the first, and drops to the hip whenever the left hand has something else to do
      const busy = p.rig >= 0 || p.guard > 0 || p.ready >= 0 || p.tossed > 0 || p.knife > 0 || !!p.mantle || (!!p.reel && !p.reel.hook) || (p.active > 0 && p.kit.gear === 'magnet'); this.stow += ((busy ? 1 : 0) - this.stow) * k(18); const w = this.stow;
      this.gun2Quat.setFromEuler(EUL.set(gp, yaw - rn * 0.2, -(rn * 0.25 - rl * 0.35), 'YXZ')); this.gun2Pos.set(x - gX * cos + gZ * sin, y + gY, z + gX * sin + gZ * cos);
      if (w > 0.001) { this.gun2Quat.slerp(TURN.setFromEuler(EUL.set(-1.45, yaw, 0, 'YXZ')), w); this.gun2Pos.lerp(vec(x - 0.21 * cos + 0.02 * sin, y + pelvisY + 0.02, z + 0.21 * sin + 0.02 * cos), w); }
      const h2 = vec(-hold.rh[0], hold.rh[1], hold.rh[2]).applyQuaternion(this.gun2Quat).add(this.gun2Pos), free = vec(x - 0.2 * cos - 0.34 * sin, y + hy - 0.42, z + 0.2 * sin - 0.34 * cos); hand.copy(h2).lerp(free, w);
    }
    // the off hand works the GEAR: down to a foot, up in a fist, or across to the other wrist
    if (p.rig >= 0 || (p.active > 0 && (p.kit.gear === 'magnet' || (p.kit.gear === 'sleeve' && p.guard > 0)))) {
      const id = p.kit.gear, u = p.rig >= 0 ? Math.sin(Math.min(1, (p.rig / gearOf(id).rig) * 1.4) * Math.PI * 0.5) : 1, to = id === 'magnet' ? [-0.2, hy + 0.12, -0.42] : id === 'kickback' ? [0.05, hy - 0.4, -0.36] : id === 'stick' ? [-0.34, hy - 0.3, -0.1] : id === 'snapback' ? [-0.04, pelvisY + 0.05, -0.2] : id === 'sleeve' ? [-0.03, hy - 0.36, -0.5] : id === 'double' ? [-0.07, hy - 0.2, -0.2] : id === 'hood' ? [-0.12, hy + 0.13, -0.08] : id === 'ear' ? [-0.12, 0.06, -0.5] : id === 'foam' ? [-0.34, hy + 0.02, -0.12] : id === 'arm' ? [0.14, hy - 0.16, -0.12] : id === 'winch' ? [-0.02, hy - 0.34, -0.36] : id === 'plate' ? [-0.08, hy - 0.42 + (1 - u) * 0.2, -0.3 - u * 0.32] : id === 'specs' ? [-0.07, hy + 0.17, -0.14] : [-0.12, pelvisY - 0.35, -0.3];
      hand.lerp(vec(x + to[0] * cos + to[2] * sin, y + to[1], z - to[0] * sin + to[2] * cos), u);
    }
    // hauled in: the arm with the winch on it is out straight, down the cable
    if (p.reel?.hook) { const h = p.reel.hook, d = vec(h.x - j[J.shL].x, h.y - j[J.shL].y, h.z - j[J.shL].z), l = d.length() || 1; hand.copy(j[J.shL]).addScaledVector(d, (UPPER_ARM + FOREARM) * 0.93 / l); }
    bend(j[J.shL], hand, UPPER_ARM, FOREARM, dup(down).addScaledVector(right, -0.45), j[J.elL], j[J.haL]);
    // on a ladder: gun on the back, hand over hand, each foot a rung behind the other hand
    if (p.climb) {
      for (const q of [-1, 1]) {
        const t = (((p.y / 0.6 + (q > 0 ? 0.5 : 0)) % 1) + 1) % 1, up = t < 0.7 ? 1 - t / 0.7 : (t - 0.7) / 0.3, back = t > 0.7 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.09 : 0, spot = (X: number, Y: number, Z: number) => vec(x + X * cos + Z * sin, y + Y, z - X * sin + Z * cos);
        bend(j[q < 0 ? J.shL : J.shR], spot(q * 0.19, 1.42 + up * 0.42, -0.34 + back), UPPER_ARM, FOREARM, dup(down).addScaledVector(right, q * 0.7), j[q < 0 ? J.elL : J.elR], j[q < 0 ? J.haL : J.haR]);
        bend(j[q < 0 ? J.hipL : J.hipR], spot(q * 0.12, 0.08 + (1 - up) * 0.4, -0.24 + back), THIGH, SHIN, dup(fwd).addScaledVector(right, q * 0.4), j[q < 0 ? J.knL : J.knR], j[q < 0 ? J.ftL : J.ftR]);
      }
      this.gunQuat.setFromEuler(EUL.set(-1.05, yaw + Math.PI / 2, 0, 'YXZ')); this.gunPos.set(x + 0.2 * sin, y + shY - 0.22, z + 0.2 * cos); if (two) { this.gun2Quat.copy(this.gunQuat); this.gun2Pos.copy(this.gunPos); this.gun2Pos.y -= 0.16; }
    }
    // whole-body turns: head over heels in a roll, leaning back when thrown or stuck to a wall
    const tip = (ax: number, az: number, angle: number, cy: number) => { const q = TURN.setFromAxisAngle(vec(ax, 0, az).normalize(), angle), c0 = vec(x, y + cy, z); for (const v of j) v.sub(c0).applyQuaternion(q).add(c0); this.gunPos.sub(c0).applyQuaternion(q).add(c0); this.gunQuat.premultiply(q); this.gun2Pos.sub(c0).applyQuaternion(q).add(c0); this.gun2Quat.premultiply(q); };
    // tucked up for it: chin down, knees and feet pulled in, nothing trailing
    if (p.roll > 0) { const u = 1 - p.roll / p.rollAll, t = Math.min(1, u * 6, (1 - u) * 6), mid = vec(x, y + 0.5, z); for (const [i, a] of [[0, 0.22], [J.knL, 0.2], [J.knR, 0.2], [J.ftL, 0.42], [J.ftR, 0.42], [J.elL, 0.15], [J.elR, 0.15]]) j[i].lerp(mid, a * t); }
    if (p.roll > 0) { tip(p.slideZ, -p.slideX, rolled(1 - p.roll / p.rollAll, 0.8) * Math.PI * 2 * Math.max(1, Math.round((p.rollAll - GX.knees.time) / GX.knees.metre / GX.knees.turn)), 0.5); /* whatever is lowest is what touches the floor */ const u = 1 - p.roll / p.rollAll, low = Math.min(...j.map((v) => v.y)), d = (y + 0.12 - low) * Math.min(1, u * 6, (1 - u) * 6); for (const v of j) v.y += d; this.gunPos.y += d; this.gun2Pos.y += d; } else if (p.shove > 0) tip(p.shoveZ, -p.shoveX, 0.5, 1); else if (p.cling && p.cling.y === 0) tip(p.cling.z, -p.cling.x, 0.42, 1.25);
  }
}

/* ---------- falling over ---------- */
const STICKS: [number, number][] = [[0, 1], [1, 3], [1, 4], [3, 4], [1, 2], [3, 9], [4, 10], [3, 10], [4, 9], [2, 9], [2, 10], [9, 10], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14], [0, 3], [0, 4], [0, 2]];
const SIZE = [0.13, 0.12, 0.14, 0.09, 0.09, 0.06, 0.06, 0.05, 0.05, 0.1, 0.1, 0.07, 0.07, 0.06, 0.06];
export class Corpse {
  joints: Joints; age = 0; private prev: Joints; private rest: number[];
  constructor(from: Joints, public accent: number, public op: OperatorId, vel: Vec3, dir: Vec3, head: boolean) {
    this.joints = from.map((v) => v.clone()); const dt = 1 / 60, turn = Math.random() < 0.5 ? -1 : 1;
    this.prev = this.joints.map((v, i) => { const side = i === J.shL || i === J.elL || i === J.haL ? -1 : i === J.shR || i === J.elR || i === J.haR ? 1 : 0, hit = head ? (i === 0 ? 7.5 : i === J.neck ? 4.6 : side ? 3.2 : i < 11 ? 1.6 : 0.2) : i === 0 ? 4 : i === J.neck ? 5.6 : side ? 5.4 + side * turn * 1.8 : i < 11 ? 3.8 : 0.9; return new V(v.x - (vel.x * 0.8 + dir.x * hit) * dt, v.y - (vel.y * 0.4 + 0.9 + (head && i === 0 ? 1.2 : 0)) * dt, v.z - (vel.z * 0.8 + dir.z * hit) * dt); });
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

/* ---------- drawing: one draw call per operator, however many people wear it ---------- */
const LIMBS = [[0, J.shL, J.elL, J.haL, J.hipL, J.knL, J.ftL], [1, J.shR, J.elR, J.haR, J.hipR, J.knR, J.ftR]];
export class Crowd {
  private squads = new Map<OperatorId, Squad>(); private c = new T.Color(); private M = Array.from({ length: BONES }, () => new T.Matrix4()); private hang = new T.Matrix4(); last: T.Matrix4[] = []; private q = new T.Matrix4();
  constructor(private scene: T.Object3D, private fine: boolean) {}
  /** build one before it is needed, so nothing stalls mid-match */
  ready(id: OperatorId) { let s = this.squads.get(id); if (!s) { s = new Squad(id, MAX, this.fine); this.squads.set(id, s); this.scene.add(s.mesh); } return s; }
  /** drifting light around machine-mind skins, built only where the graphics setting draws it */
  private motes: Motes | null = null; private wearers = 0;
  begin() { for (const s of this.squads.values()) s.begin(); const want = moteCount(); if (this.motes && this.motes.each !== want) { this.motes.dispose(); this.motes = null; } if (!this.motes && want) { this.motes = new Motes(want); this.scene.add(this.motes.points); } this.motes?.begin(); this.wearers = 0; }
  private set(b: number, at: T.Vector3, up: T.Vector3, front: T.Vector3) { const y = dup(up).normalize(), z = dup(front).negate(); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-6) z.set(y.y, -y.x, 0.01); z.normalize(); this.M[b].makeBasis(dup(y).cross(z), y, z).setPosition(at); }
  /** `move` is how fast they are going, for the cloak; `t` keeps it breathing when they stand still; `skin` is one of their five from GEAR Cases, or 0 */
  draw(j: Joints, accent: number, op: OperatorId, headFront?: T.Vector3, move?: { x: number; y: number; z: number }, t = 0, hide = 0, skin = 0) {
    used = 0; let S = this.ready(op); /* still downloading: anyone who is here stands in, because an enemy nobody can see is worse than two who look alike */ if (!S.loaded) for (const q of this.squads.values()) if (q.loaded && q.n < MAX) { S = q; break; } if (S.n >= MAX) return; const across = dup(j[J.shR]).sub(j[J.shL]), spine = dup(j[J.neck]).sub(j[J.pelvis]), f = dup(across).cross(spine).normalize().negate(), facing = headFront ? (f.dot(headFront) < 0 ? f.negate() : f) : dup(spine).cross(across).normalize();
    this.set(BONE.head, j[J.head], headFront ? vec(0, 1, 0).addScaledVector(headFront, 0.1) : dup(j[J.head]).sub(j[J.neck]), headFront ?? facing); this.set(BONE.chest, j[J.pelvis], spine, facing);
    const hips = dup(j[J.hipR]).sub(j[J.hipL]), hf = dup(spine).cross(hips).normalize(); if (hf.dot(facing) < 0) hf.negate(); this.set(BONE.pelvis, j[J.pelvis], spine, hf); const side0 = dup(across).normalize(), upward = dup(spine).normalize();
    for (const [k, a, b, c, d, e, g] of LIMBS) {
      // an elbow has an inside and an outside, and a wrist turns: the arm's front is the crease of the elbow, the hand's is its thumb
      const ua = dup(j[b]).sub(j[a]).normalize(), fa = dup(j[c]).sub(j[b]).normalize(), thumb = headFront ? (k ? dup(upward).multiplyScalar(0.9).addScaledVector(side0, -0.4) : dup(side0).multiplyScalar(-0.8).addScaledVector(upward, 0.5)) : dup(facing), crease = dup(ua).negate(); crease.addScaledVector(fa, -crease.dot(fa)).addScaledVector(facing, 0.02).normalize(); const th = dup(thumb).addScaledVector(fa, -thumb.dot(fa)).normalize();
      this.set(BONE.uaL + k, j[a], ua, dup(fa).addScaledVector(facing, 0.04)); this.set(BONE.faL + k, j[b], fa, crease.add(th)); this.set(BONE.haL + k, j[c], fa, th);
      const shin = dup(j[g]).sub(j[e]); this.set(BONE.thL + k, j[d], dup(j[e]).sub(j[d]), hf); this.set(BONE.shL + k, j[e], shin, hf); this.set(BONE.ftL + k, j[g], dup(shin).negate().lerp(vec(0, 1, 0), headFront ? 0.75 : 0.1), hf);
    }
    // the cloak hangs from the collar and streams out behind
    const right = across.normalize(), ahead = move ? move.x * facing.x + move.z * facing.z : 0, side = move ? move.x * right.x + move.z * right.z : 0, lift = move ? Math.max(-0.3, Math.min(0.9, -move.y * 0.09)) : 0, back = Math.max(-0.12, Math.min(0.75, ahead * 0.085 + lift)) + Math.sin(t * 1.3) * 0.02 + Math.sin(t * 9) * Math.min(0.05, Math.abs(ahead) * 0.009), roll = Math.max(-0.3, Math.min(0.3, side * 0.05)) + Math.sin(t * 0.9 + 1) * 0.015;
    this.hang.makeTranslation(0, 0.42, 0).multiply(this.q.makeRotationFromEuler(EUL.set(-back, 0, -roll, 'XYZ'))).multiply(this.q.makeTranslation(0, -0.42, 0)); this.M[BONE.cape].copy(this.M[BONE.chest]).multiply(this.hang);
    this.last = this.M; this.M.forEach((m, b) => S.bone(b, m)); S.next(this.c.setHex(accent), hide, S.id === op ? skin : 0); if (this.motes && skin && S.id === op && hide < 0.5 && skinFx(op, skin)) this.motes.add(dup(j[J.ftL]).lerp(j[J.ftR], 0.5), j[J.head], skinColours(op, skin)!.light2, ++this.wearers);
  }
  end() { for (const s of this.squads.values()) s.end(); this.motes?.end(); }
}
