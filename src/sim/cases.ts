// GEAR Cases: Crypto Tokens earned by playing, and everything a case can hold. No browser calls: the backup server runs this file too.
// Tokens are never bought. They are worked out from the points in the save, so they can't be lost or counted twice, and every case opened is written down per device.
import { DROPS } from './weapons';
import type { Save } from './levels';
import { dailyTokens } from './daily';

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
/** melee weapons: looks only, every one is the knife underneath */
export const MELEE: [string, string, number][] = [['karambit', 'Karambit', 4], ['katana', 'Katana', 4], ['pickaxe', 'Pickaxe', 3], ['mace', 'Mace', 3], ['knuckles', 'Brass Knuckles', 3], ['steak', 'Steak Knife', 3]];
/** menu backgrounds: a map behind your operator in place of the rainy roof */
export const SCENES: [string, string, number][] = [['dockyard', 'Dockyard Grid', 3], ['stack', 'The Stack', 3], ['baths', 'The Baths', 3], ['store', 'Bargain Morty’s', 3], ['office', '9 to 5', 3], ['mayday', 'Mayday Raceway', 3], ['rise', 'Rise', 3], ['mujin', 'Mujin Auto-Rail', 3], ['junction', 'Junction', 4], ['lastcall', 'Last Call', 4]];

export type Kind = 'skin' | 'camo' | 'name' | 'melee' | 'scene';
export interface Item { id: string; kind: Kind; name: string; tier: number; /** skins: whose, and which of the ten */ op?: string; n?: number }
export const ITEMS: Item[] = [
  ...Object.entries(SKINS).flatMap(([op, list]) => list.map((name, i): Item => ({ id: `skin:${op}-${i + 1}`, kind: 'skin', name, tier: SKIN_TIER[i], op, n: i + 1 }))),
  ...DROPS.map(([c, name, tier]): Item => ({ id: 'camo:' + c, kind: 'camo', name, tier })),
  ...NAMES.map(([k, name, , tier]): Item => ({ id: 'name:' + k, kind: 'name', name, tier })),
  ...MELEE.map(([k, name, tier]): Item => ({ id: 'melee:' + k, kind: 'melee', name, tier })),
  ...SCENES.map(([k, name, tier]): Item => ({ id: 'scene:' + k, kind: 'scene', name, tier })),
];
export const itemOf = (id: string) => ITEMS.find((i) => i.id === id);

/* ---------- Crypto Tokens ---------- */
/** everyone starts with 2,500, then a token for every ten points scored after that, plus daily challenges and the login streak (src/sim/daily.ts), and a case for 500: about one case every two matches. A duplicate hands back 250 */
export const TOKENS = { start: 2500, points: 10, price: 500, /** handed back for a duplicate */ back: 250 } as const;
const after = (s: Save, k: string) => s.since[k] ?? { p: 0, c: 0 };
export const earnedTokens = (s: Save) => TOKENS.start + Math.floor(Object.entries(s.by).reduce((a, [k, e]) => a + Math.max(0, e.p - after(s, k).p), 0) / TOKENS.points) + Object.values(s.dupes).reduce((a, n) => a + n, 0) * TOKENS.back + Object.values(s.gifts).reduce((a, n) => a + n, 0) + dailyTokens(s.daily ?? {});
export const opened = (s: Save) => Object.values(s.cases).reduce((a, n) => a + n, 0);
const spent = (s: Save) => Object.entries(s.cases).reduce((a, [k, n]) => a + Math.max(0, n - after(s, k).c), 0) * TOKENS.price;
/** what you can spend now. Two devices opening cases while apart can only ever bring this to zero */
export const tokens = (s: Save) => Math.max(0, earnedTokens(s) - spent(s));
export const missing = (s: Save) => ITEMS.filter((i) => !s.got.includes(i.id));
export const canOpen = (s: Save) => tokens(s) >= TOKENS.price;
/** the chance of each rarity in a case */
export const odds = (_s?: Save) => { const sum = TIERS.reduce((a, t) => a + t.weight, 0); return TIERS.map((t) => t.weight / sum); };
/** what a case gives: a rarity first, then anything of that rarity, duplicates included. `a` and `b` run from 0 to 1 */
export function roll(_s: Save, a: number, b: number): Item {
  const p = odds(); let x = Math.min(0.999999, Math.max(0, a)), k = 0; while (k < p.length - 1 && x >= p[k]) { x -= p[k]; k++; }
  const pool = ITEMS.filter((i) => i.tier === k); return pool[Math.min(pool.length - 1, Math.floor(Math.max(0, b) * pool.length))];
}

/** every prestige gives two cases' worth of tokens, kept like a gift code under its own key so each prestige pays once, on any device */
export const PRESTIGE_CASES = 2;
export const prestigeGift = (n: number): [string, number] => ['ffffffff' + n.toString(16).padStart(4, '0'), PRESTIGE_CASES * TOKENS.price];
/* ---------- gift codes: only a hash of each is kept here, since anyone can read this file. Each works once per save ---------- */
export const GIFTS: Record<string, number> = {
  /* Matt's test code, Dec 29, 2026 */ '1a9153a8b087b1c894f15722ae31cc8a28af6bf2133c274d6d29904c1f91eb8f': 5000,
};
/** the code as typed: capitals, no spaces or dashes */
export const giftText = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ---------- what someone wears, carried with their operator as 'vesper.3.amber', so it reaches everyone the operator already does ---------- */
export const dress = (op: string, skin: number, name: string) => [op, skin || '', name].join('.').replace(/\.+$/, '');
export function worn(v: unknown): { op: string; skin: number; name: string } {
  const [op = '', a = '', b = ''] = String(v ?? '').split('.'), n = Math.floor(Number(a)); return { op, skin: n >= 1 && n <= 5 ? n : 0, name: nameOf(b) ? b : '' };
}
