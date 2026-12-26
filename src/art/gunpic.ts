// Pictures of guns in their camos, taken from the real models. The menus get the full gun, lit like a product shot. The kill feed and death screen get the plain copy, drawn behind the loading picture. All are kept.
import * as T from 'three';
import { R } from './renderer';
import { envMap } from './materials.js';
import { pairOf, wholeGun, worldGun } from './armory';
import { oops } from '../net/oops';
import type { Camo } from '../sim/weapons';
import type { PartId } from '../sim/parts';

const W = 480, H = 180, BW = 720, BH = 270, kept = new Map<string, HTMLCanvasElement>();
/** the menu's studio: the real gun, seen a little from the front and above, with a bright edge along the top and shadow below */
let fineSet: { scene: T.Scene; cam: T.OrthographicCamera; to: T.WebGLRenderTarget } | null = null;
const bench = () => {
  const scene = new T.Scene(), light = (c: string, k: number, x: number, y: number, z: number) => { const l = new T.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); };
  scene.add(new T.HemisphereLight('#dfe8f2', '#5a544c', 2.3)); light('#fff1dc', 4.6, -4, 5, -2.5); light('#bcd6ff', 3, -1, 2.5, 5); light('#ffd9a8', 1.1, -3, -2, -4);
  return { scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), to: new T.WebGLRenderTarget(BW, BH, { samples: 4, colorSpace: T.SRGBColorSpace }) };
};
function finePicture(id: string, camo: Camo, parts: readonly PartId[]): HTMLCanvasElement {
  const key = 'fine ' + id + camo + parts.join('+'), had = kept.get(key); if (had) return had;
  const { scene, cam, to } = (fineSet ??= bench()), make = () => wholeGun(id, camo, false, parts).group, gun = parts.includes('dual') ? pairOf(make(), make()) : make();
  scene.environment = envMap(); scene.environmentIntensity = 0.9; scene.add(gun); gun.traverse((o) => { o.frustumCulled = false; }); gun.rotation.set(0, 0, 0); scene.updateMatrixWorld(true);
  // look first, then fit the frame round what is really seen from there
  const mid = new T.Box3().setFromObject(gun).getCenter(new T.Vector3()); cam.position.set(mid.x - 5, mid.y + 0.75, mid.z - 0.65); cam.lookAt(mid); cam.updateMatrixWorld(true);
  const p = new T.Vector3(), seen = new T.Box3(); gun.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || !m.visible) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) seen.expandByPoint(p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse)); });
  const s = seen.getSize(new T.Vector3()), m = seen.getCenter(new T.Vector3()), h = Math.max(s.y, (s.x * BH) / BW) * 0.515, w = (h * BW) / BH; Object.assign(cam, { left: m.x - w, right: m.x + w, top: m.y + h, bottom: m.y - h }); cam.updateProjectionMatrix();
  const was = R.getRenderTarget(), tint = R.getClearColor(new T.Color()), alpha = R.getClearAlpha(), px = new Uint8Array(BW * BH * 4); R.setRenderTarget(to); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(to, 0, 0, BW, BH, px); R.setRenderTarget(was); R.setClearColor(tint, alpha); scene.remove(gun); gun.traverse((o) => { (o as T.Mesh).geometry?.dispose(); });
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = BW; c.height = BH; const out = g.createImageData(BW, BH); for (let y = 0; y < BH; y++) out.data.set(px.subarray((BH - 1 - y) * BW * 4, (BH - y) * BW * 4), y * BW * 4);
  g.putImageData(out, 0, 0); kept.set(key, c); return c;
}
let set: { scene: T.Scene; cam: T.OrthographicCamera; to: T.WebGLRenderTarget } | null = null;
const studio = () => {
  const scene = new T.Scene(), light = (c: string, k: number, x: number, y: number, z: number) => { const l = new T.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); };
  scene.add(new T.HemisphereLight('#ffffff', '#7d8288', 2.1)); light('#fff2dd', 2.6, -3, 4, -1); light('#cfe2ff', 1.5, -2, 1, 4);
  // an sRGB target, so the picture comes back the way a page shows it
  const to = new T.WebGLRenderTarget(W, H, { samples: 4, colorSpace: T.SRGBColorSpace }); return { scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), to };
};
export function gunPicture(id: string, camo: Camo, parts: readonly PartId[] = []): HTMLCanvasElement {
  const key = id + camo + parts.join('+'), had = kept.get(key); if (had) return had;
  const c = document.createElement('canvas'), { scene, cam, to } = (set ??= studio()), one = worldGun(id, camo, parts), gun = parts.includes('dual') ? pairOf(one, worldGun(id, camo, parts)) : one; c.width = W; c.height = H; scene.add(gun); gun.traverse((o) => { o.frustumCulled = false; }); scene.updateMatrixWorld(true);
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
/* ---------- pictures for the menus: made one at a time, whatever is on the page first ---------- */
const line = new Map<string, { id: string; camo: Camo; parts: readonly PartId[]; boxes: [HTMLElement, boolean][] }>(); let busy = false, spare = () => false;
const put = (box: HTMLElement, id: string, camo: Camo, parts: readonly PartId[], big: boolean) => { const from = finePicture(id, camo, parts), c = document.createElement('canvas'), k = big ? 1 : 0.5, g = c.getContext('2d')!; c.width = BW * k; c.height = BH * k; c.className = 'gunpic'; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height); box.replaceChildren(c); box.classList.remove('soon'); };
function next() {
  // a gun someone is looking at comes first. The rest only while there is nothing better to do
  let key = '', seen = false; for (const [k, j] of line) { if (j.boxes.some(([b]) => b.isConnected)) { key = k; seen = true; break; } if (!key) key = k; } const j = line.get(key); if (!j || (!seen && !spare())) { busy = false; return; }
  line.delete(key); /* one that fails keeps its outline and never holds up the rest */ try { finePicture(j.id, j.camo, j.parts); for (const [b, big] of j.boxes) if (b.isConnected) put(b, j.id, j.camo, j.parts, big); } catch (e) { oops('A gun picture', e); } setTimeout(() => requestAnimationFrame(next), seen ? 0 : 90);
}
const pump = () => { if (!busy) { busy = true; requestAnimationFrame(() => setTimeout(next)); } };
const OUTLINE = '<svg viewBox="0 0 96 36" aria-hidden="true"><path d="M3 14h20l3-3h26l2 3h38v4H60l-3 5h-9l-3 9h-8l2-9h-9l-4-3-15 5H3z"/></svg>';
/** a gun's picture for a page. Until it is ready, a plain outline of a gun stands in */
export function gunSlot(id: string, camo: Camo, parts: readonly PartId[] = [], big = false): HTMLElement {
  const box = document.createElement('i'), key = id + camo + parts.join('+'); box.className = 'gunbox'; if (kept.has('fine ' + key)) { put(box, id, camo, parts, big); return box; }
  box.classList.add('soon'); box.innerHTML = OUTLINE; const j = line.get(key); if (j) j.boxes.push([box, big]); else line.set(key, { id, camo, parts, boxes: [[box, big]] }); pump(); return box;
}
/** make these in the background, as long as `free` says nothing is being played */
export function gunsAhead(all: { id: string; camo: Camo; parts?: readonly PartId[] }[], free: () => boolean) { spare = free; for (const { id, camo, parts = [] } of all) { const key = id + camo + parts.join('+'); if (!kept.has('fine ' + key) && !line.has(key)) line.set(key, { id, camo, parts, boxes: [] }); } pump(); }
