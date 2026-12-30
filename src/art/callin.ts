// Calling a killstreak in, seen through your own eyes: a rugged screen you tap, a beacon you toss, or a canister you twist and slam down.
import * as T from 'three';
import { flatMetal, poly, rbox } from './materials.js';
import { arm } from './guns.js';
import type { StreakId } from '../sim/kit';

type Move = 'tablet' | 'beacon' | 'canister';
const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));
const MOVE: Partial<Record<StreakId, Move>> = { care: 'beacon', overclock: 'beacon', gridlock: 'beacon', stray: 'canister', rats: 'canister', turncoat: 'canister', hound: 'canister' }, moveOf = (id: StreakId): Move => MOVE[id] ?? 'tablet';
const COLOR: Record<StreakId, string> = { signal: '#7fe3ff', stray: '#7fe3ff', care: '#7fe3ff', rats: '#ff4a26', turncoat: '#7fe3ff', hotwire: '#ffc23a', gridlock: '#7fe3ff', hellfall: '#ff5a2e', nest: '#ffd27a', overclock: '#ff7a22', overwatch: '#7fe3ff', gunner: '#ff8a3a', hound: '#ff4a26', blackout: '#e4eef2', takeover: '#5fe8d0', reaper: '#ff3a22', killswitch: '#ff3a2a', singularity: '#ff2a1e' };
/** these put you behind the machine's eye, so the screen comes up to yours */
const DIVE = new Set<StreakId>(['hellfall', 'nest', 'gunner', 'hotwire']), AIMED = new Set<StreakId>(['hellfall', 'nest', 'gunner', 'hotwire', 'overwatch', 'reaper']);
const LONG = { tablet: 0.95, beacon: 0.9, canister: 1 }, GOES = { tablet: 0.6, beacon: 0.66, canister: 0.76 };
/** seconds from the press to the streak going off */
export const callTime = (id: StreakId): number => (DIVE.has(id) ? 0.88 : GOES[moveOf(id)]);

const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const box = (w: number, h: number, d: number, r = 0.004) => rbox(w, h, d, r) as T.BufferGeometry, cyl = (a: number, b: number, h: number, n = 18) => new T.CylinderGeometry(a, b, h, n), glow = (o = 1) => new T.MeshBasicMaterial({ transparent: o < 1, opacity: o, toneMapped: false, depthWrite: o >= 1 });

export class CallIn {
  readonly root = new T.Group(); private left: T.Group; private right: T.Group; private sets: Record<Move, T.Group>; private id: StreakId = 'signal'; private t = -1;
  private lit = glow(); private dim = glow(0.16); private flash = glow(0.5); private radar = new T.Group(); private aim = new T.Group(); private sweep: T.Mesh; private box: T.Group; private bars: T.Mesh[] = []; private blips: T.Mesh[] = []; private cap: T.Group;
  constructor() {
    const hand = (s: number) => arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', s) as T.Group; this.left = hand(-1); this.right = hand(1);
    const dark = poly('#23272a', 0.7), shell = poly('#3b4144', 0.55), steel = flatMetal('#a4abb0', 0.3, 0.75), paint = poly('#d9a22a', 0.5), black = new T.MeshBasicMaterial({ color: '#04080a' }), L = this.lit, D = this.dim;
    // the screen, 17 by 11 centimetres, facing you
    const tab = new T.Group(); tab.add(mesh(box(0.205, 0.142, 0.018, 0.008), dark), mesh(box(0.215, 0.022, 0.026, 0.006), shell, 0, 0.066), mesh(box(0.215, 0.022, 0.026, 0.006), shell, 0, -0.066), mesh(box(0.012, 0.05, 0.022, 0.003), paint, 0.105, 0), mesh(cyl(0.004, 0.004, 0.07, 8), dark, 0.09, 0.105), mesh(new T.PlaneGeometry(0.176, 0.112), black, 0, 0, 0.0095), mesh(new T.PlaneGeometry(0.176, 0.112), D, 0, 0, 0.0098));
    const line = (to: T.Object3D, w: number, h: number, x: number, y: number, m: T.Material = L) => { const o = mesh(new T.PlaneGeometry(w, h), m, x, y, 0.0102); to.add(o); return o; };
    for (let i = -3; i <= 3; i++) line(tab, 0.0006, 0.112, i * 0.022, 0, D); for (let i = -2; i <= 2; i++) line(tab, 0.176, 0.0006, 0, i * 0.022, D); for (let i = 0; i < 6; i++) this.bars.push(line(tab, 0.012, 0.004, -0.076, -0.045 + i * 0.008));
    for (const r of [0.02, 0.044]) this.radar.add(mesh(new T.RingGeometry(r - 0.0012, r, 36), L, 0.012, 0, 0.0104)); this.sweep = mesh(new T.CircleGeometry(0.044, 14, 0, 0.9), this.flash, 0.012, 0, 0.0106); this.radar.add(this.sweep); for (const [x, y] of [[0.03, 0.014], [-0.012, 0.022], [0.022, -0.026]]) { const o = line(this.radar, 0.005, 0.005, x + 0.012, y); this.blips.push(o); }
    this.box = new T.Group(); for (const x of [-1, 1]) for (const y of [-1, 1]) { line(this.box, 0.009, 0.0016, x * 0.0125, y * 0.017); line(this.box, 0.0016, 0.009, x * 0.0165, y * 0.013); } line(this.aim, 0.05, 0.0012, 0.05, 0); line(this.aim, 0.05, 0.0012, -0.032, 0); line(this.aim, 0.0012, 0.03, 0.009, 0.036); line(this.aim, 0.0012, 0.03, 0.009, -0.036); this.aim.add(this.box); tab.add(this.radar, this.aim);
    const puck = new T.Group(); puck.add(mesh(cyl(0.036, 0.042, 0.022, 20), shell), mesh(cyl(0.026, 0.03, 0.012, 20), dark, 0, 0.015), mesh(new T.TorusGeometry(0.029, 0.0032, 6, 24), L, 0, 0.014, 0, Math.PI / 2), mesh(new T.SphereGeometry(0.01, 12, 8), L, 0, 0.022)); for (let i = 0; i < 3; i++) puck.add(mesh(box(0.014, 0.014, 0.024, 0.003), paint, Math.sin(i * 2.09) * 0.04, 0, Math.cos(i * 2.09) * 0.04, 0, i * 2.09));
    const can = new T.Group(); this.cap = new T.Group(); can.add(mesh(cyl(0.024, 0.024, 0.13), shell, 0, 0.005), mesh(cyl(0.0255, 0.0255, 0.012), paint, 0, -0.05), mesh(cyl(0.026, 0.022, 0.014), dark, 0, -0.065), mesh(cyl(0.0246, 0.0246, 0.01), L, 0, 0.056)); this.cap.add(mesh(cyl(0.026, 0.026, 0.026, 8), dark), mesh(box(0.056, 0.008, 0.01, 0.002), steel, 0, 0.016), mesh(cyl(0.008, 0.008, 0.006), L, 0, 0.018)); this.cap.position.y = 0.077; can.add(this.cap);
    this.sets = { tablet: tab, beacon: puck, canister: can }; this.root.add(this.left, this.right, tab, puck, can); this.root.traverse((o) => { o.castShadow = false; o.frustumCulled = false; }); this.root.visible = false;
  }
  start(id: StreakId) { this.id = id; this.t = 0; for (const [k, g] of Object.entries(this.sets)) { g.visible = k === moveOf(id); g.scale.setScalar(1); } this.radar.visible = !(this.aim.visible = AIMED.has(id)); this.update(0, false); }
  stop() { this.t = -1; this.root.visible = false; }
  /** everything on show for one hidden frame, so the graphics card has met it before a match */
  parade(on: boolean) { this.root.visible = on; if (!on) return; this.root.position.set(0, 0, 0); this.radar.visible = this.aim.visible = this.left.visible = this.right.visible = true; Object.values(this.sets).forEach((g, i) => { g.visible = true; g.position.set(i * 0.15 - 0.15, 0, -0.5); }); this.left.position.set(-0.1, 0, -0.6); this.right.position.set(0.1, 0, -0.6); }
  /** returns how far the gun should be out of the way, 0 to 1. `tall` is an upright phone */
  update(dt: number, tall: boolean): number {
    if (this.t < 0) return 0; const t = (this.t += dt), move = moveOf(this.id), end = LONG[move]; if (t >= end) { this.stop(); return 0; }
    const { left: L, right: R, root } = this, g = this.sets[move], hue = COLOR[this.id], inn = ramp(0, 0.2, t), out = ramp(end - 0.18, end, t); root.visible = L.visible = R.visible = true; root.position.set(tall ? 0.02 : 0, tall ? 0.03 : 0, tall ? -0.3 : 0); let on = 1;
    if (move === 'tablet') {
      const dive = DIVE.has(this.id) ? ramp(0.62, 0.88, t) : 0, tap = hump(0.42, 0.5, 0.52, 0.62, t), hit = ramp(0.49, 0.51, t), lower = dive ? 0 : out; on = ramp(0.12, 0.2, t) * (0.75 + (Math.sin(t * 90) > -0.6 ? 0.25 : 0));
      g.position.set(-0.045 * (1 - dive), (-0.5 + inn * 0.42) * (1 - dive) - lower * 0.35, -0.36 + dive * 0.29 - tap * 0.008); g.rotation.set((-0.35 - (1 - inn) * 0.7) * (1 - dive), 0.12 * (1 - dive), (0.05 + (1 - inn) * 0.4) * (1 - dive), 'YXZ'); root.position.multiplyScalar(1 - dive);
      L.position.set(g.position.x - 0.112, g.position.y - 0.012, g.position.z + 0.006); L.rotation.set(-0.2, -0.35, 0.12, 'YXZ'); const h = ramp(0.2, 0.42, t) * (1 - ramp(0.6, 0.8, t)); R.position.set(0.2 - h * 0.165, -0.5 + h * 0.36 + tap * 0.02, -0.28 - tap * 0.035); R.rotation.set(-0.1 - tap * 0.12, 0.55, 0.75, 'YXZ'); R.visible = h > 0.01; L.visible = dive < 0.5;
      this.flash.opacity = 0.35 + hump(0.49, 0.51, 0.52, 0.7, t) * 0.6; this.dim.opacity = 0.14 + hump(0.49, 0.51, 0.52, 0.7, t) * 0.6; this.sweep.rotation.z = -t * 9; this.bars.forEach((b, i) => { b.scale.x = 0.3 + hit * 0.7 + Math.abs(Math.sin(t * 13 + i * 1.7)) * 0.7 * (1 - hit); }); this.blips.forEach((b, i) => { b.scale.setScalar(hit ? 1.6 : Math.sin(t * 15 + i * 2) > 0 ? 1 : 0.3); }); const k = 1 - ramp(0.2, 0.5, t); this.box.position.set(0.009 + k * 0.045, k * 0.025, 0); this.box.scale.setScalar(1 + k * 0.8 - hit * 0.15);
    } else if (move === 'beacon') {
      // up to arm it, back, then through and away
      const press = hump(0.22, 0.28, 0.32, 0.4, t), back = ramp(0.38, 0.52, t), swing = ramp(0.52, 0.68, t), fly = Math.max(0, t - 0.65); on = t < 0.27 ? 0.25 : Math.sin(t * (30 + t * 50)) > -0.2 ? 1 : 0.3;
      L.position.set(-0.13 + swing * 0.08, -0.52 + inn * 0.38 - back * 0.1 + swing * 0.21 - out * 0.45, -0.42 + back * 0.08 - swing * 0.24); L.rotation.set(-0.1 - back * 0.35 + swing * 0.85, -0.4 + swing * 0.2, -0.3, 'YXZ'); const h = ramp(0.1, 0.24, t) * (1 - ramp(0.34, 0.5, t)); R.position.set(0.13 - h * 0.175, -0.5 + h * 0.475 - press * 0.03, -0.4); R.rotation.set(-0.35, 0.6, 0.65, 'YXZ'); R.visible = h > 0.01;
      if (fly > 0) { g.position.set(-0.05 + fly * 0.35, 0 + fly * 1.5 - fly * fly * 4.5, -0.72 - fly * 9); g.rotation.set(fly * 14, fly * 6, 0.3); } else { g.position.set(L.position.x + 0.025, L.position.y + 0.062, L.position.z - 0.02); g.rotation.set(0.4 + L.rotation.x * 0.7, 0, -0.12); }
    } else {
      const grab = ramp(0.16, 0.3, t) * (1 - ramp(0.52, 0.64, t)), twist = ramp(0.3, 0.46, t), lift = ramp(0.52, 0.64, t), slam = ramp(0.66, 0.77, t), gone = Math.max(0, t - 0.76); on = 0.12 + ramp(0.42, 0.46, t) * 0.88;
      L.position.set(-0.075 + lift * 0.02, -0.52 + inn * 0.41 + lift * 0.1 - slam * 0.24 - out * 0.35, -0.42 - slam * 0.12); L.rotation.set(-0.15 + lift * 0.5 - slam * 0.75, -0.3, 0.12, 'YXZ'); L.updateMatrix(); g.quaternion.copy(L.quaternion); g.position.set(0, 0.012, -0.014).applyMatrix4(L.matrix); if (gone > 0) { g.position.y -= gone * 4.5; g.position.z -= gone * 4; }
      this.cap.rotation.y = twist * 2.4; this.cap.position.y = 0.077 + twist * 0.008; R.position.set(-0.045 + (1 - grab) * 0.24, L.position.y + 0.115 - (1 - grab) * 0.36, L.position.z - 0.005); R.rotation.set(-0.2, 0.9 - twist * 0.75, 0.55 + twist * 0.2, 'YXZ'); R.visible = grab > 0.01;
    }
    this.lit.color.set(hue).multiplyScalar(0.12 + on * 0.95); this.dim.color.set(hue).multiplyScalar(on); this.flash.color.set(hue).multiplyScalar(on); return ramp(0, 0.14, t) * (1 - ramp(end - 0.14, end, t) * 0.8);
  }
}
