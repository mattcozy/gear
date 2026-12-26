// Warmonger: slabs of steel, half as wide again as anything else on the rack, a sight like a gutter, and a lit screen on the magazine housing that counts for you.
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { assemble, bared, Bench, brushed, coat, inks, type Live, type Maker, type P2 } from './forge';

const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
/** two lit digits, drawn bar by bar */
function screen() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!, map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; let was = '';
  const draw = (n: number, most: number) => {
    const key = n + '/' + most; if (key === was) return; was = key; const lit = n >= 0 && n <= most * 0.27 ? '#ff3b22' : '#ffb23e'; x.fillStyle = '#0a0705'; x.fillRect(0, 0, 128, 64);
    for (let d = 0; d < 2; d++) { const s = n < 0 ? '0001000' : SEG[d ? n % 10 : Math.floor(n / 10) % 10], X = 26 + d * 34, B: [number, number, number, number][] = [[4, 6, 18, 5], [0, 9, 5, 19], [21, 9, 5, 19], [4, 27, 18, 5], [0, 31, 5, 19], [21, 31, 5, 19], [4, 48, 18, 5]]; B.forEach(([a, b, w, h], i) => { x.fillStyle = s[i] === '1' ? lit : '#24170c'; x.fillRect(X + a, b + 2, w, h); }); }
    // a column of ticks either side empties with the magazine
    for (let i = 0; i < 6; i++) { x.fillStyle = n > (most * i) / 6 ? lit : '#24170c'; x.fillRect(6, 53 - i * 9, 9, 5); x.fillRect(113, 53 - i * 9, 9, 5); } map.needsUpdate = true;
  }; draw(30, 30); return { map, draw };
}
export const warmonger: Maker = (camo, lite, parts = []) => {
  const R = inks(), g = new Bench(lite), y = 0.02, sy = 0.1, W = 1.42, long = parts.includes('mag'), body = coat(camo, brushed('#838b8f', 1.7)), { black, blued, grey, pale, hole, rubber, polymer, bright, red } = R, shell = coat(camo, polymer);
  const oct = (w: number, t: number, b: number): P2[] => [[-w, y], [-w * 0.8, y + t * 0.68], [-w * 0.55, y + t], [w * 0.55, y + t], [w * 0.8, y + t * 0.68], [w, y], [w * 0.74, y - b], [-w * 0.74, y - b]];
  g.C(blued, [[0.34, 0], [0.34, 0.0115], [0.41, 0.0115], [0.414, 0.0098], [0.474, 0.0098], [0.474, 0]], y); g.birdcage(black, hole, 0.47, 0.535, y, 0.0155, 6); g.R(blued, 0.0065, 0.34, 0.4, y - 0.02, 0, 12); g.C(grey, [[0.398, 0], [0.398, 0.0085], [0.408, 0.0085], [0.408, 0]], y - 0.02, 0, 12);
  // fore end: an eight-sided shell, stepped armour on the sides, three clamps
  g.wide = W; g.F(black, oct(0.0285, 0.029, 0.023), 0.36, 0.13, { b: 0.002 }); g.F(body, oct(0.0325, 0.031, 0.026), 0.352, 0.3); g.F(body, oct(0.0325, 0.031, 0.026), 0.288, 0.236); g.F(body, oct(0.0325, 0.031, 0.026), 0.224, 0.142);
  for (const u of [0.294, 0.23]) g.F(black, oct(0.0305, 0.0335, 0.028), u + 0.004, u - 0.004);
  g.PP(shell, [[0.342, y + 0.004], [0.2, y + 0.004], [0.186, y - 0.01], [0.2, y - 0.026], [0.33, y - 0.026], [0.35, y - 0.014]], 0.011, 0.0285, { b: 0.003 }); g.P(shell, [[0.345, y - 0.02], [0.165, y - 0.02], [0.172, y - 0.044], [0.19, y - 0.05], [0.32, y - 0.05], [0.338, y - 0.042]], 0.036, { b: 0.006 });
  if (!lite) { for (let i = 0; i < 6; i++) g.B(rubber, 0.03, 0.004, 0.012, 0, y - 0.0505, 0.312 - i * 0.0225, 0.0015); for (let i = 0; i < 4; i++) g.BB(hole, 0.0016, 0.012, 0.0055, 0.0344, y - 0.011, 0.314 - i * 0.03, 0.0008, 0.35); g.pins(grey, [[0.326, y + 0.013], [0.262, y + 0.013], [0.17, y + 0.013]], 0.0295, 0.0036, hole); g.slot(hole, 0.03, 0.006, 0.0268, y + 0.02, 0.19); }
  g.rail(black, y + 0.0295, 0.352, 0.13, 0.021);
  // receiver: long flat planes, chamfered, sloping away at the back
  g.P(body, [[0.152, y + 0.028], [-0.052, y + 0.031], [-0.128, y + 0.012], [-0.158, y + 0.006], [-0.163, y - 0.032], [-0.02, y - 0.04], [0.02, y - 0.046], [0.152, y - 0.034]], 0.044, { r: 0.003, b: 0.0095 });
  g.P(body, [[0.146, y + 0.032], [-0.045, y + 0.035], [-0.12, y + 0.016], [-0.12, y + 0.004], [0.146, y + 0.01]], 0.027, { r: 0.002, b: 0.003 }); g.rail(black, y + 0.0315, 0.126, -0.044, 0.021);
  g.PP(body, [[0.142, y + 0.012], [0.05, y + 0.012], [0.034, y + 0.002], [-0.06, y + 0.002], [-0.072, y - 0.01], [-0.06, y - 0.021], [0.142, y - 0.017]], 0.004, 0.0222, { r: 0.002, b: 0.0012 }); g.PP(black, [[-0.082, y + 0.006], [-0.148, y + 0.0], [-0.152, y - 0.022], [-0.092, y - 0.022]], 0.003, 0.0222, { r: 0.002, b: 0.001 });
  if (!lite) {
    // slashes cut into the plate, the last two painted
    for (let i = 0; i < 6; i++) g.BB(i > 3 ? red : hole, 0.001, 0.0032, 0.013, 0.0243, y - 0.004, 0.012 - i * 0.0075, 0.0004, -1.05);
    g.slot(hole, 0.05, 0.0035, 0.0244, y - 0.0115, 0.108); g.pins(grey, [[0.136, y - 0.026], [-0.03, y - 0.031], [-0.142, y - 0.028]], 0.0226, 0.004, hole); g.pins(bright, [[-0.09, y - 0.001], [-0.144, y - 0.016]], 0.0238, 0.0019);
    // the boxed vent on the sloping rear, two slots above it
    for (const s of [0, 1]) g.B(hole, 0.015, 0.002, 0.006, 0, y + 0.0315 - s * 0.0036, -0.062 - s * 0.014, 0.0006, -0.25); g.B(black, 0.02, 0.012, 0.004, 0, y - 0.004, -0.1615, 0.001);
  }
  // ejection side
  g.P(blued, [[0.09, y + 0.008], [0.026, y + 0.008], [0.026, y - 0.008], [0.09, y - 0.008]], 0.003, { r: 0.002, x: 0.0242 }); g.R(pale, 0.0055, 0.03, 0.086, y, 0.0212, 10); g.P(body, [[0.022, y + 0.011], [0.004, y + 0.007], [0.004, y - 0.008], [0.022, y - 0.01]], 0.007, { x: 0.0255, b: 0.0025 });
  // magazine housing and the screen's frame
  g.P(black, [[0.112, y - 0.03], [0.108, y - 0.09], [0.1, y - 0.098], [0.022, y - 0.09], [0.016, y - 0.036]], 0.04, { r: 0.004, b: 0.005 }); g.PP(body, [[0.112, y - 0.036], [0.109, y - 0.092], [0.098, y - 0.1], [0.094, y - 0.036]], 0.004, 0.0205, { b: 0.0012 });
  g.wide = 1; const lu = 0.057, ly = y - 0.063, lx = -0.0275 - 0.0105; g.P(black, [[lu + 0.034, ly + 0.02], [lu - 0.031, ly + 0.023], [lu - 0.036, ly + 0.016], [lu - 0.034, ly - 0.019], [lu + 0.028, ly - 0.021], [lu + 0.034, ly - 0.015]], 0.012, { r: 0.002, b: 0.002, x: lx + 0.006 }); g.P(grey, [[lu + 0.029, ly + 0.0155], [lu - 0.029, ly + 0.0155], [lu - 0.029, ly - 0.0155], [lu + 0.029, ly - 0.0155]], 0.002, { r: 0.002, b: 0.0006, x: lx - 0.0004 }); if (!lite) for (const [a, b] of [[0.031, 0.017], [-0.032, 0.0185], [-0.0315, -0.0165], [0.029, -0.0178]]) g.X(bright, 0.0016, 0.0012, lx - 0.0004, ly + b, lu + a, 8);
  if (lite) g.B(R.brass, 0.001, 0.014, 0.03, lx - 0.0016, ly, lu);
  g.wide = W;
  // rear pod, sling loop
  g.X(black, 0.012, 0.034, 0, y - 0.066, 0.008, 18); g.X(grey, 0.0085, 0.037, 0, y - 0.066, 0.008, 14); g.X(hole, 0.0045, 0.038, 0, y - 0.066, 0.008, 6);
  if (!lite) { const q = -0.0255; g.L(grey, 0.0018, [q, y - 0.018, 0.028], [q, y - 0.018, 0.058]); g.L(grey, 0.0018, [q, y - 0.018, 0.058], [q, y - 0.044, 0.064]); g.L(grey, 0.0018, [q, y - 0.044, 0.064], [q, y - 0.044, 0.034]); g.L(grey, 0.0018, [q, y - 0.044, 0.034], [q, y - 0.018, 0.028]); }
  g.guard(black, red, -0.006, -0.074, y - 0.039, y - 0.082, 0.015); g.grip(polymer, rubber, -0.082, y - 0.035, 0.102, 0.034);
  // shoulder joint and stock
  g.P(black, [[-0.155, y + 0.009], [-0.196, y + 0.007], [-0.2, y - 0.036], [-0.157, y - 0.036]], 0.038, { b: 0.006 }); g.P(body, [[-0.174, y + 0.014], [-0.188, y + 0.0135], [-0.192, y - 0.042], [-0.176, y - 0.042]], 0.046, { b: 0.003 }); g.pins(grey, [[-0.182, y - 0.014]], 0.0238, 0.0052, hole);
  g.P(shell, [[-0.198, y + 0.012], [-0.34, y + 0.014], [-0.352, y + 0.006], [-0.36, y - 0.098], [-0.334, y - 0.108], [-0.282, y - 0.058, 0.01], [-0.204, y - 0.038]], 0.043, { r: 0.004, b: 0.009, holes: [[[-0.268, y - 0.036], [-0.326, y - 0.04], [-0.334, y - 0.08]]] }); g.P(body, [[-0.21, y + 0.018], [-0.322, y + 0.02], [-0.332, y + 0.004], [-0.214, y - 0.004]], 0.036, { b: 0.006 }); g.P(rubber, [[-0.35, y + 0.018], [-0.372, y + 0.01, 0.008], [-0.382, y - 0.1, 0.01], [-0.358, y - 0.112]], 0.045, { b: 0.007 }); g.slot(hole, 0.05, 0.005, 0.0218, y - 0.018, -0.27);
  g.wide = 1; if (!bared(parts)) {
    // rear: a gutter milled from one block. Two thick walls, a flat floor, open to the sky
    const f = sy - 0.0235, H = 0.049, h = 0.0315; g.F(black, [[-H + 0.006, y + 0.036], [H - 0.006, y + 0.036], [H, y + 0.044], [H, sy + 0.002], [H - 0.005, sy + 0.0105], [h + 0.002, sy + 0.0105, 0.002], [h, sy + 0.008, 0.002], [h, f + 0.008, 0.009], [h - 0.009, f, 0.009], [-h + 0.009, f, 0.009], [-h, f + 0.008, 0.009], [-h, sy + 0.008, 0.002], [-h - 0.002, sy + 0.0105, 0.002], [-H + 0.005, sy + 0.0105], [-H, sy + 0.002], [-H, y + 0.044]], 0.022, -0.026, { r: 0.002, b: 0.0025 });
    for (const q of [-1, 1]) { g.F(body, [[q * (H - 0.002), y + 0.046], [q * (H + 0.0035), y + 0.05], [q * (H + 0.0035), sy - 0.004], [q * (H - 0.002), sy + 0.001]], 0.015, -0.019, { r: 0.001, b: 0.001 }); g.X(grey, 0.0058, 0.005, q * (H + 0.0034), sy - 0.019, 0.004, 6); if (!lite) g.B(bright, 0.0042, 0.0006, 0.002, q * (h + 0.0085), sy + 0.0105, -0.0245, 0.0002); }
    // front: a blade as thick as a finger, a lit stripe let into the face
    g.P(black, [[0.352, y + 0.038], [0.346, y + 0.049], [0.312, y + 0.049], [0.304, y + 0.038]], 0.05, { r: 0.002, b: 0.003 }); g.P(black, [[0.349, y + 0.046], [0.336, sy - 0.002], [0.332, sy], [0.324, sy], [0.314, y + 0.046]], 0.0094, { r: 0.001, b: 0.0009 }); for (const q of [-1, 1]) g.P(bright, [[0.3315, sy - 0.0004], [0.3236, sy - 0.0004], [0.3176, sy - 0.021], [0.3206, sy - 0.021], [0.3258, sy - 0.0028], [0.3315, sy - 0.0028]], 0.0014, { x: q * 0.0043, r: 0.0003, b: 0.0002 }); g.B(bright, 0.0094, 0.0011, 0.0012, 0, sy - 0.0008, 0.3236, 0.0002); g.B(R.brass, 0.003, 0.0135, 0.0012, 0, sy - 0.0098, 0.3205, 0.0003, -0.27); for (const q of [-1, 1]) g.P(black, [[0.348, y + 0.046], [0.342, y + 0.056], [0.318, y + 0.056], [0.31, y + 0.046]], 0.008, { x: q * 0.02, b: 0.0018 });
  }
  // a second, smaller read-out turned toward your eye
  g.P(black, [[0.078, y + 0.024], [0.05, y + 0.03], [0.044, y + 0.012], [0.05, y + 0.002], [0.078, y + 0.002]], 0.022, { r: 0.002, b: 0.003, x: -0.042 });
  const mag = new Bench(lite, [0, y - 0.09, -0.058]); mag.mag(polymer, polymer, black, R, 0.058, y - 0.065, ...(long ? [0.208, 0.034] : [0.145, 0.018]) as [number, number], 0.06, 0.036, { ribs: [-0.3, 0, 0.3], straight: 0.3, across: 2, bottom: 0.016 });
  const ch = new Bench(lite, [-0.03, y + 0.018, -0.13]); ch.wide = 1.3; ch.B(grey, 0.014, 0.008, 0.012, -0.027, y + 0.018, 0.128, 0.0015); ch.P(black, [[0.142, y + 0.026], [0.118, y + 0.026], [0.114, y + 0.01], [0.138, y + 0.01]], 0.013, { x: -0.039, b: 0.003 });
  const out = assemble(g, { mag, ch }, { sy, mz: [0, y, -0.54], lh: [0, y - 0.022, -0.255], rh: [0, y - 0.081, 0.102], lm: 'under', span: 1.4 }); if (lite) return out;
  const led = screen(), pane = new Mesh(new PlaneGeometry(0.053, 0.0265), new MeshBasicMaterial({ map: led.map })); pane.position.set(lx - 0.0018, ly, -lu); pane.rotation.y = -Math.PI / 2; out.group.add(pane); const near = new Mesh(new PlaneGeometry(0.03, 0.0162), pane.material); near.position.set(-0.0475, y + 0.0175, -0.0415); near.rotation.set(-0.3, -0.4, 0, 'YXZ'); out.group.add(near); const lip = new Bench(false); lip.put(black, new BoxGeometry(0.0345, 0.0205, 0.006), -0.0475, y + 0.0175, -0.045, -0.3, -0.4); out.group.add(lip.build());
  out.live = (s: Live) => led.draw(s.reload > 0.18 && s.reload < 0.6 ? -1 : s.reload >= 0.6 ? s.most : s.ammo, s.most); return out;
};
