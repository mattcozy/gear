// GEAR Cases: Crypto Tokens earned by playing, and everything a case can hold. No browser calls: the backup server runs this file too.
// Tokens are never bought. They are worked out from the points in the save, so they can't be lost or counted twice, and every case opened is written down per device.
import { DROPS } from './weapons';
import { total, type Save } from './levels';

/** how rare, named for how far a machine mind has come: the share of cases that land on each, while it still has something you don't own */
export const TIERS = [
  { name: 'Scripted', hue: '#9aa5ab', weight: 50 },
  { name: 'Adaptive', hue: '#5cc48d', weight: 27 },
  { name: 'Agentic', hue: '#4f9ef0', weight: 14 },
  { name: 'Sentient', hue: '#a46cf2', weight: 7 },
  { name: 'Super Intelligent', hue: '#f2a83b', weight: 2 },
] as const;

/** five for each operator, one of each rarity, plainest first */
export const SKINS: Record<string, string[]> = {
  vesper: ['Ashfall', 'Null Record', 'Black Glass', 'Blind Spot', 'Erasure'],
  bulwark: ['Iron Ration', 'Rust Belt', 'Slag', 'Hardline', 'Monolith'],
  static: ['Hum', 'White Noise', 'Backdoor', 'Kill Switch', 'Root Access'],
  undertow: ['Brine', 'Bilge', 'Pressure', 'Sonar Dark', 'Hadal'],
  cinder: ['Soot Line', 'Flashpoint', 'Backdraft', 'Meltdown', 'Wildfire'],
  wren: ['Fieldcraft', 'Tailwind', 'Spare Parts', 'Wireframe', 'Afterimage'],
};
const SKIN_TIER = [0, 1, 2, 3, 4];

/** name colours: shown wherever your name is, in menus and in matches */
export const NAMES: [string, string, string, number][] = [
  ['slate', 'Slate', '#a8bac6', 0], ['sand', 'Sand', '#dcc79c', 0], ['moss', 'Moss', '#9cc274', 0], ['brick', 'Brick', '#e0805e', 0],
  ['ice', 'Ice', '#9ee0ff', 1], ['amber', 'Amber', '#f5ad3e', 1], ['rose', 'Rose', '#f584a4', 1],
  ['volt', 'Volt', '#cfff45', 2], ['arc', 'Arc', '#3ee8ff', 2],
  ['violet', 'Ultraviolet', '#b685ff', 3], ['crimson', 'Crimson', '#ff4656', 3],
  ['prism', 'Prism', '#f5ad3e', 4],
];
export const nameOf = (id: string) => NAMES.find(([k]) => k === id);

export type Kind = 'skin' | 'camo' | 'name';
export interface Item { id: string; kind: Kind; name: string; tier: number; /** skins: whose, and which of the ten */ op?: string; n?: number }
export const ITEMS: Item[] = [
  ...Object.entries(SKINS).flatMap(([op, list]) => list.map((name, i): Item => ({ id: `skin:${op}-${i + 1}`, kind: 'skin', name, tier: SKIN_TIER[i], op, n: i + 1 }))),
  ...DROPS.map(([c, name, tier]): Item => ({ id: 'camo:' + c, kind: 'camo', name, tier })),
  ...NAMES.map(([k, name, , tier]): Item => ({ id: 'name:' + k, kind: 'name', name, tier })),
];
export const itemOf = (id: string) => ITEMS.find((i) => i.id === id);

/* ---------- Crypto Tokens ---------- */
/** a token for every ten points, and a case for 500: about one case every two matches */
export const TOKENS = { points: 10, price: 500 } as const;
export const earnedTokens = (s: Save) => Math.floor(total(s) / TOKENS.points);
export const opened = (s: Save) => Object.values(s.cases).reduce((a, n) => a + n, 0);
/** what you can spend now. Two devices opening cases while apart can only ever bring this to zero */
export const tokens = (s: Save) => Math.max(0, earnedTokens(s) - opened(s) * TOKENS.price);
export const missing = (s: Save) => ITEMS.filter((i) => !s.got.includes(i.id));
export const canOpen = (s: Save) => tokens(s) >= TOKENS.price && missing(s).length > 0;
/** the chance of each rarity in the next case. One you already have everything of drops out */
export const odds = (s: Save) => { const left = missing(s), w: number[] = TIERS.map((t, i) => (left.some((x) => x.tier === i) ? t.weight : 0)), sum = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / sum); };
/** what a case gives: a rarity first, then something of that rarity you don't have yet, so no case is ever a repeat. `a` and `b` run from 0 to 1 */
export function roll(s: Save, a: number, b: number): Item | null {
  const left = missing(s); if (!left.length) return null; const p = odds(s); let x = Math.min(0.999999, Math.max(0, a)), k = 0;
  while (k < p.length - 1 && (x >= p[k] || !p[k])) { x -= p[k]; k++; }
  const pool = left.filter((i) => i.tier === k), from = pool.length ? pool : left; return from[Math.min(from.length - 1, Math.floor(Math.max(0, b) * from.length))];
}

/* ---------- what someone wears, carried with their operator as 'vesper.3.amber', so it reaches everyone the operator already does ---------- */
export const dress = (op: string, skin: number, name: string) => [op, skin || '', name].join('.').replace(/\.+$/, '');
export function worn(v: unknown): { op: string; skin: number; name: string } {
  const [op = '', a = '', b = ''] = String(v ?? '').split('.'), n = Math.floor(Number(a)); return { op, skin: n >= 1 && n <= 5 ? n : 0, name: nameOf(b) ? b : '' };
}
