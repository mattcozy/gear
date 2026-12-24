// What Dockyard Grid looks like. Walls and floors are drawn from the same list the collision uses, so what you see is what you hit.
import * as T from 'three';
import { Q, Batch, earth, glow, metal, poly, rng, uvBox, rbox } from './materials.js';
import { at, container, crate, cyl, fences, forklift, pallet, puddles, sign } from './pieces.js';
import { CONTAINER, DOCKYARD } from '../sim/dockyard';

const PI = Math.PI, UP = 3, { length: CL, width: CW, height: CH } = CONTAINER;

export interface Yard { scene: T.Scene; update(time: number): void; sunDir: T.Vector3; bridge: T.Group }

export function overcast(): T.Mesh {
  // a painted sky: heavy cloud, with low sun breaking through behind the west side
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h), r = rng(41);
  const G = 64, g = Float32Array.from({ length: G * G }, () => r()), s = (a: number, b: number) => {
    const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), k = (p: number, q: number) => g[(((q % G) + G) % G) * G + (((p % G) + G) % G)];
    return (k(i, j) * (1 - su) + k(i + 1, j) * su) * (1 - sv) + (k(i, j + 1) * (1 - su) + k(i + 1, j + 1) * su) * sv;
  };
  const sunU = 0.565, sunV = 0.40;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h, up = Math.max(0, 1 - v * 2), squash = 1 / (0.12 + up), n = s(u * 16, v * 9 * squash * 0.5 + 3) * 0.5 + s(u * 32, v * 22 * squash * 0.4) * 0.28 + s(u * 64, v * 60) * 0.14 + 0.05;
    const cloud = Math.min(1, Math.max(0, (n - 0.3) * 2)), du = Math.min(Math.abs(u - sunU), 1 - Math.abs(u - sunU)) * 2.2, near = Math.exp(-(du * du * 9 + (v - sunV) ** 2 * 60)), low = Math.exp(-Math.pow((v - 0.49) * 9, 2));
    const base = 118 + cloud * 62 - up * 26, k = (j * w + i) * 4;
    im.data[k] = base + near * 95 * (0.4 + cloud) + low * 34; im.data[k + 1] = base * 1.005 + near * 66 * (0.4 + cloud) + low * 24; im.data[k + 2] = base * 1.05 + near * 22 + low * 8; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping;
  const m = new T.Mesh(new T.SphereGeometry(170, 40, 20), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; m.frustumCulled = false; return m;
}

export function buildYard(): Yard {
  const scene = new T.Scene(), b = new Batch(), far = new Batch(), r = rng(12), { halfX: HX, halfZ: HZ, solids } = DOCKYARD;
  scene.background = new T.Color('#a2a5a3'); scene.fog = new T.FogExp2('#a09f99', 0.0085); scene.add(overcast());
  const asphalt = earth('asphalt'), concrete = earth('concrete'), steel = metal('#6c7376', 0.6), grate = metal('#474d50', 0.55), yellow = metal('#c99a24', 0.6), paint = poly('#b89a3a', 0.85), white = poly('#b9b8ae', 0.85), rust = metal('#7a6450', 0.5), dark = metal('#2b2d2c', 0.4), craneOrange = metal('#a2562f', 0.12);

  // ground, seams, painted lanes
  b.add(asphalt, uvBox(HX * 2 + 60, 0.1, HZ * 2 + 40, 0.16), 0, -0.05, -8);
  puddles(scene, b, Array.from({ length: 34 }, () => [(r() - 0.5) * 47, (r() - 0.5) * 42, 0.6 + r() * 1.8, r() * 9]));
  for (let i = 0; i < 7; i++) b.add(paint, uvBox(0.1, 0.008, 5), -15 + i * 2.6, 0.006, 14.3);
  for (const z of [-4.2, 3.6]) b.add(paint, uvBox(12, 0.008, 0.12), -0.8, 0.006, z);
  for (const x of [-17.4, 17.4]) b.add(white, uvBox(0.14, 0.008, 41), x, 0.006, 0);
  for (const z of [-17, 17.9]) for (let i = 0; i < 15; i++) b.add(white, uvBox(1.5, 0.008, 0.14), -21 + i * 3, 0.006, z);
  for (const q of [-1, 1]) for (let i = 0; i < 9; i++) b.add(paint, uvBox(0.28, 0.008, 1.5), q * 22.6, 0.006, -1.6 + i * 0.6 - 2.4, 0, 0.7);
  for (const s of solids) if (s.kind === 'crane-leg') b.add(paint, uvBox(2, 0.008, 2), s.x, 0.005, s.z);

  for (const s of solids) {
    const base = s.b ?? 0, h = s.h - base, turn = s.r ?? 0, p = at(b, s.x, base, s.z, turn);
    switch (s.kind) {
      case 'container': container(b, s.x, base, s.z, turn, s.color, s.label); break;
      case 'tunnel': container(b, s.x, 0, s.z, s.w > s.d ? PI / 2 : 0, s.color, s.label, true); break;
      case 'forklift': forklift(b, s.x, s.z, turn); p.add(dark, cyl(0.07, 0.08, 0.1, 12), 0, 2.24, -0.1).add(glow('#7fd6e8', 1.4), cyl(0.072, 0.072, 0.025, 12), 0, 2.25, -0.1); break;
      case 'crate': crate(b, s.x, base, s.z, s.w, turn); break;
      case 'pallets': for (let i = 0; i < Math.round(s.h / 0.15); i++) pallet(b, s.x, i * 0.15, s.z, turn + (r() - 0.5) * 0.14); break;
      case 'barrier': {
        p.add(concrete, uvBox(0.62, 0.28, s.d, 0.5), 0, 0.14, 0).add(concrete, uvBox(0.4, 0.5, s.d, 0.5), 0, 0.5, 0).add(concrete, uvBox(0.26, 0.34, s.d, 0.5), 0, 0.89, 0);
        for (const q of [-1, 1]) for (let i = 0; i < 5; i++) p.add(i % 2 ? dark : yellow, uvBox(0.012, 0.2, s.d / 5 - 0.02), q * 0.136, 0.9, -s.d / 2 + (i + 0.5) * (s.d / 5));
        break;
      }
      case 'deck': {
        p.add(grate, uvBox(s.w, 0.06, s.d, 0.9), 0, h - 0.03, 0); const along = s.w > s.d, L = along ? s.w : s.d, W = along ? s.d : s.w;
        for (const q of [-1, 1]) along ? p.add(steel, uvBox(L, 0.2, 0.1, 0.6), 0, h - 0.1, q * (W / 2 - 0.05)) : p.add(steel, uvBox(0.1, 0.2, L, 0.6), q * (W / 2 - 0.05), h - 0.1, 0);
        for (let i = 0; i <= L / 1.2; i++) along ? p.add(steel, uvBox(0.06, 0.12, W), -L / 2 + i * 1.2, h - 0.12, 0) : p.add(steel, uvBox(W, 0.12, 0.06), 0, h - 0.12, -L / 2 + i * 1.2);
        break;
      }
      case 'leg': p.add(steel, uvBox(0.18, h, 0.18, 0.8), 0, h / 2, 0).add(concrete, uvBox(0.5, 0.16, 0.5), 0, 0.08, 0); break;
      case 'stair': {
        const dir = s.label!, alongX = dir[1] === 'x', sg = dir[0] === '+' ? 1 : -1, q = at(b, s.x, base, s.z, alongX ? (sg > 0 ? 0 : PI) : sg > 0 ? -PI / 2 : PI / 2), run = 0.5, w = alongX ? s.d : s.w, a = Math.atan2(UP / 10, 0.5), n = Math.round(s.h / 0.3);
        q.add(grate, uvBox(run, 0.05, w, 0.9), 0, h - 0.025, 0).add(yellow, uvBox(0.05, 0.055, w), -run / 2 + 0.02, h - 0.025, 0);
        for (const e of [-1, 1]) { q.add(steel, uvBox(run + 0.14, 0.22, 0.06), 0, h - 0.12, (e * w) / 2, 0, 0, a); if (n % 2) q.add(steel, cyl(0.025, 0.025, 0.95, 6), 0, h + 0.45, (e * w) / 2); q.add(steel, cyl(0.025, 0.025, 0.6, 6), 0, h + 0.92, (e * w) / 2, 0, 0, PI / 2 + a); }
        break;
      }
      case 'rail': {
        const along = s.w > s.d, L = Math.max(s.w, s.d), n = Math.max(1, Math.round(L / 1.3));
        for (let i = 0; i <= n; i++) { const o = -L / 2 + (i * L) / n; p.add(steel, cyl(0.025, 0.025, h, 6), along ? o : 0, h / 2, along ? 0 : o); }
        for (const y of [0.1, 0.55, h]) along ? p.add(y > 1 ? yellow : steel, cyl(0.025, 0.025, L, 6), 0, y, 0, 0, 0, PI / 2) : p.add(y > 1 ? yellow : steel, cyl(0.025, 0.025, L, 6), 0, y, 0, PI / 2);
        break;
      }
      case 'panel': {
        const along = s.w > s.d, L = Math.max(s.w, s.d); p.add(rust, uvBox(s.w, h, s.d, 0.5), 0, h / 2, 0);
        for (let i = 0; i < L / 0.22; i++) p.add(rust, along ? uvBox(0.07, h, 0.05) : uvBox(0.05, h, 0.07), along ? -L / 2 + 0.11 + i * 0.22 : 0.04, h / 2, along ? 0.04 : -L / 2 + 0.11 + i * 0.22);
        break;
      }
      case 'crane-leg': {
        p.add(craneOrange, uvBox(0.8, h, 0.8, 0.3), 0, h / 2, 0).add(dark, uvBox(0.9, 0.7, 0.9), 0, 0.35, 0);
        for (let i = 0; i < 6; i++) p.add(i % 2 ? dark : yellow, uvBox(0.83, 0.2, 0.83), 0, 0.85 + i * 0.2, 0);
        for (let i = 0; i < 16; i++) p.add(steel, cyl(0.02, 0.02, 0.4, 5), 0.42, 2.4 + i * 0.62, 0, PI / 2);
        break;
      }
      case 'hut': {
        const wall = metal('#5f6f74', 0.35), glass = new T.MeshStandardMaterial({ color: '#0d1417', roughness: 0.08, metalness: 0.4 });
        p.add(wall, uvBox(s.w, h - 0.1, s.d, 0.4), 0, (h - 0.1) / 2, 0).add(dark, uvBox(s.w + 0.3, 0.14, s.d + 0.3), 0, h - 0.07, 0);
        p.add(glass, uvBox(1.9, 0.9, 0.05), -0.4, 1.65, s.d / 2 + 0.01).add(glass, uvBox(0.05, 0.9, 1.5), s.w / 2 + 0.01, 1.65, 0.3).add(dark, uvBox(0.85, 2, 0.06), 1.15, 1, s.d / 2 + 0.01).add(yellow, uvBox(0.9, 0.05, 0.07), 1.15, 2.05, s.d / 2 + 0.02);
        p.add(sign('DISPATCH', '#22282a', '#d8d4c6', 512, 110, 0, { font: 'Saira Condensed' }), new T.PlaneGeometry(1.7, 0.36), -0.45, 2.4, s.d / 2 + 0.04);
        p.add(steel, cyl(0.03, 0.03, 1.5, 6), -1.2, h + 0.7, -0.8).add(dark, rbox(0.9, 0.5, 0.7, 0.05), 0.8, h + 0.25, -0.5);
        break;
      }
      case 'power': {
        const body = metal('#6f7a72', 0.3); p.add(body, uvBox(s.w, h, s.d, 0.4), 0, h / 2, 0).add(dark, uvBox(s.w + 0.1, 0.12, s.d + 0.1), 0, h, 0);
        for (let i = 0; i < 8; i++) p.add(dark, uvBox(0.04, 0.06, s.d * 0.7), -s.w / 2 - 0.01, 0.6 + i * 0.16, 0);
        p.add(sign('HIGH VOLTAGE|KEEP CLEAR', '#c79a24', '#1c1c1a', 256, 128, 0, { font: 'Saira Condensed' }), new T.PlaneGeometry(0.9, 0.45), 0, 1.4, -s.d / 2 - 0.02, 0, PI);
        break;
      }
    }
  }

  // roofs over the two old platforms, as drawn
  for (const [x, z, w, d] of [[-14.2, 0.3, 2.6, 3.8], [1, -14.6, 8, 2.8]]) {
    for (const q of [-1, 1]) for (const e of [-1, 1]) b.add(steel, uvBox(0.09, 2.3, 0.09), x + (q * w) / 2, UP + 1.15, z + (e * d) / 2);
    b.add(rust, uvBox(w + 0.4, 0.06, d + 0.4, 0.4), x, UP + 2.36, z, 0.04).add(glow('#ffe2b0', 2), uvBox(0.9, 0.05, 0.12), x, UP + 2.26, z);
  }
  const plate = (t: string, x: number, y: number, z: number, ry: number, w = 1.5) => b.add(sign(t, '#2b2f30', '#d9a22a', 256, 80, 0, { font: 'Saira Condensed' }), new T.PlaneGeometry(w, w * 0.31), x, y, z, 0, ry);
  plate('ALPHA', -12.84, UP - 0.45, -0.3, PI / 2); plate('BETA', 3.4, UP - 0.45, -13.14, 0);

  // perimeter: chain link on a low concrete kerb, open sea to the south
  const X = HX - 0.05, Z = HZ - 0.05;
  fences(scene, b, [[-X, Z, -X, -Z], [-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z]]);
  for (const [x, z, w, d] of [[-X - 0.05, 0, 0.35, HZ * 2], [X + 0.05, 0, 0.35, HZ * 2], [0, -Z - 0.05, HX * 2, 0.35], [0, Z + 0.05, HX * 2, 0.35]]) b.add(concrete, uvBox(w, 0.45, d, 0.4), x, 0.22, z);

  // beyond the fence
  const cols = ['#5d3a2c', '#4d6470', '#6d6a5c', '#3f5a48', '#7a2f24', '#39546b'];
  for (let i = 0; i < 21; i++) {
    const side = i % 3, o = -24 + ((i / 3) | 0) * 8 + r() * 2, cx = side === 0 ? o : side === 1 ? -30 - r() * 4 : 30 + r() * 4, cz = side === 0 ? -28.5 - r() * 3 : o * 0.85, al = side ? 0 : PI / 2, n = 1 + ((r() * 3.4) | 0);
    for (let k = 0; k < n; k++) { const m = metal(cols[(i + k) % 6], 0.22), q = at(far, cx, k * CH, cz, al); q.add(m, uvBox(CW, CH, CL, 0.4), 0, CH / 2, 0); for (let j = 0; j < 9; j++) for (const e of [-1, 1]) q.add(m, uvBox(0.06, CH - 0.2, 0.2), (e * CW) / 2, CH / 2, -2.7 + j * 0.67); }
  }
  for (const [x, z] of [[-34, 31], [30, 33]]) { // quay cranes
    for (const q of [-1, 1]) for (const e of [-1, 1]) far.add(craneOrange, uvBox(0.9, 24, 0.9, 0.3), x + q * 5.5, 12, z + e * 3.4);
    far.add(craneOrange, uvBox(13, 1.3, 8, 0.3), x, 20, z).add(craneOrange, uvBox(1.4, 1.6, 40, 0.3), x, 25, z + 6).add(craneOrange, uvBox(0.7, 9, 0.7), x, 29, z); for (const e of [-1, 1]) far.add(craneOrange, uvBox(0.2, 21, 0.2), x, 29, z + e * 9, e * 1.15);
  }
  far.add(earth('bunker'), uvBox(70, 11, 6, 0.12), 4, 5.5, -44); for (let i = 0; i < 7; i++) far.add(dark, uvBox(5, 6, 0.1), -24 + i * 9, 3, -40.95);
  const sea = new T.Mesh(new T.PlaneGeometry(400, 150), new T.MeshStandardMaterial({ color: '#39474a', roughness: 0.24, metalness: 0.35 })); sea.rotation.x = -PI / 2; sea.position.set(0, -1.1, 100); scene.add(sea);
  far.add(concrete, uvBox(110, 1.6, 2.2, 0.3), 0, -0.55, 24.6); for (let i = 0; i < 12; i++) far.add(dark, cyl(0.16, 0.22, 0.5, 10), -27.5 + i * 5, 0.45, 25.1);
  for (const [x, z] of [[-X - 0.9, -Z - 0.9], [X + 0.9, Z + 0.9], [X + 0.9, -Z - 0.9], [-X - 0.9, Z + 0.9]]) { far.add(steel, cyl(0.09, 0.14, 9.5, 8), x, 4.75, z).add(dark, uvBox(1.2, 0.36, 0.14), x, 9.5, z, 0.6, Math.atan2(-x, -z)).add(glow('#fff1d0', 2.2), uvBox(1.05, 0.26, 0.02), x - Math.sign(x) * 0.06, 9.47, z - Math.sign(z) * 0.06, 0.6, Math.atan2(-x, -z)); }

  // the yard crane: two fixed beams, and a girder that slowly carries a container overhead on its own
  const legs = solids.filter((s) => s.kind === 'crane-leg'), pair = (a: { x: number; z: number }, c: { x: number; z: number }) => { const L = Math.hypot(c.x - a.x, c.z - a.z), ry = Math.atan2(-(c.z - a.z), c.x - a.x); b.add(craneOrange, uvBox(L + 2.4, 1, 0.75, 0.3), (a.x + c.x) / 2, 13.4, (a.z + c.z) / 2, 0, ry).add(yellow, uvBox(L + 2.2, 0.08, 0.3), (a.x + c.x) / 2, 13.94, (a.z + c.z) / 2, 0, ry); };
  pair(legs[0], legs[1]); pair(legs[2], legs[3]);
  b.build(scene); far.build(scene, false);
  const bridge = new T.Group(), gb = new Batch();
  for (const q of [-1, 1]) { gb.add(craneOrange, uvBox(0.7, 1.1, 35, 0.3), q * 1.7, 14.5, 0.3); for (let i = 0; i < 12; i++) gb.add(steel, uvBox(3.4, 0.08, 0.08), 0, 15, -16 + i * 3); }
  gb.add(dark, uvBox(4, 0.9, 2.6), 0, 15.4, -3).add(glow('#ffb347', 1.8), uvBox(0.16, 0.16, 0.16), 1.6, 15.95, -3); for (const [x, z] of [[-1, -5.6], [1, -5.6], [-1, -0.4], [1, -0.4]]) gb.add(dark, cyl(0.03, 0.03, 4.4, 5), x, 13, z);
  gb.add(yellow, uvBox(2.5, 0.25, 6.1, 0.5), 0, 10.9, -3); container(gb, 0, 8.15, -3, 0, '#4d6470', 'NORR 0001'); gb.build(bridge); scene.add(bridge);

  // light
  const sunDir = new T.Vector3(-0.62, 0.62, 0.42).normalize(); scene.add(new T.HemisphereLight('#cfd8de', '#6d6353', 1.5));
  const sun = new T.DirectionalLight('#ffdcae', Q.shadow ? 3.7 : 2.1); sun.position.copy(sunDir).multiplyScalar(55); scene.add(sun, sun.target);
  if (Q.shadow) { sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); const S = 34; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S * 0.86, bottom: -S * 0.86, near: 4, far: 110 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; }
  return { scene, sunDir, bridge, update: (t) => { bridge.position.x = Math.sin(t * 0.045) * 11; } };
}
