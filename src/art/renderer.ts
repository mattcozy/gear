import * as T from 'three';
// Muzzle flashes and blasts are always in the scene, because adding a light rebuilds every shader. While one is dark, or behind a surface, don't work out its shine.
T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0. ) RE_Direct( directLight');
/** the page's own canvas. It stays where it is for good, because the controls listen on it */
export const canvas = document.getElementById('view') as HTMLCanvasElement;
/** shapes that exist only to throw shadows, and how often shadows are redrawn (1 = every frame) */
export const onlyShadow = new Set<T.Object3D>(), pace = { shadow: 1 };
const coarse = matchMedia('(pointer:coarse)').matches, each: ((r: T.WebGLRenderer) => void)[] = [];
function make(on: HTMLCanvasElement, context?: WebGL2RenderingContext) {
  const r = new T.WebGLRenderer({ canvas: on, context, antialias: false, powerPreference: coarse ? 'default' : 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.outputColorSpace = T.SRGBColorSpace; r.autoClear = false;
  const cast = r.shadowMap.render; let turn = 0, seen: T.Object3D | null = null;
  r.shadowMap.render = (lights, scene, cam) => {
    if (scene === seen && ++turn % pace.shadow) return; seen = scene;
    for (const o of onlyShadow) o.visible = true; cast.call(r.shadowMap, lights, scene, cam); for (const o of onlyShadow) o.visible = false;
  };
  return r;
}
export let R = make(canvas, (window as unknown as { __lent?: { gl?: WebGL2RenderingContext } }).__lent?.gl);
/** run now, and again for every renderer made after a crash */
export const everyRenderer = (f: (r: T.WebGLRenderer) => void) => { each.push(f); f(R); };
export const view = { w: innerWidth, h: innerHeight };
export function resize() {
  view.w = Math.max(2, innerWidth); view.h = Math.max(2, innerHeight);
  R.setSize(view.w, view.h, false);
}
/** The graphics were lost and the browser won't give them back to that canvas. Draw on a new one with the same settings, while the page and the match carry on.
    The first canvas stays on top, see-through, because the controls listen on it */
export function renew(on: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const old = R, under = old.domElement; on.removeAttribute('id'); on.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block'; under.before(on); canvas.style.opacity = '0';
  R = make(on, gl); R.toneMapping = old.toneMapping; R.toneMappingExposure = old.toneMappingExposure; R.setPixelRatio(old.getPixelRatio()); resize();
  for (const f of each) f(R); try { old.dispose(); } catch { /* it is gone already */ } if (under !== canvas) under.remove();
}
