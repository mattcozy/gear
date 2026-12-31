// Models for the pieces of equipment, in the hand and out in the world.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EquipId } from '../sim/kit';

const cache = new Map<EquipId, T.BufferGeometry>(); let paint: T.MeshStandardMaterial | null = null, glassy: T.MeshStandardMaterial | null = null, cobalt: T.MeshStandardMaterial | null = null;
function shape(kind: EquipId): T.BufferGeometry {
  let g = cache.get(kind); if (g) return g; const parts: T.BufferGeometry[] = [], c = new T.Color();
  const add = (geo: T.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)), n = q.attributes.position.count, a = new Float32Array(n * 3); c.set(color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); parts.push(q); };
  const cyl = (a: number, b: number, h: number, n = 16) => new T.CylinderGeometry(a, b, h, n), box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d), P = Math.PI / 2;
  const lever = (y: number) => { add(cyl(0.016, 0.018, 0.024, 10), '#8d9296', 0, y, 0); add(box(0.014, 0.075, 0.006), '#8d9296', 0, y - 0.028, 0.036, -0.16); add(new T.TorusGeometry(0.014, 0.0022, 6, 14), '#c2c6c8', 0.026, y, 0, 0, P); };
  if (kind === 'frag') { add(new T.SphereGeometry(0.041, 18, 12).scale(1, 1.18, 1), '#4c5736'); for (const y of [-0.022, 0, 0.022]) add(new T.TorusGeometry(0.04 - Math.abs(y) * 0.25, 0.0026, 5, 20), '#363f27', 0, y, 0, P); add(cyl(0.0415, 0.0415, 0.007), '#d9a22a', 0, 0.031, 0); lever(0.058); }
  if (kind === 'flash') { add(cyl(0.024, 0.024, 0.1), '#5e676b'); for (const y of [-0.05, 0.05]) add(cyl(0.028, 0.028, 0.012, 6), '#2a2f32', 0, y, 0); for (let i = 0; i < 6; i++) add(cyl(0.006, 0.006, 0.004, 8), '#15181a', Math.cos(i * 1.047) * 0.0235, 0.012, Math.sin(i * 1.047) * 0.0235, P, 0, i * 1.047); add(cyl(0.0246, 0.0246, 0.014), '#dfe4e6', 0, -0.022, 0); lever(0.07); }
  if (kind === 'smoke') { add(cyl(0.03, 0.03, 0.12), '#59615c'); for (const y of [-0.059, 0.059]) add(cyl(0.032, 0.032, 0.01), '#2a2f32', 0, y, 0); add(cyl(0.0307, 0.0307, 0.034), '#b9bdb6', 0, 0.012, 0); for (let i = 0; i < 4; i++) add(cyl(0.006, 0.006, 0.004, 8), '#15181a', Math.cos(i * 1.571) * 0.017, 0.0655, Math.sin(i * 1.571) * 0.017); for (let i = 0; i < 6; i++) add(box(0.004, 0.05, 0.004), '#434a46', Math.cos(i * 1.047) * 0.0305, -0.03, Math.sin(i * 1.047) * 0.0305, 0, -i * 1.047); lever(0.08); }
  if (kind === 'thermite') { add(cyl(0.03, 0.03, 0.13), '#8c2f1c'); for (const y of [-0.06, 0.06]) add(cyl(0.032, 0.032, 0.012), '#2a2d2f', 0, y, 0); add(cyl(0.0306, 0.0306, 0.02), '#e4dfd0', 0, 0.015, 0); add(cyl(0.0308, 0.0308, 0.006), '#e4dfd0', 0, -0.012, 0); lever(0.08); }
  if (kind === 'tknife') { const s = new T.Shape(); s.moveTo(-0.013, 0); s.lineTo(0.013, 0); s.lineTo(0.015, 0.09); s.lineTo(0, 0.15); s.lineTo(-0.015, 0.09); s.closePath(); add(new T.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }).translate(0, 0, -0.002), '#b9c0c4', 0, 0, -0.02, -P); add(box(0.022, 0.008, 0.1), '#24282b', 0, 0, 0.03); for (const z of [0.005, 0.03, 0.055]) add(cyl(0.004, 0.004, 0.01, 8), '#9aa1a5', 0, 0, z); }
  if (kind === 'mine') { add(cyl(0.12, 0.13, 0.045, 22), '#454b36'); add(cyl(0.07, 0.075, 0.014, 18), '#333826', 0, 0.028, 0); for (let i = 0; i < 6; i++) add(box(0.02, 0.05, 0.02), '#333826', Math.cos(i * 1.047) * 0.122, 0, Math.sin(i * 1.047) * 0.122, 0, -i * 1.047); }
  // Digi-Charge: a polished cobalt sphere in a dark cage, with a lit ring round its middle and a lit cap
  if (kind === 'digi') { add(new T.SphereGeometry(0.036, 20, 14), '#10275e'); for (let i = 0; i < 4; i++) add(new T.TorusGeometry(0.037, 0.0028, 5, 22), '#14181c', 0, 0, 0, 0, i * 0.785); add(new T.TorusGeometry(0.0375, 0.0042, 6, 26), '#bfe6ff', 0, 0, 0, P); add(cyl(0.012, 0.016, 0.014, 12), '#14181c', 0, 0.039, 0); add(cyl(0.0075, 0.0075, 0.006, 10), '#bfe6ff', 0, 0.048, 0); lever(0.058); }
  if (kind === 'glass') { add(cyl(0.03, 0.033, 0.13), '#7ba79c'); add(cyl(0.012, 0.022, 0.05, 14), '#7ba79c', 0, 0.088, 0); add(cyl(0.0337, 0.034, 0.05), '#d9d1b8', 0, -0.012, 0); }
  g = mergeGeometries(parts)!; cache.set(kind, g); return g;
}
export function itemModel(kind: EquipId): T.Mesh {
  paint ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }); glassy ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.75 });
  // the same kind of material as the paint, so it costs no new shader: only shinier, and lit from inside
  cobalt ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.9, emissive: '#2a6cff', emissiveIntensity: 0.32 });
  const m = new T.Mesh(shape(kind), kind === 'glass' ? glassy : kind === 'digi' ? cobalt : paint); m.userData.shared = true; return m;
}
let shardG: T.BufferGeometry | null = null, shardM: T.Material | null = null;
/** a patch of broken glass on the floor */
export function shards(): T.Mesh {
  if (!shardG) { const pos: number[] = []; for (let i = 0; i < 230; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 2, s = 0.03 + Math.random() * 0.085, t = Math.random() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, tilt = Math.random() * 0.05; for (let k = 0; k < 3; k++) { const q = t + k * (1.5 + Math.random()); pos.push(x + Math.cos(q) * s, 0.012 + (k === 0 ? tilt : 0), z + Math.sin(q) * s); } } shardG = new T.BufferGeometry(); shardG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); shardG.computeVertexNormals(); }
  shardM ??= new T.MeshStandardMaterial({ color: '#cfeae4', roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.72, side: T.DoubleSide, envMapIntensity: 2.4 }); return new T.Mesh(shardG, shardM);
}
