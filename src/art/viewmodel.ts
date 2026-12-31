// Your own hands and rifle.
import * as T from 'three';
import { puff } from './materials.js';
import { arm } from './guns.js';
import { heldOf, holdOf, LaserLine, wholeGun, type Hold, type Whole } from './armory';
import { Rig, type Casing } from './guns/rig';
import { MOVES, PAIR_MOVES } from './guns/moves';
import { has, inHand, type Player } from '../sim/player';
import { itemModel } from './items';
import { GearView } from './gearview';
import { CallIn } from './callin';
import { GX } from '../sim/kit';

const HAND_FOV = 58, LEVEL = [0, 0.02, 0];
interface Held { gun: T.Group; mag: T.Group; bolt: T.Group; left: T.Group; right: T.Group; whole: Whole; mz: number[]; hold: Hold; pistol: boolean; rig?: Rig; /** Dual wield: the one in your left hand */ twin?: { gun: T.Group; rig: Rig; whole: Whole } }
import type { Camo, Weapon } from '../sim/weapons';
import { has as fitted, type PartId } from '../sim/parts';
import { KNIFE } from '../sim/weapons';
import { flatMetal } from './materials.js';
import { meleeModel } from './melee';
const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a bump that rises from a to b, holds, and falls from c to d */
const hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));

/** looking your weapon over: offsets for the gun at each moment of the inspect, 0 to 1, as [x, y, z, pitch, yaw, roll], and for the knife a turn of the blade alone in the fingers. One per way of holding, so a new weapon can bring its own */
type Turn = (t: number) => [number, number, number, number, number, number] | [number, number, number, number, number, number, number];
const INSPECT_TIME = 2.9;
export const INSPECTS: Record<string, Turn> = {
  /** long guns: turn it to show the left side, then roll it over to see the top and the right */
  mag: (t) => { const a = hump(0, 0.16, 0.42, 0.56, t), b = hump(0.44, 0.6, 0.86, 1, t); return [-0.07 * a - 0.04 * b, 0.05 * a + 0.03 * b, 0.06 * a + 0.015 * b, 0.12 * a + 0.16 * b, 0.9 * a - 0.22 * b, 0.5 * a - 0.55 * b]; },
  /** pistols: brought up close and tipped right over, then back */
  pistol: (t) => { const a = hump(0, 0.18, 0.46, 0.6, t), b = hump(0.46, 0.62, 0.86, 1, t); return [-0.05 * (a + b), 0.04 * a + 0.05 * b, 0.1 * (a + b), 0.2 * a - 0.15 * b, 0.7 * a - 0.9 * b, 0.9 * a - 0.2 * b]; },
  /** the knife: a slow look along the blade, then a flip in the fingers */
  knife: (t) => { const a = hump(0, 0.18, 0.4, 0.52, t), f = ramp(0.5, 0.8, t), b = hump(0.48, 0.58, 0.88, 1, t); return [-0.07 * a - 0.03 * b, 0.05 * a + 0.04 * b, 0.04 * a, -0.25 * a - 0.1 * b, 0.55 * a + 0.2 * b, -0.35 * a + 0.15 * b, f * Math.PI * 2]; },
};
const turnOf = (style: string | undefined, bare: boolean): Turn => (bare ? INSPECTS.knife : INSPECTS[style ?? ''] ?? INSPECTS.mag);
/** the knife you hold on its own: its flat faces you, so the ground edge, the clipped point, the guard and the ribbed grip all read */
function fightingKnife(steel: T.Material, dark: T.Material): T.Group {
  const g = new T.Group(), add = (geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }, plate = (pts: [number, number][], d: number) => { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  const bright = flatMetal('#e4e9ec', 0.18, 0.6), groove = flatMetal('#4b5256', 0.6, 0.4);
  // dark spine, bright ground edge along the left, a groove down the flat
  add(plate([[-0.004, 0.07], [0.018, 0.07], [0.018, 0.185], [0.006, 0.232], [-0.012, 0.262], [-0.004, 0.2]], 0.0055), steel); add(plate([[-0.019, 0.074], [-0.003, 0.07], [-0.003, 0.2], [-0.0115, 0.263], [-0.021, 0.225], [-0.022, 0.15]], 0.0032), bright); add(new T.BoxGeometry(0.0045, 0.088, 0.0066), groove, 0.0085, 0.132, 0);
  for (let i = 0; i < 4; i++) add(new T.BoxGeometry(0.006, 0.004, 0.0064), dark, 0.0185, 0.084 + i * 0.009, 0);
  add(new T.BoxGeometry(0.066, 0.011, 0.02), dark, 0, 0.064, 0); add(new T.BoxGeometry(0.012, 0.018, 0.018), dark, -0.03, 0.07, 0); add(new T.CylinderGeometry(0.0145, 0.0155, 0.125, 10), dark); for (let i = 0; i < 6; i++) add(new T.TorusGeometry(0.0155, 0.0016, 5, 12).rotateX(Math.PI / 2), groove, 0, 0.046 - i * 0.018, 0); add(new T.CylinderGeometry(0.018, 0.016, 0.016, 10), steel, 0, -0.068, 0);
  return g;
}
export class ViewModel {
  readonly root = new T.Group(); private guns = new Map<string, Held>(); private now!: Held; private flash: T.Sprite; private light = new T.PointLight('#ffb45c', 0, 9, 1.6);
  private key = ''; private kick = 0; private kickV = 0; private twist = 0; private run = 0; private slide = 0; private climb = 0; private wall = 0; private sx = 0; private sy = 0; private bob = 0; private t = 0; private flashT = 0; private raise = 1; private dip = 0;
  muzzle = new T.Vector3();
  /** metres to whatever is under the crosshair. The match sets it: the laser's dot and the rangefinder read it */
  far = Infinity; private laser = new LaserLine(); private from = new T.Vector3(); private to = new T.Vector3(); private fired = false; private wideFov = 0; private squeeze = 0;
  /** Dual wield: which hand fired last (0 right, 1 left), how each one is kicking, and how long since it fired. `lone`: the left one is put away */
  private side = 1; private kick2 = 0; private kickV2 = 0; private twist2 = 0; private since = [9, 9]; private lone = false; private stow = 0; private act = { ammo: 1, reload: 0, reloadAll: 1, sinceShot: 9, shotsFired: 1 };
  /** both hands, for a ladder */
  private rungs: T.Group[] = [];
  /** looking the weapon over: seconds in, and how far the hands have gone into it. Any real action takes it back at once */
  private looked = -1; private lookW = 0; private lookT = 0;
  /** look your weapon over, the knife included. Nothing in the match waits for it */
  inspect() { if (this.looked < 0) { this.looked = 0; this.lookT = 0; } }
  constructor(private cam: T.PerspectiveCamera) {
    this.flash = new T.Sprite(new T.SpriteMaterial({ map: puff('flash'), color: new T.Color('#ffc46b').multiplyScalar(5), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); this.flash.visible = false;
    this.light.position.set(0, 0.05, -0.7); cam.add(this.light, this.gear.lamp); cam.add(this.root, this.laser.group); this.laser.hide(); this.root.add(this.gear.root, this.gear.worn.root, this.call.root); this.buildKnife(); this.toss.add(arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', -1) as T.Group); this.toss.visible = false; this.root.add(this.toss);
    for (const s of [-1, 1]) { const g = new T.Group(); g.add(arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', s) as T.Group); g.visible = false; this.rungs.push(g); this.root.add(g); }
  }
  /** build every gun in a loadout before the match, so nothing stalls when you swap */
  ready(all: Weapon[]) { for (const w of [...all].reverse()) this.hold(w.id, w.camo, w.parts ?? []); }
  /** between matches: keep the guns you came with and the last few you held, and free the rest. One is as heavy as a soldier */
  forget(most = 4) { for (const [k, h] of this.guns) { if (this.guns.size <= most) break; if (h === this.now) continue; for (const g of [h.gun, h.twin?.gun]) if (g) { g.removeFromParent(); g.traverse((o) => (o as T.Mesh).geometry?.dispose()); } this.guns.delete(k); } }
  /** bring a weapon into your hands. Each one is built the first time and kept. */
  /** is this gun built already? */
  holds(w: Weapon) { return this.guns.has(w.id + w.camo + '|' + (w.parts ?? []).join('+')); }
  hold(id: string, camo: Camo, parts?: readonly PartId[]) {
    // nothing but the knife: the last gun stays out of sight
    if (id === 'blade') { if (!this.bare) { this.bare = true; this.raise = 1; } if (this.now) return; id = 'pistol'; camo = 'obsidian'; parts = []; } else if (this.bare) { this.bare = false; this.raise = 1; }
    // without a list of parts, whichever one you already have with that finish
    const bare = id + camo; if (!parts) { if (this.now && this.guns.get(this.key) === this.now && this.key.startsWith(bare + '|')) return; const had = [...this.guns.keys()].reverse().find((k) => k.startsWith(bare + '|')); if (had) parts = (had.split('|')[1] || '').split('+').filter(Boolean) as PartId[]; }
    const key = (this.key = bare + '|' + (parts ?? []).join('+')); let h = this.guns.get(key);
    if (!h) {
      const whole = wholeGun(id, camo, false, parts), { made, group: gun, mz } = whole;
      if (made) {
        const two = !!parts?.includes('dual'), rig = new Rig(made, two ? PAIR_MOVES : MOVES[id], '#4a5250'), none = new T.Group(); rig.eject = (k, n) => this.eject(k, n); rig.noise = (k) => this.noise(k); made.group.traverse((o) => { o.castShadow = false; /* your own sight's dot shows in smoke. Theirs must not */ if (o.renderOrder === 3) o.renderOrder = 7; }); h = { gun: made.group, mag: none, bolt: none, left: rig.left, right: rig.right, whole, mz, hold: heldOf({ id, parts: parts as PartId[] }), pistol: false, rig };
        if (two) { const w2 = wholeGun(id, camo, false, parts), m2 = w2.made!, r2 = new Rig({ ...m2, lh: [-m2.rh[0], m2.rh[1], m2.rh[2]], lm: 'grip' }, PAIR_MOVES, '#4a5250'); rig.solo = 1; r2.solo = -1; r2.eject = (k, n) => this.eject(k, n, -1); m2.group.traverse((o) => { o.castShadow = false; }); h.twin = { gun: m2.group, rig: r2, whole: w2 }; this.root.add(m2.group); }
      }
      else { const u = gun.userData, left = arm(u, '#4a5250', -1) as T.Group, right = arm(u, '#4a5250', 1) as T.Group; gun.add(right, left); gun.traverse((o) => { o.castShadow = false; });
      h = { gun, mag: whole.mag, bolt: whole.bolt, left, right, whole, mz, hold: holdOf(id), pistol: id === 'pistol' }; }
      this.guns.set(key, h); this.root.add(gun);
    }
    if (this.now === h) return; for (const o of this.guns.values()) { o.gun.visible = o === h; if (o.twin) o.twin.gun.visible = o === h; } this.now = h; this.side = 1; this.since.fill(9); h.twin?.rig.draw(); h.gun.add(this.flash); this.flash.position.set(h.mz[0], h.mz[1], h.mz[2]); this.raise = 1; h.rig?.draw(); this.drum = this.drumTo = 0;
  }
  /** show every gun, spare part and hand at once, so the graphics card meets them before the match does */
  parade(on: boolean) { this.laser.group.visible = on; this.call.parade(on); for (const h of this.guns.values()) { h.gun.visible = on || h === this.now; if (h.twin) { h.twin.gun.visible = h.gun.visible; h.twin.rig.left.visible = true; } if (h.rig) { h.rig.grab.visible = on; for (const p of Object.values(h.rig.made.parts)) p.visible = true; } } }
  /** casings leaving your own gun. The match throws them. */
  eject: (kind: Casing, n: number, side?: number) => void = () => {}; /** a sound a gun makes by itself */ noise: (name: string) => void = () => {};
  readonly gear = new GearView(); readonly call = new CallIn(); private toss = new T.Group(); private item: T.Mesh | null = null; private itemKind = ''; private up = 0; private away = 0; private slung = 0;
  /** the hand that just let go */
  threw() { this.away = 1; if (this.item) this.item.visible = false; }
  /** Gun Ladder's last step */ private bare = false;
  private blade = new T.Group(); private held = new T.Group(); /** inside the fist: the knife tipped forward in the grip, and the turn it makes in the fingers when you look it over */ private tip = new T.Group(); private spin = new T.Group(); private drum = 0; private drumTo = 0;
  /** the knife as issued, swing and held, and whatever stands in for it now */
  private stock: T.Object3D[] = []; private worn: T.Object3D[] = []; private meleeId = '';
  /** a melee weapon from GEAR Cases in place of the knife, or '' for the knife. Built before a match starts, never during one */
  melee(id: string) {
    if (id === this.meleeId || !this.stock.length) return; this.meleeId = id; for (const o of this.worn) o.removeFromParent(); this.worn = []; const [a, b] = this.stock;
    const one = id ? meleeModel(id) : null, two = id ? meleeModel(id) : null; a.visible = b.visible = !one; if (!one || !two) return;
    one.rotation.copy(a.rotation); one.position.copy(a.position); a.parent!.add(one); two.position.copy(b.position); two.position.x -= 0.004; b.parent!.add(two); this.worn = [one, two];
  }
  private buildKnife() {
    const steel = flatMetal('#9aa1a6', 0.28, 0.75), dark = flatMetal('#1f2325', 0.8, 0), sh = new T.Shape(); sh.moveTo(-0.013, 0); sh.lineTo(0.014, 0); sh.lineTo(0.015, 0.1); sh.quadraticCurveTo(0.013, 0.15, -0.012, 0.178); sh.closePath();
    const edge = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 1 }).translate(0, 0.055, -0.0015), steel), guard = new T.Mesh(new T.BoxGeometry(0.05, 0.009, 0.018).translate(0, 0.052, 0), dark), grip = new T.Mesh(new T.CylinderGeometry(0.0125, 0.0135, 0.11, 10), dark);
    edge.rotation.y = guard.rotation.y = Math.PI / 2; const knife = new T.Group(); knife.add(edge, guard, grip); knife.rotation.set(-0.45, 0, -0.35); this.stock = [knife]; this.blade.add(knife, arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', -1) as T.Group); this.blade.visible = false; this.root.add(this.blade);
    const fist = arm({ lh: [0, 0, 0], rh: [0, 0, 0], lm: 'grip' }, '#4a5250', 1) as T.Group; fist.position.x -= 0.034; fist.position.y -= 0.02; const own = fightingKnife(steel, dark); this.stock.push(own); this.spin.add(own); this.tip.add(this.spin); this.tip.rotation.x = -0.9; this.held.add(this.tip, fist); this.held.scale.setScalar(0.86); this.held.visible = false; this.root.add(this.held);
  }
  /** below 1 for people who asked for less movement */ calm = 1; private oneHand = false;
  fire() {
    this.looked = -1; const H = this.now.hold, W = this.now.twin; this.fired = true; const twist = (Math.random() - 0.5) * 1.4 * H.twist;
    // two guns take turns: the flash, the casing and the tracer all belong to whichever one it was
    if (W) { this.side = this.lone ? 0 : 1 - this.side; this.since[this.side] = 0; const g = this.side ? W.gun : this.now.gun; if (this.flash.parent !== g) g.add(this.flash); this.muzzle.set(this.now.mz[0], this.now.mz[1], this.now.mz[2]).applyMatrix4(g.matrixWorld); }
    if (W && this.side) { this.kickV2 += H.kick; this.twist2 = twist; } else { this.kickV += H.kick; this.twist = twist; } this.drumTo += Math.PI / 3; this.flashT = 0.04; this.flash.material.rotation = Math.random() * 6; this.flash.scale.setScalar((0.2 + Math.random() * 0.14) * (H.flash ?? (H.kick > 1.5 ? 1.7 : H.kick < 0.7 ? 0.35 : 1)) * (this.key.includes('brake') ? 1.7 : 1)); }
  draw() { this.raise = 1; this.now?.rig?.draw(); this.now?.twin?.rig.draw(); this.since.fill(9); this.side = 1; }
  land(hard: boolean) { this.dip = hard ? 1 : 0.5; }
  update(p: Player, dt: number, look: { x: number; y: number }, wallGap: number) {
    if (p.blade) this.hold('blade', p.weapon.camo); else this.hold(p.weapon.id, p.weapon.camo, p.weapon.parts ?? []); const N = this.now, H = N.hold;
    // an inspect gives way to anything real: aiming, reloading, sprinting, swapping, a swing, equipment
    if (this.looked >= 0) { this.looked += dt; if (this.looked >= INSPECT_TIME || p.aim > 0.05 || p.reload > 0 || p.swap > 0 || p.knife > 0 || p.sprinting || p.ready >= 0 || p.climb > 0 || p.slide > 0 || !p.alive) this.looked = -1; else this.lookT = this.looked / INSPECT_TIME; }
    this.lookW += ((this.looked >= 0 ? 1 : 0) - this.lookW) * (1 - Math.exp(-dt * (this.looked >= 0 ? 6 : 22))); this.t += dt; const k = (r: number) => 1 - Math.exp(-r * dt), W = N.twin, up = p.aim * p.aim * (3 - 2 * p.aim), /* two guns never come up to your eye */ a = W ? 0 : up, speed = p.grounded ? Math.hypot(p.vx, p.vz) : 0, mv = Math.min(1, speed / 4.5);
    this.run += ((p.sprinting ? 1 : 0) - this.run) * k(11); this.slide += ((p.slide > 0 ? 1 : 0) - this.slide) * k(13); this.climb += ((p.mantle || p.climb ? 1 : 0) - this.climb) * k(16); this.raise *= Math.exp(-dt * 8); this.dip *= Math.exp(-dt * 9); this.wall += (Math.min(1, Math.max(0, (0.85 - wallGap) / 0.5)) - this.wall) * k(12);
    // recoil is a spring: a sharp shove back, then a quick settle
    if (this.kickV) { this.kick = Math.min(3, this.kick + this.kickV); this.kickV = 0; } this.kick *= Math.exp(-dt * H.settle); this.twist *= Math.exp(-dt * 15); if (this.kickV2) { this.kick2 = Math.min(3, this.kick2 + this.kickV2); this.kickV2 = 0; } this.kick2 *= Math.exp(-dt * H.settle); this.twist2 *= Math.exp(-dt * 15); this.since[0] += dt; this.since[1] += dt; this.lone = p.guard > 0;
    this.sx += (Math.max(-0.07, Math.min(0.07, look.x)) - this.sx) * k(11); this.sy += (Math.max(-0.07, Math.min(0.07, look.y)) - this.sy) * k(11);
    this.bob += speed * dt * (p.sprinting ? 1.75 : 1.95); const bs = mv * (1 - a * 0.88) * (p.crouching ? 0.6 : 1), bx = Math.sin(this.bob) * (0.0085 + this.run * 0.014) * bs, by = -Math.abs(Math.cos(this.bob)) * (0.01 + this.run * 0.012) * bs + Math.sin(this.t * 1.7) * 0.0016 * (1 - a * 0.75);
    this.flashT -= dt; const quiet = !!N.whole.fitted?.quiet; this.flash.visible = this.flashT > 0 && !quiet; this.light.intensity = this.flashT > 0 && !quiet ? (H.kick < 0.7 ? 2 : 6) * (p.weapon.parts?.includes('brake') ? 1.5 : 1) : 0;

    // the whole gun sinks while your hands work on it, so the crosshair and the space round it stay clear
    const lr = p.reload > 0 ? 1 - p.reload / p.reloadAll : 0, duck = p.reload > 0 ? (H.duck ?? 0) * hump(0, 0.1, 0.88, 1, lr) : 0;
    // reload, as a story: tip the gun, pull the magazine, bring up a fresh one, seat it, rack the handle
    const G = N.rig?.gun, r = p.reload > 0 && !G ? 1 - p.reload / p.reloadAll : 0, tip = hump(0, 0.14, 0.72, 0.98, r), out = r < 0.42 ? ramp(0.14, 0.34, r) : 1 - ramp(0.44, 0.62, r), hand = hump(0.04, 0.14, 0.64, 0.74, r), seat = hump(0.6, 0.63, 0.64, 0.7, r), rack = hump(0.76, 0.82, 0.86, 0.93, r);
    const style = H.reload; let dipOpen = 0; if (N.rig && !W) { N.rig.solo = this.gear.worn.busy ? 1 : 0; N.rig.pose(p, dt); }
    // each gun of a pair keeps its own time: the left one is a beat behind through the reload
    if (N.rig && W) for (const q of [0, 1]) { const A = this.act, t = p.reload > 0 ? Math.min(1, Math.max(0, ((1 - p.reload / p.reloadAll) - q * 0.06) / 0.94)) : 0; A.ammo = Math.max(1, p.ammo); A.reload = p.reload > 0 ? Math.max(1e-4, 1 - t) : 0; A.sinceShot = this.since[q]; (q ? W.rig : N.rig).pose(A, dt); }
    N.mag.visible = out < 0.93; N.bolt.position.z = 0; N.bolt.rotation.z = 0; if (!G) N.right.position.set(0, 0, 0);
    if (style === 'pistol') { N.mag.position.set(0, -out * 0.3, out * 0.05); N.left.position.set(-out * 0.04, -out * 0.3 - hand * 0.05 + rack * 0.1, hand * 0.03 + rack * 0.02); N.left.rotation.set(0, 0, -out * 0.3); }
    else if (style === 'break') {
      // 769: snap the barrels open on their hinge, thumb in two shells, flick it shut
      const open = hump(0.08, 0.24, 0.76, 0.88, r), away = hump(0.24, 0.36, 0.62, 0.74, r), feed = hump(0.44, 0.5, 0.54, 0.6, r); N.mag.visible = true; N.mag.rotation.x = -open * 0.62; N.mag.position.set(0, -open * 0.0, 0); const py = -0.03, pz = -0.06, c = Math.cos(-open * 0.62), q = Math.sin(-open * 0.62); N.mag.position.y = py - (py * c - pz * q); N.mag.position.z = pz - (py * q + pz * c);
      N.left.rotation.set(-open * 0.62 * (1 - away), 0, -away * 0.5); N.left.position.set(-away * 0.1 + feed * 0.09, -open * 0.13 * (1 - away) - away * 0.2 + feed * 0.15, away * 0.2); dipOpen = open;
    } else if (style === 'drum') {
      // Virtual Bucker: the drum spins as rounds go in
      this.drumTo += dt * 9 * hump(0.24, 0.32, 0.7, 0.78, r); N.mag.visible = true; const push = r > 0 ? Math.max(0, Math.sin(r * Math.PI * 12)) * hump(0.22, 0.3, 0.7, 0.78, r) : 0; N.left.position.set(-hand * 0.12 + push * 0.05, -hand * 0.1 + push * 0.03, hand * 0.32); N.left.rotation.set(0, 0, -hand * 0.4);
    } else if (!G) {
      N.mag.position.set(-out * 0.05, -out * 0.42, out * 0.04); N.mag.rotation.set(out * 0.5, 0, -out * 0.3);
      N.left.position.set(-out * 0.05 - rack * 0.05 + hand * 0.005, -out * 0.42 + hand * -0.06 + rack * 0.13, hand * 0.165 + out * 0.04 + rack * 0.33 * (style === 'bolt' ? 0 : 1)); N.left.rotation.set(0, 0, -out * 0.25 - rack * 0.3);
    }
    // sniper: work the bolt after every shot, and at the end of a reload
    let work = 0; if (style === 'bolt') { const f = p.sinceShot, b = Math.max(p.ammo > 0 || p.reload > 0 ? hump(0.28, 0.42, 0.62, 0.8, f) : 0, rack); work = b; N.bolt.rotation.z = Math.min(1, b * 2) * 0.75; N.bolt.position.z = b * 0.075; N.bolt.position.y = Math.min(1, b * 2) * -0.004; N.right.position.set(b * 0.03, b * 0.075, -b * 0.03); }
    if (style === 'drum') { this.drum += (this.drumTo - this.drum) * k(16); const cy = -0.002, q = this.drum; N.mag.rotation.z = q; N.mag.position.set(0 + cy * Math.sin(q), cy - cy * Math.cos(q), 0); }

    // equipment: the left hand brings it up, then whips it forward
    const kind = inHand(p); if (kind !== this.itemKind) { this.itemKind = kind; if (this.item) this.toss.remove(this.item); this.item = itemModel(kind); this.toss.add(this.item); if (this.itemKind === 'tknife') this.item.rotation.set(1.1, 0, 0); if (this.itemKind === 'mine') this.item.scale.setScalar(0.55); }
    if (p.ready >= 0 && this.item) this.item.visible = true; this.up += ((p.ready >= 0 ? 1 : 0) - this.up) * k(p.ready >= 0 ? 15 : 22); this.away = Math.max(0, this.away - dt * 3.4); const busyHand = Math.max(this.up, this.away > 0 ? 1 - (1 - this.away) ** 3 : 0); this.toss.visible = busyHand > 0.03;
    // the throw in three beats: a short pull back, the whip forward, and the arm following through down and across. Anything with a pin gets it pulled first, with a flick of the wrist
    if (this.toss.visible) { const shakeIt = p.ready > 1.4 && kind === 'frag' ? Math.sin(this.t * 60) * 0.002 * (p.ready - 1.2) : 0, a = this.away > 0 ? 1 - this.away : 0, back = this.away > 0 ? hump(0, 0.12, 0.2, 0.36, a) : 0, whip = this.away > 0 ? ramp(0.14, 0.52, a) : 0, after = this.away > 0 ? ramp(0.42, 1, a) : 0, pin = p.ready >= 0 && kind !== 'tknife' && kind !== 'glass' && kind !== 'mine' ? hump(0.06, 0.13, 0.2, 0.34, p.ready) : 0, sway = p.ready > 0.3 ? Math.sin(this.t * 2.1) * 0.004 : 0, lift = 1 - (1 - this.up) ** 2 + Math.sin(Math.min(1, this.up) * Math.PI) * 0.06;
      this.toss.position.set((this.cam.aspect < 1 ? -0.05 : -0.17) + whip * 0.13 + after * 0.07 + shakeIt + sway, -0.42 + Math.max(lift, this.away > 0 ? 1 - (1 - this.away) ** 3 : 0) * 0.3 + back * 0.05 + whip * 0.05 - after * 0.2 + pin * 0.015, -0.42 + this.up * 0.05 + back * 0.09 - whip * 0.36 + after * 0.14);
      this.toss.rotation.set(0.12 + back * 0.55 - whip * 1.15 - after * 0.35 + pin * 0.12, 0.2 - after * 0.25, 0.12 - whip * 0.3 + pin * 0.38, 'YXZ'); }
    this.slung += ((p.using > 0 || p.climb > 0 || p.roll > GX.knees.up || (p.reel && !p.reel.hook) || (p.slide > 0 && !has(p, 'evasion')) ? 1 : 0) - this.slung) * k(16); const low = Math.max(busyHand, this.slung, this.gear.update(p, dt, this.cam.aspect < 1) * 1.15, this.call.update(dt, this.cam.aspect < 1) * 1.25);

    // the knife comes across from the left while the gun drops away
    const kt = p.knife > 0 ? 1 - p.knife / KNIFE.time : 1, cut = hump(0, 0.16, 0.42, 0.85, kt), swipe = ramp(0.1, 0.4, kt); this.blade.visible = kt < 0.9 && !this.bare; this.held.visible = this.bare;
    // nothing but the knife: held up and across in the right hand, and a swing is a slash from there
    if (this.bare) { const tall = this.cam.aspect < 1, s = hump(0, 0.2, 0.4, 0.95, kt), wind = hump(0, 0.08, 0.12, 0.22, kt), up = this.raise * 0.4; this.held.position.set((tall ? 0.09 : 0.17) + bx * 1.3 - this.sx * 0.4 - s * (tall ? 0.16 : 0.3) + wind * 0.05, (tall ? -0.15 : -0.135) + by * 1.3 + this.sy * 0.35 - up - this.run * 0.05 - this.dip * 0.03 + wind * 0.04 - s * 0.01, -0.43 - s * 0.12); this.held.rotation.set(0.3 - this.run * 0.35 - this.sy * 0.7 - s * 0.55, 0.4 + this.sx + s * 0.35, 0.5 + this.sx * 1.2 + this.run * 0.2 + s * 0.75 - wind * 0.3, 'YXZ'); }
if (this.blade.visible) { this.blade.position.set(-0.34 + swipe * 0.44, -0.52 + cut * 0.36 + Math.sin(swipe * Math.PI) * 0.04, -0.36 - Math.sin(swipe * Math.PI) * 0.2); this.blade.rotation.set(-0.62, 0.75 - swipe * 1.05, 0.3 - swipe * 0.55, 'YXZ'); }

    const tall = this.cam.aspect < 1 ? (H.tilt && !W ? 0.76 : 0.62) : 1, m = (x: number, y: number) => x + (y - x) * a, g = N.gun, rn = this.run * (1 - a), rin = W ? 0.42 : 1, tl = H.tilt ?? LEVEL, hip = (1 - a) * (1 - tip) * (1 - this.run * 0.6);
    // with a gun in each hand, whatever the left hand is busy with sends that gun down out of sight
    if (W) { const busy = Math.min(1, Math.max(busyHand, low - this.slung > 0.01 ? low : 0, cut, this.lone ? 1 : 0)); this.stow += (busy - this.stow) * k(busy > this.stow ? 24 : 14); }
    const stand = (g: T.Group, q: number, kick: number, twist: number, G: readonly number[] | undefined, stow: number, near: number) => {
      g.position.set(q * (m(H.hip[0] * tall, -N.whole.eye.x) - near * 0.014) + bx - this.sx * 0.45 - q * (rn * 0.035 + this.wall * 0.03), m(H.hip[1] - (W && tall < 1 ? 0.028 : 0), -N.whole.eye.y) + by + this.sy * 0.35 - rn * 0.04 - this.raise * 0.3 + tip * (N.pistol ? 0.03 : 0.075) - this.climb * 0.2 - this.dip * 0.035 - this.wall * 0.05 + seat * 0.012 - this.slide * 0.012 - cut * 0.24 - duck - low * 0.17 + work * 0.012 - dipOpen * 0.03 + near * 0.022 - stow * 0.34 + (H.tilt && !W ? rn * 0.045 : 0), m(H.hip[2], N.whole.eye.z) + Math.min(0.16, kick * (0.034 + 0.012 * (1 - a))) + this.wall * 0.16 - tip * 0.05 + rack * 0.02 + near * 0.025);
      g.rotation.set(kick * (0.012 + 0.028 * (1 - a)) - this.sy * 0.7 - rn * 0.16 - this.raise * 0.8 + tip * 0.42 - this.climb * 0.5 - this.wall * 0.35 - cut * 0.5 - low * 0.42 + work * 0.03 + dipOpen * 0.12 - duck * 3 + tl[0] * hip, this.sx * 1.1 + q * ((tl[1] - 0.02) * hip * (tall < 1 ? 0.75 : 1) + rn * 0.66 * rin + tip * 0.36 + this.climb * 0.5 * rin + this.wall * 0.5 * rin + 0.02 * (1 - a)), this.sx * 1.4 + twist * 0.012 + q * (-tip * 0.62 + rn * 0.18 - this.slide * 0.26 * (1 - a) - this.climb * 0.3 + cut * 0.4 + low * 0.2 - work * 0.1 + tl[2] * hip), 'YXZ');
      if (G) { g.position.x += q * G[0]; g.position.y += G[1]; g.position.z += G[2]; g.rotation.x += G[3]; g.rotation.y += q * G[4]; g.rotation.z += q * G[5]; }
    };
    stand(g, 1, this.kick, this.twist, G, 0, W ? up : 0); if (W) stand(W.gun, -1, this.kick2, this.twist2, W.rig.gun, this.stow, up);
    if (this.lookW > 0.002) { const o = turnOf(H.reload, this.bare)(this.lookT), q = this.lookW, T = this.bare ? this.held : g; T.position.x += o[0] * q; T.position.y += o[1] * q; T.position.z += o[2] * q; T.rotation.x += o[3] * q; T.rotation.y += o[4] * q; T.rotation.z += o[5] * q; this.spin.rotation.y = this.bare ? (o[6] ?? 0) : 0; } else this.spin.rotation.y = 0;
    // the gun is drawn as if through a normal lens, so a wide view doesn't stretch it
    // and a Liquid Lens brings the world closer without the gun growing
    if (!((p as { zoom?: number }).zoom! > 0)) this.wideFov = this.cam.fov; const s = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan(((HAND_FOV * (1 - a) + this.wideFov * a) * Math.PI) / 360); this.root.scale.set(s, s, 1);
    if (!p.alive) this.light.intensity = this.gear.lamp.intensity = 0; this.root.visible = p.alive; N.gun.visible = !this.bare && !(p.weapon.scope && p.aim > 0.86); if (W) W.gun.visible = !this.bare && this.stow < 0.97; this.root.updateWorldMatrix(true, true); this.muzzle.set(N.mz[0], N.mz[1], N.mz[2]).applyMatrix4((W && this.side ? W.gun : g).matrixWorld);
    // on a ladder the gun is out of the way, and each hand holds a rung while you go past it
    if (p.climb && this.climb > 0.8) N.gun.visible = false; if (W && p.climb) W.gun.visible = false; this.rungs.forEach((g, i) => { g.visible = p.climb > 0; if (!g.visible) return; const t = (((p.y / 0.6 + i * 0.5) % 1) + 1) % 1, u = t < 0.7 ? 1 - t / 0.7 : (t - 0.7) / 0.3, lift = t > 0.7 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.06 : 0; g.position.set((i ? 1 : -1) * (this.cam.aspect < 1 ? 0.12 : 0.2), -0.36 + u * 0.3 - (1 - this.climb) * 0.4, -0.5 + lift); });
    this.attached(p, dt, N, a, speed); const O = this.gear.worn; O.update(p, dt, this.cam.aspect < 1, p.yaw, p.pitch, W ? [N.gun, W.gun, this.toss, this.gear.root, this.blade, this.held] : [N.gun, this.toss, this.gear.root, this.blade, this.held], this.calm, N.rig?.grab.visible ? N.rig.grab : N.left); if (this.oneHand !== O.busy) { this.oneHand = O.busy; for (const h of this.guns.values()) h.left.visible = !O.busy; }
  }
  /** sights, wheels, legs and lights on whatever is in your hands */
  private attached(p: Player, dt: number, N: Held, a: number, speed: number) {
    const { fitted: f, live } = N.whole, r = p as Player & { zoom?: number; bipod?: number; fed?: number }; this.squeeze = fitted(p.weapon, 'lens') ? r.zoom ?? 0 : 0;
    N.rig?.settle(p, this.cam); if (f || live) { const s = { ammo: p.ammo, most: p.weapon.magazine, reload: p.reload > 0 ? 1 - p.reload / p.reloadAll : 0, dt, aim: p.aim, cam: this.cam, since: p.sinceShot, drawn: 9, far: this.far, still: p.alive && (r.bipod !== undefined ? r.bipod > 0 : p.crouching && p.grounded && speed < 0.25), pulled: (r.fed ?? 9) < 0.08, fired: this.fired, squeeze: this.squeeze }; live?.(s); f?.live(s); N.twin?.whole.fitted?.live(s); } this.fired = false;
    // the beam runs from the box to exactly what is under the crosshair. It goes out while the gun is busy or up at your eye
    const L = f?.laser; if (!L || this.bare || !p.alive || p.aim > 0.35 || p.reload > 0 || this.run > 0.3 || this.raise > 0.12 || this.slung > 0.2 || p.knife > 0 || p.ready >= 0 || this.wall > 0.4 || !N.gun.visible) { this.laser.hide(); return; }
    this.from.set(L.at[0], L.at[1], L.at[2]); const ride = L.on ? N.rig?.made.parts[L.on] ?? N.mag : null; this.from.applyMatrix4(N.gun.matrixWorld); if (ride) ride.updateWorldMatrix(true, false); this.cam.worldToLocal(this.from); this.laser.set(this.from, this.to.set(0, 0, -Math.min(this.far, 45) + 0.03), this.far < 45);
  }
}
