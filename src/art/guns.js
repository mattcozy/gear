// The five guns, modelled from Matt's sketches. Side outlines are traced as [u, y] points, where u is metres toward the muzzle.
import { T, glow, rbox, Batch, paint, cloth } from './materials.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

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
/** a flat sample of a camo for the menus */
export function camoPicture(k) {
  const m = CAMO(k),
    c = document.createElement('canvas');
  c.width = 132;
  c.height = 48;
  const x = c.getContext('2d');
  x.drawImage(m.map.image, 0, 0, m.map.image.width, m.map.image.height, 0, 0, 132, 132);
  if (m.emissiveMap) {
    x.globalCompositeOperation = 'lighter';
    x.drawImage(m.emissiveMap.image, 0, 0, 132, 132);
  }
  return c.toDataURL();
}
export function CAMO(k) {
  if (CAMOS[k]) return CAMOS[k];
  let m = EARNED[k.split('-')[0]] && earned(k);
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
  if (k === 'obsidian')
    m = paint(
      (x, w, h) =>
        pixels(x, w, h, (u, v) => {
          const a = Math.abs(Math.sin(Math.PI * (2 * v + 2 * warp(u, v)) * 1.0)),
            b = Math.abs(Math.sin(Math.PI * (3 * u + 3 * warp(v, u)))),
            e = Math.max(Math.pow(1 - a, 9), Math.pow(1 - b, 12) * 0.7);
          return mix([14, 12, 19], [112, 78, 168], Math.min(1, e) * 0.6);
        }),
      N,
      N,
      { roughness: 0.16, metalness: 0.1, envMapIntensity: 0.6 },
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

const FL = {};
const flat = (c, r, m = 0) => FL[c + r + m] || (FL[c + r + m] = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: 0.8 }));

/* ---------- modelling kit ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z),
  Y = V(0, 1, 0);
// corners get rounded by r (or by a point's own third number)
function outline(pts, r, S = T.Shape) {
  const s = new S(),
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      a = pts[(i + n - 1) % n],
      c = pts[(i + 1) % n],
      la = Math.hypot(a[0] - p[0], a[1] - p[1]),
      lc = Math.hypot(c[0] - p[0], c[1] - p[1]),
      q = Math.min(p[2] ?? r, la * 0.48, lc * 0.48),
      A = [p[0] + ((a[0] - p[0]) * q) / la, p[1] + ((a[1] - p[1]) * q) / la],
      C = [p[0] + ((c[0] - p[0]) * q) / lc, p[1] + ((c[1] - p[1]) * q) / lc];
    s[i ? 'lineTo' : 'moveTo'](A[0], A[1]);
    s.quadraticCurveTo(p[0], p[1], C[0], C[1]);
  }
  s.closePath();
  return s;
}
export function kit() {
  const b = new Batch();
  // wrap textures straight onto the surface so a camo runs evenly over flat, round and curved parts alike
  const put = (m, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
    const p = g.attributes.position,
      n = g.attributes.normal,
      k = m.userData.camo ? 3.4 : 5,
      uv = new Float32Array(p.count * 2);
    for (let t = 0; t < p.count; t += 3) {
      let nx = 0,
        ny = 0,
        nz = 0;
      for (let j = 0; j < 3; j++) {
        nx += n.getX(t + j);
        ny += n.getY(t + j);
        nz += n.getZ(t + j);
      }
      nx = Math.abs(nx);
      ny = Math.abs(ny);
      nz = Math.abs(nz);
      for (let j = t; j < t + 3; j++) {
        const X = p.getX(j),
          Yy = p.getY(j),
          Z = p.getZ(j);
        uv[j * 2] = (nz > nx && nz > ny ? X : Z) * k;
        uv[j * 2 + 1] = (nz > nx && nz > ny ? Yy : Yy - Math.abs(X)) * k;
      }
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    b.add(m, g);
  };
  const ex = (sh, d, bv, seg) => {
    bv = Math.min(bv, d * 0.45);
    return toCreasedNormals(
      new T.ExtrudeGeometry(sh, {
        depth: d - bv * 2,
        bevelEnabled: bv > 0,
        bevelThickness: bv,
        bevelSize: bv,
        bevelOffset: -bv,
        bevelSegments: seg,
        curveSegments: 3,
      }).translate(0, 0, -d / 2 + bv),
      0.75,
    );
  };
  const K = {
    b,
    put,
    P: (m, pts, w, o = {}) => {
      const s = outline(pts, o.r ?? 0.005);
      for (const h of o.holes || []) s.holes.push(outline(h, o.hr ?? 0.006, T.Path));
      put(m, ex(s, w, o.b ?? 0.004, o.b > 0.008 ? 3 : 1).rotateY(Math.PI / 2), o.x || 0);
    }, // side outline, w wide
    F: (m, pts, u0, u1, o = {}) => {
      const s = outline(pts, o.r ?? 0.004);
      for (const h of o.holes || []) s.holes.push(h);
      put(m, ex(s, Math.abs(u1 - u0), o.b ?? 0.002, 1), 0, 0, -(u0 + u1) / 2);
    }, // front outline, run along the barrel
    B: (m, w, h, l, x, y, u, r = 0.003, rx = 0, rz = 0) => put(m, rbox(w, h, l, r, 1), x, y, -u, rx, 0, rz),
    C: (m, r1, u0, u1, y, r0 = r1, x = 0, n = 20) => put(m, new T.CylinderGeometry(r1, r0, Math.abs(u1 - u0), n), x, y, -(u0 + u1) / 2, -Math.PI / 2), // tube, r1 at the muzzle end
    X: (m, r, l, x, y, u, n = 14) => put(m, new T.CylinderGeometry(r, r, l, n), x, y, -u, 0, 0, Math.PI / 2), // pin across the gun
    U: (m, r, l, x, y, u, r0 = r, n = 16) => put(m, new T.CylinderGeometry(r, r0, l, n), x, y, -u), // upright post
    L: (m, r, a, c, r2 = r, n = 9) => {
      const A = V(...a),
        D = V(...c).sub(A),
        l = D.length();
      const g = r2 === r ? new T.CapsuleGeometry(r, l, 3, n) : new T.CylinderGeometry(r2, r, l, n);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, D.clone().normalize()));
      put(m, g, A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2);
    },
  };
  return K;
}

/** `camo` swaps the painted parts; each gun has its own by default */
export function sketchGun(i, camo) {
  const K = kit(),
    { b, P, F, B, C, X, U, L } = K,
    gm = flat('#3b3f43', 0.46, 0.45),
    lt = flat('#8b9095', 0.36, 0.5),
    bk = flat('#232528', 0.62),
    an = flat('#2c2f33', 0.4, 0.25),
    hole = flat('#070708', 0.9),
    brass = flat('#b8923f', 0.34, 0.55);
  let sy = 0.1,
    mz,
    lh,
    rh,
    lm = 'grip',
    hz = -0.44,
    az = -0.3,
    dot = -0.04;
  const rail = (y, u0, u1, w = 0.026, x = 0) => {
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
    B(gm, 0.007, 0.026, u0 - u1, x, y, (u0 + u1) / 2, 0.002);
    for (let k = 0; k < n; k++) B(gm, 0.011, 0.024, 0.008, x, y, u0 - 0.0075 - (k * (u0 - u1)) / n, 0.0015);
  };
  const slot = (l, y, u, x, m = hole, h = 0.007) => {
    for (const q of [-1, 1]) B(m, 0.003, h, l, q * x, y, u, 0.0014);
  };
  const bolts = (L2, x, r = 0.0045, m = lt) => {
    for (const [u, y] of L2) {
      X(m, r, x * 2, 0, y, u, 8);
      X(hole, r * 0.45, x * 2 + 0.0006, 0, y, u, 6);
    }
  };
  // hooded reflex sight on a clamp mount
  const reflex = (y, u) => {
    B(gm, 0.034, 0.012, 0.066, 0, y + 0.006, u, 0.002);
    bolts(
      [
        [u + 0.018, y + 0.006],
        [u - 0.018, y + 0.006],
      ],
      0.0185,
      0.0042,
    );
    P(
      bk,
      [
        [u + 0.03, y + 0.012],
        [u + 0.03, y + 0.03],
        [u + 0.006, y + 0.032],
        [u - 0.016, y + 0.027],
        [u - 0.034, y + 0.026],
        [u - 0.034, y + 0.012],
      ],
      0.046,
      { r: 0.004 },
    );
    const c = y + 0.046,
      hw = 0.027,
      hh = 0.026;
    F(
      bk,
      [
        [-hw, c - hh],
        [hw, c - hh],
        [hw - 0.001, c + hh * 0.35, 0.008],
        [hw - 0.009, c + hh, 0.008],
        [-hw + 0.009, c + hh, 0.008],
        [-hw + 0.001, c + hh * 0.35, 0.008],
      ],
      u - 0.004,
      u + 0.03,
      {
        b: 0.002,
        holes: [
          outline(
            [
              [-hw + 0.0055, c - hh + 0.008],
              [hw - 0.0055, c - hh + 0.008],
              [hw - 0.0065, c + hh * 0.3, 0.006],
              [hw - 0.013, c + hh - 0.0055, 0.006],
              [-hw + 0.013, c + hh - 0.0055, 0.006],
              [-hw + 0.0065, c + hh * 0.3, 0.006],
            ],
            0.004,
            T.Path,
          ),
        ],
      },
    );
    X(an, 0.006, 0.008, 0.0265, y + 0.022, u - 0.006);
    X(an, 0.0055, 0.007, -0.0265, y + 0.022, u + 0.004);
    b.add(glow('#ff3a22', 7), new T.SphereGeometry(0.0017, 8, 8), 0, c, -(u + 0.012));
    sy = c;
    dot = -(u + 0.012);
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
  const mag = kit(),
    bolt = kit(); // parts that move
  if (i === 0) {
    const m = CAMO(camo || 'silver');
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
    front(0.053, 0.38);
    // a lit bead on the front post, so the sights read against dark steel
    b.add(glow('#ffb23a', 2.6), new T.SphereGeometry(0.0017, 8, 8), 0, 0.0932, -0.3805);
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
    rear(0.05, -0.118, 0.03);
    {
      const P = mag.P;
      const c = (t) => [0.07 + 0.082 * t * t, -0.03 - 0.2 * t],
        nr = (t) => {
          const du = 0.164 * t,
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
    mz = [0, 0.012, -0.62];
    lh = [0, -0.092, -0.262];
    rh = [0, -0.086, 0.098];
    hz = -0.46;
  }

  /* ---- 1: Sonic Ripper, red. Stepped shell, slotted muzzle, side rail, folding grip, mag through the grip, tall ridged butt pulled right in. ---- */
  if (i === 1) {
    const m = CAMO(camo || 'red');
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
    front(0.066, 0.125, 0.5);
    rear(0.066, -0.082, 0.022);
    reflex(0.07, 0.012);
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
    {
      const { P, X } = mag;
      P(
        an,
        [
          [-0.056, -0.14],
          [-0.1, -0.14],
          [-0.122, -0.236],
          [-0.078, -0.24],
        ],
        0.026,
        { r: 0.003, b: 0.003 },
      );
      P(
        gm,
        [
          [-0.075, -0.236],
          [-0.126, -0.231],
          [-0.129, -0.244],
          [-0.076, -0.25],
        ],
        0.032,
        { r: 0.003 },
      );
      for (const q of [-1, 1]) for (let k = 0; k < 3; k++) X(lt, 0.003, 0.002, q * 0.0132, -0.175 - k * 0.02, -0.083 - k * 0.0046, 8);
    }
    B(bk, 0.05, 0.022, 0.02, 0, 0.044, -0.146, 0.003);
    for (const q of [-1, 1]) B(bk, 0.012, 0.03, 0.018, q * 0.026, 0.042, -0.15, 0.003);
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
    mz = [0, 0.022, -0.29];
    lh = [0, -0.074, -0.104];
    rh = [0, -0.09, 0.072];
    hz = -0.42;
  }

  /* ---- 2: 769, walnut. Over-under barrels, vented rib with bead, rounded forend, metal receiver with a pin, thumb lever, swept stock with checkering. ---- */
  if (i === 2) {
    const m = CAMO(camo || 'walnut'),
      st = flat('#5d636a', 0.32, 0.5),
      ch = flat('#3a2013', 0.8);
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
      mag.b.add(glow('#ffe0a0', 0.7), new T.SphereGeometry(0.0034, 8, 8), 0, 0.067, -0.614);
      U(brass, 0.002, 0.005, 0, 0.064, 0.614);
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
    sy = 0.077;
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
    const m = CAMO(camo || 'obsidian');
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
    C(gm, 0.0225, -0.14, 0.1, 0.048, 0.0225, 0, 24);
    C(lt, 0.0205, -0.158, -0.14, 0.048, 0.0205, 0, 22);
    C(gm, 0.0175, -0.19, -0.158, 0.048, 0.0165, 0, 22);
    C(lt, 0.0125, -0.194, -0.19, 0.048, 0.0125, 0, 18);
    K.put(hole, rbox(0.024, 0.012, 0.072, 0.003), 0.012, 0.063, -0.0, 0, 0, -0.55);
    {
      const { C, L, put } = bolt,
        K = { put };
      C(lt, 0.012, -0.034, 0.034, 0.052, 0.012, 0.006, 14);
      L(lt, 0.0062, [0.014, 0.054, 0.15], [0.056, 0.094, 0.176], 0.0052);
      L(lt, 0.0088, [0.053, 0.091, 0.174], [0.076, 0.113, 0.189], 0.0128, 14);
      K.put(lt, new T.SphereGeometry(0.0128, 14, 8).scale(1, 0.5, 1), 0.076, 0.113, 0.189, 0.45, 0, -0.8);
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
    const gl = flat('#24414c', 0.08);
    C(gl, 0.031, 0.2395, 0.2412, y, 0.031, 0, 28);
    C(hole, 0.031, -0.2012, -0.199, y, 0.031, 0, 28);
    C(gl, 0.0265, -0.2022, -0.2, y, 0.0265, 0, 28);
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
    {
      const { P } = mag;
      P(
        gm,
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
    const m = CAMO(camo || 'gold'),
      y = 0.048;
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
      R0 = 0.084,
      D = [];
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * TAU,
        f = Math.max(0, Math.cos(6 * a)),
        r = R0 - 0.0135 * Math.pow(f, 1.4);
      D.push([Math.cos(a) * r, cy + Math.sin(a) * r, 0.001]);
    }
    const chm = [];
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k / 6) * TAU,
        h = new T.Path();
      h.absarc(Math.cos(a) * 0.0505, cy + Math.sin(a) * 0.0505, 0.0195, 0, TAU);
      chm.push(h);
    }
    {
      const { F, C } = mag; // the drum turns
      F(m, D, -0.078, 0.058, { b: 0.004, holes: chm });
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k / 6) * TAU;
        C(k % 2 ? brass : lt, 0.0185, -0.052, 0.05, cy + Math.sin(a) * 0.0505, 0.0185, Math.cos(a) * 0.0505, 16);
        C(hole, 0.007, -0.053, -0.05, cy + Math.sin(a) * 0.0505, 0.007, Math.cos(a) * 0.0505, 10);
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
    reflex(0.136, -0.03);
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
    mz = [0, y, -0.51];
    lh = [0, -0.066, -0.226];
    rh = [0, -0.092, 0.222];
    hz = -0.58;
    az = -0.36;
  }

  const g = new T.Group(),
    m = new T.Group();
  b.build(g);
  if (mag.b.m.size) mag.b.build(m);
  const bo = new T.Group();
  if (bolt.b.m.size) bolt.b.build(bo);
  g.add(m, bo);
  Object.assign(g.userData, { sy, mz, lh, rh, lm, hz, az, dot, mag: m, bolt: bo });
  return g;
}

/* ---------- gloved hands, cuffs and sleeves, the same pair on every gun ---------- */
/** side: 1 for the right arm, -1 for the left. They are separate so the left hand can go for the magazine. */
export function arm(u, tint, side) {
  const K = kit(),
    { L, put, b } = K,
    gl = flat('#3a3c3f', 0.85),
    pad = flat('#212325', 0.7),
    sl = cloth('#66685a'),
    tn = flat(tint, 0.8),
    up = V(0, 1, 0);
  const sleeve = (a, e, side) => {
    const A = V(...a),
      E = V(...e),
      d = E.clone().sub(A),
      l = d.length(),
      q = new T.Quaternion().setFromUnitVectors(up, d.normalize()),
      R = (g, m, t) => {
        g.applyQuaternion(q);
        put(m, g, A.x + d.x * t, A.y + d.y * t, A.z + d.z * t);
      };
    R(new T.CylinderGeometry(0.031, 0.027, 0.09, 14), gl, 0.03);
    R(new T.CylinderGeometry(0.0335, 0.0325, 0.02, 16), tn, 0.03);
    R(rbox(0.03, 0.017, 0.012, 0.003).translate(side * -0.012, 0, -0.031), pad, 0.03);
    const pr = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      pr.push(new T.Vector2(0.037 + t * 0.034 + Math.sin(k * 1.9) * 0.0028 + (k === 0 ? -0.006 : 0), t * (l - 0.045)));
    }
    R(new T.LatheGeometry(pr, 16), sl, 0.045);
  };
  const H = (c, s) => (x, y, z) => [c[0] + x * s, c[1] + y, c[2] + z];
  // hand wrapped round an upright grip. s = 1 for the right hand, -1 for the left
  const grip = (c, s, lean) => {
    const p = H(c, s),
      k = (y) => -y * lean;
    put(gl, rbox(0.03, 0.082, 0.062, 0.013), ...p(0.029, 0.004, 0.012 + k(0.004)), 0, 0, 0);
    put(gl, rbox(0.052, 0.044, 0.036, 0.015), ...p(0.014, 0.032, 0.036 + k(0.03)));
    put(pad, rbox(0.006, 0.04, 0.036, 0.003), ...p(0.045, 0.012, 0.012));
    for (let f = 0; f < 4; f++) {
      const y = 0.031 - f * 0.0205,
        z = k(y),
        r = 0.0108 - (f === 3 ? 0.0014 : 0);
      L(gl, r, p(0.032, y, -0.016 + z), p(0.018, y, -0.036 + z));
      L(gl, r, p(0.018, y, -0.036 + z), p(-0.013, y - 0.001, -0.035 + z));
      L(gl, r, p(-0.013, y - 0.001, -0.035 + z), p(-0.027, y - 0.002, -0.014 + z));
      put(pad, rbox(0.018, 0.015, 0.008, 0.003), ...p(0.004, y, -0.0445 + z));
    }
    L(gl, 0.0125, p(0.01, 0.044, 0.034), p(-0.02, 0.046, 0.012));
    L(gl, 0.0112, p(-0.02, 0.046, 0.012), p(-0.03, 0.042, -0.014));
    return p(0.024, -0.004, 0.05);
  };
  const wrist = (c, s) => {
    const p = H(c, s);
    put(gl, rbox(0.026, 0.104, 0.07, 0.012), ...p(0.036, 0.022, 0.012), -0.25);
    put(gl, rbox(0.03, 0.05, 0.06, 0.014), ...p(0.03, 0.062, 0.012));
    put(pad, rbox(0.006, 0.044, 0.036, 0.003), ...p(0.05, 0.03, 0.014), -0.25);
    for (let f = 0; f < 4; f++) {
      const y = 0.024 - f * 0.021,
        z = -y * -0.45 - 0.012,
        r = 0.0116 - (f === 3 ? 0.0014 : 0);
      L(gl, r, p(0.04, y, -0.014 + z), p(0.024, y, -0.036 + z));
      L(gl, r, p(0.024, y, -0.036 + z), p(-0.022, y - 0.001, -0.036 + z));
      L(gl, r, p(-0.022, y - 0.001, -0.036 + z), p(-0.036, y - 0.002, -0.006 + z));
      put(pad, rbox(0.024, 0.016, 0.008, 0.003), ...p(0.002, y, -0.0465 + z));
    }
    L(gl, 0.0145, p(0.034, 0.078, 0.02), p(0.006, 0.094, -0.004));
    L(gl, 0.0132, p(0.006, 0.094, -0.004), p(-0.03, 0.078, -0.026));
    return p(0.036, 0.012, 0.056);
  };
  // hand under a forend: palm below, fingers up the far side, thumb along the near side
  const under = (c, s) => {
    const p = H(c, s);
    put(gl, rbox(0.066, 0.03, 0.088, 0.014), ...p(0, -0.03, 0.006));
    put(gl, rbox(0.032, 0.04, 0.06, 0.014), ...p(0.026, -0.02, 0.024));
    for (let f = 0; f < 4; f++) {
      const z = -0.034 + f * 0.0205;
      L(gl, 0.0108, p(-0.012, -0.034, z), p(-0.034, -0.018, z - 0.003));
      L(gl, 0.0106, p(-0.034, -0.018, z - 0.003), p(-0.036, 0.008, z - 0.005));
      L(gl, 0.0098, p(-0.036, 0.008, z - 0.005), p(-0.031, 0.022, z - 0.006));
    }
    L(gl, 0.013, p(0.032, -0.018, 0.022), p(0.039, 0.004, -0.004));
    L(gl, 0.0115, p(0.039, 0.004, -0.004), p(0.036, 0.024, -0.026));
    return p(0.022, -0.038, 0.05);
  };
  const right = side > 0;
  // `rm` is for guns whose right hand differs from the usual partner of `lm`
  const rm = u.rm ?? (u.lm === 'under' ? 'wrist' : 'grip'),
    w = right ? (rm === 'wrist' ? wrist(u.rh, 1) : grip(u.rh, 1, -0.28)) : u.lm === 'under' ? under(u.lh, -1) : grip(u.lh, -1, 0);
  sleeve(w, right ? [w[0] + 0.15, w[1] - 0.19, w[2] + 0.34] : [w[0] - 0.36, w[1] - 0.27, w[2] + 0.32], side);
  const o = new T.Group();
  b.build(o, false);
  return o;
}
