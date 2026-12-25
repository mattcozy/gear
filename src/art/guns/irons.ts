// The sights that come with the Sonic Ripper, the Virtual Bucker and the Sidearm. The other guns carry theirs in their own files.
import { Group, PlaneGeometry } from 'three';
import { Bench, inks, type Made, type P2 } from './forge';
import { dash, disc, mark, pane } from './fittings';

export interface Irons { group: Group; sx: number; sy: number; aimZ: number; live?: Made['live'] }
export function irons(id: string, lite: boolean): Irons | null {
  const R = inks(), g = new Bench(lite), { black, grey, hole, red, brass } = R;
  if (id === 'ripper') {
    // a letterbox: twice as wide as it is tall, sunk low on the rail. A dash, a dot, a dash
    const y = 0.0665, u = 0.012, sy = 0.0895, w = 0.031, h = 0.0125, box = (e: number, r: number): P2[] => [[-w - e, sy - h - e, r], [w + e, sy - h - e, r], [w + e - 0.004, sy + h + e, r], [-w - e + 0.004, sy + h + e, r]];
    g.P(black, [[u + 0.034, y - 0.004], [u + 0.03, y + 0.009], [u - 0.03, y + 0.009], [u - 0.036, y - 0.004]], 0.036, { r: 0.002, b: 0.002 }); g.F(black, box(0.0024, 0.005), u + 0.02, u - 0.004, { b: 0.0009, holes: [box(0, 0.0035)] }); g.PP(red, [[u + 0.0175, sy + 0.005], [u + 0.0175, sy - 0.0075], [u - 0.0015, sy - 0.0075], [u + 0.004, sy + 0.005]], 0.0014, w + 0.0022, { r: 0.001, b: 0.0004 }); g.P(black, [[u + 0.02, y + 0.007], [u + 0.02, sy - h - 0.001], [u - 0.022, sy - h - 0.004], [u - 0.03, y + 0.007]], 0.044, { r: 0.002, b: 0.002 }); g.pins(grey, [[u + 0.016, y + 0.003], [u - 0.018, y + 0.003]], 0.0186, 0.0036, hole);
    const group = g.build(); if (lite) return { group, sx: 0, sy, aimZ: -0.275 }; const G = pane(new PlaneGeometry(w * 2 - 0.004, h * 2)), c = '#ff3520'; G.position.set(0, sy, -u - 0.008); group.add(G);
    return { group, sx: 0, sy, aimZ: -0.275, live: mark(group, [disc(0.001, c), dash(0.0075, 0.0008, -0.0085, 0, c), dash(0.0075, 0.0008, 0.0085, 0, c), disc(0.0024, c, 0.18)], [0, sy, -u - 0.0075], [w - 0.0015, h - 0.0005]) };
  }
  if (id === 'bucker') {
    // a tall frame hung out to the left, clear of the drum, with a rung for every distance. A bead stands on its own arm up front
    const sx = -0.058, sy = 0.176, u = -0.02, y = 0.1365, a = 0.019, top = sy + 0.026, foot = y - 0.002;
    g.P(black, [[u + 0.03, y - 0.004], [u + 0.026, y + 0.007], [u - 0.026, y + 0.007], [u - 0.03, y - 0.004]], 0.036, { r: 0.002, b: 0.002 }); g.B(black, 0.062, 0.008, 0.02, -0.036, y + 0.003, u, 0.002); g.X(grey, 0.0075, 0.012, -0.0245, y + 0.004, u, 18); g.X(hole, 0.0028, 0.0126, -0.0245, y + 0.004, u, 6);
    g.F(black, [[sx - a - 0.0036, foot, 0.003], [sx + a + 0.0036, foot, 0.003], [sx + a + 0.0036, top, 0.002], [sx + a, top, 0.001], [sx + a, foot + 0.007], [sx - a, foot + 0.007], [sx - a, top, 0.001], [sx - a - 0.0036, top, 0.002]], u + 0.0045, u - 0.0045, { r: 0.001, b: 0.001 });
    for (let i = 0; i < 5; i++) { const v = sy + 0.016 - i * 0.008, l = i === 2 ? 0.0105 : 0.0055; for (const q of [-1, 1]) g.B(i === 2 ? brass : grey, l, 0.0014, 0.003, sx + q * (a - l / 2 + 0.0004), v, u - 0.002, 0.0003); }
    g.B(black, 0.066, 0.007, 0.016, -0.034, 0.104, 0.328, 0.002); g.U(black, 0.0024, sy - 0.112, sx, (sy + 0.1) / 2, 0.328, 0.0034, 12); g.L(brass, 0.0028, [sx, sy, -0.328], [sx, sy, -0.3281], 14); for (const q of [-1, 1]) g.L(black, 0.0017, [sx + q * 0.012, 0.106, -0.328], [sx + q * 0.0165, sy - 0.022, -0.328]);
    return { group: g.build(), sx, sy, aimZ: -0.33 };
  }
  if (id === 'pistol') {
    // three dots that glow by themselves: level them, put the middle one on the target
    const sy = 0.0605, c = '#c9ff8a'; const group = new Group();
    // the notch is cut through by leaving two blocks either side of it
    const h = new Bench(lite); for (const q of [-1, 1]) h.P(black, [[-0.03, 0.046], [-0.032, 0.0535], [-0.036, sy + 0.0005], [-0.047, sy + 0.0005], [-0.049, 0.046]], 0.0108, { x: q * 0.0108, r: 0.001, b: 0.0008 }); h.P(black, [[-0.03, 0.046], [-0.031, 0.0505], [-0.048, 0.0505], [-0.049, 0.046]], 0.028, { r: 0.001, b: 0.001 }); h.P(black, [[0.146, 0.046], [0.14, sy], [0.129, sy], [0.126, 0.046]], 0.0046, { r: 0.0008, b: 0.0006 }); group.add(h.build());
    if (!lite) { for (const q of [-1, 1]) { const d = disc(0.0021, c), k = disc(0.0031, '#1a2412'); d.position.set(q * 0.0105, sy - 0.0045, 0.0496); k.position.set(q * 0.0105, sy - 0.0045, 0.0494); group.add(k, d); } const d = disc(0.0016, c); d.position.set(0, sy - 0.0022, -0.1262); group.add(d); }
    return { group, sx: 0, sy, aimZ: -0.4 };
  }
  return null;
}
