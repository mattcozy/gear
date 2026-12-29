// What a console's browser is spared. Its graphics gave out after two to four minutes with memory steady, whatever was on screen, so this is about how much is sent to it every frame.
import * as T from 'three';
import { falls, lent } from './lent';
export const small = !!lent().small;
/** it has given out again even so: half the frames everywhere */
const tired = small && falls() > 2;
if (small) {
  document.documentElement.classList.add('small');
  // every soldier's bones are a picture sent to the graphics card. Every other frame is enough at this size
  const all = T.Skeleton.prototype.update; T.Skeleton.prototype.update = function (this: T.Skeleton & { beat?: number }) { this.beat = (this.beat ?? 0) + 1; if (tired || this.beat < 4 || this.beat % 2) all.call(this); };
}
/** leave this frame out? Menus run at half speed on a console, matches only once it is tired */
export const skip = (sec: number) => small && sec < 0.026 && (tired || !!document.getElementById('ui')?.classList.contains('on'));
/** once a map's shapes are on the graphics card, the page's own copy goes. Nothing reads them again: a console that loses its graphics starts the page afresh */
export function lean(scene: T.Scene) {
  scene.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || (o as T.InstancedMesh).isInstancedMesh || (o as T.SkinnedMesh).isSkinnedMesh) return; const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
    for (const a of [...Object.values(g.attributes), g.index]) { const q = a as T.BufferAttribute | null; if (!q?.isBufferAttribute || q.usage !== T.StaticDrawUsage) continue; q.onUpload(function (this: T.BufferAttribute) { this.array = new (this.array.constructor as Float32ArrayConstructor)(0); }); } });
}
