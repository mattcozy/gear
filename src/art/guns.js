// The five guns, modelled from Matt's sketches. Side outlines are traced as [u, y] points, where u is metres toward the muzzle.
import { T, glow, rbox, paint } from './materials.js';
import { Bench, brushed, coat, inks, painted, ring, timber } from './guns/forge';
import { earnedCoat, stillOf, stripOf } from './camos';
import { isEarned } from '../sim/weapons';

/* ---------- camos: painted once, tile cleanly, shared by every copy ---------- */
const CAMOS = {},
  TAU = Math.PI * 2;
const blobs = (x, w, h, cols, n, r0, r1) => {
  for (let k = 0; k < n; k++) {
    x.fillStyle = cols[k % cols.length];
    const cx = Math.random() * w,
      cy = Math.random() * h,
      r = r0 + Math.random() * (r1 - r0),
      m = 9 + (k % 4),
      P = [];
    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU,
        q = r * (0.55 + Math.random() * 0.65);
      P.push([Math.cos(a) * q * 1.7, Math.sin(a) * q * 0.8]);
    }
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        x.beginPath();
        P.forEach(([a, c], j) => x[j ? 'lineTo' : 'moveTo'](cx + a + ox, cy + c + oy));
        x.fill();
      }
  }
};
const pixels = (x, w, h, f) => {
  const im = x.createImageData(w, h);
  for (let j = 0, i = 0; j < h; j++)
    for (let k = 0; k < w; k++, i += 4) {
      const c = f(k / w, j / h);
      im.data[i] = c[0];
      im.data[i + 1] = c[1];
      im.data[i + 2] = c[2];
      im.data[i + 3] = 255;
    }
  x.putImageData(im, 0, 0);
};
const warp = (u, v) =>
  0.16 * Math.sin(TAU * (u + 0.3 * Math.sin(TAU * v))) +
  0.09 * Math.sin(TAU * (2 * u + v) + 1.3) +
  0.05 * Math.sin(TAU * (3 * v - 2 * u) + 4) +
  0.035 * Math.sin(TAU * (5 * u + 2 * v));
const mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
// the five earned camos. Each is drawn in two passes: the ground, then the marks that light up in the glowing finish. Seeded, so they always look the same
const seeded = (q) => () => (q = (q * 48271) % 2147483647) / 2147483647;
const tiled = (x, w, h, n, make, draw) => {
  const all = Array.from({ length: n }, make);
  for (const ox of [-w, 0, w])
    for (const oy of [-h, 0, h]) {
      x.save();
      x.translate(ox, oy);
      all.forEach(draw);
      x.restore();
    }
};
const fillAll = (x, w, h, c) => {
  x.fillStyle = c;
  x.fillRect(0, 0, w, h);
};
const EARNED = {
  soot: {
    rough: 0.8,
    metal: 0.1,
    glow: '#ff7430',
    ground: (x, w, h) => {
      const r = seeded(5);
      fillAll(x, w, h, '#191a1b');
      tiled(x, w, h, 60, () => [r() * w, r() * h, 6 + r() * 16], ([a, b, q]) => {
        const g = x.createRadialGradient(a, b, 0, a, b, q);
        g.addColorStop(0, '#383630');
        g.addColorStop(1, '#38363000');
        x.fillStyle = g;
        x.fillRect(a - q, b - q, q * 2, q * 2);
      });
    },
    marks: (x, w, h, c) => {
      const r = seeded(31);
      x.fillStyle = c ?? '#6b675e';
      tiled(x, w, h, 46, () => [r() * w, r() * h, 1 + r() * 9, 1 + r() * 1.6], ([a, b, l, t]) => x.fillRect(a, b, l, t));
    },
  },
  rebar: {
    rough: 0.85,
    metal: 0.05,
    glow: '#ff5a22',
    ground: (x, w, h) => {
      const r = seeded(9);
      fillAll(x, w, h, '#8f8c84');
      tiled(x, w, h, 160, () => [r() * w, r() * h, 1 + r() * 5, r()], ([a, b, q, t]) => {
        x.fillStyle = t > 0.5 ? '#a9a69c88' : '#6b685f88';
        x.beginPath();
        x.arc(a, b, q, 0, TAU);
        x.fill();
      });
    },
    marks: (x, w, h, c) => {
      const r = seeded(77);
      let i = 0;
      tiled(x, w, h, 7, () => [((i++ + 0.3) * w) / 7, r() * h, 50 + r() * 90], ([a, b, l]) => {
        const g = x.createLinearGradient(0, b, 0, b + l);
        g.addColorStop(0, c ?? '#8a3f17');
        g.addColorStop(1, (c ?? '#8a3f17') + '00');
        x.fillStyle = g;
        x.fillRect(a, b, 9, l);
        x.fillStyle = c ?? '#5e2a10';
        x.fillRect(a - 2, b, 13, 9);
      });
    },
  },
  hazard: {
    rough: 0.6,
    metal: 0.15,
    glow: '#ffb629',
    ground: (x, w, h) => fillAll(x, w, h, '#17191a'),
    marks: (x, w, h, c) => {
      const r = seeded(3);
      x.fillStyle = c ?? '#d9a22a';
      for (let i = -2; i < 4; i++) {
        const a = (i * w) / 2 + w / 4;
        x.beginPath();
        for (const [u, v] of [[a, 0], [a + w / 4, 0], [a + w / 4 + h / 2, h], [a + h / 2, h]]) x.lineTo(u, v);
        x.fill();
      }
      tiled(x, w, h, 90, () => [r() * w, r() * h, 2 + r() * 9, 1 + r() * 4], ([a, b, q, z]) => {
        x.fillStyle = c ? '#000' : '#5f5b4f';
        x.fillRect(a, b, q, z);
      });
    },
  },
  fracture: {
    rough: 0.14,
    metal: 0.2,
    glow: '#8fe6ff',
    ground: (x, w, h) => fillAll(x, w, h, '#0f1c22'),
    marks: (x, w, h, c) => {
      const r = seeded(21);
      tiled(x, w, h, 26, () => [r() * w, r() * h, r() * TAU, 40 + r() * 80, (r() - 0.5) * 50, r()], ([a, b, z, l, k, t]) => {
        const m = [a + Math.cos(z) * l * 0.5 + k * 0.4, b + Math.sin(z) * l * 0.5];
        x.strokeStyle = c ?? (t > 0.5 ? '#d8eef3' : '#5f97a6');
        x.lineWidth = t > 0.8 ? 3 : 1.4;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(...m);
        x.lineTo(a + Math.cos(z) * l, b + Math.sin(z) * l + k * 0.3);
        x.moveTo(...m);
        x.lineTo(m[0] - Math.sin(z) * l * 0.4, m[1] + Math.cos(z) * l * 0.4);
        x.stroke();
      });
    },
  },
  takeover: {
    rough: 0.35,
    metal: 0.35,
    glow: '#bff2fb',
    ground: (x, w, h) => {
      fillAll(x, w, h, '#9ba1a6');
      cells(x, w, h, (f, t) => (f < -0.35 || f < 0 && t > 0.55 ? null : t > 0.3 ? '#0e1113' : '#1b2023'));
    },
    marks: (x, w, h, c) => cells(x, w, h, (f, t) => (f >= -0.35 && f < 0 && t > 0.55 ? (c ?? '#bfeaf0') : null)),
  },
};
// six-sided growth, sixteen cells across so it tiles
function cells(x, w, h, pick) {
  const r = seeded(14),
    nx = 16,
    ny = 18,
    dx = w / nx,
    dy = h / ny,
    s = dy / 1.5,
    T0 = Array.from({ length: nx * ny }, r);
  for (let j = -1; j <= ny; j++)
    for (let i = -1; i <= nx; i++) {
      const u = ((i + nx) % nx) / nx,
        v = ((j + ny) % ny) / ny,
        t = T0[((j + ny) % ny) * nx + ((i + nx) % nx)],
        c = pick(Math.sin(TAU * (u + 0.25 * Math.sin(TAU * v))) + 0.7 * Math.sin(TAU * (2 * v + u)) + (((i + nx) * 7 + (j + ny) * 13) % 10) * 0.05 - 0.22, t);
      if (!c) continue;
      const a = (i + (((j % 2) + 2) % 2) / 2) * dx,
        b = j * dy;
      x.fillStyle = c;
      x.beginPath();
      for (let k = 0; k < 6; k++) {
        const q = ((k + 0.5) * TAU) / 6;
        x.lineTo(a + Math.cos(q) * s * 1.02, b + Math.sin(q) * s * 0.93);
      }
      x.fill();
    }
}
function earned(k) {
  const [id, finish] = k.split('-'),
    E = EARNED[id],
    N = 256;
  const m = paint(
    (x, w, h) => {
      E.ground(x, w, h);
      E.marks(x, w, h);
      if (!finish) return;
      // black on black: the pattern only shows as a change of sheen
      const im = x.getImageData(0, 0, w, h),
        d = im.data,
        up = id === 'soot' ? 190 : id === 'hazard' ? 80 : 100;
      for (let i = 0; i < d.length; i += 4) {
        const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
        d[i] = 12 + l * up;
        d[i + 1] = 13 + l * up;
        d[i + 2] = 14 + l * up * 1.05;
      }
      x.putImageData(im, 0, 0);
    },
    N,
    N,
    { roughness: finish === 'dark' ? Math.max(0.3, E.rough - 0.25) : E.rough, metalness: finish ? 0.35 : E.metal },
  );
  if (finish === 'lit') {
    const g = paint(
      (x, w, h) => {
        fillAll(x, w, h, '#000');
        E.marks(x, w, h, E.glow);
      },
      N,
      N,
    );
    m.emissiveMap = g.map;
    m.emissiveMap.wrapS = m.emissiveMap.wrapT = T.RepeatWrapping;
    m.emissive.set('#fff');
    m.emissiveIntensity = id === 'hazard' ? 0.55 : 1.1;
  }
  return m;
}
/** one tile of any camo with its light painted in, for guns seen from outside */
const outside = {};
export function stillCamo(k) {
  if (outside[k]) return outside[k];
  let c;
  if (isEarned(k)) c = stillOf(k, 128);
  else {
    const m = CAMO(k);
    c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(m.map.image, 0, 0, 128, 128);
    if (m.emissiveMap) {
      x.globalCompositeOperation = 'lighter';
      x.drawImage(m.emissiveMap.image, 0, 0, 128, 128);
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 2;
  return (outside[k] = t);
}
/** a flat sample of a camo for the menus */
export function camoPicture(k) {
  // the earned ones are painted small, without making the real thing
  if (isEarned(k)) return stripOf(k).toDataURL();
  const c = document.createElement('canvas');
  c.width = 132;
  c.height = 48;
  const x = c.getContext('2d');
  const m = CAMO(k);
  x.drawImage(m.map.image, 0, 0, m.map.image.width, m.map.image.height, 0, 0, 132, 132);
  if (m.emissiveMap) {
    x.globalCompositeOperation = 'lighter';
    x.drawImage(m.emissiveMap.image, 0, 0, 132, 132);
  }
  return c.toDataURL();
}
export function CAMO(k) {
  if (CAMOS[k]) return CAMOS[k];
  let m = isEarned(k) ? earnedCoat(k) : EARNED[k.split('-')[0]] && earned(k);
  const N = 256;
  if (k === 'silver')
    m = paint(
      (x, w, h) => {
        x.fillStyle = '#b9bec4';
        x.fillRect(0, 0, w, h);
        blobs(x, w, h, ['#8d939a', '#e4e7ea', '#6d737a', '#a5abb2'], 40, 12, 30);
      },
      N,
      N,
      { roughness: 0.52, metalness: 0.42 },
    );
  if (k === 'red')
    m = paint(
      (x, w, h) => {
        x.fillStyle = '#9c1c1a';
        x.fillRect(0, 0, w, h);
        blobs(x, w, h, ['#4c0a0b', '#c9362a', '#1f0506', '#7d1413'], 44, 10, 28);
      },
      N,
      N,
      { roughness: 0.46, metalness: 0.2 },
    );
  // obsidian: volcanic glass. Black all the way through and polished, with long gleams running across it
  if (k === 'obsidian')
    m = paint(
      (x, w, h) =>
        pixels(x, w, h, (u, v) => {
          const d = u + v + 0.05 * warp(u, v),
            g = Math.pow(0.5 + 0.5 * Math.sin(TAU * d), 26),
            h = Math.pow(0.5 + 0.5 * Math.sin(TAU * (d + 0.1)), 420);
          return mix([13, 13, 15], [140, 146, 156], Math.min(1, g * 0.34 + h * 0.6));
        }),
      N,
      N,
      { roughness: 0.1, metalness: 0.6, envMapIntensity: 2.6 },
    );
  // walnut: long grain running down the gun, fine fibres and a satin oil finish
  if (k === 'walnut')
    m = paint(
      (x, w, h) =>
        pixels(x, w, h, (u, v) => {
          const g = v + 0.026 * Math.sin(TAU * (u + 0.2 * Math.sin(TAU * v))) + 0.012 * Math.sin(TAU * (2 * u + 2 * v) + 1),
            r = 0.5 + 0.5 * Math.sin(TAU * (9 * g + 0.5 * Math.sin(TAU * 3 * g))),
            f = 0.5 + 0.5 * Math.sin(TAU * (61 * g + 0.6 * Math.sin(TAU * 4 * u))),
            q = 0.5 + 0.5 * Math.sin(TAU * (23 * g + 2));
          return mix([44, 24, 14], [124, 78, 46], Math.min(1, r * 0.55 + q * 0.2 + f * 0.22));
        }),
      512,
      512,
      { roughness: 0.4 },
    );
  // gold: polished, engraved with layered fans. No camo blotches
  if (k === 'gold') {
    m = paint(
      (x, w, h) =>
        pixels(x, w, h, (u, v) => {
          const n = 6,
            Rr = 0.5 / n,
            hh = Rr / 2,
            j0 = Math.floor(v / hh);
          let d = 1;
          for (let j = j0 - 1; j <= j0 + 2; j++) {
            const off = (((j % 2) + 2) % 2) * Rr,
              i = Math.round((u - off) / (2 * Rr)),
              dx = u - off - i * 2 * Rr,
              dy = v - (j - 1) * hh,
              q = Math.hypot(dx, dy) / Rr;
            if (q <= 1 && dy >= -1e-6) {
              d = q;
              break;
            }
          }
          let l = 0;
          for (const t of [0.34, 0.56, 0.78, 0.985]) l = Math.max(l, 1 - Math.min(1, Math.abs(d - t) / 0.045));
          return mix([255, 200, 78], [150, 94, 18], l * 0.9);
        }),
      512,
      512,
      { roughness: 0.13, metalness: 0.72, envMapIntensity: 1.5, emissive: '#2e1c00' },
    );
  }
  if (m.map) m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
  m.userData.camo = 1;
  return (CAMOS[k] = m);
}

/* ---------- modelling kit ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z),
  Y = V(0, 1, 0);
/** the first guns are written with this older set of tools. Underneath it is the same workbench as the rest, so they share steel, wear and dirt */
export function kit(lite = false) {
  const g = new Bench(lite),
    rodded = (r1, r0, u0, u1) => {
      const a = Math.min(u0, u1),
        z = Math.max(u0, u1);
      return [[a, 0], [a, r0], [z, r1], [z, 0]];
    };
  g.grime = !lite;
  return {
    g,
    put: (m, q, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.put(m, q, x, y, z, rx, ry, rz),
    P: (m, pts, w, o = {}) => g.P(m, pts, w, { r: 0.005, b: 0.004, hr: 0.006, ...o }), // side outline, w wide
    F: (m, pts, u0, u1, o = {}) => g.F(m, pts, u0, u1, { r: 0.004, b: 0.002, ...o }), // front outline, run along the barrel
    B: (m, w, h, l, x, y, u, r = 0.003, rx = 0, rz = 0) => g.B(m, w, h, l, x, y, u, r, rx, rz),
    C: (m, r1, u0, u1, y, r0 = r1, x = 0, n = 20) => g.C(m, rodded(r1, r0, u0, u1), y, x, n), // tube, r1 at the muzzle end
    X: (m, r, l, x, y, u, n = 14) => g.X(m, r, l, x, y, u, n), // pin across the gun
    U: (m, r, l, x, y, u, r0 = r, n = 16) => g.U(m, r, l, x, y, u, r0, n), // upright post
    L: (m, r, a, c, r2 = r, n = 9) => {
      if (r2 === r) return g.L(m, r, a, c, n);
      const A = V(...a),
        D = V(...c).sub(A);
      g.put(m, new T.CylinderGeometry(r2, r, D.length(), lite ? 6 : n).applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, D.clone().normalize())), A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2);
    },
  };
}

/** `camo` swaps the painted parts; each gun has its own by default */
export function sketchGun(i, camo, parts = [], lite = false) {
  // its own sights come off for a red dot, a longer magazine takes more rounds
  const bare = parts.includes('dot') || parts.includes('holo') || (i !== 3 && parts.includes('lens')), long = parts.includes('mag');
  const K = kit(lite),
    { g: b, P, F, B, C, X, U, L } = K,
    R = inks(),
    gm = R.black,
    lt = R.pale,
    bk = R.polymer,
    an = R.blued,
    hole = R.hole,
    brass = R.brass,
    dull = brushed('#6d757a', 1.9),
    paintOf = (own, factory) => { const c = !camo || camo === 'issue' ? own : camo; return c === own && factory ? factory : coat(c, factory); };
  let sy = 0.1,
    mz,
    lh,
    rh,
    lm = 'grip',
    hz = -0.44,
    az = -0.3,
    dot = -0.04;
  const rail = (y, u0, u1, w = 0.026, x = 0) => {
    if (lite) return B(gm, w, 0.0095, u0 - u1, x, y + 0.0048, (u0 + u1) / 2);
    const p = [[u0, y]],
      n = Math.round((u0 - u1) / 0.0175),
      s = (u0 - u1) / n;
    for (let k = 0; k < n; k++) {
      const a = u0 - k * s;
      p.push([a, y + 0.0105], [a - s * 0.56, y + 0.0105], [a - s * 0.56, y + 0.006], [a - s, y + 0.006]);
    }
    p.push([u1, y]);
    P(gm, p, w, { r: 0.0005, b: 0.0012, x });
  };
  const sideRail = (y, u0, u1, x) => {
    const n = Math.round((u0 - u1) / 0.015);
    B(gm, lite ? 0.01 : 0.007, 0.026, u0 - u1, x, y, (u0 + u1) / 2, 0.002);
    if (lite) return;
    for (let k = 0; k < n; k++) B(gm, 0.011, 0.024, 0.008, x, y, u0 - 0.0075 - (k * (u0 - u1)) / n, 0.0015);
  };
  const slot = (l, y, u, x, m = hole, h = 0.007) => {
    if (lite && l * h < 0.0003) return;
    for (const q of [-1, 1]) B(m, 0.003, h, l, q * x, y, u, 0.0014);
  };
  const bolts = (L2, x, r = 0.0045, m = lt) => {
    if (lite) return;
    for (const [u, y] of L2) {
      X(m, r, x * 2, 0, y, u, 8);
      X(hole, r * 0.45, x * 2 + 0.0006, 0, y, u, 6);
    }
  };
  // flip-up sights: front has ears round a post, rear has a small ring
  const front = (y, u, e = 1) => {
    P(
      gm,
      [
        [u + 0.018, y],
        [u + 0.012, y + 0.014],
        [u - 0.014, y + 0.014],
        [u - 0.018, y],
      ],
      0.03,
      { r: 0.002, b: 0.0015 },
    );
    for (const q of [-1, 1])
      P(
        gm,
        [
          [u + 0.007, y + 0.012],
          [u + 0.008, y + 0.012 + 0.022 * e],
          [u + 0.001, y + 0.012 + 0.034 * e],
          [u - 0.006, y + 0.012 + 0.024 * e],
          [u - 0.006, y + 0.012],
        ],
        0.005,
        { r: 0.003, b: 0.001, x: q * 0.0105 },
      );
    U(lt, 0.0016, 0.03 * e, 0, y + 0.011 + 0.015 * e, u);
  };
  const rear = (y, u, tall = 0.04) => {
    P(
      gm,
      [
        [u + 0.024, y],
        [u + 0.017, y + 0.013],
        [u - 0.016, y + 0.013],
        [u - 0.021, y],
      ],
      0.036,
      { r: 0.002, b: 0.0015 },
    );
    bolts([[u, y + 0.006]], 0.019, 0.004);
    const h = y + tall;
    for (const q of [-1, 1])
      P(
        gm,
        [
          [u + 0.006, y + 0.012],
          [u + 0.005, h - 0.002],
          [u - 0.003, h + 0.006],
          [u - 0.008, y + 0.012],
        ],
        0.004,
        { r: 0.002, b: 0.001, x: q * 0.0125 },
      );
    B(gm, 0.022, tall * 0.42, 0.005, 0, y + 0.012 + tall * 0.16, u - 0.002, 0.001);
  };
  const guard = (u0, u1, y0, y1, w = 0.012) => {
    const t = 0.006;
    P(
      gm,
      [
        [u0, y0, 0.002],
        [u0 - 0.003, y1 + 0.012, 0.01],
        [u0 - 0.016, y1, 0.012],
        [u1 + 0.014, y1, 0.014],
        [u1, y1 + 0.02, 0.012],
        [u1, y0, 0.002],
      ],
      w,
      {
        b: 0.002,
        holes: [
          [
            [u0 - t, y0 - 0.003, 0.002],
            [u0 - 0.003 - t, y1 + 0.015, 0.008],
            [u0 - 0.018, y1 + t, 0.009],
            [u1 + 0.016, y1 + t, 0.01],
            [u1 + t, y1 + 0.022, 0.009],
            [u1 + t, y0 - 0.003, 0.002],
          ],
        ],
      },
    );
    const m = u0 + (u1 - u0) * 0.55;
    P(
      lt,
      [
        [m + 0.006, y0],
        [m + 0.001, y0 - 0.013],
        [m + 0.007, y0 - 0.029],
        [m + 0.003, y0 - 0.03],
        [m - 0.006, y0 - 0.014],
        [m - 0.006, y0],
      ],
      0.007,
      { r: 0.004, b: 0.001 },
    );
  };
  const pistol = (u, y, h, m = bk) => {
    P(
      m,
      [
        [u + 0.024, y],
        [u + 0.02, y - h * 0.3, 0.02],
        [u + 0.008, y - h * 0.62, 0.02],
        [u, y - h, 0.006],
        [u - 0.044, y - h + 0.004, 0.008],
        [u - 0.036, y - h * 0.5, 0.03],
        [u - 0.028, y - h * 0.16, 0.012],
        [u - 0.034, y],
      ],
      0.036,
      { r: 0.008, b: 0.011 },
    );
  };
  // skeleton tactical stock on a buffer tube
  const stock = (m, u, y, top = 0.03) => {
    C(bk, 0.0165, u, u - 0.1, y);
    C(gm, 0.022, u - 0.004, u - 0.016, y);
    for (let k = 0; k < 3; k++) C(gm, 0.0185, u - 0.026 - k * 0.012, u - 0.031 - k * 0.012, y);
    P(
      m,
      [
        [u - 0.07, y + 0.026],
        [u - 0.24, y + top],
        [u - 0.262, y + top - 0.008],
        [u - 0.262, y - 0.024],
        [u - 0.07, y - 0.026],
      ],
      0.048,
      { r: 0.008, b: 0.009 },
    );
    slot(0.05, y + 0.004, u - 0.12, 0.0236);
    slot(0.03, y + 0.004, u - 0.19, 0.0236);
    P(
      m,
      [
        [u - 0.088, y - 0.018],
        [u - 0.26, y - 0.016],
        [u - 0.262, y - 0.142],
        [u - 0.235, y - 0.148],
        [u - 0.112, y - 0.05, 0.02],
      ],
      0.032,
      {
        r: 0.01,
        b: 0.006,
        hr: 0.01,
        holes: [
          [
            [u - 0.145, y - 0.036],
            [u - 0.228, y - 0.034],
            [u - 0.234, y - 0.112],
          ],
        ],
      },
    );
    P(
      bk,
      [
        [u - 0.115, y - 0.028],
        [u - 0.165, y - 0.046],
        [u - 0.17, y - 0.056],
        [u - 0.155, y - 0.056],
        [u - 0.11, y - 0.038],
      ],
      0.02,
      { r: 0.003, b: 0.003 },
    );
    bolts(
      [
        [u - 0.245, y - 0.05],
        [u - 0.246, y - 0.128],
      ],
      0.0165,
      0.005,
    );
    P(
      bk,
      [
        [u - 0.252, y + top + 0.004],
        [u - 0.272, y + top + 0.004, 0.012],
        [u - 0.286, y - 0.02, 0.06],
        [u - 0.28, y - 0.15, 0.014],
        [u - 0.25, y - 0.156, 0.01],
        [u - 0.254, y - 0.06, 0.03],
      ],
      0.054,
      { r: 0.008, b: 0.009 },
    );
    for (let k = 0; k < 9; k++) B(gm, 0.04, 0.004, 0.004, 0, y + 0.012 - k * 0.017, u - 0.282 + Math.abs(k - 4) * 0.0006, 0.001);
  };

  /* ---- 0: AMX 27, silver. Rail-covered handguard, stamped receiver plate, left charging handle, ribbed curved mag, skeleton stock. No dot sight. ---- */
  const mag = kit(lite),
    bolt = kit(lite); // parts that move
  if (i === 0) {
    const m = paintOf('silver', brushed('#a9afb3', 1.45));
    C(gm, 0.0105, 0.36, 0.56, 0.012);
    C(gm, 0.0165, 0.535, 0.605, 0.012, 0.0145);
    C(hole, 0.0085, 0.604, 0.606, 0.012);
    for (const a of [0, 1, 2, 3, 4, 5]) {
      const t = (a / 6) * TAU;
      K.put(hole, rbox(0.005, 0.003, 0.034, 0.001, 1), Math.cos(t) * 0.0155, 0.012 + Math.sin(t) * 0.0155, -0.572, 0, 0, t + Math.PI / 2);
    }
    C(gm, 0.0125, 0.525, 0.535, 0.012);
    P(
      gm,
      [
        [0.402, -0.006],
        [0.402, 0.044],
        [0.39, 0.054],
        [0.362, 0.054],
        [0.362, -0.006],
      ],
      0.03,
      { r: 0.005 },
    );
    C(gm, 0.009, 0.36, 0.425, 0.036);
    if (!bare) front(0.053, 0.38);
    // a lit bead on the front post, so the sights read against dark steel
    if (!bare) b.raw(glow('#ffb23a', 2.6), new T.SphereGeometry(0.0017, 8, 8), 0, 0.0932, -0.3805);
    F(
      m,
      [
        [-0.02, -0.036],
        [0.02, -0.036],
        [0.031, -0.02],
        [0.031, 0.034],
        [0.021, 0.05],
        [-0.021, 0.05],
        [-0.031, 0.034],
        [-0.031, -0.02],
      ],
      0.125,
      0.365,
      { b: 0.004 },
    );
    for (let k = 0; k < 4; k++) slot(0.034, 0.035, 0.335 - k * 0.052, 0.0298);
    sideRail(0.004, 0.31, 0.225, -0.034);
    sideRail(0.004, 0.31, 0.225, 0.034);
    bolts(
      [
        [0.342, 0.004],
        [0.2, 0.004],
        [0.145, 0.004],
      ],
      0.0325,
      0.006,
    );
    B(gm, 0.052, 0.078, 0.01, 0, 0.006, 0.129, 0.004);
    B(gm, 0.05, 0.074, 0.008, 0, 0.006, 0.362, 0.004);
    P(
      gm,
      [
        [0.33, -0.034],
        [0.33, -0.044],
        [0.2, -0.044],
        [0.2, -0.034],
      ],
      0.026,
      { r: 0.002 },
    );
    U(bk, 0.0165, 0.082, 0, -0.092, 0.262, 0.0185);
    for (let k = 0; k < 5; k++) U(gm, 0.0186, 0.004, 0, -0.068 - k * 0.013, 0.262);
    U(bk, 0.0195, 0.012, 0, -0.137, 0.262);
    rail(0.05, 0.36, -0.098);
    P(
      m,
      [
        [0.125, 0.05],
        [-0.098, 0.05],
        [-0.15, 0.026],
        [-0.166, 0.014],
        [-0.166, -0.036],
        [-0.05, -0.044],
        [0.125, -0.034],
      ],
      0.044,
      { r: 0.006, b: 0.006 },
    ); // receiver and dust cover
    P(
      m,
      [
        [0.122, 0.006],
        [0.05, 0.006, 0.008],
        [0.036, -0.008, 0.008],
        [0.002, -0.008, 0.008],
        [-0.012, 0.008, 0.008],
        [-0.06, 0.022, 0.012],
        [-0.11, 0.018, 0.012],
        [-0.158, -0.002],
        [-0.158, -0.034],
        [-0.05, -0.041],
        [0.122, -0.032],
      ],
      0.053,
      { r: 0.005, b: 0.003 },
    ); // raised side plate
    for (const q of [-1, 1]) {
      X(lt, 0.0095, 0.004, q * 0.0265, 0.004, -0.045);
      X(lt, 0.0095, 0.004, q * 0.0265, 0.002, -0.095);
    }
    bolts(
      [
        [0.105, -0.012],
        [0.075, -0.02],
        [-0.14, -0.02],
        [0.02, -0.026],
      ],
      0.027,
      0.0035,
    );
    slot(0.13, 0.031, 0.045, 0.0222, hole, 0.008);
    L(gm, 0.0055, [-0.02, 0.031, -0.108], [-0.046, 0.031, -0.108]);
    X(gm, 0.0095, 0.02, -0.05, 0.031, 0.108);
    L(gm, 0.004, [-0.029, -0.02, 0.075], [-0.029, -0.012, 0.05]);
    X(gm, 0.007, 0.005, -0.029, -0.02, -0.075);
    P(
      gm,
      [
        [-0.13, 0.034],
        [-0.142, 0.052],
        [-0.172, 0.03],
        [-0.176, -0.03],
        [-0.16, -0.036],
      ],
      0.04,
      { r: 0.004 },
    );
    for (let k = 0; k < 3; k++) B(hole, 0.018, 0.002, 0.004, 0, 0.044 - k * 0.006, -0.156 - k * 0.005, 0.0005, 0.7);
    if (!bare) rear(0.05, -0.118, 0.03);
    {
      const P = mag.P;
      const e0 = long ? 1.36 : 1, c = (t) => [0.07 + 0.082 * e0 * e0 * t * t, -0.03 - 0.2 * e0 * t],
        nr = (t) => {
          const du = 0.164 * e0 * t,
            dy = -0.2,
            l = Math.hypot(du, dy);
          return [-dy / l, du / l];
        },
        band = (o, w0, m2, w, bv) => {
          const A = [],
            Z = [];
          for (let k = 0; k <= 9; k++) {
            const t = k / 9,
              p = c(t),
              n = nr(t);
            A.push([p[0] + n[0] * (o + w0), p[1] + n[1] * (o + w0), 0.003]);
            Z.unshift([p[0] + n[0] * (o - w0), p[1] + n[1] * (o - w0), 0.003]);
          }
          P(m2, A.concat(Z), w, { b: bv });
        };
      band(0, 0.033, m, 0.034, 0.005);
      for (const o of [-0.018, -0.004, 0.01, 0.024]) band(o, 0.0028, gm, 0.0365, 0.001);
      const e = c(1),
        n = nr(1);
      P(
        gm,
        [
          [e[0] + n[0] * 0.036, e[1] + n[1] * 0.036],
          [e[0] - n[0] * 0.036, e[1] - n[1] * 0.036],
          [e[0] - n[0] * 0.035 + 0.004, e[1] - n[1] * 0.035 - 0.011],
          [e[0] + n[0] * 0.036 + 0.004, e[1] + n[1] * 0.036 - 0.011],
        ],
        0.038,
        { r: 0.003 },
      );
    }
    guard(0.012, -0.066, -0.038, -0.086);
    pistol(-0.09, -0.036, 0.115);
    stock(m, -0.17, 0.008);
    sy = 0.093;
    dot = -0.38;
    // seams, a stamped rib down the cover, the bolt showing in its window, and the small steel a hand knows by feel
    b.PP(m, [[0.112, 0.046], [-0.092, 0.046], [-0.104, 0.038], [0.112, 0.038]], 0.0024, 0.0222, { r: 0.002, b: 0.001 });
    b.P(an, [[0.088, 0.037], [0.012, 0.037], [0.006, 0.022], [0.088, 0.022]], 0.004, { x: 0.0215, r: 0.003, b: 0.001 });
    b.R(lt, 0.0066, 0.014, 0.08, 0.0295, 0.0185, 14);
    b.P(m, [[0.004, 0.04], [-0.014, 0.034], [-0.014, 0.018], [0.004, 0.02]], 0.007, { x: 0.024, r: 0.003, b: 0.002 });
    b.P(lt, [[-0.02, 0.0], [-0.062, -0.003], [-0.066, -0.0105], [-0.024, -0.0095]], 0.004, { x: -0.0285, r: 0.003, b: 0.001 });
    X(dull, 0.0068, 0.006, -0.0285, -0.005, -0.024, 18);
    b.pins(lt, [[0.112, 0.0], [-0.03, -0.034], [-0.115, -0.028], [-0.15, -0.01]], 0.0268, 0.0042, hole);
    b.pins(dull, [[0.062, -0.012], [-0.012, -0.016]], 0.0268, 0.0026);
    // the back plate: a worn steel frame and a latch you press in
    P(dull, [[-0.118, 0.047], [-0.126, 0.056, 0.003], [-0.136, 0.054, 0.003], [-0.17, 0.034, 0.004], [-0.17, 0.026], [-0.13, 0.044]], 0.03, { r: 0.002, b: 0.002 });
    B(hole, 0.016, 0.0014, 0.02, 0, 0.0435, -0.1515, 0.0005, -0.53);
    C(dull, 0.0095, -0.178, -0.184, 0.008, 0.0088, 0, 24);
    // handguard: a worn band at each end, a row of screws, a heat sheet showing through the slots
    for (const u of [0.137, 0.352]) F(dull, [[-0.0205, -0.0365], [0.0205, -0.0365], [0.0316, -0.0205], [0.0316, 0.0343], [0.0214, 0.0505], [-0.0214, 0.0505], [-0.0316, 0.0343], [-0.0316, -0.0205]], u - 0.0045, u + 0.0045, { b: 0.0012 });
    b.BB(m, 0.004, 0.0065, 0.2, 0.0308, 0.0225, 0.244, 0.0012);
    b.pins(lt, [[0.318, -0.0235], [0.232, -0.0235], [0.165, -0.0235]], 0.0285, 0.0032, hole);
    mz = [0, 0.012, -0.62];
    lh = [0, -0.092, -0.262];
    rh = [0, -0.086, 0.098];
    hz = -0.46;
  }

  /* ---- 1: Sonic Ripper, red. Stepped shell, slotted muzzle, side rail, folding grip, mag through the grip, tall ridged butt pulled right in. ---- */
  if (i === 1) {
    const m = paintOf('red', painted('#66201a', lite));
    if (!lite) b.soot = [0.03, 0.28];
    C(gm, 0.0105, 0.16, 0.225, 0.022);
    C(gm, 0.015, 0.215, 0.285, 0.022, 0.0135);
    C(hole, 0.008, 0.284, 0.286, 0.022);
    for (let a = 0; a < 6; a++) {
      const t = (a / 6) * TAU;
      K.put(hole, rbox(0.005, 0.003, 0.036, 0.001, 1), Math.cos(t) * 0.0142, 0.022 + Math.sin(t) * 0.0142, -0.252, 0, 0, t + Math.PI / 2);
    }
    P(
      m,
      [
        [0.165, 0.05],
        [0.155, 0.056],
        [-0.1, 0.056],
        [-0.142, 0.026, 0.012],
        [-0.15, 0.006],
        [-0.15, -0.046],
        [-0.138, -0.058],
        [-0.03, -0.052, 0.012],
        [0.0, -0.026, 0.012],
        [0.03, -0.016],
        [0.165, -0.012],
      ],
      0.05,
      { r: 0.006, b: 0.006 },
    );
    P(
      bk,
      [
        [0.18, 0.048],
        [0.168, 0.058],
        [0.146, 0.056],
        [0.146, -0.014],
        [0.162, -0.022],
        [0.176, -0.012],
      ],
      0.056,
      { r: 0.006, b: 0.004 },
    );
    X(lt, 0.0045, 0.058, 0, 0.036, 0.162, 8);
    X(lt, 0.0045, 0.058, 0, -0.004, 0.162, 8);
    P(
      m,
      [
        [0.012, 0.04, 0.01],
        [-0.108, 0.04],
        [-0.142, 0.008],
        [-0.146, -0.042],
        [-0.13, -0.053],
        [-0.034, -0.047, 0.014],
        [0.0, -0.018, 0.014],
        [0.042, -0.004, 0.01],
        [0.046, 0.012, 0.012],
      ],
      0.06,
      { r: 0.008, b: 0.004 },
    );
    B(gm, 0.052, 0.004, 0.11, 0, 0.003, 0.09, 0.001);
    B(gm, 0.052, 0.003, 0.15, 0, 0.03, 0.075, 0.001);
    for (const [u, y] of [
      [0.11, 0.042],
      [0.075, 0.042],
      [0.03, 0.042],
      [-0.02, 0.024],
      [-0.075, 0.024],
    ])
      slot(0.022, y, u, u < 0.01 ? 0.03 : 0.0252, hole, 0.0065);
    for (const q of [-1, 1]) {
      K.put(gm, new T.SphereGeometry(1, 12, 8).scale(0.004, 0.007, 0.02), q * 0.03, -0.012, -0.004, -0.25);
      X(gm, 0.0085, 0.004, q * 0.03, -0.036, -0.112);
      X(hole, 0.004, 0.0045, q * 0.03, -0.036, -0.112);
      X(gm, 0.006, 0.004, q * 0.03, 0.012, -0.112);
    }
    sideRail(0.012, 0.14, 0.068, -0.03);
    sideRail(0.012, 0.14, 0.068, 0.03);
    rail(0.056, 0.15, -0.092);



    P(
      gm,
      [
        [0.128, -0.012],
        [0.124, -0.03],
        [0.088, -0.03],
        [0.08, -0.012],
      ],
      0.03,
      { r: 0.004 },
    );
    X(lt, 0.007, 0.034, 0, -0.022, 0.106);
    P(
      bk,
      [
        [0.122, -0.028],
        [0.117, -0.108],
        [0.11, -0.12],
        [0.09, -0.12],
        [0.086, -0.106],
        [0.088, -0.028],
      ],
      0.031,
      { r: 0.008, b: 0.011 },
    );
    for (let k = 0; k < 4; k++) B(gm, 0.0325, 0.003, 0.026, 0, -0.048 - k * 0.015, 0.103, 0.001);
    guard(0.042, -0.03, -0.018, -0.072);
    pistol(-0.062, -0.046, 0.098);
    P(
      bk,
      [
        [-0.036, -0.13],
        [-0.106, -0.13],
        [-0.112, -0.15],
        [-0.108, -0.156],
        [-0.046, -0.156],
      ],
      0.042,
      { r: 0.005, b: 0.005 },
    );
    { const { P, X } = mag, q0 = long ? 0.07 : 0, q1 = q0 * 0.23; P(an, [[-0.056, -0.14], [-0.1, -0.14], [-0.122 - q1, -0.236 - q0], [-0.078 - q1, -0.24 - q0]],
        0.026,
        { r: 0.003, b: 0.003 },
      );
      P(
        gm,
        [[-0.075 - q1, -0.236 - q0], [-0.126 - q1, -0.231 - q0], [-0.129 - q1, -0.244 - q0], [-0.076 - q1, -0.25 - q0]],
        0.032,
        { r: 0.003 },
      );
      for (const q of [-1, 1]) for (let k = 0; k < 3; k++) X(lt, 0.003, 0.002, q * 0.0132, -0.175 - k * 0.02, -0.083 - k * 0.0046, 8);
    }
    b.P(dull, [[-0.124, 0.046], [-0.13, 0.054, 0.003], [-0.152, 0.0535, 0.004], [-0.157, 0.044], [-0.155, 0.033], [-0.124, 0.034]], 0.042, { r: 0.002, b: 0.0035 });
    if (!lite) for (let k = 0; k < 4; k++) B(hole, 0.028, 0.0012, 0.0022, 0, 0.0538, -0.1335 - k * 0.005, 0.0004);
    b.PP(an, [[-0.126, 0.05, 0.004], [-0.154, 0.05, 0.006], [-0.162, 0.038, 0.004], [-0.156, 0.026], [-0.128, 0.028]], 0.008, 0.0238, { r: 0.003, b: 0.003 });
    b.pins(lt, [[-0.142, 0.039]], 0.0282, 0.0048, hole);
    for (const q of [-1, 1]) C(lt, 0.0055, -0.14, -0.18, 0.012, 0.0055, q * 0.016, 8);
    P(
      m,
      [
        [-0.166, 0.034],
        [-0.178, 0.044, 0.01],
        [-0.2, 0.044, 0.012],
        [-0.214, 0.0, 0.05],
        [-0.21, -0.13, 0.016],
        [-0.19, -0.142, 0.012],
        [-0.176, -0.128, 0.012],
        [-0.184, -0.06, 0.04],
        [-0.17, 0.0, 0.02],
      ],
      0.046,
      { r: 0.008, b: 0.01 },
    );
    P(
      bk,
      [
        [-0.196, 0.04],
        [-0.21, 0.036],
        [-0.219, -0.01, 0.04],
        [-0.216, -0.12],
        [-0.202, -0.132],
        [-0.206, -0.04, 0.04],
      ],
      0.036,
      { r: 0.006, b: 0.005 },
    );
    for (let k = 0; k < 12; k++) B(gm, 0.03, 0.003, 0.004, 0, 0.024 - k * 0.012, -0.2165 + Math.abs(k - 5) * 0.0004, 0.001);
    bolts(
      [
        [-0.193, -0.11],
        [-0.193, -0.126],
      ],
      0.0235,
      0.0035,
    );
    // cooling ports cut through to dark steel, a seam where the shell splits, screws, and a lever for the thumb
    for (let k = 0; k < 4; k++) b.PP(an, [[0.134 - k * 0.022, 0.0385], [0.123 - k * 0.022, 0.0385], [0.118 - k * 0.022, 0.0195], [0.129 - k * 0.022, 0.0195]], 0.0022, 0.0249, { r: 0.002, b: 0.0006 });
    b.BB(hole, 0.0012, 0.0012, 0.15, 0.0303, 0.0085, -0.06, 0.0003);
    b.PP(m, [[0.138, 0.0545], [-0.086, 0.0545], [-0.092, 0.05], [0.138, 0.05]], 0.003, 0.0195, { r: 0.0015, b: 0.001 });
    b.P(an, [[0.03, 0.036], [-0.03, 0.036], [-0.036, 0.02], [0.03, 0.02]], 0.004, { x: 0.0292, r: 0.004, b: 0.001 });
    b.R(lt, 0.006, -0.026, 0.026, 0.028, 0.026, 14);
    b.pins(lt, [[0.028, 0.004], [-0.064, 0.034], [-0.118, 0.006], [-0.126, -0.044], [-0.05, -0.03]], 0.0303, 0.0042, hole);
    b.P(lt, [[-0.046, 0.0], [-0.082, -0.002], [-0.086, -0.009], [-0.05, -0.0085]], 0.004, { x: -0.0318, r: 0.003, b: 0.001 });
    X(dull, 0.0066, 0.006, -0.0318, -0.0045, -0.05, 18);
    b.F(dull, ring(0, 0.022, 0.0172, 26), 0.186, 0.178, { r: 0.001, b: 0.001, holes: lite ? [] : [ring(0, 0.022, 0.0118, 20)] });
    mz = [0, 0.022, -0.29];
    lh = [0, -0.074, -0.104];
    rh = [0, -0.09, 0.072];
    hz = -0.42;
  }

  /* ---- 2: 769, walnut. Over-under barrels, vented rib with bead, rounded forend, metal receiver with a pin, thumb lever, swept stock with checkering. ---- */
  if (i === 2) {
    const m = paintOf('walnut', timber()),
      st = brushed('#7d8488', 1.9),
      ch = { ...m, c: m.c.clone().multiplyScalar(0.5), edge: 1 };
    {
      const { P, C, B, U } = mag; // barrels and forend swing open together
      for (const y of [0.036, 0.001]) {
        C(an, 0.0168, 0.055, 0.63, y, 0.0175, 0, 24);
        C(hole, 0.0125, 0.629, 0.631, y, 0.0125, 0, 20);
        C(st, 0.0174, 0.612, 0.624, y, 0.0174, 0, 24);
      }
      P(
        an,
        [
          [0.62, 0.03],
          [0.62, 0.008],
          [0.06, 0.008],
          [0.06, 0.03],
        ],
        0.012,
        { b: 0.001 },
      );
      for (let k = 0; k < 11; k++) B(an, 0.007, 0.009, 0.012, 0, 0.056, 0.59 - k * 0.05, 0.001);
      P(
        st,
        [
          [0.622, 0.0595],
          [0.622, 0.0635],
          [-0.01, 0.0645],
          [-0.01, 0.0595],
        ],
        0.0095,
        { r: 0.001, b: 0.001 },
      );
      mag.g.raw(glow('#ffe0a0', 0.7), new T.SphereGeometry(0.0036, 10, 8), 0, 0.079, -0.614);
      U(st, 0.0022, 0.014, 0, 0.071, 0.614, 0.0036);
      U(brass, 0.0015, 0.0025, 0, 0.0655, 0.3);
      P(
        m,
        [
          [0.365, 0.004, 0.01],
          [0.374, -0.014, 0.014],
          [0.345, -0.036, 0.03],
          [0.22, -0.046, 0.06],
          [0.074, -0.044],
          [0.074, 0.016],
          [0.2, 0.014],
          [0.34, 0.012],
        ],
        0.058,
        { r: 0.006, b: 0.017 },
      );
      for (const q of [-1, 1])
        P(
          ch,
          [
            [0.33, -0.004, 0.008],
            [0.18, -0.004, 0.008],
            [0.18, -0.018, 0.008],
            [0.33, -0.016, 0.008],
          ],
          0.002,
          { b: 0.0005, x: q * 0.0285 },
        );
    }
    P(
      st,
      [
        [0.076, 0.046],
        [0.03, 0.054, 0.02],
        [-0.02, 0.062],
        [-0.066, 0.06],
        [-0.112, 0.046],
        [-0.116, -0.03],
        [-0.06, -0.046],
        [0.066, -0.046],
        [0.076, -0.036],
      ],
      0.05,
      { r: 0.008, b: 0.009 },
    );
    P(
      gm,
      [
        [0.075, 0.024],
        [0.052, 0.024],
        [0.047, -0.0],
        [0.053, -0.044],
        [0.068, -0.044],
      ],
      0.054,
      { r: 0.006, b: 0.003 },
    );
    for (const q of [-1, 1]) {
      X(lt, 0.0095, 0.004, q * 0.0265, -0.018, 0.056);
      X(gm, 0.005, 0.0046, q * 0.0265, -0.018, 0.056);
      X(gm, 0.003, 0.003, q * 0.025, -0.034, 0.0);
    }
    P(
      m,
      [
        [-0.012, 0.03, 0.016],
        [-0.03, 0.046, 0.02],
        [-0.11, 0.042],
        [-0.12, -0.034],
        [-0.06, -0.04, 0.014],
        [-0.024, -0.022, 0.02],
        [-0.006, 0.004, 0.02],
      ],
      0.055,
      { r: 0.008, b: 0.006 },
    );
    P(
      gm,
      [
        [-0.02, 0.06],
        [-0.045, 0.067],
        [-0.075, 0.066],
        [-0.1, 0.058],
        [-0.1, 0.05],
        [-0.03, 0.054],
      ],
      0.016,
      { r: 0.004, b: 0.003 },
    );
    K.put(gm, rbox(0.011, 0.008, 0.05, 0.004), 0.007, 0.059, 0.096, -0.12, -0.3);
    K.put(gm, new T.SphereGeometry(1, 14, 10).scale(0.012, 0.007, 0.014), 0.015, 0.058, 0.122);
    P(
      gm,
      [
        [-0.115, 0.046],
        [-0.17, 0.03],
        [-0.17, 0.024],
        [-0.115, 0.036],
      ],
      0.018,
      { r: 0.003, b: 0.002 },
    );
    B(lt, 0.012, 0.007, 0.018, 0, 0.042, -0.142, 0.002, -0.28);
    P(
      m,
      [
        [-0.1, 0.05],
        [-0.15, 0.036, 0.03],
        [-0.205, 0.01, 0.03],
        [-0.25, 0.004, 0.03],
        [-0.44, -0.016],
        [-0.452, -0.03],
        [-0.444, -0.162],
        [-0.43, -0.168],
        [-0.3, -0.122, 0.05],
        [-0.232, -0.1, 0.02],
        [-0.212, -0.132, 0.018],
        [-0.184, -0.136, 0.016],
        [-0.164, -0.098, 0.03],
        [-0.14, -0.056, 0.03],
        [-0.1, -0.042],
      ],
      0.048,
      { r: 0.01, b: 0.016 },
    );
    for (const q of [-1, 1])
      P(
        ch,
        [
          [-0.15, -0.03, 0.01],
          [-0.19, -0.022, 0.01],
          [-0.215, -0.05, 0.02],
          [-0.205, -0.112, 0.012],
          [-0.186, -0.116, 0.012],
          [-0.172, -0.088, 0.02],
        ],
        0.003,
        { b: 0.001, x: q * 0.0232 },
      );
    P(
      bk,
      [
        [-0.442, -0.012],
        [-0.462, -0.02],
        [-0.46, -0.166],
        [-0.436, -0.17],
      ],
      0.047,
      { r: 0.008, b: 0.006 },
    );
    guard(-0.034, -0.118, -0.042, -0.094);
    // a border cut round the action, a plate held by three brass screws, a name plate let into the wood
    b.PP(st, [[0.044, 0.038, 0.008], [-0.012, 0.046, 0.01], [-0.022, 0.03, 0.01], [-0.004, -0.004, 0.014], [-0.03, -0.034, 0.01], [0.04, -0.036, 0.008]], 0.0024, 0.0252, { r: 0.004, b: 0.0011 });
    b.PP(hole, [[0.038, 0.031, 0.006], [-0.008, 0.038, 0.006], [-0.014, 0.03, 0.006], [0.004, 0.001, 0.01], [0.034, -0.002, 0.006]], 0.0006, 0.0264, { r: 0.004, b: 0.0002 });
    b.PP(st, [[0.0365, 0.0295, 0.005], [-0.007, 0.0362, 0.005], [-0.012, 0.0295, 0.005], [0.0048, 0.0025, 0.008], [0.0328, -0.0005, 0.005]], 0.001, 0.0265, { r: 0.004, b: 0.0004 });
    b.pins(brass, [[0.027, 0.0235], [0.024, 0.007], [0.0, 0.0285]], 0.0272, 0.0026, hole);
    b.pins(lt, [[0.03, -0.027], [-0.012, -0.03]], 0.0268, 0.0038, hole);
    if (!lite) for (let k = 0; k < 7; k++) B(hole, 0.018, 0.0012, 0.0014, 0, 0.06 + k * 0.0003, 0.012 - k * 0.0045, 0.0003);
    sy = 0.079;
    dot = -0.6;
    lm = 'under';
    mz = [0, 0.036, -0.64];
    lh = [0, -0.03, -0.25];
    rh = [0, -0.066, 0.182];
    hz = -0.52;
    az = -0.34;
  }

  /* ---- 3: SN-PR67, obsidian. Heavy plain barrel, one-piece stock, round action, raised bolt, box mag, big scope with two turrets. ---- */
  if (i === 3) {
    const m = paintOf('obsidian');
    C(gm, 0.0165, 0.1, 0.64, 0.042, 0.0205, 0, 24);
    C(gm, 0.0185, 0.62, 0.652, 0.042, 0.0185, 0, 24);
    C(hole, 0.008, 0.651, 0.653, 0.042);
    C(lt, 0.0212, 0.15, 0.156, 0.042, 0.0212, 0, 24);
    C(lt, 0.0216, 0.1, 0.106, 0.042, 0.0216, 0, 24);
    P(
      m,
      [
        [0.425, 0.012, 0.01],
        [0.415, 0.03, 0.01],
        [0.1, 0.032],
        [-0.1, 0.034],
        [-0.15, 0.026, 0.02],
        [-0.2, 0.0, 0.03],
        [-0.25, -0.002, 0.03],
        [-0.3, 0.014, 0.03],
        [-0.46, 0.016],
        [-0.472, 0.004],
        [-0.466, -0.13],
        [-0.45, -0.136],
        [-0.33, -0.1, 0.04],
        [-0.262, -0.092, 0.02],
        [-0.246, -0.14, 0.018],
        [-0.214, -0.15, 0.016],
        [-0.186, -0.118, 0.03],
        [-0.164, -0.07, 0.03],
        [-0.12, -0.054, 0.02],
        [0.09, -0.052],
        [0.24, -0.04, 0.06],
        [0.4, -0.026, 0.02],
        [0.428, -0.006, 0.014],
      ],
      0.06,
      { r: 0.008, b: 0.015 },
    );
    P(
      bk,
      [
        [-0.464, 0.02],
        [-0.486, 0.012],
        [-0.482, -0.13],
        [-0.456, -0.14],
      ],
      0.056,
      { r: 0.009, b: 0.006 },
    );
    P(
      gm,
      [
        [-0.105, 0.036],
        [-0.17, 0.016],
        [-0.17, 0.01],
        [-0.105, 0.028],
      ],
      0.026,
      { r: 0.004, b: 0.002 },
    );
    C(dull, 0.0228, -0.14, 0.1, 0.048, 0.0228, 0, 30);
    C(lt, 0.0205, -0.158, -0.14, 0.048, 0.0205, 0, 22);
    C(gm, 0.0175, -0.19, -0.158, 0.048, 0.0165, 0, 22);
    C(lt, 0.0125, -0.194, -0.19, 0.048, 0.0125, 0, 18);
    K.put(hole, rbox(0.024, 0.012, 0.072, 0.003), 0.012, 0.063, -0.0, 0, 0, -0.55);
    {
      const { C, L, put } = bolt,
        K = { put };
      C(lt, 0.012, -0.034, 0.034, 0.052, 0.012, 0.006, 14);
      L(lt, 0.0062, [0.014, 0.054, 0.15], [0.056, 0.094, 0.176], 0.0052);
      L(R.rubber, 0.0076, [0.053, 0.091, 0.174], [0.076, 0.113, 0.189], 0.0118, 16);
      bolt.g.L(dull, 0.0078, [0.05, 0.088, 0.1722], [0.0535, 0.0914, 0.1742], 16);
      K.put(R.rubber, new T.SphereGeometry(0.0118, 14, 8).scale(1, 0.5, 1), 0.076, 0.113, 0.189, 0.45, 0, -0.8);
    }
    P(
      gm,
      [
        [0.095, 0.062],
        [0.09, 0.072],
        [0.052, 0.072],
        [0.048, 0.062],
      ],
      0.03,
      { r: 0.002 },
    );
    P(
      gm,
      [
        [-0.028, 0.062],
        [-0.03, 0.072],
        [-0.13, 0.072],
        [-0.136, 0.058],
      ],
      0.03,
      { r: 0.002 },
    );
    rail(0.071, 0.095, 0.05, 0.028);
    rail(0.071, -0.028, -0.132, 0.028);
    const y = 0.13;
    if (!bare) {
    C(an, 0.0195, -0.09, 0.13, y, 0.0195, 0, 24);
    C(an, 0.037, 0.13, 0.2, y, 0.0195, 0, 28);
    C(an, 0.0385, 0.2, 0.238, y, 0.037, 0, 28);
    C(gm, 0.0395, 0.232, 0.24, y, 0.0395, 0, 28);
    C(an, 0.0265, -0.01, 0.052, y, 0.0265, 0, 24);
    C(an, 0.0195, -0.105, -0.09, y, 0.027, 0, 24);
    C(an, 0.0275, -0.16, -0.105, y, 0.031, 0, 28);
    C(gm, 0.0335, -0.118, -0.11, y, 0.0335, 0, 28);
    C(an, 0.0355, -0.195, -0.16, y, 0.0365, 0, 28);
    C(gm, 0.0372, -0.2, -0.192, y, 0.0372, 0, 28);
    for (let k = 0; k < 3; k++) C(gm, 0.0292, -0.126 - k * 0.009, -0.122 - k * 0.009, y, 0.0296, 0, 28);
    const gl = { ...an, c: hole.c.clone().set('#1c333e'), edge: 1 };
    C(gl, 0.031, 0.2395, 0.2412, y, 0.031, 0, 28);
    // the eye end: a soft cup, three machined steps down into the dark, then glass
    b.C(R.rubber, [[-0.196, 0.0325], [-0.196, 0.0378], [-0.21, 0.0385], [-0.2135, 0.037], [-0.2135, 0.0335], [-0.206, 0.0322], [-0.2, 0.0322]], y, 0, 34);
    if (!lite) for (const [u, r] of [[-0.2065, 0.0325], [-0.2045, 0.0305], [-0.2025, 0.0285]]) F(dull, ring(0, y, r, 32), u, u - 0.0014, { r: 0.0004, b: 0, holes: [ring(0, y, r - 0.0012, 32)] });
    C(gl, 0.0275, -0.2035, -0.2015, y, 0.0275, 0, 28);
    b.C(dull, [[0.226, 0.03], [0.226, 0.0392], [0.2295, 0.0392], [0.2295, 0.03]], y, 0, 34);
    b.C(dull, [[-0.189, 0.03], [-0.189, 0.0372], [-0.186, 0.0372], [-0.186, 0.03]], y, 0, 34);
    if (!lite) for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; b.B(R.rubber, 0.0036, 0.003, 0.02, Math.cos(a) * 0.0366, y + Math.sin(a) * 0.0366, -0.174, 0.0008, 0, a - 1.571); }
    if (!lite) for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; b.B(k % 3 ? gm : R.white, 0.0014, 0.012, 0.0014, Math.cos(a) * 0.0166, y + 0.044, 0.021 + Math.sin(a) * -0.0166, 0.0004); }
    U(an, 0.013, 0.018, 0, y + 0.032, 0.021);
    U(gm, 0.0165, 0.018, 0, y + 0.044, 0.021, 0.0165, 22);
    X(an, 0.013, 0.018, -0.032, y, 0.021);
    X(gm, 0.0165, 0.016, -0.043, y, 0.021, 22);
    X(lt, 0.008, 0.001, -0.0515, y, 0.021);
    for (const u of [0.075, -0.05]) {
      C(gm, 0.0245, u - 0.012, u + 0.012, y, 0.0245, 0, 22);
      B(gm, 0.056, 0.012, 0.02, 0, y, u, 0.003);
      P(
        gm,
        [
          [u + 0.012, y - 0.012],
          [u + 0.014, 0.078],
          [u - 0.014, 0.078],
          [u - 0.012, y - 0.012],
        ],
        0.034,
        { r: 0.002 },
      );
      for (const q of [-1, 1]) for (const e of [-0.005, 0.005]) U(lt, 0.0028, 0.015, q * 0.0245, y, u + e, 0.0028, 8);
      bolts([[u, 0.088]], 0.0185, 0.005);
    }
    }
    { const { P } = mag; if (long) { P(gm, [[0.094, -0.12], [0.088, -0.185], [-0.004, -0.191], [-0.002, -0.126]], 0.036, { r: 0.003, b: 0.004 }); P(gm, [[0.092, -0.181], [0.091, -0.193], [-0.008, -0.199], [-0.008, -0.186]], 0.04, { r: 0.003 }); } P( gm,
        [
          [0.098, -0.046],
          [0.092, -0.122],
          [0.0, -0.128],
          [0.004, -0.046],
        ],
        0.036,
        { r: 0.003, b: 0.004 },
      );
      P(
        gm,
        [
          [0.096, -0.118],
          [0.095, -0.13],
          [-0.004, -0.136],
          [-0.004, -0.123],
        ],
        0.04,
        { r: 0.003 },
      );
      for (const q of [-1, 1])
        P(
          an,
          [
            [0.084, -0.06],
            [0.08, -0.11],
            [0.014, -0.115],
            [0.017, -0.06],
          ],
          0.002,
          { r: 0.003, b: 0.0005, x: q * 0.0185 },
        );
    }
    guard(-0.012, -0.1, -0.05, -0.104);
    // a fluted barrel, a steel bed let into the stock, a catch on the left, a wound-up cheek rest
    if (!lite) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; b.B(hole, 0.0045, 0.0014, 0.26, Math.cos(a) * 0.0184, 0.042 + Math.sin(a) * 0.0184, 0.42, 0.0005, 0, a - 1.571); }
    b.PP(dull, [[0.1, 0.028], [-0.12, 0.031], [-0.12, 0.02], [0.02, 0.012, 0.01], [0.1, 0.012]], 0.004, 0.0292, { r: 0.004, b: 0.0015 });
    b.pins(lt, [[0.085, 0.02], [-0.1, 0.0255], [0.03, -0.034], [-0.13, -0.03]], 0.0312, 0.0048, hole);
    b.P(lt, [[-0.112, 0.056], [-0.142, 0.054], [-0.146, 0.046], [-0.114, 0.045]], 0.006, { x: -0.0245, r: 0.003, b: 0.0015 });
    X(gm, 0.006, 0.01, -0.0255, 0.0505, -0.12, 16);
    b.P(R.rubber, [[-0.27, 0.026, 0.01], [-0.43, 0.03, 0.01], [-0.43, 0.014], [-0.27, 0.01]], 0.05, { r: 0.004, b: 0.011 });
    for (const u of [-0.31, -0.39]) X(lt, 0.0055, 0.053, 0, 0.012, u, 14);
    sy = y;
    dot = 0.2;
    lm = 'under';
    mz = [0, 0.042, -0.665];
    lh = [0, -0.026, -0.27];
    rh = [0, -0.076, 0.206];
    hz = -0.54;
    az = -0.2;
  }

  /* ---- 4: Virtual Bucker, engraved gold. Railed handguard, six-chamber fluted drum between two plates, top strap with the sight, angular frame, stock hinge. ---- */
  if (i === 4) {
    const m = paintOf('gold', painted('#8a681a', lite)),
      y = 0.048;
    if (!lite) b.soot = [0.2, 0.5];
    C(m, 0.03, 0.34, 0.5, y, 0.03, 0, 26);
    C(gm, 0.034, 0.455, 0.5, y, 0.034, 0, 26);
    C(gm, 0.0355, 0.49, 0.502, y, 0.0355, 0, 26);
    C(hole, 0.0265, 0.501, 0.5035, y, 0.0265, 0, 24);
    for (const q of [-1, 1]) B(hole, 0.003, 0.01, 0.014, q * 0.0335, y, 0.472, 0.001);
    F(
      m,
      [
        [-0.022, 0.0],
        [0.022, 0.0],
        [0.038, 0.016],
        [0.038, 0.068],
        [0.024, 0.092],
        [-0.024, 0.092],
        [-0.038, 0.068],
        [-0.038, 0.016],
      ],
      0.11,
      0.36,
      { b: 0.004 },
    );
    rail(0.092, 0.355, 0.122, 0.03);
    for (let k = 0; k < 3; k++) slot(0.044, 0.06, 0.325 - k * 0.066, 0.0375, hole, 0.013);
    sideRail(0.03, 0.31, 0.2, -0.041);
    sideRail(0.03, 0.31, 0.2, 0.041);
    bolts(
      [
        [0.17, 0.03],
        [0.135, 0.03],
        [0.34, 0.03],
      ],
      0.039,
      0.005,
    );
    rail(-0.0, 0.34, 0.13, 0.026);
    P(
      bk,
      [
        [0.27, 0.0],
        [0.266, -0.014],
        [0.254, -0.03, 0.012],
        [0.252, -0.06, 0.014],
        [0.238, -0.115, 0.01],
        [0.2, -0.115, 0.01],
        [0.204, -0.06, 0.02],
        [0.21, -0.03, 0.012],
        [0.2, -0.012],
        [0.2, 0.0],
      ],
      0.036,
      { r: 0.006, b: 0.011 },
    );
    for (let k = 0; k < 4; k++) B(gm, 0.037, 0.0035, 0.03, 0, -0.045 - k * 0.016, 0.23 - k * 0.003, 0.001);
    P(
      gm,
      [
        [0.118, 0.092],
        [0.118, 0.125],
        [0.11, 0.13],
        [0.082, 0.13],
        [0.076, 0.122],
        [0.076, 0.09],
      ],
      0.044,
      { r: 0.004 },
    );
    bolts([[0.097, 0.112]], 0.0235, 0.006);
    const cy = -0.002,
      n9 = long ? 9 : 6, at9 = long ? 0.0605 : 0.0505, rc = long ? 0.0172 : 0.0195, R0 = long ? 0.0885 : 0.084,
      D = [];
    for (let k = 0; k < (lite ? 36 : 96); k++) {
      const a = (k / (lite ? 36 : 96)) * TAU,
        f = Math.max(0, Math.cos(n9 * a)),
        r = R0 - 0.0135 * Math.pow(f, 1.4);
      D.push([Math.cos(a) * r, cy + Math.sin(a) * r, 0.001]);
    }
    const chm = [];
    for (let k = 0; k < n9; k++) {
      const a = Math.PI / n9 + (k / n9) * TAU;
      chm.push(ring(Math.cos(a) * at9, cy + Math.sin(a) * at9, rc, lite ? 7 : 20));
    }
    {
      const { F, C } = mag; // the drum turns
      F(m, D, -0.078, 0.058, { b: 0.004, holes: chm });
      for (let k = 0; k < n9; k++) {
        const a = Math.PI / n9 + (k / n9) * TAU;
        C(k % 2 ? brass : lt, rc - 0.001, -0.052, 0.05, cy + Math.sin(a) * at9, rc - 0.001, Math.cos(a) * at9, 16);
        C(hole, 0.007, -0.053, -0.05, cy + Math.sin(a) * at9, 0.007, Math.cos(a) * at9, 10);
      }
    }
    C(m, 0.09, 0.058, 0.07, cy, 0.09, 0, 40);
    C(gm, 0.092, 0.062, 0.066, cy, 0.092, 0, 40);
    C(gm, 0.08, 0.07, 0.084, cy, 0.086, 0, 40);
    C(gm, 0.02, -0.092, -0.076, cy, 0.02, 0, 18);
    C(gm, 0.0125, -0.14, 0.1, 0.112, 0.0125, 0, 16);
    C(lt, 0.0142, -0.004, 0.004, 0.112, 0.0142, 0, 16);
    P(
      gm,
      [
        [0.08, 0.12],
        [0.08, 0.127],
        [-0.142, 0.127],
        [-0.142, 0.114],
      ],
      0.022,
      { r: 0.002 },
    );
    rail(0.126, 0.076, -0.142, 0.03);

    P(
      gm,
      [
        [0.09, -0.05],
        [0.09, -0.1, 0.01],
        [0.076, -0.112, 0.01],
        [-0.09, -0.112, 0.012],
        [-0.105, -0.1, 0.012],
        [-0.105, -0.03],
        [-0.088, -0.03],
        [-0.088, -0.09],
        [0.074, -0.094],
        [0.074, -0.05],
      ],
      0.034,
      { r: 0.003, b: 0.004 },
    );
    P(
      m,
      [
        [-0.086, 0.1],
        [-0.13, 0.104],
        [-0.17, 0.088, 0.012],
        [-0.262, 0.024, 0.012],
        [-0.268, -0.032],
        [-0.215, -0.046],
        [-0.094, -0.05],
        [-0.086, -0.03],
      ],
      0.052,
      { r: 0.007, b: 0.006 },
    );
    P(
      gm,
      [
        [-0.082, 0.058, 0.006],
        [-0.112, 0.046, 0.01],
        [-0.114, -0.02, 0.01],
        [-0.082, -0.044, 0.006],
      ],
      0.066,
      { r: 0.004, b: 0.004 },
    );
    P(
      m,
      [
        [-0.12, 0.078, 0.006],
        [-0.165, 0.066],
        [-0.205, 0.02, 0.01],
        [-0.196, 0.002],
        [-0.12, -0.01, 0.006],
      ],
      0.056,
      { r: 0.006, b: 0.003 },
    );
    bolts(
      [
        [-0.098, 0.032],
        [-0.098, -0.014],
      ],
      0.0338,
      0.006,
    );
    bolts(
      [
        [-0.13, 0.066],
        [-0.186, 0.012],
        [-0.23, 0.022],
        [-0.13, 0.002],
        [-0.245, -0.016],
      ],
      0.0285,
      0.0042,
    );
    P(
      gm,
      [
        [-0.115, 0.098],
        [-0.125, 0.118],
        [-0.15, 0.118],
        [-0.158, 0.098],
      ],
      0.044,
      { r: 0.004 },
    );
    P(
      bk,
      [
        [-0.165, 0.088],
        [-0.178, 0.102, 0.008],
        [-0.194, 0.1, 0.008],
        [-0.206, 0.072],
        [-0.24, 0.046],
        [-0.24, 0.036],
        [-0.17, 0.078],
      ],
      0.022,
      { r: 0.004, b: 0.003 },
    );
    for (let k = 0; k < 3; k++) B(gm, 0.02, 0.003, 0.004, 0, 0.1 - k * 0.007, -0.188 - k * 0.005, 0.001, 0.7);
    for (const q of [-1, 1]) {
      X(gm, 0.009, 0.005, q * 0.029, -0.012, -0.17);
      L(gm, 0.0045, [q * 0.031, -0.012, 0.17], [q * 0.031, -0.026, 0.194]);
    }
    guard(-0.106, -0.19, -0.044, -0.102);
    pistol(-0.214, -0.042, 0.115);
    P(
      gm,
      [
        [-0.258, 0.028],
        [-0.29, 0.028],
        [-0.29, -0.036],
        [-0.258, -0.036],
      ],
      0.05,
      { r: 0.004 },
    );
    for (const yy of [0.018, -0.004, -0.026]) U(lt, 0.0085, 0.018, -0.028, yy, -0.276, 0.0085, 12);
    U(gm, 0.004, 0.072, -0.028, -0.004, -0.276, 0.004, 8);
    stock(m, -0.288, -0.002, 0.028);
    // steel where hands and drum rub it: a worn hoop round the drum, a hinge strap, seams, big slotted screws
    b.C(dull, [[0.0545, 0.07], [0.0545, 0.0905], [0.0625, 0.093], [0.066, 0.093], [0.069, 0.088], [0.069, 0.07]], cy, 0, 44);
    b.PP(dull, [[-0.09, 0.094], [-0.126, 0.097], [-0.166, 0.08, 0.01], [-0.21, 0.047], [-0.205, 0.04], [-0.162, 0.071, 0.01], [-0.126, 0.086], [-0.09, 0.084]], 0.0024, 0.0262, { r: 0.002, b: 0.001 });
    b.pins(lt, [[-0.15, 0.046], [-0.206, -0.022]], 0.0292, 0.0062, hole);
    b.pins(lt, [[0.325, 0.008], [0.225, 0.075], [0.135, 0.075]], 0.0395, 0.0042, hole);
    P(dull, [[-0.128, 0.1185], [-0.133, 0.1235, 0.002], [-0.143, 0.1235, 0.002], [-0.148, 0.1185]], 0.022, { r: 0.0015, b: 0.0012 });
    for (const u of [0.352, 0.118]) F(dull, [[-0.0225, -0.0006], [0.0225, -0.0006], [0.0386, 0.0157], [0.0386, 0.0683], [0.0243, 0.0926], [-0.0243, 0.0926], [-0.0386, 0.0683], [-0.0386, 0.0157]], u - 0.005, u + 0.005, { b: 0.0012 });
    mz = [0, y, -0.51];
    lh = [0, -0.066, -0.226];
    rh = [0, -0.092, 0.222];
    hz = -0.58;
    az = -0.36;
  }

  const g = new T.Group(),
    m = new T.Group();
  g.add(b.build());
  m.add(mag.g.build());
  const bo = new T.Group();
  bo.add(bolt.g.build());
  g.add(m, bo);
  Object.assign(g.userData, { sy, mz, lh, rh, lm, hz, az, dot, mag: m, bolt: bo });
  return g;
}

export { arm } from './hands';
