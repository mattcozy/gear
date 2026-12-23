// The hidden readout. Open the game with ?perf on the end of the address and send a screenshot: it says how this device is really coping.
import * as T from 'three';
import { R } from '../art/renderer';
import { LEVELS, Q } from '../art/materials.js';

const box = document.createElement('pre'); box.id = 'perf'; box.setAttribute('aria-hidden', 'true');
box.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 46px);transform:translateX(-50%);z-index:99;margin:0;padding:6px 9px;background:#000b;color:#dfe6e2;font:600 11px/1.35 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre';
document.body.append(box); R.info.autoReset = false;
const times = new Float32Array(600), late: string[] = []; let n = 0, shown = 0, work = 0, calls = 0, tris = 0, lates = 0, since = performance.now(), had = { p: 0, t: 0, g: 0 };
const gl = R.getContext(), who = gl.getExtension('WEBGL_debug_renderer_info'), card = String(gl.getParameter(who ? who.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/ANGLE \(|\)$/g, '').slice(0, 34);
const ios = /OS (\d+[_.]\d+)/.exec(navigator.userAgent)?.[1].replace('_', '.');

/** roughly what the scene keeps on the graphics card. Browsers don't say, so it is added up from the sizes. */
let held = 0, heldAt = -99; export function weigh(scene: T.Object3D) {
  const tex = new Set<T.Texture>(), geo = new Set<T.BufferGeometry>(); let b = 0;
  scene.traverse((o) => { const m = o as T.Mesh; if (m.geometry) geo.add(m.geometry); for (const q of [m.material].flat()) if (q) for (const v of Object.values(q)) if ((v as T.Texture)?.isTexture) tex.add(v as T.Texture); });
  for (const t of tex) { const i = t.image as { width?: number; height?: number; depth?: number } | null; b += (i?.width ?? 0) * (i?.height ?? 0) * (i?.depth ?? 1) * 4 * (t.generateMipmaps ? 1.33 : 1); }
  for (const g of geo) { const seen = new Set<unknown>(); for (const a of Object.values(g.attributes)) { const w = (a as T.InterleavedBufferAttribute).data ?? a; if (seen.has(w)) continue; seen.add(w); b += a.count * ((a as T.InterleavedBufferAttribute).data?.stride ?? a.itemSize) * ((a as T.BufferAttribute).array?.BYTES_PER_ELEMENT ?? 4); } }
  const s = R.getPixelRatio(); return b + innerWidth * innerHeight * s * s * 8;
}
/** before the frame is drawn */
export const open = () => { R.info.reset(); work = performance.now(); };
/** after it: `raw` is how long since the frame before it, in seconds */
export function close(raw: number, scene: T.Object3D) {
  const now = performance.now(), ms = raw * 1000, i = R.info; work = now - work; calls = i.render.calls; tris = i.render.triangles; times[n++ % 600] = ms;
  // a late frame, and whether something new had to be sent to the graphics card in it
  if (ms > 50 && ms < 2000 && now - since > 3000) { lates++; const p = (i.programs?.length ?? 0) - had.p, t = i.memory.textures - had.t, g = i.memory.geometries - had.g; late.unshift(`${ms.toFixed(0)}ms at ${((now - since) / 1000).toFixed(0)}s${p ? ` shader+${p}` : ''}${t > 0 ? ` picture+${t}` : ''}${g > 0 ? ` shape+${g}` : ''}`); late.length = Math.min(late.length, 3); }
  had = { p: i.programs?.length ?? 0, t: i.memory.textures, g: i.memory.geometries };
  if (now - shown < 500) return; shown = now; if (now - heldAt > 5000) { heldAt = now; held = weigh(scene); }
  const k = Math.min(n, 300), a = Array.from({ length: k }, (_, j) => times[(n - 1 - j) % 600]).sort((x, y) => x - y), sum = a.reduce((x, y) => x + y, 0), heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory, d = Math.min(devicePixelRatio || 1, 2) * Q.scale * Q.dyn / (Q.level === 3 ? 1.2 : 1);
  box.textContent = [`${(1000 * k / sum).toFixed(0)} fps   worst ${a[k - 1].toFixed(0)}ms   1 in 100 ${a[Math.floor(k * 0.99) - 1 || 0].toFixed(0)}ms   code ${work.toFixed(1)}ms`,
    `${Q.lite ? 'Lite' : LEVELS[Q.level]}${Q.auto ? ' (auto)' : ''}   sharpness ${Math.round(Q.dyn * 100)}%   effects ${['all', '-1', '-2', '-3'][Q.trim]}   changes ${Q.moves}`,
    `${Math.round(innerWidth * d)}x${Math.round(innerHeight * d)} of ${innerWidth}x${innerHeight}@${devicePixelRatio}   draws ${calls}   triangles ${(tris / 1000).toFixed(0)}k`,
    `graphics memory ~${(held / 1e6).toFixed(0)}MB${heap ? `   code memory ${(heap.usedJSHeapSize / 1e6).toFixed(0)}MB` : ''}   shaders ${had.p}   pictures ${had.t}`,
    `${card}   ${ios ? 'iOS ' + ios + '   ' : ''}cores ${navigator.hardwareConcurrency ?? '?'}`, `late frames ${lates}${late.length ? ': ' + late.join(', ') : ''}`].join('\n');
}
