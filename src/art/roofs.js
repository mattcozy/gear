// Holes in the indoor roofs: caved-in concrete with bent bars and a net, or a smashed skylight, with the sky above and pale light falling through. All of it is painted light: a real lamp would cost every surface in the map.
import { T, uvBox, metal, rng } from './materials.js';

/** the stretches of lo..hi that no opening crosses. `cuts` are [from, to] */
export const spans = (lo, hi, cuts) => cuts.reduce((l, [a, b]) => l.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([m, n]) => n - m > 0.05))), [[lo, hi]]);
/** where the openings cut a line running along x at depth z, or along z at x. `pad` keeps it clear of the edge */
export const cutX = (gaps, z, pad = 0.05) => gaps.filter((g) => Math.abs(z - g.z) < g.d / 2 + pad).map((g) => [g.x - g.w / 2 - pad, g.x + g.w / 2 + pad]);
export const cutZ = (gaps, x, pad = 0.05) => gaps.filter((g) => Math.abs(x - g.x) < g.w / 2 + pad).map((g) => [g.z - g.d / 2 - pad, g.z + g.d / 2 + pad]);
/** does something this big at x, z hang where the sky should be */
export const open = (gaps, x, z, w = 0, d = w) => gaps.some((g) => Math.abs(x - g.x) < (g.w + w) / 2 && Math.abs(z - g.z) < (g.d + d) / 2);

const draw = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  },
  light = (map, color) => new T.MeshBasicMaterial({ map, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true }),
  /** four-cornered sheets in one mesh: each is corners a b c d with their picture coordinates */
  sheets = (list, m) => {
    const p = [],
      u = [];
    for (const q of list) for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i].slice(0, 3)), u.push(q[i][3], q[i][4]);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    return new T.Mesh(g, m);
  };

/**
 * `o.kinds` says 'hole' or 'glass' for each opening, `o.lean` how far the light drifts per metre it falls, `o.pool` a sunken patch of floor as [x0, x1, z0, z1, height],
 * `o.sky` [overhead, cloud, horizon], `o.light` the colour that falls through
 */
export function roofs(s, b, map, B, o) {
  const r = rng(907),
    gaps = map.gaps,
    bar = metal('#5a4334', 0.8),
    frame = metal('#6b7274', 0.5),
    shards = [],
    beams = [],
    pools = [];
  for (const q of map.solids) if (q.kind === 'ceiling' && !q.soft) b.add(o.slab, uvBox(q.w, 0.2, q.d, 0.16), q.x, B + 0.1, q.z);
  gaps.forEach((g, n) => {
    const x0 = g.x - g.w / 2,
      x1 = g.x + g.w / 2,
      z0 = g.z - g.d / 2,
      z1 = g.z + g.d / 2,
      hole = o.kinds[n] === 'hole',
      net = hole ? 0.4 : 0.5;
    for (let x = x0 + net / 2; x < x1; x += net) b.add(bar, uvBox(0.014, 0.014, g.d), x, B + 0.3, g.z);
    for (let z = z0 + net / 2; z < z1; z += net) b.add(bar, uvBox(g.w, 0.014, 0.014), g.x, B + 0.312, z);
    // round the edge: [middle of the side, which way is in, how long]
    for (const [ex, ez, ix, iz, L] of [
      [g.x, z0, 0, 1, g.w],
      [g.x, z1, 0, -1, g.w],
      [x0, g.z, 1, 0, g.d],
      [x1, g.z, -1, 0, g.d],
    ]) {
      const put = (m, w, h, d, along, into, y, rx = 0, ry = 0, rz = 0) => b.add(m, uvBox(ix ? d : w, h, ix ? w : d, 0.5), ex + (ix ? ix * into : along), B + y, ez + (iz ? iz * into : along), rx, ry, rz);
      if (hole) {
        for (let a = -L / 2; a < L / 2; ) {
          const w = 0.22 + r() * 0.5,
            d = 0.06 + r() * r() * 0.34;
          put(o.broken, w + 0.04, 0.12 + r() * 0.16, d, Math.min(a + w / 2, L / 2 - w / 2), d / 2 - 0.02, 0.04 + r() * 0.12, (r() - 0.5) * 0.3, (r() - 0.5) * 0.25, (r() - 0.5) * 0.25);
          a += w;
        }
        // reinforcing bars, bent the way it fell
        for (let a = -L / 2 + 0.2; a < L / 2 - 0.1; a += 0.32 + r() * 0.3) {
          const l = 0.35 + r() * 0.75,
            dip = 0.1 + r() * 0.5,
            k = (r() - 0.5) * 0.5,
            at = (t, y) => new T.Vector3(ex + (ix ? ix * t * l : a + k * t), B + y, ez + (iz ? iz * t * l : a + k * t));
          b.add(bar, new T.TubeGeometry(new T.CatmullRomCurve3([at(-0.1, 0.1), at(0.35, 0.09), at(0.75, 0.02 - dip * 0.3), at(1, -dip)]), 7, 0.011, 4));
        }
        // one slab still hanging on by its bars
        const a = (r() - 0.5) * L * 0.6;
        put(o.broken, 0.7 + r() * 0.4, 0.13, 0.46, a, 0.2, -0.17, iz * 0.95, 0, -ix * 0.95);
        for (let i = 0; i < 9; i++) {
          const k = 0.06 + r() * 0.16,
            x = g.x + (r() - 0.5) * g.w,
            z = g.z + (r() - 0.5) * g.d;
          b.add(o.broken, uvBox(k * 1.5, k * 0.6, k), x, (map.ground?.(x, z) ?? 0) + k * 0.2, z, r(), r() * 6);
        }
      } else {
        put(frame, L + 0.16, 0.5, 0.09, 0, -0.035, 0.19);
        put(frame, L + 0.1, 0.05, 0.16, 0, 0.04, -0.03);
      }
    }
    if (!hole) {
      const nx = Math.max(2, Math.round(g.w / 1.35)),
        nz = Math.max(2, Math.round(g.d / 1.35)),
        w = g.w / nx,
        d = g.d / nz,
        y = B + 0.4;
      for (let i = 1; i < nx; i++) b.add(frame, uvBox(0.06, 0.09, g.d), x0 + i * w, y, g.z);
      for (let i = 1; i < nz; i++) b.add(frame, uvBox(g.w, 0.07, 0.05), g.x, y, z0 + i * d);
      // what is left of the glass: teeth round the edge of each pane
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++)
          for (let k = 0; k < 4; k++) {
            if (r() < 0.2) continue;
            const sx = k & 1 ? 1 : -1,
              sz = k & 2 ? 1 : -1,
              X = x0 + (i + 0.5 + sx * 0.48) * w,
              Z = z0 + (j + 0.5 + sz * 0.48) * d;
            shards.push(X, y, Z, X - sx * w * (0.2 + r() * 0.6), y, Z - sz * 0.03, X - sx * w * r() * 0.25, y, Z - sz * d * (0.2 + r() * 0.55));
          }
    }
    // the light: sheets hung in the opening, then the bright place on the floor
    const fall = B + 0.2,
      dx = o.lean[0] * fall,
      dz = o.lean[1] * fall;
    for (const k of [0.3, 0.7]) {
      const X = x0 + g.w * k,
        Z = z0 + g.d * k;
      beams.push([[X, fall, z0, 0, 1], [X, fall, z1, 1, 1], [X + dx, 0, z1 + dz, 1, 0], [X + dx, 0, z0 + dz, 0, 0]], [[x0, fall, Z, 0, 1], [x1, fall, Z, 1, 1], [x1 + dx, 0, Z + dz, 1, 0], [x0 + dx, 0, Z + dz, 0, 0]]);
    }
    const lay = (a0, a1, c0, c1, y) => {
        if (a1 <= a0 || c1 <= c0) return;
        const u = (x) => ((x - x0 - dx) / g.w) * 0.49 + (hole ? 0.505 : 0.005),
          v = (z) => (z - z0 - dz) / g.d;
        pools.push([[a0, y, c0, u(a0), v(c0)], [a0, y, c1, u(a0), v(c1)], [a1, y, c1, u(a1), v(c1)], [a1, y, c0, u(a1), v(c0)]]);
      },
      [a0, a1, c0, c1] = [x0 + dx, x1 + dx, z0 + dz, z1 + dz],
      p = o.pool;
    if (!p || a0 >= p[1] || a1 <= p[0]) lay(a0, a1, c0, c1, 0.03);
    else {
      const m0 = Math.max(a0, p[0]),
        m1 = Math.min(a1, p[1]);
      lay(a0, p[0], c0, c1, 0.045);
      lay(p[1], a1, c0, c1, 0.045);
      lay(m0, m1, c0, Math.min(c1, p[2]), 0.045);
      lay(m0, m1, Math.max(c0, p[3]), c1, 0.045);
      lay(m0, m1, Math.max(c0, p[2]), Math.min(c1, p[3]), p[4]);
    }
  });
  const fade = draw(64, 64, (x) => {
      const im = x.createImageData(64, 64);
      for (let i = 0; i < 4096; i++) {
        const u = (i % 64) / 63,
          v = Math.floor(i / 64) / 63,
          k = Math.sin(u * Math.PI) ** 1.3 * (1 - v) ** 0.8 * Math.min(1, v * 9);
        im.data.set([k * 255, k * 255, k * 255, 255], i * 4);
      }
      x.putImageData(im, 0, 0);
    }),
    spot = draw(512, 256, (x) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, 512, 256);
      x.filter = 'blur(9px)';
      x.fillStyle = '#fff';
      x.fillRect(22, 22, 212, 212);
      x.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283,
          k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        x.lineTo(384 + Math.cos(a) * k * (78 + r() * 26), 128 + Math.sin(a) * k * (78 + r() * 26));
      }
      x.fill();
      x.filter = 'blur(3px)';
      x.fillStyle = 'rgba(0,0,0,.75)';
      for (let i = 1; i < 4; i++) x.fillRect(i * 64 - 4, 0, 8, 256), x.fillRect(0, i * 64 - 4, 256, 8);
      x.fillStyle = 'rgba(0,0,0,.3)';
      for (let i = 1; i < 14; i++) x.fillRect(256, i * 18, 256, 3), x.fillRect(256 + i * 18, 0, 3, 256);
    });
  const beam = sheets(beams, light(fade, new T.Color(o.light).multiplyScalar(0.075))),
    pool = sheets(pools, light(spot, new T.Color(o.light).multiplyScalar(0.13)));
  beam.renderOrder = 3;
  pool.renderOrder = 2;
  const sg = new T.BufferGeometry();
  sg.setAttribute('position', new T.Float32BufferAttribute(shards, 3));
  s.add(beam, pool, new T.Mesh(sg, new T.MeshBasicMaterial({ color: '#a9c4cc', transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, forceSinglePass: true })));
  // the sky: a bowl with the picture laid flat over it, so it looks right straight up, where you see it from in here
  const [zen, cloud, hor] = o.sky,
    dome = new T.SphereGeometry(170, 24, 8, 0, 6.2832, 0, Math.PI / 2),
    P = dome.attributes.position,
    U = dome.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 + P.getX(i) / 342, 0.5 + P.getZ(i) / 342);
  const m = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({
      fog: false,
      side: T.BackSide,
      depthWrite: false,
      map: draw(512, 512, (x) => {
        x.fillStyle = zen;
        x.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 190; i++) {
          const X = r() * 512,
            Y = r() * 512,
            R = 14 + r() * 46,
            g = x.createRadialGradient(0, 0, 0, 0, 0, R);
          g.addColorStop(0, cloud + (r() < 0.5 ? '30' : '1c'));
          g.addColorStop(1, cloud + '00');
          x.save();
          x.translate(X, Y);
          x.rotate(0.5);
          x.scale(1.9, 0.75);
          x.fillStyle = g;
          x.fillRect(-R, -R, R * 2, R * 2);
          x.restore();
        }
        const g = x.createRadialGradient(256, 256, 150, 256, 256, 256);
        g.addColorStop(0, hor + '00');
        g.addColorStop(1, hor);
        x.fillStyle = g;
        x.fillRect(0, 0, 512, 512);
      }),
    }),
  );
  m.renderOrder = 1;
  s.add(m);
}
