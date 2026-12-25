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
