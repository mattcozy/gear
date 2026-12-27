// The machines behind the six newer GEAR: a folding shield, a drone that carries a screen, printing cloth, a floor sensor's ripples, builder's foam and an arm on your back.
// Everything here is made once and shared. Nothing glows except the small lights a real one would have.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flatMetal, poly, Q, rbox } from './materials.js';
import { VEIL } from './veil';
import { worldGun } from './armory';
import type { Camo } from '../sim/weapons';

type G = T.BufferGeometry;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** lands hard and overshoots a hair, the way a latch does */
const snap = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t >= 1 ? 1 : 1 - (1 - t) ** 3 + Math.sin(t * Math.PI) * 0.06; };
const box = (w: number, h: number, d: number, r = 0.006) => rbox(w, h, d, r, 1) as G, cyl = (a: number, b: number, h: number, n = 12) => new T.CylinderGeometry(a, b, h, n) as G;
const at = (g: G, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
/** one mesh out of many pieces */
const join = (list: G[], m: T.Material) => { const all = list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k); return q; }); return new T.Mesh(mergeGeometries(all), m); };
const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, wrap = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const led = (c: string, k = 2.2) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
interface Mats { dark: T.Material; shell: T.Material; steel: T.Material; paint: T.Material; rubber: T.Material; comp: T.MeshStandardMaterial; glass: T.MeshStandardMaterial; star: T.MeshBasicMaterial; craze: T.MeshBasicMaterial; amber: T.Material; white: T.Material; red: T.Material }
let kept: Mats | null = null;
const M = (): Mats => kept ??= {
  dark: poly('#1f2326', 0.7), shell: poly('#3b4144', 0.55), steel: flatMetal('#a4abb0', 0.32, 0.75), paint: poly('#b98a2a', 0.6), rubber: poly('#141617', 0.95), amber: led('#ff9a2e'), white: led('#dfe9ee', 1.4), red: led('#ff3a1e', 2.4),
  // carbon weave under a coat of grey, scraped where it has been dragged
  comp: new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.1, map: canvas(256, 256, (x) => {
    x.fillStyle = '#343a3d'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) { x.fillStyle = (i + j) % 4 < 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.02)'; x.fillRect(i * 2, j * 2, 2, 2); }
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${rnd() < 0.6 ? '196,200,196' : '16,18,19'},${0.08 + rnd() * 0.3})`; x.lineWidth = 0.4 + rnd() * 1.3; const a = rnd() * 256, b = rnd() * 256, l = 8 + rnd() * 60, r = rnd() * 6.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(r) * l, b + Math.sin(r) * l); x.stroke(); }
  }, true) }),
  // polycarbonate: a breath of green-grey, rubbed cloudy at the edges
  glass: new T.MeshStandardMaterial({ color: '#c3d2cd', roughness: 0.18, metalness: 0, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: 0.7, map: canvas(256, 256, (x) => {
    x.fillStyle = 'rgba(150,172,166,.13)'; x.fillRect(0, 0, 256, 256); for (const [a, b, w, h] of [[0, 0, 256, 22], [0, 234, 256, 22], [0, 0, 12, 256], [244, 0, 12, 256]]) { x.fillStyle = 'rgba(176,190,184,.14)'; x.fillRect(a, b, w, h); }
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(226,234,230,${0.05 + rnd() * 0.2})`; x.lineWidth = 0.4 + rnd() * 0.8; const a = rnd() * 256, b = rnd() * 256, l = 10 + rnd() * 70, r = rnd() * 6.3; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(r) * l * 0.5 + 4, b + Math.sin(r) * l * 0.5, a + Math.cos(r) * l, b + Math.sin(r) * l); x.stroke(); }
  }) }),
  // where a round was stopped: a white bruise with cracks running out of it
  star: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, color: '#d3dcd9', map: canvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 26); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(240,246,244,.6)'); g.addColorStop(1, 'rgba(235,242,240,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(20,24,24,.9)'; x.beginPath(); x.arc(64, 64, 4.5, 0, 7); x.fill();
    for (let i = 0; i < 13; i++) { let a = (i / 13) * 6.28 + rnd() * 0.3, r = 5; const far = 26 + rnd() * 36; x.beginPath(); x.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); while (r < far) { r += 6 + rnd() * 7; a += (rnd() - 0.5) * 0.3; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.strokeStyle = `rgba(244,250,248,${0.5 + rnd() * 0.4})`; x.lineWidth = 0.7 + rnd() * 0.9; x.stroke(); }
    for (const r of [15, 27]) { x.beginPath(); for (let i = 0; i <= 13; i++) { const a = (i / 13) * 6.28, q = r + (rnd() - 0.5) * 6; x.lineTo(64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } x.strokeStyle = 'rgba(240,246,244,.4)'; x.lineWidth = 0.8; x.stroke(); }
  }) }),
  craze: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0, color: '#cfd8d5', map: canvas(512, 256, (x) => {
    const P = Array.from({ length: 34 }, () => [rnd() * 512, rnd() * 256]); x.strokeStyle = 'rgba(240,246,244,.55)'; for (const [a, b] of P) for (const [c, d] of P.filter((q) => Math.hypot(q[0] - a, q[1] - b) < 105 && rnd() < 0.42)) { x.lineWidth = 0.6 + rnd(); x.beginPath(); x.moveTo(a, b); x.lineTo((a + c) / 2 + (rnd() - 0.5) * 22, (b + d) / 2 + (rnd() - 0.5) * 22); x.lineTo(c, d); x.stroke(); }
    // the patch you aim through stays clearer than the rest
    x.globalCompositeOperation = 'destination-out'; x.translate(384, 154); x.scale(1, 0.72); const g = x.createRadialGradient(0, 0, 30, 0, 0, 125); g.addColorStop(0, 'rgba(0,0,0,.93)'); g.addColorStop(0.5, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-384, -220, 512, 400);
  }) }),
};

/* ---------- Riot Sleeve ---------- */
const COLS = 5, WIDE = 0.3, RAD = 0.62, STARS = 12;
/** a slab bent round you. `r` how far out, angles from straight ahead, heights from the eye */
function slab(r: number, a: number, y0: number, y1: number, t: number, w = WIDE): G {
  const g = new T.BoxGeometry(1, y1 - y0, t, 4, 1, 1), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const q = a + P.getX(i) * w, R = r + P.getZ(i), nx = N.getX(i), nz = N.getZ(i), y = P.getY(i) + (y0 + y1) / 2; U.setXY(i, (q * r) / 0.5, y / 0.5); P.setXYZ(i, Math.sin(q) * R, y, -Math.cos(q) * R); N.setXYZ(i, Math.cos(q) * nx + Math.sin(q) * nz, N.getY(i), Math.sin(q) * nx - Math.cos(q) * nz); } return g;
}
interface Panels { low: G; top: G; mid: G; parts: { low: G; high: G; glass: G }[]; craze: G; hub: G; star: G }
let panels: Panels | null = null;
/** the lip of the window sits this far under your eye, and this far over it */
const SILL = -0.17, LIP = 0.25, FOOT = -0.86;
function shapes(): Panels {
  if (panels) return panels; const parts: Panels['parts'] = [], all: G[] = [], clear: G[] = [], flat = (l: G[]) => { const m = join(l, M().comp).geometry; return m; };
  for (let i = 0; i < COLS; i++) {
    const r = RAD + Math.abs(i - 2) * 0.007, w = WIDE * 1.03, edge = i === 0 ? -1 : i === 4 ? 1 : 0, low = [slab(r, 0, FOOT + Math.abs(i - 2) ** 2 * 0.035, SILL, 0.012, w), slab(r + 0.008, 0, -0.55, -0.52, 0.01, w * 0.92), slab(r + 0.008, 0, -0.36, -0.33, 0.01, w * 0.92), slab(r, 0, SILL - 0.004, SILL + 0.012, 0.022, w)];
    if (edge) low.push(slab(r, edge * WIDE * 0.49, FOOT + 0.14, LIP + 0.04, 0.022, 0.03)); const high = [slab(r, 0, LIP, LIP + 0.075 - Math.abs(i - 2) ** 2 * 0.009, 0.014, w)], g = slab(r, 0, SILL, LIP, 0.006, w), U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, clamp((U.getX(k) * 0.5) / (WIDE * RAD) + 0.5), clamp((U.getY(k) * 0.5 - SILL) / (LIP - SILL)));
    parts.push({ low: flat(low), high: flat(high), glass: g }); const turn = (q: G) => at(q.clone(), 0, 0, 0, 0, -(i - 2) * WIDE); all.push(turn(parts[i].low), turn(parts[i].high)); clear.push(turn(g));
  }
  const cz = slab(RAD - 0.008, 0, SILL, LIP, 0.001, WIDE * COLS * 0.98).toNonIndexed(), cu = cz.attributes.uv; { const P = cz.attributes.position; for (let i = 0; i < cu.count; i++) cu.setXY(i, Math.atan2(P.getX(i), -P.getZ(i)) / (WIDE * COLS) + 0.5, (P.getY(i) - SILL) / (LIP - SILL)); }
  // the brace on your forearm that it all folds down onto
  const hub = join([at(box(0.13, 0.3, 0.035, 0.012), 0, -0.4, -RAD + 0.045), at(box(0.05, 0.07, 0.05, 0.008), 0, -0.24, -RAD + 0.05), at(cyl(0.026, 0.026, 0.16), 0, -0.4, -RAD + 0.055, 0, 0, Math.PI / 2)], M().dark).geometry;
  return (panels = { low: join(all, M().comp).geometry, top: hub, mid: join(clear, M().glass).geometry, parts, craze: cz, hub, star: new T.PlaneGeometry(1, 1) });
}
/** a riot shield that lives folded on the forearm. Stands at the origin with your eye at 0, 0, 0 and faces -z */
export class Shield {
  readonly root = new T.Group(); private whole = new T.Group(); private split: { low: T.Mesh; high: T.Mesh; glass: T.Mesh; v: number[] }[] = []; private stars: T.InstancedMesh; private craze: T.Mesh; private n = 0; private o = new T.Object3D(); private gone = -1; /** what the last hit did, for a flinch */ jolt = 0;
  constructor() {
    const S = shapes(), m = M(), mesh = (g: G, k: T.Material) => new T.Mesh(g, k), cm = m.craze.clone(); this.whole.add(mesh(S.low, m.comp), mesh(S.mid, m.glass)); this.craze = mesh(S.craze, cm); this.stars = new T.InstancedMesh(S.star, m.star, STARS); this.stars.count = 0; this.stars.frustumCulled = false; this.whole.add(this.craze, this.stars);
    for (let i = 0; i < COLS; i++) { const p = S.parts[i], q = { low: mesh(p.low, m.comp), high: mesh(p.high, m.comp), glass: mesh(p.glass, m.glass), v: [rnd() - 0.5, rnd(), rnd() - 0.5, rnd() - 0.5] }; this.split.push(q); this.root.add(q.low, q.high, q.glass); }
    const lamp = mesh(new T.CircleGeometry(0.006, 8).translate(0.045, -0.29, -RAD + 0.066), m.amber); this.root.add(this.whole, mesh(S.hub, m.dark), lamp); this.root.traverse((o) => { o.renderOrder = o === this.stars || o === this.craze ? 3 : 0; });
  }
  fresh() { this.n = 0; this.stars.count = 0; this.gone = -1; }
  /** a round stopped at this angle (from straight ahead) and height from the eye */
  hit(a = (Math.random() - 0.5) * 0.9, y = SILL + Math.random() * 0.36) {
    a = clamp(a, -0.72, 0.72); y = clamp(y, FOOT + 0.1, LIP + 0.03); const o = this.o, r = RAD + 0.016; o.position.set(Math.sin(a) * r, y, -Math.cos(a) * r); o.rotation.set(0, -a, Math.random() * 6, 'YXZ'); o.scale.setScalar(y > SILL ? 0.13 + Math.random() * 0.09 : 0.07); o.updateMatrix(); this.stars.setMatrixAt(this.n % STARS, o.matrix); this.n++; this.stars.count = Math.min(STARS, this.n); this.stars.instanceMatrix.needsUpdate = true; this.jolt = 1;
  }
  /** `open` 0 folded to 1 locked out, `harm` 0 to 1 */
  set(open: number, harm: number, dt: number) {
    this.jolt *= Math.exp(-dt * 13); if (this.gone >= 0) { this.fall(dt); return; } const flat = open >= 1; this.whole.visible = flat; (this.craze.material as T.MeshBasicMaterial).opacity = harm < 0.2 ? 0 : Math.min(0.75, (harm - 0.2) * 0.95); this.craze.visible = harm > 0.2;
    const up = snap(0, 0.42, open); this.split.forEach((p, i) => { const k = i - 2, side = snap(0.4 + (Math.abs(k) - 1) * 0.2, 0.68 + (Math.abs(k) - 1) * 0.24, open), s = k ? side : 1; for (const q of [p.low, p.high, p.glass]) { q.visible = !flat; q.position.set(0, 0, 0); q.rotation.set(0, -k * WIDE * s, 0); q.scale.set(1, 1, 1); } p.low.scale.y = 0.45 + up * 0.55; p.low.position.y = -(1 - up) * 0.13; p.high.position.y = -(1 - up) * 0.42; p.glass.scale.y = Math.max(0.05, up); p.glass.position.y = -(1 - up) * 0.17; });
  }
  /** it has had enough: the panels let go of each other */
  shatter() { if (this.gone < 0) this.gone = 0; }
  get done() { return this.gone > 0.9; } get broken() { return this.gone >= 0; }
  private fall(dt: number) { this.gone += dt; const t = this.gone; this.whole.visible = false; this.split.forEach((p, i) => { [p.low, p.high, p.glass].forEach((q, j) => { q.visible = true; const v = p.v; q.position.set((i - 2) * 0.5 * t + v[0] * t, (0.5 + v[1] + j * 0.25) * t - 4.9 * t * t, (v[2] - 0.7) * t); q.rotation.set(v[3] * 5 * t, -(i - 2) * WIDE + v[0] * 3 * t, v[2] * 6 * t); }); }); }
}

/* ---------- Body Double ---------- */
export const FILM = { w: 1.05, h: 2.0, frames: 8 };
/** a palm drone with a roll of clear screen under it. The picture is eight steps of a run, front and back, painted before the match (see doubles.ts) */
export class Double {
  readonly root = new T.Group(); private drone = new T.Group(); private props: T.Mesh; private film: T.Mesh; private uv: T.BufferAttribute; private pos: T.BufferAttribute; private base: number[] = []; private side: number[] = []; private t = Math.random() * 9; private torn = -1; private rolls: T.Mesh; private sway = 0; readonly mat: T.MeshBasicMaterial; private flick = 0;
  constructor(map: T.Texture | null) {
    const m = M(), arms: G[] = [at(box(0.13, 0.034, 0.17, 0.014)), at(box(0.05, 0.02, 0.06, 0.006), 0, 0.024, 0.02)], prop: G[] = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { arms.push(at(new T.TorusGeometry(0.066, 0.007, 5, 18) as G, x * 0.12, 0, z * 0.1, Math.PI / 2), at(box(0.075, 0.012, 0.016, 0.003), x * 0.085, -0.002, z * 0.075, 0, x * z * -0.7, 0), at(cyl(0.012, 0.014, 0.03, 8), x * 0.12, 0, z * 0.1)); prop.push(at(new T.CircleGeometry(0.06, 14) as G, x * 0.12, 0.008, z * 0.1, -Math.PI / 2)); }
    this.props = join(prop, new T.MeshBasicMaterial({ color: '#30363a', transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide })); this.rolls = join([at(cyl(0.026, 0.026, FILM.w, 10), 0, -0.05, 0, 0, 0, Math.PI / 2), at(box(0.03, 0.05, 0.05, 0.006), -0.16, -0.03), at(box(0.03, 0.05, 0.05, 0.006), 0.16, -0.03), at(box(0.02, 0.06, 0.06, 0.006), FILM.w / 2, -0.05), at(box(0.02, 0.06, 0.06, 0.006), -FILM.w / 2, -0.05)], m.shell);
    this.drone.add(join(arms, m.dark), this.props, this.rolls, join([at(new T.SphereGeometry(0.006, 6, 5) as G, 0, 0.012, -0.087), at(new T.SphereGeometry(0.006, 6, 5) as G, 0, 0.012, 0.087)], m.red)); this.drone.traverse((o) => { o.castShadow = Q.level > 1; });
    // the film, in two halves with a ragged line between them that only shows once it tears. Front and back carry different pictures
    const R = 9, P: number[] = [], U: number[] = [], I: number[] = [], jag = Array.from({ length: R + 1 }, () => (rnd() - 0.5) * 0.2); for (const back of [0, 1]) for (const h of [0, 1]) { const n = P.length / 3; for (let r = 0; r <= R; r++) for (const e of [0, 1]) { const x = h ? (e ? 0.5 : jag[r]) : e ? jag[r] : -0.5, v = r / R; P.push(x * FILM.w, -v * FILM.h, 0); U.push(back ? 0.5 - x : 0.5 + x, 1 - v); this.base.push(v, back, h, x); this.side.push(h ? 1 : -1); } for (let r = 0; r < R; r++) { const a = n + r * 2; if (back) I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    // seen from -z is the front of you
    const g = new T.BufferGeometry(); this.pos = new T.Float32BufferAttribute(P, 3); this.uv = new T.Float32BufferAttribute(U, 2); g.setAttribute('position', this.pos); g.setAttribute('uv', this.uv); g.setIndex(I); this.mat = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, color: new T.Color(1.35, 1.35, 1.35) }); this.film = new T.Mesh(g, this.mat); this.film.frustumCulled = false; this.film.position.y = -0.05; this.drone.add(this.film); this.root.add(this.drone); this.base.push(...U);
  }
  /** the picture jumps for a moment */
  hit() { this.flick = 0.22; }
  tear() { if (this.torn < 0) this.torn = 0; } get done() { return this.torn > 1.3; } get broken() { return this.torn >= 0; }
  /** at the feet. `open` is how far the roll has come down, `speed` how fast it is running, `bank` how hard it leans */
  set(open: number, speed: number, dt: number, calm = 1) {
    this.t += dt; this.flick = Math.max(0, this.flick - dt); const t = this.t, off = this.torn >= 0; if (off) this.torn += dt; const q = Math.max(0, this.torn), run = clamp(speed / 6), fall = off ? Math.max(-FILM.h + 0.02, 0.25 * q - 4.9 * q * q) : 0; this.sway += (run - this.sway) * Math.min(1, dt * 4);
    this.drone.position.set(0, FILM.h + 0.1 + Math.sin(t * 5.1) * 0.012 * calm + fall + (1 - open) * -0.5, 0); this.drone.rotation.set(-this.sway * 0.2 * (off ? 0 : 1), 0, Math.sin(t * 3.3) * 0.025 * calm + (off ? Math.min(2.4, q * 6) : 0), 'YXZ'); this.film.rotation.x = -this.drone.rotation.x; this.film.rotation.z = off ? -this.drone.rotation.z : 0; this.props.visible = q < 0.4;
    // it steps through the run a dozen times a second, a touch behind the drone, and drops a line now and then
    const fr = Math.floor(t * (speed > 0.5 ? 11.5 : 0)) % FILM.frames, n = this.pos.count, B = this.base, slip = this.flick > 0 ? (Math.floor(t * 40) % 3 - 1) * 0.05 : Math.sin(t * 0.9) > 0.985 ? 0.015 : 0; for (let i = 0; i < n; i++) {
      const v = B[i * 4], back = B[i * 4 + 1], u0 = B[n * 4 + i * 2], v0 = B[n * 4 + i * 2 + 1], x = B[i * 4 + 3], s = this.side[i]; this.uv.setXY(i, (fr + clamp(u0 + slip * Math.sin(v * 30), 0.004, 0.996)) / FILM.frames, (back ? 0 : 0.5) + clamp(v0, 0.004, 0.996) * 0.5);
      const wave = (Math.sin(t * 7 - v * 5) * 0.03 * (0.25 + this.sway) + Math.sin(t * 2.2 + x * 3) * 0.012) * v * calm + this.sway * v * v * 0.1, curl = (1 - open) * 0.02, rip = q * (0.5 + v) * 0.5; this.pos.setXYZ(i, x * FILM.w + (off ? s * rip * 0.6 : 0), Math.max(off ? -this.drone.position.y + 0.06 : -9, -v * FILM.h * open - (off ? q * q * 2 * v : 0)), wave + curl + (off ? s * rip * 0.5 * v : 0)); } this.uv.needsUpdate = this.pos.needsUpdate = true; this.mat.opacity = off ? Math.max(0, 1 - q / 1.2) : this.flick > 0 && Math.floor(t * 30) % 2 ? 0.55 : 1;
  }
  dispose() { this.root.traverse((o) => (o as T.Mesh).geometry?.dispose()); this.mat.dispose(); (this.props.material as T.Material).dispose(); }
}

/* ---------- Chameleon Hood ---------- */
export function cloak(): T.MeshStandardMaterial & { seen: { value: number }; drift: { value: number } } {
  const m = new T.MeshStandardMaterial({ color: '#4b4d46', roughness: 0.92, metalness: 0, side: T.DoubleSide }) as ReturnType<typeof cloak>; m.seen = { value: 1 }; m.drift = { value: 0 }; m.customProgramCacheKey = () => 'cloak1';
  m.onBeforeCompile = (s) => {
    s.uniforms.seen = m.seen; s.uniforms.drift = m.drift; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCloth;uniform float seen,drift;${VEIL}`).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 cell=vCloth*vec3(95.)+vec3(0.,floor(drift)*.37,0.);float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));if(veilAt(cell)>seen+rim*rim*rim*.3*(1.-seen))discard;
      diffuseColor.rgb*=.55+veilHash(floor(cell*.5))*.9;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.08,.95),veilHash(floor(cell*.2)));`);
  }; return m;
}
/** the hood itself: a deep cowl and a short cape over the shoulders. Origin at the head */
let cowl: G | null = null;
export function hoodShape(): G {
  if (cowl) return cowl; const g = new T.SphereGeometry(0.165, 20, 14, Math.PI * 0.5 + 0.62, Math.PI * 2 - 1.24, 0, Math.PI * 0.72) as G, P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), low = clamp(-y / 0.12), f = Math.sin(Math.atan2(x, z) * 9) * 0.006 * (0.4 + low); P.setXYZ(i, x * (0.93 + low * 0.35) + f, y * 1.08 + 0.02 + (z < -0.05 && y > 0.05 ? 0.012 : 0), z * (1.02 + low * 0.2) + f + (z < 0 ? -0.02 : 0.012)); }
  const c = new T.CylinderGeometry(0.165, 0.29, 0.24, 22, 3, true) as G, C = c.attributes.position; for (let i = 0; i < C.count; i++) { const x = C.getX(i), z = C.getZ(i), y = C.getY(i), k = 0.5 - y / 0.24, f = Math.sin(Math.atan2(x, z) * 7) * 0.014 * k; C.setXYZ(i, x * (1 + k * 0.12) + f, y - 0.225 - (z > 0 ? k * 0.05 : 0), z * 0.82 + f + 0.02); }
  g.computeVertexNormals(); c.computeVertexNormals(); return (cowl = mergeGeometries([g, c]));
}

/* ---------- Ground Ear ---------- */
const RIPPLES = 40;
/** every step it hears, as two soft rings where the foot came down. They show through walls, and only ever where a foot was */
export class Ripples {
  readonly mesh: T.InstancedMesh; private list = Array.from({ length: RIPPLES }, () => ({ t: 9, size: 1, x: 0, y: 0, z: 0, k: 0, nx: 0, ny: 1, nz: 0 })); private i = 0; private o = new T.Object3D(); private c = new T.Color(); private idle = true;
  constructor() {
    const map = canvas(128, 128, (x) => { x.clearRect(0, 0, 128, 128); for (const [r, w, a] of [[56, 7, 0.95], [33, 6, 0.6]]) for (let k = 5; k > 0; k--) { x.strokeStyle = `rgba(255,255,255,${a * 0.24})`; x.lineWidth = (w * k) / 4; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); } });
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }), RIPPLES); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.count = RIPPLES; for (let i = 0; i < RIPPLES; i++) this.mesh.setColorAt(i, this.c.set(0)); this.mesh.visible = false;
  }
  /** `loud` 0 to 1: a walk is about a third, a landing is one */
  add(p: { x: number; y: number; z: number }, loud: number, n = { x: 0, y: 1, z: 0 }) { const r = this.list[(this.i = (this.i + 1) % RIPPLES)]; Object.assign(r, { t: 0, x: p.x + n.x * 0.04, y: p.y + n.y * 0.04, z: p.z + n.z * 0.04, size: 1 + loud * 1.7, k: 1 + loud * 1.1, nx: n.x, ny: n.y, nz: n.z }); this.idle = false; }
  update(dt: number, eye: T.Vector3, calm = 1) {
    if (this.idle) return; let any = false; this.list.forEach((r, i) => { r.t += dt / 0.85; const on = r.t < 1; if (on) any = true; const far = Math.hypot(r.x - eye.x, r.z - eye.z), k = on ? r.k * Math.min(1, r.t * 9) * (1 - r.t) ** 1.5 * (0.8 + Math.min(1, far / 18) * 0.7) : 0; this.o.position.set(r.x, r.y, r.z); this.o.lookAt(r.x + r.nx, r.y + r.ny, r.z + r.nz + 1e-5); this.o.scale.setScalar(on ? r.size * (calm < 1 ? 0.8 : 0.25 + (1 - (1 - r.t) ** 2) * 0.85) * (1 + far * 0.018) : 0.0001); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c.setRGB(0.92 * k, 0.86 * k, 0.7 * k)); }); this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true; this.mesh.visible = any; this.idle = !any;
  }
  clear() { for (const r of this.list) r.t = 9; this.mesh.visible = false; this.idle = true; }
}

/* ---------- Hard Foam ---------- */
let can: T.Group | null = null;
export function canister(): T.Group { if (!can) { const m = M(), g = new T.Group(); g.add(join([at(cyl(0.045, 0.045, 0.17, 14)), at(cyl(0.03, 0.045, 0.025, 14), 0, 0.097), at(cyl(0.047, 0.047, 0.014, 14), 0, -0.08)], m.shell), join([at(cyl(0.0465, 0.0465, 0.035, 14), 0, 0.03)], m.paint), join([at(cyl(0.014, 0.018, 0.035, 8), 0, 0.125), at(box(0.014, 0.012, 0.075, 0.003), 0, 0.142, 0.02), at(cyl(0.047, 0.047, 0.008, 14), 0, 0.054)], m.steel), join([at(new T.SphereGeometry(0.007, 6, 5) as G, 0, 0.03, -0.046)], m.amber)); can = g; } return can.clone(); }
/** where the lumps sit, how big, and when each one swells. The same wall every time, so everyone sees the same one */
interface Lump { x: number; y: number; z: number; s: number; sy: number; r: number; at: number; c: number }
const TALL = 2.1; let lumps: Lump[] | null = null, blob: G | null = null, slit: T.MeshBasicMaterial | null = null, foamMat: T.MeshStandardMaterial | null = null;
function plan(): Lump[] {
  if (lumps) return lumps; seed = 91; const L: Lump[] = [], put = (x: number, y: number, z: number, s: number) => L.push({ x, y, z, s, sy: 0.85 + rnd() * 0.3, r: rnd() * 6.3, at: clamp((Math.hypot(x, y * 0.95) / 2.6) * 0.62 + rnd() * 0.08), c: 0.74 + (y / TALL) * 0.2 + rnd() * 0.08 });
  // it goes on in passes, side to side: long low folds, each sagging over the one below
  for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) { const y = 0.1 + r * 0.225, x = (c - 2.5) * 0.52 + (r % 2 ? 0.14 : -0.12) + (rnd() - 0.5) * 0.12; if (r === 8 && Math.abs(x) > 1.05) continue; put(Math.max(-1.25, Math.min(1.25, x)), y + Math.sin(c * 1.7 + r) * 0.03 - (r === 8 ? 0.06 : 0), (rnd() - 0.5) * 0.08, 0.44 + rnd() * 0.08); }
  for (let i = 0; i < 9; i++) put((rnd() - 0.5) * 3.1, 0.05, (i % 2 ? 1 : -1) * (0.2 + rnd() * 0.12), 0.16 + rnd() * 0.08);
  // runs and drips that set before they reached the floor
  for (let i = 0; i < 10; i++) { put((rnd() - 0.5) * 3, 0.35 + rnd() * 1.35, (i % 2 ? 1 : -1) * (0.27 + rnd() * 0.03), 0.05 + rnd() * 0.035); const l = L[L.length - 1]; l.sy = 1.7 + rnd() * 1.6; l.at = Math.min(0.62, l.at + 0.12); } return (lumps = L);
}
/** builder's foam: lumps that swell out of a canister, run together and go hard. `mine` colour nothing: both sides' walls look the same */
let crack: T.PlaneGeometry | null = null;
export class Foam {
  readonly root = new T.Group(); private body: T.InstancedMesh; private cracks: T.InstancedMesh; private o = new T.Object3D(); private grown = -1; private down = -1; private mat: T.MeshStandardMaterial; private can: T.Group; private scars: { x: number; y: number; z: number; k: number }[] = []; private nc = 0; private wide: number; private high: number; private thick: number;
  constructor(wide = 3.4, high = TALL, thick = 0.6) {
    this.wide = wide / 3.4; this.high = high / TALL; this.thick = thick / 0.6; const L = plan();
    if (!blob) { const g = new T.IcosahedronGeometry(1, Q.level > 1 ? 3 : 2) as G, P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + Math.sin(x * 4.1 + y * 2.3) * 0.06 + Math.sin(y * 3.3 - z * 2.7) * 0.05; P.setXYZ(i, x * n, y * n, z * n); } const q = g as T.IcosahedronGeometry; blob = mergeGeometries([q]); smooth(blob); }
    foamMat ??= new T.MeshStandardMaterial({ color: '#a39a83', roughness: 0.96, map: canvas(128, 128, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = 150 + rnd() * 90; x.fillStyle = `rgba(${v},${v * 0.96},${v * 0.86},.16)`; x.beginPath(); x.arc(rnd() * 128, rnd() * 128, 0.6 + rnd() * 2.1, 0, 7); x.fill(); } }, true) });
    slit ??= new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, map: canvas(256, 128, (x) => { const w = (a: number, b: number, dir: number, len: number, wide: number) => { x.beginPath(); x.moveTo(a, b); for (let i = 0; i < len; i++) { dir += (rnd() - 0.5) * 1.1; a += Math.cos(dir) * 9; b += Math.sin(dir) * 9; x.lineTo(a, b); if (wide > 1.2 && rnd() < 0.3) w2.push([a, b, dir + (rnd() < 0.5 ? 0.9 : -0.9), wide * 0.55]); } x.strokeStyle = 'rgba(38,31,20,.9)'; x.lineWidth = wide; x.stroke(); }, w2: number[][] = []; w(20, 64, 0, 24, 3.4); w(70, 20, 0.8, 9, 2.2); while (w2.length) { const q = w2.pop()!; w(q[0], q[1], q[2], 5, q[3]); } }) });
    this.mat = foamMat.clone(); this.body = new T.InstancedMesh(blob, this.mat, L.length); this.cracks = new T.InstancedMesh((crack ??= new T.PlaneGeometry(1.5, 0.75)), slit, 24); this.cracks.count = 0; const c = new T.Color(); L.forEach((l, i) => this.body.setColorAt(i, c.setScalar(l.c))); this.body.frustumCulled = this.cracks.frustumCulled = false; this.body.castShadow = Q.level > 1; this.body.receiveShadow = true;
    this.can = canister(); this.can.position.set(0.12, 0.2, -0.3 * this.thick); this.can.rotation.set(-0.5, 0.3, 0.5); this.root.add(this.body, this.cracks, this.can); this.grow(1);
  }
  /** a chip out of it where a round went in, in its own space */
  chip(p: { x: number; y: number; z: number }) { const near = this.scars.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < 0.18); if (near) near.k = Math.min(1, near.k + 0.2); else { this.scars.push({ ...p, k: 0.3 }); if (this.scars.length > 14) this.scars.shift(); } this.grown = -1; }
  /** 0 nothing to 1 full size */
  grow(g: number, up?: boolean[]) {
    const key = g + (up?.filter(Boolean).length ?? 0); if (key === this.grown || this.down >= 0) return; this.grown = key; this.mat.roughness = 0.4 + 0.56 * ramp(0.7, 1, g); plan().forEach((l, i) => { const slow = up?.length && g >= 1 && !up[Math.min(up.length - 1, Math.max(0, Math.floor((l.x / 3.4 + 0.5) * up.length)))] ? 0.45 : 1, k = clamp((g - l.at) / 0.38) * slow, s = k <= 0 ? 0.0001 : (1 - (1 - k) ** 2) * (1 + Math.sin(k * Math.PI) * 0.1); let dent = 0; for (const q of this.scars) { const d = Math.hypot(q.x - l.x * this.wide, q.y - l.y * this.high); if (d < 0.34) dent = Math.max(dent, q.k * (1 - d / 0.34)); } this.place(i, l.x * this.wide, l.y * this.high * (0.35 + 0.65 * s), l.z * this.thick, l, s, 1 - dent * 0.42); }); this.body.instanceMatrix.needsUpdate = true;
  }
  private place(i: number, x: number, y: number, z: number, l: Lump, s: number, flat: number, rx = 0) { const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, l.s > 0.3 ? Math.sin(l.r) * 0.2 + (l.r > 3.1 ? Math.PI : 0) : l.r, l.s > 0.3 ? Math.sin(l.r * 3) * 0.13 : 0, 'YXZ'); o.scale.set(l.s * s, l.s * l.sy * s * (l.s > 0.3 ? 0.42 : 1), l.s * s * (l.s > 0.3 ? 0.6 : 0.85) * (0.4 + 0.6 * flat)); o.updateMatrix(); this.body.setMatrixAt(i, o.matrix); }
  /** 0 whole to 1 about to go: cracks open on both faces */
  harm(h: number) { const n = Math.floor(clamp((h - 0.15) / 0.8) * 12) * 2; if (n === this.nc || this.down >= 0) return; this.nc = n; for (let i = 0; i < n; i++) { const o = this.o, k = i >> 1, a = Math.sin(k * 12.9898) * 43758.5453, q = a - Math.floor(a), b = Math.sin(k * 78.233) * 12543.123, r = b - Math.floor(b), f = i % 2 ? 1 : -1; o.position.set((q - 0.5) * 1.9 * this.wide, (0.5 + r * 0.95) * this.high, f * 0.35 * this.thick); o.rotation.set(0, f < 0 ? Math.PI : 0, (q - 0.5) * 2.2); o.scale.setScalar(0.55 + r * 0.4); o.updateMatrix(); this.cracks.setMatrixAt(i, o.matrix); } this.cracks.count = n; this.cracks.instanceMatrix.needsUpdate = true; }
  crumble() { if (this.down < 0) { this.down = 0; this.cracks.count = 0; } } get done() { return this.down > 1.6; } get broken() { return this.down >= 0; }
  update(dt: number) { if (this.down < 0) return; this.down += dt; plan().forEach((l, i) => { const w = 0.05 + (1 - l.y / TALL) * 0.12, t = Math.max(0, this.down - w), vx = Math.sin(l.r) * 0.9, vz = Math.cos(l.r * 1.7) * 1.1, y = Math.max(l.s * 0.35, l.y * this.high + 0.4 * t - 4.9 * t * t), k = 1 - ramp(0.8, 1.5, this.down); this.place(i, l.x * this.wide + vx * Math.min(t, 0.75), y, l.z + vz * Math.min(t, 0.75), l, Math.max(0.0001, 0.8 * k), 1, t * 4 * Math.sin(l.r)); }); this.body.instanceMatrix.needsUpdate = true; this.can.position.y = Math.max(0.05, 0.2 - 3 * this.down * this.down); }
  dispose() { this.body.dispose(); this.cracks.dispose(); this.mat.dispose(); }
}
/** the rough lumps share corners, so light rolls round them instead of catching flat faces */
function smooth(g: G) { const P = g.attributes.position, N = new Map<string, T.Vector3>(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), key = (i: number) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); const n = b.clone().sub(a).cross(c.clone().sub(a)); for (let j = 0; j < 3; j++) { const k = key(i + j), v = N.get(k); if (v) v.add(n); else N.set(k, n.clone()); } } const O = g.attributes.normal; for (let i = 0; i < P.count; i++) { const v = N.get(key(i))!.clone().normalize(); O.setXYZ(i, v.x, v.y, v.z); } }

/* ---------- Third Arm ---------- */
const UPPER = 0.36, FORE = 0.34;
let limb: { base: G; up: G; fore: G; wrist: G; upS: G; foreS: G; wristS: G; lens: G; lamp: G } | null = null;
/** a slim arm on a back plate, your sidearm at the end of it and a camera beside that. Bones run along -z from each joint */
export class ThirdArm {
  readonly root = new T.Group(); private up = new T.Group(); private fore = new T.Group(); private head = new T.Group(); private gun: T.Group; readonly muzzle = new T.Vector3(); private end: [number, number]; private kick = 0; private yaw = 0; private pitch = 0; private a = new T.Vector3(); private b = new T.Vector3(); private e = new T.Vector3(); private v = new T.Vector3();
  constructor(camo: Camo, parts: readonly string[] = [], gun?: T.Group, id = 'pistol') { this.end = id === 'lastword' ? [0.095, -0.276] : [0.085, -0.23];
    const m = M(); if (!limb) { const j = (l: G[]) => join(l, m.dark).geometry; limb = {
      base: j([at(box(0.15, 0.24, 0.035, 0.012), 0, -0.1, 0.03), at(box(0.075, 0.1, 0.05, 0.012), 0, 0, 0.03), at(cyl(0.034, 0.034, 0.07, 14), 0, 0, 0, 0, 0, Math.PI / 2)]), up: j([at(box(0.032, 0.036, UPPER - 0.05, 0.008), 0, 0, -UPPER / 2), at(cyl(0.029, 0.029, 0.062, 14), 0, 0, -UPPER, 0, 0, Math.PI / 2)]), fore: j([at(box(0.026, 0.03, FORE - 0.05, 0.007), 0, 0, -FORE / 2), at(cyl(0.02, 0.02, 0.05, 12), 0, 0, -FORE, 0, 0, Math.PI / 2)]), wrist: j([at(box(0.042, 0.05, 0.075, 0.01), 0, -0.012, 0.005), at(box(0.034, 0.03, 0.06, 0.008), -0.04, 0.014, -0.02)]),
      upS: j([at(cyl(0.007, 0.007, UPPER * 0.72, 8), 0.022, 0.012, -UPPER * 0.5, Math.PI / 2), at(cyl(0.011, 0.011, UPPER * 0.32, 8), 0.022, 0.012, -UPPER * 0.36, Math.PI / 2), at(cyl(0.018, 0.018, 0.068, 12), 0, 0, -UPPER, 0, 0, Math.PI / 2)]), foreS: j([at(cyl(0.006, 0.006, FORE * 0.72, 8), -0.017, 0.012, -FORE * 0.5, Math.PI / 2), at(cyl(0.012, 0.012, 0.055, 10), 0, 0, -FORE, 0, 0, Math.PI / 2)]), wristS: j([at(cyl(0.012, 0.012, 0.012, 12), -0.04, 0.014, -0.052, Math.PI / 2), at(box(0.006, 0.05, 0.05, 0.002), 0.022, 0.006, -0.005)]), lens: at(new T.CircleGeometry(0.0085, 12) as G, -0.04, 0.014, -0.0585, 0, Math.PI), lamp: at(new T.CircleGeometry(0.0045, 8) as G, -0.031, 0.0255, -0.051, 0, Math.PI) }; }
    const L = limb, mesh = (g: G, k: T.Material) => new T.Mesh(g, k); this.gun = gun ?? worldGun(id, camo, parts as never); this.gun.position.set(0, 0.052, -0.05); this.gun.rotation.set(0, 0, 0); this.up.add(mesh(L.up, m.shell), mesh(L.upS, m.steel)); this.fore.add(mesh(L.fore, m.shell), mesh(L.foreS, m.steel)); this.head.add(mesh(L.wrist, m.dark), mesh(L.wristS, m.steel), mesh(L.lens, m.rubber), mesh(L.lamp, m.red), this.gun);
    this.root.add(mesh(L.base, m.dark), this.up, this.fore, this.head); this.root.traverse((o) => { o.castShadow = Q.level > 1; });
  }
  shot() { this.kick = 1; }
  /** `open` 0 folded flat to 1 up. `reach` is where the hand goes from the shoulder mount, `yaw` and `pitch` where it points, all in the wearer's own frame */
  set(open: number, reach: T.Vector3, yaw: number, pitch: number, dt: number, t = 0) {
    // the head swings in short decided moves: fast, then settled
    const k = 1 - Math.exp(-dt * 15); this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; this.kick *= Math.exp(-dt * 14); const lift = snap(0.05, 0.5, open), out = snap(0.42, 0.85, open), turn = snap(0.75, 1, open), { a, b, e, v } = this;
    b.set(0.02, -0.1, 0.09).lerp(v.set(reach.x * 0.4, 0.3, 0.14), lift).lerp(reach, out); b.y += Math.sin(t * 2.1) * 0.004 * open; b.x += Math.sin(this.yaw) * -0.07 * turn; b.z += this.kick * 0.035; b.y += this.kick * 0.012;
    // two bones and an elbow that stays up and out behind the shoulder
    const L = clamp(b.length(), 0.08, UPPER + FORE - 0.01); v.copy(b).normalize(); const along = (UPPER * UPPER - FORE * FORE + L * L) / (2 * L), side = Math.sqrt(Math.max(0, UPPER * UPPER - along * along)); a.set(0.45, 1, 0.55); a.addScaledVector(v, -a.dot(v)).normalize(); e.copy(v).multiplyScalar(along).addScaledVector(a, side);
    aim(this.up, e, null); this.fore.position.copy(e); aim(this.fore, b, e); this.head.position.copy(b); this.head.rotation.set(this.pitch * turn + (1 - turn) * 1.35 + this.kick * 0.16, this.yaw * turn, 0, 'YXZ'); this.head.updateMatrix(); this.muzzle.set(0, this.end[0], this.end[1]).applyMatrix4(this.head.matrix);
  }
  get gone() { return Math.abs(this.kick); }
}
const E0 = new T.Vector3(), aim = (o: T.Object3D, to: T.Vector3, from: T.Vector3 | null) => { const d = to.clone().sub(from ?? E0); o.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0, 'YXZ'); };

/* ---------- Winch Glove ---------- */
/** the hook: a shank, an eye the cable is swaged into, and three claws. Points along -z, the cable comes off at +z */
let hookG: { steel: G; dark: G } | null = null, winchG: Record<'dark' | 'shell' | 'steel' | 'paint' | 'rubber' | 'drum' | 'wound' | 'lamp', G> | null = null;
export function hookModel(): T.Group {
  const m = M(); if (!hookG) {
    // each claw leaves the nose, sweeps out and back, and ends in a barb
    const claw = (a: number) => { const arc = new T.TorusGeometry(0.03, 0.0038, 7, 12, Math.PI * 0.56) as G; arc.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0)).setPosition(0, 0.001, -0.02)); return [at(arc, 0, 0, 0, 0, 0, a), at(at(new T.ConeGeometry(0.0055, 0.02, 7) as G, 0, 0.0305, -0.011, Math.PI / 2 + 0.12), 0, 0, 0, 0, 0, a)]; };
    hookG = { steel: join([at(cyl(0.0058, 0.0085, 0.066, 10), 0, 0, -0.014, -Math.PI / 2), at(new T.ConeGeometry(0.0085, 0.02, 10) as G, 0, 0, -0.057, -Math.PI / 2), ...[0.3, 2.394, 4.489].flatMap(claw)], hookM()).geometry as G, dark: join([at(cyl(0.0102, 0.0102, 0.022, 12), 0, 0, 0.026, Math.PI / 2), at(cyl(0.0075, 0.0075, 0.012, 10), 0, 0, 0.042, Math.PI / 2), at(new T.TorusGeometry(0.0095, 0.002, 6, 14) as G, 0, 0, 0.014)], m.dark).geometry as G }; }
  const g = new T.Group(); g.add(new T.Mesh(hookG.steel, hookM()), new T.Mesh(hookG.dark, m.dark)); return g;
}
/** a motor, a drum of cable and a hook in its cradle, strapped along the top of a forearm. The hand is at -z, the arm runs through the middle */
export class Winch {
  readonly root = new T.Group(); private drum = new T.Group(); readonly hook = hookModel(); /** where the cable leaves it */ readonly mouth = new T.Vector3(0, 0.092, -0.115); private speed = 0;
  constructor() {
    const m = M(), g = (l: G[], k: T.Material) => join(l, k).geometry as G, P = Math.PI / 2, band = (z: number, r: number) => at(new T.TorusGeometry(r, 0.0065, 6, 28).scale(1, 1, 2.3) as G, 0, 0, z), bolts = (x: number, y: number, z: number, r: number, n: number) => Array.from({ length: n }, (_, i) => at(cyl(0.0028, 0.0028, 0.004, 6), x, y + Math.sin((i / n) * 6.283) * r, z + Math.cos((i / n) * 6.283) * r, 0, 0, P));
    winchG ??= {
      // saddle over the sleeve, two straps, the cheek plates that hold the drum, the gearbox
      dark: g([band(-0.052, 0.057), band(0.058, 0.0705), at(box(0.064, 0.012, 0.17, 0.004), 0, 0.058, 0), at(box(0.0075, 0.062, 0.078, 0.003), -0.0275, 0.087, 0), at(box(0.0075, 0.062, 0.078, 0.003), 0.0275, 0.087, 0), at(box(0.02, 0.05, 0.062, 0.006), 0.04, 0.089, 0.002), at(cyl(0.0185, 0.0185, 0.012, 14), -0.036, 0.084, 0.093, P)], m.dark),
      shell: g([at(cyl(0.0205, 0.0205, 0.092, 16), -0.036, 0.084, 0.06 + 0.012, P), at(box(0.03, 0.02, 0.06, 0.005), 0.012, 0.074, 0.062), at(box(0.036, 0.01, 0.075, 0.003), 0, 0.07, -0.075), at(box(0.006, 0.036, 0.05, 0.002), -0.0175, 0.09, -0.058), at(box(0.006, 0.036, 0.05, 0.002), 0.0175, 0.09, -0.058)], m.shell),
      // cooling fins, the guide the hook sits in, rollers, bolts, an axle end
      steel: g([...[0, 1, 2, 3, 4, 5].map((i) => at(cyl(0.0225, 0.0225, 0.0035, 16), -0.036, 0.084, 0.045 + i * 0.0085, P)), at(new T.TorusGeometry(0.0135, 0.0032, 7, 18) as G, 0, 0.092, -0.11), at(box(0.006, 0.02, 0.012, 0.002), 0, 0.078, -0.11), at(cyl(0.0042, 0.0042, 0.032, 8), 0, 0.104, -0.075, 0, 0, P), at(cyl(0.0042, 0.0042, 0.032, 8), 0, 0.08, -0.075, 0, 0, P), at(cyl(0.0095, 0.0095, 0.006, 12), 0.0525, 0.092, 0.004, 0, 0, P), ...bolts(0.0515, 0.089, 0.002, 0.0195, 4), ...bolts(-0.0322, 0.092, 0, 0.03, 5), at(box(0.018, 0.008, 0.012, 0.002), -0.05, 0.026, -0.052, 0, 0, 0.5), at(box(0.018, 0.008, 0.012, 0.002), -0.066, 0.026, 0.058, 0, 0, 0.5)], m.steel),
      paint: g([at(box(0.0085, 0.012, 0.05, 0.002), 0.0278, 0.1125, 0), at(cyl(0.0208, 0.0208, 0.009, 16), -0.036, 0.084, 0.03, P)], m.paint),
      // the lead from the motor, stapled down the saddle
      rubber: g([new T.TubeGeometry(new T.CatmullRomCurve3([[-0.036, 0.084, 0.118], [-0.03, 0.09, 0.132], [-0.004, 0.084, 0.126], [0.012, 0.078, 0.1], [0.012, 0.076, 0.09]].map(([x, y, z]) => new T.Vector3(x, y, z))), 18, 0.0042, 6) as unknown as G], m.rubber),
      drum: g([at(cyl(0.032, 0.032, 0.0035, 22), -0.0205, 0, 0, 0, 0, P), at(cyl(0.032, 0.032, 0.0035, 22), 0.0205, 0, 0, 0, 0, P), ...[0, 1, 2, 3, 4].map((i) => at(box(0.005, 0.022, 0.004, 0.001), -0.0228, Math.cos(i * 1.257) * 0.018, Math.sin(i * 1.257) * 0.018, i * 1.257)), ...[0, 1, 2, 3, 4].map((i) => at(box(0.005, 0.022, 0.004, 0.001), 0.0228, Math.cos(i * 1.257) * 0.018, Math.sin(i * 1.257) * 0.018, i * 1.257))], m.steel),
      wound: g([at(cyl(0.021, 0.021, 0.038, 14), 0, 0, 0, 0, 0, P), ...Array.from({ length: 9 }, (_, i) => at(new T.TorusGeometry(0.0248, 0.0026, 5, 22) as G, -0.0168 + i * 0.0042, 0, 0, 0, P + 0.05))], m.dark), lamp: g([at(new T.SphereGeometry(0.0032, 8, 6) as G, 0.04, 0.115, -0.018)], m.amber),
    };
    const w = winchG; for (const k of ['dark', 'shell', 'steel', 'paint', 'rubber'] as const) this.root.add(new T.Mesh(w[k], k === 'steel' ? trim() : m[k])); this.root.add(new T.Mesh(w.lamp, m.amber)); this.drum.add(new T.Mesh(w.drum, trim()), new T.Mesh(w.wound, wire())); this.drum.position.set(0, 0.092, 0); this.hook.position.set(0, 0.092, -0.115); this.root.scale.setScalar(0.88); this.root.add(this.drum, this.hook); this.root.traverse((o) => { o.castShadow = Q.level > 1; });
  }
  /** `run`: how fast the drum turns, in radians a second, out or in. `home`: is the hook in its cradle? */
  set(run: number, home: boolean, dt: number) { this.speed += (run - this.speed) * Math.min(1, dt * 14); this.drum.rotation.x += this.speed * dt; this.hook.visible = home; }
  /** strap it on to an arm made by hands.ts, wherever that arm is hung */
  strap(limb: T.Object3D) { let f: { at: number[]; to: number[] } | null = null, on: T.Object3D = limb; limb.traverse((o) => { if (!f && o.userData.fore) { f = o.userData.fore; on = o; } }); if (!f || this.root.parent === on) return; const { at: a, to } = f as { at: number[]; to: number[] }; on.add(this.root); this.root.position.set(a[0], a[1], a[2]); lie(this.root.quaternion, new T.Vector3(to[0], to[1], to[2]), new T.Vector3(-0.25, 1, 0.35)); }
}
let wireM: T.Material | null = null, trimM: T.Material | null = null, clawM: T.Material | null = null;
/** cable, the machine's bare metal, and the hook: oiled steel, a good deal darker than the bright steel on a gun's bolt */
const wire = () => (wireM ??= flatMetal('#4c5154', 0.5, 0.7)), trim = () => (trimM ??= flatMetal('#6b7174', 0.42, 0.75)), hookM = () => (clawM ??= flatMetal('#5b6063', 0.38, 0.8));
const LX = new T.Vector3(), LY = new T.Vector3(), LZ = new T.Vector3(), LM = new T.Matrix4();
/** turned so that -z runs along `to` and +y is as near `up` as it can be */
export function lie(q: T.Quaternion, to: T.Vector3, up: T.Vector3) { LZ.copy(to).normalize().negate(); LX.crossVectors(up, LZ).normalize(); LY.crossVectors(LZ, LX); return q.setFromRotationMatrix(LM.makeBasis(LX, LY, LZ)); }

/** one of each, for the hidden frame before a match. Everything they use has been seen by the graphics card after that */
export function showpieces(): T.Object3D[] {
  const s = new Shield(); s.hit(0, 0); s.set(1, 1, 0.01); const s2 = new Shield(); s2.set(0.8, 0, 0.01); const r = new Ripples(); r.add({ x: 0, y: 0, z: 0 }, 1); r.update(0.1, new T.Vector3()); const f = new Foam(); f.harm(1); const c = new T.Mesh(hoodShape(), cloak()); return [new Winch().root, hookModel(), s.root, s2.root, r.mesh, f.root, c, canister()];
}
