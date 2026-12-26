// STRGR, built to Matt's sketch by overlay: a long flat-topped box with a square back, a round shroud and fat barrel ahead of it, a second small tube lying along the right of the top,
// a low ramp with a tiny pair of prongs, and a small leaf sight that lies tilted until you aim.
import { assemble, bared, Bench, coat, inks, type Ink, type Maker, type P2 } from './forge';

export const strgr: Maker = (camo, lite, parts = []) => {
  const R = inks(), { black, blued, grey, ash, pale, hole, rubber, polymer, bright } = R, bare: Ink = { ...grey, c: grey.c.clone().lerp(ash.c, 0.45), edge: 2.1 }, body = coat(camo, bare), lower = coat(camo, { ...grey, edge: 2 }), g = new Bench(lite);
  /** the flat top, the back face, and the middle of the barrel */
  const T = 0.05, B = -0.17, ax = T + 0.003, at = (u: number) => B + u, sx = 0.0118, sy = T + 0.0325, long = parts.includes('mag');
  // the box: rounded shoulders, a long scooped panel down each side
  const sec: P2[] = ([[0.0205, -0.036, 0.002], [0.021, -0.0215, 0.0008], [0.0168, -0.0196, 0.0008], [0.0168, -0.0062, 0.0008], [0.0208, -0.0038, 0.001], [0.019, 0, 0.005]] as P2[]).map(([x, y, r]) => [x, T + y, r]), box: P2[] = [...sec, ...[...sec].reverse().map(([x, y, r]) => [-x, y, r] as P2)];
  const full = (k: number, d = 0): P2[] => ([[-k, T - 0.036, 0.004], [k, T - 0.036, 0.004], [k, T - d, 0.012], [-k, T - d, 0.012]] as P2[]);
  g.F(body, box, at(0.112), at(0.007), { b: 0.0009 }); g.F(body, full(0.021), at(0.008), at(0.002), { b: 0.002 }); g.F({ ...bare, c: bare.c.clone().multiplyScalar(0.55), edge: 1.5 }, full(0.0196, 0.0012), at(0.004), at(0), { b: 0.0016 }); g.F(body, full(0.021), at(0.128), at(0.11), { b: 0.0016 });
  g.BB({ ...black, edge: 1 }, 0.0012, 0.0124, 0.1, 0.0167, T - 0.0129, at(0.0605), 0.0004);
  // under it, a frame that is deepest at the grip, and long rails running forward
  g.P(black, [[at(0.02), T - 0.034], [at(0.05), T - 0.044], [at(0.09), T - 0.053], [at(0.165), T - 0.055], [at(0.3), T - 0.038], [at(0.312), T - 0.03], [at(0.312), T - 0.02], [at(0.02), T - 0.02]], 0.031, { r: 0.004, b: 0.003 });
  // two long rails a side, front to back, bright along their upper edges
  const rail = (y: number, h: number, x: number, u0: number, u1: number, k: Ink) => g.F(k, [[-x, T - y - h, 0.0014], [x, T - y - h, 0.0014], [x, T - y, 0.0014], [-x, T - y, 0.0014]], at(u0), at(u1), { b: 0.0009 });
  rail(0.0225, 0.0062, 0.0214, 0.316, 0.0085, body); rail(0.0302, 0.0058, 0.0206, 0.312, 0.0085, lower); rail(0.0092, 0.0118, 0.0204, 0.314, 0.112, body); g.BB(hole, 0.0016, 0.0017, 0.196, 0.0204, T - 0.0152, at(0.214), 0.0005); g.BB(pale, 0.0014, 0.0008, 0.196, 0.0206, T - 0.0136, at(0.214), 0.0003);
  // shroud, barrel, ring, and a round-nosed muzzle with a small bore
  const b = 0.0052; g.F(body, [[-0.0205, T - 0.012, 0.001], [0.0205, T - 0.012, 0.001], [0.0195, T - 0.003, 0.008], [0.009, T + 0.0035, 0.008], [-0.009, T + 0.0035, 0.008], [-0.0195, T - 0.003, 0.008]], at(0.244), at(0.122), { b: 0.0022 });
  g.C(body, [[at(0.24), 0], [at(0.24), 0.0152], [at(0.318), 0.0152], [at(0.318), 0]], ax, 0, 32); g.C(lower, [[at(0.316), 0], [at(0.316), 0.0165], [at(0.318), 0.0182], [at(0.329), 0.0182], [at(0.331), 0.0165], [at(0.331), 0]], ax, 0, 32);
  g.C(body, [[at(0.33), 0], [at(0.33), 0.0164], [at(0.384), 0.0164], [at(0.391), 0.0152], [at(0.396), 0.0128], [at(0.3995), 0.0092], [at(0.401), b], [at(0.38), b], [at(0.38), 0]], ax, 0, 34); g.R(hole, b * 0.98, at(0.379), at(0.3812), ax, 0, 16);
  if (!lite) {
    g.B(hole, 0.0052, 0.0012, 0.06, 0.0058, T, at(0.034), 0.0006); g.B(pale, 0.0012, 0.0012, 0.058, 0.0092, T + 0.0002, at(0.034), 0.0004); g.B(pale, 0.0052, 0.002, 0.0095, -0.0135, T + 0.0002, at(0.0135), 0.0009); g.B(hole, 0.0064, 0.0008, 0.0108, -0.0135, T, at(0.0135), 0.0004);
    // the push button in its slot, screws along the frame, the ejection port on the right
    g.slot(hole, 0.031, 0.0046, 0.0212, T - 0.0255, at(0.121), 0.05); g.BB(pale, 0.0024, 0.0028, 0.026, 0.0216, T - 0.0257, at(0.121), 0.0009, 0.05); g.pins(ash, [[at(0.03), T - 0.0405], [at(0.19), T - 0.041], [at(0.27), T - 0.0335]], 0.0194, 0.0036, hole); g.pins(bright, [[at(0.119), T - 0.0075], [at(0.302), T - 0.0125]], 0.0212, 0.0017);
    g.B(hole, 0.0022, 0.0098, 0.04, 0.0172, T - 0.012, at(0.086), 0.0006); g.B(pale, 0.002, 0.0075, 0.032, 0.0174, T - 0.012, at(0.084), 0.0008);
    for (const q of [-1, 1]) g.L(hole, 0.0034, [q * 0.0086, ax + 0.0122, -at(0.387)], [q * 0.0088, ax + 0.0125, -at(0.387)], 14);
  }
  // the second tube, on the right of the top: open at the back, a wide band near its front
  const tx = 0.0182, ty = T + 0.0118, tr = 0.0098; g.C(body, [[at(0.19), 0], [at(0.19), tr - 0.0026], [at(0.1735), tr - 0.0026], [at(0.1735), tr], [at(0.236), tr], [at(0.238), tr + 0.0014], [at(0.25), tr + 0.0014], [at(0.252), tr - 0.001], [at(0.268), tr - 0.002], [at(0.268), 0]].reverse() as [number, number][], ty, tx, 28); g.R(hole, tr - 0.0027, at(0.186), at(0.188), ty, tx, 20); if (!lite) g.C(bright, [[at(0.1732), tr - 0.0022], [at(0.1732), tr - 0.0004], [at(0.1742), tr - 0.0002], [at(0.1742), tr - 0.0022]], ty, tx, 28);
  for (const u of [0.186, 0.226]) g.P(black, [[at(u + 0.006), T - 0.012], [at(u + 0.005), ty], [at(u - 0.005), ty], [at(u - 0.006), T - 0.012]], 0.011, { x: tx - 0.001, r: 0.002, b: 0.0015 });
  // a long low ramp climbing back from the prongs, over the tube's front end
  g.P(body, [[at(0.334), T + 0.0165], [at(0.332), T + 0.0195], [at(0.232), T + 0.0265], [at(0.226), T + 0.0245], [at(0.228), T + 0.019], [at(0.262), T + 0.0135], [at(0.33), T + 0.0105]], 0.0125, { x: sx + 0.0015, r: 0.0015, b: 0.0016 }); if (!lite) g.B(pale, 0.0014, 0.0012, 0.088, sx + 0.0002, T + 0.0236, at(0.279), 0.0003, 0.07); g.P(black, [[at(0.318), T + 0.013], [at(0.329), T + 0.013], [at(0.329), T - 0.004], [at(0.318), T - 0.004]], 0.009, { x: sx, b: 0.0012 });
  const irons = !bared(parts), leafs: Record<string, Bench> = {};
  if (irons) {
    const f = at(0.322), v = T + 0.0185, top = sy + 0.0036; for (const q of [-1, 1]) g.F(black, ([[q * 0.0036, v], [q * 0.0066, v], [q * 0.0068, top - 0.0025], [q * 0.0058, top], [q * 0.0044, top], [q * 0.0036, top - 0.003]] as P2[]).map(([x, y]) => [x + sx, y, 0.0005] as P2), f + 0.0024, f - 0.0024, { b: 0.0004 }); g.U(bright, 0.00075, sy - v, sx, (sy + v) / 2, f, 0.0013, 10);
    // the leaf: two posts, a bar across, and a shallow notch. It lies forward over the top until you bring it to your eye
    const h = at(0.137), y = T + 0.0025, leaf = (leafs.leaf = new Bench(lite, [sx, y, -h])), w = 0.0098, e = 0.0022, o = sy + 0.0066; for (const q of [-1, 1]) { leaf.F(body, [[sx + q * (w + e / 2) - e / 2, y - 0.001, 0.0005], [sx + q * (w + e / 2) + e / 2, y - 0.001, 0.0005], [sx + q * (w + e / 2) + e / 2, o, 0.0008], [sx + q * (w + e / 2) - e / 2, o, 0.0008]], h + 0.0018, h - 0.0018, { b: 0.0005 }); }
    leaf.F(black, [[sx - w - 0.0005, sy - 0.0068, 0.0003], [sx - w - 0.0005, sy - 0.0128, 0.0003], [sx + w + 0.0005, sy - 0.0128, 0.0003], [sx + w + 0.0005, sy - 0.0068, 0.0003]].reverse() as P2[], h + 0.0014, h - 0.0014, { b: 0.0004 }); for (const q of [-1, 1]) leaf.B(bright, 0.0034, 0.0009, 0.0008, sx + q * (w - 0.0016), sy, h - 0.0012, 0.0002);
    g.P(black, [[h + 0.008, T - 0.001], [h + 0.006, T + 0.0046], [h - 0.005, T + 0.0046], [h - 0.0075, T - 0.001]], 0.0275, { x: sx, r: 0.0012, b: 0.0012 }); g.X(ash, 0.0023, 0.031, sx, y + 0.0006, h, 14);
  }
  // trigger, and a near-upright grip that swallows the magazine
  g.guard(black, grey, at(0.186), at(0.136), T - 0.052, T - 0.083, 0.012); g.grip(polymer, rubber, at(0.12), T - 0.05, 0.088, 0.032, 0.022);
  g.P(polymer, [[at(0.31), T - 0.034], [at(0.2), T - 0.046], [at(0.2), T - 0.055], [at(0.215), T - 0.061], [at(0.29), T - 0.049], [at(0.31), T - 0.038]], 0.0355, { r: 0.004, b: 0.006 });
  // the magazine: only its foot shows
  const u = at(0.1), mag = new Bench(lite, [0, T - 0.1, -u]), L = long ? 0.05 : 0.006; mag.P(blued, [[u + 0.014, T - 0.062], [u - 0.018, T - 0.062], [u - 0.032, T - 0.142 - L], [u + 0.002, T - 0.138 - L]], 0.0195, { r: 0.002, b: 0.002 }); mag.P(polymer, [[u + 0.006, T - 0.137 - L], [u - 0.036, T - 0.142 - L], [u - 0.038, T - 0.15 - L], [u + 0.005, T - 0.146 - L]], 0.028, { r: 0.003, b: 0.0025 }); mag.round(R, 0, T - 0.058, u + 0.012, 0.028, 0.0046);
  // the big lever on the left. It is what works the bolt
  const lv = at(0.086), ch = new Bench(lite, [-0.021, T - 0.034, -lv]), O = (p: [number, number][]) => p.map(([u, y]) => [lv + u, T + y] as P2);
  ch.X(ash, 0.0074, 0.011, -0.0255, T - 0.0325, lv + 0.012, 22); ch.P(body, O([[0.018, -0.029], [0.004, -0.0265], [-0.012, -0.0385], [-0.017, -0.05], [-0.009, -0.0545], [0.002, -0.051], [0.006, -0.0415], [0.016, -0.0375]]), 0.0098, { x: -0.0262, r: 0.0035, b: 0.0022 }); ch.P(lower, O([[0.021, -0.042], [0.009, -0.041], [-0.002, -0.054], [0.009, -0.0585], [0.02, -0.053]]), 0.007, { x: -0.0225, r: 0.002, b: 0.0014 });
  if (!lite) { ch.X(hole, 0.003, 0.0114, -0.0256, T - 0.0325, lv + 0.012, 8); ch.P(hole, O([[0.001, -0.0335], [-0.008, -0.0405], [-0.0105, -0.047], [-0.003, -0.047], [0.001, -0.0405]]), 0.0008, { x: -0.0312, r: 0.0015, b: 0 }); ch.X(ash, 0.0028, 0.006, -0.0225, T - 0.0605, lv + 0.012, 12); }
  const made = assemble(g, { mag, ch, ...leafs }, { sy, sx, mz: [0, ax, -at(0.412)], lh: [-0.013, T - 0.045, -at(0.245)], rh: [-0.003, T - 0.08, -at(0.122)], lm: 'under' }), leaf = made.parts.leaf;
  /* low, tilted and drawn in at the hip; it stands and slides up to full height as you aim */
  const lie = (k: number) => { leaf.rotation.x = -0.8 * (1 - k); leaf.scale.y = 0.52 + 0.48 * k; }; if (leaf) { lie(0); made.live = (s) => { const k = Math.min(1, s.aim * 1.25); lie(k * k * (3 - 2 * k)); }; } return made;
};
