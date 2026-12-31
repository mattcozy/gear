// What a console's browser is spared. Its graphics gave out after two to four minutes with memory steady, whatever was on screen, so this is about how much is sent to it every frame.
import * as T from 'three';
import { everyRenderer } from '../art/renderer';
import { Q } from '../art/materials.js';
import { lent } from './lent';
export const small = !!lent().small;
if (small) {
  document.documentElement.classList.add('small');
  // three.js shrinks any picture bigger than the card says it can take, so say very little: a sixteenth of the room for the biggest ones
  // only on Ultra-Light: a console player who picked a higher setting gets the pictures that setting asks for, at their own risk
  everyRenderer((r) => { const c = r.capabilities as { maxTextureSize: number }, real = c.maxTextureSize; Object.defineProperty(c, 'maxTextureSize', { configurable: true, get: () => (Q.lite ? 256 : real) }); });
}
/** leave this frame out? A console draws a steady 30 a second, in menus and matches: half of everything it is sent */
/** ?fps60 lifts that cap, to try a console at full rate */
const full = new URLSearchParams(location.search).has('fps60');
export const skip = (sec: number) => small && !full && sec < 0.026;
/** once a map's shapes are on the graphics card, the page's own copy goes. Nothing reads them again: a console that loses its graphics starts the page afresh */
export function lean(scene: T.Scene) {
  scene.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || (o as T.InstancedMesh).isInstancedMesh || (o as T.SkinnedMesh).isSkinnedMesh) return; const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
    for (const a of [...Object.values(g.attributes), g.index]) { const q = a as T.BufferAttribute | null; if (!q?.isBufferAttribute || q.usage !== T.StaticDrawUsage) continue; q.onUpload(function (this: T.BufferAttribute) { this.array = new (this.array.constructor as Float32ArrayConstructor)(0); }); } });
}
