// What killstreaks put in the sky: a pilotless gunship, a missile and the marks a missile's camera draws on people.
import * as T from 'three';
import { metal, poly } from './materials.js';
import type { Strike } from '../sim/streaks';

const glow = (c: T.ColorRepresentation, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, toneMapped: false, side: T.DoubleSide });
/** a box that narrows towards one end: `n` is how much of the far end (-z) is left */
const wedge = (w: number, h: number, d: number, nx = 1, ny = 1) => { const g = new T.BoxGeometry(w, h, d), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) { p.setX(i, p.getX(i) * nx); p.setY(i, p.getY(i) * ny); } g.computeVertexNormals(); return g; };
let made: { ship: T.Group; missile: T.Group } | null = null;
function make() {
  const hull = poly('#1a1d1f', 0.5), dark = poly('#0d0f10', 0.75), steel = metal('#5d6467', 0.35), cyan = glow('#7fe3ff'), red = glow('#ff4a26'), ship = new T.Group(), missile = new T.Group();
  const put = (to: T.Object3D, g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
  // body: a blunt hammer of a nose where the cockpit used to be, a spine and a split tail
  put(ship, wedge(1.15, 1.0, 1.9, 0.55, 0.5), hull, 0, -0.05, -1.75); put(ship, new T.BoxGeometry(1.25, 1.05, 2.0), hull, 0, 0, 0.1); put(ship, wedge(1.2, 1.0, 2.2, 1, 1).rotateY(Math.PI), hull, 0, 0, 1.6); put(ship, wedge(0.42, 0.44, 2.6, 1.7, 1.5), hull, 0, 0.12, 3.2); put(ship, wedge(0.8, 0.3, 3.2, 0.5, 0.6), dark, 0, 0.6, 0.2);
  for (const s of [-1, 1]) { put(ship, wedge(0.07, 1.05, 0.9, 1, 0.6), hull, s * 0.42, 0.6, 4.3, -0.35, 0, s * -0.45); put(ship, wedge(1.5, 0.16, 0.95, 1, 0.7), hull, s * 1.25, 0.32, 0.25, 0, 0, s * 0.06); put(ship, new T.CylinderGeometry(0.15, 0.15, 1.5, 10), dark, s * 1.15, -0.05, 0.15, Math.PI / 2); put(ship, new T.CylinderGeometry(0.11, 0.05, 0.3, 10), red, s * 1.15, -0.05, -0.68, Math.PI / 2);
    // ducted rotors
    const duct = new T.TorusGeometry(1.12, 0.13, 8, 28).rotateX(Math.PI / 2); put(ship, duct, steel, s * 2.75, 0.42, 0.25); const fan = new T.Group(); fan.name = 'fan'; fan.position.set(s * 2.75, 0.42, 0.25); for (let i = 0; i < 4; i++) { const b = put(fan, new T.BoxGeometry(1.05, 0.03, 0.17), dark, 0, 0, 0); b.geometry.translate(0.52, 0, 0); b.rotation.set(0.22, (i * Math.PI) / 2, 0); } put(fan, new T.CylinderGeometry(0.17, 0.2, 0.26, 12), steel, 0, 0, 0); ship.add(fan); const blur = put(ship, new T.CircleGeometry(1.02, 28).rotateX(-Math.PI / 2), glow('#0b0d0e', 0.32), s * 2.75, 0.45, 0.25); blur.castShadow = false;
    put(ship, new T.BoxGeometry(0.03, 0.05, 2.4), cyan, s * 0.635, 0.18, 0.3); }
  put(ship, new T.SphereGeometry(0.3, 18, 12), dark, 0, -0.42, -2.0); put(ship, new T.CircleGeometry(0.13, 18), red, 0, -0.45, -2.305, 0, Math.PI, 0); const gun = put(ship, new T.CylinderGeometry(0.055, 0.055, 1.5, 8), steel, 0, -0.78, -1.35, Math.PI / 2); gun.name = 'gun'; put(ship, new T.BoxGeometry(0.34, 0.34, 0.55), dark, 0, -0.66, -0.75);
  // missile, nose to -z
  put(missile, new T.CylinderGeometry(0.17, 0.17, 1.7, 14), hull, 0, 0, 0, Math.PI / 2); put(missile, new T.ConeGeometry(0.17, 0.5, 14), steel, 0, 0, -1.1, -Math.PI / 2); put(missile, new T.CylinderGeometry(0.175, 0.175, 0.07, 14), red, 0, 0, -0.55, Math.PI / 2); for (let i = 0; i < 4; i++) { const f = put(missile, wedge(0.03, 0.42, 0.5, 1, 0.4), dark, 0, 0, 0.62); f.rotation.z = (i * Math.PI) / 2 + 0.78; f.position.set(-Math.sin(f.rotation.z) * 0.32, Math.cos(f.rotation.z) * 0.32, 0.62); } put(missile, new T.ConeGeometry(0.15, 0.9, 12), glow('#ffb45c', 0.85), 0, 0, 1.3, Math.PI / 2);
  for (const g of [ship, missile]) g.traverse((o) => { o.frustumCulled = false; }); return { ship, missile };
}
export const strikeModel = (kind: Strike['kind']): T.Group => { const g = (made ??= make())[kind === 'overwatch' ? 'ship' : 'missile'].clone(); if (kind === 'bomblet') g.scale.setScalar(0.6); return g; };
/** corner brackets round someone, seen from above through anything */
export function heatMark(color: T.ColorRepresentation): T.Mesh { const p: number[] = [], bar = (x0: number, y0: number, x1: number, y1: number) => p.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0); for (const x of [-1, 1]) for (const y of [-1, 1]) { bar(x, y, x * 0.55, y * 0.88); bar(x, y, x * 0.88, y * 0.55); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = glow(color, 0.95); m.depthTest = false; const o = new T.Mesh(g, m); o.renderOrder = 20; o.frustumCulled = false; o.visible = false; return o; }
