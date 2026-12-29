// The six newer GEAR through your own eyes: the gesture that sets each one off, and what you go on holding or wearing while it runs.
import * as T from 'three';
import { poly, rbox } from './materials.js';
import { canister, cloak, led, lie, ramp, Shield, ThirdArm, Winch } from './devices';
import { gearOf, GX, type GearId } from '../sim/kit';
import type { Player } from '../sim/player';
import { wrap } from '../sim/solid';

const hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }, box = (w: number, h: number, d: number, r = 0.006) => rbox(w, h, d, r) as T.BufferGeometry;
const UP = new T.Vector3(0, 1, 0), SIDE = new T.Vector3(1, 0, 0), q0 = new T.Quaternion(), q1 = new T.Quaternion(), v0 = new T.Vector3(), v1 = new T.Vector3();
export const isNew = (id: GearId) => ['sleeve', 'double', 'hood', 'ear', 'foam', 'arm', 'winch', 'plate', 'specs'].includes(id);
export type Tick = (u: number, inn: number, p: Player, t: number) => void;

/** the hands for each one. `L` and `R` are empty-handed arms; the machine itself, once it is on, is drawn by Worn */
export function gesture(id: GearId, g: T.Group, L: T.Group, R: T.Group): Tick {
  const dark = poly('#23272a', 0.7), shell = poly('#3b4144', 0.55), off = new T.Color('#3a2a12'), on = new T.Color('#ff9a2e').multiplyScalar(2.4), lamp = led('#3a2a12', 1);
  if (id === 'sleeve') return (u) => {
    // the left arm comes up across you, the right fist drives into it, and it goes on up to the grip as the panels run out
    const up = ramp(0, 0.24, u), hit = hump(0.24, 0.38, 0.42, 0.62, u), jolt = hump(0.36, 0.39, 0.42, 0.56, u), go = ramp(0.45, 0.9, u); L.position.set(-0.05 - go * 0.17, -0.58 + up * 0.43 - jolt * 0.045 - go * 0.13, -0.47); L.rotation.set(0.05 - go * 0.3, -0.5 + go * 0.3, 0.6 - go * 0.3, 'YXZ'); L.visible = u < 0.96;
    R.position.set(0.26 - hit * 0.23, -0.6 + ramp(0.04, 0.26, u) * 0.46 - hit * 0.055 - ramp(0.56, 0.9, u) * 0.5, -0.4 - hit * 0.05); R.rotation.set(-0.15, 0.55 + hit * 0.25, -0.5 - hit * 0.5, 'YXZ'); R.visible = true;
  };
  if (id === 'double') {
    // the edge of your collar, with a flat button sewn into it
    const collar = new T.Group(); collar.add(mesh(box(0.3, 0.05, 0.03, 0.014), poly('#4a4d44', 0.98)), mesh(box(0.05, 0.034, 0.016, 0.005), dark, -0.03, 0, -0.018), mesh(new T.CircleGeometry(0.004, 8), lamp, -0.045, 0.008, -0.012)); g.add(collar);
    return (u, inn) => { const tap = hump(0.26, 0.34, 0.36, 0.44, u) + hump(0.46, 0.54, 0.56, 0.66, u), up = ramp(0.02, 0.26, u) * (1 - ramp(0.68, 0.94, u)); lamp.color.lerpColors(off, on, ramp(0.54, 0.57, u)); collar.position.set(-0.02, -0.44 + inn * 0.265 - tap * 0.006, -0.42); collar.rotation.set(-0.5, 0.06, 0.05); L.position.set(-0.09 + tap * 0.03, -0.62 + up * 0.5, -0.42 - tap * 0.012); L.rotation.set(0.42 - tap * 0.18, -0.4, -0.5, 'YXZ'); L.visible = true; };
  }
  if (id === 'hood') return (u) => {
    // both hands go back over your shoulders and come forward with the cloth
    const back = ramp(0.02, 0.32, u), pull = ramp(0.38, 0.68, u), go = ramp(0.74, 0.98, u); for (const [h, s] of [[L, -1], [R, 1]] as const) { h.position.set(s * (0.2 + back * 0.1 - pull * 0.13), -0.55 + back * 0.82 - pull * 0.11 - go * 0.7, -0.4 + back * 0.12 - pull * 0.12); h.rotation.set(0.35 + back * 0.5 - pull * 0.75, s * (0.15 + pull * 0.3), s * (0.35 - pull * 0.5), 'YXZ'); h.visible = true; }
  };
  if (id === 'ear') {
    // a flat disc in the heel of the glove, with one light
    const puck = new T.Group(); puck.add(mesh(new T.CylinderGeometry(0.036, 0.04, 0.014, 20), shell), mesh(new T.CylinderGeometry(0.02, 0.02, 0.018, 16), dark), mesh(new T.CircleGeometry(0.0045, 8).rotateX(-Math.PI / 2), lamp, 0.027, 0.0078, 0)); g.add(puck);
    return (u) => { const up = ramp(0.02, 0.3, u), slam = ramp(0.36, 0.45, u), go = ramp(0.76, 1, u), buzz = slam * (1 - go); lamp.color.lerpColors(off, on, ramp(0.46, 0.5, u)); L.position.set(-0.13 + slam * 0.1, -0.58 + up * 0.58 - slam * 0.17 - go * 0.4 + Math.sin(u * 260) * 0.0012 * buzz, -0.42 - slam * 0.13); L.rotation.set(0.4 - slam * 0.75, -0.15 - slam * 0.15, 0.2 - slam * 0.3, 'YXZ'); L.visible = true; puck.visible = up > 0.1; puck.position.set(0, 0.026, 0.028).applyEuler(L.rotation).add(L.position); puck.rotation.copy(L.rotation); };
  }
  if (id === 'winch') {
    // the left forearm comes up across you, the right hand claps the clamp shut at a third of the way, and the drum runs up
    const W = new Winch(), was = { t: 0 };
    return (u, _inn, _p, t) => { W.strap(L); const dt = Math.min(0.05, Math.max(0, t - was.t)); was.t = t; const up = ramp(0, 0.28, u), clap = hump(0.2, 0.34, 0.4, 0.56, u), jolt = hump(0.33, 0.36, 0.4, 0.52, u), go = ramp(0.84, 1, u); const F = L.userData.along as { at: number[]; to: number[] };
      // placed by the forearm, not the hand: the machine is what you are looking at
      lie(q0, v0.set(F.to[0], F.to[1], F.to[2]), UP).invert(); lie(q1, v0.set(0.86, 0.2, -0.46), v1.set(-0.12, 1, 0.75)).multiply(q0); L.quaternion.copy(q1); L.position.set(0.02 - go * 0.1, -0.62 + up * 0.44 - jolt * 0.018 - go * 0.36, -0.47).sub(v0.set(F.at[0], F.at[1], F.at[2]).applyQuaternion(q1)); L.visible = true;
      R.position.set(0.24 - clap * 0.17, -0.6 + ramp(0.04, 0.24, u) * 0.56 - clap * 0.045 - ramp(0.5, 0.74, u) * 0.55, -0.4 - clap * 0.03); R.rotation.set(-0.75, 0.5 + clap * 0.2, -0.5 - clap * 0.2, 'YXZ'); R.visible = u < 0.8; W.set(u > 0.5 && u < 0.8 ? 26 : 0, true, dt); };
  }
  if (id === 'plate') {
    // fist into palm for the knuckles, the glove fills with charge, then the hand sweeps forward along the floor
    const glow = mesh(new T.SphereGeometry(0.05, 14, 10), new T.MeshBasicMaterial({ color: new T.Color('#62cfff').multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); glow.renderOrder = 5; g.add(glow);
    return (u) => {
      const up = ramp(0, 0.18, u), crack = [0.11, 0.19, 0.26].reduce((n, a) => n + hump(a - 0.03, a, a, a + 0.05, u), 0), hot = ramp(0.3, 0.62, u) * (1 - ramp(0.9, 1, u)), swipe = ramp(0.64, 0.86, u), go = ramp(0.86, 1, u);
      L.position.set(-0.06 - swipe * 0.14, -0.6 + up * 0.42 - swipe * 0.4, -0.42 - crack * 0.01); L.rotation.set(0.2, -0.6, 0.9 - swipe * 0.4, 'YXZ'); L.visible = u < 0.9;
      R.position.set(0.07 - swipe * 0.02, -0.6 + up * 0.44 - crack * 0.02 + swipe * 0.02 - go * 0.5, -0.41 - swipe * 0.28); R.rotation.set(-0.3 + swipe * 1.1, 0.5 - swipe * 0.3, -0.6 + swipe * 0.4, 'YXZ'); R.visible = true;
      glow.position.set(R.position.x - 0.02, R.position.y + 0.03, R.position.z - 0.05); glow.scale.setScalar(0.6 + hot * 0.6 + Math.sin(u * 90) * 0.05 * hot); (glow.material as T.MeshBasicMaterial).opacity = hot * 0.55; glow.visible = hot > 0.01;
    };
  }
  if (id === 'specs') {
    // a pair of glasses comes up in the right hand, the arms click open and they go on
    const specs = new T.Group(), frame = poly('#1c1f22', 0.5), lens = new T.MeshBasicMaterial({ color: new T.Color('#3a8fc0'), transparent: true, opacity: 0.55, depthWrite: false });
    for (const sx of [-1, 1]) specs.add(mesh(box(0.054, 0.03, 0.006, 0.008), frame, sx * 0.033, 0, 0), mesh(box(0.046, 0.023, 0.002, 0.006), lens, sx * 0.033, 0, -0.004), mesh(box(0.004, 0.006, 0.09, 0.002), frame, sx * 0.06, 0.006, 0.045));
    specs.add(mesh(box(0.014, 0.006, 0.004, 0.002), frame, 0, 0.008, 0)); g.add(specs);
    return (u) => {
      const up = ramp(0, 0.3, u), on = ramp(0.36, 0.6, u), go = ramp(0.62, 0.9, u); L.visible = false;
      R.position.set(0.16 - on * 0.14, -0.6 + up * 0.5 + on * 0.1 - go * 0.6, -0.42 + on * 0.2); R.rotation.set(-0.5 + on * 0.6, 0.4, -0.3, 'YXZ'); R.visible = true;
      specs.position.set(R.position.x - 0.05, R.position.y + 0.07, R.position.z - 0.04); specs.rotation.set(0.15 - on * 0.15, -0.3 + on * 0.3, 0); specs.scale.setScalar(1 + on * 0.6); specs.visible = u < 0.6;
      lens.color.lerpColors(new T.Color('#3a8fc0'), new T.Color('#9fe6ff').multiplyScalar(1.6), ramp(0.5, 0.6, u));
    };
  }
  if (id === 'foam') {
    const c = canister(); c.scale.setScalar(0.82); g.add(c); return (u) => { const up = ramp(0.04, 0.34, u), wind = hump(0.36, 0.5, 0.52, 0.66, u), go = ramp(0.6, 0.76, u), end = ramp(0.8, 1, u); L.position.set(-0.17 + go * 0.1, -0.6 + up * 0.44 + wind * 0.07 - end * 0.45, -0.44 + wind * 0.09 - go * 0.3); L.rotation.set(0.1 + wind * 0.45 - go * 0.95, -0.15, 0.1 + wind * 0.2, 'YXZ'); L.visible = true; c.visible = u < 0.74; c.position.set(0.012, 0.03, -0.028).applyEuler(L.rotation).add(L.position); c.rotation.set(L.rotation.x + 0.1, L.rotation.y, L.rotation.z - 0.15, 'YXZ'); };
  }
  // the strap that runs over your right shoulder, and the flat of your left hand landing on it
  const strap = new T.Group(); strap.add(mesh(box(0.07, 0.018, 0.34, 0.006), poly('#4a4d44', 0.98)), mesh(box(0.085, 0.03, 0.055, 0.008), dark, 0, 0.012, -0.03), mesh(new T.CircleGeometry(0.004, 8).rotateX(-Math.PI / 2), lamp, 0.024, 0.0275, -0.03)); g.add(strap);
  return (u, inn) => { const up = ramp(0.02, 0.26, u) * (1 - ramp(0.5, 0.76, u)), slap = hump(0.24, 0.34, 0.38, 0.5, u); lamp.color.lerpColors(off, on, ramp(0.34, 0.37, u)); strap.position.set(0.2, -0.42 + inn * 0.24 * (1 - ramp(0.5, 0.8, u)) - slap * 0.012, -0.42); strap.rotation.set(0.42, -0.12, -0.12); L.position.set(-0.12 + up * 0.29, -0.6 + up * 0.5 - slap * 0.055, -0.42); L.rotation.set(0.2 - slap * 0.3, -0.5 - up * 0.12, -0.45, 'YXZ'); L.visible = true; };
}

/** the edge of the hood as you see it from inside: a rolled hem hanging in an arch over your eyes */
let hem: T.BufferGeometry | null = null; const brim = () => { if (!hem) { hem = new T.TorusGeometry(0.4, 0.034, 7, 40, Math.PI).toNonIndexed(); const P = hem.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, x), f = Math.sin(a * 13) * 0.007 + Math.sin(a * 5 + 1) * 0.006, k = 1 + f / 0.4; P.setXYZ(i, x * k, y * k, P.getZ(i) * 2.4 + f); } hem.computeVertexNormals(); } return hem; };

/** swaps everything solid on a gun or an arm for printing cloth, and back. Lights and glass are left alone */
export class Veiled {
  private was = new Map<T.Mesh, T.Material | T.Material[]>(); readonly mat = cloak(); private roots = new Set<T.Object3D>();
  on(root: T.Object3D) { if (this.roots.has(root)) return; this.roots.add(root); root.traverse((o) => { const m = o as T.Mesh, k = m.material as T.MeshStandardMaterial; if (!m.isMesh || (m as unknown as T.InstancedMesh).isInstancedMesh || Array.isArray(k) || !k.isMeshStandardMaterial || k.transparent || (k.emissive && k.emissive.r + k.emissive.g + k.emissive.b > 0.02) || this.was.has(m)) return; this.was.set(m, k); m.material = this.mat; }); }
  get worn() { return this.roots.size > 0; }
  off() { for (const [m, k] of this.was) m.material = k; this.was.clear(); this.roots.clear(); }
}

/** what stays on you: the shield on your left arm, the arm over your right shoulder, the hood's edge above your eyes */
export class Worn {
  readonly root = new T.Group(); shield: Shield | null = null; arm: ThirdArm | null = null; private armKey = ''; private rim: T.Mesh | null = null; readonly cloth = new Veiled(); private open = 0; private raise = 0; private up = 0; private t = 0; private seen = 1; private held: T.Group | null = null; private v = new T.Vector3(); private spare: () => T.Group;
  /** Winch Glove: it rides on whichever left arm is showing */
  winch: Winch | null = null; private reach: T.Group | null = null; private thrown = 0; private q = new T.Quaternion(); private q2 = new T.Quaternion(); private f = new T.Vector3(); private w = new T.Vector3();
  constructor(hand: () => T.Group) { this.spare = hand; }
  /** made before the match, for whatever this kit carries */
  ready(id: GearId, p?: Player | null) {
    if (id === 'sleeve' && !this.shield) { this.shield = new Shield(); this.held = this.spare(); this.root.add(this.shield.root, this.held); this.shield.root.traverse((o) => { o.castShadow = false; }); this.shield.root.visible = this.held.visible = false; }
    if (id === 'arm') { const w = p?.kit.guns.find((g) => g.category === 'Pistol'), key = w ? w.id + w.camo + (w.parts?.join() ?? '') : 'obsidian'; if (!this.arm || this.armKey !== key) { this.arm?.root.removeFromParent(); this.arm = new ThirdArm(w?.camo ?? 'obsidian', w?.parts ?? [], undefined, w?.id); this.armKey = key; this.arm.root.traverse((o) => { o.castShadow = false; }); this.arm.root.visible = false; this.root.add(this.arm.root); } }
    if (id === 'winch' && !this.winch) { this.winch = new Winch(); this.winch.root.traverse((o) => { o.castShadow = false; }); this.reach = this.spare(); this.reach.visible = false; this.root.add(this.reach); this.winch.strap(this.reach); }
    if (id === 'hood' && !this.rim) { this.rim = new T.Mesh(brim(), this.cloth.mat); this.rim.visible = false; this.root.add(this.rim); }
  }
  parade(on: boolean) { if (on && this.winch && this.reach) { this.winch.root.visible = true; this.winch.hook.visible = true; this.winch.strap(this.reach); } for (const o of [this.shield?.root, this.held, this.reach, this.arm?.root, this.rim]) if (o) { o.visible = on; if (on) o.position.set(0, 0, -0.4); } if (on) this.shield?.hit(0, 0); else this.shield?.fresh(); if (this.shield) this.shield.set(on ? 1 : 0, on ? 1 : 0, 0.01); }
  /** a fresh life: nothing carried over */
  reset() { this.thrown = 0; if (this.reach) this.reach.visible = false; if (this.winch) this.winch.root.visible = false; this.open = this.up = this.raise = 0; this.seen = 1; this.cloth.off(); this.shield?.fresh(); for (const o of [this.shield?.root, this.held, this.arm?.root, this.rim]) if (o) o.visible = false; }
  /** true while your left hand is on the shield, not the gun */
  busy = false;
  update(p: Player, dt: number, narrow: boolean, yaw: number, pitch: number, dressed: T.Object3D[], calm: number, /** the left arm that is on the gun */ grip: T.Object3D | null = null) {
    const id = p.kit.gear, on = p.active > 0, u = p.rig >= 0 ? p.rig / gearOf(id).rig : -1; this.t += dt; this.busy = false;
    const S = this.shield; if (S) {
      const live = id === 'sleeve' && p.alive && (u >= 0 || (on && p.guard > 0)); if (u >= 0 && u < 0.3 && id === 'sleeve') { this.open = 0; if (S.broken || u < 0.1) S.fresh(); } this.open += Math.max(-dt * 3.4, Math.min(dt * 3.2, (live && (u < 0 || u > 0.42) ? 1 : 0) - this.open)); const show = p.alive && (live || this.open > 0.02 || (S.broken && !S.done)) && id === 'sleeve'; S.root.visible = show && (u < 0 || u > 0.1); this.busy = show && u < 0 && on; this.held!.visible = this.busy;
      if (show) { const a = p.aim, run = p.sprinting ? 1 : 0, up = u >= 0 ? ramp(0.02, 0.24, u) : 1; this.raise += (run - this.raise) * Math.min(1, dt * 9); const q = 1 - ramp(0.42, 1, this.open); S.set(this.open, 1 - Math.max(0, p.guard) / GX.sleeve.health, dt); const j = S.jolt * calm;
        // folded it rides on your forearm; open it stands between you and them, turned a little to the left so the sidearm has room
        S.root.position.set(-0.02 + q * 0.2 - a * 0.03, -0.5 + up * 0.5 + q * 0.13 - this.raise * 0.16 + Math.sin(this.t * 1.7) * 0.002 - j * 0.004, -0.02 + (narrow ? -0.34 : 0) + j * 0.03); S.root.rotation.set(-0.02 - this.raise * 0.12 + j * 0.03, 0.4 + a * 0.12 + this.raise * 0.25 - q * 0.12, this.raise * 0.12 + q * 0.4 + j * 0.02, 'YXZ');
        this.held!.position.set(-0.235, -0.27 + S.root.position.y, -0.47 + (narrow ? -0.34 : 0) + j * 0.03); this.held!.rotation.set(-0.35, -0.15, 0.3, 'YXZ'); }
    }
    const N = this.winch; if (N) {
      const live = id === 'winch' && p.alive && on, hook = live ? p.reel?.hook : undefined; this.thrown += Math.max(-dt * 5, Math.min(dt * 11, (hook ? 1 : 0) - this.thrown)); const out = this.thrown > 0.02 && id === 'winch' && p.alive; this.reach!.visible = out; if (out) this.busy = true; N.root.visible = live || out; if (N.root.visible) { if (out) N.strap(this.reach!); else if (grip) N.strap(grip); N.set(hook ? (p.reel!.gone < 0.6 ? 70 : -58) : this.thrown > 0.3 ? -80 : 0, !hook && this.thrown < 0.45, dt); }
      if (out) {
        // the forearm swings up and points down the cable, whichever way you look
        if (hook) { this.f.set(hook.x - p.x, hook.y - (p.y + p.eye), hook.z - p.z).applyAxisAngle(UP, -yaw).applyAxisAngle(SIDE, -pitch).normalize(); this.f.z = Math.min(this.f.z, -0.45); this.f.y += 0.1; this.f.x += 0.2; this.f.normalize(); } const k = ramp(0, 1, this.thrown), F = this.reach!.userData.fore as { at: number[]; to: number[] }, tug = hook ? Math.sin(this.t * 41) * 0.0022 * calm : 0;
        lie(this.q, this.w.set(F.to[0], F.to[1], F.to[2]), UP).invert(); lie(this.q2, this.f, this.w.set(-0.22, 1, 0)).multiply(this.q); this.reach!.quaternion.copy(this.q2); const far = narrow ? -0.62 : -0.46; this.reach!.position.set((narrow ? -0.13 : -0.2) + this.f.x * 0.06 + tug, -0.5 + k * 0.34 + this.f.y * 0.07 + tug, far + (1 - k) * 0.12);
      }
    }
    const A = this.arm; if (A) {
      const live = id === 'arm' && p.alive && ((u > 0.36) || on); this.up += Math.max(-dt * 2.6, Math.min(dt * 1.9, (live ? 1 : 0) - this.up)); A.root.visible = p.alive && this.up > 0.02 && id === 'arm'; if (A.root.visible) { A.root.position.set(narrow ? 0.26 : 0.32, narrow ? 0.14 : 0.03, narrow ? -0.25 : 0.1); this.v.set(narrow ? -0.12 : -0.07, narrow ? 0.12 : 0.085, -0.66); const sw = Math.max(-0.9, Math.min(0.9, wrap(p.armYaw - yaw))); A.set(this.up, this.v, on ? sw : 0, on ? Math.max(-0.6, Math.min(0.6, p.armPitch - pitch)) : 0, dt, this.t); }
    }
    if (this.rim) {
      const live = id === 'hood' && p.alive && (on || u > 0.36), down = live ? (u >= 0 ? ramp(0.38, 0.68, u) * 1.35 - ramp(0.7, 0.98, u) * 0.35 : 1) : 0; this.raise += (down - this.raise) * Math.min(1, dt * (live ? 22 : 7)); this.rim.visible = this.raise > 0.03 && id === 'hood'; this.rim.position.set(0, (narrow ? 0.03 : -0.065) + (1 - this.raise) * 0.24, narrow ? -0.72 : -0.42); this.rim.rotation.set((1 - this.raise) * 0.5, 0, 0); this.rim.scale.set(narrow ? 0.62 : 1.25, narrow ? 1.12 : 0.88, 1);
      // your own sleeves and gun print too, so you can read off them how well hidden you are. They never go so far that you lose them
      const worn = id === 'hood' && p.alive && on, to = worn ? 0.36 + p.veil * 0.64 : 1; this.seen += (to - this.seen) * Math.min(1, dt * 7); this.cloth.mat.seen.value = this.seen; this.cloth.mat.drift.value = calm < 1 ? 0 : this.t * (2 + Math.hypot(p.vx, p.vz) * 3); if (worn) for (const o of dressed) this.cloth.on(o); else if (this.cloth.worn && this.seen > 0.97) this.cloth.off();
    }
  }
}
