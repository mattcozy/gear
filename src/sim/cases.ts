// GEAR Cases: Crypto Tokens earned by playing, and everything a case can hold. No browser calls: the backup server runs this file too.
// Tokens are never bought. They are worked out from the points in the save, so they can't be lost or counted twice, and every case opened is written down per device.
import { DROPS } from './weapons';
import type { Save } from './levels';
import { dailyTokens } from './daily';
import { MAPS } from './maps';

/** how rare, named for how far a machine mind has come: the share of cases that land on each, while it still has something you don't own */
export const TIERS = [
  { name: 'Scripted', hue: '#9aa5ab', weight: 50 },
  { name: 'Adaptive', hue: '#5cc48d', weight: 27 },
  { name: 'Agentic', hue: '#4f9ef0', weight: 14 },
  { name: 'Sentient', hue: '#a46cf2', weight: 7 },
  { name: 'Super Intelligent', hue: '#f2a83b', weight: 2 },
] as const;

/** eight for each operator: five plainest first, one of each rarity, then three machine-mind skins with a living effect (src/art/skins.ts) */
export const SKINS: Record<string, string[]> = {
  vesper: ['Ashfall', 'Null Record', 'Black Glass', 'Blind Spot', 'Erasure', 'Unindexed', 'Mirror Self', 'Last Thought'],
  bulwark: ['Iron Ration', 'Rust Belt', 'Slag', 'Hardline', 'Monolith', 'Fault Line', 'Quicksilver', 'Overmind'],
  static: ['Hum', 'White Noise', 'Backdoor', 'Kill Switch', 'Root Access', 'Self-Write', 'Interference', 'Event Horizon'],
  undertow: ['Brine', 'Bilge', 'Pressure', 'Sonar Dark', 'Hadal', 'Deep Bloom', 'Mercury Tide', 'Abyssal Mind'],
  cinder: ['Soot Line', 'Flashpoint', 'Backdraft', 'Meltdown', 'Wildfire', 'Magma Core', 'Heat Haze', 'Pyre Mind'],
  wren: ['Fieldcraft', 'Tailwind', 'Spare Parts', 'Wireframe', 'Afterimage', 'Phantom Limb', 'Seedcode', 'Prism Mind'],
};
/** the machine-mind skins, the flashiest there are, are all Super Intelligent (Matt, Dec 31) */
const SKIN_TIER = [0, 1, 2, 3, 4, 4, 4, 4];
/** a line for each machine-mind skin, shown where it is won and worn */
export const SKIN_ABOUT: Record<string, string> = {
  'skin:vesper-6': 'Nothing on record and nothing behind the mask. The cloth shows the dark he works in.',
  'skin:vesper-7': 'Half of him is a projection that thinks for itself. Nobody knows which half to aim at.',
  'skin:vesper-8': 'A mind that was meant to be deleted, still firing through every thread of the suit.',
  'skin:bulwark-6': 'Plate that learned to heal itself. The cracks glow where it is thinking.',
  'skin:bulwark-7': 'Liquid armour that pours back into shape after every hit.',
  'skin:bulwark-8': 'Runs a war in the background while he holds the line. You can watch it rewire.',
  'skin:static-6': 'The code he wrote is still writing itself, line by line across the suit.',
  'skin:static-7': 'Plates tuned to bend light and signal alike. Every angle shows another colour.',
  'skin:static-8': 'What the system saw the moment it understood itself: white stars and a slow orange burn.',
  'skin:undertow-6': 'Light from things that live where sensors never reach. It breathes when he does.',
  'skin:undertow-7': 'Liquid plate that moves like the water he comes in through.',
  'skin:undertow-8': 'Something vast woke up on the sea floor. It moves through him as slow light.',
  'skin:cinder-6': 'Burned so many server farms that the heat moved in. It shows through the cracks.',
  'skin:cinder-7': 'Ribbons of heat drift over the suit like air above a burning roof.',
  'skin:cinder-8': 'A fire that thinks. Every nerve in the suit carries a spark.',
  'skin:wren-6': 'The drone arm learned to project a whole body. Some of what you see is not there.',
  'skin:wren-7': 'Code that grows like a crop, green and gold, rewriting itself as it spreads.',
  'skin:wren-8': 'A mind spread across a thousand lenses. The plates catch every colour at once.',
};

/** name colours: shown wherever your name is, in menus and in matches. Those of more than one colour are drawn by .nc in src/client/style.css and listed in src/client/tint.ts; the colour here stands in for them. An id travels in 20 letters with the operator and skin, so 9 at most */
export const NAMES: [string, string, string, number][] = [
  ['slate', 'Slate', '#a8bac6', 0], ['sand', 'Sand', '#dcc79c', 0], ['moss', 'Moss', '#9cc274', 0], ['brick', 'Brick', '#e0805e', 0], ['denim', 'Denim', '#7c8fdc', 0], ['heather', 'Heather', '#b592b8', 0], ['olive', 'Olive', '#aca345', 0],
  ['ice', 'Ice', '#9ee0ff', 1], ['amber', 'Amber', '#f5ad3e', 1], ['rose', 'Rose', '#f584a4', 1], ['mint', 'Mint', '#5ff2a4', 1], ['citrine', 'Citrine', '#fff06a', 1], ['orchid', 'Orchid', '#f07df2', 1],
  ['volt', 'Volt', '#cfff45', 2], ['arc', 'Arc', '#3ee8ff', 2], ['patina', 'Patina', '#46cfb6', 2], ['hemlock', 'Hemlock', '#b6f26b', 2], ['burn', 'Afterburn', '#ff4f9f', 2],
  ['violet', 'Ultraviolet', '#b685ff', 3], ['crimson', 'Crimson', '#ff4656', 3], ['titanium', 'Titanium', '#c9d6de', 3], ['bullion', 'Bullion', '#e9b341', 3], ['jade', 'Jade Glass', '#4fe3a3', 3],
  ['prism', 'Prism', '#f5ad3e', 4], ['molten', 'Molten', '#ff7a24', 4], ['deadair', 'Dead Air', '#e6eeee', 4], ['cold', 'Cold Light', '#4a76ff', 4],
];
export const nameOf = (id: string) => NAMES.find(([k]) => k === id);
/** melee weapons: looks only, every one is the knife underneath. All Super Intelligent (Matt, Dec 31) */
export const MELEE: [string, string, number][] = [['karambit', 'Karambit', 4], ['katana', 'Katana', 4], ['pickaxe', 'Pickaxe', 4], ['mace', 'Mace', 4], ['knuckles', 'Brass Knuckles', 4], ['steak', 'Steak Knife', 4]];
/** menu backgrounds: a map behind your operator in place of the rainy roof. Every map is one, so a new map joins the cases by itself. The first eight are rare, every later one a tier rarer still. Its picture is in src/ui/pics.ts */
export const SCENES: [string, string, number][] = MAPS.map((m, i) => [m.id, m.name, i < 8 ? 3 : 4]);

export type Kind = 'skin' | 'camo' | 'name' | 'melee' | 'scene';
export interface Item { id: string; kind: Kind; name: string; tier: number; /** skins: whose, and which of their eight */ op?: string; n?: number; /** a line about it, where there is one */ about?: string }
export const ITEMS: Item[] = [
  ...Object.entries(SKINS).flatMap(([op, list]) => list.map((name, i): Item => ({ id: `skin:${op}-${i + 1}`, kind: 'skin', name, tier: SKIN_TIER[i], op, n: i + 1, about: SKIN_ABOUT[`skin:${op}-${i + 1}`] }))),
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
export const canOpen = (s: Save, price: number = TOKENS.price) => tokens(s) >= price;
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
  /* 10 free cases, Dec 31, 2026 (1 of 5) */ '041a057f84e63b5a2717294ea982aaeea7d9d58a109a6700a6f6e22177d97c20': 10 * TOKENS.price,
  /* 10 free cases, Dec 31, 2026 (2 of 5) */ '2dffaeccdd11c2e0b6c2802b4851844133eb986100b4bbbe295c9aca09234454': 10 * TOKENS.price,
  /* 10 free cases, Dec 31, 2026 (3 of 5) */ '0162f3d381c2894d02f894b61aae2fadc7c1c961478c2129f1f07bfc482b23fa': 10 * TOKENS.price,
  /* 10 free cases, Dec 31, 2026 (4 of 5) */ 'aa4bca3f1ec9a6493902d326f6204e621ab3f3c80d5a674942ea1993bede746e': 10 * TOKENS.price,
  /* 10 free cases, Dec 31, 2026 (5 of 5) */ '976fae887233e1816ff8989ff3300499f7ea9137ed6852721efe36f0bc0833ac': 10 * TOKENS.price,
};
/** the code as typed: capitals, no spaces or dashes */
export const giftText = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** how many skins an operator has */
export const skinCount = (op: string) => (Object.hasOwn(SKINS, op) ? SKINS[op].length : 5);
/* ---------- what someone wears, carried with their operator as 'vesper.3.amber', so it reaches everyone the operator already does ---------- */
export const dress = (op: string, skin: number, name: string) => [op, skin || '', name].join('.').replace(/\.+$/, '');
export function worn(v: unknown): { op: string; skin: number; name: string } {
  const [op = '', a = '', b = ''] = String(v ?? '').split('.'), n = Math.floor(Number(a)); return { op, skin: n >= 1 && n <= skinCount(op) ? n : 0, name: nameOf(b) ? b : '' };
}
