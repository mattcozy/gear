// The wildfire round Junction. The street itself stands; past the last fences the hills are burning, the sky has gone, and drones work along the line dropping water.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Q } from './materials.js';

const TAU = Math.PI * 2, mixed = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k), ss = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const dice = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
/** soft clouds that tile, 0 to 1 */
function clouds(n: number, seed: number) {
  const out = new Float32Array(n * n), r = dice(seed); let sum = 0;
  for (let c = 4, amp = 1; c <= 64; c *= 2, amp *= 0.55) { sum += amp; const g = Float32Array.from({ length: c * c }, r); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i / n) * c, y = (j / n) * c, a = x | 0, b = y | 0, u = ss(0, 1, x - a), v = ss(0, 1, y - b), q = (p: number, s: number) => g[(s % c) * c + (p % c)]; out[j * n + i] += amp * ((q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v); } }
  return out.map((v) => v / sum);
}
/** no blue left: brown smoke overhead, lit from under by the fire, and black hills with burning edges */
export function fireSky(): T.CanvasTexture {
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), n = clouds(256, 91), top = [44, 33, 29], mid = [112, 66, 40], low = [226, 112, 40], at = (u: number, v: number) => n[((v & 255) << 8) + (u & 255)];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const el = Math.max(0, Math.sin((0.5 - j / h) * Math.PI)), u = (i / w) * 512, s = at(u | 0, (j * 1.7) | 0) * 0.6 + at((u * 2) | 0, (j * 3.1 + 90) | 0) * 0.4, glow = 0.72 + 0.28 * Math.sin((i / w) * TAU * 3 + 1); const p = mixed(mixed(low, mid, ss(0, 0.2 * glow + 0.04, el)), top, ss(0.16, 0.75, el)), k = 0.58 + s * 0.84, o = (j * w + i) * 4; for (let q = 0; q < 3; q++) im.data[o + q] = Math.min(255, p[q] * k); im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0);
  // the sun, red through the smoke
  const sx = w * 0.39, sy = h * 0.31, g = x.createRadialGradient(sx, sy, 0, sx, sy, 42); g.addColorStop(0, '#ffb27a'); g.addColorStop(0.13, '#ff7a3a'); g.addColorStop(0.2, '#d8582a66'); g.addColorStop(1, '#d8582a00'); x.fillStyle = g; x.fillRect(sx - 60, sy - 60, 120, 120);
  const ridge = (y: number, tall: number, col: string, burn: number, seed: number) => { const r = dice(seed), f = [3, 7, 13, 29].map((q, i) => [q, r() * TAU, 1 / (i + 1)]), line = (i: number) => h / 2 - y - tall * f.reduce((a, [q, o, m]) => a + Math.sin((i / w) * TAU * q + o) * m, 0) * 0.42; x.fillStyle = col; x.beginPath(); x.moveTo(0, h / 2 + 6); for (let i = 0; i <= w; i += 2) x.lineTo(i, line(i)); x.lineTo(w, h / 2 + 6); x.fill(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < w; i += 2) { const k = at((i * 1.3) | 0, seed) - 0.42; if (k < 0) continue; const Y = line(i) + 2 + r() * 5, R = burn * (1.4 + k * 9); const q = x.createRadialGradient(i, Y, 0, i, Y, R); q.addColorStop(0, '#ff9a3a'); q.addColorStop(0.35, '#e2501866'); q.addColorStop(1, '#a0300000'); x.fillStyle = q; x.fillRect(i - R, Y - R, R * 2, R * 2); } x.globalCompositeOperation = 'source-over'; };
  ridge(17, 13, '#4a2a1d', 1.7, 17); ridge(7, 9, '#25160f', 2.4, 44);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
}

/** kind 0 flame, 1 smoke, 2 falling water. One material, so one shader for the lot */
const panes = (list: { x: number; y: number; z: number; w: number; h: number; yaw: number; kind: number; seed: number }[]) => mergeGeometries(list.map((q) => { const g = new T.PlaneGeometry(q.w, q.h).translate(0, q.h / 2, 0).rotateY(q.yaw).translate(q.x, q.y, q.z), d = new Float32Array(8); for (let i = 0; i < 4; i++) { d[i * 2] = q.kind; d[i * 2 + 1] = q.seed; } g.setAttribute('info', new T.BufferAttribute(d, 2)); return g; }))!;

export function wildfire(s: T.Scene) {
  const low = !(Q.level > 0), r = dice(7), px = clouds(128, 5), data = new Uint8Array(128 * 128 * 4); px.forEach((v, i) => { data.fill(Math.max(0, Math.min(255, (v - 0.5) * 420 + 128)), i * 4, i * 4 + 4); }); const map = new T.DataTexture(data, 128, 128); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { map: { value: map }, time: { value: 0 } },
    vertexShader: 'attribute vec2 info;varying vec2 U,I;void main(){U=uv;I=info;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float time;varying vec2 U,I;void main(){float e=smoothstep(0.,.28,U.x)*smoothstep(1.,.72,U.x);vec3 c;float a;
if(I.x<.5){float n=texture2D(map,vec2(U.x*.55+I.y,U.y*.42-time*.62)).r*.62+texture2D(map,vec2(U.x*1.3-I.y,U.y*.8-time*1.05)).r*.5;float f=n*1.25*e+.42*e-U.y*1.12-.12;a=smoothstep(.02,.3,f);c=mix(vec3(.75,.09,.01),mix(vec3(2.1,.62,.08),vec3(2.9,1.75,.55),smoothstep(.45,.9,f)),smoothstep(.05,.45,f));}
else if(I.x<1.5){float n=texture2D(map,vec2(U.x*.5+I.y+time*.006,U.y*.6-time*.035)).r*.65+texture2D(map,vec2(U.x*1.1-I.y,U.y*1.3-time*.06)).r*.35;a=smoothstep(.26,.56,n)*e*smoothstep(1.,.55,U.y)*smoothstep(0.,.08,U.y)*.86;c=mix(vec3(.95,.3,.07),vec3(.13,.095,.08),smoothstep(0.,.5,U.y+n*.12));}
else{float n=texture2D(map,vec2(U.x*2.2+I.y,U.y*.35+time*.9)).r;a=smoothstep(.32,.8,n)*e*smoothstep(0.,.22,U.y)*.62*(.45+.55*U.y);c=vec3(.62,.72,.78);}
gl_FragColor=vec4(c,a);}` });
  // smoke stands furthest back, then the fire in two loose lines beyond the last fences
  const list: Parameters<typeof panes>[0] = [], put = (n: number, r0: number, r1: number, kind: number, w: number, h: number) => { for (let i = 0; i < n; i++) { const a = ((i + r() * 0.7) / n) * TAU, d = r0 + r() * (r1 - r0), k = 0.7 + r() * 0.6; list.push({ x: Math.cos(a) * d, y: -0.4, z: Math.sin(a) * d, w: w * k, h: h * k, yaw: Math.PI / 2 - a, kind, seed: r() * 9 }); } };
  put(low ? 9 : 15, 104, 122, 1, 50, 84); put(low ? 20 : 32, 78, 92, 0, 24, 27); put(low ? 14 : 26, 60, 72, 0, 13, 14);
  list.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)); const wall = new T.Mesh(panes(list), mat); wall.frustumCulled = false; wall.renderOrder = 2; s.add(wall);
  // embers and ash on the wind, over the street too
  const num = low ? 110 : 280, pos = new Float32Array(num * 3), sd = new Float32Array(num); for (let i = 0; i < num; i++) { pos[i * 3] = (r() - 0.5) * 90; pos[i * 3 + 1] = r() * 16; pos[i * 3 + 2] = (r() - 0.5) * 80; sd[i] = r(); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(pos, 3)); eg.setAttribute('seed', new T.BufferAttribute(sd, 1)); const em = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: mat.uniforms.time },
    vertexShader: 'attribute float seed;uniform float time;varying float S,F;void main(){S=seed;vec3 p=position;p.x=mod(p.x+45.+time*(1.6+seed*1.8),90.)-45.;p.y=mod(p.y+time*(seed-.35)*.9+sin(time*.8+seed*40.)*.5,16.);p.z+=sin(time*.5+seed*60.)*1.6;F=.55+.45*sin(time*(3.+seed*5.)+seed*90.);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp((26.+seed*22.)/-q.z,1.,5.);}',
    fragmentShader: 'varying float S,F;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=S>.45?vec4(vec3(2.4,.8,.16)*F,.9):vec4(.2,.18,.17,.55);}' }); const embers = new T.Points(eg, em); embers.frustumCulled = false; embers.renderOrder = 3; s.add(embers);
  // water drones: a tank slung under six arms, running the line in long loops
  const shell = new T.MeshStandardMaterial({ color: '#c9a53c', roughness: 0.5, metalness: 0.2 }), dark = new T.MeshStandardMaterial({ color: '#17191a', roughness: 0.5, metalness: 0.5 }), lamp = new T.MeshBasicMaterial({ color: new T.Color(0.5, 1.9, 2.5) }), arms = [0, 1, 2, 3, 4, 5].map((k) => (k * TAU) / 6);
  const tank = new T.CapsuleGeometry(0.85, 2.1, 4, 12).rotateX(Math.PI / 2).translate(0, -0.75, 0), frame = mergeGeometries([new T.BoxGeometry(1.5, 0.45, 2.5), ...arms.map((a) => new T.BoxGeometry(2.7, 0.13, 0.17).translate(1.7, 0.16, 0).rotateY(a)), ...arms.map((a) => new T.CylinderGeometry(0.9, 0.9, 0.07, 14).translate(3.05, 0.3, 0).rotateY(a))].map((g) => g.toNonIndexed()))!, eye = mergeGeometries([-1, 1].map((k) => new T.SphereGeometry(0.16, 8, 6).translate(k * 0.8, 0, 1.3)))!;
  const drones = Array.from({ length: low ? 3 : 5 }, (_, i) => { const g = new T.Group(), y = 15 + (i % 3) * 2.5, fall = new T.Mesh(panes([0, 1].map((k) => ({ x: 0, y: -y, z: 0, w: 6.5, h: y - 1.2, yaw: (k * Math.PI) / 2 + 0.4, kind: 2, seed: i + k * 0.37 }))), mat); fall.renderOrder = 4; g.add(new T.Mesh(tank, shell), new T.Mesh(frame, dark), new T.Mesh(eye, lamp), fall); s.add(g); return { g, fall, y, o: (i / (low ? 3 : 5)) * TAU, d: 50 + (i % 2) * 6 }; });
  let t = 0; const tick = (dt: number) => { t += dt; mat.uniforms.time.value = t; drones.forEach((q, i) => { const a = q.o + Math.sin(t * 0.055 + i * 1.9) * 0.75; q.g.position.set(Math.cos(a) * q.d * 1.06, q.y + Math.sin(t * 0.9 + i) * 0.35, Math.sin(a) * q.d); q.g.rotation.set(0.07, -a, Math.sin(t * 0.7 + i) * 0.05); q.fall.visible = (t * 0.09 + i * 0.31) % 1 < 0.72; }); };
  return { moving: drones.map((q) => q.g) as T.Object3D[], tick };
}
