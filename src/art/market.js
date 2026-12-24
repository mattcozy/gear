// What Bargain Morty's looks like. Carried over from Gunfight.
import { T, Q, wall, tile, ceil, metal, poly, skin, glow, paint, uvBox, rbox, Batch, puff, rng, earth } from './materials.js';
import { at, cyl, puddles, sky, sign, crate, pallet, fences } from './pieces.js';
import { STORE_MAP } from '../sim/layouts.js';
import { roofs, spans, cutX, cutZ, open } from './roofs.js';
import { STORE as MAP } from '../sim/maps';
const PI = Math.PI,
  { solids: STORE, OZ, H } = STORE_MAP;
const BR = [
  ['BEANS', 'PROBABLY', '#b5392b', '#f3e3bd'],
  ['CRUNCH', 'BRICKS', '#d9932a', '#3a1d10'],
  ['DAD', 'SOUP', '#33567a', '#f2ead6'],
  ['MYSTERY', 'MEAT', '#7c2f48', '#f5d9c4'],
  ['OK', 'CRACKERS', '#4f7a43', '#f4efcf'],
  ['WET', 'NOODLES', '#d8cfae', '#8a2d20'],
  ['LOUD', 'CHIPS', '#5b3d86', '#ffd45e'],
  ['PLAIN', 'RICE', '#cfd2cb', '#2c3b44'],
];
const label = ([a, b, bg, fg], s) =>
  paint(
    (x, w, h) => {
      x.fillStyle = bg;
      x.fillRect(0, 0, w, h);
      x.fillStyle = fg;
      x.globalAlpha = 0.9;
      x.fillRect(0, h * 0.74, w, h * 0.1);
      x.globalAlpha = 1;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = `${w * 0.2}px 'Saira Condensed'`;
      x.fillText(a, w / 2, h * 0.24, w * 0.88);
      x.font = `${w * 0.16}px 'Saira Condensed'`;
      x.fillText(b, w / 2, h * 0.43, w * 0.88);
      x.beginPath();
      x.arc(w / 2, h * 0.62, w * 0.1, 0, 7);
      x.fill();
      const r = rng(s + 3);
      for (let i = 0; i < 260; i++) {
        x.fillStyle = `rgba(${r() > 0.5 ? '30,24,16' : '230,220,200'},${r() * 0.16})`;
        x.fillRect(r() * w, r() * h, r() * 22, r() * 5);
      }
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.6, 'rgba(20,16,10,0)');
      g.addColorStop(1, 'rgba(20,16,10,.55)');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    },
    256,
    320,
    { roughness: 0.58 },
  );
export function market(s) {
  const r = rng(91),
    b = new Batch(),
    up = { t: 0, fl: [] };
  sky(s, '#3f4852', '#39424b', 0.017);
  const as = earth('asphalt'),
    con = earth('concrete'),
    pl = earth('plaster'),
    brick = earth('bunker'),
    fl = tile(),
    shelf = metal('#a79c80', 0.12),
    dark = metal('#3b4042', 0.5),
    red = metal('#8e2f24', 0.4),
    steel = metal('#8d9296', 0.3),
    blk = poly('#1d1f20'),
    cream = skin('#c9bfa4', 0.8),
    wood = skin('#6d5136', 0.88);
  // lot, kerb, store floor
  b.add(as, uvBox(60, 0.1, 60, 0.16), 0, -0.07, 0);
  b.add(fl, uvBox(18, 0.06, 15, 0.34), 0, 0, OZ);
  b.add(con, uvBox(19.4, 0.1, 1.9, 0.3), 0, -0.015, 8.55 + OZ);
  b.add(con, uvBox(4.4, 0.07, 19, 0.3), 11.3, -0.02, -2 + OZ);
  b.add(con, uvBox(23, 0.07, 3.9, 0.3), 2, -0.022, -9.5 + OZ);
  const line = skin('#b9b39c', 0.9);
  for (let i = 0; i < 7; i++) b.add(line, uvBox(0.1, 0.006, 3.4), 4.6 + i * 1.45 - (i > 5 ? 0.2 : 0), -0.014, 11.4 + OZ, 0, 0.25);
  for (let i = 0; i < 6; i++) b.add(line, uvBox(0.45, 0.006, 2.4), -2.9 + i * 0.9, -0.014, 11 + OZ);
  puddles(
    s,
    b,
    Array.from({ length: 15 }, () => [-12 + r() * 25, 9.8 + r() * 10 + OZ, 0.6 + r() * 1.5, r() * 9]).concat([
      [11.5, 5 + OZ, 1.4, 2],
      [11.8, -7 + OZ, 1.2, 5],
    ]),
  );
  const L = BR.map((q, i) => label(q, i)),
    items = BR.map(() => []),
    cans = BR.map(() => []),
    put = (x, y, z, h, w, d, ry, ti = 0) => items[(r() * 8) | 0].push([x, y + h / 2, z, d, h, w, ry, 0, ti]);
  const stockUp = (bx, bz, d, side, lv, dep = 0.34) => {
    for (let z = -d / 2 + 0.16; z < d / 2 - 0.1;) {
      const t = r(),
        can = t < 0.38,
        w = can ? 0.15 : 0.19 + r() * 0.07,
        h = can ? 0.2 : 0.27 + r() * 0.08,
        ty = (r() * 8) | 0,
        run = 1 + ((r() * 5) | 0);
      for (let n = 0; n < run && z < d / 2 - 0.12; n++, z += w + 0.012) {
        if (r() < 0.33) continue;
        const tip = r() < 0.06;
        (can ? cans : items)[ty].push([
          bx + side * (dep + r() * 0.04),
          lv + (tip ? w / 2 : h / 2),
          bz + z,
          can ? 0.072 : 0.075,
          h,
          w,
          side > 0 ? PI / 2 : -PI / 2,
          (r() - 0.5) * 0.16,
          tip ? 1.5 : 0,
        ]);
      }
      z += r() * 0.12;
    }
  };
  const glassM = new T.MeshStandardMaterial({
    color: '#9fb8b8',
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.3,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const pane = (w, h, x, y, z, ry = 0) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), glassM);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    s.add(m);
  };
  const jag = (p, w, h, d) => {
    const al = w > d,
      N = Math.round((al ? w : d) / 0.16);
    p.add(pl, uvBox(w, h - 0.3, d, 0.24), 0, (h - 0.3) / 2, 0);
    for (let i = 0; i < N; i++) {
      const q = 0.15 + r() * 0.5,
        O = -(al ? w : d) / 2 + 0.08 + i * 0.16;
      p.add(r() < 0.5 ? pl : brick, uvBox(al ? 0.17 : d > w ? w : 0.17, q, al ? d : 0.17, 0.3), al ? O : 0, h - 0.32 + q / 2, al ? 0 : O);
    }
  };
  for (const c of STORE) {
    const { x, z, w, d } = c,
      y = c.b || 0,
      h = c.h - y,
      p = at(b, x, y, z);
    if (c.k === 'wall') {
      const al = w > d;
      p.add(pl, uvBox(w, h, d, 0.24), 0, h / 2, 0).add(brick, uvBox(w + 0.02, 0.5, d + 0.04, 0.4), 0, 0.25, 0);
      p.add(red, al ? uvBox(w + 0.01, 0.28, d + 0.03, 0.5) : uvBox(d > w ? w + 0.03 : w, 0.28, d + 0.01, 0.5), 0, 2.95, 0);
    }
    if (c.k === 'part') p.add(cream, uvBox(w, h, d, 0.4), 0, h / 2, 0).add(dark, uvBox(w + 0.03, 0.14, d + 0.03), 0, 0.07, 0);
    if (c.k === 'lint' || c.k === 'lint2') {
      p.add(c.k === 'lint' ? pl : cream, uvBox(w, h, d, 0.24), 0, h / 2, 0);
      if (c.k === 'lint' && w > 2) p.add(red, uvBox(w + 0.01, 0.28, d + 0.03, 0.5), 0, 2.95 - y, 0);
      p.add(dark, uvBox(w, 0.08, d + 0.06), 0, 0.04, 0);
      if (w < 2) for (const q of [-1, 1]) b.add(dark, uvBox(0.08, y, d + 0.08), x + q * (w / 2 - 0.02), y / 2, z);
    }
    if (c.k === 'sill') p.add(brick, uvBox(w, h, d + 0.04, 0.4), 0, h / 2, 0).add(steel, uvBox(w, 0.05, d + 0.16), 0, h, 0);
    if (c.k === 'glass') {
      const n = Math.round(w / 1.4);
      for (let i = 0; i <= n; i++) p.add(dark, uvBox(0.07, h, 0.1), -w / 2 + (i * w) / n, h / 2, 0);
      p.add(dark, uvBox(w, 0.07, 0.1), 0, h - 0.03, 0);
      pane(w, h, x, y + h / 2, z);
      const ad = [
        ['SMOKES|ALLEGED', '#c9a72f', '#241a0c'],
        ['LOTTO|LOL', '#2f5a8a', '#f2e6c4'],
        ['HOT DOGS|WARM-ISH', '#a8392a', '#f7e2b0'],
        ['ICE|(WET)', '#d5dde0', '#22506a'],
      ];
      for (let i = 0; i < n; i++)
        if (i % 4 !== 1 || x > 0)
          b.add(
            sign(...ad[(i + (x > 0 ? 2 : 0)) % 4], 256, 256),
            new T.BoxGeometry(0.72, 0.72, 0.012),
            x - w / 2 + ((i + 0.5) * w) / n,
            0.98 + (i % 2) * 0.12,
            z - 0.05,
            0,
            PI,
            (r() - 0.5) * 0.08,
          );
    }
    if (c.k === 'jag') jag(p, w, h, d);
    if (c.k === 'shelf' || c.k === 'rack') {
      const H0 = h,
        lv = c.k === 'shelf' ? [0.17, 0.52, 1, 1.48] : [0.17, 0.62],
        W = w;
      for (const q of [-d / 2 + 0.04, 0, d / 2 - 0.04]) p.add(shelf, uvBox(0.08, H0, 0.07), 0, H0 / 2, q);
      p.add(shelf, uvBox(0.035, H0 - 0.1, d, 0.7), 0, H0 / 2, 0).add(shelf, uvBox(W, 0.16, d, 0.7), 0, 0.08, 0);
      for (const Y of lv.slice(1))
        for (const q of [-1, 1])
          p.add(shelf, uvBox(W / 2 - 0.05, 0.03, d, 0.8), (q * W) / 4, Y - 0.02, 0).add(red, uvBox(0.018, 0.055, d), q * (W / 2 - 0.01), Y - 0.025, 0);
      for (const Y of lv) for (const q of [-1, 1]) stockUp(x, z, d, q, Y, W * 0.32);
      for (const q of [-1, 1]) p.add(shelf, uvBox(W, H0, 0.04, 0.8), 0, H0 / 2, (q * d) / 2);
      if (c.k === 'shelf') p.add(shelf, uvBox(W, 0.04, d, 0.8), 0, H0, 0);
    }
    if (c.k === 'coolL' || c.k === 'coolB') {
      const bk = c.k === 'coolB',
        q = at(b, x, 0, z, bk ? 0 : PI / 2),
        N = bk ? 6 : 5,
        W = bk ? w : d;
      q.add(dark, uvBox(W, h, 0.1, 0.5), 0, h / 2, -0.42)
        .add(steel, uvBox(W, 0.3, 0.95, 0.6), 0, 0.15, 0)
        .add(steel, uvBox(W, 0.34, 0.95, 0.6), 0, h - 0.17, 0);
      for (const e of [-1, 1]) q.add(steel, uvBox(0.06, h, 0.95, 0.6), (e * W) / 2, h / 2, 0);
      for (let i = 0; i <= N; i++) q.add(dark, uvBox(0.09, h - 0.6, 0.08), -W / 2 + (i * W) / N, h / 2, 0.43);
      for (const Y of [0.32, 0.78, 1.2, 1.6]) q.add(steel, uvBox(W - 0.1, 0.02, 0.7), 0, Y, 0);
      for (let i = 0; i < N; i++) {
        const X = -W / 2 + ((i + 0.5) * W) / N;
        q.add(steel, uvBox(0.03, 0.5, 0.05), X + (W / N) * 0.36, 1.15, 0.49);
        if (i % 4 !== 2) q.add(glow('#c6f2ea', 2.4), uvBox(0.03, 1.5, 0.03), X - (W / N) * 0.44, 1.15, 0.34);
        for (const Y of [0.33, 0.79, 1.21, 1.61])
          for (let k = 0; k < 5; k++)
            if (r() < 0.72) {
              const lx = X + (((k - 2) * W) / N) * 0.17,
                lz = 0.16 + r() * 0.08;
              bk ? put(x + lx, Y, z + lz, 0.27, 0.11, 0.06, 0) : put(x + lz, Y, z - lx, 0.27, 0.11, 0.06, PI / 2);
            }
      }
      if (bk) pane(W, 1.6, x, 1.15, z + 0.48);
      else pane(W, 1.6, x + 0.48, 1.15, z, PI / 2);
      q.add(
        sign(bk ? 'COLD DRINKS  ·  COLDER REGRETS' : 'BEER-ADJACENT BEVERAGES', '#1d5f63', '#d9fff5', 1024, 64, 0.7),
        new T.BoxGeometry(W, 0.3, 0.02),
        0,
        h - 0.17,
        0.485,
      );
    }
    if (c.k === 'till') {
      p.add(red, uvBox(w - 0.1, h - 0.08, d - 0.1, 0.6), 0, (h - 0.08) / 2, 0).add(steel, uvBox(w, 0.07, d, 0.7), 0, h - 0.035, 0);
      for (const q of [-1.1, 0.9])
        p.add(blk, rbox(0.42, 0.16, 0.46, 0.03), -0.1, h + 0.08, q)
          .add(blk, rbox(0.05, 0.3, 0.38, 0.02), 0.02, h + 0.3, q, 0, 0, -0.25)
          .add(glow('#58d9a0', 1.3), uvBox(0.01, 0.2, 0.28), -0.035, h + 0.31, q, 0, 0, -0.25)
          .add(steel, uvBox(0.1, 0.1, 0.16), 0.32, h + 0.06, q + 0.35);
      p.add(shelf, uvBox(0.25, 0.5, 1), 0.38, h + 0.25, -0.1);
      for (let k = 0; k < 14; k++) put(x + 0.5, h + 0.02 + (k % 2) * 0.25, z - 0.5 + (k >> 1) * 0.13, 0.16, 0.1, 0.04, PI / 2);
    }
    if (c.k === 'stock' || c.k === 'stock2' || c.k === 'stock3') {
      const cb = skin('#9a7448', 0.92);
      if (w > 1.2) pallet(b, x, 0, z, 0.05);
      const n = Math.round((h - 0.15) / 0.55);
      for (let k = 0; k < n; k++)
        for (const i of w > 1.2 ? [-1, 1] : [0])
          for (const j of w > 1.2 ? [-1, 1] : [0])
            p.add(cb, rbox(w > 1.2 ? 0.58 : 0.9, 0.52, w > 1.2 ? 0.58 : 0.6, 0.015), i * 0.3, 0.42 + k * 0.55, j * 0.3, 0, (r() - 0.5) * 0.14);
    }
    if (c.k === 'crate') crate(b, x, 0, z, w, 0.1);
    if (c.k === 'ice')
      p.add(skin('#c9d2d2', 0.5), rbox(w, h, d, 0.04), 0, h / 2, 0)
        .add(steel, uvBox(0.03, 0.9, d - 0.1), w / 2, 0.68, 0)
        .add(dark, uvBox(0.04, 0.9, 0.04), w / 2 + 0.01, 0.68, 0)
        .add(sign('ICE', '#24668a', '#eef8fb', 256, 128, 0.5), new T.BoxGeometry(0.02, 0.34, 0.8), w / 2 + 0.01, h - 0.2, 0)
        .add(sign('ICE', '#24668a', '#eef8fb', 256, 128, 0.5), new T.BoxGeometry(0.08, 0.4, 0.8), 0, h + 0.2, 0);
    if (c.k === 'vend')
      p.add(red, rbox(w, h, d, 0.04), 0, h / 2, 0)
        .add(sign('COLD|SLUDGE', '#12302f', '#7ffbd8', 256, 320, 1.4), new T.BoxGeometry(0.02, 1.4, 0.8), w / 2 + 0.012, 1.15, -0.08)
        .add(blk, uvBox(0.02, 0.16, 0.5), w / 2 + 0.012, 0.3, -0.08);
    if (c.k === 'dump') {
      const g = metal('#2f4f46', 0.75);
      p.add(g, uvBox(w, h - 0.3, d, 0.5), 0, h / 2, 0).add(blk, uvBox(w + 0.1, 0.07, d + 0.1), 0.02, h - 0.1, 0, 0, 0, -0.09);
      for (let i = 0; i < 6; i++) p.add(g, uvBox(0.05, h - 0.35, 0.08), w / 2 + 0.02, h / 2, -d / 2 + 0.25 + i * 0.42);
      for (const q of [-1, 1]) for (const e of [-1, 1]) p.add(blk, cyl(0.1, 0.1, 0.08, 10), q * 0.6, 0.1, e * 1.1, 0, 0, PI / 2);
      for (let i = 0; i < 6; i++)
        b.add(
          skin(i % 2 ? '#1c1d1f' : '#2b2c30', 0.35),
          new T.IcosahedronGeometry(0.24 + r() * 0.14, 1),
          x + (i < 3 ? 1.1 + r() * 0.3 : (r() - 0.5) * 1.1),
          i < 3 ? 0.2 : h + 0.08,
          z - 1 + i * 0.45,
        );
    }
    if (c.k === 'isl') {
      p.add(con, rbox(w, h + 0.05, d, 0.1), 0, h / 2, 0);
      for (let i = 0; i < 18; i++)
        p.add(i % 2 ? skin('#c39a28', 0.8) : blk, uvBox(w / 18, 0.1, 0.02), -w / 2 + ((i + 0.5) * w) / 18, 0.1, d / 2 + 0.003).add(
          i % 2 ? skin('#c39a28', 0.8) : blk,
          uvBox(w / 18, 0.1, 0.02),
          -w / 2 + ((i + 0.5) * w) / 18,
          0.1,
          -d / 2 - 0.003,
        );
    }
    if (c.k === 'pump') {
      p.add(cream, rbox(w, 1.7, d, 0.05), 0, 0.98, 0)
        .add(red, uvBox(w + 0.02, 0.3, d + 0.02, 0.6), 0, 1.78, 0)
        .add(dark, uvBox(w + 0.06, 0.16, d + 0.06), 0, 0.22, 0);
      for (const q of [-1, 1]) {
        p.add(sign('$9.99|MAYBE', '#101614', '#8ff0a8', 256, 160, 1.4), new T.PlaneGeometry(0.55, 0.34), 0, 1.38, q * (d / 2 + 0.012), 0, q > 0 ? 0 : PI)
          .add(sign('MORTY FUEL', '#8d2f23', '#f6e6bd', 256, 64, 0.4), new T.PlaneGeometry(0.85, 0.22), 0, 1.78, q * (d / 2 + 0.02), 0, q > 0 ? 0 : PI)
          .add(blk, rbox(0.1, 0.3, 0.12, 0.02), q * (w / 2 + 0.05), 1.15, 0.05, 0, 0, q * 0.2);
        const hs = new T.TorusGeometry(0.32, 0.02, 6, 16, PI);
        p.add(blk, hs, q * (w / 2 + 0.06), 0.82, 0.05, 0, PI / 2, PI);
      }
    }
    if (c.k === 'can') p.add(dark, rbox(w, h - 0.2, d, 0.04), 0, (h - 0.2) / 2 + 0.1, 0).add(blk, rbox(w + 0.06, 0.2, d + 0.06, 0.05), 0, h - 0.08, 0);
    if (c.k === 'post') p.add(cream, uvBox(w, h, d, 0.6), 0, h / 2, 0).add(red, uvBox(w + 0.02, 0.5, d + 0.02), 0, 1.1, 0);
    if (c.k === 'canopy') {
      p.add(cream, uvBox(w, 0.12, d, 0.3), 0, 0.2, 0);
      for (const q of [-1, 1]) p.add(red, uvBox(w + 0.1, 0.6, 0.1, 0.5), 0, 0.3, (q * d) / 2).add(red, uvBox(0.1, 0.6, d + 0.1, 0.5), (q * w) / 2, 0.3, 0);
      for (const q of [-1, 1])
        p.add(sign("MORTY'S", '#8d2f23', '#f6e6bd', 512, 96, 0.9), new T.PlaneGeometry(3, 0.52), 0, 0.3, q * (d / 2 + 0.056), 0, q > 0 ? 0 : PI);
      for (let i = 0; i < 4; i++)
        for (const q of [-1, 1])
          p.add(i === 2 && q > 0 ? poly('#7d827e') : glow('#fdf0d0', 4), uvBox(1.5, 0.05, 0.5), -4.7 + i * 3.13, 0.12, q * 1.15).add(
            dark,
            uvBox(1.7, 0.06, 0.7),
            -4.7 + i * 3.13,
            0.15,
            q * 1.15,
          );
      for (let i = 1; i < 4; i++) p.add(steel, uvBox(0.1, 0.1, d), -w / 2 + (i * w) / 4, 0.1, 0);
    }
    if (c.k === 'boll') p.add(skin('#c39a28', 0.7), cyl(0.1, 0.1, h, 12), 0, h / 2, 0).add(blk, cyl(0.105, 0.105, 0.1, 12), 0, h - 0.2, 0);
    if (c.k === 'fence') fences(s, b, [[x - w / 2, z, x + w / 2, z]], 2.6);
  }
  // the glass doors, stuck open, and both back doors swung wide
  for (const q of [-1, 1]) {
    const p = at(b, -0.62 + q * 1.4, 0, 7.62 + OZ, q * 1.15);
    for (const e of [0, 1.05]) p.add(steel, uvBox(0.06, 2.4, 0.05), -q * e, 1.2, 0);
    for (const Y of [0.08, 1.05, 2.38]) p.add(steel, uvBox(1.05, Y === 1.05 ? 0.06 : 0.12, 0.05), -q * 0.525, Y, 0);
    const m = new T.Mesh(new T.PlaneGeometry(1, 2.3), glassM);
    const a = q * 1.15;
    m.position.set(-0.62 + q * 1.4 - q * 0.525 * Math.cos(a), 1.2, 7.62 + OZ + q * 0.525 * Math.sin(a));
    m.rotation.y = a;
    s.add(m);
  }
  at(b, 2.8, 0, -7.7 + OZ, 1.9)
    .add(metal('#5b625f', 0.6), uvBox(1.3, 2.25, 0.06, 0.5), 0.65, 1.13, 0)
    .add(steel, uvBox(0.18, 0.05, 0.1), 1.15, 1.05, 0.05);
  at(b, 4.45, 0, -4.25 + OZ, -1.2).add(wood, uvBox(1.3, 2.25, 0.05, 0.6), 0.65, 1.13, 0);
  b.add(sign("BARGAIN MORTY'S", '#8d2f23', '#f6e6bd', 1024, 160, 0.9), new T.BoxGeometry(8.2, 1.2, 0.2), -0.6, 4.05, 7.72 + OZ);
  b.add(dark, uvBox(8.5, 1.4, 0.14), -0.6, 4.05, 7.62 + OZ);
  for (const [t, x, z, ry, w] of [
    ['STAFF ONLY|(DARREN)', 2.6, -4.27, 0, 0.9],
    ['ALL SALES|VERY FINAL', -8.83, 5.4, PI / 2, 1.1],
    ['NO REFUNDS|NO DARREN', -8.83, 2.3, PI / 2, 1.3],
    ['WET FLOOR|PROBABLY', -8.83, 0.2, PI / 2, 0.9],
    ['DELIVERIES|KNOCK LOUDLY', 5.4, -7.68, PI, 1.1],
  ])
    b.add(sign(t, '#d6bd62', '#37200f', 320, 200), new T.BoxGeometry(w, w * 0.62, 0.02), x, 1.95, z + OZ, 0, ry, 0.03);
  // ceiling grid with missing panels, roof on top, vents, pipes, a power pole and the street
  const ce = ceil();
  for (let x = -8.3; x < 9; x += 1.22)
    for (let z = -6.9; z < 7.4; z += 1.22) {
      if (r() < 0.07) continue;
      const drop = r() < 0.04 ? 0.14 : 0,
        tip = r() < 0.04 ? 0.15 : 0;
      if (!open(MAP.gaps, x, z + OZ, 1.1)) b.add(ce, uvBox(1.18, 0.05, 1.18, 0.42), x, H - 0.06 - drop, z + OZ, tip);
    }
  for (let x = -9; x <= 9; x += 1.22) for (const [a, c] of spans(OZ - 7.5, OZ + 7.5, cutZ(MAP.gaps, x))) b.add(steel, uvBox(0.04, 0.05, c - a), x, H - 0.07, (a + c) / 2);
  for (let z = -7.5; z <= 7.5; z += 1.22) for (const [a, c] of spans(-9, 9, cutX(MAP.gaps, z + OZ))) b.add(steel, uvBox(c - a, 0.05, 0.04), (a + c) / 2, H - 0.07, z + OZ);
  // the ceiling came down with the roof: panels and rails still dangling round the hole
  const G = MAP.gaps[1];
  for (let i = 0; i < 9; i++) {
    const q = i % 2 ? 1 : -1,
      z = G.z - G.d / 2 + 0.5 + i * 0.66;
    b.add(i % 3 ? ce : steel, i % 3 ? uvBox(0.9, 0.05, 0.6, 0.42) : uvBox(0.9, 0.04, 0.04), G.x + q * (G.w / 2 - 0.1), H - 0.3, z, 0, 0.1 * i, q * (0.7 + (i % 4) * 0.15));
  }
  roofs(s, b, MAP, H, { kinds: ['glass', 'hole'], slab: dark, broken: con, lean: [-0.35, -0.3], sky: ['#4c6482', '#b4c4d4', '#3f4852'], light: '#b9cbe6' });
  for (const [x, z, w, d] of [
    [0, 7.6, 18.6, 0.25],
    [0, -7.6, 18.6, 0.25],
    [-9.1, 0, 0.25, 15.4],
    [9.1, 0, 0.25, 15.4],
  ])
    b.add(con, uvBox(w, 0.5, d, 0.3), x, H + 0.3, z + OZ);
  b.add(steel, uvBox(1.8, 1, 1.4, 0.5), 4, H + 0.65, -4 + OZ);
  b.add(steel, cyl(0.07, 0.07, H, 8), 9.25, H / 2, -7 + OZ);
  b.add(steel, uvBox(0.35, 0.6, 0.25), 9.3, 1.5, 2.4 + OZ);
  for (let i = 0; i < 40; i++) {
    const x = 8.4 + r() * 2.2,
      z = 3.9 + r() * 3.8 + OZ;
    b.add(i % 3 ? pl : brick, new T.DodecahedronGeometry(0.06 + r() * 0.16, 0), x, 0.06, z, r() * 3, r() * 3);
  }
  for (const [y, a] of [
    [1.2, 0.5],
    [1.9, 0.2],
    [2.5, -0.3],
  ])
    b.add(metal('#6d4a35', 0.9), cyl(0.012, 0.012, 0.7, 5), 9, y, 4.1 + OZ + 0.3, PI / 2 + a);
  fences(
    s,
    b,
    [
      [-13, 7.5 + OZ, -13, 20 + OZ],
      [13.55, 20 + OZ, 13.55, -11.6 + OZ],
      [13.55, -11.6 + OZ, -9, -11.6 + OZ],
    ],
    2.6,
  );
  b.add(brick, uvBox(0.4, 3.4, 4.1, 0.3), -9.2, 1.7, -9.5 + OZ);
  b.add(con, uvBox(26.6, 0.5, 0.3, 0.3), 0.3, 0.22, 20.1 + OZ);
  for (const x of [-15, 0, 15]) {
    b.add(wood, cyl(0.13, 0.17, 9, 8), x + 2, 4.5, 24 + OZ);
    b.add(wood, uvBox(2.2, 0.14, 0.14), x + 2, 8.4, 24 + OZ);
  }
  for (let k = 0; k < 3; k++) b.add(blk, cyl(0.012, 0.012, 60, 4), 0, 8.4, 23.4 + k * 0.6 + OZ, 0, 0, PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2,
      R = 30 + r() * 8,
      h = 5 + r() * 9,
      w = 7 + r() * 7;
    const X = Math.cos(a) * R,
      Z = Math.sin(a) * R;
    b.add(i % 2 ? brick : pl, uvBox(w, h, 7, 0.14), X, h / 2, Z, 0, -a + PI / 2);
    for (let k = 0; k < 5; k++)
      if (r() < 0.5)
        b.add(
          glow('#ffcf8a', 1.1),
          uvBox(0.8, 0.9, 0.1),
          X - Math.cos(a) * 3.6 + Math.sin(a) * (k - 2) * 1.3,
          1.6 + (((r() * h) / 2) | 0),
          Z - Math.sin(a) * 3.6 - Math.cos(a) * (k - 2) * 1.3,
          0,
          -a + PI / 2,
        );
  }
  // litter
  for (let i = 0; i < 34; i++) {
    const inS = i < 22,
      x = inS ? -8 + r() * 16 : 9.6 + r() * 3.4,
      z = (inS ? -3.8 + r() * 11 : -9 + r() * 16) + OZ;
    if (STORE.some((c) => c.b == null && Math.abs(x - c.x) < c.w / 2 + 0.2 && Math.abs(z - c.z) < c.d / 2 + 0.2)) continue;
    b.add(L[i % 8], i % 3 ? rbox(0.2, 0.07, 0.28, 0.008) : cyl(0.05, 0.05, 0.16, 10), x, 0.06, z, i % 3 ? 0 : PI / 2, r() * 6);
  }
  b.build(s);
  const D = new T.Object3D(),
    inst = (g, m, a) => {
      if (!a.length) return;
      const im = new T.InstancedMesh(g, m, a.length);
      a.forEach((q, i) => {
        D.position.set(q[0], q[1], q[2]);
        D.rotation.set(0, q[6] + q[7], q[8], 'YXZ');
        D.scale.set(q[5], q[4], q[3] * 2);
        D.updateMatrix();
        im.setMatrixAt(i, D.matrix);
      });
      im.castShadow = Q.level > 1;
      im.receiveShadow = true;
      im.frustumCulled = false;
      s.add(im);
    };
  items.forEach((a, i) => inst(new T.BoxGeometry(1, 1, 1), L[i], a));
  cans.forEach((a, i) =>
    inst(
      new T.CylinderGeometry(0.5, 0.5, 1, 10),
      L[i],
      a.map((q) => {
        q = q.slice();
        q[3] = q[5] / 2;
        return q;
      }),
    ),
  );
  // light: cold dusk outside, tired fluorescents inside, warm canopy
  s.add(new T.HemisphereLight('#b0bfd2', '#5a5044', 1.4));
  const moon = new T.DirectionalLight('#c5d2e6', 1.7);
  moon.position.set(14, 20, 12);
  s.add(moon, moon.target);
  if (Q.shadow) {
    moon.castShadow = true;
    moon.shadow.mapSize.setScalar(Q.shadow);
    Object.assign(moon.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 2, far: 60 });
    moon.shadow.bias = -0.0006;
    moon.shadow.normalBias = 0.05;
  }
  // the first one's light stays where it was and now stands in for the moon through the skylight; its tube hangs beside it
  const tube = (x, z, k, lz = z) => {
    const m = new T.Mesh(uvBox(1.4, 0.05, 0.3), new T.MeshStandardMaterial({ color: '#e8f5ea', emissive: '#dff2e2', emissiveIntensity: 4.5 }));
    m.position.set(x, H - 0.13, z + OZ);
    s.add(m);
    if (k === 9) return;
    const l = new T.PointLight('#e2f3e2', 34, 15, 1.6);
    l.position.set(x, H - 0.5, lz + OZ);
    s.add(l);
    up.fl.push([m, l, k]);
  };
  tube(-4.2, -1.6, 0, 1.5);
  tube(4.6, 4.9, 1);
  tube(0, -2.6, 9);
  tube(-6.8, -3.2, 9);
  tube(0, 5.4, 9);
  tube(6.6, -2.7, 9);
  tube(4, -6, 9);
  const cl = new T.PointLight('#ffe0a8', 60, 19, 1.5);
  cl.position.set(-1.3, 3.7, 15.5 + OZ);
  s.add(cl);
  const bk = new T.PointLight('#ffb066', 13, 12, 1.4);
  bk.position.set(6, 2.9, -8.2 + OZ);
  s.add(bk);
  const bb = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), new T.MeshStandardMaterial({ color: '#fff', emissive: '#ffb066', emissiveIntensity: 5 }));
  bb.position.set(6, 2.9, -7.75 + OZ);
  s.add(bb);
  up.tick = (dt) => {
    up.t += dt;
    const t = up.t;
    for (const [m, l, k] of up.fl)
      if (k) {
        const on = Math.sin(t * 21) * Math.sin(t * 7.3) > -0.6 && Math.sin(t * 1.3) > -0.86;
        m.material.emissiveIntensity = on ? 4.5 : 0.4;
        l.intensity = on ? 34 : 5;
      }
  };
  return up;
}
