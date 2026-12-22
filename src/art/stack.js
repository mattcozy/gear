// What The Stack looks like. Carried over from Gunfight.
import { T, Q, metal, poly, skin, paint, uvBox, Batch, rng, earth } from './materials.js';
import { at, cyl, sky, sun, sign, container, CW, CL, CH, fences, crate } from './pieces.js';
import { STACK_MAP } from '../sim/layouts.js';
const PI = Math.PI,
  { solids: STACK, HX, HZ, G0, G1, GX, DK, AX, AZ, BX, BZ, CZ, MID } = STACK_MAP;
// worn dirt loops, traced from the sketch
const LOOPS = [
  [
    [-24, 0.7],
    [-19, 0.7],
    [-16.6, -0.6],
    [-13.2, -3.6],
    [-8.6, -4.6],
    [-4.8, -5.6],
    [-1, -9],
    [0, -13],
  ],
  [
    [-19, 0.7],
    [-16.4, 2.6],
    [-13, 4],
    [-8, 2.6],
    [-6.6, -0.4],
    [-8.4, -3.4],
    [-11.6, -3],
    [-13, 0.2],
    [-11.8, 2.8],
    [-7.6, 3],
    [-3.6, 5.2],
    [-1, 9],
    [0, 13],
  ],
  [
    [-16, 3.6],
    [-13, 6.4],
    [-10.4, 8.4],
    [-7, 8],
    [-6.4, 5.6],
    [-8.6, 3.8],
    [-12, 4.4],
    [-13.4, 6.4],
  ],
];
export function stack(s) {
  const b = new Batch(),
    r = rng(57),
    up = { t: 0 };
  sky(s, '#b4bfc4', '#aeb6b4', 0.011);
  const grass = earth('grass'),
    con = earth('concrete'),
    bun = earth('bunker'),
    wood = skin('#a5865a', 0.9),
    wood2 = skin('#6a5137', 0.92),
    tin = metal('#7d8276', 0.55),
    steel = metal('#6b7275', 0.5),
    red = metal('#7c3a2b', 0.4),
    grn = metal('#4c5b4a', 0.35),
    tan = metal('#8a7a5a', 0.4),
    dark = metal('#2c2f2e', 0.4),
    rub = poly('#191a1a', 0.92);
  b.add(grass, uvBox(150, 0.1, 150, 0.22), 0, -0.05, 0);
  // tracks: soft-edged ribbons with two ruts
  const tr = paint(
    (x, w, h) => {
      const im = x.createImageData(w, h),
        q = rng(4);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const u = i / (w - 1),
            e = Math.min(u, 1 - u) * 2,
            rut = Math.exp(-(((Math.abs(u - 0.5) - 0.2) / 0.07) ** 2)),
            n = q(),
            k = (j * w + i) * 4;
          const v = 1 - rut * 0.3 + (n - 0.5) * 0.22;
          im.data[k] = 146 * v;
          im.data[k + 1] = 121 * v;
          im.data[k + 2] = 86 * v;
          im.data[k + 3] = 255 * Math.min(1, Math.max(0, (e * 1.9 - 0.12) * (0.75 + n * 0.5))) * 0.92;
        }
      x.putImageData(im, 0, 0);
    },
    64,
    256,
    { transparent: true, depthWrite: false, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -2 },
  );
  tr.map.wrapT = T.RepeatWrapping;
  LOOPS.flatMap((p) => [p, p.map(([x, z]) => [-x, z])]).forEach((p, li) => {
    const c = new T.CatmullRomCurve3(p.map(([x, z]) => new T.Vector3(x, 0, z))),
      n = 70,
      pos = [],
      uv = [],
      ix = [],
      L = c.getLength();
    for (let i = 0; i <= n; i++) {
      const a = c.getPointAt(i / n),
        t = c.getTangentAt(i / n),
        W = 0.95 + Math.sin(i * 0.7 + li) * 0.12;
      for (const q of [-1, 1]) {
        pos.push(a.x - t.z * W * q, 0.008 + li * 0.0012, a.z + t.x * W * q);
        uv.push(q < 0 ? 0 : 1, ((i / n) * L) / 4);
      }
      if (i < n) {
        const k = i * 2;
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    tr.side = T.DoubleSide;
    b.add(tr, g);
  });
  const lit = (g) => {
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0.15, 0.98, 0.1);
    return g;
  }; // cards take light from above, so they match the ground
  // grass tufts and leaves are painted cards, so nothing reads as plastic lumps
  const blades = paint(
    (x, w, h) => {
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const X = w * (0.12 + r() * 0.76),
          H = h * (0.3 + r() * 0.65) * (1 - Math.abs(X / w - 0.5) * 0.9),
          l = (r() - 0.5) * w * 0.34;
        x.strokeStyle = ['#8b8d5e', '#9a9869', '#757a4c', '#b0a577'][i % 4];
        x.lineWidth = 1 + r() * 1.5;
        x.beginPath();
        x.moveTo(X, h);
        x.quadraticCurveTo(X + l * 0.2, h - H * 0.6, X + l, h - H);
        x.stroke();
      }
    },
    192,
    128,
    { alphaTest: 0.3, side: T.DoubleSide, roughness: 0.95 },
  );
  blades.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  }; // both faces lit the same
  const leaf = paint(
    (x, w, h) => {
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        const a = r() * 6.28,
          d = Math.sqrt(r()) * w * 0.42;
        x.fillStyle = ['#4d5c33', '#5d6c3b', '#3c4a29', '#738049'][i % 4];
        x.save();
        x.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d);
        x.rotate(r() * 6.28);
        x.beginPath();
        x.ellipse(0, 0, 9, 4.2, 0, 0, 7);
        x.fill();
        x.restore();
      }
    },
    128,
    128,
    { alphaTest: 0.4, side: T.DoubleSide, roughness: 0.9 },
  );
  const busy = (x, z, m = 0.35) =>
    STACK.some(
      (c) =>
        !c.soft &&
        c.k !== 'bay' &&
        Math.hypot(x - c.x, z - c.z) < 14 &&
        (() => {
          const a = c.r || 0,
            dx = x - c.x,
            dz = z - c.z,
            u = dx * Math.cos(a) - dz * Math.sin(a),
            v = dx * Math.sin(a) + dz * Math.cos(a);
          return Math.abs(u) < c.w / 2 + m && Math.abs(v) < c.d / 2 + m;
        })(),
    );
  const onTrack = [];
  for (const p of LOOPS) {
    const c = new T.CatmullRomCurve3(p.map(([x, z]) => new T.Vector3(x, 0, z)));
    for (let i = 0; i <= 60; i++) {
      const a = c.getPointAt(i / 60);
      onTrack.push([a.x, a.z], [-a.x, a.z]);
    }
  }
  const N = Math.round(1500 * (Q.parts || 1));
  for (let i = 0; i < N; i++) {
    const far = i % 5 === 0,
      x = (r() - 0.5) * (far ? 90 : HX * 2 - 0.6),
      z = (r() - 0.5) * (far ? 70 : HZ * 2 - 0.4);
    if (!far && (busy(x, z, 0.12) || onTrack.some(([a, c]) => Math.hypot(a - x, c - z) < 1.05))) continue;
    if (far && Math.abs(x) < GX + 1 && Math.abs(z) < HZ + 1) continue;
    const k = 0.13 + r() * r() * 0.26,
      a = r() * 3;
    for (const q of [0, PI / 2]) {
      const g = new T.PlaneGeometry(k * 2.2, k);
      g.rotateY(a + q);
      b.add(blades, lit(g), x, k / 2 - 0.015, z);
    }
  }
  const clump = (x, y, z, R, n) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28,
        e = Math.acos(2 * r() - 1),
        d = R * (0.55 + r() * 0.45),
        k = R * (0.75 + r() * 0.5);
      b.add(
        leaf,
        new T.PlaneGeometry(k, k),
        x + Math.sin(e) * Math.cos(a) * d,
        y + Math.cos(e) * d * 0.8,
        z + Math.sin(e) * Math.sin(a) * d,
        (r() - 0.5) * 1.6,
        r() * 6.28,
        r() * 6.28,
      );
    }
  };
  const tree = (x, z, H) => {
    b.add(wood2, cyl(0.11, 0.2, H * 0.55, 8), x, H * 0.27, z, 0, r() * 3);
    for (let i = 0; i < 4; i++) {
      const a = r() * 6.28;
      b.add(wood2, cyl(0.035, 0.075, H * 0.4, 6), x + Math.cos(a) * 0.4, H * 0.62, z + Math.sin(a) * 0.4, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    clump(x, H * 0.74, z, H * 0.27, Math.round(60 * (0.5 + Q.parts / 2)));
  };
  for (const [x, z, R] of [
    [-12, 12.9, 0.5],
    [-10.4, 13, 0.4],
    [10.6, 12.8, 0.5],
    [12.2, 13, 0.45],
    [-17.9, -7.4, 0.5],
    [-16.9, -7, 0.35],
    [17.8, -7.3, 0.35],
    [-19.2, 9.6, 0.45],
    [19.2, 9.4, 0.45],
  ])
    clump(x, R * 0.6, z, R, 16);
  for (const [x, z, h] of [
    [-29, -20, 7],
    [-14, -22, 8],
    [6, -21, 7],
    [24, -23, 9],
    [33, -6, 7],
    [-34, 6, 8],
    [31, 17, 8],
    [-27, 22, 7],
    [-6, 24, 8],
    [13, 23, 7],
  ])
    tree(x, z, h);
  // corrugated box for the cut-down containers
  const ribs = (p, m, w, h, d, y = 0) => {
    p.add(m, uvBox(w - 0.08, h - 0.05, d - 0.08, 0.4), 0, y + h / 2, 0);
    const nx = Math.round(w / 0.36),
      nz = Math.round(d / 0.36);
    for (const q of [-1, 1]) {
      for (let i = 0; i < nx; i++) p.add(m, uvBox(0.17, h - 0.26, 0.05, 0.6), -w / 2 + ((i + 0.5) * w) / nx, y + h / 2, q * (d / 2 - 0.025));
      for (let i = 0; i < nz; i++) p.add(m, uvBox(0.05, h - 0.26, 0.17, 0.6), q * (w / 2 - 0.025), y + h / 2, -d / 2 + ((i + 0.5) * d) / nz);
      for (const Y of [0.06, h - 0.06]) {
        p.add(dark, uvBox(w, 0.12, 0.06), 0, y + Y, q * (d / 2 - 0.02));
        p.add(dark, uvBox(0.06, 0.12, d), q * (w / 2 - 0.02), y + Y, 0);
      }
      for (const e of [-1, 1]) p.add(dark, uvBox(0.12, h, 0.12), q * (w / 2 - 0.05), y + h / 2, e * (d / 2 - 0.05));
    }
  };
  for (const c of STACK) {
    const y = c.b || 0,
      h = c.h - y,
      p = at(b, c.x, y, c.z, c.r || 0),
      al = c.w >= c.d,
      L = Math.max(c.w, c.d);
    if (c.k === 'wall' && c.z < HZ) {
      p.add(con, uvBox(c.w, h, c.d, 0.3), 0, h / 2, 0).add(bun, al ? uvBox(L, 0.14, 0.42, 0.4) : uvBox(0.42, 0.14, L, 0.4), 0, h + 0.05, 0);
      const n = Math.round(L / 2.8);
      for (let i = 1; i < n; i++) {
        const o = -L / 2 + (i * L) / n;
        p.add(bun, al ? uvBox(0.22, h, 0.42, 0.5) : uvBox(0.42, h, 0.22, 0.5), al ? o : 0, h / 2, al ? 0 : o);
      }
    }
    if (c.k === 'gpost') p.add(con, uvBox(c.w, h, c.d, 0.5), 0, h / 2, 0).add(bun, uvBox(c.w + 0.12, 0.14, c.d + 0.12, 0.5), 0, h, 0);
    if (c.k === 'bay') {
      p.add(tin, uvBox(c.w, 0.05, c.d + 0.5, 0.5), 0, 0.1, 0);
      for (let i = 0; i < 15; i++) p.add(tin, uvBox(0.07, 0.05, c.d + 0.5), -c.w / 2 + 0.1 + (i * (c.w - 0.2)) / 14, 0.14, 0);
      for (const q of [-1, 1]) p.add(wood2, uvBox(c.w, 0.14, 0.1), 0, 0, q * 1.7);
    }
    if (c.k === 'post') p.add(wood2, uvBox(0.15, h, 0.15, 0.8), 0, h / 2, 0);
    if (c.k === 'roof') {
      p.add(tin, uvBox(c.w + 0.3, 0.05, c.d + 0.5, 0.5), 0, 0.1, 0, 0.07);
      for (let i = 0; i < 22; i++) p.add(tin, uvBox(0.07, 0.05, c.d + 0.5), -c.w / 2 + (i * c.w) / 21, 0.14, 0, 0.07);
      for (const q of [-0.8, 0.8]) p.add(wood2, uvBox(c.w, 0.13, 0.1), 0, 0, q);
    }
    if (c.k === 'bench') {
      p.add(wood, uvBox(c.w, 0.05, c.d, 0.8), 0, h - 0.02, 0).add(wood, uvBox(c.w, 0.3, 0.04, 0.8), 0, h + 0.32, -c.d / 2 + 0.03, -0.12);
      for (const q of [-0.5, 0.5]) p.add(steel, uvBox(0.05, h, c.d - 0.1), q, h / 2, 0);
    }
    if (c.k === 'low' || c.k === 'merl' || c.k === 'wing') {
      p.add(con, uvBox(c.w, h, c.d, 0.4), 0, h / 2, 0);
      if (c.k !== 'low') p.add(bun, uvBox(c.w + 0.06, 0.07, c.d + 0.06, 0.5), 0, h, 0);
      else p.add(bun, uvBox(c.w, 0.16, c.d + 0.08, 0.5), 0, 0.08, 0);
    }
    if (c.k === 'tyre')
      for (let k = 0; k < c.n; k++) {
        const tg = new T.TorusGeometry(0.27, 0.13, 8, 18);
        tg.rotateX(PI / 2);
        p.add(rub, tg, (r() - 0.5) * 0.07, 0.13 + k * 0.255, (r() - 0.5) * 0.07, 0, r() * 3);
      }
    if (c.k === 'base') ribs(p, grn, c.w, h, c.d);
    if (c.k === 'base2') {
      ribs(p, tan, c.w, h - 0.004, c.d);
    }
    if (c.k === 'stair') p.add(steel, uvBox(c.w, 0.05, 0.32), 0, h - 0.025, 0);
    if (c.k === 'crate') crate(b, c.x, 0, c.z, c.w, c.r);
    if (c.k === 'cont') container(b, c.x, 0, c.z, c.r, c.x < 0 ? '#5a6a5c' : '#6f4335', c.x < 0 ? 'YARD 02' : 'YARD 05');
    if (c.k === 'jersey') {
      const sh = new T.Shape(
          [
            [-0.3, 0],
            [-0.3, 0.16],
            [-0.13, 0.4],
            [-0.09, h],
            [0.09, h],
            [0.13, 0.4],
            [0.3, 0.16],
            [0.3, 0],
          ].map((q) => new T.Vector2(...q)),
        ),
        g = new T.ExtrudeGeometry(sh, { depth: c.w / 2 - 0.02, bevelEnabled: false });
      for (const q of [0, 1]) p.add(con, g, q ? 0.01 : -c.w / 2 + 0.01, 0, 0, 0, PI / 2);
    }
    if (c.k === 'ply') {
      p.add(wood, uvBox(c.w, h, 0.05, 0.5), 0, h / 2 + 0.02, 0.02, -0.05);
      for (const q of [-1, 0, 1]) p.add(wood2, uvBox(0.08, h, 0.06), q * (c.w / 2 - 0.08), h / 2, -0.05, -0.05);
      for (const Y of [0.12, h - 0.1]) p.add(wood2, uvBox(c.w, 0.09, 0.06), 0, Y, -0.05);
      for (const q of [-1, 1]) p.add(wood2, uvBox(0.07, h * 0.75, 0.06), q * (c.w / 2 - 0.25), h * 0.34, -0.3, 0.5);
    }
    if (c.k === 'aframe') {
      for (const q of [-1, 1]) {
        p.add(wood, uvBox(0.05, h * 1.02, c.d, 0.5), q * 0.2, h / 2, 0, 0, 0, q * 0.17);
        for (const e of [-1, 0, 1]) p.add(wood2, uvBox(0.06, h * 1.02, 0.09), q * 0.25, h / 2, e * (c.d / 2 - 0.1), 0, 0, q * 0.17);
      }
      p.add(wood2, uvBox(0.16, 0.08, c.d), 0, h - 0.02, 0);
    }
    if (c.k === 'rubble')
      for (let i = 0; i < 4; i++)
        p.add(
          i % 2 ? wood : wood2,
          uvBox(0.8 - i * 0.1, 0.16, 0.55, 0.8),
          (r() - 0.5) * 0.25,
          0.1 + i * 0.13,
          (r() - 0.5) * 0.15,
          (r() - 0.5) * 0.16,
          r() * 0.9,
          (r() - 0.5) * 0.2,
        );
    if (c.k === 'rock')
      for (let i = 0; i < 4; i++) p.add(con, new T.DodecahedronGeometry(0.16 + r() * 0.16, 1), (r() - 0.5) * 0.5, 0.1, (r() - 0.5) * 0.4, r() * 3, r() * 3);
    if (c.k === 'tree') tree(c.x, c.z, 5.4 + r() * 1.2);
    if (c.k === 'mast') {
      const H = 11;
      for (const [a, d] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        p.add(steel, cyl(0.03, 0.045, H, 6), a * 0.28, H / 2, d * 0.28, -d * 0.022, 0, a * 0.022);
      for (let i = 0; i < 11; i++) {
        const Y = 0.5 + i,
          w = 0.84 - i * 0.05;
        for (const q of [-1, 1]) {
          p.add(steel, uvBox(w, 0.03, 0.03), 0, Y, (q * w) / 2).add(steel, uvBox(0.03, 0.03, w), (q * w) / 2, Y, 0);
          p.add(steel, uvBox(1.2 - i * 0.02, 0.025, 0.025), 0, Y + 0.5, (q * w) / 2, 0, 0, i % 2 ? 0.95 : -0.95).add(
            steel,
            uvBox(0.025, 0.025, 1.2 - i * 0.02),
            (q * w) / 2,
            Y + 0.5,
            0,
            i % 2 ? 0.95 : -0.95,
          );
        }
      }
      p.add(steel, cyl(0.015, 0.02, 2.4, 5), 0, H + 1.1, 0);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1;
        p.add(poly('#c9ccc8', 0.5), uvBox(0.16, 1.1, 0.08), Math.cos(a) * 0.42, H - 1, Math.sin(a) * 0.42, 0, -a + PI / 2);
      }
    }
  }
  // the stack's top container, deck plates, stair sides and ramps
  container(b, 0, DK, CZ, 0, '#7c3a2b', 'STACK 01', true);
  b.add(tin, uvBox(BX * 2 - 0.1, 0.02, BZ * 2 - 0.1, 0.6), 0, DK + 0.004, 0);
  for (const q of [-1, 1]) {
    b.add(tin, uvBox(AX - BX, 0.02, AZ * 2 - 0.1, 0.6), (q * (AX + BX)) / 2, DK + 0.004, 0);
    const a = Math.atan2(DK, 1.5);
    b.add(steel, uvBox(0.05, 0.16, 2.15), q * 0.87, DK / 2 - 0.02, BZ + 0.72, a);
    for (const [Y, m] of [[0.95, 1.7]]) b.add(steel, cyl(0.022, 0.022, 2.1, 6), q * 0.87, DK / 2 + Y, BZ + 0.75, PI / 2 + a);
    for (const [z, y] of [
      [BZ + 0.1, DK],
      [BZ + 1.4, 0.1],
    ])
      b.add(steel, cyl(0.022, 0.022, 0.95, 6), q * 0.87, y + 0.47, z);
    const RL = 2.52,
      ra = Math.atan2(DK, RL),
      H = Math.hypot(DK, RL);
    b.add(wood, uvBox(H, 0.06, 1.5, 0.8), q * (AX + RL / 2), DK / 2 + 0.02, CZ, 0, 0, -q * ra);
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      b.add(wood2, uvBox(0.05, 0.04, 1.5), q * (AX + RL * t), DK * (1 - t) + 0.06, CZ, 0, 0, -q * ra);
    }
    for (const e of [-0.68, 0.68]) b.add(wood2, uvBox(H, 0.12, 0.07), q * (AX + RL / 2), DK / 2 - 0.06, CZ + e, 0, 0, -q * ra);
  }
  // chain link along the south, shut gates, signs
  fences(
    s,
    b,
    [
      [-HX, HZ, -2.5, HZ],
      [2.5, HZ, HX, HZ],
      [-1.7, HZ, 1.7, HZ],
    ],
    2.7,
  );
  for (const q of [-1, 1]) b.add(con, uvBox(2.6, 1.5, 0.3, 0.4), q * 3.8, 0.75, HZ + 0.15);
  for (let i = 0; i < 9; i++) b.add(steel, uvBox(0.36, 2.5, 0.05), -1.5 + i * 0.375, 1.3, -HZ + 0.02);
  const Sg = (t, bg, fg, w, h, x, y, z, ry) =>
    b.add(sign(t, bg, fg, 512, Math.round((512 * h) / w), 0, { edge: fg }), new T.PlaneGeometry(w, h), x, y, z, 0, ry);
  Sg('THE STACK|TRAINING FACILITY', '#2f3a33', '#d9d2b4', 3.6, 1.3, 0, 2.05, -HZ + 0.07, 0);
  Sg('WEST GATE', '#7d3328', '#efe7d2', 2.2, 0.55, -GX + 0.02, 2.05, MID, PI / 2);
  Sg('EAST GATE', '#2c4f6b', '#efe7d2', 2.2, 0.55, GX - 0.02, 2.05, MID, -PI / 2);
  Sg('NO DUMPING|YES CLIMBING', '#c9a63c', '#22201a', 1.3, 0.7, -12.6, 1.6, -HZ + 0.03, 0);
  Sg('SAFETY THIRD', '#c9a63c', '#22201a', 1.5, 0.5, 13, 1.6, -HZ + 0.03, 0);
  b.build(s);
  sun(s, [13, 22, 15], GX, HZ, '#ffeccb', 4.3, ['#cbd6dc', '#5d6146', 1.25]);
  up.tick = (dt) => {
    up.t += dt;
  };
  return up;
}
