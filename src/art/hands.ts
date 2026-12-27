// Gloves, cuffs and sleeves: the same pair on every gun, for every gesture. A hand is grown as one skin over its bones, so fingers run into the palm,
// leather creases at each joint and the back is padded. Everything about it is worked out once for each way of holding something, then shared.
import * as T from 'three';
import { Q, cloth, poly } from './materials.js';

type V3 = [number, number, number];
const BASE = '#c8c8c8', LIFT = 1 / new T.Color(BASE).r, tone = (h: string) => new T.Color(h).multiplyScalar(LIFT), clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LEATHER = tone('#45474a'), PAD = tone('#26282b'), THREAD = tone('#8d8b82'), CLOTH = tone('#686a5e'), CUFF = tone('#53564e');
/** the guns' own polymer and cloth, a shade for every corner: nothing here needs a shader of its own */
/** cloth's own weave laid into the glove's material, so both draw with one shader */
const woven = () => { const m = poly(BASE, 0.7).clone() as T.MeshStandardMaterial, c = cloth(BASE) as T.MeshStandardMaterial; m.vertexColors = true; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'] as const) if (m[k] && c[k]) m[k] = c[k]; m.normalScale.copy(c.normalScale); m.roughness = c.roughness; return m; };
let mats: { skin: T.Material; wool: T.Material } | null = null;
const made = () => (mats ??= { skin: Object.assign(poly(BASE, 0.7).clone(), { vertexColors: true }) as T.Material, wool: woven() });

/* ---------- one hand, as distances. Bones come in chains; pads and the palm are soft boxes ---------- */
interface Bone { a: V3; b: V3; r: number; r2: number; /** which finger: creases go where its bones meet */ f: number }
interface Box { c: V3; h: V3; r: number; k: number; pad?: boolean; tip?: number }
interface Hand { bones: Bone[]; boxes: Box[]; wrist: V3; /** which way the back of the hand faces, for the stitching */ back: V3 }
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
let near = 0, along = 0, joint = 0;
function bone(B: Bone, x: number, y: number, z: number) {
  const dx = B.b[0] - B.a[0], dy = B.b[1] - B.a[1], dz = B.b[2] - B.a[2], px = x - B.a[0], py = y - B.a[1], pz = z - B.a[2], l2 = dx * dx + dy * dy + dz * dz, raw = (px * dx + py * dy + pz * dz) / l2, t = raw < 0 ? 0 : raw > 1 ? 1 : raw, l = Math.sqrt(l2); along = raw * l; joint = l;
  // fuller in the middle of each bone, drawn in at the joints
  const r = B.r + (B.r2 - B.r) * t + 0.0009 * Math.sin(t * Math.PI) - 0.0004; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t; return Math.sqrt(ex * ex + ey * ey + ez * ez) - r;
}
function box(B: Box, x: number, y: number, z: number) {
  let py = y - B.c[1], pz = z - B.c[2]; const px = x - B.c[0]; if (B.tip) { const c = Math.cos(-B.tip), s = Math.sin(-B.tip), q = py * c - pz * s; pz = py * s + pz * c; py = q; }
  const qx = Math.abs(px) - B.h[0] + B.r, qy = Math.abs(py) - B.h[1] + B.r, qz = Math.abs(pz) - B.h[2] + B.r; near = pz; const ax = qx > 0 ? qx : 0, ay = qy > 0 ? qy : 0, az = qz > 0 ? qz : 0; return Math.sqrt(ax * ax + ay * ay + az * az) + Math.min(Math.max(qx, qy, qz), 0) - B.r;
}
const chain = [1, 1, 1, 1, 1];
/** 0 plain leather, 1 padding, 2 thread, and how deep in a crease */
const skin = { d: 0, pad: 0, thread: 0, fold: 0 };
function measure(H: Hand, x: number, y: number, z: number, fine: boolean) {
  let palm = 1, out = 1, fold = 0, pad = 0, padD = 1; chain.fill(1);
  for (const B of H.boxes) if (!B.pad) palm = Math.min(palm, 1) === 1 && palm === 1 ? box(B, x, y, z) : smin(palm, box(B, x, y, z), B.k);
  for (const B of H.bones) {
    let d = bone(B, x, y, z); if (fine && d < 0.004) {
      // two tight creases either side of every joint, and a seam round each fingertip
      const e = Math.min(Math.abs(along), Math.abs(along - joint)), c = Math.exp(-(((e - 0.001) / 0.0013) ** 2)) + 0.6 * Math.exp(-(((e - 0.0054) / 0.0012) ** 2)); d += c * 0.0015; if (c > fold && d < 0.002) fold = c;
    } chain[B.f] = chain[B.f] === 1 ? d : smin(chain[B.f], d, 0.0035);
  }
  let hand = 1; for (const d of chain) hand = hand === 1 ? d : smin(hand, d, 0.0022); out = palm === 1 ? hand : smin(palm, hand, 0.012);
  // leather pulls into long soft folds where the palm bends
  if (fine && out < 0.006) { /* sharp-bottomed creases that run out from the thumb and across the heel */ const w = Math.abs(Math.sin(x * 62 + z * 118 + y * 40 + Math.sin(y * 90 + x * 50) * 0.9)), v = Math.abs(Math.sin(y * 105 - z * 48 + 0.7 + Math.sin(z * 80) * 0.8)), k = ramp(-0.002, 0.01, hand - palm), c = k * Math.max(Math.exp(-((w / 0.16) ** 2)), 0.7 * Math.exp(-((v / 0.13) ** 2))); out += c * 0.0015; fold = Math.max(fold, c * 0.85); }
  for (const B of H.boxes) if (B.pad) {
    let d = box(B, x, y, z); if (fine && d < 0.003) { const ribs = B.h[2] > 0.014 || B.h[1] > 0.014 ? Math.abs(((near / 0.0105) % 1 + 1) % 1 - 0.5) : 0.5; if (B.h[2] > 0.014) d += 0.0011 * Math.exp(-((ribs / 0.09) ** 2)); if (ribs < 0.07 && B.h[2] > 0.014) fold = Math.max(fold, 0.7); }
    padD = Math.min(padD, d);
  }
  if (padD < out + 0.0006) pad = 1; skin.thread = 0; if (fine && !pad && padD < out + 0.0026 && padD < 0.004) fold = Math.max(fold, 0.8); skin.d = padD === 1 ? out : smin(out, padD, 0.0014); skin.pad = pad; skin.fold = fold; return skin.d;
}

/** the skin itself: a net drawn over the distances, one corner for every cell the surface passes through */
function grow(H: Hand, step: number): T.BufferGeometry {
  const lo: V3 = [1, 1, 1], hi: V3 = [-1, -1, -1], put = (p: V3, r: number) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } }; for (const b of H.bones) { put(b.a, b.r + 0.004); put(b.b, b.r2 + 0.004); } for (const b of H.boxes) put(b.c, Math.max(...b.h) + 0.004);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 2), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), J = 4, bx = Math.ceil(nx / J), by = Math.ceil(ny / J), near_: (Hand | null)[] = [], reach = step * J * 1.8 + 0.022;
  /** only the bones close to a block can shape it, so each block keeps its own short list */
  const local = (x: number, y: number, z: number): Hand => ({ bones: H.bones.filter((b) => bone(b, x, y, z) < reach), boxes: H.boxes.filter((b) => box(b, x, y, z) < reach), wrist: H.wrist, back: H.back });
  // far from the surface nothing needs to be exact, so whole blocks are skipped
  for (let k = 0; k < nz; k += J) for (let j = 0; j < ny; j += J) for (let i = 0; i < nx; i += J) { const m = (J - 1) / 2, mx = lo[0] + (i + m) * step, my = lo[1] + (j + m) * step, mz = lo[2] + (k + m) * step, d = measure(H, mx, my, mz, false), far = Math.abs(d) > step * J * 0.95 + 0.003, h = far ? null : local(mx, my, mz); near_[i / J + bx * (j / J + by * (k / J))] = h; for (let c = k; c < Math.min(nz, k + J); c++) for (let b = j; b < Math.min(ny, j + J); b++) for (let a = i; a < Math.min(nx, i + J); a++) { let v = d; if (!far) { const X = lo[0] + a * step, Y = lo[1] + b * step, Z = lo[2] + c * step; v = measure(h!, X, Y, Z, false); if (v < 0.0025 && v > -0.0045) v = measure(h!, X, Y, Z, true); } D[at(a, b, c)] = v; } }
  const id = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], idx: number[] = [], g: number[] = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0; for (let c = 0; c < 8; c++) { g[c] = D[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (g[c] < 0) inside++; } if (!inside || inside === 8) continue; let x = 0, y = 0, z = 0, m = 0;
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { const b = a | e; if (a & e || g[a] < 0 === g[b] < 0) continue; const t = g[a] / (g[a] - g[b]); x += (a & 1) + (e === 1 ? t : 0); y += ((a >> 1) & 1) + (e === 2 ? t : 0); z += (a >> 2) + (e === 4 ? t : 0); m++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = D[at(i, j, k)] < 0; if (o !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o); if (o !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o); if (o !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o); }
  const N: number[] = [], C: number[] = [], U: number[] = [], e = step * 0.35, c = new T.Color();
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], h = near_[Math.floor((x - lo[0]) / step / J) + bx * (Math.floor((y - lo[1]) / step / J) + by * Math.floor((z - lo[2]) / step / J))] ?? H; const p = measure(h, x + e, y - e, z - e, true), q = measure(h, x - e, y - e, z + e, true), r = measure(h, x - e, y + e, z - e, true), v = measure(h, x + e, y + e, z + e, true); let a = p - q - r + v, b = -p - q + r + v, d = -p + q - r + v; const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l; N.push(a, b, d);
    // how open the leather is just there: between fingers and in folds it goes dark
    const open = clamp(measure(h, x + a * 0.008, y + b * 0.008, z + d * 0.008, false) / 0.008, 0, 1), tight = clamp(measure(h, x + a * 0.003, y + b * 0.003, z + d * 0.003, true) / 0.003, 0, 1); measure(h, x, y, z, true);
    const rub = ramp(0.0, 0.8, tight) * 0.28, k = (0.3 + 0.7 * open) * (0.6 + 0.4 * tight) * (1 - 0.62 * skin.fold) * (0.94 + rub); c.copy(skin.thread ? THREAD : skin.pad ? PAD : LEATHER).multiplyScalar(k); C.push(c.r, c.g, c.b);
    const X = Math.abs(a), Y = Math.abs(b), Z = Math.abs(d); if (Y > X && Y > Z) U.push(x * 24, z * 24); else if (X > Z) U.push(z * 24, y * 24); else U.push(x * 24, y * 24);
  }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(idx); return G;
}

/* ---------- three ways to hold on. `s` is 1 for a right hand, -1 for a left. The bones are where the guns expect fingers ---------- */
type Kind = 'grip' | 'lean' | 'wrist' | 'under';
function pose(kind: Kind, s: number): Hand {
  const bones: Bone[] = [], boxes: Box[] = [], P = (x: number, y: number, z: number): V3 => [x * s, y, z], chain = (f: number, r: number, r2: number, ...at: V3[]) => at.slice(1).forEach((b, i) => { const n = at.length - 1, q = (k: number) => r + ((r2 - r) * k) / n; bones.push({ a: at[i], b, r: q(i), r2: q(i + 1), f }); }), palm = (h: V3, c: V3, r: number, k = 0.014, tip = 0) => boxes.push({ h, c, r, k, tip }), pad = (h: V3, c: V3, r = 0.003, tip = 0) => boxes.push({ h, c, r, k: 0.002, pad: true, tip });
  if (kind === 'under') {
    palm([0.034, 0.0155, 0.045], P(0, -0.03, 0.006), 0.014); palm([0.0165, 0.02, 0.031], P(0.026, -0.02, 0.024), 0.015); palm([0.018, 0.018, 0.02], P(0.022, -0.036, 0.046), 0.016, 0.02);
    for (let f = 0; f < 4; f++) { const z = -0.034 + f * 0.0205; chain(f, 0.0112, 0.0098, P(-0.012, -0.034, z), P(-0.034, -0.018, z - 0.003), P(-0.036, 0.008, z - 0.005), P(-0.031, 0.022, z - 0.006)); }
    chain(4, 0.0138, 0.0112, P(0.03, -0.024, 0.03), P(0.039, 0.004, -0.004), P(0.036, 0.024, -0.026)); pad([0.022, 0.003, 0.027], P(-0.002, -0.0465, 0.008)); pad([0.003, 0.013, 0.02], P(0.0435, -0.02, 0.026)); return { bones, boxes, wrist: P(0.022, -0.038, 0.05), back: [0, -1, 0] };
  }
  if (kind === 'wrist') {
    palm([0.0135, 0.052, 0.035], P(0.036, 0.022, 0.012), 0.012, 0.014, -0.25); palm([0.0155, 0.025, 0.03], P(0.03, 0.062, 0.012), 0.014); palm([0.016, 0.026, 0.02], P(0.036, 0.012, 0.044), 0.015, 0.02);
    for (let f = 0; f < 4; f++) { const y = 0.024 - f * 0.021, z = y * 0.45 - 0.012, r = 0.012 - (f === 3 ? 0.0014 : 0); chain(f, r, r - 0.0012, P(0.04, y, -0.014 + z), P(0.024, y, -0.036 + z), P(-0.022, y - 0.001, -0.036 + z), P(-0.036, y - 0.002, -0.006 + z)); pad([0.0115, 0.0072, 0.0035], P(0.002, y, -0.0465 + z), 0.0026); }
    chain(4, 0.0152, 0.013, P(0.034, 0.074, 0.022), P(0.006, 0.094, -0.004), P(-0.03, 0.078, -0.026)); pad([0.0035, 0.028, 0.021], P(0.05, 0.03, 0.014), 0.003, -0.25); return { bones, boxes, wrist: P(0.036, 0.012, 0.056), back: [s, 0, 0] };
  }
  const lean = kind === 'lean' ? -0.28 : 0, k = (y: number) => -y * lean; palm([0.0155, 0.042, 0.032], P(0.029, 0.004, 0.012 + k(0.004)), 0.013); palm([0.0265, 0.0225, 0.0185], P(0.014, 0.032, 0.036 + k(0.03)), 0.015); palm([0.016, 0.022, 0.018], P(0.026, -0.002, 0.04), 0.015, 0.02);
  for (let f = 0; f < 4; f++) { const y = 0.031 - f * 0.0205, z = k(y), r = 0.0112 - (f === 3 ? 0.0014 : 0); chain(f, r, r - 0.001, P(0.032, y, -0.016 + z), P(0.018, y, -0.036 + z), P(-0.013, y - 0.001, -0.035 + z), P(-0.027, y - 0.002, -0.014 + z)); pad([0.0085, 0.0068, 0.0034], P(0.004, y, -0.0445 + z), 0.0026); }
  chain(4, 0.0134, 0.011, P(0.014, 0.042, 0.036), P(-0.02, 0.046, 0.012), P(-0.03, 0.042, -0.014)); pad([0.0034, 0.022, 0.021], P(0.0445, 0.01, 0.012)); return { bones, boxes, wrist: P(0.024, -0.004, 0.05), back: [s, 0, 0] };
}

/* ---------- the arm behind it: the glove's own wrist and strap, a stitched cuff, and a sleeve that hangs in folds and widens to the elbow ---------- */
function tube(rows: number, turns: number, l: number, from: number, shape: (t: number, a: number) => number, shade: (t: number, a: number, dip: number) => T.Color, turn: T.Quaternion, at: T.Vector3): T.BufferGeometry {
  const P: number[] = [], C: number[] = [], U: number[] = [], idx: number[] = [], v = new T.Vector3();
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= turns; j++) { const t = i / rows, a = (j / turns) * Math.PI * 2, r = shape(t, a); v.set(Math.cos(a) * r, from + t * l, Math.sin(a) * r).applyQuaternion(turn).add(at); P.push(v.x, v.y, v.z); const c = shade(t, a, r); C.push(c.r, c.g, c.b); U.push((j / turns) * 4, (from + t * l) * 14); if (i < rows && j < turns) { const q = i * (turns + 1) + j; idx.push(q, q + turns + 1, q + 1, q + 1, q + turns + 1, q + turns + 2); } }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(idx); G.computeVertexNormals();
  // the join down the back must not show
  const n = G.attributes.normal; for (let i = 0; i <= rows; i++) { const a = i * (turns + 1), b = a + turns; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return G;
}
const c0 = new T.Color();
function limb(w: V3, elbow: V3, tint: string, lite: boolean): [T.BufferGeometry, T.BufferGeometry] {
  const A = new T.Vector3(...w), d = new T.Vector3(...elbow).sub(A), l = d.length(), turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), n = lite ? 14 : 34, band = tone(tint), CUT = 0.052, HEM = 0.082, g = (x: number, m: number, s: number) => Math.exp(-(((x - m) / s) ** 2));
  // where the seam runs, so that it faces up and toward you
  const up = new T.Vector3(0, 0.8, 0.6).applyQuaternion(turn.clone().invert()), S = Math.atan2(up.z, up.x) + 0.5, off = (a: number, b: number) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const glove = tube(lite ? 4 : 36, n, 0.082, -0.022, (t, a) => { const y = t * 0.082; return 0.0262 + 0.004 * t + 0.0016 * g(y, 0.051, 0.006) - 0.0011 * (g(y, 0.0425, 0.0016) + g(y, 0.034, 0.0015) + g(y, 0.0265, 0.0015)) - (lite ? 0 : 0.0009 * Math.max(0, Math.sin(a * 5 + Math.sin(a * 2) + y * 160)) * (y < 0.03 ? 1 : 0)); }, (t) => { const y = t * 0.082; return c0.copy(y > 0.045 && y < 0.057 ? band : LEATHER).multiplyScalar(0.95 - 0.45 * Math.min(1, g(y, 0.0425, 0.0022) + g(y, 0.034, 0.002) + g(y, 0.0265, 0.002)) - 0.4 * ramp(0.066, 0.078, y)); }, turn, A);
  // the cuff: heavy cloth, a rolled edge at either end and a row of stitches inside each
  const stitch = (x: number, m: number, a: number) => !lite && Math.abs(x - m) < 0.0018 && Math.sin(a * 21) > -0.3, cuff = tube(lite ? 5 : 28, lite ? 14 : 72, HEM, CUT - 0.002, (t, a) => { const y = t * HEM; if (t === 0) return 0.032; return 0.0405 + t * 0.0045 + 0.0016 * g(y, 0.004, 0.003) + 0.0012 * g(y, HEM - 0.004, 0.003) - 0.0009 * (g(y, 0.0095, 0.0012) + g(y, HEM - 0.0095, 0.0012)) + 0.0011 * Math.sin(a * 3 + y * 40) + 0.0007 * Math.sin(a * 5 - y * 70) + 0.0016 * g(off(a, S), 0, 0.09); }, (t, a) => { const y = t * HEM; return c0.copy(stitch(y, 0.0095, a) || stitch(y, HEM - 0.0095, a) ? THREAD : CUFF).multiplyScalar((t === 0 ? 0.25 : 1) * (0.9 + 0.12 * Math.sin(a * 3 + y * 40)) * (off(a, S - 0.1) < 0.05 ? 0.6 : 1)); }, turn, A);
  // the sleeve bunches where it meets the cuff, then falls in long slanting folds
  const L = l - CUT - HEM * 0.8, fold = (t: number, a: number) => { const y = t * L, bunch = Math.exp(-y / 0.05); return bunch * (0.6 * Math.sin(y * 210 + Math.sin(a * 2 + 0.6) * 1.9) + 0.3 * Math.sin(a * 4 + y * 120)) + (1 - bunch * 0.6) * (0.75 * Math.sin(a * 2 + y * 34 + Math.sin(a + y * 11) * 1.5) + 0.35 * Math.sin(a * 3 - y * 52 + 1.7)); };
  const sharp = (f: number) => (f > 0 ? f : f * (1 - 0.35 * f * f)), sleeve = tube(lite ? 12 : 44, lite ? 16 : 44, L, CUT + HEM * 0.8, (t, a) => (t === 0 ? 0.04 : 0.0475 + 0.034 * ramp(-0.15, 1, t) + sharp(fold(t, a)) * (0.0034 + 0.0016 * t) + 0.0022 * g(off(a, S), 0, 0.07)), (t, a) => { const f = fold(t, a), y = t * L, s = off(a, S); return c0.copy(!lite && (Math.abs(s - 0.075) < 0.028 && Math.sin(y * 900) > -0.1) ? THREAD : CLOTH).multiplyScalar((t === 0 ? 0.2 : 1) * clamp(0.86 + 0.3 * f, 0.4, 1.22) * (Math.abs(s) < 0.022 ? 0.5 : 1) * (0.55 + 0.45 * ramp(0, 0.03, t))); }, turn, A);
  return [glove, join([cuff, sleeve])];
}
function join(all: T.BufferGeometry[]): T.BufferGeometry { const G = new T.BufferGeometry(), idx: number[] = []; let n = 0; for (const g of all) { for (const i of g.index!.array) idx.push(i + n); n += g.attributes.position.count; } for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]] as const) { const out = new Float32Array(n * w); let o = 0; for (const g of all) { out.set(g.attributes[k].array as Float32Array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new T.BufferAttribute(out, w)); } G.setIndex(idx); return G; }

const kept = new Map<string, [T.BufferGeometry, T.BufferGeometry]>(), hands = new Map<string, T.BufferGeometry>();
interface Hands { lh: number[]; rh: number[]; lm?: string; rm?: string; elbow?: number[] }
/** side: 1 for the right arm, -1 for the left. They are separate so the left hand can go for the magazine. */
export function arm(u_: object, tint: string, side: number): T.Group {
  const u = u_ as Hands, right = side > 0, rm = u.rm ?? (u.lm === 'under' ? 'wrist' : 'grip'), kind: Kind = right ? (rm === 'wrist' ? 'wrist' : 'lean') : u.lm === 'under' ? 'under' : 'grip', lite = Q.lite || Q.level < 1, e = !right && u.elbow ? (u.elbow as V3) : right ? ([0.15, -0.19, 0.34] as V3) : ([-0.36, -0.27, 0.32] as V3), key = [kind, side, tint, lite, e].join(); let had = kept.get(key);
  if (!had) { const H = pose(kind, right ? 1 : -1), w = H.wrist, [glove, cloth_] = limb(w, [w[0] + e[0], w[1] + e[1], w[2] + e[2]], tint, lite), step = lite ? 0.0054 : Q.level > 1 ? 0.0029 : 0.0034, k = [kind, side, step].join(); let hand = hands.get(k); if (!hand) hands.set(k, (hand = grow(H, step))); kept.set(key, (had = [join([hand, glove]), cloth_])); }
  const M = made(), g = new T.Group(), at = right ? u.rh : u.lh, one = (q: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(q, m); o.castShadow = false; o.receiveShadow = true; g.add(o); }; one(had[0], M.skin); one(had[1], M.wool); g.children.forEach((o) => o.position.set(at[0], at[1], at[2]));
  // where the forearm runs, for anything strapped to it: a point past the cuff, and the way to the hand
  if (!right) { const w = pose(kind, -1).wrist, l = Math.hypot(...e); g.userData.fore = { at: [0, 1, 2].map((i) => at[i] + w[i] + (e[i] / l) * 0.165), to: e.map((v) => -v / l) }; } return g;
}
