// The menu's dark studio: your operator, or one gun up close, lit from the side.
import * as T from 'three';
import { Q, envMap, cine } from './materials.js';
import { view } from './renderer';
import { Crowd, Figure } from './figures';
import { buildGun, worldGun } from './armory';
import { kitOf } from '../sim/kit';
import { makePlayer, type Player } from '../sim/player';
import type { OperatorId } from './operators';
import { WEAPONS, type Weapon } from '../sim/weapons';

export class Studio {
  readonly scene = new T.Scene(); private cam = new T.PerspectiveCamera(30, 1, 0.05, 60); private crowd: Crowd; private fig = new Figure(); private man: Player; private held: T.Group | null = null; private heldId = ''; /** who is on screen: stays put until the next one has arrived */ private wore: OperatorId = 'vesper'; private shown = new Map<string, T.Group>(); private focus: 'operator' | string = 'operator'; private spin = 0; private spinV = 0; private t = 0; private zoom = 0;
  /** where the subject sits on screen: -1 left to 1 right, and how far up */
  offsetX = 0; offsetY = 0;
  /** share of the screen's width that is free for the subject */
  room = 1;
  /** share of its height the operator should fill */
  fit = 0.81; private ox = 0; private oy = 0;
  constructor() {
    const s = this.scene; s.background = new T.Color('#0d1012'); s.fog = new T.Fog('#0d1012', 16, 40); s.environment = envMap(); s.environmentIntensity = 0.5; this.crowd = new Crowd(s, Q.level > 0); this.man = makePlayer(0, '', 0, false, kitOf()); this.fig.ready = 1;
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, g = x.createRadialGradient(128, 128, 8, 128, 128, 126); g.addColorStop(0, '#8f8a7c'); g.addColorStop(0.35, '#4b4b47'); g.addColorStop(1, '#0d1012'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    // a painted pool of light, with a second sheet that only catches the shadow
    const pool = document.createElement('canvas'); pool.width = pool.height = 256; const y = pool.getContext('2d')!, f = y.createRadialGradient(128, 128, 4, 128, 128, 127); f.addColorStop(0, '#6d6757ff'); f.addColorStop(0.3, '#3e3c35ee'); f.addColorStop(0.7, '#1b1e1f99'); f.addColorStop(1, '#0d101200'); y.fillStyle = f; y.fillRect(0, 0, 256, 256); const pm = new T.CanvasTexture(pool); pm.colorSpace = T.SRGBColorSpace;
    const floor = new T.Mesh(new T.PlaneGeometry(7.6, 7.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: pm, transparent: true, fog: false, depthWrite: false })), shade = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.5 })); shade.position.y = 0.004; shade.receiveShadow = true; s.add(floor, shade);
    const wall = new T.Mesh(new T.PlaneGeometry(15, 7.5), new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.3, fog: false, depthWrite: false })); wall.position.set(0.4, 1.7, -4.5); s.add(wall);
    const key = new T.DirectionalLight('#e6e4dc', 4.6); key.position.set(-2.6, 3.8, 3.2); key.target.position.set(0, 0.9, 0); s.add(key, key.target); if (Q.shadow) { key.castShadow = true; key.shadow.mapSize.setScalar(1024); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 1, far: 10 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; }
    const rim = new T.DirectionalLight('#8fc0d8', 9); rim.position.set(3.2, 2.6, -3.4); const warm = new T.DirectionalLight('#ff6a48', 2.4); warm.position.set(-3.6, 1.5, -2.6); s.add(warm, rim, new T.HemisphereLight('#8e9aa0', '#2c2822', 1.25));
  }
  op: OperatorId = 'vesper';
  private gun: Weapon = WEAPONS.amx27;
/** after the graphics card has been taken away and given back */
  relight() { this.scene.environment = envMap(); }
  carry(w: Weapon) { const key = w.id + w.camo; if (this.heldId === key) return; this.heldId = key; if (this.held) this.scene.remove(this.held); this.held = worldGun(w.id, w.camo); this.held.traverse((o) => { o.castShadow = true; }); this.scene.add(this.held); this.man.weapon = w; }
  show(w: Weapon | null) { const next = w ? w.id + w.camo : 'operator'; if (w) this.gun = w; if (this.focus === next) return; if (!w || !this.focus.startsWith(w.id)) { this.zoom = 0; this.spin = 0; this.spinV = 0; } this.focus = next; }
  drag(px: number) { this.spinV = px * 0.6; this.spin += px * 0.009; }
  render(dt: number) {
    this.t += dt; this.zoom += (1 - this.zoom) * (1 - Math.exp(-dt * 5)); this.spinV *= Math.exp(-dt * 4); this.spin += this.spinV * dt * 0.5; const k = 1 - Math.exp(-dt * 7); this.ox += (this.offsetX - this.ox) * k; this.oy += (this.offsetY - this.oy) * k;
    const man = this.focus === 'operator'; this.crowd.begin();
    if (man) { if (this.crowd.ready(this.op).loaded) this.wore = this.op; const yaw = Math.PI + 0.32 + this.spin, breathe = Math.sin(this.t * 1.5) * 0.006; this.man.height = 1.78; this.man.grounded = true; this.fig.pose(this.man, 0, breathe, 0, yaw, 0, dt); this.crowd.draw(this.fig.joints, 0x4fb4c4, this.wore, new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), undefined, this.t); if (this.held) { this.held.position.copy(this.fig.gunPos); this.held.quaternion.copy(this.fig.gunQuat); } }
    this.crowd.end(); if (this.held) this.held.visible = man && this.crowd.ready(this.wore).loaded;
    if (!man && !this.shown.has(this.focus)) { const g = buildGun(this.gun.id, this.gun.camo), box = new T.Box3().setFromObject(g), mid = box.getCenter(new T.Vector3()), turn = new T.Group(); g.position.sub(mid); turn.add(g); turn.userData.len = box.max.z - box.min.z; this.scene.add(turn); this.shown.set(this.focus, turn); }
    for (const [id, g] of this.shown) { g.visible = id === this.focus; if (g.visible) { g.position.set(0, 1.25, 0); g.rotation.set(0.12, Math.PI / 2 + 0.25 + Math.sin(this.t * 0.35) * 0.22 + this.spin, 0); } }
    const cam = this.cam; cam.fov = 30; const len = man ? 0 : (this.shown.get(this.focus)?.userData.len ?? 0.9), dist = man ? 2.04 / (0.536 * this.fit) - this.zoom * 0.2 : Math.max(0.8, (len * 1.16) / (0.536 * Math.max(0.2, this.room) * (view.w / view.h))) - this.zoom * 0.06; cam.position.set(0, man ? 1.12 : 1.3, dist); cam.lookAt(0, man ? 0.93 : 1.25, 0); cam.setViewOffset(view.w, view.h, -this.ox * view.w * 0.5, this.oy * view.h * 0.5, view.w, view.h); cam.updateMatrixWorld();
    cine(this.scene, cam, 0, 0, view.w, view.h, { time: this.t % 10, expo: 1.15 });
  }
}
