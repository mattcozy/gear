// Matt's three smaller maps as plain lists: every wall, crate and shelf, straight from Gunfight. The rules and the drawing both read these.
//   k: what it is   b: bottom height, so you can go under   r: turn   soft: stops people but not bullets
const CL = 6.06,
  CW = 2.44,
  CH = 2.6;
const steps = (x, z, dx, dz, n, top, w, k = 'step') =>
  Array.from({ length: n }, (_, i) => {
    const h = (top * (i + 1)) / n;
    return { x: x + dx * i, z: z + dz * i, w: dx ? Math.abs(dx) : w, d: dz ? Math.abs(dz) : w, h, b: Math.max(0, h - 0.32), k };
  });
const rim = (x0, x1, z0, z1, h = 9) =>
  [
    { x: (x0 + x1) / 2, z: z0 - 0.5, w: x1 - x0 + 2, d: 1, h },
    { x: (x0 + x1) / 2, z: z1 + 0.5, w: x1 - x0 + 2, d: 1, h },
    { x: x0 - 0.5, z: (z0 + z1) / 2, w: 1, d: z1 - z0 + 2, h },
    { x: x1 + 0.5, z: (z0 + z1) / 2, w: 1, d: z1 - z0 + 2, h },
  ].map((o) => ({ ...o, k: 'rim', soft: true }));

/* Bargain Morty's: convenience store, pumps and alley */
export const STORE_MAP = (() => {
  const PI = Math.PI,
    OZ = -4.4,
    H = 3.5; // OZ shifts the whole lot so its middle sits at the origin
  const o = (x, z, w, d, h, k, e = {}) => ({ x, z: z + OZ, w, d, h, k, ...e });
  const STORE = [
    ...rim(-13, 13.6, -11.6 + OZ, 20 + OZ),
    // shell: front with windows and doors, solid left wall, back wall with the loading door, right wall with the hole smashed through it
    o(-8.65, 7.5, 0.7, 0.3, H, 'wall'),
    o(-2.3, 7.5, 0.5, 0.3, H, 'wall'),
    o(1.05, 7.5, 0.5, 0.3, H, 'wall'),
    o(5.65, 7.5, 0.5, 0.3, H, 'wall'),
    o(6.9, 7.5, 2, 0.3, H, 'wall'),
    o(-0.62, 7.5, 2.86, 0.3, H, 'lint', { b: 2.55 }),
    o(-5.42, 7.5, 5.76, 0.3, 0.55, 'sill'),
    o(-5.42, 7.5, 5.76, 0.08, 2.75, 'glass', { b: 0.55, soft: true }),
    o(-5.42, 7.5, 5.76, 0.3, H, 'lint', { b: 2.75 }),
    o(3.35, 7.5, 4.1, 0.3, 0.55, 'sill'),
    o(3.35, 7.5, 4.1, 0.08, 2.75, 'glass', { b: 0.55, soft: true }),
    o(3.35, 7.5, 4.1, 0.3, H, 'lint', { b: 2.75 }),
    o(-9, 0, 0.3, 15.3, H, 'wall'),
    o(-3.1, -7.5, 11.7, 0.3, H, 'wall'),
    o(6.6, -7.5, 4.8, 0.3, H, 'wall'),
    o(3.48, -7.5, 1.45, 0.3, H, 'lint', { b: 2.3 }),
    o(9, -2.2, 0.3, 10.9, H, 'wall'),
    o(8.4, 7.5, 1, 0.3, 1.5, 'jag'),
    o(9, 6.95, 0.3, 1.1, 1.0, 'jag'),
    o(9, 3.7, 0.3, 0.9, 2.5, 'jag'),
    // the stock room
    o(-0.3, -5.9, 0.22, 3, H, 'part'),
    o(1.3, -4.4, 3.4, 0.22, H, 'part'),
    o(6.7, -4.4, 4.4, 0.22, H, 'part'),
    o(3.75, -4.4, 1.5, 0.22, H, 'lint2', { b: 2.3 }),
    o(1, -6.6, 1.3, 1.3, 1.9, 'stock'),
    o(7.9, -6.5, 1.5, 1.5, 1.3, 'stock2'),
    o(5.75, -7, 0.9, 0.6, 1.1, 'stock3'),
    // checkout, cooler walls, the two tall aisles, the low rack by the hole
    o(-5.8, 2.6, 1, 4.6, 1.08, 'till'),
    o(-8.35, -3.4, 0.95, 4.7, 2.3, 'coolL'),
    o(-4.7, -6.9, 6.2, 0.95, 2.3, 'coolB'),
    o(-2.4, 0, 1.05, 5.2, 2.05, 'shelf'),
    o(2, 0.3, 1.05, 5.2, 2.05, 'shelf'),
    o(6, 0.2, 0.8, 2.8, 1.35, 'rack'),
    // outside right: crate, ice box, vending machine, dumpster
    o(9.85, 1, 0.8, 0.8, 0.8, 'crate'),
    o(10, -0.55, 1.15, 1.6, 1.25, 'ice'),
    o(9.75, -2.2, 0.85, 1.1, 1.95, 'vend'),
    o(10.35, -5, 1.6, 2.6, 1.45, 'dump'),
    // the pumps under their canopy
    o(-1.3, 15.5, 10.6, 1.5, 0.18, 'isl'),
    o(-4.2, 15.5, 0.95, 0.7, 1.95, 'pump'),
    o(1.6, 15.5, 0.95, 0.7, 1.95, 'pump'),
    o(-1.4, 15.5, 0.65, 0.65, 1.15, 'can'),
    ...[-6.6, 4].flatMap((x) => [14.9, 16.1].map((z) => o(x, z, 0.28, 0.28, 4, 'post'))),
    o(-1.3, 15.5, 12.6, 5, 4.6, 'canopy', { b: 4 }),
    // lot edges: the ground left of the store is closed off
    o(-11.1, 7.5, 4, 0.2, 2.9, 'fence', { soft: true }),
    ...[-2.4, 1.1].map((x) => o(x, 8.6, 0.22, 0.22, 1, 'boll')),
  ];
  const STORE_SP = [
    [-1.4, 18.2 + OZ, 0, 0],
    [8.6, -9.7 + OZ, 0, 2],
    [-10.6, 17.6 + OZ, 0, -0.6],
    [12.2, 4.4 + OZ, 0, PI / 2],
  ];
  return { solids: STORE, spawns: STORE_SP, OZ, H };
})();
