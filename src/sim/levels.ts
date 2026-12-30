// Levels, prestige, what they unlock, and the save that holds it all. No browser calls: the backup server runs this file too.
import { partsFor, type PartId } from './parts';
import { newer, type Day } from './daily';
import { CAMOS, MARKS, PATTERNS, PRIMARIES, RARES, SECONDARIES, WEAPONS, isDrop, type Camo } from './weapons';

/* ---------- the curve: about an hour from 1 to 30 for an average player ---------- */
export const TOP = 30, MOST = 10;
/** points from one level to the next. Never more than two ordinary matches for a beginner */
export const need = (level: number) => Math.min(2200, 800 + 100 * (level - 1));
const START = Array.from({ length: TOP }, (_, i) => Array.from({ length: i }, (_, k) => need(k + 1)).reduce((a, b) => a + b, 0));
export const CLIMB = START[TOP - 1];
export const PAY = { minute: 200, win: 300, easy: 0.75 } as const;

/** what a match hands over. Points already include kills and medals. Standing still pays nothing, even on the winning side */
export interface Summary { points: number; /** minutes played in which you hit someone, part minutes allowed */ minutesWithAHit: number; won: boolean; gunKills?: Record<string, number> }
export const worth = (s: Summary, easy = false) => Math.max(0, Math.round((s.points + s.minutesWithAHit * PAY.minute + (s.won && s.minutesWithAHit > 0 ? PAY.win : 0)) * (easy ? PAY.easy : 1))) || 0;
/** a record from before levels existed */
export const recordWorth = (r: { kills: number; matches: number }) => r.kills * 100 + r.matches * 500;

/* ---------- the save. Only facts: level and unlocks are always worked out from the points ---------- */
export const VERSION = 7;
export interface Entry { p: number; g: Record<string, number> }
export interface Save { v: number; seq: number; /** one entry per device. Each device only ever adds to its own, so merging can't lose or double anything */ by: Record<string, Entry>; prestige: number; /** 'gun:camo' */ picks: string[]; /** camos already on a loadout before levels existed */ kept: string[];
  /** GEAR Cases opened, one count per device like `by`, so two devices opening at once never undo each other */ cases: Record<string, number>; /** what came out of them: 'skin:vesper-3', 'camo:ember', 'name:amber' */ got: string[];
  /** where each device stood when Crypto Tokens were reset to a fresh start: points scored and cases opened before then don't count for tokens */ since: Record<string, { p: number; c: number }>; /** duplicates out of a case, per device: each hands back some tokens */ dupes: Record<string, number>; /** gift codes used, by the first characters of their hash, and the tokens each gave */ gifts: Record<string, number>;
  /** daily challenges and the login streak, one entry per device like `by` */ daily: Record<string, Day>;
  /** all the points there were when the latest prestige happened: the climb starts again from here, so points past level 30 don't carry over */ restart: number }
export const blank = (): Save => ({ v: VERSION, seq: 0, by: {}, prestige: 0, picks: [], kept: [], cases: {}, got: [], since: {}, dupes: {}, gifts: {}, daily: {}, restart: 0 });
export const total = (s: Save) => Object.values(s.by).reduce((a, e) => a + e.p, 0);

const whole = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(most, Math.floor(v)) : 0);
const obj = (v: unknown) => (typeof v === 'object' && v && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const pairs = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && /^[a-z0-9]{1,16}:[a-z0-9-]{1,20}$/.test(x)))].sort().slice(0, 600) : []);
const things = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && /^(skin|camo|name|melee|scene):[a-z0-9-]{1,24}$/.test(x)))].sort().slice(0, 1000) : []);
/** the token reset: every device's points and cases as they are now */
export const cutoff = (s: { by?: Record<string, { p?: unknown }>; cases?: Record<string, unknown> }) => { const out: Record<string, { p: number; c: number }> = {}; for (const k of new Set([...Object.keys(obj(s.by)), ...Object.keys(obj(s.cases))])) out[k] = { p: whole(obj(obj(s.by)[k]).p, 1e9), c: whole(obj(s.cases)[k], 1e7) }; return out; };
/** keep what makes sense, drop the rest. A save from before the token reset gets its starting line drawn now */
export function clean(raw: unknown): Save {
  const r = obj(raw), s = blank(); s.seq = whole(r.seq, 1e12);
  for (const [k, v] of Object.entries(obj(r.by)).slice(0, 50)) { if (!/^[a-z0-9-]{4,24}$/.test(k)) continue; const e = obj(v), g: Record<string, number> = {}; for (const [w, n] of Object.entries(obj(e.g)).slice(0, 60)) if (/^[a-z0-9]{1,16}$/.test(w) && whole(n, 1e9)) g[w] = whole(n, 1e9); s.by[k] = { p: whole(e.p, 1e9), g }; }
  s.picks = pairs(r.picks); s.kept = pairs(r.kept); s.got = things(r.got); for (const [k, n] of Object.entries(obj(r.cases)).slice(0, 50)) if (/^[a-z0-9-]{4,24}$/.test(k) && whole(n, 1e7)) s.cases[k] = whole(n, 1e7);
  if (typeof r.v === 'number' && r.v >= 3) { for (const [k, v] of Object.entries(obj(r.since)).slice(0, 60)) if (/^[a-z0-9-]{4,24}$/.test(k)) s.since[k] = { p: whole(obj(v).p, 1e9), c: whole(obj(v).c, 1e7) }; for (const [k, n] of Object.entries(obj(r.dupes)).slice(0, 50)) if (/^[a-z0-9-]{4,24}$/.test(k) && whole(n, 1e7)) s.dupes[k] = whole(n, 1e7); for (const [k, n] of Object.entries(obj(r.gifts)).slice(0, 50)) if (/^[a-f0-9]{8,16}$/.test(k) && whole(n, 1e6)) s.gifts[k] = whole(n, 1e6); if (r.v >= 6) for (const [k, v] of Object.entries(obj(r.daily)).slice(0, 50)) { if (!/^[a-z0-9-]{4,24}$/.test(k)) continue; const e = obj(v), p = Array.isArray(e.p) ? e.p : []; s.daily[k] = { t: whole(e.t, 1e9), d: whole(e.d, 1e6), s: whole(e.s, 1e5), m: whole(e.m, 15), p: [0, 1, 2].map((i) => whole(p[i], 1e7)) }; } } else s.since = cutoff(s); s.prestige = Math.min(whole(r.prestige, MOST), Math.floor(total(s) / CLIMB)); s.restart = s.prestige ? Math.min(whole(r.restart, 1e10), total(s)) : 0; return s;
}
/** two starting lines for the same device: the later one, since the earlier came from a copy that hadn't caught up */
const later = (a: Save['since'] = {}, b: Save['since'] = {}) => { const out: Save['since'] = {}; for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = { p: Math.max(a[k]?.p ?? 0, b[k]?.p ?? 0), c: Math.max(a[k]?.c ?? 0, b[k]?.c ?? 0) }; return out; };
const most = (a: Record<string, number> = {}, b: Record<string, number> = {}) => { const out: Record<string, number> = {}; for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = Math.max(a[k] ?? 0, b[k] ?? 0); return out; };
const days = (a: Record<string, Day> = {}, b: Record<string, Day> = {}) => { const out: Record<string, Day> = {}; for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = newer(a[k], b[k])!; return out; };
/** both saves, nothing lost. The order never matters and doing it twice changes nothing */
export function merge(a: Save, b: Save): Save {
  const by: Record<string, Entry> = {};
  for (const k of [...new Set([...Object.keys(a.by), ...Object.keys(b.by)])].sort()) { const x = a.by[k], y = b.by[k], g: Record<string, number> = { ...x?.g }; for (const [w, n] of Object.entries(y?.g ?? {})) g[w] = Math.max(g[w] ?? 0, n); by[k] = { p: Math.max(x?.p ?? 0, y?.p ?? 0), g }; }
  const cases = most(a.cases, b.cases);
  return { v: VERSION, seq: Math.max(a.seq, b.seq), by, prestige: Math.max(a.prestige, b.prestige), picks: pairs([...a.picks, ...b.picks]), kept: pairs([...a.kept, ...b.kept]), cases, got: things([...(a.got ?? []), ...(b.got ?? [])]), since: later(a.since, b.since), dupes: most(a.dupes, b.dupes), gifts: most(a.gifts, b.gifts), daily: days(a.daily, b.daily), restart: Math.max(a.restart ?? 0, b.restart ?? 0) };
}

/** STEPS[n] turns a version n save into version n + 1. Never edit an old step: add a new one, and a sample save to test/saves.json */
export const STEPS: Record<number, (s: any) => any> = {
  /* GEAR Cases: nothing opened yet */
  1: (s) => ({ ...s, cases: {}, got: [] }),
  /* Crypto Tokens start again from 2,500: what was played before this counts for levels, not tokens */
  2: (s) => ({ ...s, since: cutoff(s), dupes: {} }),
  /* melee weapons and menu backgrounds can come out of cases: nothing to change, but older versions must not tidy them away */
  3: (s) => s,
  /* gift codes */
  4: (s) => ({ ...s, gifts: {} }),
  /* daily challenges and the login streak */
  5: (s) => ({ ...s, daily: {} }),
  /* prestige starts the climb again from the points you had, instead of carrying everything past level 30. Earlier prestiges stay as they were */
  6: (s) => ({ ...s, restart: 0 }),
};
export function upgrade(raw: any, steps = STEPS, to = VERSION): any | null { let s = raw; if (!Number.isInteger(s?.v) || s.v < 1) return null; while (s.v < to) { const f = steps[s.v]; if (!f) return null; s = { ...f(s), v: s.v + 1 }; } return s; }

const hash = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
export const pack = (s: Save) => { const t = JSON.stringify(s); return hash(t) + t; };
/** null when it is missing or damaged. `newer` means a later version of the game wrote it: read it, never write over it */
export function unpack(text: unknown): { save: Save; newer: boolean; old: boolean } | null {
  if (typeof text !== 'string' || text.length < 10 || hash(text.slice(8)) !== text.slice(0, 8)) return null;
  try { const raw = JSON.parse(text.slice(8)), newer = raw.v > VERSION, up = newer ? raw : upgrade(raw); return up ? { save: clean(up), newer, old: raw.v < VERSION } : null; } catch { return null; }
}

/* ---------- where you stand ---------- */
export interface Rank { prestige: number; level: number; /** points into this level, and how many it takes. Both 0 at the top */ into: number; of: number; canPrestige: boolean }
export function rankOf(s: Save): Rank {
  const p = Math.min(s.prestige, MOST), here = Math.max(0, total(s) - Math.max(p * CLIMB, p ? s.restart ?? 0 : 0)); let level = 1; while (level < TOP && here >= START[level]) level++;
  return { prestige: p, level, into: level < TOP ? here - START[level - 1] : 0, of: level < TOP ? need(level) : 0, canPrestige: level === TOP && p < MOST };
}

/* ---------- what it unlocks ---------- */
export type Reward = { kind: 'camo'; camo: Camo; name: string } | { kind: 'gold' | 'pick' } | null;
/** a new camo for every gun at 6, 12, 18, 24 and 30. Gold for one gun at 25 to 29. Otherwise a camo of your choice for one gun */
export const rewardAt = (level: number): Reward => (level < 2 || level > TOP ? null : level % 6 === 0 ? { kind: 'camo', camo: PATTERNS[level / 6 - 1][0], name: PATTERNS[level / 6 - 1][1] } : { kind: level > 24 ? 'gold' : 'pick' });
/** the level or prestige a pattern arrives at */
export const arrives = (c: Camo): { level?: number; prestige?: number } | null => { const [id, f] = c.split('-'), i = PATTERNS.findIndex(([k]) => k === id); return i < 0 ? null : f ? { prestige: i + (f === 'dark' ? 1 : 6) } : { level: (i + 1) * 6 }; };
/** the camo a prestige gives to every gun */
export const prestigeCamo = (n: number): Camo => (PATTERNS[(n - 1) % 5][0] + (n > 5 ? '-lit' : '-dark')) as Camo;

const GUNS = [...PRIMARIES, ...SECONDARIES], steps = (kind: 'gold' | 'pick', upTo: number) => { let n = 0; for (let l = 2; l <= upTo; l++) if (rewardAt(l)?.kind === kind) n++; return n; };
/** every single-gun camo in the game, shared evenly over the levels that bring picks. New guns make each of those levels bring more, so one climb always covers the lot */
const every = { pick: 0, gold: 0 }; for (const w of GUNS) for (const [c] of CAMOS) if (c !== w.camo) every[c === 'gold' ? 'gold' : 'pick']++;
const per = (kind: 'gold' | 'pick', upTo: number) => Math.ceil((steps(kind, upTo) * every[kind]) / steps(kind, TOP));
/** how many picks a level brings */
export const picksAt = (level: number) => { const k = rewardAt(level)?.kind; return k === 'gold' || k === 'pick' ? per(k, level) - per(k, level - 1) : 0; };
/* ---------- camos earned by kills: ten on each gun with that gun, five for every gun with all of them together ---------- */
export const allKills = (s: Save) => GUNS.reduce((n, w) => n + gunKills(s, w.id), 0);
/** kills a camo takes, and whether they count with every gun. null for the ones that come another way */
export const killsFor = (c: Camo): { kills: number; every: boolean } | null => { const m = MARKS.find(([k]) => k === c), r = RARES.find(([k]) => k === c); return m ? { kills: m[2], every: false } : r ? { kills: r[2], every: true } : null; };
/** what kills have brought so far, as 'gun:camo', or '*:camo' for every gun */
export const marksOwned = (s: Save) => [...GUNS.flatMap((w) => { const k = gunKills(s, w.id); return MARKS.filter(([, , at]) => k >= at).map(([c]) => `${w.id}:${c}`); }), ...RARES.filter(([, , at]) => allKills(s) >= at).map(([c]) => `*:${c}`)];
export const owns = (s: Save, gun: string, camo: Camo) => {
  if (GUNS.find((w) => w.id === gun)?.camo === camo) return true; if (isDrop(camo)) return s.got.includes('camo:' + camo); const k = killsFor(camo); if (k) return s.kept.includes(`${gun}:${camo}`) || (k.every ? allKills(s) : gunKills(s, gun)) >= k.kills; const at = arrives(camo), r = rankOf(s), key = `${gun}:${camo}`;
  return s.kept.includes(key) || (at ? (at.prestige ? r.prestige >= at.prestige : r.prestige > 0 || r.level >= at.level!) : s.picks.includes(key));
};
/* ---------- attachments: every gun earns its own, by kills with that gun, in the order the menu shows them ---------- */
export const PART_KILLS = [5, 12, 20, 32, 48, 70, 100, 135, 175, 220, 270];
export const gunKills = (s: Save, gun: string) => Object.values(s.by).reduce((n, e) => n + (e.g[gun] ?? 0), 0);
/** kills this gun needs for this attachment */
export const partAt = (gun: string, id: PartId) => { const i = WEAPONS[gun] ? partsFor(WEAPONS[gun]).findIndex((p) => p.id === id) : -1; return i < 0 ? Infinity : PART_KILLS[i]; };
/** `kept` also holds whatever was already on a gun before attachments had to be earned */
export const ownsPart = (s: Save, gun: string, id: PartId) => s.kept.includes(`${gun}:${id}`) || gunKills(s, gun) >= partAt(gun, id);
export const partsOwned = (s: Save) => GUNS.flatMap((w) => partsFor(w).filter((p) => ownsPart(s, w.id, p.id)).map((p) => `${w.id}:${p.id}`));

/** single-gun camos nobody has picked yet */
export const pickable = (s: Save, kind: 'gold' | 'pick') => GUNS.flatMap((w) => CAMOS.filter(([c]) => (c === 'gold') === (kind === 'gold') && !owns(s, w.id, c)).map(([c]) => [w.id, c] as [string, Camo]));
/** picks waiting to be used. Later climbs keep earning them, ready for guns that don't exist yet */
export function picksLeft(s: Save, kind: 'gold' | 'pick') { const r = rankOf(s), used = s.picks.filter((p) => p.endsWith(':gold') === (kind === 'gold')).length; return Math.max(0, Math.min(pickable(s, kind).length, r.prestige * per(kind, TOP) + per(kind, r.level) - used)); }
export const canPick = (s: Save, gun: string, camo: Camo) => !arrives(camo) && !owns(s, gun, camo) && GUNS.some((w) => w.id === gun) && CAMOS.some(([c]) => c === camo) && picksLeft(s, camo === 'gold' ? 'gold' : 'pick') > 0;

/* ---------- recovery codes: 15 random letters and one that catches typing mistakes ---------- */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 31 of them: no 0, O, 1, I or L
const check = (c: string) => { let n = 0; for (let i = 0; i < 15; i++) n = (n + LETTERS.indexOf(c[i]) * (i + 1)) % 31; return LETTERS[n]; };
/** bytes: at least 15 random ones below 248, so every letter is equally likely */
export const makeCode = (bytes: ArrayLike<number>) => { const c = Array.from(bytes).filter((b) => b < 248).slice(0, 15).map((b) => LETTERS[b % 31]).join(''); return c.length === 15 ? c + check(c) : null; };
/** what someone typed, tidied up. null when it can't be a code */
export const readCode = (t: unknown) => { const c = typeof t === 'string' ? t.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''; return c.length === 16 && [...c].every((x) => LETTERS.includes(x)) && check(c) === c[15] ? c : null; };
export const showCode = (c: string) => c.match(/.{1,4}/g)!.join('-');
