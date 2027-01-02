// Your level on this device: three copies, each with a checksum, merged on the way in. Nobody gets reset.
import { blank, canPick, marksOwned, merge, pack, partsOwned, rankOf, recordWorth, total, unpack, worth, CLIMB, MOST, type Rank, type Save, type Summary } from '../sim/levels';
import type { Camo } from '../sim/weapons';
import { checkIn as dailyIn, play as dailyPlay, type Challenge, type Played } from '../sim/daily';
import { GIFTS, canOpen, giftText, prestigeGift, roll, tokens as tokensIn, TOKENS } from '../sim/cases';
import { backAt, discount, priceAt } from '../sim/sale';

const A = 'gear.progress.a', B = 'gear.progress.b', DEV = 'gear.device', OWED = 'gear.progress.owed', OLD = 'gear.progress.old', FITTED = 'gear.parts.kept';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
/** true only if it is really there afterwards */
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { return false; } };

/* ---------- the third copy, in IndexedDB. Slower, so it joins a moment later ---------- */
let shelf: Promise<IDBDatabase | null> | null = null;
const open = () => (shelf ??= new Promise((done) => { try { const r = indexedDB.open('gear', 1); r.onupgradeneeded = () => r.result.createObjectStore('save'); r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null); setTimeout(() => done(null), 3000); } catch { done(null); } }));
const third = async (text?: string): Promise<unknown> => { const db = await open(); if (!db) return null; return new Promise((done) => { try { const s = db.transaction('save', text ? 'readwrite' : 'readonly').objectStore('save'), r = text ? s.put(text, 'c') : s.get('c'); r.onsuccess = () => done(r.result); r.onerror = () => done(null); setTimeout(() => done(null), 3000); } catch { done(null); } }); };

/* ---------- reading and writing ---------- */
let save: Save = blank(), dev = '', /** set once this device's copies have been read */ begun = false, /** a later version of the game wrote this: look, don't touch */ frozen = false, stored = true, listeners: (() => void)[] = [];
export const whenChanged = (f: () => void) => { listeners.push(f); };
const tell = () => listeners.forEach((f) => f());
const device = () => { const d = get(DEV); if (d && /^[a-f0-9]{16}$/.test(d)) return d; const n = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); put(DEV, n); return n; };
/** take in one stored copy. False if it was missing or damaged */
function takeIn(text: unknown) {
  const r = unpack(text); if (!r) return false; if (r.newer) frozen = true; if (r.old && !get(OLD)) put(OLD, text as string); save = merge(save, r.save); return true;
}
const sync = () => { takeIn(get(A)); takeIn(get(B)); };
/** the two copies take turns, so a write cut short can only ever hurt one of them */
function write(both = false) {
  if (frozen) return; save = { ...save, seq: save.seq + 1 }; const text = pack(save), turn = save.seq % 2 ? A : B, one = put(turn, text), two = both ? put(turn === A ? B : A, text) : true; stored = one && two; void third(text); tell();
}
const mine = (extra: number) => { const e = save.by[dev] ?? { p: 0, g: {} }; save = { ...save, by: { ...save.by, [dev]: { p: e.p + extra, g: { ...e.g } } } }; return save.by[dev]; };
/** another tab may have written since we looked, so read before adding */
function earn(points: number, guns: Record<string, number> = {}) {
  sync(); if (frozen) { put(OWED, String((Number(get(OWED)) || 0) + points)); save = { ...save }; mine(points); tell(); return; }
  const e = mine(points); for (const [k, n] of Object.entries(guns)) if (n > 0) e.g[k] = (e.g[k] ?? 0) + n; write();
}

/** call once when the page opens. `before` is what this device had done before levels existed */
export async function start(before: { kills: number; matches: number }, wearing: string[] = [], fitted: string[] = []) {
  save = blank(); frozen = false; const had = !!get(DEV); dev = device(); const a = takeIn(get(A)), b = takeIn(get(B)); begun = true; tell();
  const c = takeIn(await third()); if (frozen) { tell(); return; }
  const owed = Number(get(OWED)) || 0; if (owed > 0) { mine(owed); try { localStorage.removeItem(OWED); } catch { /* private mode */ } }
  if (!a && !b && !c) { const w = recordWorth(before); if (w > 0) { save.by['r-' + dev] = { p: w, g: {} }; /* old play counts for levels, not tokens */ save.since = { ...save.since, ['r-' + dev]: { p: w, c: 0 } }; } save.kept = [...new Set(wearing)].sort(); }
  // attachments used to be free. Whatever was on a gun when that changed stays yours
  const gift = !get(FITTED) && fitted.length > 0; if (gift) save.kept = [...new Set([...save.kept, ...fitted])].sort(); put(FITTED, '1');
  if (!a || !b || !c || owed || !had || gift) write(true); else tell();
}
export const progress = () => save;
export const rank = (): Rank => rankOf(save);
/** nothing can be kept here: a private window, or storage is full */
export const unsaved = () => !stored || frozen;
/** progress from somewhere else: another device, or the backup */
export function join(other: Save) { sync(); save = merge(save, other); write(true); }

/* ---------- a match ---------- */
let paid = 0, paidGuns: Record<string, number> = {}, from: Rank = rankOf(save);
export interface Gain { from: Rank; to: Rank; points: number; /** attachments and camos earned this match, as 'gun:thing' ('*' for every gun), and the ones that are news since the last time anyone asked */ parts: string[]; fresh: string[]; /** Crypto Tokens this match has earned */ tokens: number }
const earned = (s: Save) => [...partsOwned(s), ...marksOwned(s)]; let had: string[] = [], told: string[] = [];
/** `ticket` names an online match and your place in it, so dropping out and coming back is never paid twice, even after a reload */
let ticket = '';
export function matchBegin(t = '') { from = rankOf(save); if (t && t === ticket) return; had = told = earned(save); ticket = t; paid = 0; paidGuns = {}; if (t) try { const [was, n, g] = JSON.parse(sessionStorage.getItem('gear.paid') ?? '[]'); if (was === t) { paid = n; paidGuns = g; } } catch { /* start from nothing */ } }
const keepTicket = () => { if (ticket) try { sessionStorage.setItem('gear.paid', JSON.stringify([ticket, paid, paidGuns])); } catch { /* not here */ } };
/** Bank what this match has earned so far. Call it as often as you like: only what is new gets added.
    Nothing earned is lost by leaving early or closing the page; only the win waits for the end. */
export function matchBank(s: Summary, over: boolean, easy = false): Gain {
  const due = Math.max(0, worth({ ...s, won: over && s.won }, easy) - paid), guns: Record<string, number> = {}; for (const [k, n] of Object.entries(s.gunKills ?? {})) if (n > (paidGuns[k] ?? 0)) { guns[k] = n - (paidGuns[k] ?? 0); paidGuns[k] = n; }
  if (due || Object.keys(guns).length) { paid += due; earn(due, guns); keepTicket(); } const to = rankOf(save); if (to.level > from.level) askToStay(); const now = earned(save), fresh = now.filter((k) => !told.includes(k)); told = now; return { from, to, points: paid, parts: now.filter((k) => !had.includes(k)), fresh, tokens: Math.floor(paid / TOKENS.points) };
}
let asked = false;
/** ask the browser not to tidy our storage away. It may say no */
function askToStay() { if (asked) return; asked = true; try { void navigator.storage?.persist?.().catch(() => {}); } catch { /* not here */ } }

/* ---------- spending ---------- */
export function pick(gun: string, camo: Camo) { sync(); if (!canPick(save, gun, camo)) return false; save = { ...save, picks: [...save.picks, `${gun}:${camo}`].sort() }; write(true); return true; }
/* ---------- GEAR Cases ---------- */
/** a gift code: the tokens it gives, 'used' if this save already had it, or null if it isn't one */
export async function redeem(typed: string): Promise<number | 'used' | null> {
  const t = giftText(typed); if (t.length < 6) return null; let hex = ''; try { hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join(''); } catch { return null; }
  const n = GIFTS[hex]; if (!n) return null; sync(); const key = hex.slice(0, 12); if (save.gifts[key] || frozen) return 'used'; save = { ...save, gifts: { ...save.gifts, [key]: n } }; write(true); return n;
}
export const tokens = () => tokensIn(save);
/** open one: the tokens go and what came out is kept in the same write, before anything is shown, so closing the page mid-animation can never lose it. `dup` if it was already yours, which hands back TOKENS.back in the same write. Null if it can't be opened */
export function openCase(r: () => number = Math.random, /** what the button said. If a sale has ended since, nothing is taken */ said?: number): { id: string; dup: boolean; back: number } | null {
  const now = Date.now(), price = priceAt(now); sync(); if (frozen || !canOpen(save, price) || (said !== undefined && said !== price)) return null; const it = roll(save, r(), r()), dup = save.got.includes(it.id);
  save = { ...save, cases: { ...save.cases, [dev]: (save.cases[dev] ?? 0) + 1 }, got: [...new Set([...save.got, it.id])].sort(), dupes: dup ? { ...save.dupes, [dev]: (save.dupes[dev] ?? 0) + 1 } : save.dupes, gifts: discount(save, dev, dup, now) }; write(true); return { id: it.id, dup, back: backAt(now) };
}
/** enough for a case at today's price */
export const caseReady = () => canOpen(save, priceAt(Date.now()));
/* ---------- daily challenges and the login streak ---------- */
/** today, by this device's own clock, counted in days */
export const dayNow = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
export const minutesIn = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
/** today's login bonus, once a day. Null if it is already in */
export function checkIn(): { paid: number; streak: number } | null { if (!begun || frozen) return null; sync(); if (frozen) return null; const r = dailyIn(save.daily, dev, dayNow()); if (!r.paid) return null; save = { ...save, daily: r.all }; write(true); return { paid: r.paid, streak: r.streak }; }
/** a finished match counts towards today's challenges. Whatever it completes is paid in the same write */
export function dailyMatch(g: Played): { paid: number; done: Challenge[] } | null { if (!begun || frozen) return null; sync(); if (frozen) return null; const r = dailyPlay(save.daily, dev, dayNow(), g); save = { ...save, daily: r.all }; write(true); return { paid: r.paid, done: r.done }; }
export function prestige() { sync(); if (!rankOf(save).canPrestige) return false; const p = Math.min(MOST, save.prestige + 1, Math.floor(total(save) / CLIMB)), [key, n] = prestigeGift(p); save = { ...save, prestige: p, restart: total(save), gifts: save.gifts[key] ? save.gifts : { ...save.gifts, [key]: n } }; write(true); return true; }

if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === A || e.key === B) { const was = JSON.stringify(save); sync(); if (JSON.stringify(save) !== was) tell(); } });
