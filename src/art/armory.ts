// Which model belongs to which weapon id, and how each one is held and reloaded.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sketchGun } from './guns.js';
import { pistol } from './pistol';
import type { Camo } from '../sim/weapons';

export type ReloadStyle = 'mag' | 'pistol' | 'break' | 'bolt' | 'drum';
export interface Hold {
  /** hip position: right, down, forward */
  hip: [number, number, number]; aimZ: number; rh: number[]; lh: number[]; muzzle: number[];
  /** how far in front of the chest other people hold it */
  ahead: number; reload: ReloadStyle;
  /** how hard it shoves your hands, how fast it settles, and how much it twists */
  kick: number; settle: number; twist: number;
}
const MODEL: Record<string, number> = { amx27: 0, ripper: 1, '769': 2, snpr67: 3, bucker: 4 };
export const HOLDS: Record<string, Hold> = {
  amx27: { hip: [0.105, -0.178, -0.335], aimZ: -0.37, rh: [0, -0.086, 0.098], lh: [0, -0.092, -0.262], muzzle: [0, 0.012, -0.62], ahead: 0.26, reload: 'mag', kick: 1, settle: 13, twist: 1 },
  ripper: { hip: [0.105, -0.175, -0.34], aimZ: -0.36, rh: [0, -0.09, 0.072], lh: [0, -0.074, -0.104], muzzle: [0, 0.022, -0.29], ahead: 0.33, reload: 'mag', kick: 0.55, settle: 17, twist: 1.5 },
  '769': { hip: [0.11, -0.165, -0.43], aimZ: -0.56, rh: [0, -0.066, 0.182], lh: [0, -0.03, -0.25], muzzle: [0, 0.036, -0.64], ahead: 0.24, reload: 'break', kick: 2.6, settle: 7, twist: 2 },
  snpr67: { hip: [0.11, -0.19, -0.45], aimZ: -0.3, rh: [0, -0.076, 0.206], lh: [0, -0.026, -0.27], muzzle: [0, 0.042, -0.665], ahead: 0.24, reload: 'bolt', kick: 2.4, settle: 6, twist: 1 },
  bucker: { hip: [0.12, -0.2, -0.46], aimZ: -0.4, rh: [0, -0.092, 0.222], lh: [0, -0.066, -0.226], muzzle: [0, 0.048, -0.51], ahead: 0.2, reload: 'drum', kick: 1.9, settle: 8, twist: 0.8 },
  pistol: { hip: [0.092, -0.135, -0.4], aimZ: -0.42, rh: [0.004, -0.055, 0.034], lh: [-0.016, -0.06, 0.028], muzzle: [0, 0.032, -0.17], ahead: 0.46, reload: 'pistol', kick: 1.25, settle: 12, twist: 1.2 },
};
export const holdOf = (id: string) => HOLDS[id] ?? HOLDS.amx27;
export const buildGun = (id: string, camo?: Camo): T.Group => (id === 'pistol' ? pistol(camo) : (sketchGun(MODEL[id] ?? 0, camo) as T.Group));

const TINT: Record<string, string> = { silver: '#aeb3b9', red: '#96241f', walnut: '#5f3b22', obsidian: '#231b30', gold: '#cf9a2c', soot: '#262624', rebar: '#8d877b', hazard: '#a57e28', fracture: '#1d3038', takeover: '#5c6266' };
/** seen from across the map a blacked-out finish is just dark, and a glowing one keeps a hint of its light */
const LIT: Record<string, string> = { soot: '#4a2412', rebar: '#4d2412', hazard: '#5a4214', fracture: '#1f454f', takeover: '#2d4a50' };
const tint = (c: Camo) => { const [id, f] = c.split('-'); return f === 'dark' ? '#1c1e1f' : f === 'lit' ? LIT[id] : TINT[id]; };
const cache = new Map<string, T.Group>();
/** the gun as other people carry it: squeezed into one mesh so a full lobby stays cheap to draw */
export function worldGun(id: string, camo: Camo): T.Group {
  const key = id + camo; let made = cache.get(key);
  if (!made) {
    const src = buildGun(id, camo), parts: T.BufferGeometry[] = [], c = new T.Color(); src.updateMatrixWorld(true);
    src.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return; const mat = m.material as T.MeshStandardMaterial, g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = g.attributes.position.count, a = new Float32Array(n * 3);
      c.copy(mat.userData.camo ? new T.Color(tint(camo)) : id === 'pistol' ? new T.Color('#33383b') : mat.color); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setAttribute('color', new T.BufferAttribute(a, 3)); parts.push(g);
    });
    made = new T.Group(); made.add(new T.Mesh(mergeGeometries(parts)!, new T.MeshStandardMaterial({ vertexColors: true, roughness: camo === 'gold' ? 0.25 : 0.42, metalness: camo === 'gold' ? 0.6 : 0.35 }))); cache.set(key, made);
  }
  return made.clone();
}
