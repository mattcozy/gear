// Which model belongs to which weapon id, and how each one is held.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sketchGun } from './guns.js';
import { pistol } from './pistol';

export interface Hold { /** hip position: right, down, forward */ hip: [number, number, number]; aimZ: number; rh: number[]; lh: number[]; muzzle: number[]; ahead: number }
export const HOLDS: Record<string, Hold> = {
  amx27: { hip: [0.105, -0.178, -0.335], aimZ: -0.37, rh: [0, -0.086, 0.098], lh: [0, -0.092, -0.262], muzzle: [0, 0.012, -0.62], ahead: 0.26 },
  pistol: { hip: [0.092, -0.135, -0.4], aimZ: -0.42, rh: [0.004, -0.055, 0.034], lh: [-0.016, -0.06, 0.028], muzzle: [0, 0.032, -0.17], ahead: 0.46 },
};
export const holdOf = (id: string) => HOLDS[id] ?? HOLDS.amx27;
export const buildGun = (id: string): T.Group => (id === 'pistol' ? pistol() : (sketchGun(0) as T.Group));

const cache = new Map<string, T.Group>();
/** the gun as other people carry it: squeezed into one mesh so a full lobby stays cheap to draw */
export function worldGun(id: string): T.Group {
  let made = cache.get(id);
  if (!made) {
    const src = buildGun(id), parts: T.BufferGeometry[] = [], c = new T.Color(); src.updateMatrixWorld(true);
    src.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return; const mat = m.material as T.MeshStandardMaterial, g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = g.attributes.position.count, a = new Float32Array(n * 3);
      c.copy(mat.userData.camo ? new T.Color('#aeb3b9') : id === 'pistol' ? new T.Color('#33383b') : mat.color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setAttribute('color', new T.BufferAttribute(a, 3)); parts.push(g);
    });
    made = new T.Group(); made.add(new T.Mesh(mergeGeometries(parts)!, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }))); cache.set(id, made);
  }
  return made.clone();
}
