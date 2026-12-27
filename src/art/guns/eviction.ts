// Eviction: a tube you put on your shoulder. Chipped army paint, a cage of rails holding the sights up over the middle, two grips, a flared blast cone behind, and one rocket with its nose out of the front.
import { type Group } from 'three';
import { assemble, bared, Bench, brushed, coat, inks, painted, ring, type Maker } from './forge';

const TAU = Math.PI * 2, y = 0.03, r = 0.0375, NOSE = 0.49;
/** the rocket, nose at `u`, on the line x 0, y `v`. Fins folded back along the motor in the tube, sprung open in the air */
function missile(b: Bench, u: number, v: number, open: boolean, lite: boolean) {
  const R = inks(), skin = painted('#6a6f58', lite), { black, grey, pale, hole, brass, red } = R;
  b.C(skin, [[u - 0.2, 0], [u - 0.2, 0.0302], [u - 0.112, 0.0302], [u - 0.098, 0.0296], [u - 0.07, 0.0258], [u - 0.043, 0.0186], [u - 0.03, 0.0138], [u - 0.03, 0]], v, 0, 28); b.C(brass, [[u - 0.0305, 0], [u - 0.0305, 0.0122], [u - 0.019, 0.0112], [u - 0.0155, 0.0076], [u - 0.0045, 0.0062], [u, 0.0035], [u, 0]], v, 0, 20);
  b.C(red, [[u - 0.108, 0.028], [u - 0.108, 0.0307], [u - 0.1005, 0.0304], [u - 0.1005, 0.028]], v, 0, 28); b.C(grey, [[u - 0.206, 0.02], [u - 0.206, 0.0312], [u - 0.196, 0.0312], [u - 0.196, 0.02]], v, 0, 28); b.C(black, [[u - 0.292, 0.014], [u - 0.29, 0.0215], [u - 0.204, 0.0215], [u - 0.204, 0]], v, 0, 22); b.C(pale, [[u - 0.3, 0.0125], [u - 0.3, 0.0185], [u - 0.288, 0.0165], [u - 0.288, 0.01]], v, 0, 20); b.R(hole, 0.0145, u - 0.292, u - 0.29, v, 0, 14);
  if (!lite) { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.B(hole, 0.0022, 0.0022, 0.004, Math.cos(a) * 0.0302, v + Math.sin(a) * 0.0302, u - 0.19, 0.0004, 0, a); b.B(black, 0.0012, 0.0012, 0.012, Math.cos(a) * 0.0107, v + Math.sin(a) * 0.0107, u - 0.0235, 0.0003, 0, a); } }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785, h = open ? 0.047 : 0.027; b.B(open ? grey : pale, open ? 0.052 : 0.009, 0.0022, open ? 0.034 : 0.078, Math.cos(a) * h, v + Math.sin(a) * h, u - (open ? 0.272 : 0.25), 0.0008, 0, a); }
}
/** by itself, for the air: centred on its own middle, nose along -z */
export function rocketModel(): Group { const b = new Bench(true); b.wide = 1; missile(b, 0.15, 0, true, true); return b.build(); }

export const eviction: Maker = (camo, lite, parts = []) => {
  const R = inks(), g = new Bench(lite), deck = y + 0.0665, sy = 0.1385, coatOf = coat(camo, painted('#5b6150', lite)), body = coat(camo, brushed('#4d555a', 2.2)), dull = brushed('#80878b', 1.8), { black, blued, grey, pale, hole, rubber, polymer, canvas, brass, white } = R;
  // the tube, open right through: a thick lip, a bare bore, bands where it is bolted together
  g.C(coatOf, [[-0.36, 0.0332], [-0.36, r], [0.372, r], [0.372, 0.0332]], y, 0, 36); g.C(hole, [[-0.02, 0], [-0.02, 0.0334], [0.2, 0.0334]], y, 0, 28); g.C(blued, [[0.2, 0.0332], [0.384, 0.0332]], y, 0, 32); g.C(black, [[0.36, 0.034], [0.36, r + 0.003], [0.364, r + 0.0045], [0.385, r + 0.0045], [0.39, r + 0.002], [0.39, 0.0335], [0.384, 0.0322], [0.36, 0.0322]], y, 0, 36);
  for (const [u, w, o] of [[0.33, 0.007, 0.0022], [0.262, 0.012, 0.0034], [0.168, 0.012, 0.0034], [-0.112, 0.012, 0.0034], [-0.236, 0.007, 0.0022]]) g.C(o > 0.003 ? black : dull, [[u, 0.036], [u, r + o - 0.0008], [u + 0.001, r + o], [u + w - 0.001, r + o], [u + w, r + o - 0.0008], [u + w, 0.036]], y, 0, 34);
  g.C(brushed('#b08a2c', 1.5), [[0.344, 0.036], [0.344, r + 0.0006], [0.354, r + 0.0006], [0.354, 0.036]], y, 0, 34);
  if (!lite) { g.pins(pale, [[0.268, y], [0.174, y], [-0.106, y]], r + 0.0022, 0.0036, hole); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.B(hole, 0.002, 0.004, 0.012, Math.cos(a) * (r + 0.0042), y + Math.sin(a) * (r + 0.0042), 0.3745, 0.0006, 0, a); } }
  // the cone behind: ribbed neck, bell, scorched lip
  g.C(blued, [[-0.35, 0.034], [-0.35, 0.0425], [-0.366, 0.0425], [-0.372, 0.039], [-0.392, 0.0375], [-0.42, 0.0445], [-0.452, 0.0605], [-0.462, 0.0632], [-0.468, 0.0615], [-0.466, 0.0575], [-0.45, 0.0555], [-0.42, 0.0405], [-0.392, 0.0332], [-0.35, 0.0332]], y, 0, 36); if (!lite) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.B(dull, 0.004, 0.0024, 0.05, Math.cos(a) * 0.0475, y + Math.sin(a) * 0.0475, -0.412, 0.0008, 0, a); }
  // where it sits on you: a stitched pad underneath, a cheek sleeve above it
  g.C(canvas, [[-0.224, 0.036], [-0.224, r + 0.0032], [-0.219, r + 0.0048], [-0.13, r + 0.0048], [-0.125, r + 0.0032], [-0.125, 0.036]].map(([a, b]) => [a, b] as [number, number]), y, 0, 34); g.P(rubber, [[-0.13, y - 0.034], [-0.136, y - 0.058, 0.014], [-0.17, y - 0.05, 0.03], [-0.212, y - 0.06, 0.014], [-0.219, y - 0.034]], 0.052, { r: 0.006, b: 0.009 }); if (!lite) for (const u of [-0.147, -0.202]) g.C(R.strap, [[u, r + 0.003], [u, r + 0.0062], [u - 0.007, r + 0.0062], [u - 0.007, r + 0.003]], y, 0, 34);
  // firing unit slung under the middle, with the trigger and rear grip
  g.P(body, [[0.09, y - 0.03], [0.086, y - 0.052], [0.07, y - 0.063], [-0.055, y - 0.063], [-0.076, y - 0.05], [-0.082, y - 0.03]], 0.041, { r: 0.004, b: 0.006 }); g.PP(body, [[0.074, y - 0.0395], [0.064, y - 0.0555], [0.012, y - 0.0555], [0.012, y - 0.0395]], 0.003, 0.0205, { r: 0.004, b: 0.0012 }); if (!lite) { g.pins(pale, [[0.0785, y - 0.045], [-0.0665, y - 0.045]], 0.0208, 0.0034, hole); g.pins(grey, [[-0.022, y - 0.05]], 0.0206, 0.0046, hole); for (let i = 0; i < 4; i++) g.B(hole, 0.0012, 0.0105, 0.0032, -0.0222, y - 0.0475, 0.054 - i * 0.0085, 0.0005, 0.3); }
  g.guard(black, grey, 0.03, -0.046, y - 0.062, y - 0.103, 0.0135); g.grip(polymer, rubber, -0.05, y - 0.06, 0.098, 0.034); g.X(grey, 0.0064, 0.005, -0.0225, y - 0.044, -0.045, 16); g.L(grey, 0.0026, [-0.0245, y - 0.044, 0.045], [-0.0245, y - 0.039, 0.027]);
  // front grip, on a clamp round the tube
  g.P(black, [[0.246, y - 0.02], [0.24, y - 0.049], [0.196, y - 0.049], [0.188, y - 0.02]], 0.046, { r: 0.005, b: 0.006 }); g.P(polymer, [[0.2345, y - 0.045], [0.2325, y - 0.07, 0.01], [0.235, y - 0.12, 0.01], [0.23, y - 0.14, 0.006], [0.202, y - 0.14, 0.006], [0.198, y - 0.12, 0.01], [0.203, y - 0.07, 0.01], [0.201, y - 0.045]], 0.0325, { r: 0.006, b: 0.0095 }); if (!lite) { g.pins(grey, [[0.231, y - 0.0365], [0.204, y - 0.0365]], 0.0232, 0.0034, hole); for (let i = 0; i < 6; i++) g.B(rubber, 0.0336, 0.0026, 0.026, 0, y - 0.072 - i * 0.0105, 0.2175, 0.001); }
  // battery box on the left of the tube, a cable from it, one amber lamp
  g.P(polymer, [[0.142, y + 0.016], [0.142, y - 0.02], [0.056, y - 0.02], [0.056, y + 0.016]], 0.019, { x: -0.0415, r: 0.005, b: 0.004 }); if (!lite) { g.P(rubber, [[0.134, y + 0.0095], [0.134, y - 0.0135], [0.088, y - 0.0135], [0.088, y + 0.0095]], 0.002, { x: -0.0513, r: 0.003, b: 0.0006 }); g.B(brushed('#ff9a3a', 1), 0.0014, 0.0034, 0.0034, -0.0514, y + 0.0055, 0.072, 0.0006); g.B(white, 0.0006, 0.0014, 0.012, -0.0513, y - 0.0085, 0.072, 0.0001); for (let i = 0; i < 3; i++) g.B(hole, 0.0014, 0.0018, 0.036, -0.0523, y + 0.0048 - i * 0.0062, 0.111, 0.0004); }
  { const c: [number, number, number][] = [[-0.046, y - 0.012, -0.058], [-0.049, y - 0.022, -0.04], [-0.043, y - 0.038, -0.022], [-0.022, y - 0.044, -0.012]]; for (let i = 0; i < 3; i++) g.L(rubber, 0.0032, c[i], c[i + 1], 8); }
  // the cage: two rails on struts, and a cross-slotted deck between them
  for (const q of [-1, 1]) { g.L(black, 0.0032, [q * 0.0145, deck - 0.0035, -0.142], [q * 0.0145, deck - 0.0035, 0.082], 10); for (const [a, b] of [[0.142, 0.162], [0.085, 0.07], [0.0, -0.014], [-0.082, -0.1]]) g.L(black, 0.003, [q * 0.0145, deck - 0.0035, -a], [q * 0.0185, y + r * 0.84, -b], 8); }
  for (const u of [0.142, 0.03, -0.082]) g.X(black, 0.003, 0.029, 0, deck - 0.0035, u, 10); g.B(black, 0.027, 0.004, 0.1, 0, deck - 0.0025, 0.03, 0.001); g.rail(black, deck - 0.0008, 0.078, -0.028, 0.021);
  if (!bared(parts)) {
    // front: a square frame that folds down, with a gate cut in a cross plate and a bead standing in it. Rear: a plain ring
    const w = 0.0212, h0 = deck + 0.004, h1 = sy + 0.0185; g.B(black, 0.03, 0.008, 0.016, 0, deck + 0.0015, 0.134, 0.0015); g.X(grey, 0.0034, 0.046, 0, h0, 0.134, 14); g.F(black, [[-w - 0.0028, h0 - 0.002, 0.003], [w + 0.0028, h0 - 0.002, 0.003], [w + 0.0028, h1 + 0.0028, 0.005], [-w - 0.0028, h1 + 0.0028, 0.005]], 0.131, 0.1365, { b: 0.0009, holes: [[[-w, h0 + 0.004, 0.002], [w, h0 + 0.004, 0.002], [w, h1, 0.004], [-w, h1, 0.004]]], hr: 0.003 });
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) g.B(i ? grey : brass, i ? 0.005 : 0.0085, 0.0011, 0.002, q * (w - (i ? 0.0025 : 0.00425)), sy - i * 0.0082, 0.1338, 0.0002); g.B(black, 0.0016, sy - h0 - 0.004, 0.002, 0, (sy + h0) / 2 - 0.001, 0.134, 0.0002); g.L(brass, 0.0021, [0, sy, -0.134], [0, sy, -0.13401], 12);
    g.P(black, [[-0.034, deck + 0.0], [-0.038, deck + 0.0075], [-0.062, deck + 0.0075], [-0.068, deck]], 0.027, { r: 0.0015, b: 0.0015 }); g.X(grey, 0.0032, 0.031, 0, deck + 0.0055, -0.05, 14); g.F(black, [[-0.0075, deck + 0.004], [0.0075, deck + 0.004], [0.0055, sy - 0.0125], [-0.0055, sy - 0.0125]], -0.0485, -0.0525, { r: 0.001, b: 0.0007 }); g.F(black, ring(0, sy, 0.0138, 30), -0.0485, -0.0525, { r: 0.001, b: 0.0009, holes: [ring(0, sy, 0.0112, 30)] });
  }
  const mag = new Bench(lite, [0, y, -0.38]); missile(mag, NOSE, y, false, lite);
  const out = assemble(g, { mag }, { sy, mz: [0, y, -0.4], lh: [0, y - 0.0865, -0.2175], rh: [0, y - 0.106, 0.072], lm: 'under' });
  // fired: nothing left to see down the front
  if (!lite) out.live = (s) => { if (!s.ammo && !(s.reload > 0.24)) out.parts.mag.visible = false; };
  return out;
};
