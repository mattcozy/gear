// Which model belongs to which weapon id, and how each one is held and reloaded.
import { itemModel } from './items';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMO, sketchGun, stillCamo } from './guns.js';
import { pistol } from './pistol';
import { FORGED, FORGED_HOLDS, POINT } from './guns/index';
import { bared, inBlack, type Made } from './guns/forge';
import { irons } from './guns/irons';
import { fit, muzzleOf, laserOf, type Fitted } from './guns/fittings';
import type { PartId } from '../sim/parts';
import { PAIR_CUES } from './guns/index';
export { LaserLine } from './guns/fittings';
import type { Camo } from '../sim/weapons';

export type ReloadStyle = 'mag' | 'pistol' | 'break' | 'bolt' | 'drum' | 'rig';
/** which recording, when in the reload (0 to 1), how loud */
export type Cue = [at: number, name: string, gain: number];
export interface Hold {
  /** hip position: right, down, forward */
  hip: [number, number, number]; /** how the gun is turned at the hip: muzzle up, to the left, over */ tilt?: [number, number, number]; aimZ: number; rh: number[]; lh: number[]; muzzle: number[];
  /** how far in front of the chest other people hold it */
  ahead: number; reload: ReloadStyle;
  /** how far it sinks during a reload, to keep clear of the crosshair */ duck?: number;
  /** how hard it shoves your hands, how fast it settles, and how much it twists */
  kick: number; settle: number; twist: number;
  /** muzzle flash size, when it isn't simply down to the kick */
  flash?: number;
  /** the new guns time their own reload sounds, with another list for reloading from empty */
  cues?: Cue[]; cuesEmpty?: Cue[];
}
const MODEL: Record<string, number> = { amx27: 0, ripper: 1, '769': 2, snpr67: 3, bucker: 4 };
export const HOLDS: Record<string, Hold> = {
  amx27: { hip: [0.12, -0.15, -0.3], tilt: POINT, aimZ: -0.37, rh: [0, -0.086, 0.098], lh: [0, -0.092, -0.262], muzzle: [0, 0.012, -0.62], ahead: 0.26, reload: 'mag', kick: 1, settle: 13, twist: 1 },
  ripper: { hip: [0.12, -0.155, -0.3], tilt: POINT, aimZ: -0.36, rh: [0, -0.09, 0.072], lh: [0, -0.074, -0.104], muzzle: [0, 0.022, -0.29], ahead: 0.33, reload: 'mag', kick: 0.55, settle: 17, twist: 1.5 },
  '769': { hip: [0.115, -0.145, -0.3], tilt: POINT, aimZ: -0.24, rh: [0, -0.066, 0.182], lh: [0, -0.03, -0.25], muzzle: [0, 0.036, -0.64], ahead: 0.24, reload: 'break', kick: 2.6, settle: 7, twist: 2 },
  snpr67: { hip: [0.13, -0.2, -0.42], tilt: POINT, aimZ: -0.3, rh: [0, -0.076, 0.206], lh: [0, -0.026, -0.27], muzzle: [0, 0.042, -0.665], ahead: 0.24, reload: 'bolt', kick: 2.4, settle: 6, twist: 1 },
  bucker: { hip: [0.125, -0.2, -0.38], tilt: POINT, aimZ: -0.4, rh: [0, -0.092, 0.222], lh: [0, -0.066, -0.226], muzzle: [0, 0.048, -0.51], ahead: 0.2, reload: 'drum', kick: 1.9, settle: 8, twist: 0.8 },
  /** the knife alone, held low in the right hand with the left one free */
  blade: { hip: [0.12, -0.2, -0.36], aimZ: -0.4, rh: [0, -0.045, 0.02], lh: [-0.16, -0.2, 0.2], muzzle: [0, 0.18, -0.06], ahead: 0.44, reload: 'pistol', kick: 0, settle: 12, twist: 0 },
  pistol: { hip: [0.092, -0.135, -0.4], aimZ: -0.42, rh: [0.004, -0.055, 0.034], lh: [-0.016, -0.06, 0.028], muzzle: [0, 0.032, -0.17], ahead: 0.46, reload: 'pistol', kick: 1.25, settle: 12, twist: 1.2 },
  ...FORGED_HOLDS,
};
for (const [id, duck] of Object.entries({ amx27: 0.115, m4: 0.1, warmonger: 0.105, fpsmc: 0.1, ruin: 0.075, mp60: 0.1, '769': 0.09, quad: 0.07, snpr67: 0.08, kar98: 0.045, bucker: 0.1, famas: 0.12, an94: 0.1, intermission: 0.105, corkscrew: 0.1, eviction: 0.022, tally: 0.065, slowburn: 0.08, opinion: 0.075, hammer50: 0.075, arma22: 0.075, squeaker: 0.085 })) HOLDS[id].duck = duck;
export const holdOf = (id: string) => HOLDS[id] ?? HOLDS.amx27;
/** a gun in each hand is held a little wider, and has its own way to reload */
export const heldOf = (w: { id: string; parts?: readonly PartId[] }): Hold => { const H = holdOf(w.id); if (!w.parts?.includes('dual')) return H; let t = twins.get(w.id); if (!t) twins.set(w.id, (t = { ...H, hip: [H.hip[0] + 0.02, H.hip[1], H.hip[2]], cues: PAIR_CUES, cuesEmpty: PAIR_CUES })); return t; };
/** Dual wield, laid out to be looked at: one gun, and the other behind and above it */
export function pairOf(a: T.Group, b: T.Group): T.Group { const g = new T.Group(); b.position.set(0.07, 0.075, -0.075); b.rotation.set(0.13, 0, 0); g.add(a, b); return g; }
const twins = new Map<string, Hold>();
/** guns made in guns/. `lite` is the plainer copy other people carry. */
type Parts = readonly PartId[];
/** a gun with everything on it, and where its parts ended up */
export interface Whole { group: T.Group; made: Made | null; fitted: Fitted | null; live: Made['live']; mag: T.Group; bolt: T.Group; /** where your eye goes when you aim: sideways, up, and how far back. The one place that says so */ eye: { x: number; y: number; z: number }; mz: number[] }
export const wholeGun = (id: string, camo: Camo, lite = false, parts: Parts = []): Whole => inBlack(camo === 'obsidian', () => assemble(id, camo, lite, parts));
function assemble(id: string, camo: Camo, lite: boolean, parts: Parts): Whole {
  const made = FORGED[id]?.(camo, lite, parts) ?? null, group = made?.group ?? (id === 'pistol' ? pistol(camo, parts, lite) : (sketchGun(MODEL[id] ?? 0, camo, [...parts] as never[], lite) as T.Group)), u = group.userData as { sy: number; mz: number[]; mag: T.Group; bolt: T.Group }, none = new T.Group();
  const own = made || bared(parts) ? null : irons(id, lite); if (own) group.add(own.group);
  const mz = made?.mz ?? u.mz, fitted = fit(id, parts, lite, mz as [number, number, number], parts.includes('quick') ? footOf(made?.parts.mag ?? u.mag) : undefined); if (fitted) for (const [k, g] of Object.entries(fitted.on)) { const to = !k ? group : made ? made.parts[k] : u.mag; if (k && made) g.position.sub(to.position); to.add(g); }
  const s = fitted?.sight; return { group, made, fitted, live: own?.live, mag: u.mag ?? none, bolt: u.bolt ?? none, eye: s ? { x: s.x, y: s.y, z: s.aimZ } : { x: own?.sx ?? made?.sx ?? 0, y: own?.sy ?? made?.sy ?? u.sy, z: own?.aimZ ?? holdOf(id).aimZ }, mz: fitted?.muzzle ?? mz };
}
/** the middle of the lowest end of a magazine, wherever that gun's magazine ends */
function footOf(g?: T.Group): [number, number, number] | undefined {
  if (!g) return; const p = new T.Vector3(), all: T.Vector3[] = []; let low = Infinity; g.updateMatrixWorld(true); g.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); low = Math.min(low, p.y); all.push(p.clone()); } });
  if (!all.length) return; const lo = new T.Vector3(9, 9, 9), hi = new T.Vector3(-9, -9, -9); for (const q of all) if (q.y < low + 0.009) { lo.min(q); hi.max(q); } return [(lo.x + hi.x) / 2, low, (lo.z + hi.z) / 2];
}
export const buildGun = (id: string, camo?: Camo, lite = false, parts: Parts = []): T.Group => wholeGun(id, camo ?? 'issue', lite, parts).group;
/** where shots leave a gun other people carry, and where its laser starts (null without one) */
export const muzzleAt = (w: { id: string; parts?: Parts }) => muzzleOf(w.id, w.parts, holdOf(w.id).muzzle), laserAt = (w: { id: string; parts?: Parts }) => laserOf(w.id, w.parts);

/** the forged guns share pale textures and keep their real shade in the corners */
const SHADE = new T.Color('#c8c8c8');
/** carried copies have no texture on bare metal and wood, so they take on its average shade instead. Without it, steel looks like white plastic */
const shades = new WeakMap<object, T.Color>();
function tone(mat: T.MeshStandardMaterial): T.Color {
  const pic = mat.map?.image as CanvasImageSource | undefined, out = mat.color.clone(); if (!pic) return out; let s = shades.get(pic as object);
  if (!s) { s = new T.Color(1, 1, 1); try { const k = document.createElement('canvas'), g = k.getContext('2d', { willReadFrequently: true })!; k.width = k.height = 8; g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, v = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; v += d[i + 1]; b += d[i + 2]; } s.setRGB(r / 16320, v / 16320, b / 16320, T.SRGBColorSpace); } catch { /* keep it plain */ } shades.set(pic as object, s); }
  return out.multiply(s);
}
const cache = new Map<string, T.Group>(), WOOD = '#5f3b22', BARE = -99, worn = new Map<Camo, T.MeshStandardMaterial>();
/** one material a camo: its real pattern on the painted parts, plain colour on the rest, all in one draw */
const wornOf = (camo: Camo) => {
  let m = worn.get(camo); if (m) return m; m = new T.MeshStandardMaterial({ vertexColors: true, roughness: camo === 'gold' ? 0.25 : 0.42, metalness: camo === 'gold' ? 0.6 : 0.35 }); worn.set(camo, m); if (camo === 'issue') return m;
  m.map = stillCamo(camo); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec3 painted=texture2D(map,vMapUv).rgb;diffuseColor.rgb*=mix(vec3(1.),painted,step(-50.,vMapUv.x));`); }; m.customProgramCacheKey = () => 'worn'; return m;
};
/** how many guns are kept between matches. Every bot brings another gun in another finish, and each is a few buffers on the graphics card */
export const GUNS_KEPT = 16;
/** between matches, when nobody is holding one: let go of all but the newest */
export function forgetGuns() { for (const [k, g] of cache) { if (cache.size <= GUNS_KEPT) break; (g.children[0] as T.Mesh).geometry.dispose(); cache.delete(k); } }
export const gunsKept = () => cache.size;
/** Gun Ladder's last step, in somebody else's hand */
const carriedKnife = () => { const g = new T.Group(), k = itemModel('tknife').clone(); k.scale.setScalar(1.5); k.position.z = -0.04; g.add(k); return g; };
/** the gun as other people carry it: squeezed into one mesh so a full lobby stays cheap to draw */
export function worldGun(id: string, camo: Camo, parts: Parts = []): T.Group {
  const key = id + camo + parts.join('+'); let made = cache.get(key);
  if (!made) {
    const src = id === 'blade' ? carriedKnife() : buildGun(id, camo, true, parts), pieces: T.BufferGeometry[] = [], c = new T.Color(); src.updateMatrixWorld(true);
    src.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return; const mat = m.material as T.MeshStandardMaterial, g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = g.attributes.position.count, a = new Float32Array(n * 3);
      const own = g.attributes.color, plain = !own && id === 'pistol', coated = !!mat.userData.camo && camo !== 'issue' && mat.map === CAMO(camo).map, uv = g.attributes.uv; c.copy(coated ? new T.Color(1, 1, 1) : plain ? new T.Color('#33383b') : own ? tone(mat).multiply(SHADE) : mat.color); if (own && !coated && mat.userData.camo) c.set(WOOD); else if (mat.emissiveIntensity > 1.5 && mat.emissive.r + mat.emissive.g > 0.2) c.copy(mat.emissive);
      for (let i = 0; i < n; i++) a.set(own ? [c.r * own.getX(i), c.g * own.getY(i), c.b * own.getZ(i)] : [c.r, c.g, c.b], i * 3);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (camo !== 'issue') g.setAttribute('uv', coated && uv ? uv : new T.BufferAttribute(new Float32Array(n * 2).fill(BARE), 2)); g.setAttribute('color', new T.BufferAttribute(a, 3)); pieces.push(g);
    });
    made = new T.Group(); made.add(new T.Mesh(mergeGeometries(pieces)!, wornOf(camo))); cache.set(key, made);
  }
  return made.clone();
}
