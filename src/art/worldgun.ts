// The rifle as other people carry it: the same model, squeezed into one mesh so a full lobby stays cheap to draw.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sketchGun } from './guns.js';

export function worldGun(): T.Group {
  const src = sketchGun(0) as T.Group, parts: T.BufferGeometry[] = [], c = new T.Color(); src.updateMatrixWorld(true);
  src.traverse((o) => {
    const m = o as T.Mesh; if (!m.isMesh) return; const mat = m.material as T.MeshStandardMaterial, g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = g.attributes.position.count, a = new Float32Array(n * 3);
    c.copy(mat.userData.camo ? new T.Color('#aeb3b9') : mat.color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setAttribute('color', new T.BufferAttribute(a, 3)); parts.push(g);
  });
  const root = new T.Group(); root.add(new T.Mesh(mergeGeometries(parts)!, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }))); return root;
}
