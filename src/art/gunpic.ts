// A side-on picture of a gun in its camo, for the death screen. Drawn once behind the loading picture and kept.
import * as T from 'three';
import { R } from './renderer';
import { worldGun } from './armory';
import type { Camo } from '../sim/weapons';
import type { PartId } from '../sim/parts';

const W = 480, H = 180, kept = new Map<string, HTMLCanvasElement>();
let set: { scene: T.Scene; cam: T.OrthographicCamera; to: T.WebGLRenderTarget } | null = null;
const studio = () => {
  const scene = new T.Scene(), light = (c: string, k: number, x: number, y: number, z: number) => { const l = new T.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); };
  scene.add(new T.HemisphereLight('#ffffff', '#7d8288', 2.1)); light('#fff2dd', 2.6, -3, 4, -1); light('#cfe2ff', 1.5, -2, 1, 4);
  // an sRGB target, so the picture comes back the way a page shows it
  const to = new T.WebGLRenderTarget(W, H, { samples: 4, colorSpace: T.SRGBColorSpace }); return { scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), to };
};
export function gunPicture(id: string, camo: Camo, parts: readonly PartId[] = []): HTMLCanvasElement {
  const key = id + camo + parts.join('+'), had = kept.get(key); if (had) return had;
  const c = document.createElement('canvas'), { scene, cam, to } = (set ??= studio()), gun = worldGun(id, camo, parts); c.width = W; c.height = H; scene.add(gun); gun.traverse((o) => { o.frustumCulled = false; }); scene.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(gun), mid = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), h = Math.max(size.y, (size.z * H) / W) * 0.51, w = (h * W) / H;
  Object.assign(cam, { left: -w, right: w, top: h, bottom: -h }); cam.position.set(mid.x - 5, mid.y, mid.z); cam.lookAt(mid); cam.updateProjectionMatrix();
  const was = R.getRenderTarget(), tint = R.getClearColor(new T.Color()), alpha = R.getClearAlpha(), px = new Uint8Array(W * H * 4);
  R.setRenderTarget(to); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(to, 0, 0, W, H, px); R.setRenderTarget(was); R.setClearColor(tint, alpha); scene.remove(gun);
  // the graphics card counts rows from the bottom, and stores edges already faded
  const g = c.getContext('2d')!, out = g.createImageData(W, H); for (let y = 0; y < H; y++) out.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  g.putImageData(out, 0, 0); kept.set(key, c); return c;
}
/** a small copy to put on the page. With `ready`, only if the picture already exists, so nothing is drawn in the middle of a match */
export function gunThumb(id: string, camo: Camo, ready = false, parts: readonly PartId[] = []): HTMLCanvasElement | null {
  const from = kept.get(id + camo + parts.join('+')) ?? (ready ? null : gunPicture(id, camo, parts)); if (!from) return null;
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 240; c.height = 90; c.className = 'gunpic'; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, 240, 90); return c;
}
const line: (() => void)[] = []; let busy = false;
/** the same for menus: the picture appears a moment later, one gun at a time, so opening a list never stalls */
export function gunSlot(id: string, camo: Camo, parts: readonly PartId[] = []): HTMLElement {
  const box = document.createElement('i'); box.className = 'gunbox'; const had = gunThumb(id, camo, true, parts); if (had) { box.append(had); return box; }
  const next = () => { const f = line.shift(); if (!f) { busy = false; return; } f(); requestAnimationFrame(() => setTimeout(next)); };
  line.push(() => { if (box.isConnected) box.append(gunThumb(id, camo, false, parts)!); }); if (!busy) { busy = true; requestAnimationFrame(() => setTimeout(next)); } return box;
}
