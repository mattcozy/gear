import * as T from 'three';
export const canvas = document.getElementById('view') as HTMLCanvasElement;
export const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: matchMedia('(pointer:coarse)').matches ? 'default' : 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
R.outputColorSpace = T.SRGBColorSpace;
R.autoClear = false;
export const view = { w: innerWidth, h: innerHeight };
export function resize() {
  view.w = Math.max(2, innerWidth); view.h = Math.max(2, innerHeight);
  R.setSize(view.w, view.h, false);
}
