// Consoles: shaders are built a few at a time, one new one a frame at most, never a whole map's worth at once.
// On the Xbox a burst of them is the likeliest way to stall the graphics long enough for the browser to pull the plug.
import * as T from 'three';
import { R } from './renderer';
let todo: T.Object3D[] = [], into: T.Scene | null = null, eye: T.Camera | null = null;
/** queue everything in `scene` to be built over the coming frames. A new scene replaces what was left of the old one */
export function trickle(scene: T.Scene, cam: T.Camera) {
  if (scene !== into) todo = []; into = scene; eye = cam; const have = new Set(todo);
  scene.traverse((o) => { if ((o as T.Mesh).material && !have.has(o)) todo.push(o); });
}
/** once a frame: build until one new shader has been asked for */
export function drip() {
  if (!todo.length || !into || !eye) return; const had = R.info.programs?.length ?? 0;
  for (let n = 0; n < 40 && todo.length; n++) { const o = todo.shift()!; try { R.compile(o, eye, into); } catch { /* it went with its map */ } if ((R.info.programs?.length ?? 0) > had) break; }
}
export const dripping = () => todo.length;
