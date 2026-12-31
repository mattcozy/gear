// Procedural materials, lighting helpers and the cinematic post chain. Everything is generated here: no image files.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R, view, pace } from './renderer';
import { trickle } from './trickle';
import { useQuality } from './skinfx';
/* ---------- quality ---------- */
export const LEVELS = ['Low', 'Medium', 'High', 'Ultra'];
// Ultra-Light ('lite' in code): for consoles and weak browsers. No offscreen effects at all, low resolution, simple light, the smallest pictures and models, skins still and dim, nothing drifting.
// Picked automatically on consoles, and after a crash. Anyone may pick a higher setting by hand, a console too: it is then theirs to keep.
const weak = () => {
  if (window.__lent?.plain) return true;
  try {
    // ask the picture we already have: a browser only allows about sixteen, and kills the oldest to make room for more
    const g = R.getContext();
    return !(g.getExtension('EXT_color_buffer_half_float') || g.getExtension('EXT_color_buffer_float'));
  } catch {
    return true;
  }
};
const guess = () => {
  const m = matchMedia('(pointer:coarse)').matches,
    c = navigator.hardwareConcurrency || 4,
    mem = navigator.deviceMemory || 4;
  return m ? (c >= 6 && mem >= 4 ? 1 : 0) : c >= 8 ? 2 : 1;
};
let lv;
try {
  lv = localStorage.getItem('pn_gfx');
} catch {}
// a hand-picked level holds even on a console. Auto stays light there, and a start that died last time always begins at Ultra-Light
const A0 = lv == null || lv === 'auto',
  L0 = lv === 'lite' || !!window.__lent?.crashed || !!window.__lent?.bare || (A0 && (weak() || !!window.__lent?.small || !!window.__lent?.plain));
export const Q = /** @type {any} */ ({ level: A0 || L0 ? (L0 ? 0 : guess()) : Math.max(0, Math.min(3, +lv || 0)), auto: A0, lite: L0, dyn: 1, trim: 0, rung: 0, fps: 0, moves: 0 });
useQuality(Q);
const PHONE = matchMedia('(pointer:coarse)').matches;
export const MAXL = PHONE ? 1 : 3;
const apply = () => {
  if (Q.level > MAXL) Q.level = MAXL;
  const l = Q.level;
  Object.assign(Q, {
    tex: [256, 512, 512, 1024][l],
    shadow: [0, 1024, 2048, 4096][l],
    mirror: [0, 0, 0.5, 0.8][l],
    bloom: l > 0,
    ao: l > 1,
    msaa: [0, 2, 4, 4][l],
    scale: [0.7, 0.9, 1, 1.5][l],
    parts: [0.4, 0.7, 1, 1][l],
  });
  if (Q.lite) Object.assign(Q, { tex: 128, shadow: 0, mirror: 0, bloom: false, ao: false, msaa: 0, scale: 1, parts: 0.3 });
  if (Q.lite && window.__lent?.bare) Object.assign(Q, { parts: 0.2 });
  window.__lite = Q.lite;
  R.toneMapping = Q.lite ? T.ACESFilmicToneMapping : T.NoToneMapping;
  R.setPixelRatio(Q.lite ? Math.min(window.devicePixelRatio || 1, 1) * (window.__lent?.small ? 0.5 : window.__lent?.bare ? 0.55 : 0.75) : Math.min(window.devicePixelRatio || 1, 1.75));
  R.setSize(innerWidth, innerHeight, false);
  rungs = ladder();
  climb(0);
};

export function setQuality(l) {
  Q.auto = l === 'auto';
  // Auto on a console is Ultra-Light. A level picked by hand is honoured: the menu warns a console player first
  Q.lite = l === 'lite' || (Q.auto && (weak() || !!window.__lent?.small));
  Q.level = Q.lite ? 0 : Q.auto ? guess() : l;
  fresh();
  apply();
  try {
    localStorage.setItem('pn_gfx', l);
  } catch {}
}
/* ---------- frame rate keeper ----------
   Down a rung when frames run late, back up when there has been room for a while. Sharpness goes first, then effects.
   Every rung uses pictures and shaders that already exist, so moving between them never costs a hitch. A whole quality level only changes between matches. */
let rungs = [],
  acc = 0,
  cnt = 0,
  skip = 45,
  low = 0,
  good = 0,
  hold = 8,
  tried = 0,
  strain = 0,
  best = 0,
  capped = false,
  last = 0,
  same = 0;
function ladder() {
  if (Q.lite) return [[1, 0]];
  const l = [1, 0.92, 0.85, 0.78, 0.71, 0.64, 0.58].map((d) => [d, 0]);
  if (Q.shadow) l.push([0.58, 1]); // shadows redrawn every other frame
  if (Q.ao) l.push([0.58, 2]); // no soft corner shading
  if (Q.bloom) l.push([0.58, 3]); // no glow
  return l;
}
function climb(i) {
  const n = Math.max(0, Math.min(rungs.length - 1, i));
  if (n !== Q.rung) Q.moves++;
  Q.rung = n;
  [Q.dyn, Q.trim] = rungs[n];
  pace.shadow = Q.trim > 0 ? 2 : 1;
}
function fresh() {
  capped = false;
  low = good = same = strain = best = last = tried = 0;
  hold = 8;
}
apply();
export function settle(n = 40) {
  skip = Math.max(skip, n);
  acc = cnt = low = 0;
} // ignore the hitch while a new map loads
export function perf(raw) {
  if (!(raw > 0) || raw > 0.4 || document.hidden) return settle(20);
  if (skip > 0) return void skip--;
  acc += raw;
  cnt++;
  if (acc < 1) return;
  const f = cnt / acc;
  acc = cnt = 0;
  watch(f);
}
/** once a second, with the frame rate of that second */
export function watch(f) {
  Q.fps = f;
  if (f > best) best = f;
  if (capped && f > 40) capped = false;
  // aim for 60, or for what the screen can show if that is less. A level picked by hand is only rescued when it is really struggling
  const goal = capped ? 30 : Q.auto ? Math.min(60, Math.max(45, best)) : 36;
  if (tried > 0) tried--;
  if (f < goal * 0.88) {
    good = 0;
    const bad = f < goal * 0.7;
    if (++low < (bad ? 1 : 2) && !tried) return;
    // the last step up was too much: go back and wait longer before the next try
    if (tried) hold = Math.min(120, hold * 2);
    tried = low = 0;
    // phones in low power mode stop at 30 no matter what. If shrinking twice did nothing and we sit on 30, that's the cap: give the sharpness back
    if (Math.abs(f - last) < 1.6 && f > 28.4 && f < 31.6) {
      if (++same >= 2) {
        capped = true;
        same = 0;
        return climb(0);
      }
    } else same = 0;
    last = f;
    if (Q.rung < rungs.length - 1) return climb(Q.rung + (bad ? 2 : 1));
    if (Q.auto && f < goal * 0.75) strain++;
    return;
  }
  low = 0;
  if (f < goal * 0.97 || !Q.rung) return void (good = 0);
  if (++good < hold) return;
  good = 0;
  tried = 3;
  climb(Q.rung - 1);
}
/** call before a match, behind the loading picture: if the last one struggled on the lowest rung, start this one a level down */
export function relevel() {
  if (Q.auto && strain >= 3 && !Q.lite) {
    if (Q.level > 0) Q.level--;
    else Q.lite = true;
    apply();
    fresh();
  }
  settle(60);
}
/* ---------- tiling noise ---------- */
function rng(s) {
  return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
}
function noise(n, cells, oct, seed, gain = 0.5) {
  const o = new Float32Array(n * n);
  let amp = 1,
    tot = 0,
    c = cells;
  for (let k = 0; k < oct && c <= n; k++, c *= 2, amp *= gain) {
    const r = rng(seed + k * 71),
      g = new Float32Array(c * c);
    for (let i = 0; i < g.length; i++) g[i] = r();
    tot += amp;
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * c,
        y0 = fy | 0,
        ty = fy - y0,
        sy = ty * ty * (3 - 2 * ty),
        y1 = (y0 + 1) % c;
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * c,
          x0 = fx | 0,
          tx = fx - x0,
          sx = tx * tx * (3 - 2 * tx),
          x1 = (x0 + 1) % c,
          a = g[y0 * c + x0],
          b = g[y0 * c + x1],
          d = g[y1 * c + x0],
          e = g[y1 * c + x1];
        o[y * n + x] += amp * (a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy);
      }
    }
  }
  for (let i = 0; i < o.length; i++) o[i] /= tot;
  return o;
}
const hex = (h) => {
    const v = parseInt(h.slice(1), 16);
    return [v >> 16, (v >> 8) & 255, v & 255];
  },
  mix = (a, b, t) => a + (b - a) * t,
  sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v),
  ss = (a, b, x) => {
    x = sat((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
// f(i,x,y,out) fills out = [r,g,b(0-255),height,rough,metal]
function surface(f, bump, n = Q.tex) {
  const c = new Uint8Array(n * n * 4),
    m = new Uint8Array(n * n * 4),
    N = new Uint8Array(n * n * 4),
    H = new Float32Array(n * n),
    o = [0, 0, 0, 0, 0, 0];
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i++) {
      f(i, x / n, y / n, o, n);
      const j = i * 4;
      c[j] = sat(o[0] / 255) * 255;
      c[j + 1] = sat(o[1] / 255) * 255;
      c[j + 2] = sat(o[2] / 255) * 255;
      c[j + 3] = 255;
      H[i] = o[3];
      m[j] = 255;
      m[j + 1] = sat(o[4]) * 255;
      m[j + 2] = sat(o[5]) * 255;
      m[j + 3] = 255;
    }
  const k = (bump * n) / 256;
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i++) {
      const dx = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * k,
        dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * k,
        l = 1 / Math.hypot(dx, dy, 1),
        j = i * 4;
      N[j] = (-dx * l * 0.5 + 0.5) * 255;
      N[j + 1] = (-dy * l * 0.5 + 0.5) * 255;
      N[j + 2] = (l * 0.5 + 0.5) * 255;
      N[j + 3] = 255;
    }
  const tx = (d, s) => {
      const t = new T.DataTexture(d, n, n);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.magFilter = T.LinearFilter;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = Q.level > 2 ? 16 : Q.level > 1 ? 8 : 2;
      if (s) t.colorSpace = T.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    },
    orm = tx(m);
  return { map: tx(c, 1), normalMap: tx(N), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 };
}
const M = {};
const std = (k, f) => M[k] || (M[k] = f());
// free everything a finished map put on the graphics card, except the materials every map shares
const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap'];
export function release(scene) {
  const keep = new Set(),
    mats = new Set(Object.values(M));
  for (const m of mats) for (const k of TEX) m[k] && keep.add(m[k]);
  if (env) keep.add(env);
  const geo = new Set(),
    tex = new Set(),
    own = new Set();
  scene.traverse((o) => {
    if (o.geometry) geo.add(o.geometry);
    for (const m of [].concat(o.material || [])) {
      if (!mats.has(m)) own.add(m);
      for (const k of TEX) if (m[k] && !keep.has(m[k])) tex.add(m[k]);
      if (m.uniforms)
        for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture && !keep.has(u.value) && !u.value.isRenderTargetTexture) tex.add(u.value);
    }
  });
  geo.forEach((g) => g.dispose());
  tex.forEach((t) => t.dispose());
  own.forEach((m) => m.dispose());
}
export const wall = () =>
  std('wall', () => {
    const n = Q.tex,
      a = noise(n, 4, 6, 3),
      b = noise(n, 8, 5, 9),
      c = noise(n, 32, 3, 5),
      p = hex('#8fa39a'),
      u = hex('#a59a86'),
      d = hex('#4b463c');
    return new T.MeshStandardMaterial(
      surface((i, x, y, o) => {
        const peel = ss(0.53, 0.56, a[i] * 0.75 + b[i] * 0.25),
          g = ss(0.35, 0.75, b[i]) * 0.45 + ss(0.62, 0.9, a[i]) * 0.2,
          s = 0.86 + c[i] * 0.22;
        for (let k = 0; k < 3; k++) o[k] = mix(mix(p[k], u[k], peel), d[k], g) * s;
        o[3] = (1 - peel) * 0.5 + c[i] * 0.35 + b[i] * 0.2;
        o[4] = mix(0.58, 0.95, peel) + c[i] * 0.1;
        o[5] = 0;
      }, 1.5),
    );
  });
export const tile = () =>
  std('tile', () => {
    const n = Q.tex,
      a = noise(n, 4, 5, 21),
      b = noise(n, 16, 4, 12),
      r = rng(4),
      tone = Array.from({ length: 16 }, r),
      A = hex('#b9b4a2'),
      B = hex('#7d8378'),
      D = hex('#2d2a22');
    return new T.MeshStandardMaterial(
      surface((i, x, y, o) => {
        const u = (x * 4) % 1,
          v = (y * 4) % 1,
          id = ((y * 4) | 0) * 4 + ((x * 4) | 0),
          e = Math.min(u, v, 1 - u, 1 - v),
          g = 1 - ss(0.012, 0.03, e),
          ck = (((x * 4) | 0) + ((y * 4) | 0)) % 2,
          dr = ss(0.42, 0.75, a[i]) * 0.55 + b[i] * 0.2,
          crack = tone[id] > 0.7 ? 1 - ss(0, 0.018, Math.abs(a[i] - 0.5)) : 0;
        for (let k = 0; k < 3; k++) o[k] = mix(mix((ck ? A : B)[k] * (0.88 + tone[id] * 0.16), D[k], dr), D[k], Math.max(g, crack) * 0.85);
        o[3] = (1 - g) * 0.8 - crack * 0.4 + b[i] * 0.08 + tone[id] * 0.05;
        o[4] = mix(0.28, 0.85, Math.max(g, dr));
        o[5] = 0;
      }, 2.4),
    );
  });
// outdoor ground and raw building surfaces: packed dirt, asphalt, cast concrete, painted plaster
const EARTH = {
  grass: ['#7a7753', '#5f6243', '#998c66', 0.97, 1.4, 0],
  dirt: ['#8d7657', '#5d4a34', '#b09a76', 0.96, 1.5, 0],
  sand: ['#a68f69', '#7d6747', '#c9b48c', 0.96, 1.2, 0],
  asphalt: ['#4b4d4f', '#313335', '#66686a', 0.9, 0.8, 1],
  concrete: ['#938f86', '#6b675f', '#aaa69d', 0.9, 0.6, 1],
  bunker: ['#7a7871', '#524f48', '#94928a', 0.92, 0.7, 1],
  plaster: ['#b8b09d', '#8b8270', '#cac3b1', 0.9, 0.35, 1],
};
export const earth = (k) =>
  std('earth' + k, () => {
    const [A, B, D, ro, bu, crack] = EARTH[k],
      n = Q.tex,
      a = noise(n, 3, 6, 61 + k.length),
      b = noise(n, 12, 5, 17),
      c = noise(n, 80, 2, 23),
      e = noise(n, 4, 5, 90 + k.length),
      P = hex(A),
      S = hex(B),
      L = hex(D);
    return new T.MeshStandardMaterial(
      surface((i, x, y, o) => {
        const t = ss(0.35, 0.7, a[i]),
          u = ss(0.5, 0.85, b[i]) * 0.6,
          g = (c[i] - 0.5) * (crack ? 26 : 44),
          cr = crack && a[i] > 0.5 && Math.abs(e[i] - 0.5) < 0.0016 + b[i] * 0.0022 ? 1 : 0;
        for (let q = 0; q < 3; q++) o[q] = (mix(mix(P[q], S[q], t * 0.75), L[q], u) + g) * (1 - cr * 0.38);
        o[3] = a[i] * 0.5 + c[i] * 0.35 + b[i] * 0.3 - cr * 0.22;
        o[4] = ro - (k === 'asphalt' ? ss(0.55, 0.8, a[i]) * 0.45 : 0);
        o[5] = 0;
      }, bu),
    );
  });
// small glazed bath-house tiles: pale, uneven, dirty in the joints
export const glazed = () =>
  std('glazed', () => {
    const n = Q.tex,
      G = 6,
      a = noise(n, 3, 5, 71),
      b = noise(n, 24, 3, 12),
      r = rng(8),
      tone = Array.from({ length: G * G }, r),
      A = hex('#a3aa98'),
      B = hex('#75826f'),
      S = hex('#4c4633'),
      D = hex('#3b3d35');
    return new T.MeshStandardMaterial(
      surface((i, x, y, o) => {
        const u = x * G,
          v = y * G,
          fx = u % 1,
          fy = v % 1,
          e = Math.min(fx, fy, 1 - fx, 1 - fy),
          j = ss(0.03, 0.06, e),
          t = tone[(u | 0) + (v | 0) * G],
          gone = t > 0.965 ? 1 : 0,
          st = ss(0.45, 0.85, a[i]) * 0.62;
        for (let q = 0; q < 3; q++) o[q] = mix(D[q], mix(mix(A[q], B[q], t * 0.9), gone ? D[q] : S[q], gone ? 0.75 : st) + (b[i] - 0.5) * 10, j);
        o[3] = j * (gone ? 0.25 : 0.8) + (gone ? b[i] * 0.3 : 0);
        o[4] = mix(0.95, gone ? 0.95 : 0.22 + st * 0.7 + b[i] * 0.1, j);
        o[5] = 0;
      }, 0.9),
    );
  });
export const ceil = () =>
  std('ceil', () => {
    const n = Q.tex,
      a = noise(n, 3, 5, 44),
      c = noise(n, 128, 2, 5),
      P = hex('#b4b0a2'),
      S = hex('#6d5330');
    return new T.MeshStandardMaterial(
      surface((i, x, y, o) => {
        const e = Math.min((x * 2) % 1, (y * 2) % 1, 1 - ((x * 2) % 1), 1 - ((y * 2) % 1)),
          g = 1 - ss(0.02, 0.035, e),
          st = ss(0.5, 0.72, a[i]),
          ring = ss(0.48, 0.5, a[i]) * (1 - ss(0.5, 0.54, a[i])),
          h = c[i] > 0.66 ? 1 : 0;
        for (let k = 0; k < 3; k++) o[k] = mix(P[k], S[k], st * 0.6 + ring * 0.45) * (1 - h * 0.35) * (1 - g * 0.4);
        o[3] = (g ? 1 : 0.5) - h * 0.4;
        o[4] = 0.92;
        o[5] = g * 0.4;
      }, 1.5),
    );
  });
export const metal = (col = '#b9ad90', rust = 0.5, key = '') =>
  std('metal' + col + rust + key, () => {
    const n = Q.level < 2 ? Math.min(256, Q.tex) : Q.tex,
      a = noise(n, 5, 6, 31),
      b = noise(n, 12, 5, 77),
      c = noise(n, 64, 3, 8),
      P = hex(col),
      R1 = hex('#7a3d1c'),
      R2 = hex('#3a2114');
    return new T.MeshStandardMaterial(
      surface(
        (i, x, y, o) => {
          const r = ss(0.62 - rust * 0.2, 0.68 - rust * 0.2, a[i] * 0.7 + b[i] * 0.3),
            scr = c[i] > 0.78 && b[i] > 0.5 ? 1 : 0;
          for (let k = 0; k < 3; k++) o[k] = mix(P[k] * (0.8 + b[i] * 0.3), mix(R1[k], R2[k], c[i]), r) + scr * 26 * (1 - r);
          o[3] = r * (0.3 + c[i] * 0.7) * 0.8 + 0.2 - scr * 0.2;
          o[4] = mix(0.42 + b[i] * 0.2, 0.95, r);
          o[5] = mix(scr ? 0.8 : 0.25, 0.12, r);
        },
        2.2,
        n,
      ),
    );
  });
export const gunmetal = (col = '#43484c', rough = 0.38) =>
  std('gm' + col + rough, () => {
    const n = 256,
      a = noise(n, 4, 5, 5),
      c = noise(n, 64, 2, 9),
      P = hex(col);
    const s = surface(
      (i, x, y, o) => {
        const w = ss(0.58, 0.8, a[i]);
        for (let k = 0; k < 3; k++) o[k] = P[k] * (0.85 + c[i] * 0.3) + w * 26;
        o[3] = c[i] * 0.5;
        o[4] = rough + c[i] * 0.16 - w * 0.08;
        o[5] = 0.88;
      },
      0.7,
      n,
    );
    return new T.MeshStandardMaterial({ ...s, envMapIntensity: 3.2 });
  });
export const poly = (col = '#1b1c1d', rough = 0.72) =>
  std('poly' + col + rough, () => {
    const n = 256,
      c = noise(n, 96, 2, 19),
      a = noise(n, 5, 4, 2),
      P = hex(col);
    return new T.MeshStandardMaterial(
      surface(
        (i, x, y, o) => {
          for (let k = 0; k < 3; k++) o[k] = P[k] * (0.82 + a[i] * 0.3) + c[i] * 7;
          o[3] = c[i];
          o[4] = rough + a[i] * 0.12;
          o[5] = 0;
        },
        1.1,
        n,
      ),
    );
  });
export const cloth = (col) =>
  std('cl' + col, () => {
    const n = 256,
      a = noise(n, 6, 4, 6),
      P = hex(col);
    return new T.MeshStandardMaterial(
      surface(
        (i, x, y, o) => {
          const u = Math.sin(x * 6.283 * 42),
            v = Math.sin(y * 6.283 * 42),
            w = u * v > 0 ? Math.abs(u) : Math.abs(v);
          for (let k = 0; k < 3; k++) o[k] = P[k] * (0.62 + w * 0.28 + a[i] * 0.34);
          o[3] = w * 0.7 + a[i] * 0.8;
          o[4] = 0.93;
          o[5] = 0;
        },
        1.6,
        n,
      ),
    );
  });
export const skin = (col, rough = 0.55, met = 0) =>
  std('sk' + col + rough + met, () => {
    const n = 256,
      a = noise(n, 6, 5, 15),
      c = noise(n, 48, 2, 3),
      P = hex(col);
    return new T.MeshStandardMaterial(
      surface(
        (i, x, y, o) => {
          const g = ss(0.55, 0.85, a[i]) * 0.35;
          for (let k = 0; k < 3; k++) o[k] = P[k] * (0.9 + c[i] * 0.16) * (1 - g);
          o[3] = c[i] * 0.5 + a[i] * 0.5;
          o[4] = rough + g * 0.4;
          o[5] = met;
        },
        0.9,
        n,
      ),
    );
  });
export const glow = (c, k = 3) => std('gl' + c + k, () => new T.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: k }));
export const paint = (draw, w = 256, h = 256, o = {}) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return new T.MeshStandardMaterial({ map: t, roughness: 0.62, ...o });
};
/* ---------- geometry ---------- */
export function uvBox(w, h, d, s = 1) {
  const g = new T.BoxGeometry(w, h, d),
    u = g.attributes.uv,
    dm = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let f = 0; f < 6; f++)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      u.setXY(i, u.getX(i) * dm[f][0] * s, u.getY(i) * dm[f][1] * s);
    }
  return g;
}
export const rbox = (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.02, h / 2.02, d / 2.02));
const D0 = new T.Object3D();
export class Batch {
  // merges everything that shares a material into one mesh
  constructor() {
    this.m = new Map();
  }
  add(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    D0.position.set(x, y, z);
    D0.rotation.set(rx, ry, rz, 'YXZ');
    D0.updateMatrix();
    g = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(D0.matrix);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(g);
    return this;
  }
  box(mat, w, h, d, x, y, z, s = 0.5, rx, ry, rz) {
    return this.add(mat, uvBox(w, h, d, s), x, y, z, rx, ry, rz);
  }
  build(parent, cast = true) {
    const out = [];
    for (const [mat, gs] of this.m) {
      const g = mergeGeometries(gs),
        me = new T.Mesh(g, mat);
      me.castShadow = cast && !mat.transparent;
      me.receiveShadow = true;
      me.userData.own = 1;
      parent.add(me);
      out.push(me);
    }
    return out;
  }
}
/* ---------- reflections for metal ---------- */
let env;
/** the graphics card forgot everything: the next envMap() draws it again */
export const forgetEnv = () => {
  env = null;
};
export function envMap() {
  if (env) return env;
  const s = new T.Scene(),
    b = (c, k, w, h, d, x, y, z) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z);
      s.add(m);
    };
  b('#2b332f', 0.5, 14, 6, 14, 0, 2, 0);
  for (const [x, z] of [
    [-4, -3],
    [0, 3],
    [4, -2],
  ])
    b('#dff3ee', 9, 2.4, 0.05, 0.7, x, 4.6, z);
  b('#cfe4f5', 7, 3, 0.05, 3, 1, 4.9, -1);
  b('#2fb5a5', 3, 8, 1.4, 0.05, 0, 1.4, -6.6);
  b('#ff7a3a', 3, 0.05, 1, 2, 6.6, 1.6, 2);
  const was = R.getScissorTest();
  R.setScissorTest(false);
  const ac = R.autoClear;
  R.autoClear = true;
  const p = new T.PMREMGenerator(R);
  env = p.fromScene(s, 0.03).texture;
  p.dispose();
  R.autoClear = ac;
  R.setScissorTest(was);
  return env;
}
/* ---------- soft sprites ---------- */
const spr = {};
export function puff(kind = 'smoke') {
  return (
    spr[kind] ||
    (spr[kind] = (() => {
      const n = 128,
        a = noise(n, 4, 5, kind === 'fire' ? 8 : 17),
        d = new Uint8Array(n * n * 4);
      for (let y = 0, i = 0; y < n; y++)
        for (let x = 0; x < n; x++, i++) {
          const r = Math.hypot(x / n - 0.5, y / n - 0.5) * 2,
            j = i * 4;
          let v =
            kind === 'dot'
              ? Math.exp(-r * r * 7)
              : kind === 'flash'
                ? sat(Math.exp(-r * r * 22) * 1.6 + Math.max(0, Math.cos(Math.atan2(y - n / 2, x - n / 2) * 5 + 1)) ** 6 * sat(1 - r) * 0.9)
                : ss(1, 0.1, r + (a[i] - 0.5) * 1.1);
          d[j] = d[j + 1] = d[j + 2] = 255;
          d[j + 3] = sat(v) * 255 * (r > 0.98 ? 0 : 1);
        }
      const t = new T.DataTexture(d, n, n);
      t.magFilter = t.minFilter = T.LinearFilter;
      t.needsUpdate = true;
      return t;
    })())
  );
}
/* ---------- post ---------- */
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsq = new T.Mesh(new T.PlaneGeometry(2, 2)),
  fsc = new T.Scene(),
  fcam = new T.Camera();
fsq.frustumCulled = false;
fsc.add(fsq);
const sh = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const mBright = sh(
  'uniform vec4 sM;vec4 S(sampler2D t,vec2 p,vec4 s){return texture2D(t,min(p*s.xy,s.zw));}uniform sampler2D t;uniform vec2 px;varying vec2 u;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i/2,i-(i/2)*2)*2.-1.;c+=min(S(t,u+o*px,sM).rgb,vec3(14.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.);}',
  { t: { value: null }, sM: { value: new T.Vector4() }, px: { value: new T.Vector2() } },
);
const mBlur = sh(
  'uniform vec4 sM;vec4 S(sampler2D t,vec2 p,vec4 s){return texture2D(t,min(p*s.xy,s.zw));}uniform sampler2D t;uniform vec2 px;varying vec2 u;void main(){vec3 c=S(t,u,sM).rgb*.2270;c+=(S(t,u+px*1.385,sM).rgb+S(t,u-px*1.385,sM).rgb)*.3162;c+=(S(t,u+px*3.23,sM).rgb+S(t,u-px*3.23,sM).rgb)*.0703;gl_FragColor=vec4(c,1.);}',
  { t: { value: null }, sM: { value: new T.Vector4() }, px: { value: new T.Vector2() } },
);
const mAO = sh(
  `uniform vec4 sM;vec4 S(sampler2D t,vec2 p,vec4 s){return texture2D(t,min(p*s.xy,s.zw));}uniform sampler2D d;uniform vec2 px;uniform vec4 pr;varying vec2 u;
float lin(vec2 p){float z=S(d,p,sM).x*2.-1.;return pr.z/(z+pr.w);}vec3 P(vec2 p){float z=lin(p);return vec3((p*2.-1.)*pr.xy*z,z);}
void main(){vec3 p=P(u);if(p.z<.9||p.z>40.){gl_FragColor=vec4(1.);return;}vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,e=p-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));if(n.z>0.)n=-n;float r=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,an=r+float(i)*2.4;vec3 v=P(u+vec2(cos(an),sin(an))*f*.55/(p.z*pr.xy))-p;float l=dot(v,v);o+=max(0.,dot(n,v)-.015*p.z*.3)/(l+.02)*step(l,.8);}o=1.-min(1.,o*.095);gl_FragColor=vec4(vec3(o),1.);}`,
  { d: { value: null }, sM: { value: new T.Vector4() }, px: { value: new T.Vector2() }, pr: { value: new T.Vector4() } },
);
const mOut = sh(
  `uniform vec4 sM;vec4 S(sampler2D t,vec2 p,vec4 s){return texture2D(t,min(p*s.xy,s.zw));}uniform vec4 s0,s1,s2,sA;uniform sampler2D t,b0,b1,b2,ao;uniform float time,hurt,useB,useA,expo;uniform vec2 px;varying vec2 u;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23))+time)*43758.5);}
float n1(float a,float b){return fract(sin(a*127.1+b*311.7)*43758.5);}
uniform vec2 from;uniform float low;
// damage glitch: torn rows and split colour, strongest on the side the shot came from. A trace stays while health is low.
float edge(vec2 p){vec2 e=p-.5;return smoothstep(.02,.55,max(dot(e,from)*1.25,dot(e,e)*1.1));}
vec2 tear(vec2 p){float g=hurt+low*.35;if(g<.01)return p;float t=floor(time*22.),row=floor(p.y*34.+n1(t,3.)*7.),a=n1(row,t),fine=n1(floor(p.y*150.),t);float s=step(.62-hurt*.2,a)*(a-.5)*.16+step(.93,fine)*.05*(a-.5);return vec2(clamp(p.x+s*g*edge(p),.001,.999),p.y);}
void main(){float gl=edge(u)*(hurt+low*.3);vec2 raw=u;vec2 u=tear(raw);vec2 q=raw-.5;float r2=dot(q,q);vec2 k=q*r2*.012+vec2(.011*gl,0.);vec3 c=vec3(S(t,u+k,sM).r,S(t,u,sM).g,S(t,u-k,sM).b);vec3 bl=(S(t,u+vec2(px.x,0.),sM).rgb+S(t,u-vec2(px.x,0.),sM).rgb+S(t,u+vec2(0.,px.y),sM).rgb+S(t,u-vec2(0.,px.y),sM).rgb)*.25;c=max(c+clamp(c-bl,-.2,.2)*.22,0.);
if(useA>.5){float a=0.;for(int i=0;i<9;i++)a+=S(ao,u+vec2(i-(i/3)*3-1,i/3-1)*px*2.2,sA).r;a/=9.;c*=mix(1.,a,.92);}
if(useB>.5)c+=S(b0,u,s0).rgb*.22+S(b1,u,s1).rgb*.2+S(b2,u,s2).rgb*.2;
c=aces(c*expo);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.95-low*.45);c=mix(c*vec3(.93,1.01,1.04),c*vec3(1.05,1.,.93),smoothstep(.12,.75,l));c=mix(c,c*c*(3.-2.*c),.35);
c*=1.-r2*.95;if(gl>.01){float t=floor(time*22.),b=step(.9,n1(floor(raw.y*34.),t+floor(raw.x*7.)));c=mix(c,c*vec3(1.5,.62,.55)+vec3(.09,.0,.01),min(1.,gl*.6));c+=b*gl*vec3(.16,.03,.03);c*=1.-gl*.22*step(.5,fract(gl_FragCoord.y*.25));}c=pow(max(c,0.),vec3(1./2.2));c+=(h(floor(gl_FragCoord.xy))-.5)*.022;gl_FragColor=vec4(c,1.);}`,
  {
    t: { value: null },
    ...Object.fromEntries(['sM', 's0', 's1', 's2', 'sA'].map((k) => [k, { value: new T.Vector4() }])),
    b0: { value: null },
    b1: { value: null },
    b2: { value: null },
    ao: { value: null },
    time: { value: 0 },
    hurt: { value: 0 },
    low: { value: 0 },
    from: { value: new T.Vector2(0, 0) },
    useB: { value: 1 },
    useA: { value: 1 },
    expo: { value: 1.15 },
    px: { value: new T.Vector2() },
  },
);
const sets = {};
function targets(w, h) {
  const k = w + 'x' + h + Q.level;
  if (sets[k]) return sets[k];
  for (const o in sets)
    if (Object.keys(sets).length > (PHONE ? 1 : 2)) {
      Object.values(sets[o]).forEach((t) => t.dispose && t.dispose());
      delete sets[o];
    }
  const rt = (a, b, o) => new T.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: T.HalfFloatType, ...o }),
    s = { main: rt(w, h, { samples: Q.msaa, depthTexture: Q.ao ? new T.DepthTexture(w, h, T.UnsignedIntType) : null }) };
  if (Q.bloom)
    for (let i = 0; i < 3; i++) {
      const d = 4 << i;
      s['a' + i] = rt(w / d, h / d);
      s['b' + i] = rt(w / d, h / d);
    }
  if (Q.ao) s.ao = rt(w / 2, h / 2);
  return (sets[k] = s);
}
const full = (w, h) => {
  const k = (Math.min(window.devicePixelRatio || 1, 2) * Q.scale) / (Q.level === 3 ? 1.2 : 1);
  return targets(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
};
/** draw into only part of a picture that is already there. Returns how much of it is in use */
const part = (t, k) => {
  const w = Math.max(2, Math.round(t.width * k)),
    h = Math.max(2, Math.round(t.height * k));
  t.viewport.set(0, 0, w, h);
  t.scissor.set(0, 0, w, h);
  t.scissorTest = k < 1;
  t.used ??= new T.Vector4();
  t.used.set(w / t.width, h / t.height, (w - 0.5) / t.width, (h - 0.5) / t.height);
  return t;
};
export function warm(scene, cam) {
  if (window.__lent?.small) return trickle(scene, cam);
  if (Q.lite) {
    try {
      R.compile(scene, cam);
    } catch {}
    return;
  }
  const s = full(view.w, view.h);
  R.setRenderTarget(s.main);
  try {
    R.compile(scene, cam);
  } finally {
    R.setRenderTarget(null);
  }
} // build every shader before the fight, not during it
const pass = (m, to) => {
  fsq.material = m;
  R.setRenderTarget(to);
  R.render(fsc, fcam);
};
export function cine(scene, cam, x, y, w, h, o = {}) {
  if (w < 2 || h < 2 || window.__nofilm) return;
  if (Q.lite) {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    R.setRenderTarget(null);
    R.setScissorTest(true);
    R.setViewport(x, view.h - y - h, w, h);
    R.setScissor(x, view.h - y - h, w, h);
    // a plain colour is cleared to; a picture (a menu background from GEAR Cases) is drawn by three itself
    const bg = scene.background, flat = !bg || bg.isColor;
    R.setClearColor(flat && bg ? bg : 0, 1);
    R.clear();
    if (flat) scene.background = null;
    R.toneMappingExposure = (o.expo || 1.15) * 1.1;
    R.render(scene, cam);
    scene.background = bg;
    return;
  }
  const s = full(w, h);
  for (const k in s) part(s[k], Q.dyn);
  const W = s.main.viewport.z,
    H = s.main.viewport.w;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  R.setScissorTest(false);
  R.setRenderTarget(s.main);
  const bg = scene.background, flat = !bg || bg.isColor;
  R.setClearColor(flat && bg ? bg : 0, 1);
  R.clear();
  if (flat) scene.background = null;
  R.render(scene, cam);
  scene.background = bg;
  const ao = Q.ao && Q.trim < 2,
    bloom = Q.bloom && Q.trim < 3;
  if (ao) {
    const P = cam.projectionMatrix.elements;
    mAO.uniforms.d.value = s.main.depthTexture;
    mAO.uniforms.sM.value.copy(s.main.used);
    mAO.uniforms.px.value.set(1 / W, 1 / H);
    mAO.uniforms.pr.value.set(1 / P[0], 1 / P[5], P[14], P[10]);
    mAO.uniforms.pr.value.z = -P[14];
    mAO.uniforms.pr.value.w = P[10];
    pass(mAO, s.ao);
  }
  if (bloom) {
    let src = s.main;
    for (let i = 0; i < 3; i++) {
      const a = s['a' + i],
        b = s['b' + i];
      if (!i) {
        mBright.uniforms.t.value = src.texture;
        mBright.uniforms.sM.value.copy(src.used);
        mBright.uniforms.px.value.set(1.5 / W, 1.5 / H);
        pass(mBright, a);
      } else {
        mBlur.uniforms.t.value = src.texture;
        mBlur.uniforms.sM.value.copy(src.used);
        mBlur.uniforms.px.value.set(0.5 / a.viewport.z, 0.5 / a.viewport.w);
        pass(mBlur, a);
      }
      for (let k = 0; k < 2; k++) {
        mBlur.uniforms.t.value = a.texture;
        mBlur.uniforms.sM.value.copy(a.used);
        mBlur.uniforms.px.value.set((k + 1) / a.viewport.z, 0);
        pass(mBlur, b);
        mBlur.uniforms.t.value = b.texture;
        mBlur.uniforms.sM.value.copy(b.used);
        mBlur.uniforms.px.value.set(0, (k + 1) / a.viewport.w);
        pass(mBlur, a);
      }
      src = a;
    }
  }
  const U = mOut.uniforms;
  U.t.value = s.main.texture;
  U.sM.value.copy(s.main.used);
  U.useB.value = bloom ? 1 : 0;
  U.useA.value = ao ? 1 : 0;
  if (bloom) {
    for (let i = 0; i < 3; i++) U['s' + i].value.copy(s['a' + i].used);
    U.b0.value = s.a0.texture;
    U.b1.value = s.a1.texture;
    U.b2.value = s.a2.texture;
  }
  if (ao) {
    U.ao.value = s.ao.texture;
    U.sA.value.copy(s.ao.used);
  }
  U.px.value.set(1 / W, 1 / H);
  U.time.value = (o.time || 0) % 10;
  U.hurt.value = o.hurt || 0;
  U.low.value = o.low || 0;
  U.from.value.set(o.fromX || 0, o.fromY || 0);
  U.expo.value = o.expo || 1.15;
  R.setRenderTarget(null);
  R.setScissorTest(true);
  R.setViewport(x, view.h - y - h, w, h);
  R.setScissor(x, view.h - y - h, w, h);
  fsq.material = mOut;
  R.render(fsc, fcam);
}
export { rng, T };

/** plain painted or bare metal, no texture */
export const flatMetal = (color, roughness, metalness) => std('flat' + color + roughness + metalness, () => new T.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 1.2 }));
/** for the kits: make a tiling picture with bumps and shine, once, and share it between maps */
export { surface, noise, std, hex, mix, sat, ss };
