// The computer players of a public match: a made-up name, how good they are, how they like to play and what they bring. Each comes from one number, so the next host can have the same ones.
import { EASY, NORMAL, outfit, type Habit, type Skill } from '../sim/bot';
import { CAMOS, FINISHES, MARKS, PATTERNS, PISTOL, PRIMARIES, SECONDARIES, withCamo, type Camo } from '../sim/weapons';
import { BOT_GEAR, STREAKS, kitOf, type EquipId, type Kit } from '../sim/kit';
import type { OperatorId } from '../art/operators';
import { rude } from './names';
import { NAMES, dress } from '../sim/cases';

export interface Mind { seed: number; name: string; op: string; kit: Kit; /** 0 is Easy, 1 is Normal */ level: number; skill: Skill; habit: Habit }
type R = () => number;
const rng = (s: number): R => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const any = <X>(a: readonly X[], r: R) => a[Math.floor(r() * a.length)], between = (a: number, b: number, r: R) => a + (b - a) * r();
/** as many in a row as it takes to look like a bell */
const bell = (r: R) => (r() + r() + r() + r() - 2) * Math.sqrt(3);

/* ---------- names ---------- */
const w = (s: string) => s.split(' ');
const FIRST = w('Aaron Abby Adam Aisha Alba Alex Amir Amy Anders Andre Anya Ariel Ben Bianca Bo Brett Bruno Caleb Cam Carla Cas Chloe Cleo Cody Cole Connor Dana Dani Darius Dean Dev Diego Drew Eli Ella Elsa Emil Emre Erin Esme Ethan Eva Felix Finn Frankie Gabe Gemma Grace Greta Gus Hana Hank Hugo Ian Ida Imani Ines Iris Isaac Ivan Jack Jade Jamal Jamie Jay Jen Jess Jo Joel Jonas Josh Juan Jules Kai Kara Kasia Kate Kenji Kit Kofi Kurt Lars Laura Lena Leo Liam Lina Logan Lou Luca Lucy Luis Maya Mia Mateo Max Meg Mika Milo Mina Mo Nadia Nate Nico Nina Noah Nora Oisin Olga Omar Oscar Owen Pablo Pia Quinn Rafa Raj Remy Rhys Rosa Rory Ruben Ruth Sam Sami Sana Seb Sean Sofia Stef Sven Tara Tariq Tess Theo Tim Toby Tom Uma Vera Wes Will Yara Yusuf Zac Zoe');
const LAST = w('abbott baker barnes becker blake bolt brandt burke cruz dalton diaz doyle ellis flynn foster frost gale garza hale hart hayes huang ito jensen keller kemp khan lane larsen lowe marsh meyer mills moss nolan novak ortiz park pike quist reed rossi rowe sato shaw silva stone tran vance vega wade walsh wolf wong york');
const HOW = w('late lazy quiet tired odd dusty rusty sleepy lucky salty cold grey slow quick lost loud broken wet dry last spare extra plain half double angry calm humble sour tiny heavy hollow crooked bent sunny foggy windy rainy stale fresh cheap second third wrong left idle spicy cosy grumpy nervous mild bitter faded burnt frozen toasted unpaid certified local midnight weekend borrowed');
const WHAT = w('toaster otter badger heron pigeon moose ferret beaver walrus lizard gecko donkey goose llama turnip pickle waffle noodle biscuit pancake potato onion radish muffin bagel pretzel gravy mustard walnut teapot kettle ladder bucket hammer shovel wrench anvil rocket tractor wagon trailer canoe anchor lantern candle magnet button pocket zipper slipper mitten sweater couch lamp window gutter chimney gravel pebble boulder canyon harbor meadow swamp glacier comet orbit static signal cable socket fuse battery ticket coupon receipt neighbor janitor plumber uncle cousin dentist tenant driver baker farmer referee');
const SMALL = w('zed ozzy juno pim tibs ruck nox bram vex quill moth fern dax jot rook flint crumb onyx brisk soot tuck zuzu yam plonk wisp hob knot snag grit dune loam bask husk');
const A = w('b br c ch d dr f fl g gr h j k kr l m n p qu r s sk sl st t th tr v vr w y z'), V = w('a e i o u ai ei oo a e i o'), Z = w('n r l x k t s m sh nd rk th lo ra ny vik zo');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), num = (r: R) => any([String(Math.floor(r() * 90) + 10), String(Math.floor(r() * 90) + 10), String(Math.floor(r() * 900) + 100), String(Math.floor(r() * 9) + 1), String(Math.floor(r() * 30) + 1979).slice(r() < 0.6 ? 2 : 0), String(Math.floor(r() * 9000) + 1000)], r);
const sound = (r: R) => { let s = any(A, r) + any(V, r) + any(Z, r); if (r() < 0.5) s += any(V, r).slice(0, 1) + (r() < 0.4 ? any(Z, r).slice(0, 1) : ''); return s; };
const STYLES: [number, (r: R) => string][] = [
  [16, (r) => any(FIRST, r)], [7, (r) => any(FIRST, r).toLowerCase()], [12, (r) => any([any(FIRST, r), any(FIRST, r).toLowerCase()], r) + (r() < 0.25 ? '_' : '') + num(r)],
  [8, (r) => any(FIRST, r)[0].toLowerCase() + (r() < 0.3 ? '.' : '') + any(LAST, r) + (r() < 0.35 ? num(r) : '')],
  [14, (r) => any(HOW, r) + any(['', '_', ' ', ''], r) + any(WHAT, r)], [8, (r) => cap(any(HOW, r)) + cap(any(WHAT, r))], [10, (r) => any([any(WHAT, r), cap(any(WHAT, r))], r) + any(['', '', '_'], r) + num(r)],
  [8, (r) => any([any(SMALL, r), any(SMALL, r).toUpperCase(), cap(any(SMALL, r))], r) + (r() < 0.4 ? num(r) : '')], [12, (r) => { const s = sound(r); return r() < 0.5 ? s : cap(s); }], [5, (r) => sound(r) + num(r)], [4, (r) => any(['the', 'not', 'just', 'its', 'mr', 'ok'], r) + any(['_', '', ' '], r) + any(r() < 0.5 ? WHAT : FIRST, r).toLowerCase()], [3, (r) => { const s = any(SMALL, r); return any([`_${s}_`, `${s}--`, `x${s}`, s + s.at(-1)!.repeat(2)], r); }],
];
/** nothing that is somebody's: makers, teams, famous people and other games' characters that chance could spell */
const TAKEN = /sony|nike|halo|mario|luigi|zelda|faze|optic|pepsi|tesla|apple|adidas|xbox|nintend|ninja|shroud|doom|apex|kratos|sonic|gucci|ikea|lego|obama|trump|putin|biden|musk|drake|messi|ronaldo|fortnite|valorant|roblox|steam|twitch|google|zoomer|disney|marvel|joker|batman|yoda|rolex|visa|kfc|noob|\bbots?\b|admin|staff|gear|1488|88$|69|420/i;
/** A name nobody in this room has or had. `used` holds them in lower case */
export function callsign(used: ReadonlySet<string>, r: R = Math.random): string {
  const all = STYLES.reduce((n, [k]) => n + k, 0);
  for (let i = 0; i < 400; i++) { let k = r() * all; const make = STYLES.find(([n]) => (k -= n) < 0)?.[1] ?? STYLES[0][1], s = make(r); if (s.length > 2 && s.length <= 14 && !used.has(s.toLowerCase()) && !rude(s) && !TAKEN.test(s)) return s; }
  let s = ''; do s = cap(sound(r)) + Math.floor(r() * 1e4); while (used.has(s.toLowerCase()) || rude(s)); return s;
}

/* ---------- who they are ---------- */
const OPS: OperatorId[] = ['vesper', 'bulwark', 'static', 'undertow', 'cinder', 'wren'];
/** a bit under Easy to a bit over Normal, and most of them around Normal */
export const LEVELS = { low: -0.15, high: 1.3, mid: 1.02, spread: 0.36 } as const;
const mix = (a: number, b: number, k: number) => Math.max(Math.min(a, b) * 0.6, a + (b - a) * k), pair = (a: [number, number], b: [number, number], k: number): [number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
export function skillAt(k: number, r: R = () => 0.5): Skill {
  const E = EASY, N = NORMAL, off = () => 0.88 + r() * 0.24, quick = off(), steady = off();
  return { react: pair(E.react, N.react, k).map((v) => v * quick) as [number, number], aside: mix(E.aside, N.aside, k), afar: mix(E.afar, N.afar, k), view: mix(E.view, N.view, k), turn: mix(E.turn, N.turn, k) / quick, error: mix(E.error, N.error, k) * steady, settle: mix(E.settle, N.settle, k), steady: mix(E.steady, N.steady, k), cross: mix(E.cross, N.cross, k) * steady, range: mix(E.range, N.range, k), hold: mix(E.hold, N.hold, k), burst: pair(E.burst, N.burst, k), rest: pair(E.rest, N.rest, k), chain: null };
}
/** what somebody likes to shoot, by kind, and how often */
const KINDS: [string, number][] = [['Assault rifle', 42], ['SMG', 27], ['LMG', 13], ['Shotgun', 9], ['Sniper', 9]];
const paint = (r: R): Camo | null => { const k = r(); return k < 0.38 ? null : k < 0.86 ? any(MARKS, r)[0] : k < 0.95 ? any(CAMOS, r)[0] : ((any(PATTERNS, r)[0] + any(FINISHES, r)[0]) as Camo); };
export function mindOf(seed: number, name = ''): Mind {
  const r = rng(seed), level = Math.max(LEVELS.low, Math.min(LEVELS.high, LEVELS.mid + bell(r) * LEVELS.spread)), skill = skillAt(level, r), /** 0 sits and waits, 1 runs at everything */ rush = Math.max(0, Math.min(1, 0.52 + bell(r) * 0.27)), lively = r();
  if (level > 0.35 && r() < 0.8) { const often = between(0.7, 2.6, r); skill.chain = [2.5 * often, 7 * often]; }
  let k = r() * 100; const kind = KINDS.find(([c, n]) => (k -= n + (c === 'SMG' || c === 'Shotgun' ? (rush - 0.5) * 16 : c === 'Sniper' || c === 'LMG' ? (0.5 - rush) * 12 : 0)) < 0)?.[0] ?? 'Assault rifle', gun = any(PRIMARIES.filter((g) => g.category === kind), r), side = r() < 0.3 ? SECONDARIES[1] : PISTOL, camo = paint(r);
  const kit = outfit(kitOf([camo ? withCamo(gun, camo) : gun, camo && r() < 0.3 ? withCamo(side, camo) : side], any<EquipId>(['frag', 'frag', 'frag', 'flash', 'flash', 'thermite', 'smoke'], r), [], any(BOT_GEAR, r), [any(STREAKS.slice(0, 5), r), any(STREAKS.slice(5, 11), r), any(STREAKS.slice(11, 16), r)].map((s) => s.id)), level > 0.5 ? 'normal' : 'easy', r);
  return { seed, name, op: any(OPS, r), kit, level, skill, habit: { jog: between(0.35, 0.02, r) * (1.3 - rush), camp: (1 - rush) * between(0.25, 0.6, r), stay: [1.5, between(3, 10, r)], push: (rush - 0.5) * 1.5, hop: lively * lively * 0.3, duck: r() < 0.4 ? r() * 0.3 : 0.03, wait: [0.1, between(0.4, 2.2, r)] } };
}
/** what they wear from GEAR Cases, the way real players would: about half a skin, mostly plain ones, and a few a name colour. Their own dice, so nothing else about them changes */
export const looksOf = (m: Mind) => { const r = rng(m.seed ^ 0x5bd1e995), skin = r() < 0.5 ? 1 + Math.floor(r() ** 1.6 * 5) : 0, name = r() < 0.17 ? any(NAMES, r)[0] : ''; return dress(m.op, skin, name); };
export const newMind = (used: Set<string>): Mind => { const name = callsign(used); used.add(name.toLowerCase()); return mindOf(Math.floor(Math.random() * 2 ** 31), name); };

/** Which of them go on side 0, so that both sides come to about the same. `open` is how many places each side has, `people` how many of its own are people, who count as average */
export function split(minds: Mind[], open: [number, number], people: [number, number] = [0, 0], random: R = Math.random): Mind[][] {
  let best: Mind[][] = [[], []], least = Infinity; for (let m = 0; m < 1 << minds.length; m++) { const a = minds.filter((_, i) => m & (1 << i)); if (a.length !== Math.min(open[0], minds.length)) continue; const b = minds.filter((x) => !a.includes(x)), sum = (l: Mind[]) => l.reduce((n, x) => n + x.level, 0), off = Math.abs(sum(a) + people[0] * LEVELS.mid - sum(b) - people[1] * LEVELS.mid) + random() * 0.15; if (off < least) { least = off; best = [a, b]; } } return best;
}

/** The rank they show, as prestige × 100 + level: about a third never prestiged, and the better ones have played longer. Their own dice, so nothing else about them changes */
export const rankOf = (m: Mind) => { const r = rng(m.seed ^ 0x2c1b3c6d), up = Math.max(0, Math.min(1, (m.level - LEVELS.low) / (LEVELS.high - LEVELS.low))), p = r() < 0.42 - up * 0.18 ? 0 : Math.min(10, 1 + Math.floor(r() ** (1.9 - up * 0.8) * 10)); return p * 100 + 1 + Math.floor((p ? r() : r() ** 0.75) * 30); };
