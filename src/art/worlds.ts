// One entry point for every map's look. Only one map is kept in memory at a time.
import * as T from 'three';
import { Q, release } from './materials.js';
import { dockyard } from './dockyard';
import { stack } from './stack';
import { baths } from './baths';
import { store } from './store';
import { office } from './office';
import { mayday } from './mayday';
import { rise } from './rise';
import { mujin } from './mujin';
import { junction } from './junction';
import { lastcall } from './lastcall';
import { op55 } from './op55';
import { takeover } from './takeover';
import { fuse } from './fuse';
import { onlyShadow } from './renderer';
import { mapOf } from '../sim/maps';

export interface World { scene: T.Scene; env: number; expo: number; update(time: number, dt: number): void; /** Takeover: 0 to 1 */ swallow(k: number): void; ripple?: (x: number, z: number, k: number) => void }
type Old = { fl?: [T.Mesh, T.PointLight, ...unknown[]][]; tick(dt: number): void; ripple?: (x: number, z: number, k?: number) => void };

/** phones can't afford a dozen lamps: keep the strongest few and lift the ambient light to match */
function trimLights(s: T.Scene, keep: number) {
  const all: T.PointLight[] = []; s.traverse((o) => { if ((o as T.PointLight).isPointLight) all.push(o as T.PointLight); }); if (all.length <= keep) return;
  all.sort((a, b) => b.intensity * b.distance - a.intensity * a.distance).slice(keep).forEach((l) => l.removeFromParent()); s.traverse((o) => { if ((o as T.HemisphereLight).isHemisphereLight) (o as T.HemisphereLight).intensity *= 1.35; });
}
/** join what stands still, and draw see-through sheets once instead of back then front */
function finish(s: T.Scene, moving: T.Object3D[], flicker: T.Object3D[] = []) {
  fuse(s, moving, new Set(flicker)); s.traverse((o) => { for (const m of [(o as T.Mesh).material].flat()) if (m?.transparent && m.side === T.DoubleSide) m.forceSinglePass = true; });
}
export function buildWorld(id: string): World {
  if (id === 'dockyard') { const scene = new T.Scene(), m = dockyard(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1.26, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'mujin') { const scene = new T.Scene(), m = mujin(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1.2, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'junction') { const scene = new T.Scene(), m = junction(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1.2, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'lastcall') { const scene = new T.Scene(), m = lastcall(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1.2, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'op55') { const scene = new T.Scene(), m = op55(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.3, expo: 1.32, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'baths') { const scene = new T.Scene(), m = baths(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1.12, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); }, ripple: m.ripple }; }
  if (id === 'stack') { const scene = new T.Scene(), m = stack(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.42, expo: 1, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'store') { const scene = new T.Scene(), m = store(scene), over = takeover(scene, mapOf(id)); m.tick(0); finish(scene, [...over.moving, ...m.moving]); return { scene, env: 0.36, expo: 1.22, swallow: over.swallow, update: (t, dt) => { m.tick(dt); over.update(t); } }; }
  if (id === 'mayday') { const scene = new T.Scene(), m = mayday(scene), over = takeover(scene, mapOf(id)); finish(scene, over.moving); return { scene, env: 0.46, expo: 1.24, swallow: over.swallow, update: (t) => { m.update(t); over.update(t); } }; }
  const scene = new T.Scene(), old = (id === 'office' ? office(scene) : rise(scene)) as unknown as Old; if (Q.level < 2) trimLights(scene, id === 'office' ? 4 : 3); const over = takeover(scene, mapOf(id)); old.tick(0); finish(scene, over.moving, old.fl?.filter((f) => f[2]).map((f) => f[0]));
  return { scene, env: { office: 0.32, rise: 0.42 }[id] ?? 0.35, expo: 1.12, swallow: over.swallow, update: (t, dt) => { old.tick(dt); over.update(t); }, ripple: old.ripple && ((x, z, k) => old.ripple!(x, z, k)) };
}
/** free the old map. Shared textures are dropped from the graphics card too; three.js uploads them again if another map uses them. */
export function dropWorld(w: World) {
  const seen = new Set<T.Texture>(); w.scene.traverse((o) => { onlyShadow.delete(o); for (const m of [(o as T.Mesh).material].flat()) (m?.userData.facts as T.Texture | undefined)?.dispose(); if ((o as T.Light).isLight) (o as T.DirectionalLight).dispose(); for (const m of [(o as T.Mesh).material].flat()) if (m) for (const v of Object.values(m)) if ((v as T.Texture)?.isTexture && !(v as T.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) seen.add(v as T.Texture); });
  release(w.scene); w.scene.background = null; for (const t of seen) t.dispose();
}
