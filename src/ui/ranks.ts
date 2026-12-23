// Rank plates and prestige rings, drawn from code. Plate shape and metal tell the tier, cut slots tell the step.
export const RANKS = ['Stray', 'Scrapper', 'Lookout', 'Courier', 'Fixer', 'Lineman', 'Rigger', 'Splicer', 'Tracer', 'Breaker', 'Prowler', 'Crowbar', 'Wrecker', 'Nightshift', 'Blackwire', 'Latchkey', 'Deadbolt', 'Hardline', 'Tripwire', 'Faultline', 'Cutout', 'Blindspot', 'Cold Trail', 'No Signal', 'Zero Trace', 'Counterweight', 'Kill Switch', 'Mainspring', 'Keystone', 'Last Human'];
export const PRESTIGES = ['Rebuilt', 'Rewired', 'Tempered', 'Hardened', 'Unlisted', 'Untethered', 'Overclocked', 'Blacked Out', 'Unbroken', 'Ungoverned'];

type Poly = number[][];
const INK = '#14181a', OFF = '#3b4244', SLANT = 0.7, HOT = '#ffc24a';
const STEEL = ['#d3d8db', '#8d969c'], BRONZE = ['#d08f45', '#8a531d'], AMBER = ['#f0bb45', '#b07c17'], ORANGE = ['#ff7a4d', '#c23c16'];
const f = (n: number) => +n.toFixed(1), path = (p: Poly) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'z', mirror = (p: Poly) => p.map(([x, y]) => [100 - x, y]).reverse();
const hex = (w: number, h: number, s: number): Poly => [[50, 50 - h], [50 + w, 50 - s], [50 + w, 50 + s], [50, 50 + h], [50 - w, 50 + s], [50 - w, 50 - s]];

// keep the side of a line where x*a + y*b <= d
const cut = (p: Poly, a: number, b: number, d: number) => p.flatMap((q, i) => {
  const r = p[(i + 1) % p.length], u = q[0] * a + q[1] * b - d, v = r[0] * a + r[1] * b - d, k = u / (u - v), out = u <= 0 ? [q] : [];
  return u < 0 !== v < 0 && u !== v ? [...out, [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]] : out;
});
// a clockwise shape shrunk evenly by n
const inset = (p: Poly, n: number) => p.reduce((s, q, i) => {
  const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]), a = (r[1] - q[1]) / l, b = (q[0] - r[0]) / l;
  return cut(s, a, b, q[0] * a + q[1] * b - n);
}, p);

// body, rim, metal, slabs on the left (mirrored on the right), a peak, holes punched through the rim
type Tier = { body: Poly; rim: number; metal: string[]; slabs?: Poly[]; peak?: Poly; holes?: string; top?: number };
const PEAK = [[50, 0], [64, 15.500], [50, 12], [36, 15.500]], INNER = [[20, 26], [11, 32], [11, 68], [20, 74]], OUTER = [[8, 36], [0, 42], [0, 58], [8, 64]];
const TIERS: Tier[] = [
  // a bent tag with a chain hole
  { body: [[37, 10], [65, 10], [77, 22], [77, 89], [38, 89], [23, 74], [23, 20]], rim: 6, top: 32, metal: ['#98a1a6', '#626b70'], holes: 'M50 15.500a5 5 0 1 0 .1 0z' },
  // cut corners, notched where it clamps on
  { body: [[34, 10], [66, 10], [82, 26], [82, 74], [66, 90], [34, 90], [18, 74], [18, 26]], rim: 7, metal: ['#c3cace', '#7d878d'], holes: 'M16 43l6 3v8l-6 3zM84 43l-6 3v8l6 3z' },
  { body: hex(34, 47, 28), rim: 7, metal: ['#f2f5f6', '#a3adb2'] },
  { body: hex(29, 45, 28), rim: 6.500, metal: BRONZE, slabs: [[[18, 27], [6, 36], [6, 64], [18, 73]]] },
  { body: hex(27, 43, 27), rim: 6, metal: AMBER, slabs: [INNER, OUTER], peak: PEAK },
  { body: hex(26, 38, 23), rim: 5.500, metal: ORANGE, slabs: [[[21, 30], [12, 35], [12, 65], [21, 70]], [[9, 37], [0, 42], [0, 58], [9, 63]], [[11, 69], [40, 85.700], [40, 97], [11, 80]], [[11, 31], [34, 17.700], [34, 6.500], [11, 20]]], peak: [[50, 0], [62, 19], [50, 12], [38, 19]] },
];
const fill = (d: string, c: string) => d && `<path d="${d}" fill="${c}"/>`;
let id = 0;
const metal = (c: string[], d: string, u = `rk${id++}`) => d && `<linearGradient id="${u}" gradientUnits="userSpaceOnUse" x2="100" y2="100"><stop offset=".5" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/></linearGradient><path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="${d}" fill="url(#${u})"/>`;

function plate(level: number) {
  const l = Math.min(30, Math.max(1, Math.round(level) || 1)), t = TIERS[Math.floor((l - 1) / 5)], step = (l - 1) % 5;
  const slabs = t.slabs ?? [], face = cut(inset(t.body, t.rim), 0, -1, -(t.top ?? 0)), lip = inset(face, 2.500);
  const a = Math.sin(SLANT), b = Math.cos(SLANT), ds = face.map(([x, y]) => x * a + y * b), lo = Math.min(...ds) + 10, hi = Math.max(...ds) - 7, gap = (hi - lo) / 5;
  const band = (i: number, w: number) => { const c = hi - gap * (i + 0.5); return path(cut(cut(lip, a, b, c + w), -a, -b, w - c)); };
  let on = '', off = '';
  for (let i = 0; i < 5; i++) if (i <= step) on += band(i, gap * 0.31); else off += band(i, 1.1);
  return metal(t.metal, [t.body, ...(t.peak ? [t.peak] : []), ...slabs, ...slabs.map(mirror)].map(path).join('')) + `<path d="${path(face)}${t.holes ?? ''}" fill="${INK}"/>` + fill(off, OFF) + fill(on, l > 25 ? '#fff3e2' : l > 20 ? '#ffe3a3' : HOT);
}
const svg = (s: string) => `<svg class="rk" viewBox="-3 -3 106 106" aria-hidden="true">${s}</svg>`;
export const rankIcon = (level: number) => svg(plate(level));

function ring(p: number) {
  const c = p > 9 ? ORANGE : p > 6 ? AMBER : p > 3 ? BRONZE : STEEL, q = Math.PI / 5, at = (r: number, a: number) => `${f(50 + Math.sin(a) * r)} ${f(50 - Math.cos(a) * r)}`;
  let on = '', off = '';
  for (let i = 0; i < 10; i++) {
    const a = i * q, g = 0.08, d = `M${at(36, a + g)}A36 36 0 0 1 ${at(36, a + q - g)}L${at(41, a + q - g)}L${at(43, a + q * 0.76)}L${at(49, a + q * 0.7)}L${at(49, a + q * 0.3)}L${at(43, a + q * 0.24)}L${at(41, a + g)}z`;
    if (i < p) on += d; else off += d;
  }
  return { c, art: `<circle cx="50" cy="50" r="42" fill="${INK}"/>${off && `<path d="${off}" fill="${OFF}" stroke="${INK}" stroke-width="2"/>`}` + metal(c, on) };
}
const whole = (p: number) => Math.min(10, Math.max(0, Math.round(p) || 0));
export function prestigeIcon(n: number) {
  const p = whole(n), { c, art } = ring(p);
  return svg(`${art}<path d="${path(hex(24, 28, 14))}" fill="${INK}" stroke="${p ? c[0] : OFF}" stroke-width="2.500"/>${p ? `<text x="50" y="63" text-anchor="middle" font-family="Saira Condensed,sans-serif" font-weight="700" font-size="${p > 9 ? 34 : 38}" fill="#e9e6dc">${p}</text>` : ''}`);
}
// the plate locked inside its ring; before the first prestige there is no ring
export function badge(prestige: number, level: number) {
  const p = whole(prestige), k = level > 20 ? 0.63 : 0.72, o = f(50 - k * 50);
  return p ? svg(`${ring(p).art}<g transform="translate(${o} ${o}) scale(${k})">${plate(level)}</g>`) : rankIcon(level);
}
