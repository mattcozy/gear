// Putting GEAR on, seen through your own eyes: a boot button, a rip-off knob, a shrugged jacket, slapped knees, a charged fist, tightened gloves, a punched buckle.
import * as T from 'three';
import { flatMetal, poly, puff, rbox } from './materials.js';
import { arm } from './guns.js';
import { gearOf, type GearId } from '../sim/kit';
import type { Player } from '../sim/player';
import { gesture, isNew, Worn } from './gearview2';

const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));
const glow = (color: string, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
export const HOT = '#ff9a2e', COLD = '#8fd0ff';

let shared: Record<string, T.Material> | null = null;
const mats = () => (shared ??= { dark: poly('#23272a', 0.7), shell: poly('#3b4144', 0.55), steel: flatMetal('#a4abb0', 0.3, 0.75), paint: poly('#d9a22a', 0.5), cloth: poly('#66685a', 0.98) });
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const box = (w: number, h: number, d: number, r = 0.008) => rbox(w, h, d, r) as T.BufferGeometry, cyl = (a: number, b: number, h: number, n = 18) => new T.CylinderGeometry(a, b, h, n);

/** a leg pulled up into view: boot, ankle and shin. Toe points away from you. */
function leg(): T.Group {
  const M = mats(), g = new T.Group();
  g.add(mesh(box(0.1, 0.075, 0.27, 0.03), M.dark, 0, 0, -0.03), mesh(box(0.092, 0.06, 0.12, 0.028), M.shell, 0, 0.022, -0.115), mesh(box(0.104, 0.11, 0.13, 0.035), M.dark, 0, 0.055, 0.055), mesh(box(0.112, 0.022, 0.29, 0.008), M.shell, 0, -0.044, -0.03));
  for (let i = 0; i < 3; i++) g.add(mesh(box(0.06, 0.008, 0.011, 0.003), M.shell, 0, 0.06 + i * 0.004, -0.08 + i * 0.03, 0.4));
  g.add(mesh(cyl(0.062, 0.05, 0.34), M.cloth, 0, 0.17, 0.2, 1.0), mesh(cyl(0.056, 0.055, 0.03), M.dark, 0, 0.108, 0.095, 1.0)); return g;
}
function pad(): T.Group { const M = mats(), g = new T.Group(); g.add(mesh(box(0.15, 0.055, 0.17, 0.027), M.shell), mesh(box(0.105, 0.03, 0.12, 0.014), M.steel, 0, 0.026, -0.005), mesh(cyl(0.085, 0.1, 0.5), M.cloth, 0, -0.045, 0.25, Math.PI / 2 - 0.12), mesh(box(0.165, 0.02, 0.03, 0.006), M.dark, 0, 0.005, 0.07)); return g; }

export class GearView {
  readonly root = new T.Group(); private left = new T.Group(); private right = new T.Group(); private sets = new Map<GearId, { g: T.Group; tick: (u: number, inn: number, p: Player, t: number) => void }>(); private t = 0; private was = -1; private after = 0; private fist = 0; private punch = 0; /** the moment it switches on: a cold flash off the suit that fades in half a second */ private flare = 0; private rigging = false;
  private halo: T.Sprite; /** hung on the camera, not on the hands: a light that comes and goes makes every surface in the map rebuild its shader */ readonly lamp = new T.PointLight(COLD, 0, 3, 1.6);
  constructor() {
    const hand = (s: number) => arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', s) as T.Group; const l = hand(-1); this.left.add(l); this.left.userData.along = l.userData.fore; this.right.add(hand(1)); this.root.add(this.left, this.right); this.root.visible = false;
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: puff('flash'), color: new T.Color(COLD).multiplyScalar(2.2), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); this.root.add(this.halo);
  }
  /** what the newer ones leave on you while they run. It hangs beside the hands, not in them */
  readonly worn = new Worn(() => arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', -1) as T.Group);
  /** the charged fist lets go */
  release() { this.punch = 1; }

  private build(id: GearId) {
    const had = this.sets.get(id); if (had) return had; const g = new T.Group(), M = mats(), L = this.left, R = this.right; let tick: (u: number, inn: number, p: Player, t: number) => void = () => {};
    if (isNew(id)) tick = gesture(id, g, L, R);
    else if (id === 'boots') {
      const f = leg(), lit = glow('#5a3a12'), hot = new T.Color(HOT).multiplyScalar(2.6), cool = new T.Color('#4a3216'), button = mesh(cyl(0.019, 0.019, 0.014), lit, -0.056, 0.028, 0.02, 0, 0, Math.PI / 2), strip = mesh(box(0.006, 0.008, 0.18, 0.002), lit, -0.0545, -0.026, -0.03), springs: T.Mesh[] = [];
      for (const z of [-0.12, -0.03, 0.06]) for (const x of [-0.03, 0.03]) { const s = mesh(cyl(0.013, 0.013, 0.05), M.steel, x, -0.07, z); springs.push(s); f.add(s); } const sole = mesh(box(0.105, 0.014, 0.28, 0.005), M.paint, 0, -0.06, -0.03); f.add(button, strip, sole, mesh(cyl(0.026, 0.026, 0.006), M.dark, -0.052, 0.028, 0.02, 0, 0, Math.PI / 2)); g.add(f);
      tick = (u, inn) => {
        const on = ramp(0.5, 0.56, u), push = hump(0.4, 0.5, 0.55, 0.66, u); lit.color.lerpColors(cool, hot, on); button.position.x = -0.056 + push * 0.008; const pop = on * (1 + Math.sin(Math.min(1, ramp(0.5, 0.85, u)) * 9) * 0.25 * (1 - ramp(0.6, 0.95, u)));
        springs.forEach((s) => { s.scale.y = 0.3 + pop * 0.9; s.position.y = -0.055 - pop * 0.022; }); sole.position.y = -0.062 - pop * 0.045; f.position.set(0.02, -0.55 + inn * 0.4 + pop * 0.03, -0.5); f.rotation.set(0.25, 0.75, -0.06, 'YXZ');
        const h = ramp(0.16, 0.4, u) * (1 - ramp(0.66, 0.9, u)); L.position.set(-0.35 + h * 0.23 + push * 0.018, -0.62 + h * 0.5, -0.36 - h * 0.1); L.rotation.set(-0.2, -0.75, -0.5 + push * 0.12, 'YXZ'); L.visible = true;
      };
    } else if (id === 'stim') {
      const f = leg(), lit = glow('#2a2018'), hot = new T.Color(HOT).multiplyScalar(3), cool = new T.Color('#3a2a1c'), pod = new T.Group(), knob = new T.Group(); pod.add(mesh(cyl(0.032, 0.036, 0.13), M.shell, 0, 0, 0, Math.PI / 2), mesh(cyl(0.028, 0.02, 0.03), M.steel, 0, 0, 0.078, Math.PI / 2), mesh(cyl(0.021, 0.021, 0.006), lit, 0, 0, 0.093, Math.PI / 2), mesh(box(0.05, 0.012, 0.07, 0.004), M.paint, 0, 0.034, 0)); pod.position.set(-0.075, 0.05, 0.05);
      knob.add(mesh(cyl(0.025, 0.028, 0.026, 8), M.paint, 0, 0, 0, 0, 0, Math.PI / 2), mesh(box(0.012, 0.012, 0.045, 0.003), M.dark, -0.016, 0, 0)); f.add(pod); g.add(f, knob); const spot = new T.Vector3();
      tick = (u, inn, _, t) => {
        const turn = ramp(0.36, 0.6, u), rip = ramp(0.66, 0.84, u), on = ramp(0.66, 0.7, u); lit.color.lerpColors(cool, hot, on * (0.8 + Math.random() * 0.2)); f.position.set(0.05 + (on > 0 ? Math.sin(t * 90) * 0.0025 : 0), -0.55 + inn * 0.39, -0.5); f.rotation.set(0.25, 0.7, -0.05, 'YXZ'); f.updateMatrix(); spot.set(-0.123, 0.05, 0.05).applyMatrix4(f.matrix);
        knob.position.set(spot.x - rip * 0.22, spot.y + rip * 0.2 - ramp(0.84, 1, u) * 0.4, spot.z + rip * 0.12); knob.rotation.set(turn * 2.4 + rip * 2, 0.7, 0, 'YXZ'); const h = ramp(0.12, 0.33, u); L.position.set(knob.position.x - 0.028 - (1 - h) * 0.2, knob.position.y - (1 - h) * 0.4, knob.position.z + 0.02); L.rotation.set(-0.25 + turn * 0.75, -0.75, -0.35 - rip * 0.5, 'YXZ'); L.visible = true;
      };
    } else if (id === 'knees') {
      const a = pad(), b = pad(), lit = glow('#5a3a12'), hot = new T.Color(HOT).multiplyScalar(2.6), cool = new T.Color('#4a3216'); for (const k of [a, b]) k.add(mesh(box(0.108, 0.006, 0.012, 0.002), lit, 0, 0.0415, -0.035), mesh(box(0.108, 0.006, 0.012, 0.002), lit, 0, 0.0415, 0.02)); g.add(a, b);
      tick = (u, inn) => {
        const slap = hump(0.38, 0.47, 0.5, 0.66, u), hit = hump(0.45, 0.48, 0.5, 0.62, u); lit.color.lerpColors(cool, hot, ramp(0.46, 0.5, u)); [a, b].forEach((k, i) => { const s = i ? 1 : -1; k.position.set(s * 0.13, -0.62 + inn * 0.44 - hit * 0.03, -0.52); k.rotation.set(0.32 + hit * 0.06, s * -0.1, s * -0.05, 'YXZ'); });
        const up = hump(0.1, 0.34, 0.68, 0.92, u); for (const [h, s] of [[L, -1], [R, 1]] as const) { h.position.set(s * (0.17 - slap * 0.03), -0.56 + up * 0.52 - slap * 0.075, -0.45 - slap * 0.05); h.rotation.set(-0.15 - slap * 0.45, s * 0.35, s * -0.35, 'YXZ'); h.visible = true; }
      };
    } else if (id === 'stick') {
      // jacket: two flaps of cloth peeled off the shoulders, with the gripping suit underneath
      const flap = (s: number) => { const c = new T.PlaneGeometry(0.34, 0.62, 10, 14), P = c.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, Math.sin(x * 16 + y * 5) * 0.014 + Math.cos(y * 13) * 0.012 + x * x * 0.9); } c.computeVertexNormals(); const m = mats().cloth.clone(); m.side = T.DoubleSide; const o = new T.Group(); o.add(mesh(c, m), mesh(box(0.008, 0.6, 0.008, 0.003), M.dark, -s * 0.168, 0, 0.03)); return o; }, a = flap(-1), b = flap(1); g.add(a, b);
      const suit = glow(HOT, 1.4), pads = [L, R].map((_, i) => { const q = new T.Group(), s = i ? 1 : -1; for (let k = 0; k < 6; k++) q.add(mesh(new T.CircleGeometry(0.0075, 10), suit, s * (0.012 + (k % 2) * 0.02), 0.016 - Math.floor(k / 2) * 0.02, -0.0505)); return q; }); g.add(...pads);
      tick = (u, inn) => {
        const grab = ramp(0.05, 0.28, u), pull = ramp(0.32, 0.6, u), fall = ramp(0.6, 0.92, u); [a, b].forEach((k, i) => { const s = i ? 1 : -1; k.visible = u < 0.95; k.position.set(s * (0.18 + pull * 0.2), -0.75 + inn * 0.38 - fall * 0.5, -0.5 + pull * 0.04); k.rotation.set(-0.35 + pull * 0.2, s * (-0.2 - pull * 0.25), s * (-0.05 - pull * 0.75), 'YXZ'); });
        [L, R].forEach((h, i) => { const s = i ? 1 : -1; h.position.set(s * (0.07 + pull * 0.24) - s * fall * 0.15, -0.55 + grab * 0.42 + pull * 0.02 - ramp(0.8, 1, u) * 0.45, -0.42 - pull * 0.04); h.rotation.set(-0.15, s * (0.4 - pull * 0.8 + fall * 0.5), s * (0.25 + pull * 0.35), 'YXZ'); h.visible = true; pads[i].position.copy(h.position); pads[i].rotation.copy(h.rotation); pads[i].visible = u > 0.56; });
      };
    } else if (id === 'magnet') {
      const ring = new T.MeshBasicMaterial({ color: COLD, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), rings = [0, 1, 2].map((i) => mesh(new T.TorusGeometry(0.085 + i * 0.02, 0.0035, 8, 40), ring)), cuff = new T.Group(); cuff.add(mesh(cyl(0.05, 0.05, 0.05), M.shell), mesh(cyl(0.053, 0.053, 0.012), glow(COLD, 1.8))); g.add(...rings, cuff);
      tick = (u, _, p, t) => {
        const up = this.fist, hold = p.active > 0 ? 1 : ramp(0.45, 0.95, u), shot = Math.sin(this.punch * Math.PI) * 1; L.position.set(-0.17 + shot * 0.1, -0.62 + up * 0.52 + Math.sin(t * 2) * 0.004 + Math.sin(t * 70) * 0.0016 * hold, -0.46 - shot * 0.26); L.rotation.set(-0.1 - shot * 0.8, -0.1, 0.35, 'YXZ'); L.visible = true;
        cuff.position.set(L.position.x - 0.045, L.position.y - 0.05, L.position.z + 0.07); cuff.rotation.set(-0.85, 0, -0.75); rings.forEach((r, i) => { r.position.copy(L.position); r.rotation.set(t * (2.2 + i) + i, t * (1.4 - i * 0.7), i); r.scale.setScalar(0.4 + hold * 0.75 + Math.sin(t * 9 + i * 2) * 0.05 + shot * 1.4); }); ring.opacity = hold * 0.85 * (1 - shot * 0.6) * Math.min(1, up * 1.4);
      };
    } else if (id === 'kickback') {
      const vent = glow('#3a2a1c'), cool = new T.Color('#3a2a1c'), hot = new T.Color(HOT).multiplyScalar(2.8), rig = new T.Group(), strap = mesh(box(0.004, 0.018, 0.2, 0.002), M.paint); rig.add(mesh(box(0.075, 0.045, 0.1, 0.012), M.shell), mesh(box(0.05, 0.014, 0.07, 0.004), M.steel, 0, 0.027, 0)); for (const x of [-0.022, 0, 0.022]) rig.add(mesh(box(0.012, 0.016, 0.012, 0.002), vent, x, 0.018, 0.047)); g.add(rig, strap);
      tick = (u, inn) => {
        const yank = ramp(0.38, 0.52, u) + ramp(0.6, 0.7, u) * 0.4, on = ramp(0.52, 0.58, u); vent.color.lerpColors(cool, hot, on); R.position.set(0.09, -0.58 + inn * 0.42, -0.44); R.rotation.set(0.15, 0.5, -0.35, 'YXZ'); rig.position.set(R.position.x + 0.05, R.position.y + 0.03, R.position.z + 0.045); rig.rotation.set(-0.35, 0.6, -0.55, 'YXZ');
        const h = ramp(0.14, 0.34, u) * (1 - ramp(0.8, 0.98, u)); L.position.set(0.03 - yank * 0.085 - (1 - h) * 0.2, -0.56 + h * 0.44 + yank * 0.035, -0.4 + yank * 0.03); L.rotation.set(-0.1, -0.4 - yank * 0.3, -0.25 - yank * 0.3, 'YXZ'); L.visible = R.visible = true; strap.visible = h > 0.5; strap.position.lerpVectors(L.position, rig.position, 0.5); strap.scale.z = Math.max(0.1, L.position.distanceTo(rig.position) / 0.2); strap.lookAt(strap.parent!.localToWorld(rig.position.clone()));
      };
    } else {
      const plate = new T.Group(), lit = glow('#3a2a1c'), cool = new T.Color('#4a3216'), hot = new T.Color(HOT).multiplyScalar(2.8), spool = mesh(cyl(0.036, 0.036, 0.02, 24), M.steel, 0, 0, 0.026, Math.PI / 2); plate.add(mesh(box(0.6, 0.055, 0.02, 0.006), M.dark), mesh(box(0.15, 0.1, 0.035, 0.012), M.shell, 0, 0, 0.008), mesh(new T.TorusGeometry(0.046, 0.005, 8, 32), lit, 0, 0, 0.028), spool, mesh(box(0.012, 0.05, 0.006, 0.002), M.paint, 0, 0, 0.038)); g.add(plate);
      tick = (u, inn, _, t) => {
        const hit = hump(0.36, 0.48, 0.52, 0.72, u), jolt = hump(0.47, 0.5, 0.52, 0.64, u), on = ramp(0.48, 0.53, u); lit.color.lerpColors(cool, hot, on); spool.rotation.y = on * t * 26; plate.position.set(0.02, -0.55 + inn * 0.33 - jolt * 0.02, -0.48); plate.rotation.set(-0.95, 0, 0);
        const w = ramp(0.08, 0.34, u) * (1 - ramp(0.72, 0.96, u)); L.position.set(-0.14 + hit * 0.1, -0.56 + w * 0.5 - hit * 0.11, -0.33 - hit * 0.09); L.rotation.set(-0.7, -0.7, 0.15, 'YXZ'); L.visible = true;
      };
    }
    const s = { g, tick }; g.traverse((o) => { o.castShadow = false; }); this.root.add(g); this.sets.set(id, s); return s;
  }
  /** build it before the match, so nothing stalls when you press the button */
  ready(id: GearId, p?: Player | null) { this.build(id); this.worn.ready(id, p); }
  /** put everything on screen for one hidden frame, so the graphics card has met it before you need it */
  parade(on: boolean) { this.worn.parade(on); this.root.visible = on; this.left.visible = this.right.visible = on; this.halo.visible = on; for (const s of this.sets.values()) s.g.visible = on; this.root.position.set(0, 0, 0); if (on) { this.halo.position.set(0, 0.1, -0.5); this.halo.scale.setScalar(0.3); this.left.position.set(-0.1, 0, -0.5); this.right.position.set(0.1, 0, -0.5); } }

  /** returns how far the gun should be out of the way, 0 to 1 */
  update(p: Player, dt: number, narrow: boolean): number {
    if (this.rigging && p.rig < 0 && p.active > 0) this.flare = 1; this.rigging = p.rig >= 0; this.flare = Math.max(0, this.flare - dt * 2.2);
    this.t += dt; const id = p.kit.gear, G = gearOf(id), charged = id === 'magnet' && p.active > 0; this.punch = Math.max(0, this.punch - dt * 3.6); if (p.rig >= 0) { this.was = p.rig / G.rig; this.after = 1; } else if (this.after > 0) { this.after = Math.max(0, this.after - dt * 7); this.was = Math.min(1, this.was + dt * 3); }
    const live = p.rig >= 0 || charged || this.punch > 0; this.fist += ((live ? 1 : 0) - this.fist) * (1 - Math.exp(-dt * (live ? 11 : 9)));
    const show = p.rig >= 0 || charged || this.punch > 0 || (id === 'magnet' && this.fist > 0.04); this.root.visible = show; if (!show) { this.lamp.position.set(0, -0.12, -0.42); this.lamp.intensity = this.flare * this.flare * 2.4; return id === 'magnet' ? this.fist : 0; }
    const u = charged || this.punch > 0 || id === 'magnet' && p.rig < 0 ? 1 : this.was, S = this.build(id); for (const [k, v] of this.sets) v.g.visible = k === id; this.left.visible = this.right.visible = false; const inn = ramp(0, 0.2, u) * (1 - ramp(0.84, 1, u)); S.tick(u, inn, p, this.t);
    this.root.position.set(narrow ? (id === 'magnet' ? 0.09 : 0.02) : 0, narrow ? 0.03 : 0, narrow ? -0.42 : 0); const mag = id === 'magnet' ? this.fist * (charged ? 1 : ramp(0.45, 0.95, u)) + Math.sin(this.punch * Math.PI) : 0; this.halo.visible = mag > 0.02; this.halo.position.copy(this.left.position); this.halo.scale.setScalar(0.3 + mag * 0.16 + Math.sin(this.t * 13) * 0.02); this.halo.material.opacity = Math.min(1, mag) * 0.55; this.halo.material.rotation = this.t * 1.5; this.lamp.position.copy(this.left.position).add(this.root.position); this.lamp.intensity = mag * 1.4 + this.flare * this.flare * 2.4;
    return id === 'magnet' ? this.fist : ramp(0, 0.16, u) * (1 - ramp(0.86, 1, u) * 0.6);
  }
}

/* ---------- things left in the world ---------- */
/** Snapback Belt's anchor: a spiked puck with a light the other team can see too */
let puck: T.Group | null = null, coat: T.Group | null = null;
export function anchorModel(): T.Group {
  if (puck) return puck.clone(); const M = mats(), g = new T.Group(); g.add(mesh(cyl(0.11, 0.14, 0.05, 20), M.shell, 0, 0.03), mesh(cyl(0.05, 0.05, 0.05, 16), M.steel, 0, 0.07), mesh(new T.TorusGeometry(0.085, 0.009, 8, 28), glow(HOT, 2.6), 0, 0.057, 0, Math.PI / 2)); for (let i = 0; i < 3; i++) g.add(mesh(box(0.03, 0.025, 0.12, 0.006), M.paint, Math.sin(i * 2.09) * 0.15, 0.014, Math.cos(i * 2.09) * 0.15, 0, i * 2.09));
  const beam = mesh(new T.CylinderGeometry(0.035, 0.05, 1.1, 14, 1, true), new T.MeshBasicMaterial({ color: new T.Color(HOT).multiplyScalar(1.3), transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0.62); g.add(beam); puck = g; return g.clone();
}
/** Sentry Stick's jacket, dropped where you took it off */
export function jacketModel(): T.Group {
  if (coat) return coat.clone(); const M = mats(), g = new T.Group(), c = new T.PlaneGeometry(0.62, 0.7, 16, 16).rotateX(-Math.PI / 2), P = c.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), edge = Math.max(Math.abs(x) / 0.31, Math.abs(z) / 0.35); P.setY(i, 0.015 + (1 - edge ** 3) * (0.055 + Math.sin(x * 17 + z * 6) * 0.022 + Math.cos(z * 21 - x * 9) * 0.02)); } c.computeVertexNormals(); const m = M.cloth.clone(); m.side = T.DoubleSide; g.add(mesh(c, m));
  for (const s of [-1, 1]) g.add(mesh(new T.CapsuleGeometry(0.052, 0.36, 4, 10), M.cloth, s * 0.36, 0.045, -0.12 + s * 0.05, Math.PI / 2, 0, s * 0.7)); g.add(mesh(box(0.36, 0.02, 0.05, 0.008), M.dark, 0, 0.075, -0.24)); coat = g; return g.clone();
}
let cableM: T.Mesh | null = null;
export const cable = () => (cableM ??= mesh(new T.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2), glow('#c9c2b0', 0.9)));
/** Teflon Knees: the spot on the floor, as big as you are. Four thin corners, a bar where the cover is and an arrow the way you will face. A thin frame stands on the bar as high as you will be: it is what you read from far off, where the floor is a sliver. The amber of the GEAR button, unlit, dark edged, no glow */
export function coverMark(): T.Group {
  const g = new T.Group(), pos: number[] = [], col: number[] = [], tri = (p: number[], c: number) => { pos.push(...p); for (let i = 0; i < p.length / 3; i++) col.push(c, c, c); };
  // flat strips: first a wider dark one, then the light one just above it
  const flat = (x0: number, z0: number, x1: number, z1: number, w: number) => { for (const [e, y, c] of [[0.024, 0, 0.02], [0, 0.006, 1]]) { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, h = w / 2 + e, a = [x0 - ux * e - uz * h, y, z0 - uz * e + ux * h], b = [x1 + ux * e - uz * h, y, z1 + uz * e + ux * h], d = [x1 + ux * e + uz * h, y, z1 + uz * e - ux * h], f = [x0 - ux * e + uz * h, y, z0 - uz * e - ux * h]; tri([...a, ...b, ...d, ...a, ...d, ...f], c); } };
  const R = 0.42, F = -0.33, L = 0.18, W = 0.045; for (const x of [-1, 1]) { flat(x * R, R, x * (R - L), R, W); flat(x * R, R, x * R, R - L, W); flat(x * R, F, x * R, F + L, W); flat(x * 0.02, -0.17, x * 0.22, 0.05, 0.075); } flat(-R, F, R, F, 0.07);
  const mat = new T.MeshBasicMaterial({ vertexColors: true, color: '#ffc04a', transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, depthWrite: false, side: T.DoubleSide, toneMapped: false }), geo = () => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return q; };
  const floor = new T.Mesh(geo(), mat); pos.length = col.length = 0;
  // a post is two crossed blades one metre tall, stretched to fit
  for (const x of [-R, R]) for (const [e, c, k] of [[0.03, 0.02, 0], [0.017, 1, 0.004]]) for (const [ax, az] of [[1, 0], [0, 1]]) { const u = ax * e, v = az * e, z = F + k; tri([x - u, 0, z - v, x + u, 0, z + v, x + u, 1, z + v, x - u, 0, z - v, x + u, 1, z + v, x - u, 1, z - v], c); }
  const posts = new T.Mesh(geo(), mat); pos.length = col.length = 0;
  // and the bar across their tops
  for (const [e, c, k] of [[0.03, 0.02, 0], [0.017, 1, 0.004]]) { const X = R + e; tri([-X, -e, F + k, X, -e, F + k, X, e, F + k, -X, -e, F + k, X, e, F + k, -X, e, F + k], c); tri([-X, k, F - e, X, k, F - e, X, k, F + e, -X, k, F - e, X, k, F + e, -X, k, F + e], c); } const top = new T.Mesh(geo(), mat); top.position.y = 1;
  g.add(floor, posts, top); g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 3; }); return g;
}
