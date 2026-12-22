// Shared pieces for building the Gunfight maps: placed parts, containers, fences, signs, forklifts, crates.
import { T, Q, metal, poly, skin, glow, paint, uvBox, rbox, earth, rng } from './materials.js';
// draw parts in an object's own space: at(batch, x, y, z, turn).add(material, shape, ...)
export const at = (b, x, y, z, r = 0) => {
  const c = Math.cos(r),
    s = Math.sin(r);
  return {
    add(m, g, X = 0, Y = 0, Z = 0, rx = 0, ry = 0, rz = 0) {
      b.add(m, g, x + X * c + Z * s, y + Y, z - X * s + Z * c, rx, ry + r, rz);
      return this;
    },
  };
};
export const cyl = (r1, r2, h, n = 12, open = false) => new T.CylinderGeometry(r1, r2, h, n, 1, open);
export const flatDisc = (r, n = 16) => new T.CircleGeometry(r, n).rotateX(-Math.PI / 2);
// a thin, uneven film of water or oil
export const puddles = (s, b, spots) => {
  const m = new T.MeshStandardMaterial({
    color: '#0f1315',
    roughness: 0.04,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const [x, z, R, k] of spots) {
    const g = flatDisc(R, 26),
      p = g.attributes.position;
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        f = 0.7 + 0.22 * Math.sin(a * 2 + k) + 0.14 * Math.sin(a * 3 + k * 2.3) + 0.07 * Math.sin(a * 7 + k);
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f * 0.75);
    }
    b.add(m, g, x, 0.006 + (k % 1) * 0.004, z, 0, k);
  }
};
export const sky = (s, top, fog, d) => {
  s.background = new T.Color(top);
  s.fog = new T.FogExp2(fog, d);
};
export function sun(s, pos, HX, HZ, col, k, hemi) {
  s.add(new T.HemisphereLight(...hemi));
  const l = new T.DirectionalLight(col, k);
  l.position.set(...pos);
  s.add(l, l.target);
  if (Q.shadow) {
    l.castShadow = true;
    l.shadow.mapSize.setScalar(Q.shadow);
    const R = Math.hypot(HX, HZ) + 1;
    Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 2, far: 90 });
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.05;
  } else l.intensity = k * 0.45;
  return l;
}
export const sign = (t, bg, fg, w = 512, h = 160, em = 0, o = {}) => {
  const m = paint(
    (x) => {
      x.fillStyle = bg;
      x.fillRect(0, 0, w, h);
      if (o.edge) {
        x.strokeStyle = o.edge;
        x.lineWidth = h * 0.05;
        x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
      }
      x.fillStyle = fg;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      const L = t.split('|');
      x.font = `${h * (L.length > 1 ? 0.78 / L.length : 0.56)}px '${o.font || 'Saira Condensed'}'`;
      L.forEach((l, i) => x.fillText(l, w / 2, (h * (i + 0.55)) / L.length, w * 0.88));
      const r = rng(t.length * 7 + 1);
      for (let i = 0; i < 190; i++) {
        x.fillStyle = `rgba(25,20,14,${r() * 0.24})`;
        x.fillRect(r() * w, r() * h, r() * 60, r() * 4);
      }
    },
    w,
    h,
  );
  if (em) {
    m.emissive = new T.Color('#fff');
    m.emissiveMap = m.map;
    m.emissiveIntensity = em;
  }
  return m;
};
const dk = () => metal('#2b2d2c', 0.4);
// A 20 ft container. open: both ends off, so you can run through it
export const CL = 6.06,
  CW = 2.44,
  CH = 2.6;
export function container(b, x, y, z, r, col, id = '', open = false) {
  const p = at(b, x, y, z, r),
    m = metal(col, 0.22),
    d = dk(),
    W = CW / 2,
    L = CL / 2,
    N = 17;
  if (open) {
    for (const q of [-1, 1]) p.add(m, uvBox(0.07, CH, CL, 0.4), q * (W - 0.035), CH / 2, 0);
    p.add(m, uvBox(CW, 0.08, CL, 0.4), 0, CH - 0.04, 0);
    p.add(skin('#5d4a35', 0.9), uvBox(CW - 0.1, 0.06, CL, 0.5), 0, 0.03, 0);
    for (let i = 0; i < N; i++) for (const q of [-1, 1]) p.add(m, uvBox(0.05, CH - 0.3, 0.12), q * (W - 0.1), CH / 2, -L + 0.3 + (i * (CL - 0.6)) / (N - 1));
  } else {
    p.add(m, uvBox(CW - 0.08, CH - 0.06, CL - 0.08, 0.4), 0, CH / 2, 0);
    for (const q of [-1, 1]) p.add(d, uvBox(0.04, CH - 0.3, 0.05), q * 0.06, CH / 2, L + 0.01);
    for (const X of [-0.86, -0.36, 0.36, 0.86]) {
      p.add(metal('#8b8f90', 0.4), cyl(0.018, 0.018, CH - 0.35, 6), X, CH / 2, L + 0.04);
      p.add(d, uvBox(0.05, 0.05, 0.1), X, 1.05, L + 0.05);
    }
    for (let i = 0; i < 6; i++) p.add(m, uvBox(0.2, CH - 0.35, 0.04), -1 + i * 0.4, CH / 2, -L + 0.01);
  }
  for (let i = 0; i < N; i++)
    for (const q of [-1, 1]) p.add(m, uvBox(0.05, CH - 0.34, 0.15, 0.6), q * (W + (open ? 0 : -0.025)), CH / 2, -L + 0.3 + (i * (CL - 0.6)) / (N - 1));
  for (const q of [-1, 1]) {
    for (const e of [-1, 1]) p.add(d, uvBox(0.12, CH, 0.12), q * (W - 0.05), CH / 2, e * (L - 0.05));
    for (const Y of [0.07, CH - 0.07]) p.add(m, uvBox(0.1, 0.14, CL, 0.5), q * (W - 0.03), Y, 0);
    for (const Y of [0.07, CH - 0.07]) p.add(m, uvBox(CW, 0.14, 0.1, 0.5), 0, Y, q * (L - 0.03));
  }
  if (id) {
    const t = sign(id, col, '#e6e0d0', 256, 64, 0, { font: 'Saira Condensed' });
    for (const q of [-1, 1]) p.add(t, new T.PlaneGeometry(1.5, 0.36), q * (W + 0.06), CH - 0.5, q * 1.6, 0, (q * Math.PI) / 2);
  }
}
// see-through chain link
const link = () => {
  const m = paint(
    (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = '#aab0af';
      x.lineWidth = w * 0.075;
      for (const q of [-1, 0, 1]) {
        x.beginPath();
        x.moveTo(q * w, 0);
        x.lineTo(q * w + w, h);
        x.moveTo(q * w + w, 0);
        x.lineTo(q * w, h);
        x.stroke();
      }
    },
    64,
    64,
    { transparent: true, alphaTest: 0.04, depthWrite: false, side: T.DoubleSide, roughness: 0.5, metalness: 0.3 },
  );
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
  return m;
};
export function fences(s, b, runs, H = 2.9) {
  const m = link(),
    post = metal('#7d8385', 0.45),
    wire = metal('#9a9fa0', 0.3);
  for (const [x0, z0, x1, z1] of runs) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      r = Math.atan2(-(z1 - z0), x1 - x0),
      g = new T.PlaneGeometry(L, H),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L * 5.5, u.getY(i) * H * 5.5);
    const p = at(b, (x0 + x1) / 2, 0, (z0 + z1) / 2, r);
    p.add(m, g, 0, H / 2, 0);
    const n = Math.max(1, Math.round(L / 2.8));
    for (let i = 0; i <= n; i++) {
      const X = -L / 2 + (i * L) / n;
      p.add(post, cyl(0.045, 0.045, H + 0.15, 8), X, (H + 0.15) / 2, 0);
      p.add(post, uvBox(0.03, 0.45, 0.03), X, H + 0.3, 0.1, 0.5);
    }
    for (const Y of [0.06, H]) p.add(post, cyl(0.025, 0.025, L, 6), 0, Y, 0, 0, 0, Math.PI / 2);
    for (const k of [0, 1, 2]) p.add(wire, cyl(0.008, 0.008, L, 4), 0, H + 0.18 + k * 0.14, 0.05 + k * 0.08, 0, 0, Math.PI / 2);
  }
}
export function forklift(b, x, z, r) {
  const p = at(b, x, 0, z, r),
    y = metal('#c8921f', 0.5),
    k = metal('#26292b', 0.35),
    tyre = poly('#151617', 0.9);
  p.add(y, rbox(1.1, 0.62, 1.7, 0.08), 0, 0.62, -0.15)
    .add(k, rbox(1.12, 0.5, 0.5, 0.1), 0, 0.75, -0.95)
    .add(poly('#1d1e20', 0.7), rbox(0.5, 0.14, 0.5, 0.05), 0, 1, -0.2)
    .add(poly('#1d1e20', 0.7), rbox(0.5, 0.55, 0.12, 0.05), 0, 1.25, -0.48, -0.12);
  for (const q of [-1, 1]) {
    for (const e of [-0.85, 0.42]) p.add(k, uvBox(0.06, 1.25, 0.06), q * 0.5, 1.52, e, e > 0 ? -0.14 : 0);
    p.add(tyre, cyl(0.3, 0.3, 0.24, 16), q * 0.5, 0.3, 0.55, 0, 0, Math.PI / 2)
      .add(tyre, cyl(0.24, 0.24, 0.22, 16), q * 0.48, 0.24, -0.85, 0, 0, Math.PI / 2)
      .add(y, cyl(0.13, 0.13, 0.26, 10), q * 0.5, 0.3, 0.55, 0, 0, Math.PI / 2);
    p.add(k, uvBox(0.09, 2.1, 0.12), q * 0.32, 1.12, 0.92)
      .add(k, uvBox(0.1, 0.05, 1.1), q * 0.26, 0.1, 1.5)
      .add(k, uvBox(0.1, 0.5, 0.05), q * 0.26, 0.32, 0.98);
  }
  p.add(k, uvBox(1.08, 0.06, 1.35), 0, 2.16, -0.22);
  for (const Y of [0.5, 1.2, 2.1]) p.add(k, uvBox(0.7, 0.07, 0.08), 0, Y, 0.92);
  for (let i = 0; i < 4; i++) p.add(k, uvBox(0.03, 0.9, 0.03), -0.3 + i * 0.2, 0.95, 1);
  p.add(k, cyl(0.15, 0.15, 0.02, 14), 0, 1.2, 0.28, 0.9).add(glow('#ffb347', 1.6), cyl(0.05, 0.06, 0.08, 8), 0.3, 2.24, -0.6);
}
export function crate(b, x, y, z, s, r = 0, m = skin('#8a6a46', 0.88)) {
  const p = at(b, x, y, z, r),
    e = skin('#6b4f33', 0.9),
    h = s / 2;
  p.add(m, uvBox(s - 0.06, s - 0.06, s - 0.06, 0.9), 0, h, 0);
  for (const q of [-1, 1]) {
    for (const w of [-1, 1]) {
      p.add(e, uvBox(0.09, s, 0.09), q * (h - 0.04), h, w * (h - 0.04));
      for (const Y of [0.05, s - 0.05]) {
        p.add(e, uvBox(s, 0.09, 0.05), 0, Y, w * (h - 0.02));
        p.add(e, uvBox(0.05, 0.09, s), w * (h - 0.02), Y, 0);
      }
    }
    p.add(e, uvBox(0.03, s * 1.25, 0.09), q * (h - 0.02), h, 0, 0.78).add(e, uvBox(0.09, s * 1.25, 0.03), 0, h, q * (h - 0.02), 0, 0, 0.78);
  }
}
export function pallet(b, x, y, z, r = 0) {
  const p = at(b, x, y, z, r),
    w = skin('#7d613f', 0.92);
  for (let i = 0; i < 5; i++) p.add(w, uvBox(1.2, 0.025, 0.16), 0, 0.135, -0.42 + i * 0.21);
  for (const q of [-0.5, 0, 0.5]) p.add(w, uvBox(0.1, 0.11, 1), q, 0.06, 0);
}
export const steps = (x, z, dx, dz, n, top, w, k = 'step') =>
  Array.from({ length: n }, (_, i) => {
    const h = (top * (i + 1)) / n;
    return { x: x + dx * i, z: z + dz * i, w: dx ? Math.abs(dx) : w, d: dz ? Math.abs(dz) : w, h, b: Math.max(0, h - 0.32), k };
  });
export const rim = (x0, x1, z0, z1, h = 9) =>
  [
    { x: (x0 + x1) / 2, z: z0 - 0.5, w: x1 - x0 + 2, d: 1, h },
    { x: (x0 + x1) / 2, z: z1 + 0.5, w: x1 - x0 + 2, d: 1, h },
    { x: x0 - 0.5, z: (z0 + z1) / 2, w: 1, d: z1 - z0 + 2, h },
    { x: x1 + 0.5, z: (z0 + z1) / 2, w: 1, d: z1 - z0 + 2, h },
  ].map((o) => ({ ...o, k: 'rim', soft: true }));
export { earth };
