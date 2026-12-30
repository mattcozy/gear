// The menu's stage: your operator on a roof in the rain (rooftop.ts), or standing in a real map from GEAR Cases, or one gun up close with the same roof far out of focus.
import * as T from 'three';
import { Q, envMap, cine, warm as compile } from './materials.js';
import { view } from './renderer';
import { Crowd, Figure } from './figures';
import { buildGun, pairOf } from './armory';
import { kitOf } from '../sim/kit';
import { makePlayer, type Player } from '../sim/player';
import type { OperatorId } from './operators';
import { Rooftop, WET } from './rooftop';
import { WEAPONS, type Weapon } from '../sim/weapons';
import { menuSpot } from '../sim/menuspot';
import type { GameMap } from '../sim/maps';
import { dripping } from './trickle';

/** a map from GEAR Cases to stand in: the game's own copy of it, the one a match uses, so there is only ever one map in memory */
export interface Stand { scene: T.Scene; expo: number; /** the match's own things, kept out of sight */ stage: T.Object3D; tick(t: number, dt: number): void; map: GameMap }

export class Studio {
  readonly scene = new T.Scene(); private cam = new T.PerspectiveCamera(30, 1, 0.1, 4000); private crowd: Crowd; private fig = new Figure(); private man: Player; private held: T.Group | null = null; private held2: T.Group | null = null; private heldId = ''; /** who is on screen: stays put until the next one has arrived */ private wore: OperatorId = 'vesper'; private shown = new Map<string, T.Group>(); private focus: 'operator' | string = 'operator'; private spin = 0; private spinV = 0; private t = 0; private zoom = 0;
  /** where the subject sits on screen: -1 left to 1 right, and how far up */
  offsetX = 0; offsetY = 0;
  /** share of the screen's width that is free for the subject */
  room = 1;
  /** share of its height the operator should fill */
  fit = 0.81; private roof = new Rooftop(); private fog = new T.Fog('#0c1319', 16, 60); private hemi = new T.HemisphereLight('#8e9aa0', '#2c2822', 1.25); private shade = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.55 })); private calm = matchMedia('(prefers-reduced-motion: reduce)'); private ox = 0; private oy = 0;
  constructor() {
    const s = this.scene; s.background = new T.Color('#070b0f'); s.fog = this.fog; s.environment = envMap(); s.environmentIntensity = 0.62; this.crowd = new Crowd(s, Q.level > 0); this.man = makePlayer(0, '', 0, false, kitOf()); this.fig.ready = 1;
    this.shade.position.y = 0.004; this.shade.receiveShadow = true; s.add(this.shade, ...this.roof.parts);
    const key = new T.DirectionalLight('#e6e4dc', 4.6); key.position.set(-2.6, 3.8, 3.2); key.target.position.set(0, 0.9, 0); s.add(key, key.target); if (Q.shadow) { key.castShadow = true; key.shadow.mapSize.setScalar(1024); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 1, far: 10 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; }
    const rim = new T.DirectionalLight('#a6d4ec', 21); rim.position.set(3, 3, -3.6); const warm = new T.DirectionalLight('#ffa060', 5); warm.position.set(-3.6, 1.9, -3); s.add(warm, rim, this.hemi); for (const l of [key, rim, warm, this.hemi]) l.layers.enable(WET); this.lamps = [[key, 4.6], [rim, 21], [warm, 5]]; setTimeout(() => this.prime(), 1500);
  }
  /** builds every shader and picture while the title is up, so the first look at the menu doesn't stutter */
  private prime() { const cam = this.cam; cam.position.set(0, 1.12, 5); cam.lookAt(0, 0.93, 0); cam.aspect = view.w / view.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.roof.back.visible = true; compile(this.scene, cam); this.roof.reflect(this.scene, cam, true); this.roof.blur(this.scene, 0, 0); }
  op: OperatorId = 'vesper';
  /** a map's picture behind the operator in place of the roof, from GEAR Cases. '' for the roof */
  private lamps: [T.Light, number][] = [];
  /** GEAR Cases: a real map round your operator in place of the roof, standing on its floor. null for the roof */
  private place: Stand | null = null; private spot = new T.Group(); private spots = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  stand(p: Stand | null) {
    if (p?.scene === this.place?.scene) return; this.place = p; for (const o of this.roof.parts) this.scene.remove(o); if (!p) { this.scene.add(...this.roof.parts); return; }
    const at = this.spots.get(p.map.id) ?? menuSpot(p.map); this.spots.set(p.map.id, at); this.spot.position.set(at.x, at.y, at.z); this.spot.rotation.set(0, at.yaw, 0);
  }
  /** a console builds a map's shaders a few at a time: the roof stays until they are all there */
  private get inMap() { return !!this.place && !dripping(); }
  /** which of their five GEAR Cases skins, 0 for none */
  skin = 0;
  private gun: Weapon = WEAPONS.amx27;
/** after the graphics card has been taken away and given back */
  relight() { this.scene.environment = envMap(); this.roof.relight(); }
  carry(w: Weapon) { const key = w.id + w.camo + (w.parts ?? ''); if (this.heldId === key) return; this.heldId = key; if (this.held) { this.scene.remove(this.held); this.held.traverse((o) => { (o as T.Mesh).geometry?.dispose(); }); } /* he stands close, so he carries the real thing and not the plain copy */ this.held = buildGun(w.id, w.camo, false, w.parts); /* the roof light is hard: bare steel goes white under it unless it starts darker */ this.held.traverse((o) => { const m = o as T.Mesh, k = m.material as T.MeshStandardMaterial, c = m.geometry?.attributes.color; if (c && k.metalness === 0.62) for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5); }); this.held.traverse((o) => { o.castShadow = true; o.layers.enable(WET); }); this.scene.add(this.held); if (this.held2) this.scene.remove(this.held2); this.held2 = w.parts?.includes('dual') ? this.held.clone() : null; if (this.held2) this.scene.add(this.held2); this.man.weapon = w; }
  show(w: Weapon | null) { const next = w ? w.id + w.camo + (w.parts ?? '') : 'operator'; if (w) this.gun = w; if (this.focus === next) return; if (!w || !this.focus.startsWith(w.id)) { this.zoom = 0; this.spin = 0; this.spinV = 0; this.turnIn(w ? -1.5 : 0.7); } else this.turnIn(-0.55); this.focus = next; }
  /** a turn that settles: he looks round as a screen opens, and a gun swings in when it is picked */
  private swing = 0; turnIn(by: number) { if (!this.calm.matches) this.swing = by; }
  drag(px: number) { this.spinV = px * 0.6; this.spin += px * 0.009; }
  render(dt: number) {
    this.t += dt; this.zoom += (1 - this.zoom) * (1 - Math.exp(-dt * 5)); this.spinV *= Math.exp(-dt * 4); this.swing *= Math.exp(-dt * 5.5); if (Math.abs(this.swing) < 0.002) this.swing = 0; this.spin += this.spinV * dt * 0.5; const k = 1 - Math.exp(-dt * 7); this.ox += (this.offsetX - this.ox) * k; this.oy += (this.offsetY - this.oy) * k;
    const man = this.focus === 'operator'; if ((Q.level > 0) !== this.roof.fine) { for (const o of this.roof.parts) this.scene.remove(o); this.roof.dispose(); this.roof = new Rooftop(); if (!this.place) this.scene.add(...this.roof.parts); } const inMap = this.inMap; this.hemi.intensity = inMap ? 0.5 : 1.25 + this.roof.update(dt, !man) * 1.1; for (const [l, i] of this.lamps) l.intensity = i * (inMap ? 0.45 : 1); this.shade.visible = man; this.crowd.begin();
    if (man) { if (this.crowd.ready(this.op).loaded) this.wore = this.op; const yaw = Math.PI + 0.32 + this.spin + this.swing, breathe = Math.sin(this.t * 1.5) * 0.006; this.man.height = 1.78; this.man.grounded = true; this.fig.pose(this.man, 0, breathe, 0, yaw, 0, dt); this.crowd.draw(this.fig.joints, 0x4fb4c4, this.wore, new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), undefined, this.t, 0, this.wore === this.op ? this.skin : 0); if (this.held) { this.held.position.copy(this.fig.gunPos); this.held.quaternion.copy(this.fig.gunQuat); } if (this.held2) { this.held2.position.copy(this.fig.gun2Pos); this.held2.quaternion.copy(this.fig.gun2Quat); } }
    this.crowd.end(); if (this.held) this.held.visible = man && this.crowd.ready(this.wore).loaded; if (this.held2) this.held2.visible = this.held!.visible;
    if (!man && !this.shown.has(this.focus)) { for (const [id, o] of this.shown) if (this.shown.size > 3) { this.scene.remove(o); this.shown.delete(id); o.traverse((m) => (m as T.Mesh).geometry?.dispose()); }
      const one = buildGun(this.gun.id, this.gun.camo, false, this.gun.parts), g = this.gun.parts?.includes('dual') ? pairOf(one, buildGun(this.gun.id, this.gun.camo, false, this.gun.parts)) : one, box = new T.Box3().setFromObject(g), mid = box.getCenter(new T.Vector3()), turn = new T.Group(); g.position.sub(mid); turn.add(g); turn.userData.len = box.max.z - box.min.z; this.scene.add(turn); this.shown.set(this.focus, turn); }
    for (const [id, g] of this.shown) { g.visible = id === this.focus; if (g.visible) { g.position.set(0, 1.25, 0); g.rotation.set(0.12, Math.PI / 2 + 0.25 + Math.sin(this.t * 0.35) * 0.22 + this.spin + this.swing, 0); } }
    const cam = this.cam; cam.fov = 30; const len = man ? 0 : (this.shown.get(this.focus)?.userData.len ?? 0.9), dist = man ? 2.04 / (0.536 * this.fit) - this.zoom * 0.2 : Math.max(0.8, (len * 0.98) / (0.536 * Math.max(0.2, this.room) * (view.w / view.h))) - this.zoom * 0.06; const sway = man && !this.calm.matches ? dist * 0.012 : 0; cam.position.set(Math.sin(this.t * 0.13) * sway, (man ? 1.12 : 1.3) + Math.sin(this.t * 0.17) * sway * 0.35, dist); this.fog.near = dist + 4; this.fog.far = dist + 46; cam.lookAt(0, man ? 0.93 : 1.25, 0); cam.setViewOffset(view.w, view.h, -this.ox * view.w * 0.5, this.oy * view.h * 0.5, view.w, view.h); cam.aspect = view.w / view.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (inMap) { /* the map is the background: nothing to reflect or blur */ } else if (man) { this.crowd.ready(this.wore).mesh.traverse(wet); this.roof.reflect(this.scene, cam, Math.abs(this.spinV) > 0.02 || this.swing !== 0 || this.zoom < 0.99); } else this.roof.blur(this.scene, this.ox, this.oy);
    const P = this.place; if (!P || !inMap) { cine(this.scene, cam, 0, 0, view.w, view.h, { time: this.t % 10, expo: 1.15 }); return; }
    // everything of the menu's, the camera too, goes to the spot in the map for one picture, then comes back
    const kids = [...this.scene.children]; this.spot.add(...kids, cam); P.stage.visible = false; P.scene.add(this.spot); P.tick(this.t, dt);
    try { cine(P.scene, cam, 0, 0, view.w, view.h, { time: this.t % 10, expo: P.expo }); } finally { P.scene.remove(this.spot); this.spot.remove(cam); this.scene.add(...kids); P.stage.visible = true; }
  }
}
const wet = (o: T.Object3D) => { o.layers.enable(WET); };
