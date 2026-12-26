// The six newer GEAR through your own eyes: the gesture that sets each one off, and what you go on holding or wearing while it runs.
import * as T from 'three';
import { poly, rbox } from './materials.js';
import { canister, cloak, led, ramp, Shield, ThirdArm } from './devices';
import { gearOf, GX, type GearId } from '../sim/kit';
import type { Player } from '../sim/player';
import { wrap } from '../sim/solid';

const hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }, box = (w: number, h: number, d: number, r = 0.006) => rbox(w, h, d, r) as T.BufferGeometry;
export const isNew = (id: GearId) => ['sleeve', 'double', 'hood', 'ear', 'foam', 'arm'].includes(id);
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
  constructor(hand: () => T.Group) { this.spare = hand; }
  /** made before the match, for whatever this kit carries */
  ready(id: GearId, p?: Player | null) {
    if (id === 'sleeve' && !this.shield) { this.shield = new Shield(); this.held = this.spare(); this.root.add(this.shield.root, this.held); this.shield.root.traverse((o) => { o.castShadow = false; }); this.shield.root.visible = this.held.visible = false; }
    if (id === 'arm') { const w = p?.kit.guns.find((g) => g.id === 'pistol') ?? p?.kit.guns[1], key = w ? w.camo + (w.parts?.join() ?? '') : 'obsidian'; if (!this.arm || this.armKey !== key) { this.arm?.root.removeFromParent(); this.arm = new ThirdArm(w?.id === 'pistol' ? w.camo : 'obsidian', w?.id === 'pistol' ? w.parts ?? [] : []); this.armKey = key; this.arm.root.traverse((o) => { o.castShadow = false; }); this.arm.root.visible = false; this.root.add(this.arm.root); } }
    if (id === 'hood' && !this.rim) { this.rim = new T.Mesh(brim(), this.cloth.mat); this.rim.visible = false; this.root.add(this.rim); }
  }
  parade(on: boolean) { for (const o of [this.shield?.root, this.held, this.arm?.root, this.rim]) if (o) { o.visible = on; if (on) o.position.set(0, 0, -0.4); } if (on) this.shield?.hit(0, 0); else this.shield?.fresh(); if (this.shield) this.shield.set(on ? 1 : 0, on ? 1 : 0, 0.01); }
  /** a fresh life: nothing carried over */
  reset() { this.open = this.up = this.raise = 0; this.seen = 1; this.cloth.off(); this.shield?.fresh(); for (const o of [this.shield?.root, this.held, this.arm?.root, this.rim]) if (o) o.visible = false; }
  /** true while your left hand is on the shield, not the gun */
  busy = false;
  update(p: Player, dt: number, narrow: boolean, yaw: number, pitch: number, dressed: T.Object3D[], calm: number) {
    const id = p.kit.gear, on = p.active > 0, u = p.rig >= 0 ? p.rig / gearOf(id).rig : -1; this.t += dt; this.busy = false;
    const S = this.shield; if (S) {
      const live = id === 'sleeve' && p.alive && (u >= 0 || (on && p.guard > 0)); if (u >= 0 && u < 0.3 && id === 'sleeve') { this.open = 0; if (S.broken || u < 0.1) S.fresh(); } this.open += Math.max(-dt * 3.4, Math.min(dt * 3.2, (live && (u < 0 || u > 0.42) ? 1 : 0) - this.open)); const show = p.alive && (live || this.open > 0.02 || (S.broken && !S.done)) && id === 'sleeve'; S.root.visible = show && (u < 0 || u > 0.1); this.busy = show && u < 0 && on; this.held!.visible = this.busy;
      if (show) { const a = p.aim, run = p.sprinting ? 1 : 0, up = u >= 0 ? ramp(0.02, 0.24, u) : 1; this.raise += (run - this.raise) * Math.min(1, dt * 9); const q = 1 - ramp(0.42, 1, this.open); S.set(this.open, 1 - Math.max(0, p.guard) / GX.sleeve.health, dt); const j = S.jolt * calm;
        // folded it rides on your forearm; open it stands between you and them, turned a little to the left so the sidearm has room
        S.root.position.set(-0.02 + q * 0.2 - a * 0.03, -0.5 + up * 0.5 + q * 0.13 - this.raise * 0.16 + Math.sin(this.t * 1.7) * 0.002 - j * 0.004, -0.02 + (narrow ? -0.34 : 0) + j * 0.03); S.root.rotation.set(-0.02 - this.raise * 0.12 + j * 0.03, 0.4 + a * 0.12 + this.raise * 0.25 - q * 0.12, this.raise * 0.12 + q * 0.4 + j * 0.02, 'YXZ');
        this.held!.position.set(-0.235, -0.27 + S.root.position.y, -0.47 + (narrow ? -0.34 : 0) + j * 0.03); this.held!.rotation.set(-0.35, -0.15, 0.3, 'YXZ'); }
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
