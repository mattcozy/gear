// The operators. Each one is a single mesh whose vertices know which bone they follow, so a whole soldier is one draw call however much kit he wears.
// Bone space: +y runs along the bone, -z faces forward. On arms, thighs and shins +y points DOWN the limb, so "outward" is -x on the right side and +x on the left.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Q, rbox } from './materials.js';

export type OperatorId = 'vesper' | 'bulwark' | 'static' | 'undertow' | 'cinder' | 'wren';
export interface Operator { id: OperatorId; name: string; role: string; about: string }
export const OPERATORS: Operator[] = [
  { id: 'vesper', name: 'Vesper', role: 'Infiltrator', about: 'Deleted from every database that ever held a name for him. The mask makes sure he stays that way.' },
  { id: 'bulwark', name: 'Bulwark', role: 'Heavy', about: 'Held a checkpoint against the machines for nine days. Wears the plate he took off one.' },
  { id: 'static', name: 'Static', role: 'Signals', about: 'Wrote part of the system that is hunting everyone. Now he spends every night breaking it.' },
  { id: 'undertow', name: 'Undertow', role: 'Raider', about: 'Comes in through the water, where the sensors go blind. Leaves the same way.' },
  { id: 'cinder', name: 'Cinder', role: 'Demolition', about: 'Burns server farms. The mask is for the smoke, and for the cameras.' },
  { id: 'wren', name: 'Wren', role: 'Scout', about: 'Lost an arm to a patrol drone. Built a better one out of what was left of it.' },
];
export const operatorOf = (id: unknown) => OPERATORS.find((o) => o.id === id) ?? OPERATORS[0];

export const BONE = { head: 0, chest: 1, pelvis: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, thL: 7, thR: 8, shL: 9, shR: 10, ftL: 11, ftR: 12, cape: 13 } as const;
export const BONES = 14, ROW = (BONES + 1) * 4;
type B = keyof typeof BONE;
/** what a surface is made of: roughness, metalness and which pattern the shader draws on it */
interface Surf { r?: number; m?: number; k?: 0 | 1 | 2 | 3; /** 1 = glows in the team colour */ glow?: number; /** how much a vertex follows the cloak bone instead */ sway?: (x: number, y: number, z: number) => number }
const CARBON: Surf = { r: 0.34, m: 0.25, k: 1 }, CLOTH: Surf = { r: 0.82, m: 0, k: 2 }, LEATHER: Surf = { r: 0.52, m: 0.02, k: 3 }, STEEL: Surf = { r: 0.36, m: 0.8, k: 0 }, POLY: Surf = { r: 0.58, m: 0.05, k: 0 }, GLASS: Surf = { r: 0.07, m: 0.7, k: 0 }, LIT: Surf = { glow: 1 };

class Sew {
  private parts: T.BufferGeometry[] = []; private c = new T.Color(); private seg = Q.level > 1 ? 2 : 1; private hi = Q.level > 1;
  add(b: B, geo: T.BufferGeometry, col: string, s: Surf = POLY) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, P = g.attributes.position, c = new Float32Array(n * 3), q = new Float32Array(n * 4), w = new Float32Array(n * 2); this.c.set(col); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    for (let i = 0; i < n; i++) { c.set([this.c.r, this.c.g, this.c.b], i * 3); q.set([s.r ?? 0.6, s.m ?? 0, s.k ?? 0, s.glow ?? 0], i * 4); w.set([BONE[b], s.sway ? Math.min(1, Math.max(0, s.sway(P.getX(i), P.getY(i), P.getZ(i)))) : 0], i * 2); }
    g.setAttribute('tone', new T.BufferAttribute(c, 3)); g.setAttribute('surf', new T.BufferAttribute(q, 4)); g.setAttribute('rigged', new T.BufferAttribute(w, 2)); this.parts.push(g);
  }
  private at(g: T.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { return g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); }
  box(b: B, w: number, h: number, d: number, x: number, y: number, z: number, col: string, s: Surf = POLY, r = 0.012, rx = 0, ry = 0, rz = 0) { this.add(b, this.at(rbox(w, h, d, r, this.seg) as T.BufferGeometry, x, y, z, rx, ry, rz), col, s); }
  /** a round bar from height a to height b */
  bar(b: B, r1: number, r2: number, h: number, x: number, y: number, z: number, col: string, s: Surf = POLY, rx = 0, ry = 0, rz = 0, n = 14) { this.add(b, this.at(new T.CylinderGeometry(r2, r1, h, this.hi ? n : Math.max(6, Math.round(n * 0.7))), x, y, z, rx, ry, rz), col, s); }
  ball(b: B, r: number, x: number, y: number, z: number, col: string, s: Surf = POLY, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { this.add(b, this.at(new T.SphereGeometry(r, this.hi ? 18 : 12, this.hi ? 12 : 8).scale(sx, sy, sz), x, y, z, rx, ry, rz), col, s); }
  ring(b: B, R: number, r: number, x: number, y: number, z: number, col: string, s: Surf = POLY, sx = 1, sz = 1, rx = 0, rz = 0) { this.add(b, this.at(new T.TorusGeometry(R, r, this.hi ? 8 : 5, this.hi ? 26 : 16).rotateX(Math.PI / 2).scale(sx, 1, sz), x, y, z, rx, 0, rz), col, s); }
  /** cloth or limb turned from a profile of [radius, y], squashed front to back, with creases */
  sleeve(b: B, prof: [number, number][], col: string, s: Surf = CLOTH, sz = 1, crease = 0.004, x = 0, z = 0) {
    const pts: T.Vector2[] = []; const N = this.hi ? 5 : 2; for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < N; k++) { const t = k / N, [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; pts.push(new T.Vector2(r0 + (r1 - r0) * t + (i || k ? (Math.sin((y0 + (y1 - y0) * t) * 43 + Math.sin(y0 * 31 + t * 5) * 2.2) + Math.sin((y0 + (y1 - y0) * t) * 88) * 0.35) * crease * 0.6 : 0), y0 + (y1 - y0) * t)); } const e = prof[prof.length - 1]; pts.push(new T.Vector2(e[0], e[1]));
    const g = new T.LatheGeometry(pts, this.hi ? 20 : 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), y = P.getY(i), k = 1 + (Math.sin(a * 3 + y * 40) + Math.sin(a * 2 - y * 63 + 1) * 0.8) * crease * 5.5; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k * sz); } g.computeVertexNormals(); g.translate(x, 0, z); this.add(b, g, col, s);
  }
  /** a sheet of cloth from any (u, v) -> point function */
  sheet(b: B, f: (u: number, v: number) => [number, number, number], nu: number, nv: number, col: string, s: Surf = CLOTH) {
    if (!this.hi) { nu = Math.ceil(nu * 0.6); nv = Math.ceil(nv * 0.6); } const p: number[] = [], ix: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); this.add(b, g, col, s);
  }
  hose(b: B, pts: [number, number, number][], r: number, col: string, s: Surf = LEATHER) { this.add(b, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), this.hi ? 22 : 10, r, this.hi ? 8 : 5), col, s); }
  done() { const g = mergeGeometries(this.parts)!; g.boundingSphere = new T.Sphere(new T.Vector3(), 9999); return g; }
}

/* ---------- people first: a real head, a real body ---------- */
type Tab = [number, number][];
const lerpTab = (T_: Tab, x: number) => { if (x <= T_[0][0]) return T_[0][1]; for (let i = 1; i < T_.length; i++) if (x <= T_[i][0]) { const [a, p] = T_[i - 1], [b, q] = T_[i], k = (x - a) / (b - a), e = k * k * (3 - 2 * k) * 0.5 + k * 0.5; return p + (q - p) * e; } return T_[T_.length - 1][1]; };
// half-width, front and back of a skull, by height above the middle of the head
const HW: Tab = [[-0.175, 0.056], [-0.13, 0.05], [-0.11, 0.043], [-0.09, 0.056], [-0.06, 0.0655], [-0.03, 0.0715], [0.02, 0.0765], [0.06, 0.074], [0.09, 0.061], [0.11, 0.039], [0.122, 0.004]], HF: Tab = [[-0.175, 0.045], [-0.128, 0.05], [-0.113, 0.082], [-0.09, 0.089], [-0.06, 0.09], [-0.03, 0.088], [0, 0.0835], [0.018, 0.093], [0.05, 0.093], [0.085, 0.078], [0.108, 0.05], [0.122, 0.004]], HB: Tab = [[-0.175, 0.066], [-0.12, 0.06], [-0.07, 0.074], [-0.02, 0.095], [0.04, 0.103], [0.08, 0.09], [0.108, 0.057], [0.122, 0.004]];
/** a point on the head. `a` is 0 at the nose and runs to +-PI at the back; `off` stands clothing off the skin */
function face(a: number, y: number, off = 0, nose = 1): [number, number, number] {
  const c = Math.cos(a), sn = Math.sin(a), sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.9; let z = (c > 0 ? lerpTab(HF, y) : lerpTab(HB, y)) * sq(c), x = lerpTab(HW, y) * sq(sn); const g = (u: number, w: number) => Math.exp(-((u / w) ** 2));
  if (c > 0) z += g(a, 0.17) * (y < 0.012 ? g(y + 0.036, 0.026) * 0.023 : g(y - 0.012, 0.02) * 0.004) * nose - (g(Math.abs(a) - 0.4, 0.2) * g(y - 0.002, 0.016) * 0.009) * nose + g(Math.abs(a) - 0.72, 0.24) * g(y + 0.024, 0.02) * 0.004; const l = Math.hypot(x, z) || 1; return [x + (x / l) * off, y + (y > 0.06 ? off * ((y - 0.06) / 0.062) : 0), -(z + (z / l) * off)];
}
interface Pal { suit: string; plate: string; web: string; hard: string; boot: string; glove: string; trim: string }
const wrap = (S: Sew, y0: number, y1: number, a0: number, a1: number, off: number | ((u: number, v: number) => number), col: string, m: Surf, nose = 1, nu = 34, nv = 14) => S.sheet('head', (u, v) => face(a0 + (a1 - a0) * u, y0 + (y1 - y0) * v, typeof off === 'number' ? off : off(u, v), nose), nu, nv, col, m);
/** hard plate cut into flat facets */
const facet = (S: Sew, y0: number, y1: number, half: number, off: number, col: string, m: Surf, nu = 6, nv = 4, nose = 0.35) => { const g = new T.BufferGeometry(), p: number[] = [], P = (i: number, j: number) => face(-half + (2 * half * i) / nu, y0 + ((y1 - y0) * j) / nv, off + (i === nu / 2 ? 0.004 : 0), nose); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), d = P(i + 1, j + 1); p.push(...a, ...b, ...c, ...b, ...d, ...c); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); S.add('head', g, col, m); };
const SKIN: Surf = { r: 0.55, m: 0, k: 3 };
/** the strip of face the wrap leaves bare: brow, lids, tired eyes */
function eyes(S: Sew, skin: string, brow: string) {
  wrap(S, -0.04, 0.05, -1.15, 1.15, 0, skin, SKIN, 1, 40, 18);
  // greasepaint round the sockets, worn off at the edges
  for (const s of [-1, 1]) wrap(S, -0.0135, 0.021, s > 0 ? 0.15 : -0.7, s > 0 ? 0.7 : -0.15, 0.0007, '#231e1b', { r: 0.8, m: 0, k: 2 }, 1, 20, 8);
  for (const s of [-1, 1]) { const [x, , z] = face(s * 0.37, 0.001), t = s * -0.3; S.ball('head', 0.012, x, 0, z + 0.0088, '#8f8b83', { r: 0.25, m: 0, k: 0 }); S.ball('head', 0.0056, x, 0, z - 0.0008, '#161a19', { r: 0.1, m: 0, k: 0 }); S.box('head', 0.03, 0.009, 0.012, x, 0.0078, z + 0.0012, '#2a2421', SKIN, 0.0035, 0.12, t); S.box('head', 0.028, 0.0065, 0.011, x, -0.0076, z + 0.0026, '#2d2623', SKIN, 0.003, -0.1, t); const [bx, , bz] = face(s * 0.4, 0.021); S.box('head', 0.034, 0.0055, 0.006, bx, 0.0175, bz + 0.0008, brow, CLOTH, 0.0025, 0, s * -0.36, s * 0.03); }
}
/** a thin lens held in front of one eye by an arm from the temple */
function lens(S: Sew, s: number, hard: string, big = 1) { const [x, , z] = face(s * 0.37, 0.001, 0.012); S.box('head', 0.036 * big, 0.026 * big, 0.003, x, 0.002, z - 0.002, '#0b1a1d', GLASS, 0.001, 0, s * -0.3); S.box('head', 0.02 * big, 0.0025, 0.001, x + s * 0.003, 0.007, z - 0.0042, '#ffffff', LIT, 0.0004, 0, s * -0.3); S.box('head', 0.009, 0.0025, 0.001, x + s * -0.006, -0.004, z - 0.0044, '#ffffff', LIT, 0.0004, 0, s * -0.3); const pts: [number, number, number][] = []; for (let i = 0; i <= 5; i++) pts.push(face(s * (0.55 + i * 0.19), 0.004 + i * 0.002, 0.013)); S.hose('head', pts, 0.0032, hard, STEEL); const [tx, , tz] = face(s * 1.5, 0.014, 0.008); S.box('head', 0.014, 0.034, 0.044, tx, 0.012, tz, hard, POLY, 0.005); S.box('head', 0.002, 0.004, 0.02, tx + s * 0.0075, 0.02, tz, '#ffffff', LIT, 0.0008); }

interface Build { bulk?: number; carrier?: 'full' | 'slim' | 'none'; bracers?: 'both' | 'left' | 'none'; knees?: boolean; metalArm?: boolean; braces?: boolean; holster?: boolean; shoulder?: 'right' | 'both' | 'none'; plate?: Surf; suit?: Surf; spine?: boolean; pouches?: boolean }
const band = (S: Sew, b: B, R: number, h: number, y: number, col: string, sx = 1, sz = 1, x = 0, z = 0) => S.add(b, new T.CylinderGeometry(R, R, h, 20, 1, true).scale(sx, 1, sz).translate(x, y, z), col, { ...CLOTH, r: 0.9 });
function body(S: Sew, p: Pal, o: Build = {}) {
  const k = o.bulk ?? 1, plate = o.plate ?? CARBON, suit = o.suit ?? CLOTH, w: Tab = [[-0.03, 0.142], [0.06, 0.134], [0.14, 0.138], [0.24, 0.166], [0.33, 0.182], [0.385, 0.168], [0.425, 0.108], [0.46, 0.066], [0.56, 0.062]], d: Tab = [[-0.03, 0.098], [0.08, 0.096], [0.2, 0.112], [0.3, 0.122], [0.38, 0.104], [0.43, 0.078], [0.46, 0.066], [0.56, 0.063]];
  const chest = (a: number, y: number, off = 0): [number, number, number] => { const q = (v: number) => Math.sign(v) * Math.abs(v) ** 0.82; return [Math.sin(a) >= 0 ? q(Math.sin(a)) * (lerpTab(w, y) * k + off) : q(Math.sin(a)) * (lerpTab(w, y) * k + off), y, -q(Math.cos(a)) * (lerpTab(d, y) * (1 + (k - 1) * 0.6) + off)]; };
  S.sheet('chest', (u, v) => { const a = u * Math.PI * 2, y = -0.04 + v * 0.6, c = chest(a, y); const n = Math.sin(y * 60 + Math.sin(a * 2) * 2) * 0.0022 * (y < 0.2 ? 1.6 : 0.8); return [c[0] * (1 + n * 5), y, c[2] * (1 + n * 5)]; }, 36, 26, p.suit, suit);
  // traps, so the neck grows out of the shoulders
  for (const s of [-1, 1]) { S.ball('chest', 0.07 * k, s * 0.12 * k, 0.4, 0.008, p.suit, suit, 1.5, 0.78, 1.0, 0, 0, s * -0.34); S.ball('chest', 0.05, s * 0.055, 0.452, 0.012, p.suit, suit, 1.1, 1.0, 1.05, 0, 0, s * -0.5); }
  if (o.carrier !== 'none') {
    const slim = o.carrier === 'slim'; S.sheet('chest', (u, v) => { const a = (u - 0.5) * 1.95; const y = (slim ? 0.17 : 0.1) + v * (slim ? 0.2 : 0.275), e = Math.min(1, 9 * Math.min(u, 1 - u, v, 1 - v)); return chest(a * (1 - v * 0.24), y, 0.006 + 0.02 * e ** 0.5); }, 22, 14, p.web, CLOTH); S.sheet('chest', (u, v) => { const a = Math.PI + (u - 0.5) * 1.95, y = (slim ? 0.17 : 0.1) + v * (slim ? 0.2 : 0.285), e = Math.min(1, 9 * Math.min(u, 1 - u, v, 1 - v)); return chest(a, y, 0.006 + 0.022 * e ** 0.5); }, 22, 14, p.web, CLOTH);
    for (const s of [-1, 1]) { S.sheet('chest', (u, v) => { const a = v * Math.PI, r = lerpTab(d, 0.36) * 1.12 + 0.024; return [s * (0.098 * k + (u - 0.5) * 0.044), 0.355 + Math.sin(a) * 0.088, -Math.cos(a) * r]; }, 3, 14, p.web, CLOTH); if (!slim) S.sheet('chest', (u, v) => chest(s * (0.95 + v * 1.25), 0.14 + u * 0.075, 0.013), 3, 12, p.web, CLOTH); }
    if (!slim) { for (const x of [-0.078, 0, 0.078]) { const z = chest(x * 4.2, 0.165, 0.02)[2]; S.box('chest', 0.068, 0.105, 0.028, x * k, 0.152, z - 0.012, p.web, CLOTH, 0.01, 0, x * -3.4); S.box('chest', 0.054, 0.034, 0.018, x * k, 0.215, z - 0.012, p.hard, { r: 0.6 }, 0.004, 0, x * -3.4); S.box('chest', 0.012, 0.075, 0.003, x * k, 0.165, z - 0.0275, p.hard, CLOTH, 0.001, 0, x * -3.4); } for (let i = 0; i < 3; i++) S.sheet('chest', (u, v) => chest((u - 0.5) * 1.3, 0.262 + i * 0.026 + v * 0.011, 0.0285), 14, 1, p.hard, CLOTH); }
    S.box('chest', 0.04, 0.024, 0.01, 0.058 * k, 0.33, chest(0.35, 0.33, 0.03)[2], p.hard, POLY, 0.003, 0.08, -0.2); S.box('chest', 0.022, 0.003, 0.002, 0.058 * k, 0.333, chest(0.35, 0.33, 0.0365)[2], '#ffffff', LIT, 0.0008, 0.08, -0.2);
  }
  // the machine half: a rig bolted along the spine
  if (o.spine !== false) { for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.052, z = chest(Math.PI, y, 0.034)[2]; S.box('chest', 0.052 - Math.abs(i - 2.5) * 0.004, 0.038, 0.024, 0, y, z, p.hard, STEEL, 0.006); S.box('chest', 0.006, 0.02, 0.003, 0, y, z + 0.0125, '#ffffff', LIT, 0.001); } for (const s of [-1, 1]) S.hose('chest', [[s * 0.02, 0.36, 0.15], [s * 0.05, 0.42, 0.125], [s * 0.046, 0.48, 0.07]], 0.0055, p.hard); }
  // hips
  S.sheet('pelvis', (u, v) => { const a = u * Math.PI * 2, y = -0.13 + v * 0.21, W: Tab = [[-0.13, 0.05], [-0.1, 0.12], [-0.04, 0.158], [0.03, 0.148], [0.08, 0.138]], D: Tab = [[-0.13, 0.05], [-0.09, 0.095], [-0.03, 0.115], [0.04, 0.102], [0.08, 0.098]]; return [Math.sin(a) * lerpTab(W, y) * k, y, -Math.cos(a) * lerpTab(D, y)]; }, 28, 12, p.suit, suit); band(S, 'pelvis', 0.15 * k, 0.042, 0.052, p.web, 1, 0.73); S.box('pelvis', 0.045, 0.034, 0.012, 0, 0.052, -0.113, p.trim, { ...STEEL, m: 0.5 }, 0.004);
  if (o.pouches !== false) for (const a of [1.25, 2.3, -2.3]) { S.box('pelvis', 0.062, 0.08, 0.034, Math.sin(a) * 0.162 * k, 0.03, -Math.cos(a) * 0.122, p.web, CLOTH, 0.01, 0, -a); S.box('pelvis', 0.064, 0.026, 0.037, Math.sin(a) * 0.163 * k, 0.058, -Math.cos(a) * 0.123, p.hard, CLOTH, 0.008, 0, -a); }
  for (const s of [-1, 1] as const) {
    const L = s < 0, ua: B = L ? 'uaL' : 'uaR', fa: B = L ? 'faL' : 'faR', th: B = L ? 'thL' : 'thR', sh: B = L ? 'shL' : 'shR', ft: B = L ? 'ftL' : 'ftR', out = -s, metal = L && o.metalArm, K = 1 + (k - 1) * 0.8;
    if (metal) { // a rebuilt arm: bare actuators, cable and a single status line
      S.ball(ua, 0.056, 0, 0.004, 0, p.hard, STEEL); S.bar(ua, 0.034, 0.03, 0.25, 0, 0.15, 0, p.plate, CARBON); for (const [x, z] of [[0.026, 0.02], [-0.026, 0.02], [0, -0.032]]) S.bar(ua, 0.009, 0.009, 0.2, x, 0.15, z, p.trim, STEEL, 0, 0, 0, 10); S.sleeve(ua, [[0.066, -0.04], [0.071, 0.02], [0.066, 0.07]], p.suit, suit); S.ball(fa, 0.04, 0, 0, 0, p.hard, STEEL); S.bar(fa, 0.02, 0.02, 0.09, 0, 0, 0, p.trim, STEEL, 0, 0, Math.PI / 2); S.sleeve(fa, [[0.034, 0.02], [0.046, 0.06], [0.04, 0.17], [0.03, 0.25]], p.plate, CARBON, 1, 0); S.box(fa, 0.004, 0.12, 0.004, out * 0.046, 0.12, 0, '#ffffff', LIT, 0.001); S.hose(fa, [[0, 0.02, 0.05], [0, 0.1, 0.058], [0, 0.19, 0.044]], 0.006, p.hard);
    } else {
      S.ball(ua, 0.067 * K, 0, 0.006, 0, p.suit, suit, 1, 1.05, 1); S.sleeve(ua, [[0.066 * K, 0], [0.069 * K, 0.05], [0.061 * K, 0.13], [0.052, 0.22], [0.05, 0.3]], p.suit, suit, 1, 0.0022); S.ball(fa, 0.049, 0, 0, 0.002, p.suit, suit); S.sleeve(fa, [[0.049, 0], [0.051, 0.06], [0.043, 0.15], [0.034, 0.25]], p.suit, suit, 1, 0.0018);
    }
    if (o.shoulder === 'both' || (o.shoulder === 'right' && !L)) { S.sheet(ua, (u, v) => { const a = (u - 0.5) * 2.5, y = -0.072 + v * 0.17, r = (0.03 + 0.053 * Math.sin(Math.min(1, v * 1.7) * Math.PI * 0.5)) * K; return [out * (Math.cos(a) * r + 0.004), y, Math.sin(a) * r * 1.05]; }, 12, 5, p.plate, plate); S.sheet(ua, (u, v) => { const a = (u - 0.5) * 2.1, y = 0.07 + v * 0.085, r = 0.074 * K - v * 0.004; return [out * Math.cos(a) * r, y, Math.sin(a) * r * 1.05]; }, 12, 3, p.plate, plate); }
    if (!metal && o.bracers !== 'none' && (o.bracers !== 'left' || L)) { S.sleeve(fa, [[0.054, 0.05], [0.0545, 0.09], [0.045, 0.2], [0.042, 0.215]], p.plate, plate, 1.02, 0); S.box(fa, 0.004, 0.07, 0.032, out * 0.0525, 0.125, 0, '#0a1214', GLASS, 0.001, 0, 0, out * -0.07); for (const [y, h, z] of [[0.108, 0.003, 0.02], [0.116, 0.003, 0.012], [0.135, 0.009, 0.018]]) S.box(fa, 0.001, h, z, out * 0.0548, y, -0.002, '#ffffff', LIT, 0.0004, 0, 0, out * -0.07); }
    // infrared marker band: how you tell a friend in the dark
    { const R = metal ? 0.047 : 0.0605 * K; S.add(ua, new T.CylinderGeometry(R, R, 0.026, 20, 1, true).translate(0, 0.158, 0), p.hard, { r: 0.8 }); S.add(ua, new T.CylinderGeometry(R + 0.0012, R + 0.0012, 0.0095, 20, 1, true).translate(0, 0.158, 0), '#ffffff', LIT); }
    // hands
    const gm = metal ? CARBON : LEATHER, gc = metal ? p.plate : p.glove; band(S, fa, 0.036, 0.022, 0.248, p.hard, 1, 1); S.box(fa, 0.07, 0.07, 0.036, 0, 0.287, 0, gc, gm, 0.015); S.box(fa, 0.062, 0.018, 0.008, 0, 0.305, -0.021, p.hard, plate, 0.004); for (let i = 0; i < 4; i++) { S.box(fa, 0.0145, 0.04, 0.019, -0.026 + i * 0.0172, 0.332, -0.006, gc, gm, 0.006, 0.32); S.box(fa, 0.014, 0.032, 0.017, -0.026 + i * 0.0172, 0.345, 0.016, gc, gm, 0.006, 1.25); } S.box(fa, 0.017, 0.046, 0.019, out * -0.038, 0.297, 0.012, gc, gm, 0.007, 0.25, 0, out * 0.45);
    // legs: combat trousers, bloused over the boot
    S.ball(th, 0.09 * K, 0, 0.004, 0.006, p.suit, suit, 1, 1.05, 1.06); S.sleeve(th, [[0.092 * K, 0], [0.092 * K, 0.08], [0.082 * K, 0.2], [0.07 * K, 0.34], [0.063, 0.45]], p.suit, suit, 1.06, 0.0024); S.box(th, 0.022, 0.13, 0.09, out * 0.08 * K, 0.23, 0.008, p.suit, suit, 0.01); if (o.pouches !== false) S.box(th, 0.024, 0.026, 0.092, out * 0.082 * K, 0.18, 0.008, p.web, CLOTH, 0.008);
    S.ball(sh, 0.063, 0, 0, 0, p.suit, suit); S.sleeve(sh, [[0.062, 0], [0.062, 0.05], [0.066, 0.13], [0.063, 0.21], [0.066, 0.262], [0.056, 0.285]], p.suit, suit, 1.1, 0.0026, 0, 0.006);
    if (!L && o.holster !== false) { for (const y of [0.13, 0.2]) band(S, th, 0.0905 * K - (y - 0.13) * 0.06, 0.018, y, p.web, 1.01, 1.07); S.box(th, 0.03, 0.14, 0.06, out * 0.107 * K, 0.17, 0, p.hard, { r: 0.7 }, 0.011); S.box(th, 0.022, 0.05, 0.034, out * 0.109 * K, 0.083, 0.018, '#17191a', { r: 0.6 }, 0.007, -0.3); }
    if (o.knees !== false) { S.sheet(sh, (u, v) => { const a = (u - 0.5) * 2.3, y = -0.072 + v * 0.15, e = Math.sin(v * Math.PI), r = 0.0725 + e * 0.01; return [Math.sin(a) * r * (0.84 + 0.16 * e), y, -Math.cos(a) * r * 1.06]; }, 12, 8, p.plate, plate); for (const y of [-0.045, 0.045]) band(S, sh, 0.0655, 0.014, y, p.web, 1.02, 1.1, 0, 0.004); }
    if (o.braces) { for (const [b, y, l, r] of [[th, 0.27, 0.3, 0.082], [sh, 0.17, 0.3, 0.072]] as [B, number, number, number][]) { S.box(b, 0.01, l, 0.022, out * r, y, 0, p.hard, STEEL, 0.004, 0, 0, b === th ? out * 0.06 : 0); } S.bar(sh, 0.024, 0.024, 0.014, out * 0.072, 0, 0, p.trim, STEEL, 0, 0, Math.PI / 2, 20); S.box(sh, 0.002, 0.07, 0.003, out * 0.0785, 0.12, 0, '#ffffff', LIT, 0.0008); }
    S.sleeve(sh, [[0.05, 0.25], [0.051, 0.33], [0.047, 0.42], [0.047, 0.46]], p.boot, LEATHER, 1.14, 0.0008, 0, 0.004); for (let i = 0; i < 6; i++) S.box(sh, 0.034, 0.0035, 0.005, 0, 0.3 + i * 0.022, -0.0525, p.hard, CLOTH, 0.001, 0, 0, i % 2 ? 0.22 : -0.22);
    // boot: one lofted last over a lugged sole
    const zs: Tab = [[-0.188, 0.012], [-0.178, 0.03], [-0.15, 0.045], [-0.1, 0.0485], [-0.03, 0.041], [0.03, 0.039], [0.055, 0.034], [0.07, 0.012]], top: Tab = [[-0.188, -0.034], [-0.16, -0.008], [-0.12, 0.008], [-0.07, 0.034], [-0.035, 0.075], [0.0, 0.1], [0.045, 0.1], [0.064, 0.06], [0.07, 0.0]];
    S.sheet(ft, (u, v) => { const z = -0.188 + v * 0.258, a = u * Math.PI, hw = lerpTab(zs, z), t = lerpTab(top, z), q = Math.abs(Math.sin(a)) ** 0.72; return [-Math.cos(a) * hw * (1 - 0.12 * q * (z > -0.06 ? 1 : 0)), -0.05 + (t + 0.05) * q, z]; }, 16, 24, p.boot, LEATHER); S.sheet(ft, (u, v) => { const z = -0.193 + v * 0.268, a = u * Math.PI * 2, hw = lerpTab(zs, z) + 0.004; return [Math.max(-1, Math.min(1, Math.cos(a) * 1.5)) * hw, -0.056 + Math.max(-1, Math.min(1, Math.sin(a) * 1.5)) * 0.0105 - (z > 0.0 ? 0.003 : 0), z]; }, 12, 20, '#1d1f20', LEATHER);
  }
}

/* ---------- cloth: hoods, scarves, coats and cloaks ---------- */
const fold = (x: number, y: number, z: number) => Math.sin(x * 31 + y * 17) * 0.5 + Math.sin(z * 27 - y * 23) * 0.35 + Math.sin(x * 57 + z * 41) * 0.2;
function hood(S: Sew, col: string, deep = 1, tight = 1) {
  const f = (u: number, v: number): [number, number, number] => {
    const t = u * 2 - 1, close = v < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.5) / 0.5) ** 2)), R = (0.1 + Math.sin(Math.min(1, v * 2.2) * Math.PI * 0.5) * 0.013) * tight, th = Math.max(-1, Math.min(1, t / 0.56)) * Math.PI * 0.5, low = Math.max(0, (Math.abs(t) - 0.56) / 0.44), s = Math.sign(t);
    let x = Math.sin(th) * R * close, y = 0.024 + Math.cos(th) * (0.119 - (1 - v) * 0.004) * (0.5 + 0.5 * close), z = -0.128 * deep + v * (0.255 + 0.128 * (deep - 1)); if (Math.abs(t) < 0.2) y += (0.2 - Math.abs(t)) * 0.05 * (1 - v); z -= Math.cos(th) * 0.012 * (1 - v);
    if (low) { x = s * (R * close - low * low * 0.05 * (1 - v) ** 2 + low * low * 0.062 * Math.min(1, v * 1.6) * close); y = 0.024 - low * 0.225; z += low * 0.02 * (1 - v) + low * low * 0.035 * v; } const n = fold(x, y, z) * 0.0055 * (0.35 + v) + Math.sin(v * 19 + Math.abs(t) * 6) * 0.0035 * v; return [x + n * s, y + n, z + n * 0.6];
  };
  S.sheet('head', f, 36, 16, col); const rim: [number, number, number][] = []; for (let i = 0; i <= 16; i++) rim.push(f(i / 16, 0)); S.hose('head', rim, 0.0055, col, CLOTH);
}
function scarf(S: Sew, col: string, y = 0.46, wide = 1, rows = 3) { for (let i = 0; i < rows; i++) { const R = (0.07 + i * 0.019) * wide; S.sheet('chest', (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, r = 0.02 + Math.sin(a * 3 + i * 2) * 0.005, q = R + Math.cos(b) * r; return [Math.sin(a) * q * 1.14, y + 0.045 - i * 0.03 + Math.sin(b) * r * 1.15 + Math.sin(a * 2 + i * 1.7) * 0.01 + (Math.cos(a) > 0 ? -0.018 * Math.cos(a) * i : 0.008), -Math.cos(a) * q * 0.98 - 0.004]; }, 34, 10, col); } }
/** cloak over the shoulders. Angles run from the front (0) round the left (90) to the back (180). `hem(angle)` is how low it hangs. */
function cloak(S: Sew, col: string, a0: number, a1: number, hem: (deg: number) => number, wide = 1, arm = 0) {
  S.sheet('chest', (u, v) => {
    const deg = a0 + (a1 - a0) * u, a = (deg * Math.PI) / 180, drop = hem(deg), top = 0.462, y = v < 0.3 ? top - (v / 0.3) ** 2 * 0.062 : 0.4 - ((v - 0.3) / 0.7) * (0.4 - drop), out = v < 0.3 ? 0.075 + Math.sin((v / 0.3) * Math.PI * 0.5) * 0.175 : 0.25 + ((v - 0.3) / 0.7) * 0.06, w = Math.max(0, v - 0.22), ripple = Math.sin(deg * 0.105) * 0.026 * w * 1.7 + Math.sin(deg * 0.23 + 1) * 0.012 * w + fold(a, y, a) * 0.004;
    const side = Math.abs(Math.sin(a)), over = Math.max(0, Math.cos(((deg - 78) * Math.PI) / 180)) ** 2 * arm * Math.min(1, v / 0.22), r = (out + ripple + over + Math.sin(deg * 0.32 + v * 3) * 0.007 * Math.min(1, v * 2)) * wide; return [-Math.sin(a) * r, y + Math.sin(deg * 1.7) * 0.006 * v, -Math.cos(a) * r * (0.66 + 0.12 * side + (arm ? 0.16 * Math.max(0, Math.cos(((deg - 50) * Math.PI) / 180)) * Math.min(1, v * 2) : 0))];
  }, 52, 20, col, { ...CLOTH, sway: (_x, y) => (0.34 - y) / 0.5 });
}
/** a long coat, open at the front, collar up */
function coat(S: Sew, col: string, len: number, open = 0.42, collar = true, k = 1) {
  S.sheet('chest', (u, v) => { const a = open + (Math.PI * 2 - open * 2) * u, y = 0.42 - v * (0.42 + len), down = Math.max(0, v - 0.45), W = (y > 0.36 ? 0.19 - (y - 0.36) * 1.3 : y > 0.05 ? 0.176 + (y - 0.05) * 0.045 : 0.182 + (0.05 - y) * 0.2) * k, D = (y > 0.3 ? 0.14 - (y - 0.3) * 0.35 : 0.135 + Math.max(0, 0.05 - y) * 0.2) * k, r = 1 + Math.sin(a * 9) * 0.05 * down * 2 + Math.sin(a * 4 + y * 14) * 0.012; return [Math.sin(a) * W * r * 1.06, y, -Math.cos(a) * D * r]; }, 48, 24, col, { ...CLOTH, sway: (_x, y) => (0.02 - y) / 0.55 });
  if (collar) S.sheet('chest', (u, v) => { const a = 0.5 + (Math.PI * 2 - 1) * u, r = 0.088 + v * 0.024 + Math.sin(v * 3) * 0.006; return [Math.sin(a) * r * 1.16, 0.4 + v * (0.115 + Math.cos(a) * -0.014), -Math.cos(a) * r * 1.02 - 0.004]; }, 30, 6, col, CLOTH);
}

/* ---------- the six. All human, all with a reason to hide their faces ---------- */
const BUILD: Record<OperatorId, (S: Sew) => void> = {
  // Matt's concept: hood, half cloak, faceted mask, a slim readout across the eyes
  vesper(S) {
    const p: Pal = { suit: '#2c2f31', plate: '#43474a', web: '#474841', hard: '#1a1c1d', boot: '#38312c', glove: '#212324', trim: '#5c6163' }, c = '#413e3c'; body(S, p, { shoulder: 'right', spine: false });
    wrap(S, -0.17, 0.12, -Math.PI, Math.PI, 0.004, '#1b1c1d', CLOTH, 0.5, 34, 20); facet(S, -0.118, -0.006, 1.2, 0.013, p.plate, CARBON, 6, 4, 0.55); facet(S, 0.026, 0.085, 1.15, 0.011, p.plate, CARBON, 6, 2, 0.2); wrap(S, -0.01, 0.03, -1.12, 1.12, 0.0105, '#0b1214', GLASS, 0.15, 30, 3);
    for (const [a, w, y] of [[-0.62, 0.2, 0.016], [-0.66, 0.12, 0.009], [0.6, 0.26, 0.016], [0.7, 0.1, 0.004]]) wrap(S, y, y + 0.0026, a - w / 2, a + w / 2, 0.0118, '#ffffff', LIT, 0.15, 6, 1); for (const s of [-1, 1]) { const [x, , z] = face(s * 1.3, -0.03, 0.012); S.box('head', 0.012, 0.085, 0.04, x, -0.028, z, p.hard, POLY, 0.004, 0, s * -0.15); for (let i = 0; i < 3; i++) { const [q, , r] = face(s * 0.34, -0.07 - i * 0.011, 0.0175, 0.5); S.box('head', 0.026, 0.0035, 0.004, q, -0.07 - i * 0.011, r, '#0d0e0f', { r: 0.9 }, 0.001, 0, s * -0.34, s * 0.1); } }
    hood(S, c, 1.02); scarf(S, c, 0.468, 1.02, 4); cloak(S, c, -56, 236, (d) => (d < 60 ? 0.35 - ((d + 56) / 116) * 0.43 : d < 150 ? -0.08 - ((d - 60) / 90) * 0.26 : -0.34 + ((d - 150) / 86) * 0.52), 1, 0.05); const hung = (_x: number, y: number) => (0.34 - y) / 0.5; S.box('chest', 0.012, 0.07, 0.004, 0, 0.29, 0.186, '#ffffff', { ...LIT, sway: hung }, 0.001, 0.05);
  },
  // ballistic face plate over a balaclava, hood down, heavy carrier
  bulwark(S) {
    const p: Pal = { suit: '#2f3130', plate: '#515555', web: '#4f5045', hard: '#1c1e1e', boot: '#342f28', glove: '#222425', trim: '#666b6c' }, mat: Surf = { r: 0.55, m: 0.35, k: 0 }; body(S, p, { bulk: 1.2, shoulder: 'both', plate: mat });
    wrap(S, -0.17, 0.12, -Math.PI, Math.PI, 0.004, '#202222', CLOTH, 0.5, 34, 20); wrap(S, -0.12, -0.012, -1.08, 1.08, (u, v) => 0.012 + 0.003 * Math.sin(v * 3.1) - 0.006 * Math.abs(u * 2 - 1) ** 6, p.plate, mat, 0.75, 34, 14); wrap(S, 0.02, 0.092, -1.05, 1.05, 0.012, p.plate, mat, 0.6, 30, 8); wrap(S, -0.014, 0.022, -0.13, 0.13, 0.0125, p.plate, mat, 0.8, 8, 4); for (const s of [-1, 1]) { wrap(S, -0.014, 0.022, s > 0 ? 0.68 : -1.06, s > 0 ? 1.06 : -0.68, 0.0115, p.plate, mat, 0.6, 8, 4); wrap(S, -0.013, 0.021, s > 0 ? 0.13 : -0.68, s > 0 ? 0.68 : -0.13, 0.006, '#0a0e0f', GLASS, 1, 10, 4); }
    wrap(S, 0.003, 0.0056, 0.24, 0.56, 0.0075, '#ffffff', LIT, 1, 8, 1); wrap(S, -0.05, 0.05, 0.62, 0.66, 0.0135, '#17191a', { r: 0.9 }, 0.6, 1, 8); wrap(S, -0.12, 0.092, -0.012, 0.012, 0.0135, p.hard, mat, 0.75, 1, 16); wrap(S, 0.022, 0.044, 1.02, Math.PI * 2 - 1.02, 0.0085, p.web, CLOTH, 0, 30, 2); wrap(S, -0.075, -0.055, 1.05, Math.PI * 2 - 1.05, 0.0085, p.web, CLOTH, 0, 30, 2);
    // soft armour collar and thigh plates
    S.sheet('chest', (u, v) => { const a = 0.32 + (Math.PI * 2 - 0.64) * u, r = 0.106 + v * 0.016 + Math.sin(v * Math.PI) * 0.008; return [Math.sin(a) * r * 1.22, 0.405 + v * 0.078 - Math.cos(a) * 0.01, -Math.cos(a) * r * 1.02]; }, 34, 6, p.web, CLOTH); S.sheet('chest', (u, v) => { const a = 0.32 + (Math.PI * 2 - 0.64) * u, r = 0.098 + v * 0.004; return [Math.sin(a) * r * 1.22, 0.405 + v * 0.078 - Math.cos(a) * 0.01, -Math.cos(a) * r * 1.02]; }, 34, 4, p.hard, CLOTH); for (const s of [-1, 1] as const) S.sheet(s < 0 ? 'thL' : 'thR', (u, v) => { const a = (u - 0.5) * 1.7, y = 0.07 + v * 0.17, r = 0.112 - v * 0.016; return [Math.sin(a) * r, y, -Math.cos(a) * r * 1.05]; }, 10, 5, p.plate, mat);
    S.box('chest', 0.21, 0.2, 0.05, 0, 0.19, 0.168, p.web, CLOTH, 0.02);
  },
  // the hacker: cap pulled low, gaiter up, long coat, cable from the temple to the spine
  static(S) {
    const p: Pal = { suit: '#313332', plate: '#414647', web: '#525245', hard: '#191b1c', boot: '#3c342c', glove: '#252726', trim: '#5f6465' }, c = '#474841', cap = '#1f2122'; body(S, p, { carrier: 'slim', bracers: 'left', knees: false, holster: false, pouches: false }); eyes(S, '#7d5f4b', '#1c1511'); wrap(S, -0.17, 0.05, 0.98, Math.PI * 2 - 0.98, 0.002, '#241b15', CLOTH, 0, 30, 10);
    wrap(S, -0.17, -0.019, -Math.PI, Math.PI, (u, v) => 0.006 + Math.sin(v * 24 + u * 5) * 0.0014, '#26292a', CLOTH, 1.04, 40, 16);
    // cap: crown, curved brim, no badge
    wrap(S, 0.03, 0.122, -Math.PI, Math.PI, (_u, v) => 0.0085 + Math.sin(v * Math.PI) * 0.004, cap, CLOTH, 0, 36, 10); wrap(S, 0.028, 0.044, -Math.PI, Math.PI, 0.0105, '#191b1c', CLOTH, 0, 36, 2); S.sheet('head', (u, v) => { const a = (u - 0.5) * 2.05, b = face(a, 0.036, 0.009, 0), k = v * 0.078 * Math.cos((u - 0.5) * 2.6) ** 0.55; return [b[0] * (1 + v * 0.03), 0.037 - v * 0.02 - Math.abs(u - 0.5) ** 2 * 0.075 * v - (1 - Math.cos(a)) * 0.012, b[2] - k]; }, 24, 8, cap, CLOTH);
    lens(S, 1, p.hard); S.hose('head', [face(1.62, 0.0, 0.013), face(1.9, -0.05, 0.016), face(2.3, -0.12, 0.02), face(2.7, -0.17, 0.03)], 0.0036, p.hard); coat(S, c, 0.52, 0.5); S.sheet('chest', (u, v) => [(u - 0.5) * 0.05 + 0.06 + v * 0.07 - 0.02, 0.41 - v * 0.42, -0.128 - Math.sin(v * 3) * 0.018], 3, 12, '#211f1c', CLOTH);
    S.box('chest', 0.23, 0.3, 0.075, 0.0, 0.24, 0.185, '#2a2b28', CLOTH, 0.03); S.box('chest', 0.16, 0.09, 0.02, 0, 0.17, 0.225, '#242523', CLOTH, 0.01); S.box('chest', 0.05, 0.003, 0.002, 0, 0.325, 0.2235, '#ffffff', LIT, 0.0008);
  },
  // maritime: neoprene cowl, low half-face breather, eyes bare
  undertow(S) {
    const wet: Surf = { r: 0.44, m: 0.02, k: 3 }, p: Pal = { suit: '#252e31', plate: '#3a4448', web: '#3e4441', hard: '#15191a', boot: '#272c2d', glove: '#1b2022', trim: '#566062' }; body(S, p, { suit: wet, shoulder: 'none', bracers: 'both' }); eyes(S, '#8f7160', '#2c211a');
    wrap(S, 0.03, 0.122, -Math.PI, Math.PI, 0.0065, '#1a1f21', wet, 0.3, 36, 10); wrap(S, -0.17, 0.034, 0.92, Math.PI * 2 - 0.92, 0.0065, '#1a1f21', wet, 0, 34, 14); wrap(S, -0.17, -0.02, -0.95, 0.95, 0.006, '#1a1f21', wet, 1.04, 24, 10);
    wrap(S, -0.108, -0.024, -0.78, 0.78, (u, v) => 0.014 + 0.012 * Math.sin(v * Math.PI) * Math.cos((u - 0.5) * 3), p.hard, { r: 0.5, m: 0.1, k: 0 }, 0.7, 24, 12); for (const s of [-1, 1]) { const [x, , z] = face(s * 0.62, -0.07, 0.022); S.bar('head', 0.017, 0.016, 0.02, x, -0.07, z, p.plate, POLY, Math.PI / 2, s * -0.75, 0, 18); S.hose('head', [face(s * 0.75, -0.07, 0.024), face(s * 1.25, -0.085, 0.02), face(s * 2.0, -0.12, 0.022), face(s * 2.6, -0.17, 0.04)], 0.0072, p.hard); }
    // goggles pushed up on the brow, and a lens over one eye
    wrap(S, 0.052, 0.083, -0.86, 0.86, (u, v) => 0.012 + 0.009 * Math.sin(v * Math.PI) * (1 - Math.abs(u * 2 - 1) ** 6), p.hard, { r: 0.5 }, 0, 26, 8); for (const s of [-1, 1]) wrap(S, 0.058, 0.077, s > 0 ? 0.1 : -0.72, s > 0 ? 0.72 : -0.1, 0.0205, '#0d1517', GLASS, 0, 10, 3); wrap(S, 0.062, 0.074, 0.86, Math.PI * 2 - 0.86, 0.009, p.web, CLOTH, 0, 30, 2); lens(S, -1, p.hard, 0.9);
    for (const s of [-1, 1]) { S.bar('chest', 0.034, 0.034, 0.23, s * 0.052, 0.21, 0.185, p.plate, { r: 0.45, m: 0.25, k: 0 }, 0, 0, 0, 20); S.ball('chest', 0.034, s * 0.052, 0.325, 0.185, p.plate, { r: 0.45, m: 0.25, k: 0 }, 1, 0.6, 1); } S.box('chest', 0.17, 0.05, 0.03, 0, 0.2, 0.2, p.web, CLOTH, 0.01); S.sheet('chest', (u, v) => { const a = u * Math.PI * 2, r = 0.07 + Math.sin(v * Math.PI) * 0.008; return [Math.sin(a) * r * 1.1, 0.42 + v * 0.07, -Math.cos(a) * r]; }, 24, 6, p.hard, wet);
  },
  // arson: modern field respirator under a hood, long singed coat
  cinder(S) {
    const p: Pal = { suit: '#322f2c', plate: '#524843', web: '#504a41', hard: '#1b1918', boot: '#382f28', glove: '#27221f', trim: '#6a5a4c' }, c = '#463e39'; body(S, p, { carrier: 'slim', bracers: 'left', shoulder: 'none', holster: false, pouches: false });
    wrap(S, -0.17, 0.12, -Math.PI, Math.PI, 0.004, '#1f1d1c', CLOTH, 0.4, 34, 18); wrap(S, -0.118, 0.052, -1.02, 1.02, (u, v) => 0.012 - 0.007 * Math.abs(u * 2 - 1) ** 5 + 0.006 * Math.sin(Math.min(1, v * 1.7) * Math.PI), p.hard, { r: 0.6 }, 0.7, 32, 18); wrap(S, -0.018, 0.04, -0.86, 0.86, (u) => 0.0195 - 0.003 * Math.abs(u * 2 - 1) ** 4, '#120f0d', GLASS, 0, 28, 6); for (const [y, h] of [[-0.021, 0.0045], [0.0395, 0.0045]]) wrap(S, y, y + h, -0.88, 0.88, 0.0205, '#232020', { r: 0.6 }, 0, 26, 1);
    wrap(S, 0.026, 0.0282, -0.66, -0.3, 0.0207, '#ffffff', LIT, 0, 8, 1); wrap(S, 0.0, 0.0022, 0.42, 0.62, 0.0207, '#ffffff', LIT, 0, 6, 1);
    { const [x, , z] = face(-0.62, -0.076, 0.026); S.bar('head', 0.03, 0.03, 0.034, x, -0.078, z, '#26231f', { r: 0.65 }, Math.PI / 2 - 0.1, 0.85, 0, 24); S.bar('head', 0.0255, 0.0255, 0.004, x - 0.0145, -0.0765, z - 0.0125, p.trim, { r: 0.6, m: 0.3 }, Math.PI / 2 - 0.1, 0.85, 0, 22); const [q, , r] = face(0, -0.078, 0.016, 0.7); S.bar('head', 0.017, 0.018, 0.02, q, -0.078, r, '#262322', { r: 0.6 }, Math.PI / 2, 0, 0, 20); for (let i = 0; i < 3; i++) S.box('head', 0.022, 0.002, 0.003, 0, -0.072 - i * 0.006, r - 0.0105, '#0e0d0c', { r: 0.9 }, 0.0006); }
    hood(S, c, 0.93, 1.02); coat(S, c, 0.44, 0.46, false, 1.02); scarf(S, '#3a2f29', 0.455, 1.0, 3); for (const x of [-0.07, 0.07]) { S.box('chest', 0.052, 0.075, 0.03, x, 0.235, -0.152, p.web, CLOTH, 0.008, 0, x * -3); S.box('chest', 0.02, 0.0025, 0.002, x, 0.25, -0.168, '#ffffff', LIT, 0.0008, 0, x * -3); } S.box('chest', 0.19, 0.24, 0.07, 0, 0.22, 0.18, p.web, CLOTH, 0.025); S.bar('chest', 0.03, 0.03, 0.2, 0, 0.09, 0.19, p.hard, { r: 0.6, m: 0.2 }, 0, 0, Math.PI / 2, 16);
  },
  // light and fast: balaclava, bare eyes, tied-back hair, a rebuilt arm and leg braces
  wren(S) {
    const p: Pal = { suit: '#2b2f33', plate: '#434a51', web: '#45484b', hard: '#191c1f', boot: '#303338', glove: '#212428', trim: '#5e666d' }, c = '#523d3a', hair = '#241a16'; body(S, p, { bulk: 0.91, carrier: 'slim', metalArm: true, braces: true, knees: false, bracers: 'none', holster: true }); eyes(S, '#94725f', '#1e1612');
    wrap(S, 0.03, 0.122, -Math.PI, Math.PI, (u, v) => 0.006 + Math.abs(Math.sin(u * 60)) * 0.0022 * (1 - v), hair, { r: 0.5, k: 3 }, 0, 60, 10); wrap(S, -0.05, 0.034, 1.0, Math.PI * 2 - 1.0, (u, v) => 0.0055 + Math.abs(Math.sin(u * 46)) * 0.002 + v * 0.001, hair, { r: 0.5, k: 3 }, 0, 50, 8); S.ball('head', 0.027, 0, -0.018, 0.104, hair, { r: 0.5, k: 3 }, 1.25, 0.8, 0.8); for (const s of [-1, 1]) S.hose('head', [face(s * 0.62, 0.062, 0.008, 0), face(s * 0.92, 0.03, 0.009), face(s * 1.02, -0.02, 0.008), face(s * 1.0, -0.055, 0.009)], 0.003, hair, { r: 0.5, k: 3 });
    wrap(S, -0.17, -0.02, -Math.PI, Math.PI, (_u, v) => 0.006 + Math.sin(v * 20) * 0.0008, '#1e2123', CLOTH, 1.04, 40, 14); facet(S, -0.112, -0.024, 0.74, 0.0125, p.plate, CARBON, 6, 4, 1.05); lens(S, -1, p.hard, 0.95);
    scarf(S, c, 0.455, 0.98, 3); S.sheet('chest', (u, v) => [-0.06 + (u - 0.5) * 0.09 * (1 + v * 0.4) + Math.sin(v * 7) * 0.012 * v, 0.44 - v * 0.42, 0.125 + v * 0.05 + Math.sin(u * 7 + v * 9) * 0.008], 8, 18, c, { ...CLOTH, sway: (_x, y) => (0.4 - y) / 0.4 });
  },
};

/* ---------- drawing them ---------- */
const NOISE = `
float oh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float on(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(oh(i),oh(i+vec3(1,0,0)),f.x),mix(oh(i+vec3(0,1,0)),oh(i+vec3(1,1,0)),f.x),f.y),mix(mix(oh(i+vec3(0,0,1)),oh(i+vec3(1,0,1)),f.x),mix(oh(i+vec3(0,1,1)),oh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const RIG = `attribute vec2 rigged;uniform highp sampler2D bones;
mat4 boneAt(int b){int r=gl_InstanceID;return mat4(texelFetch(bones,ivec2(b*4,r),0),texelFetch(bones,ivec2(b*4+1,r),0),texelFetch(bones,ivec2(b*4+2,r),0),texelFetch(bones,ivec2(b*4+3,r),0));}`;
const MOVE = `transformed=(boneAt(int(rigged.x+.5))*vec4(position,1.)).xyz;if(rigged.y>.001)transformed=mix(transformed,(boneAt(13)*vec4(position,1.)).xyz,rigged.y);`;

/** one operator model, drawn for however many people are wearing it */
export class Squad {
  readonly mesh: T.InstancedMesh; readonly data: Float32Array; private tex: T.DataTexture; n = 0;
  constructor(id: OperatorId, max: number) {
    const S = new Sew(); BUILD[id](S); this.data = new Float32Array(ROW * 4 * max); this.tex = new T.DataTexture(this.data, ROW, max, T.RGBAFormat, T.FloatType); const bones = { value: this.tex };
    const m = new T.MeshStandardMaterial({ side: T.DoubleSide, envMapIntensity: 1.5 }); m.customProgramCacheKey = () => 'operator';
    m.onBeforeCompile = (s) => {
      s.uniforms.bones = bones;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}\nattribute vec3 tone;attribute vec4 surf;varying vec3 vTone,vAt,vTeam;varying vec4 vSurf;`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(boneAt(int(rigged.x+.5)))*objectNormal;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}\nvTone=tone;vSurf=surf;vAt=position+rigged.x*.37;vTeam=texelFetch(bones,ivec2(${BONES * 4},gl_InstanceID),0).rgb;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTone,vAt,vTeam;varying vec4 vSurf;float gRain;${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float kind=floor(vSurf.z+.5),near=1.-smoothstep(.0012,.0045,length(fwidth(vAt)));float big=on(vAt*11.),fine=on(vAt*70.);vec3 base=vTone*(.72+big*.4+fine*.16);gRain=on(vAt*vec3(26.,5.,26.));
          if(kind==1.){vec2 q=floor(vec2(vAt.x+vAt.z,vAt.y)*230.);float w=mod(q.x+q.y,4.)<2.?1.:0.;base*=mix(1.,.62+w*.7,near);}
          if(kind==2.){float w=sin(vAt.x*1500.)*sin(vAt.y*1500.);base*=1.+w*.16*near;}
          diffuseColor.rgb=base;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x*mix(floor(vSurf.z+.5)==2.?.74:.62,1.12,smoothstep(.3,.7,gRain)),.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(vSurf.w<.5&&vSurf.x>.2){float h=on(vAt*(kind==2.?24.:60.))*(kind==2.?.0042:.0014)+on(vAt*(kind==2.?58.:150.))*(kind==2.?.0024:.0005);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(d)*normal-g);}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vSurf.w>.5){diffuseColor.rgb=vec3(0.);totalEmissiveRadiance=vTeam*2.;}');
    };
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'operator-depth'; depth.onBeforeCompile = (s) => { s.uniforms.bones = bones; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`); };
    const M = (this.mesh = new T.InstancedMesh(S.done(), m, max)), I = new T.Matrix4(); for (let i = 0; i < max; i++) M.setMatrixAt(i, I); M.customDepthMaterial = depth; M.count = 0; M.visible = false; M.frustumCulled = false; M.castShadow = M.receiveShadow = true;
  }
  begin() { this.n = 0; }
  bone(b: number, m: T.Matrix4) { m.toArray(this.data, (this.n * ROW + b * 4) * 4); }
  next(team: T.Color) { const i = (this.n * ROW + BONES * 4) * 4; this.data[i] = team.r; this.data[i + 1] = team.g; this.data[i + 2] = team.b; this.n++; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.tex.needsUpdate = true; }
}
