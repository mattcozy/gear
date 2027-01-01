// Attachments. One body for each, set on every gun by the table MOUNTS: where its sight sits, how thick its barrel is, where there is room for a box.
// They keep their factory finish. The gun wears the camo.
import { AdditiveBlending, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, SRGBColorSpace, Vector3 } from 'three';
import { Bench, brushed, inks, ring, type Live, type P2 } from './forge';
import type { PartId } from '../../sim/parts';

type V3 = [number, number, number];
interface Mount {
  /** top of the rail, where along it a sight goes, how wide a foot it needs, how far from your eye it ends up, and which moving part it rides on */
  sight: { y: number; u: number; w: number; eye?: number; on?: string; k?: number };
  /** the bore, where attachments start, the thickness there, and the fat of a silencer. `x` for guns with more than one barrel */
  muzzle?: { y: number; u: number; r: number; can: number; long: number; look: 'round' | 'slab' | 'ribbed' | 'square' | 'plain'; bar: number; style: 'ports' | 'shroud' | 'heavy' | 'chambers' | 'comp'; on?: string };
  gyro?: V3; /** the front grip hangs here, or where the gyro does */ grip?: V3; feed?: { at: V3; w: number; l: number }; laser?: V3; laserOn?: string; bipod?: V3; fuse?: V3; scope?: { y: number; u: number; r: number; x?: number };
}
// along the gun, up, out to the right
const MOUNTS: Record<string, Mount> = {
  amx27: { sight: { y: 0.0605, u: -0.03, w: 0.03 }, muzzle: { y: 0.012, u: 0.53, r: 0.0168, can: 0.0215, long: 0.2, look: 'round', bar: 0.13, style: 'ports' }, gyro: [0.335, -0.034, 0], feed: { at: [0.071, -0.052, 0], w: 0.046, l: 0.082 } },
  m4: { sight: { y: 0.0557, u: -0.02, w: 0.032 }, muzzle: { y: 0.02, u: 0.47, r: 0.0138, can: 0.0205, long: 0.19, look: 'ribbed', bar: 0.12, style: 'ports' }, gyro: [0.306, -0.0135, 0], feed: { at: [0.063, -0.046, 0], w: 0.055, l: 0.088 } },
  warmonger: { sight: { y: 0.0607, u: 0.005, w: 0.036 }, muzzle: { y: 0.02, u: 0.466, r: 0.0158, can: 0.0265, long: 0.2, look: 'slab', bar: 0.13, style: 'chambers' }, gyro: [0.322, -0.03, 0], feed: { at: [0.061, -0.0715, 0], w: 0.066, l: 0.104 } },
  fpsmc: { sight: { y: 0.0597, u: -0.005, w: 0.028 }, muzzle: { y: 0.02, u: 0.33, r: 0.0145, can: 0.0215, long: 0.18, look: 'round', bar: 0.13, style: 'shroud' }, gyro: [0.264, -0.016, 0], feed: { at: [0.09, -0.041, 0], w: 0.044, l: 0.09 }, laser: [0.268, 0.004, -0.0245] },
  ripper: { sight: { y: 0.0665, u: 0.012, w: 0.03 }, muzzle: { y: 0.022, u: 0.21, r: 0.0152, can: 0.02, long: 0.14, look: 'round', bar: 0.12, style: 'shroud' }, gyro: [0.148, -0.018, 0], feed: { at: [-0.079, -0.143, 0], w: 0.05, l: 0.088 }, laser: [0.104, 0.012, -0.042] },
  ruin: { sight: { y: 0.0747, u: 0.02, w: 0.034 }, muzzle: { y: 0.02, u: 0.498, r: 0.0158, can: 0.024, long: 0.2, look: 'slab', bar: 0.14, style: 'heavy' }, gyro: [0.338, -0.026, 0], bipod: [0.408, -0.014, 0] },
  mp60: { sight: { y: 0.0685, u: 0.03, w: 0.036, on: 'cover' }, muzzle: { y: 0.02, u: 0.568, r: 0.0165, can: 0.024, long: 0.2, look: 'slab', bar: 0.14, style: 'heavy' }, gyro: [0.376, -0.033, 0], bipod: [0.442, -0.022, 0] },
  '769': { sight: { y: 0.062, u: -0.02, w: 0.02, eye: 0.34 }, muzzle: { y: 0.0185, u: 0.606, r: 0.0175, can: 0.02, long: 0.1, look: 'plain', bar: 0.1, style: 'heavy', on: 'mag' }, laser: [0.5, -0.024, 0], laserOn: 'mag' },
  quad: { sight: { y: 0.0605, u: -0.028, w: 0.024, eye: 0.34 }, muzzle: { y: 0.028, u: 0.438, r: 0.015, can: 0.036, long: 0.15, look: 'square', bar: 0.1, style: 'heavy', on: 'b' }, laser: [0.375, -0.014, 0], laserOn: 'b' },
  snpr67: { sight: { y: 0.0815, u: -0.075, w: 0.034, eye: 0.37 }, muzzle: { y: 0.042, u: 0.6, r: 0.0192, can: 0.0285, long: 0.27, look: 'slab', bar: 0.16, style: 'chambers' }, feed: { at: [0.047, -0.06, 0], w: 0.05, l: 0.112 }, scope: { y: 0.13, u: 0.24, r: 0.0395 } },
  kar98: { sight: { y: 0.0655, u: -0.055, w: 0.024, eye: 0.4 }, muzzle: { y: 0.042, u: 0.642, r: 0.0098, can: 0.0185, long: 0.21, look: 'plain', bar: 0.14, style: 'chambers' }, feed: { at: [0.004, -0.0095, 0], w: 0.047, l: 0.12 }, scope: { y: 0.122, u: 0.222, r: 0.0238 } },
  bucker: { sight: { y: 0.1365, u: -0.03, w: 0.034 }, fuse: [0.052, 0.137, 0] },
  famas: { sight: { y: 0.1215, u: 0.07, w: 0.03, eye: 0.29 }, muzzle: { y: 0.02, u: 0.436, r: 0.0138, can: 0.0215, long: 0.17, look: 'ribbed', bar: 0.11, style: 'shroud' }, gyro: [0.27, -0.012, 0], feed: { at: [-0.159, -0.0415, 0], w: 0.052, l: 0.098 } },
  an94: { sight: { y: 0.0887, u: 0.03, w: 0.032 }, muzzle: { y: 0.02, u: 0.45, r: 0.0152, can: 0.0235, long: 0.2, look: 'round', bar: 0.12, style: 'heavy' }, gyro: [0.226, -0.016, 0], feed: { at: [0.069, -0.034, 0], w: 0.056, l: 0.088 } },
  intermission: { sight: { y: 0.0842, u: -0.03, w: 0.034, eye: 0.36 }, feed: { at: [0.042, -0.024, 0], w: 0.058, l: 0.104 }, scope: { y: 0.152, u: 0.202, r: 0.038 } },
  strgr: { sight: { y: 0.0495, u: -0.05, w: 0.028, eye: 0.29 }, muzzle: { y: 0.053, u: 0.229, r: 0.0162, can: 0.0225, long: 0.13, look: 'square', bar: 0.045, style: 'heavy' }, laser: [0.11, 0.016, 0.0275] },
  pistol: { sight: { y: 0.048, u: -0.026, w: 0.022, eye: 0.42, k: 0.86 }, muzzle: { y: 0.032, u: 0.142, r: 0.0085, can: 0.0165, long: 0.15, look: 'round', bar: 0.085, style: 'comp' }, laser: [0.082, -0.0135, 0] },
  corkscrew: { sight: { y: 0.0637, u: -0.005, w: 0.028 }, muzzle: { y: 0.024, u: 0.342, r: 0.0158, can: 0.0215, long: 0.17, look: 'round', bar: 0.12, style: 'shroud' }, gyro: [0.345, 0.004, 0], laser: [0.3, 0.03, -0.026] },
  landlord: { sight: { y: 0.0704, u: 0.014, w: 0.028, eye: 0.23 }, muzzle: { y: 0.036, u: 0.452, r: 0.0178, can: 0.0265, long: 0.17, look: 'square', bar: 0.1, style: 'heavy' }, laser: [0.352, 0.03, -0.026] },
  eviction: { sight: { y: 0.1049, u: 0.02, w: 0.028, eye: 0.29 } },
  tally: { sight: { y: 0.0687, u: -0.01, w: 0.032 }, muzzle: { y: 0.02, u: 0.437, r: 0.0138, can: 0.0215, long: 0.19, look: 'slab', bar: 0.12, style: 'chambers' }, gyro: [0.206, -0.016, 0], feed: { at: [0.065, -0.05, 0], w: 0.055, l: 0.096 } },
  slowburn: { sight: { y: 0.0707, u: 0.005, w: 0.034 }, muzzle: { y: 0.02, u: 0.53, r: 0.0158, can: 0.0245, long: 0.2, look: 'ribbed', bar: 0.14, style: 'heavy' }, gyro: [0.35, -0.04, 0], bipod: [0.412, -0.02, 0] },
  squeaker: { sight: { y: 0.0762, u: 0.01, w: 0.032 }, muzzle: { y: 0.02, u: 0.338, r: 0.0138, can: 0.0212, long: 0.16, look: 'plain', bar: 0.1, style: 'comp' }, gyro: [0.24, -0.032, 0], laser: [0.262, 0.03, 0.0255], feed: { at: [0.06, -0.03, 0], w: 0.05, l: 0.085 } },
  opinion: { sight: { y: 0.0837, u: -0.03, w: 0.032, eye: 0.34 }, muzzle: { y: 0.042, u: 0.626, r: 0.0152, can: 0.0225, long: 0.24, look: 'plain', bar: 0.12, style: 'chambers' }, feed: { at: [0.05, -0.012, 0], w: 0.052, l: 0.1 }, scope: { y: 0.136, u: 0.186, r: 0.0282 } },
  hammer50: { sight: { y: 0.1067, u: 0.01, w: 0.034, eye: 0.34 }, feed: { at: [0.048, -0.026, 0], w: 0.062, l: 0.112 }, scope: { y: 0.162, u: 0.262, r: 0.0418 } },
  arma22: { sight: { y: 0.0955, u: -0.006, w: 0.036, eye: 0.3 }, muzzle: { y: 0.03, u: 0.366, r: 0.0222, can: 0.032, long: 0.17, look: 'round', bar: 0.1, style: 'heavy' }, feed: { at: [0.032, -0.04, 0], w: 0.066, l: 0.098 }, laser: [0.28, 0.022, -0.046] },
  lastword: { sight: { y: 0.0709, u: 0.012, w: 0.022, eye: 0.42, k: 0.86 }, muzzle: { y: 0.0433, u: 0.2, r: 0.0138, can: 0.02, long: 0.12, look: 'square', bar: 0.06, style: 'comp' }, laser: [0.12, -0.0045, 0] },
};
const RISE = 0.0355, WARM = '#ff8b2e';

/* ---------- glass and light: every piece shares these, so a new sight never needs a new shader ---------- */
const lights = new Map<string, MeshBasicMaterial>();
const beam = (color: string, opacity = 1) => { const k = color + opacity; let m = lights.get(k); if (!m) lights.set(k, (m = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }))); return m; };
const eye = new Vector3(), look = new Vector3();
/** a mark that hangs far ahead inside a window: it slides across the glass as the gun moves, and always sits exactly where the round goes */
export function mark(into: Group, what: Mesh[], at: V3, half: [number, number]) {
  const g = new Group(); what.forEach((m, i) => { m.renderOrder = 3 - Math.min(1, i); g.add(m); }); g.position.set(...at); into.add(g);
  return (s: Live) => { eye.setFromMatrixPosition(s.cam.matrixWorld); look.set(0, 0, -1).transformDirection(s.cam.matrixWorld).add(eye); into.updateWorldMatrix(true, false); into.worldToLocal(eye); into.worldToLocal(look).sub(eye); const t = (at[2] - eye.z) / (look.z || -1); eye.addScaledVector(look, t); g.visible = Math.abs(eye.x - at[0]) < half[0] && Math.abs(eye.y - at[1]) < half[1]; g.position.set(eye.x, eye.y, at[2]); };
}
export const disc = (r: number, color: string, opacity = 1) => new Mesh(new CircleGeometry(r, 20), beam(color, opacity));
export const hoop = (r: number, w: number, color: string, opacity = 1, a0 = 0, a1 = Math.PI * 2) => new Mesh(new RingGeometry(r - w / 2, r + w / 2, 36, 1, a0, a1), beam(color, opacity));
export const dash = (w: number, h: number, x: number, y: number, color: string, opacity = 1) => new Mesh(new PlaneGeometry(w, h).translate(x, y, 0), beam(color, opacity));
export const pane = (g: Mesh['geometry']) => new Mesh(g, beam('#79b6bd', 0.07));

const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
/** a small panel that shows a distance in metres */
function readout() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!, map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; let was = -2;
  const draw = (n: number) => { if (n === was) return; was = n; x.fillStyle = '#0b0906'; x.fillRect(0, 0, 128, 64); for (let d = 0; d < 2; d++) { const s = n < 0 ? '0001000' : SEG[d ? n % 10 : Math.floor(n / 10) % 10], X = 16 + d * 38, B: V3[] | number[][] = [[5, 6, 20, 5], [0, 9, 5, 19], [25, 9, 5, 19], [5, 27, 20, 5], [0, 31, 5, 19], [25, 31, 5, 19], [5, 48, 20, 5]]; B.forEach(([a, b, w, h], i) => { x.fillStyle = s[i] === '1' ? '#ffb23e' : '#24170c'; x.fillRect(X + a, b + 2, w, h); }); } x.fillStyle = '#c98a34'; for (const [a, b, w, h] of [[95, 34, 4, 21], [95, 34, 19, 4], [103, 34, 4, 21], [111, 34, 4, 21]]) x.fillRect(a, b, w, h); map.needsUpdate = true; };
  draw(-1); return { map, draw };
}

/** a laser: a thin beam and the dot where it lands. Everyone's share one shape and two materials */
const rod = new CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), RED = '#ff2a1a';
export class LaserLine {
  readonly group = new Group(); private line: Mesh; private spot = new Group(); private d = new Vector3();
  /** `far` is for other people's, which have to be seen from across a yard in daylight */
  constructor(private far = false) { const k = far ? 'laserfar' : 'laser'; if (!lights.has(k)) lights.set(k, new MeshBasicMaterial({ color: far ? '#ff4030' : RED, transparent: true, opacity: far ? 0.6 : 0.4, depthWrite: false, ...(far ? {} : { blending: AdditiveBlending }) })); this.line = new Mesh(rod, lights.get(k)!); this.spot.add(disc(1, '#ff5a40'), disc(2.4, RED, 0.22)); this.spot.children[1].position.z = -0.01; this.group.add(this.line, this.spot); this.line.frustumCulled = false; }
  hide() { this.group.visible = false; }
  /** both ends in the space it lives in. Without `lands` there is a beam and no dot */
  set(from: Vector3, to: Vector3, lands = true) { const l = this.d.copy(to).sub(from).length(), r = this.far ? 0.0036 : 0.001 + l * 0.00003; this.group.visible = true; this.group.position.copy(from); this.line.quaternion.setFromUnitVectors(AHEAD, this.d.normalize()); this.line.scale.set(r, r, l); this.spot.visible = lands; this.spot.position.copy(this.d).multiplyScalar(l - 0.02); this.spot.quaternion.setFromUnitVectors(AHEAD, this.d.negate()); this.spot.scale.setScalar(0.006 + l * 0.0011); }
}
const AHEAD = new Vector3(0, 0, 1);

export interface Fitted {
  /** pieces to hang on the gun, by the moving part they ride on ('' is the gun itself) */
  on: Record<string, Group>; sight?: { x: number; y: number; aimZ: number }; muzzle?: V3; quiet: boolean; live: (s: Live & { far: number; still: boolean; fired: boolean; squeeze: number; pulled: boolean }) => void; /** where the laser leaves its box, and what that box rides on */ laser?: { at: V3; on: string };
}
/** everything on this gun, built. `mz` is where the bare gun's muzzle is. */
export function fit(id: string, parts: readonly PartId[], lite: boolean, mz: V3, /** the middle of the magazine's bottom end */ foot?: V3): Fitted | null {
  const M = MOUNTS[id]; if (!M || !parts.length) return null;
  const R = inks(), { black, blued, grey, pale, hole, rubber, bright, copper, brass, polymer } = R, benches = new Map<string, Bench>(), glass = new Map<string, Group>(), lives: Fitted['live'][] = [], out: Fitted = { on: {}, quiet: false, live: (s) => { for (const f of lives) f(s); } };
  const on = (k = '') => { let b = benches.get(k); if (!b) benches.set(k, (b = new Bench(lite))); return b; }, lit = (k = '') => { let g = glass.get(k); if (!g) glass.set(k, (g = new Group())); return g; };

  /* ---------- sights ---------- */
  if (parts.includes('dot') || parts.includes('holo') || (parts.includes('lens') && !M.scope)) {
    const { y, u, w, eye: far = 0.285, on: k = '' } = M.sight, K = M.sight.k ?? 1, g = on(k), sy = y + RISE * K, h = w / 2, aimed = { x: 0, y: sy, aimZ: u - far }; out.sight = aimed;
    // the clamp both share: jaws round the rail, a cross bolt you could turn with a coin
    g.P(black, [[u + 0.027, y - 0.005], [u + 0.027, y + 0.004], [u + 0.021, y + 0.0085], [u - 0.021, y + 0.0085], [u - 0.027, y + 0.004], [u - 0.027, y - 0.005]], w, { r: 0.0015, b: 0.0015 }); g.X(grey, 0.0048, 0.006, h + 0.002, y + 0.0005, u - 0.008, 14); g.X(hole, 0.0016, 0.0066, h + 0.002, y + 0.0005, u - 0.008, 6);
    if (parts.includes('holo')) {
      // a squared-off hood round a thick pane, a long body under it, two buttons on the back. The ring hangs far ahead
      const hw = 0.0225 * K, up = sy + 0.0165 * K, lo = sy - 0.0165 * K, t = 0.0032, F = (e: number): P2[] => [[-hw - e, lo - (e ? 0.003 : 0), 0.0015], [hw + e, lo - (e ? 0.003 : 0), 0.0015], [hw + e, up - 0.007 + e * 0.4, 0.002], [hw - 0.007 + e * 0.4, up + e, 0.002], [-hw + 0.007 - e * 0.4, up + e, 0.002], [-hw - e, up - 0.007 + e * 0.4, 0.002]], shell = brushed('#4a5156', 2.2);
      g.F(shell, F(t), u + 0.026, u + 0.002, { b: 0.0012, holes: [F(0)], hr: 0.0015 }); g.P(black, [[u + 0.031, y + 0.006], [u + 0.029, lo - 0.001], [u - 0.022, lo - 0.001], [u - 0.031, lo - 0.005], [u - 0.031, y + 0.006]], w * 1.02, { r: 0.002, b: 0.0022 }); g.PP(shell, [[u + 0.028, lo - 0.004], [u + 0.026, up - 0.004], [u + 0.005, up - 0.004], [u - 0.012, lo - 0.003], [u - 0.012, y + 0.01], [u + 0.024, y + 0.01]], 0.0024, hw + t + 0.0006, { r: 0.002, b: 0.0008 });
      if (!lite) { g.pins(pale, [[u + 0.02, up - 0.009], [u + 0.012, lo + 0.003]], hw + t + 0.0021, 0.0021, hole); for (const q of [-1, 1]) g.X(rubber, 0.0026, 0.0014, q * (w * 0.51 + 0.0004), y + 0.0135, u - 0.02 - q * 0.0001, 12); g.B(rubber, 0.018, 0.0055, 0.0014, 0, lo - 0.0085, u - 0.0312, 0.0005); g.B(hole, 0.0008, 0.0055, 0.0016, 0, lo - 0.0085, u - 0.0312, 0.0002);
        const L = lit(k), G = pane(new PlaneGeometry(hw * 2, up - lo)), c = '#ff9a3d'; G.position.set(0, sy, -u - 0.012); L.add(G); const tick = (a: number) => dash(a ? 0.0022 : 0.0007, a ? 0.0007 : 0.0022, a * 0.0098, a ? 0 : -0.0098, c, 0.9); lives.push(mark(L, [disc(0.0008, '#ffd9ae'), hoop(0.0082, 0.0007, c, 0.9), hoop(0.0082, 0.0021, WARM, 0.14), tick(0), tick(-1), tick(1)], [0, sy, -u - 0.0115], [hw - 0.001, 0.0155 * K])); }
    } else if (parts.includes('dot')) {
      // an open window: a thin frame, thicker at its foot, the light engine tucked behind the lip where you never see it
      const hw = 0.0215 * K, top = sy + 0.0185 * K, bot = sy - 0.0185 * K, t = 0.0021, out_: P2[] = [[-hw - t, y + 0.007], [hw + t, y + 0.007], [hw + t, top - 0.006, 0.006], [hw - 0.006, top + t, 0.006], [-hw + 0.006, top + t, 0.006], [-hw - t, top - 0.006, 0.006]], hole_: P2[] = [[-hw, bot, 0.002], [hw, bot, 0.002], [hw, top - 0.007, 0.006], [hw - 0.0065, top, 0.006], [-hw + 0.0065, top, 0.006], [-hw, top - 0.007, 0.006]];
      g.F(black, out_, u + 0.012, u + 0.001, { r: 0.002, b: 0.0008, holes: [hole_] }); g.P(black, [[u + 0.012, y + 0.006], [u + 0.012, bot - 0.001], [u - 0.012, bot - 0.004], [u - 0.026, bot - 0.0055], [u - 0.026, y + 0.006]], w * 0.92, { r: 0.002, b: 0.002 }); g.PP(black, [[u + 0.012, bot], [u + 0.012, sy - 0.004], [u - 0.02, bot - 0.004]], 0.0032, hw + 0.0002, { r: 0.002, b: 0.0008 });
      if (!lite) { for (const q of [-1, 1]) g.X(grey, 0.0034, 0.0026, q * (w * 0.46 + 0.0004), bot - 0.0085, u - 0.016, 12); g.B(copper, 0.006, 0.001, 0.004, 0, bot - 0.0048, u - 0.021, 0.0004); const L = lit(k), G = pane(new PlaneGeometry(hw * 2, top - bot)); G.position.set(0, sy, -u - 0.006); L.add(G); lives.push(mark(L, [disc(0.00105, '#ffd2a0'), disc(0.0016, WARM, 0.75), disc(0.0034, WARM, 0.16)], [0, sy, -u - 0.0055], [hw - 0.001, 0.0175 * K])); }
    } else {
      // the lens: a soft clear drop held in a collar. Six fingers squeeze it, and it bends
      const c = 0.0245, n = 6; aimed.aimZ = u - far - 0.015; g.P(black, [[u + 0.014, y + 0.006], [u + 0.012, sy - c + 0.002], [u - 0.012, sy - c + 0.002], [u - 0.016, y + 0.006]], w * 0.7, { r: 0.003, b: 0.003 }); g.F(black, ring(0, sy, c + 0.0042, 34), u + 0.009, u - 0.007, { r: 0.0006, b: 0.0016, holes: [ring(0, sy, c, 34)] }); g.F(copper, ring(0, sy, c + 0.0047, 34), u + 0.0024, u + 0.0006, { r: 0.0006, b: 0.0003, holes: [ring(0, sy, c + 0.001, 34)] });
      g.B(black, 0.013, 0.012, 0.018, c + 0.006, sy - 0.006, u + 0.001, 0.003); if (!lite) { g.X(grey, 0.004, 0.003, c + 0.0135, sy - 0.006, u + 0.001, 12);
        const L = lit(k), finger = new Bench(false), pads: Group[] = []; finger.F(rubber, [[-0.0085, 0], [0.0085, 0], [0.0066, -0.0052, 0.002], [-0.0066, -0.0052, 0.002]], 0.0035, -0.0055, { r: 0.0008, b: 0.0007 }); const one = finger.build();
        for (let i = 0; i < n; i++) { const p = one.clone(); p.rotation.z = (i / n) * Math.PI * 2 + 0.52; pads.push(p); L.add(p); }
        const drop = pane(new CircleGeometry(c, 36)), rims = [0.0238, 0.0231, 0.0221, 0.0209].map((r, i) => hoop(r, 0.0016, '#0c1213', [0.75, 0.42, 0.22, 0.1][i])); drop.position.set(0, sy, -u); rims.forEach((m) => { m.position.set(0, sy, -u + 0.001); L.add(m); }); L.add(drop); const point = mark(L, [disc(0.0009, '#ffd2a0'), disc(0.0015, WARM, 0.6)], [0, sy, -u + 0.002], [c * 0.9, c * 0.9]); let now = 0;
        lives.push((s) => { point(s); now += (s.squeeze - now) * (1 - Math.exp(-s.dt * 14)); const r = c + 0.003 - now * 0.0052, z = 1 - now * 0.17; pads.forEach((p) => { p.position.set(-Math.sin(p.rotation.z) * r, sy + Math.cos(p.rotation.z) * r, -u); }); drop.scale.setScalar(z); rims.forEach((m) => m.scale.setScalar(z)); });
      }
    }
  }
  if (parts.includes('lens') && M.scope) {
    // on a sniper it goes over the front of the scope: a collar of fingers round the glass
    const { y, u, r, x = 0 } = M.scope, g = on(), a = r + 0.0012; g.C(black, [[u - 0.022, 0.002], [u - 0.022, a + 0.0025], [u - 0.017, a + 0.0045], [u + 0.012, a + 0.0045], [u + 0.018, a + 0.002], [u + 0.018, a - 0.004], [u + 0.004, a - 0.006], [u + 0.004, 0.002]], y, x, 30); g.C(copper, [[u - 0.006, 0.004], [u - 0.006, a + 0.0052], [u - 0.003, a + 0.0052], [u - 0.003, 0.004]], y, x, 30); g.B(black, 0.014, 0.014, 0.024, x + a + 0.006, y, u - 0.004, 0.003);
    if (!lite) { g.R({ ...hole, c: hole.c.clone().set('#2f5660') }, a - 0.005, u + 0.004, u + 0.0052, y, x, 28); for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI * 2; g.B(rubber, r * 0.62, 0.005, 0.01, x + Math.sin(q) * (a - 0.003), y + Math.cos(q) * (a - 0.003), u + 0.013, 0.0015, 0, -q); } }
  }

  /* ---------- the end of the barrel ---------- */
  const Z = M.muzzle; if (Z) {
    const { y, u, r, can, long } = Z, g = on(Z.on), move = (to: number) => { out.muzzle = [mz[0], mz[1], -to - 0.012]; };
    const bores: [number, number][] = id === '769' ? [[0, 0.036], [0, 0.001]] : id === 'quad' ? [[-0.0152, y + 0.0152], [0.0152, y + 0.0152], [-0.0152, y - 0.0152], [0.0152, y - 0.0152]] : [[0, y]];
    if (parts.includes('silencer')) {
      out.quiet = true; const e = u + long, b = Math.max(0.0055, r * 0.5); move(e);
      if (Z.look === 'square') { const s = can; g.F(black, [[-s, y - s], [s, y - s], [s, y + s], [-s, y + s]].map(([a, c]) => [a, c, 0.012] as P2), u - 0.012, e, { b: 0.003, holes: lite ? [] : bores.map(([x, v]) => ring(x, v, 0.0106, 14)) }); if (!lite) for (const v of [0.12, 0.31, 0.5, 0.69, 0.88]) g.F(blued, [[-s, y - s], [s, y - s], [s, y + s], [-s, y + s]].map(([a, c]) => [a * 1.03, y + (c - y) * 1.03, 0.012] as P2), u + long * v - 0.003, u + long * v + 0.003, { b: 0.0008 }); if (!lite) for (const [x, v] of bores) g.R(hole, 0.0104, e - 0.02, e - 0.018, v, x, 14); g.pins(grey, [[u - 0.004, y]], s + 0.001, 0.004, hole); }
      else if (Z.look === 'slab') { const s = can, o = (k: number): P2[] => ring(0, y, 1, 8).map(([a, c]) => { const X = a, Y = c - y, C = Math.cos(0.3927), S = Math.sin(0.3927); return [(X * C - Y * S) * s * k * 1.05, y + (X * S + Y * C) * s * k * 0.98, 0.002] as P2; }); g.C(grey, [[u, 0], [u, r + 0.002], [u + 0.016, r + 0.002], [u + 0.016, 0]], y, 0, 24); g.F(black, o(1), u + 0.014, e, { b: 0.0022, holes: lite ? [] : [ring(0, y, b, 16)] }); if (!lite) { g.F(blued, o(1.035), u + 0.026, u + 0.036, { b: 0.001 }); g.F(blued, o(1.035), e - 0.022, e - 0.014, { b: 0.001 }); g.R(hole, b * 0.98, e - 0.02, e - 0.018, y, 0, 14); for (let i = 0; i < 5; i++) g.BB(hole, 0.0012, 0.0028, 0.018, s * 0.985, y, u + 0.056 + (i * (long - 0.09)) / 5, 0.0004); } }
      else { const s = can, body: [number, number][] = [[u, 0], [u, r + 0.0022], [u + 0.012, r + 0.0022], [u + 0.016, s - 0.001], [u + 0.02, s]]; if (Z.look === 'ribbed' && !lite) for (let i = 0; i < 7; i++) { const a = u + 0.05 + i * 0.0155; body.push([a, s], [a + 0.0015, s - 0.0016], [a + 0.005, s - 0.0016], [a + 0.0065, s]); } body.push([e - 0.014, s], [e - 0.012, s - 0.0012], [e - 0.002, s - 0.0012], [e, s - 0.003], [e, b], [e - 0.016, b], [e - 0.016, 0]); g.C(black, body, y, 0, 28); if (!lite) { g.R(hole, b, e - 0.017, e - 0.0145, y, 0, 14); g.C(grey, [[u + 0.003, r], [u + 0.003, r + 0.003], [u + 0.009, r + 0.003], [u + 0.009, r]], y, 0, 6); if (Z.look === 'plain') g.C(R.strap, [[u + 0.07, s - 0.001], [u + 0.07, s + 0.0012], [u + 0.13, s + 0.0012], [u + 0.13, s - 0.001]], y, 0, 24); else if (Z.look === 'round') for (let i = 0; i < 3; i++) g.C(hole, [[e - 0.03 - i * 0.006, s - 0.002], [e - 0.03 - i * 0.006, s + 0.0002], [e - 0.028 - i * 0.006, s + 0.0002], [e - 0.028 - i * 0.006, s - 0.002]], y, 0, 24); } }
    }
    if (parts.includes('barrel')) {
      const e = u + r * 4 + Z.bar, a = u; move(e); const b = r * 0.45, tail: [number, number][] = [[e, r * 0.95], [e, b], [e - 0.012, b], [e - 0.012, 0]];
      if (Z.style === 'shroud') { g.C(black, [[a - 0.006, 0], [a - 0.006, r + 0.0042], [e - 0.018, r + 0.0042], [e - 0.014, r + 0.001], ...tail], y, 0, 24); if (!lite) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const t = ((j + (i % 2) / 2) / 6) * Math.PI * 2, q = a + 0.018 + (i * (e - a - 0.05)) / 5; g.put(hole, new CircleGeometry(0.0046, 12).scale(1.7, 1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), Math.cos(t) * (r + 0.0046), y + Math.sin(t) * (r + 0.0046), -q, 0, 0, t - Math.PI / 2); } }
      else if (Z.style === 'heavy') { g.C(blued, [[a - 0.004, 0], [a - 0.004, r + 0.0028], [a + 0.03, r + 0.0028], [a + 0.036, r], [e - 0.045, r - 0.0008], [e - 0.04, r + 0.0032], [e - 0.004, r + 0.0062], ...tail], y, 0, 24); if (!lite) { for (let j = 0; j < 8; j++) { const t = (j / 8) * Math.PI * 2; g.put(hole, new PlaneGeometry(0.0028, e - a - 0.1).rotateX(-Math.PI / 2), Math.cos(t) * (r + 0.0001), y + Math.sin(t) * (r + 0.0001), -(a + e) / 2 + 0.002, 0, 0, t - Math.PI / 2); } g.C(grey, [[a + 0.004, r], [a + 0.004, r + 0.0036], [a + 0.012, r + 0.0036], [a + 0.012, r]], y, 0, 12); } }
      else if (Z.style === 'chambers') { const q = r * 1.5, w: P2[] = [[-q, y - r * 0.9], [q, y - r * 0.9], [q, y + r * 0.9], [-q, y + r * 0.9]]; g.C(blued, [[a - 0.004, 0], [a - 0.004, r + 0.0022], [a + 0.014, r + 0.0022], [a + 0.018, r * 0.96], [e - 0.05, r * 0.9], [e - 0.05, 0]], y, 0, 24); g.F(black, w, e - 0.056, e, { r: 0.004, b: 0.0016, holes: lite ? [] : [ring(0, y, b, 14)] }); if (!lite) { for (const s of [0.012, 0.027, 0.042]) for (const x of [-1, 1]) g.B(hole, 0.008, r * 1.15, 0.0072, x * (q - 0.0026), y, e - s, 0.001, 0, 0, x * 0.3); g.R(hole, b * 0.98, e - 0.014, e - 0.012, y, 0, 12); } }
      else { const p = Z.style === 'comp'; g.C(p ? grey : blued, [[a - 0.002, 0], [a - 0.002, r + (p ? 0.0035 : 0.002)], [a + 0.012, r + (p ? 0.0035 : 0.002)], [a + 0.016, r * 0.86], [e - 0.05, r * 0.82], [e - 0.046, r + 0.0008], ...tail], y, 0, 24); if (!lite) for (let i = 0; i < 3; i++) { for (const x of [-1, 1]) g.B(hole, 0.002, r * 1.1, 0.0062, x * (r + 0.0002), y + r * 0.1, e - 0.011 - i * 0.0115, 0.0008); g.B(hole, r * 1.0, 0.002, 0.0062, 0, y + r + 0.0002, e - 0.011 - i * 0.0115, 0.0008); } if (!lite) g.R(hole, b * 1.02, e - 0.013, e - 0.0112, y, 0, 12); }
    }
    if (parts.includes('brake')) {
      // a squared steel block with three pairs of ports cut on the slant, clamped behind with a ring
      const e = u + 0.078, a = r * 1.62, c = r * 1.24, b = Math.max(0.0045, r * 0.46), raw = brushed('#5b6267', 2.2); move(e); g.C(grey, [[u - 0.006, 0], [u - 0.006, r + 0.0022], [u + 0.006, r + 0.0022], [u + 0.006, 0]], y, 0, 12);
      g.F(raw, [[-a, y - c * 0.55], [-a * 0.66, y - c], [a * 0.66, y - c], [a, y - c * 0.55], [a, y + c * 0.55], [a * 0.66, y + c], [-a * 0.66, y + c], [-a, y + c * 0.55]], u + 0.004, e, { r: 0.002, b: 0.002, holes: lite ? [] : [ring(0, y, b, 16)] });
      if (!lite) { g.R(hole, b * 0.98, e - 0.018, e - 0.016, y, 0, 14); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) g.B(hole, a * 0.5, c * 1.2, 0.0098, q * a * 0.86, y, e - 0.0135 - i * 0.0175, 0.0014, 0, 0, q * 0.36); for (let i = 0; i < 2; i++) g.B(hole, r * 0.8, 0.002, 0.004, 0, y + c, e - 0.022 - i * 0.0175, 0.0006); g.pins(pale, [[u + 0.012, y - c * 0.5]], a * 0.96, 0.0026, hole); }
    }
    if (parts.includes('choke')) {
      const e = u + 0.062; move(e); for (const [x, v] of bores) { g.C(grey, [[u, r - 0.004], [u, r + 0.0008], [u + 0.012, r + 0.0008], [u + 0.015, r - 0.0002], [e - 0.006, r - 0.002], [e - 0.002, r - 0.0022], [e, r - 0.004], [e, 0.0088], [u + 0.02, 0.0088]], v, x, 24); g.R(hole, 0.0088, e - 0.03, e - 0.028, v, x, 14); if (!lite) for (let j = 0; j < 6; j++) { const t = (j / 6) * Math.PI * 2 + 0.52; for (const q of [0.028, 0.043]) g.put(hole, new CircleGeometry(0.0026, 10).scale(1.8, 1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), x + Math.cos(t) * (r - 0.0009), v + Math.sin(t) * (r - 0.0009), -(u + q), 0, 0, t - Math.PI / 2); } }
      const w = id === 'quad' ? 0.034 : 0.0195, a = Math.min(...bores.map((q) => q[1])) - 0.0185, c = Math.max(...bores.map((q) => q[1])) + 0.0185; g.F(black, ([[-w, a], [w, a], [w, c], [-w, c]] as P2[]).map(([p, q]) => [p, q, 0.014] as P2), u + 0.004, u + 0.015, { b: 0.0014 }); if (!lite) g.pins(bright, [[u + 0.0095, y]], w + 0.0004, 0.003, hole);
    }
  }

  /* ---------- tech ---------- */
  if (parts.includes('gyro') && M.gyro) {
    // a short stub of a grip with a steel wheel spinning in a cage. Firing winds it up
    const [u, y] = M.gyro, g = on(), c = y - 0.034; g.P(black, [[u + 0.02, y + 0.004], [u + 0.022, y - 0.01], [u + 0.024, c, 0.012], [u + 0.018, c - 0.02, 0.012], [u - 0.018, c - 0.02, 0.012], [u - 0.024, c, 0.012], [u - 0.022, y - 0.01], [u - 0.02, y + 0.004]], 0.026, { r: 0.003, b: 0.002, hr: 0.002, holes: lite ? [] : [ring(u, c, 0.0158, 24)] }); g.PP(grey, [[u + 0.012, y + 0.002], [u + 0.012, y - 0.008], [u - 0.012, y - 0.008], [u - 0.012, y + 0.002]], 0.003, 0.0135, { b: 0.0008 });
    if (lite) g.X(grey, 0.0165, 0.02, 0, c, u); else { g.L(grey, 0.0016, [-0.0125, c, -u - 0.018], [-0.0125, c, -u + 0.018]); g.L(grey, 0.0016, [0.0125, c, -u - 0.018], [0.0125, c, -u + 0.018]); g.X(bright, 0.0036, 0.03, 0, c, u, 12); const wheel = new Bench(false, [0, c, -u]); wheel.X(brass, 0.0149, 0.0195, 0, c, u, 26); wheel.X(hole, 0.0112, 0.0201, 0, c, u, 22); for (let i = 0; i < 3; i++) wheel.B(brass, 0.0204, 0.0036, 0.025, 0, c, u, 0.0006, (i / 3) * Math.PI); wheel.X(pale, 0.005, 0.0212, 0, c, u, 14); const w = wheel.build(); lit().add(w); let v = 3, a = 0; lives.push((s) => { if (s.fired) v = Math.min(75, v + 16); v += (3 - v) * (1 - Math.exp(-s.dt * 0.9)); a += v * s.dt; w.rotation.x = a % (Math.PI * 2); }); }
  }
  const hung = M.grip ?? M.gyro; if (parts.includes('grip') && hung) {
    // a wedge that leans back toward you, ribbed where your fingers go, on a clamp with one big screw
    const [u, y] = hung, g = on(); g.P(black, [[u + 0.03, y + 0.004], [u + 0.03, y - 0.007], [u - 0.032, y - 0.007], [u - 0.032, y + 0.004]], 0.027, { r: 0.002, b: 0.0018 });
    g.P(polymer, [[u + 0.027, y - 0.005], [u + 0.029, y - 0.013, 0.004], [u - 0.004, y - 0.049, 0.007], [u - 0.017, y - 0.052, 0.007], [u - 0.023, y - 0.044, 0.006], [u - 0.029, y - 0.005]], 0.027, { r: 0.004, b: 0.0065 }); if (!lite) { for (let i = 0; i < 5; i++) g.B(rubber, 0.0278, 0.0034, 0.0032, 0, y - 0.0185 - i * 0.0062, u + 0.0245 - i * 0.0057, 0.0009, 0.8); g.PP(rubber, [[u + 0.012, y - 0.013], [u - 0.009, y - 0.04, 0.005], [u - 0.018, y - 0.04, 0.005], [u - 0.021, y - 0.013]], 0.0016, 0.0136, { r: 0.003, b: 0.0006 }); g.pins(pale, [[u - 0.0225, y - 0.0015]], 0.0142, 0.0044, hole); }
  }
  if (parts.includes('quick') && foot) {
    // a rubber boot over the end of the magazine and a loop of cord to hook a finger through
    const [x, y, z] = foot, g = on('mag'), k = id === 'pistol' ? 0.72 : 1; g.B(rubber, 0.03 * k, 0.013, 0.05 * k, x, y + 0.003, -z, 0.003); g.L(R.strap, 0.0032, [x, y, z - 0.013 * k], [x, y - 0.019, z - 0.009 * k], 10); g.L(R.strap, 0.0032, [x, y - 0.019, z - 0.009 * k], [x, y - 0.019, z + 0.009 * k], 10); g.L(R.strap, 0.0032, [x, y - 0.019, z + 0.009 * k], [x, y, z + 0.013 * k], 10); if (!lite) g.BB(grey, 0.0012, 0.004, 0.022 * k, 0.0152 * k, y + 0.004, -z, 0.0005);
  }
  if (parts.includes('feed') && M.feed) {
    // copper wound round the magazine well, held in a dark collar. It glows for a blink when a round comes home
    const { at: [u, y, x], w, l } = M.feed, g = on(), box = (a: number, c: number): P2[] => [[u + c, x - a, 0.006], [u + c, x + a, 0.006], [u - c, x + a, 0.006], [u - c, x - a, 0.006]], h = w / 2, d = l / 2; let bar: Mesh;
    { g.T(black, box(h, d), 0.02, y, { b: 0.0016, holes: lite ? [] : [box(h - 0.0045, d - 0.0045)] }); if (!lite) for (let i = 0; i < 4; i++) g.T(copper, box(h + 0.0018, d + 0.0018), 0.0026, y - 0.006 + i * 0.004, { b: 0.0006, holes: [box(h - 0.002, d - 0.002)] }); }
    if (!lite) { g.B(black, 0.008, 0.022, 0.028, -h - 0.004, y, u, 0.002); const dark = new MeshBasicMaterial({ color: '#170d06' }); bar = new Mesh(new PlaneGeometry(0.018, 0.0032), dark); bar.position.set(-h - 0.0083, y + 0.004, -u); bar.rotation.y = -Math.PI / 2; lit().add(bar); const lo = new Color('#2a1608'), hi = new Color('#ffb25a'); let had = -1, glow = 0; lives.push((s) => { if (s.pulled || (had >= 0 && s.ammo > had && !s.reload)) glow = 1; had = s.ammo; glow *= Math.exp(-s.dt * 7); dark.color.copy(lo).lerp(hi, glow); }); }
  }
  if (parts.includes('laser') && M.laser) {
    const [u, y, x] = M.laser, k = M.laserOn ?? '', g = on(k), s = id === 'pistol' ? 0.9 : 1, q = Math.sign(x); g.P(black, [[u + 0.026, y - 0.0085 * s], [u + 0.026, y + 0.0085 * s], [u - 0.02, y + 0.0085 * s], [u - 0.028, y + 0.004], [u - 0.028, y - 0.0085 * s]], 0.019 * s, { x, r: 0.002, b: 0.002 }); if (q) g.B(grey, 0.008, 0.012, 0.022, x - q * 0.011, y, u, 0.0015); else { g.B(grey, 0.02, 0.008, 0.02, 0, y + 0.0095, u - 0.002, 0.0015); if (id === '769' || id === 'quad') g.F(grey, ring(0, y + 0.024, 0.0205, 20), u + 0.004, u - 0.006, { r: 0.001, b: 0.0008, holes: [ring(0, y + 0.024, 0.017, 18)] }); }
    if (!lite) { g.C(grey, [[u + 0.022, 0.002], [u + 0.022, 0.0052], [u + 0.03, 0.0052], [u + 0.03, 0.0032], [u + 0.027, 0.0032]], y, x, 14); g.R({ ...hole, c: hole.c.clone().set('#7d1610') }, 0.0032, u + 0.027, u + 0.0276, y, x, 10); g.B(rubber, 0.01, 0.0012, 0.012, x, y + 0.0088 * s, u - 0.006, 0.0005); } out.laser = { at: [x, y, -u - 0.031], on: k };
  }
  if (parts.includes('bipod') && M.bipod) {
    const [u, y] = M.bipod, g = on(), h = 0.022; g.P(black, [[u + 0.02, y + 0.004], [u + 0.018, y - 0.014], [u - 0.018, y - 0.014], [u - 0.022, y + 0.004]], 0.044, { r: 0.003, b: 0.003 }); g.R(grey, 0.0068, u - 0.024, u + 0.024, y - 0.011, 0, 14); const legs: Group[] = [];
    for (const q of [-1, 1]) { const b = new Bench(lite, [q * h, y - 0.012, -u]), x = q * h; b.X(grey, 0.0085, 0.013, x, y - 0.012, u, 16); b.P(black, [[u + 0.006, y - 0.014], [u + 0.0055, y - 0.1], [u - 0.0055, y - 0.1], [u - 0.006, y - 0.014]], 0.012, { x, b: 0.002 }); b.U(grey, 0.0036, 0.08, x, y - 0.135, u, 0.0036, 10); b.P(rubber, [[u + 0.014, y - 0.172], [u + 0.008, y - 0.163], [u - 0.008, y - 0.163], [u - 0.014, y - 0.172], [u - 0.012, y - 0.178], [u + 0.012, y - 0.178]], 0.016, { x, r: 0.002, b: 0.002 }); if (!lite) { b.X(copper, 0.0052, 0.0136, x, y - 0.012, u, 12); b.slot(hole, 0.0045, 0.05, x + 0.0061, y - 0.055, u); } const w = b.build(); legs.push(w); lit().add(w); }
    const put = (t: number, jar = 0) => legs.forEach((l, i) => { const q = i ? 1 : -1; l.rotation.set(-1.52 * (1 - t) + jar, 0, q * (0.03 + 0.36 * t), 'XYZ'); }); put(0); let v = 0, sp = 0; lives.push((s) => { const to = s.still ? 1 : 0; sp += ((to - v) * 620 - sp * (to ? 24 : 34)) * Math.min(s.dt, 0.02); v += sp * Math.min(s.dt, 0.02); put(Math.max(-0.02, Math.min(1.08, v))); });
  }
  if (parts.includes('airburst') && M.fuse) {
    const [u, y, x] = M.fuse, g = on(); g.P(black, [[u + 0.03, y - 0.004], [u + 0.03, y + 0.012], [u + 0.024, y + 0.017], [u - 0.018, y + 0.017], [u - 0.026, y + 0.01], [u - 0.026, y - 0.004]], 0.044, { x, r: 0.002, b: 0.003 }); for (const q of [-1, 1]) { g.C(grey, [[u + 0.026, 0.002], [u + 0.026, 0.0062], [u + 0.036, 0.0062], [u + 0.036, 0.0045], [u + 0.032, 0.0045]], y + 0.007, x + q * 0.012, 16); if (!lite) g.R({ ...hole, c: hole.c.clone().set('#3b2416') }, 0.0046, u + 0.032, u + 0.0326, y + 0.007, x + q * 0.012, 14); }
    if (!lite) { g.X(grey, 0.004, 0.003, x + 0.0232, y + 0.006, u, 14); const lcd = readout(), m = new Mesh(new PlaneGeometry(0.031, 0.0155), new MeshBasicMaterial({ map: lcd.map })); g.put(black, new PlaneGeometry(0.036, 0.0195).rotateX(-0.55), x, y + 0.0148, -u + 0.0235); m.position.set(x, y + 0.0152, -u + 0.024); m.rotation.x = -0.55; lit().add(m); let t = 0; lives.push((s) => { t -= s.dt; if (t > 0) return; t = 0.12; lcd.draw(s.far >= 99 ? -1 : Math.round(s.far)); }); }
  }
  return done();
  function done(): Fitted { for (const [k, b] of benches) out.on[k] = b.build(); for (const [k, g] of glass) { if (out.on[k]) out.on[k].add(g); else out.on[k] = g; } return out; }
}
/** where shots leave a gun with these on, for the ones other people carry */
export function muzzleOf(id: string, parts: readonly PartId[] | undefined, bare: number[]): number[] {
  const Z = MOUNTS[id]?.muzzle; if (!Z || !parts) return bare; const to = parts.includes('silencer') ? Z.u + Z.long : parts.includes('barrel') ? Z.u + Z.r * 4 + Z.bar : parts.includes('choke') ? Z.u + 0.062 : parts.includes('brake') ? Z.u + 0.078 : 0; return to ? [bare[0], bare[1], -to - 0.012] : bare;
}
/** where the laser box is on a gun, or null */
export const laserOf = (id: string, parts: readonly PartId[] | undefined): V3 | null => { const L = parts?.includes('laser') && MOUNTS[id]?.laser; return L ? [L[2], L[1], -L[0] - 0.031] : null; };
