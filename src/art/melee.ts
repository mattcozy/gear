// Melee weapons from GEAR Cases: looks only, every one is the knife underneath. Built from plain shapes, held the way the knife is:
// the grip round the origin running up +y, and the flat of the blade turned to face you.
import * as T from 'three';
import { flatMetal } from './materials.js';

type P = [number, number][];
const plate = (pts: P, d: number) => { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
/** a smooth outline from a few points, for curved blades */
const curve = (pts: P, n = 24) => { const c = new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))); return c.getPoints(n).map((v) => [v.x, v.y] as [number, number]); };
const kept = new Map<string, T.Group>();

export function meleeModel(id: string): T.Group | null {
  const was = kept.get(id); if (was) return was.clone();
  const g = new T.Group(), add = (geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const steel = flatMetal('#a9b0b5', 0.24, 0.8), bright = flatMetal('#e2e7ea', 0.15, 0.7), dark = flatMetal('#1d2022', 0.8, 0), wrap = flatMetal('#2c3136', 0.9, 0);
  if (id === 'karambit') {
    add(plate([...curve([[-0.012, 0.05], [0.02, 0.1], [0.012, 0.15], [-0.03, 0.19]]), ...curve([[-0.036, 0.18], [-0.008, 0.14], [-0.004, 0.1], [-0.018, 0.06]])], 0.004), steel);
    add(plate(curve([[0.012, 0.1], [0.006, 0.15], [-0.03, 0.188], [-0.034, 0.183]]).concat([[-0.002, 0.14], [0.004, 0.1]]), 0.0022), bright);
    add(new T.BoxGeometry(0.03, 0.1, 0.018), dark, 0, 0, 0); for (let i = 0; i < 4; i++) add(new T.BoxGeometry(0.032, 0.004, 0.02), wrap, 0, -0.035 + i * 0.022, 0);
    add(new T.TorusGeometry(0.019, 0.0055, 8, 18), steel, 0, -0.075, 0);
  } else if (id === 'katana') {
    add(plate(curve([[-0.008, 0.06], [-0.012, 0.3], [-0.02, 0.48], [-0.03, 0.56], [-0.004, 0.5], [0.006, 0.3], [0.008, 0.06]], 40), 0.004), steel);
    add(plate(curve([[-0.0085, 0.07], [-0.013, 0.3], [-0.021, 0.48], [-0.029, 0.55], [-0.012, 0.48], [-0.006, 0.3], [-0.004, 0.07]], 30), 0.0046), bright);
    add(new T.CylinderGeometry(0.036, 0.036, 0.006, 16), dark, 0, 0.056, 0); add(new T.CylinderGeometry(0.015, 0.016, 0.24, 10), wrap, 0, -0.068, 0);
    for (let i = 0; i < 8; i++) add(new T.TorusGeometry(0.0158, 0.0018, 4, 10).rotateX(Math.PI / 2).rotateZ(i % 2 ? 0.35 : -0.35), dark, 0, 0.035 - i * 0.028, 0); add(new T.CylinderGeometry(0.017, 0.015, 0.014, 10), steel, 0, -0.19, 0);
  } else if (id === 'pickaxe') {
    const wood = flatMetal('#6b4a2e', 0.85, 0); add(new T.CylinderGeometry(0.014, 0.017, 0.4, 10), wood, 0, 0.09, 0);
    add(new T.BoxGeometry(0.036, 0.03, 0.03), dark, 0, 0.28, 0); for (const s of [1, -1]) add(new T.ConeGeometry(0.014, 0.13, 8).rotateZ(-s * Math.PI / 2 - s * 0.18), steel, s * 0.08, 0.268, 0);
  } else if (id === 'mace') {
    add(new T.CylinderGeometry(0.014, 0.016, 0.3, 10), dark, 0, 0.05, 0); for (let i = 0; i < 6; i++) add(new T.TorusGeometry(0.016, 0.0016, 4, 10).rotateX(Math.PI / 2), wrap, 0, -0.06 + i * 0.016, 0);
    add(new T.SphereGeometry(0.032, 14, 10), steel, 0, 0.23, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, f = add(new T.BoxGeometry(0.006, 0.07, 0.03), bright, Math.cos(a) * 0.03, 0.23, Math.sin(a) * 0.03); f.rotation.y = -a; } add(new T.ConeGeometry(0.012, 0.03, 8), steel, 0, 0.27, 0);
  } else if (id === 'knuckles') {
    const brass = flatMetal('#c9a24a', 0.22, 0.9); for (let i = 0; i < 4; i++) add(new T.TorusGeometry(0.0115, 0.004, 8, 16).rotateY(Math.PI / 2), brass, 0, 0.012 + i * 0.024, 0.012);
    add(plate([[-0.006, 0.0], [0.006, 0.0], [0.004, 0.1], [-0.004, 0.1]], 0.026).rotateY(Math.PI / 2), brass, 0, 0, -0.004); add(new T.BoxGeometry(0.02, 0.09, 0.012), brass, 0, 0.05, -0.022);
  } else if (id === 'steak') {
    const wood = flatMetal('#4a2a18', 0.6, 0); const teeth: P = []; for (let i = 0; i <= 14; i++) teeth.push([-0.009 + (i % 2) * 0.0025, 0.062 + i * 0.0085]);
    add(plate([[0.007, 0.06], [0.008, 0.16], [0.002, 0.19], ...teeth.reverse()], 0.002), steel); add(new T.BoxGeometry(0.018, 0.11, 0.012), wood, 0, 0, 0); for (const y of [-0.03, 0, 0.03]) add(new T.CylinderGeometry(0.003, 0.003, 0.014, 8).rotateX(Math.PI / 2), bright, 0, y, 0);
  } else return null;
  // the flat faces you, the same as the knife's
  const out = new T.Group(); g.rotation.y = Math.PI / 2; out.add(g); kept.set(id, out); return out.clone();
}
