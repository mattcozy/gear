// The sidearm. Placeholder shape carried over from Gunfight until it gets a sketch.
import * as T from 'three';
import { CAMO } from './guns.js';
import { Batch, gunmetal, poly, rbox } from './materials.js';

export function pistol(camo?: string): T.Group {
  const g = new T.Group(), b = new Batch(), m = new Batch(), gm = gunmetal(), light = gunmetal('#5c6063', 0.3), black = poly(), slide = camo && camo !== 'obsidian' ? CAMO(camo) : gm, tan = camo && camo !== 'obsidian' ? CAMO(camo) : poly('#5d523d', 0.78);
  const B = (mat: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, r = 0.006, to = b) => to.add(mat, rbox(w, h, d, r), x, y, z, rx);
  B(slide, 0.032, 0.036, 0.2, 0, 0.03, -0.05, 0, 0.007); for (let k = 0; k < 6; k++) for (const q of [-1, 1]) B(black, 0.003, 0.026, 0.004, q * 0.0165, 0.032, 0.012 + k * 0.007, 0, 0.001);
  B(black, 0.028, 0.026, 0.17, 0, 0.002, -0.045); b.add(light, new T.CylinderGeometry(0.0075, 0.0075, 0.02, 16), 0, 0.032, -0.155, Math.PI / 2); B(tan, 0.034, 0.11, 0.05, 0, -0.055, 0.03, 0.22, 0.01); B(black, 0.03, 0.006, 0.05, 0, -0.03, -0.015);
  B(light, 0.03, 0.01, 0.052, 0, -0.112, 0.043, 0.22, 0.006, m); B(gm, 0.022, 0.09, 0.034, 0, -0.06, 0.032, 0.22, 0.004, m);
  B(gm, 0.006, 0.012, 0.008, 0, 0.054, -0.135, 0, 0.001); for (const q of [-1, 1]) B(gm, 0.006, 0.013, 0.01, q * 0.009, 0.054, 0.04, 0, 0.001);
  b.build(g); const mag = new T.Group(); m.build(mag); g.add(mag); Object.assign(g.userData, { sy: 0.06, mz: [0, 0.032, -0.17], lh: [-0.016, -0.06, 0.028], rh: [0.004, -0.055, 0.034], lm: 'grip', mag, bolt: new T.Group() }); return g;
}
