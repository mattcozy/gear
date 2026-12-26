import * as T from 'three';
// Muzzle flashes and blasts are always in the scene, because adding a light rebuilds every shader. While one is dark, or behind a surface, don't work out its shine.
T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0. ) RE_Direct( directLight');
export const canvas = document.getElementById('view') as HTMLCanvasElement;
export const R = new T.WebGLRenderer({ canvas, context: (window as unknown as { __lent?: { gl?: WebGL2RenderingContext } }).__lent?.gl, antialias: false, powerPreference: matchMedia('(pointer:coarse)').matches ? 'default' : 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
R.outputColorSpace = T.SRGBColorSpace;
R.autoClear = false;
export const view = { w: innerWidth, h: innerHeight };
export function resize() {
  view.w = Math.max(2, innerWidth); view.h = Math.max(2, innerHeight);
  R.setSize(view.w, view.h, false);
}
/** shapes that exist only to throw shadows, and how often shadows are redrawn (1 = every frame) */
export const onlyShadow = new Set<T.Object3D>(), pace = { shadow: 1 };
const cast = R.shadowMap.render; let turn = 0, seen: T.Object3D | null = null;
R.shadowMap.render = (lights, scene, cam) => {
  if (scene === seen && ++turn % pace.shadow) return; seen = scene;
  for (const o of onlyShadow) o.visible = true; cast.call(R.shadowMap, lights, scene, cam); for (const o of onlyShadow) o.visible = false;
};
