// What The Baths look like. Carried over from Gunfight.
import { T, Q, glazed, metal, skin, uvBox, rbox, Batch, rng, puff, earth } from './materials.js';
import { at, cyl, puddles, sky, sign } from './pieces.js';
import { roofs, spans, cutZ } from './roofs.js';
import { BATHS_MAP } from '../sim/layouts.js';
import { BATHS } from '../sim/maps';
const PI = Math.PI,
  { solids: BATH, BH, POOL, WATER, inPool, inPit } = BATHS_MAP;
export function baths(s) {
  const b = new Batch(),
    r = rng(55),
    up = { t: 0, fl: [] };
  sky(s, '#0c1110', '#141d1b', 0.03);
  const tl = glazed(),
    con = earth('bunker'),
    dk = skin('#23282a', 0.85),
    rust = metal('#6f452a', 0.9),
    steel = metal('#9aa2a3', 0.4),
    white = skin('#cfd0c4', 0.35),
    teal = skin('#3d6a66', 0.45),
    grout = skin('#3a3d39', 0.95),
    wetf = skin('#161c1b', 0.05, 0.1);
  // floor in strips round the pool and the drain, then the sunken parts
  const fl = (x0, x1, z0, z1, y = 0) => b.add(tl, uvBox(x1 - x0, 0.1, z1 - z0, 0.4), (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2),
    pz0 = -0.2 - POOL,
    pz1 = -0.2 + POOL;
  fl(-21, 21, -10, pz0);
  fl(-21, -POOL, pz0, pz1);
  fl(POOL, 21, pz0, pz1);
  fl(-21, 21, pz1, 6.5);
  fl(-21, 9.5, 6.5, 8);
  fl(12.5, 21, 6.5, 8);
  fl(-21, 21, 8, 9);
  fl(-POOL, POOL, pz0, pz1, -0.44);
  fl(9.5, 12.5, 6.5, 8, -0.4);
  for (const [x, z, w, d] of [
    [0, pz0, POOL * 2, 0.1],
    [0, pz1, POOL * 2, 0.1],
    [-POOL, -0.2, 0.1, POOL * 2],
    [POOL, -0.2, 0.1, POOL * 2],
  ]) {
    b.add(teal, uvBox(w, 0.44, d, 0.5), x, -0.22, z);
    b.add(teal, uvBox(w > d ? w + 0.5 : 0.34, 0.05, w > d ? 0.34 : d + 0.5), x, 0.012, z);
  }
  for (const [x, z, w, d] of [
    [11, 6.5, 3, 0.06],
    [11, 8, 3, 0.06],
    [9.5, 7.25, 0.06, 1.5],
    [12.5, 7.25, 0.06, 1.5],
  ])
    b.add(dk, uvBox(w, 0.4, d), x, -0.2, z);
  for (let i = 0; i < 12; i++) b.add(rust, uvBox(0.05, 0.05, 1.4), 9.65 + i * 0.245, -0.34, 7.25);
  b.add(wetf, uvBox(2.9, 0.01, 1.4), 11, -0.36, 7.25);
  puddles(
    s,
    b,
    Array.from({ length: 16 }, () => [(r() - 0.5) * 30, (r() - 0.5) * 15, 0.5 + r() * 1.2, r() * 9]).filter((q) => !inPool(q[0], q[1]) && !inPit(q[0], q[1])),
  );
  roofs(s, b, BATHS, BH, {
    kinds: ['hole', 'glass', 'glass'],
    slab: con,
    broken: con,
    lean: [0.12, 0.1],
    pool: [-POOL, POOL, pz0, pz1, WATER + 0.05],
    sky: ['#6d8c98', '#d3e0e2', '#0c1110'],
    light: '#bcd8dc',
  });
  for (let x = -18; x <= 18; x += 4.5) for (const [z0, z1] of spans(-9.9, 9.1, cutZ(BATHS.gaps, x, 0.3))) b.add(con, uvBox(0.4, 0.3, z1 - z0, 0.3), x, BH - 0.13, (z0 + z1) / 2);
  for (const c of BATH) {
    const p = at(b, c.x, 0, c.z),
      al = c.w > c.d,
      L = Math.max(c.w, c.d);
    if (c.k === 'tw' || c.k === 'slab' || c.k === 'pil') {
      p.add(tl, uvBox(c.w, c.h, c.d, 0.4), 0, c.h / 2, 0);
      if (c.k !== 'pil') p.add(teal, uvBox(c.w + 0.015, 0.16, c.d + 0.015, 0.5), 0, 1.32, 0);
      p.add(dk, uvBox(c.w + 0.03, 0.12, c.d + 0.03), 0, 0.06, 0);
      if (c.k === 'pil') {
        p.add(teal, uvBox(c.w + 0.02, 0.3, c.d + 0.02, 0.5), 0, 1.4, 0).add(con, uvBox(c.w + 0.14, 0.16, c.d + 0.14, 0.5), 0, c.h - 0.1, 0);
      }
      if (c.k === 'slab') p.add(con, uvBox(c.w + 0.06, 0.1, c.d + 0.06), 0, c.h, 0);
    }
    if (c.k === 'broke') {
      p.add(tl, uvBox(c.w, c.h - 0.22, c.d, 0.4), 0, (c.h - 0.22) / 2, 0);
      for (let i = 0; i < L / 0.16; i++) {
        const h = 0.1 + r() * 0.34,
          o = -L / 2 + 0.08 + i * 0.16;
        p.add(r() < 0.6 ? tl : con, uvBox(al ? 0.17 : c.w, h, al ? c.d : 0.17, 0.3), al ? o : 0, c.h - 0.24 + h / 2, al ? 0 : o);
      }
      for (let i = 0; i < 12; i++)
        p.add(
          r() < 0.5 ? tl : con,
          uvBox(0.08 + r() * 0.22, 0.05 + r() * 0.08, 0.08 + r() * 0.2, 0.5),
          (r() - 0.5) * (al ? L : 1.5),
          0.04,
          (r() - 0.5) * (al ? 1.5 : L),
          r() * 0.4,
          r() * 3,
        );
    }
    if (c.k === 'sink')
      for (const o of [0, 1.25]) {
        p.add(white, rbox(0.5, 0.2, 0.55, 0.06), 0, 0.8, o - 0.3)
          .add(white, cyl(0.07, 0.09, 0.7, 10), 0.1, 0.35, o - 0.3)
          .add(steel, cyl(0.02, 0.02, 0.2, 6), 0.15, 1, o - 0.3)
          .add(skin('#3c4a4a', 0.08, 0.6), uvBox(0.02, 0.7, 0.5), Math.sign(c.x) * 0.3, 1.6, o - 0.3);
      }
    if (c.k === 'wc')
      p.add(white, rbox(0.3, 0.42, 0.4, 0.05), Math.sign(c.x) * 0.1, 0.75, 0)
        .add(white, cyl(0.2, 0.15, 0.42, 14), Math.sign(c.x) * -0.12, 0.21, 0)
        .add(dk, cyl(0.2, 0.2, 0.03, 14), Math.sign(c.x) * -0.12, 0.43, 0);
  }
  // shower heads and pipes in both shower rooms
  for (const q of [-1, 1]) {
    for (const x of [7.4, 9.8, 10.7, 11.5]) {
      b.add(steel, cyl(0.018, 0.018, 1.3, 6), q * x, 1.7, -6.14);
      b.add(steel, cyl(0.018, 0.018, 0.25, 6), q * x, 2.3, -6.05, PI / 2);
      b.add(steel, cyl(0.09, 0.04, 0.08, 12), q * x, 2.26, -5.93, 0.5);
      b.add(steel, cyl(0.045, 0.045, 0.05, 8), q * x, 1.15, -6.13, PI / 2);
    }
    b.add(steel, cyl(0.03, 0.03, 5.4, 6), q * 9.2, 2.9, -6.13, 0, 0, PI / 2);
    for (const x of [10.3, 11.6]) {
      b.add(steel, uvBox(0.03, 0.03, 1), q * x, 0.5, 5.1);
      b.add(white, rbox(0.42, 0.16, 0.34, 0.05), q * x, 0.82, 5.45);
      b.add(steel, cyl(0.016, 0.016, 0.2, 6), q * x, 1, 5.58);
    }
  }
  // overhead pipes, stains, a leaning door, loose tiles
  for (const [z, R] of [
    [-7.6, 0.11],
    [-7.3, 0.06],
    [7.9, 0.1],
  ])
    b.add(R > 0.08 ? rust : steel, cyl(R, R, 32, 10), 0, BH - 0.42, z, 0, 0, PI / 2);
  for (let i = 0; i < 46; i++) {
    const q = r() < 0.5 ? -1 : 1,
      x = (r() - 0.5) * 30,
      z = q < 0 ? -8.54 : 8.59;
    if (Math.abs(x) < 6 && q < 0) continue;
    b.add(r() < 0.6 ? rust : grout, uvBox(0.05 + r() * 0.22, 0.4 + r() * 1.4, 0.012), x, BH - 0.5 - r(), z);
  }
  for (let i = 0; i < 70; i++)
    b.add(r() < 0.7 ? tl : con, uvBox(0.12 + r() * 0.1, 0.02, 0.12 + r() * 0.1, 0.6), (r() - 0.5) * 31, 0.015, (r() - 0.5) * 15, 0, r() * 3);
  for (const [x, z] of [
    [-3.2, 6.7],
    [3.4, 6.5],
  ])
    for (let i = 0; i < 7; i++)
      b.add(
        con,
        uvBox(0.2 + r() * 0.35, 0.08 + r() * 0.1, 0.2 + r() * 0.3, 0.5),
        x + (r() - 0.5) * 0.9,
        0.06 + r() * 0.1,
        z + (r() - 0.5) * 0.8,
        r() * 0.5,
        r() * 3,
      );
  b.add(sign('WEST ENTRY', '#2a4a47', '#d7d3bd', 512, 128), new T.PlaneGeometry(2, 0.5), -20.63, 2.5, -0.3, 0, PI / 2);
  b.add(sign('EAST ENTRY', '#2a4a47', '#d7d3bd', 512, 128), new T.PlaneGeometry(2, 0.5), 20.63, 2.5, -0.3, 0, -PI / 2);
  b.add(sign('THE BATHS', '#2a4a47', '#d7d3bd', 1024, 160, 0, { edge: '#b8a35e' }), new T.PlaneGeometry(4.6, 0.72), 0, 2.65, -9.38);
  b.add(sign('NO RUNNING|NO SHOOTING', '#c9c4ae', '#8a2f22', 320, 200), new T.PlaneGeometry(0.9, 0.56), 0, 1.75, -5.91);
  for (const q of [-1, 1]) {
    b.add(metal('#4d5a55', 0.6), uvBox(0.06, 2.2, 1.2), q * 20.62, 1.1, -0.3);
    b.add(steel, cyl(0.03, 0.03, 0.8, 6), q * 20.56, 1.05, -0.3, PI / 2);
  }
  b.build(s);
  // the water: still, green, slightly see-through, lit from underneath
  const wm = new T.MeshStandardMaterial({
      color: '#2f6f68',
      roughness: 0.06,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
      emissive: '#0f4a44',
      emissiveIntensity: 0.7,
    }),
    water = new T.Mesh(new T.PlaneGeometry(POOL * 2, POOL * 2, 24, 24), wm);
  water.rotation.x = -PI / 2;
  water.position.set(0, WATER, -0.2);
  s.add(water);
  const wp = water.geometry.attributes.position,
    P = wp.array,
    U = water.geometry.attributes.normal.array,
    K = water.geometry.index.array,
    rp = [];
  up.ripple = (x, z, k = 1) => {
    if (inPool(x, z)) {
      rp.push([x, -(z + 0.2), up.t, k]);
      if (rp.length > 5) rp.shift();
    }
  };
  const lamp = (x, z, k, red) => {
    const m = new T.Mesh(
      uvBox(red ? 0.5 : 1.4, 0.06, 0.16),
      new T.MeshStandardMaterial({ color: red ? '#ffb28a' : '#e6f5ec', emissive: red ? '#ff6a3a' : '#d6f2e4', emissiveIntensity: 4 }),
    );
    m.position.set(x, BH - 0.32, z);
    s.add(m);
    if (k === 9) return;
    const l = new T.PointLight(red ? '#ff8a52' : '#cfeee0', red ? 12 : 24, red ? 9 : 14, 1.5);
    l.position.set(x, BH - 0.5, z);
    s.add(l);
    up.fl.push([m, l, k, l.intensity]);
  };
  lamp(0, -7.6, 9);
  lamp(-10.5, -3.6, 1);
  lamp(10.5, -3.6, 0);
  lamp(0, 6.8, 0);
  lamp(-11, 7.2, 9);
  lamp(11, 7.2, 9);
  lamp(-18.4, -0.3, 0, 1);
  lamp(18.4, -0.3, 0, 1);
  lamp(-14.4, 3.3, 9);
  lamp(14.4, 3.3, 9);
  lamp(-6, -7.5, 9);
  lamp(6, -7.5, 9);
  const pl = new T.PointLight('#4fe0c8', 18, 11, 1.5);
  pl.position.set(0, 0.5, -0.2);
  s.add(pl);
  s.add(new T.HemisphereLight('#c2d6cf', '#4a4f47', 1.15));
  const steam = [];
  for (let i = 0; i < Math.round(12 * Q.parts); i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), color: '#cfe0db', transparent: true, opacity: 0.06, depthWrite: false }));
    sp.scale.setScalar(2 + r() * 2);
    s.add(sp);
    steam.push([sp, r() * 6, i % 2 ? (r() - 0.5) * 5 : (r() < 0.5 ? -1 : 1) * (7 + r() * 5), i % 2 ? (r() - 0.5) * 5 : -5.4 + r()]);
  }
  up.tick = (dt) => {
    up.t += dt;
    const t = up.t;
    // straight through the arrays: this runs on every corner of the water, every frame
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i],
        y = P[i + 1];
      let h = 0.012 * Math.sin(x * 2.1 + t * 1.3) + 0.01 * Math.sin(y * 2.7 - t * 1.1);
      for (let j = 0; j < rp.length; j++) {
        const r = rp[j],
          a = t - r[2];
        if (a >= 2.4) continue;
        const dx = x - r[0],
          dy = y - r[1],
          q = Math.sqrt(dx * dx + dy * dy) - a * 2.2;
        h += 0.05 * r[3] * Math.sin(q * 7) * (1 - a / 2.4) * Math.exp(-Math.abs(q) * 2);
      }
      P[i + 2] = h;
    }
    U.fill(0);
    for (let i = 0; i < K.length; i += 3) {
      const a = K[i] * 3,
        b = K[i + 1] * 3,
        c = K[i + 2] * 3,
        ex = P[c] - P[b],
        ey = P[c + 1] - P[b + 1],
        ez = P[c + 2] - P[b + 2],
        fx = P[a] - P[b],
        fy = P[a + 1] - P[b + 1],
        fz = P[a + 2] - P[b + 2],
        nx = ey * fz - ez * fy,
        ny = ez * fx - ex * fz,
        nz = ex * fy - ey * fx;
      U[a] += nx; U[a + 1] += ny; U[a + 2] += nz; U[b] += nx; U[b + 1] += ny; U[b + 2] += nz; U[c] += nx; U[c + 1] += ny; U[c + 2] += nz;
    }
    for (let i = 0; i < U.length; i += 3) {
      const l = 1 / (Math.sqrt(U[i] * U[i] + U[i + 1] * U[i + 1] + U[i + 2] * U[i + 2]) || 1);
      U[i] *= l; U[i + 1] *= l; U[i + 2] *= l;
    }
    wp.needsUpdate = water.geometry.attributes.normal.needsUpdate = true;
    for (const [m, l, k, I] of up.fl) {
      const on = !k || Math.sin(t * 17) * Math.sin(t * 5.3) > -0.62;
      m.material.emissiveIntensity = on ? 4 : 0.3;
      l.intensity = on ? I : I * 0.15;
    }
    for (const [sp, o, x, z] of steam) {
      const q = (t * 0.14 + o) % 2.6;
      sp.position.set(x, 0.3 + q, z);
      sp.material.opacity = 0.07 * Math.sin((q / 2.6) * PI);
    }
  };
  return up;
}
