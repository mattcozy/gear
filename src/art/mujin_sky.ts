// Dusk after rain, and the water that shows it: one painted sky, and one still-water surface that looks up the same picture.
import * as T from 'three';
import { noise, rng } from './materials.js';

export const SUN = new T.Vector3(-70, 25, 24);
/** broken cloud lit from below: orange low in the west, rose, then slate blue, with a far city along the edge */
export function skyPicture(): T.CanvasTexture {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = noise(256, 4, 6, 57), f = noise(256, 10, 5, 23), s = SUN.clone().normalize(), r = rng(12), at = (g: Float32Array, u: number, v: number) => g[(((v % 256) + 256) % 256 | 0) * 256 + (((u % 256) + 256) % 256 | 0)], ss = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t), top = [70, 86, 118], mid = [134, 124, 146], low = [232, 154, 108], far = [156, 134, 146];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (i / w) * 2 * Math.PI, sy = Math.sin((0.5 - j / h) * Math.PI), el = Math.max(0, sy), k0 = Math.sqrt(1 - Math.min(1, el) ** 2), X = -Math.cos(th) * k0, Z = Math.sin(th) * k0, side = Math.max(0, X * s.x + Z * s.z) / Math.hypot(s.x, s.z), d = X * s.x + sy * s.y + Z * s.z;
    let p = mix(mix(far, low, side ** 1.5), mid, ss(0, 0.3, el)); p = mix(p, top, ss(0.16, 0.75, el)); const k = 30 / (el + 0.16), cl = ss(0.46, 0.72, at(n, X * k + 80, Z * k * 1.6 + 30) * 0.75 + at(f, X * k * 1.4, Z * k * 2.2) * 0.3) * ss(0.02, 0.14, el), under = side ** 2 * ss(0.62, 0.1, el); p = mix(p, mix([84, 82, 108], [246, 152, 104], under * 0.85 + 0.08), cl * 0.75); const disc = Math.max(0, d) ** 260 * 1.1 + Math.max(0, d) ** 14 * 0.28; p = p.map((v, q) => v + disc * [150, 96, 48][q]);
    const o = (j * w + i) * 4; for (let q = 0; q < 3; q++) im.data[o + q] = p[q]; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); for (const [n2, base, col] of [[90, 7, '#7d7089'], [70, 4, '#635b76']] as [number, number, string][]) for (let i = 0; i < n2; i++) { const X = r() * w, W = 7 + r() * 16, H = base + r() * r() * 24; x.globalAlpha = 0.82; x.fillStyle = col; x.fillRect(X, h / 2 - H, W, H + 6); x.fillStyle = '#ffca86'; for (let q = 0; q < W * H * 0.035; q++) x.fillRect(X + 1 + Math.floor(r() * (W - 2)), h / 2 - H + 1 + Math.floor(r() * (H - 2)), 1.3, 1); } x.globalAlpha = 1;
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}
export function skyDome(t: T.Texture): T.Mesh { const m = new T.Mesh(new T.SphereGeometry(230, 40, 20), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); m.userData.name = 'dusk'; m.renderOrder = -10; m.frustumCulled = false; return m; }
/** still water. `soft` fades the edge of puddles by the distance kept in uv */
export function water(t: T.Texture, deep: string, k: number, ripple: number, puddle: boolean): T.ShaderMaterial {
  return new T.ShaderMaterial({ transparent: puddle, depthWrite: !puddle, polygonOffset: puddle, polygonOffsetFactor: -3, uniforms: { sky: { value: t }, time: { value: 0 }, deep: { value: new T.Color(deep) }, k: { value: k }, rip: { value: ripple } },
    vertexShader: 'varying vec3 W;varying vec2 U;void main(){U=uv;vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D sky;uniform float time,k,rip;uniform vec3 deep;varying vec3 W;varying vec2 U;
void main(){vec2 q=W.xz;float a=sin(q.x*3.1+time*.9+sin(q.y*1.7+time*.4)*1.4),b=sin(q.y*4.3-time*.7+sin(q.x*2.3-time*.5)*1.2),c=sin((q.x+q.y)*9.+time*1.7);
vec3 N=normalize(vec3((a+c*.35)*rip,1.,(b-c*.35)*rip)),V=normalize(W-cameraPosition),R=reflect(V,N);R.y=abs(R.y)+.015;R=normalize(R);
float f=.16+.84*pow(1.-max(0.,dot(-V,N)),3.);vec2 s=vec2(atan(R.z,-R.x)/6.2831853,.5+asin(clamp(R.y,-1.,1.))/3.1415927);float tr=smoothstep(.10,.42,R.y+.07*sin(atan(R.z,R.x)*23.)+.05*sin(atan(R.z,R.x)*61.+a*.6));vec3 up=textureLod(sky,s,0.).rgb*k;up=mix(up*vec3(.20,.24,.20)+vec3(.012,.016,.010),up*1.25,tr);vec3 col=mix(deep,up,f);
gl_FragColor=vec4(col,${puddle ? 'smoothstep(1.,.72,length(U))*(.45+.5*f)' : '1.'});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** a ragged puddle lying flat, uv running 0 in the middle to 1 at the rim */
export function puddle(R: number, seed: number): T.BufferGeometry { const n = 26, p: number[] = [], u: number[] = [], at = (i: number) => { const a = (i / n) * 6.2832, k = R * (0.72 + 0.2 * Math.sin(a * 2 + seed) + 0.13 * Math.sin(a * 3 + seed * 2.3) + 0.06 * Math.sin(a * 7 + seed)); return [Math.cos(a) * k, Math.sin(a) * k * 0.7, Math.cos(a), Math.sin(a)]; }; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); p.push(0, 0, 0, b[0], 0, b[1], a[0], 0, a[1]); u.push(0, 0, b[2], b[3], a[2], a[3]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; }
