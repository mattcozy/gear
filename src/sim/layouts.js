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

/* The Stack: training yard round a cross of containers */
export const STACK_MAP = (() => {
  const PI = Math.PI,
    HX = 20,
    HZ = 13.6,
    G0 = -1.5,
    G1 = 2.9,
    GX = 24,
    WH = 2.9; // half the yard, the gate gap, the back of the spawn bays, wall height
  const DK = 1.5,
    AX = 3.4,
    AZ = 2,
    BX = 2,
    BZ = 3.9,
    CZ = -0.6; // the stack: deck height, the two arms of the cross, where the top container sits
  const mir = (a) => a.flatMap((o) => [o, { ...o, x: -o.x, r: o.r ? -o.r : undefined, ...(o.lean ? { lean: -o.lean } : {}) }]);
  const ply = (x, z, L, r, h = 1.9, k = 'ply') => ({ x, z, w: L, d: k === 'jersey' ? 0.42 : 0.24, h, r, k });
  const wall = (x, z, w, d) => ({ x, z, w, d, h: WH, k: 'wall' }),
    air = (x, z, w, d) => ({ x, z, w, d, h: 10, k: 'air', soft: true });
  const stall = (q) => [
    { x: q * 6.25, z: -7.1, w: 9.5, d: 0.24, h: 0.95, k: 'low' },
    ...[
      [1.5, 3.1],
      [4.4, 5.9],
      [7.1, 8.6],
      [9.7, 11],
    ].map(([a, c]) => ({ x: (q * (a + c)) / 2, z: -7.1, w: c - a, d: 0.24, h: 1.6, b: 0.95, k: 'merl' })),
    { x: q * 11, z: -6.45, w: 0.24, d: 1.5, h: 1.6, k: 'wing' },
    { x: q * 1.5, z: -7.85, w: 0.24, d: 1.6, h: 2.1, k: 'wing' },
  ];
  const shelter = (q) => [
    ...[-2.5, 0, 2.5].flatMap((i) => [-12.9, -11.3].map((z) => ({ x: q * 7 + i, z, w: 0.16, d: 0.16, h: 2.3, k: 'post' }))),
    { x: q * 7, z: -12.1, w: 5.6, d: 2.3, h: 2.5, b: 2.3, k: 'roof' },
    ...[-1.25, 1.25].map((i) => ({ x: q * 7 + i, z: -12.4, w: 1.3, d: 0.5, h: 0.5, k: 'bench' })),
  ];
  const tyres = (x, z, n = 4) => ({ x, z, w: 0.8, d: 0.8, h: n * 0.26, k: 'tyre', n });
  const STACK = [
    // the perimeter, with a bay behind each side gate where the teams start
    wall(0, -HZ - 0.15, HX * 2 + 0.6, 0.3),
    wall(0, HZ + 0.15, HX * 2 + 0.6, 0.3),
    ...[-1, 1].flatMap((q) => [
      wall(q * (HX + 0.15), (-HZ + G0) / 2, 0.3, G0 + HZ),
      wall(q * (HX + 0.15), (G1 + HZ) / 2, 0.3, HZ - G1),
      wall((q * (HX + GX)) / 2, G0 - 0.15, GX - HX + 0.6, 0.3),
      wall((q * (HX + GX)) / 2, G1 + 0.15, GX - HX + 0.6, 0.3),
      wall(q * (GX + 0.15), (G0 + G1) / 2, 0.3, G1 - G0 + 0.6),
      air(q * (HX + 0.15), (-HZ + G0) / 2, 0.3, G0 + HZ),
      air(q * (HX + 0.15), (G1 + HZ) / 2, 0.3, HZ - G1),
      air((q * (HX + GX)) / 2, G0 - 0.15, GX - HX + 0.6, 0.3),
      air((q * (HX + GX)) / 2, G1 + 0.15, GX - HX + 0.6, 0.3),
      air(q * (GX + 0.15), (G0 + G1) / 2, 0.3, G1 - G0 + 0.6),
      { x: q * (HX + 0.1), z: G0 + 0.25, w: 0.6, d: 0.6, h: 3.2, k: 'gpost' },
      { x: q * (HX + 0.1), z: G1 - 0.25, w: 0.6, d: 0.6, h: 3.2, k: 'gpost' },
      { x: q * 22.4, z: (G0 + G1) / 2, w: 3.4, d: G1 - G0, h: 2.8, b: 2.6, k: 'bay' },
    ]),
    air(0, -HZ - 0.15, HX * 2 + 0.6, 0.3),
    air(0, HZ + 0.15, HX * 2 + 0.6, 0.3),
    // the old north and south gates, shut
    ...[-1, 1].flatMap((q) => [-1, 1].map((e) => ({ x: q * 2.1, z: e * (HZ - 0.15), w: 0.9, d: 0.7, h: 3.1, k: 'gpost' }))),
    // north side: covered shelters, tyres, L-shaped walls, radio masts, the firing stalls
    ...shelter(-1),
    ...shelter(1),
    ...mir([
      tyres(12.6, -11.7, 4),
      tyres(13.45, -12.2, 4),
      { x: 14.7, z: -9.7, w: 0.24, d: 2.9, h: 2.2, k: 'wing' },
      { x: 15.6, z: -8.35, w: 1.9, d: 0.24, h: 1.5, k: 'wing' },
      { x: 18.7, z: -12.5, w: 1, d: 1, h: 9, k: 'mast' },
    ]),
    ...stall(-1),
    ...stall(1),
    // tyre piles in front of the stack
    ...mir([tyres(3.05, -3.95 - 0.9, 3), tyres(3.95, -4.85, 3), tyres(3.5, -5.6, 4)]),
    // the stack: a cross of cut-down containers you can stand on, a full one open at both ends on top, stairs to the south, ramps left and right
    { x: 0, z: 0, w: BX * 2, d: BZ * 2, h: DK, k: 'base' },
    { x: 0, z: 0, w: AX * 2, d: AZ * 2, h: DK, k: 'base2' },
    ...[-1, 1].map((q) => ({ x: q * (CW / 2 - 0.04), z: CZ, w: 0.08, d: CL, h: DK + CH, b: DK, k: 'topw' })),
    { x: 0, z: CZ, w: CW, d: CL, h: DK + CH, b: DK + CH - 0.1, k: 'topr' },
    ...steps(0, BZ + 1.35, 0, -0.3, 5, DK, 1.7, 'stair'),
    ...[-1, 1].flatMap((q) => steps(q * (AX + 2.3), CZ, -q * 0.42, 0, 6, DK, 1.5, 'ramp')),
    // plywood panels and concrete barriers across the middle
    ply(-11, -0.2, 2.5, PI / 2 + 0.12),
    ply(10.6, -0.6, 2.5, PI / 2 - 0.12),
    ...mir([{ x: 15.1, z: 1.4, w: 0.7, d: 3.1, h: 2.2, r: 0.1, k: 'aframe' }]),
    ply(-10.1, 4.9, 2.4, 0.72, 1.6),
    ply(10.2, 3.9, 2.1, 0.86, 1.6),
    ply(-5.4, 4.5, 1.7, -1.1, 1.6),
    ply(5.2, 3.3, 2.1, 0.9, 1.6),
    ply(-3.9, 7, 2.5, -0.56, 1.05, 'jersey'),
    ply(3.4, 6.7, 2.5, 0.75, 1.05, 'jersey'),
    { x: -8.3, z: -0.3, w: 1.15, d: 1.15, h: 1.15, r: 0.3, k: 'crate' },
    { x: 8.1, z: 0.1, w: 1.1, d: 0.8, h: 0.6, r: -0.3, k: 'rubble' },
    { x: -9.1, z: 7.2, w: 0.8, d: 0.7, h: 0.4, k: 'rock' },
    { x: 8.2, z: 6.6, w: 0.7, d: 0.6, h: 0.35, k: 'rock' },
    { x: -13.3, z: 9, w: 1.65, d: 1.65, h: 1.65, r: 0.5, k: 'crate' },
    { x: 12.9, z: 8.9, w: 1.65, d: 1.65, h: 1.65, r: -0.45, k: 'crate' },
    // the two container buildings along the south fence
    ...mir([{ x: 5.4, z: 10.6, w: CW, d: CL, h: CH, r: -1.2, k: 'cont' }]),
    // trees
    ...[
      [-17.8, 7.5],
      [-18.2, 11.5],
      [-15.9, 12.2],
      [17.7, 7.4],
      [15.7, 12.1],
      [18.1, 11.4],
    ].map(([x, z]) => ({ x, z, w: 0.36, d: 0.36, h: 6, k: 'tree' })),
  ];
  const MID = (G0 + G1) / 2;
  const STACK_SP = [
    [-22.6, MID, 0, -PI / 2],
    [22.6, MID, 0, PI / 2],
    [-17.4, -5.4, 0, -PI / 2 - 0.3],
    [17.4, -5.4, 0, PI / 2 + 0.3],
  ];
  return { solids: STACK, spawns: STACK_SP, HX, HZ, G0, G1, GX, WH, DK, AX, AZ, BX, BZ, CZ, MID };
})();

/* The Baths: sunken tiled bath house */
export const BATHS_MAP = (() => {
  const PI = Math.PI;
  const mir = (a) => a.flatMap((o) => [o, { ...o, x: -o.x, r: o.r ? -o.r : undefined }]);

  /* ================= THE BATHS: tiled underground bath house, flooded pool, shower mazes, side washrooms ================= */
  const BH = 3.4,
    wl = (x, z, w, d, h = BH, k = 'tw', o = {}) => ({ x, z, w, d, h, k, ...o });
  const POOL = 2.95,
    WATER = -0.14;
  const BATH = [
    // outer walls, stepping out at the washrooms and the back alcove
    ...mir([
      wl(10.8, -8.75, 10.6, 0.4),
      wl(5.7, -9.2, 0.4, 1.3),
      wl(16.2, -7.25, 0.4, 3),
      wl(18.5, -5.8, 5, 0.4),
      wl(20.85, -0.4, 0.4, 11),
      wl(18.5, 5, 5, 0.4),
      wl(16.2, 6.8, 0.4, 3.6),
    ]),
    wl(0, -9.6, 11.6, 0.4),
    wl(0, 8.8, 33, 0.4),
    // the slab behind the pool and the pillars
    wl(0, -6.1, 5.4, 0.35, 2.5, 'slab'),
    wl(0, -3.35, 0.8, 0.8, BH, 'pil'),
    wl(0, 4.1, 0.8, 0.8, BH, 'pil'),
    ...mir([
      wl(5.2, -3.7, 0.8, 0.8, BH, 'pil'),
      wl(5.8, 4.7, 0.8, 0.8, BH, 'pil'),
      // short wall reaching toward the pool, ending in a pillar
      wl(7.35, 0.1, 3.1, 0.3),
      wl(5.6, 0.1, 0.75, 0.75, BH, 'pil'),
      // broken partition: full height, a smashed low gap you can vault, then full again
      wl(9, -1.75, 0.3, 3.1),
      wl(9, 0.83, 0.3, 2.06),
      wl(9, 2.45, 0.3, 1.2, 0.9, 'broke'),
      wl(9, 3.45, 0.3, 0.8, 2.3, 'broke'),
      // shower room
      wl(9.2, -6.35, 5.8, 0.3),
      wl(12.1, -4.5, 0.3, 3.9),
      wl(8.7, -5.45, 0.25, 1.6),
      wl(6.35, -5.85, 0.3, 1.1, 1.7, 'broke'),
      // lower washroom
      wl(12.8, 3.6, 0.3, 4.4),
      wl(10, 5.8, 5.9, 0.3),
      wl(9.5, 5.3, 0.25, 0.8),
      // washroom stalls either side of the entry
      wl(18.8, -2.35, 3.8, 0.28),
      wl(16.8, -2.35, 0.5, 0.6),
      wl(18.8, 1.75, 3.8, 0.28),
      wl(16.8, 1.75, 0.5, 0.6),
      wl(20.3, -4.6, 0.7, 0.55, 0.85, 'sink'),
      wl(20.3, 3.8, 0.6, 0.75, 0.8, 'wc'),
    ]),
  ];
  const inPool = (x, z) => Math.abs(x) < POOL && Math.abs(z + 0.2) < POOL;
  const inPit = (x, z) => Math.abs(x - 11) < 1.5 && Math.abs(z - 7.25) < 0.75;
  BATH.gh = (x, z) => (inPool(x, z) ? -0.44 : inPit(x, z) ? -0.4 : 0);
  const BATH_SP = [
    [-19, -0.3],
    [19, -0.3],
    [-14.6, 7.4, 0, -PI / 2],
    [14.4, -7.6, 0, PI / 2],
  ];
  return { solids: BATH, spawns: BATH_SP, BH, POOL, WATER, inPool, inPit };
})();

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
