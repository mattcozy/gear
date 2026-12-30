// What every part of Operation 55 shares: the surfaces, the raiders' stencils, and ways to find and dress the map's own solids.
import * as T from 'three';
import { Batch, Q, glow, metal, rng, skin, std, uvBox } from './materials.js';
import { at, cyl } from './pieces.js';
import { K, bevel, blockwork, pane, render, sheet, slabs, stencil, tarmac } from './kit_out';
import { paintwork } from './kit_in';
import { OP55 } from '../sim/maps';
import type { Solid } from '../sim/solid';

export type B = Batch; export type Mat = T.Material; export type Put = ReturnType<typeof at>;
export const PI = Math.PI, HP = PI / 2, fine = () => Q.level > 0;
export const all = (...k: string[]) => OP55.solids.filter((q) => k.includes(q.kind));
export const own = (b: B, q: Solid) => at(b, q.x, q.b ?? 0, q.z, q.r ?? 0);
/** a plain block the size of a solid, its picture `s` repeats a metre */
export const block = (b: B, q: Solid, m: Mat, s = 0.5, grow = 0) => b.add(m, Math.min(q.w, q.d, q.h - (q.b ?? 0)) > 0.25 ? bevel(q.w + grow, q.h - (q.b ?? 0), q.d + grow, 0.025, s) : uvBox(q.w + grow, q.h - (q.b ?? 0), q.d + grow, s), q.x, ((q.b ?? 0) + q.h) / 2, q.z, 0, q.r ?? 0);
/** which way a thin solid runs: along x or along z */
export const along = (q: Solid) => (q.w > q.d ? 0 : HP);

/* ---------- surfaces ---------- */
export const M = {
  conc: () => render('#77746c', 0.7), dirty: () => render('#66625a', 0.9), block: () => blockwork('#6e6c66'), paint: () => paintwork('#8f9592'), cream: () => paintwork('#a9a596'),
  road: () => tarmac('#3b3d3f'), yard: () => slabs('#605f5a'), clean: () => slabs('#7f8585'), roof: () => sheet('#4f5456', 0.6), rust: () => sheet('#6b5546', 0.9),
  white: () => skin('#aeb0ab', 0.5), shell: () => skin('#8d918f', 0.45, 0.2), olive: () => skin('#454b33', 0.75), sand: () => skin('#6f6650', 0.9), tank: () => metal('#8e8f88', 0.45),
  lamp: () => glow('#ffcf8a', 2.2) as Mat, sodium: () => glow('#ff9a3c', 2.4) as Mat, red: () => glow('#ff2a12', 2.6) as Mat, moonlit: () => glow('#4f6e9a', 0.5) as Mat,
};
/** what the raiders sprayed on what they took and what they left: their operation's number, and a cross on what was emptied */
export const OP = () => stencil('OP 55', '#c9c2a8', 256, 96), CROSS = () => stencil('X', '#b8402f', 128, 128), FAB = (n: number) => stencil('FAB ' + n, '#d9d6cc', 384, 128), DANGER = () => stencil('危险|DANGER', '#c79a2c', 256, 192), NOENTRY = () => stencil('禁止入内', '#d9d6cc', 384, 96);
/** paint a stencil flat on a face that looks along +z of `p` */
export const spray = (p: Put, m: Mat, x: number, y: number, z: number, w: number, h: number, turn = 0) => p.add(m, pane(w, h), x, y, z, 0, turn);
/** coiled razor wire along a line, `y` its foot, a coil every quarter metre */
export function razor(b: B, x0: number, z0: number, x1: number, z1: number, y: number, R = 0.3) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / (fine() ? 0.3 : 0.5)), a = Math.atan2(x1 - x0, z1 - z0), g = new T.TorusGeometry(R, 0.009, 3, fine() ? 8 : 5), m = K.galv();
  for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n); b.add(m, g, x0 + (x1 - x0) * t, y + R, z0 + (z1 - z0) * t, 0.35, a, 0); }
  for (const e of [-1, 1]) b.add(m, cyl(0.006, 0.006, L, 3), (x0 + x1) / 2 + Math.cos(a) * e * R * 0.6, y + R, (z0 + z1) / 2 - Math.sin(a) * e * R * 0.6, HP, a, 0);
}
/** a seeded random for one part of the map */
export const dice = (s: number) => rng(s);
/** the raiders' green crates, lids off */
export const olive = () => std('op55olive', () => new T.MeshStandardMaterial({ color: '#444a32', roughness: 0.8 }));
