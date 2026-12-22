// Your own hands and rifle.
import * as T from 'three';
import { puff } from './materials.js';
import { arm } from './guns.js';
import { buildGun, holdOf, type Hold } from './armory';
import type { Player } from '../sim/player';

const HAND_FOV = 58;
interface Held { gun: T.Group; mag: T.Group; left: T.Group; sy: number; mz: number[]; hold: Hold; pistol: boolean }
const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a bump that rises from a to b, holds, and falls from c to d */
const hump = (a: number, b: number, c: number, d: number, x: number) => ramp(a, b, x) * (1 - ramp(c, d, x));

export class ViewModel {
  readonly root = new T.Group(); private guns = new Map<string, Held>(); private now!: Held; private flash: T.Sprite; private light = new T.PointLight('#ffb45c', 0, 9, 1.6);
  private kick = 0; private kickV = 0; private twist = 0; private run = 0; private slide = 0; private climb = 0; private wall = 0; private sx = 0; private sy = 0; private bob = 0; private t = 0; private flashT = 0; private raise = 1; private dip = 0;
  muzzle = new T.Vector3();
  constructor(private cam: T.PerspectiveCamera) {
    this.flash = new T.Sprite(new T.SpriteMaterial({ map: puff('flash'), color: new T.Color('#ffc46b').multiplyScalar(5), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); this.flash.visible = false;
    this.light.position.set(0, 0.05, -0.7); this.root.add(this.light); cam.add(this.root); for (const id of ['pistol', 'amx27']) this.hold(id);
  }
  /** bring a weapon into your hands. Each one is built the first time and kept. */
  hold(id: string) {
    let h = this.guns.get(id);
    if (!h) {
      const gun = buildGun(id), u = gun.userData as { sy: number; mz: number[]; mag: T.Group }, left = arm(u, '#4a5250', -1) as T.Group; gun.add(arm(u, '#4a5250', 1) as T.Group, left); gun.traverse((o) => { o.castShadow = false; });
      h = { gun, mag: u.mag, left, sy: u.sy, mz: u.mz, hold: holdOf(id), pistol: id === 'pistol' }; this.guns.set(id, h); this.root.add(gun);
    }
    if (this.now === h) return; for (const o of this.guns.values()) o.gun.visible = o === h; this.now = h; h.gun.add(this.flash); this.flash.position.set(h.mz[0], h.mz[1], h.mz[2]); this.raise = 1;
  }
  fire() { this.kickV += 1; this.twist = (Math.random() - 0.5) * 1.4; this.flashT = 0.04; this.flash.material.rotation = Math.random() * 6; this.flash.scale.setScalar(0.2 + Math.random() * 0.14); }
  draw() { this.raise = 1; }
  land(hard: boolean) { this.dip = hard ? 1 : 0.5; }
  update(p: Player, dt: number, look: { x: number; y: number }, wallGap: number) {
    this.hold(p.weapon.id); const N = this.now, H = N.hold; this.t += dt; const k = (r: number) => 1 - Math.exp(-r * dt), a = p.aim * p.aim * (3 - 2 * p.aim), speed = p.grounded ? Math.hypot(p.vx, p.vz) : 0, mv = Math.min(1, speed / 4.5);
    this.run += ((p.sprinting ? 1 : 0) - this.run) * k(11); this.slide += ((p.slide > 0 ? 1 : 0) - this.slide) * k(13); this.climb += ((p.mantle ? 1 : 0) - this.climb) * k(16); this.raise *= Math.exp(-dt * 8); this.dip *= Math.exp(-dt * 9); this.wall += (Math.min(1, Math.max(0, (0.85 - wallGap) / 0.5)) - this.wall) * k(12);
    // recoil is a spring: a sharp shove back, then a quick settle
    if (this.kickV) { this.kick = Math.min(1.5, this.kick + this.kickV); this.kickV = 0; } this.kick *= Math.exp(-dt * 13); this.twist *= Math.exp(-dt * 15);
    this.sx += (Math.max(-0.07, Math.min(0.07, look.x)) - this.sx) * k(11); this.sy += (Math.max(-0.07, Math.min(0.07, look.y)) - this.sy) * k(11);
    this.bob += speed * dt * (p.sprinting ? 1.75 : 1.95); const bs = mv * (1 - a * 0.88) * (p.crouching ? 0.6 : 1), bx = Math.sin(this.bob) * (0.0085 + this.run * 0.014) * bs, by = -Math.abs(Math.cos(this.bob)) * (0.01 + this.run * 0.012) * bs + Math.sin(this.t * 1.7) * 0.0016 * (1 - a * 0.75);
    this.flashT -= dt; this.flash.visible = this.flashT > 0; this.light.intensity = this.flashT > 0 ? 14 : 0;

    // reload, as a story: tip the gun, pull the magazine, bring up a fresh one, seat it, rack the handle
    const r = p.reload > 0 ? 1 - p.reload / p.weapon.reload : 0, tip = hump(0, 0.14, 0.72, 0.98, r), out = r < 0.42 ? ramp(0.14, 0.34, r) : 1 - ramp(0.44, 0.62, r), hand = hump(0.04, 0.14, 0.64, 0.74, r), seat = hump(0.6, 0.63, 0.64, 0.7, r), rack = hump(0.76, 0.82, 0.86, 0.93, r);
    N.mag.visible = out < 0.93;
    if (N.pistol) { N.mag.position.set(0, -out * 0.3, out * 0.05); N.mag.rotation.set(0, 0, 0); N.left.position.set(-out * 0.04, -out * 0.3 - hand * 0.05 + rack * 0.1, hand * 0.03 + rack * 0.02); N.left.rotation.set(0, 0, -out * 0.3); }
    else {
      N.mag.position.set(-out * 0.05, -out * 0.42, out * 0.04); N.mag.rotation.set(out * 0.5, 0, -out * 0.3);
      N.left.position.set(-out * 0.05 - rack * 0.05 + hand * 0.005, -out * 0.42 + hand * -0.06 + rack * 0.13, hand * 0.165 + out * 0.04 + rack * 0.33); N.left.rotation.set(0, 0, -out * 0.25 - rack * 0.3);
    }

    const tall = this.cam.aspect < 1 ? 0.62 : 1, m = (x: number, y: number) => x + (y - x) * a, g = N.gun, rn = this.run * (1 - a);
    g.position.set(m(H.hip[0] * tall, 0) + bx - this.sx * 0.45 - rn * 0.035 - this.wall * 0.03, m(H.hip[1], -N.sy) + by + this.sy * 0.35 - rn * 0.04 - this.raise * 0.3 + tip * (N.pistol ? 0.03 : 0.075) - this.climb * 0.2 - this.dip * 0.035 - this.wall * 0.05 + seat * 0.012 - this.slide * 0.012, m(H.hip[2], H.aimZ) + this.kick * (0.034 + 0.012 * (1 - a)) + this.wall * 0.16 - tip * 0.05 + rack * 0.02);
    g.rotation.set(this.kick * (0.012 + 0.028 * (1 - a)) - this.sy * 0.7 - rn * 0.16 - this.raise * 0.8 + tip * 0.42 - this.climb * 0.5 - this.wall * 0.35, this.sx * 1.1 + rn * 0.66 + tip * 0.36 + this.climb * 0.5 + this.wall * 0.5 + 0.02 * (1 - a), this.sx * 1.4 + this.twist * 0.012 - tip * 0.62 + rn * 0.18 - this.slide * 0.26 * (1 - a) - this.climb * 0.3, 'YXZ');
    // the gun is drawn as if through a normal lens, so a wide view doesn't stretch it
    const s = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan(((HAND_FOV * (1 - a) + this.cam.fov * a) * Math.PI) / 360); this.root.scale.set(s, s, 1);
    this.root.visible = p.alive; this.root.updateWorldMatrix(true, true); this.muzzle.set(N.mz[0], N.mz[1], N.mz[2]).applyMatrix4(g.matrixWorld);
  }
}
