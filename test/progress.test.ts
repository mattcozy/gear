import { beforeEach, describe, expect, it, vi } from 'vitest';
import samples from './saves.json';
import { CLIMB, PAY, TOP, blank, canPick, clean, makeCode, merge, need, owns, pack, pickable, picksLeft, prestigeCamo, rankOf, readCode, rewardAt, showCode, total, unpack, upgrade, worth, type Save } from '../src/sim/levels';
import { CAMOS, PATTERNS, PRIMARIES, SECONDARIES } from '../src/sim/weapons';
import { tokens } from '../src/sim/cases';

const at = (p: number, more: Partial<Save> = {}): Save => ({ ...blank(), by: { dev00001: { p, g: {} } }, ...more });
const upTo = (level: number) => { let p = 0; for (let l = 1; l < level; l++) p += need(l); return p; };

describe('levels', () => {
  it('takes an average player about an hour, and nobody waits more than two matches', () => {
    const average = 2630, beginner = 1300, trip = 2 + 55 / 60, minutes = (CLIMB / average) * trip; expect(minutes).toBeGreaterThan(55); expect(minutes).toBeLessThan(65);
    for (let l = 1; l < TOP; l++) { expect(need(l) / beginner).toBeLessThanOrEqual(2); if (l > 1) expect(need(l)).toBeGreaterThanOrEqual(need(l - 1)); }
    expect(need(1)).toBeLessThan(beginner);
  });
  it('puts you on the right level at every edge', () => {
    for (let l = 1; l <= TOP; l++) { expect(rankOf(at(upTo(l))).level).toBe(l); if (l > 1) expect(rankOf(at(upTo(l) - 1)).level).toBe(l - 1); }
    expect(rankOf(at(0))).toMatchObject({ prestige: 0, level: 1, into: 0, of: 800, canPrestige: false }); expect(rankOf(at(CLIMB)).canPrestige).toBe(true); expect(rankOf(at(CLIMB * 11, { prestige: 10 })).canPrestige).toBe(false);
  });
  it('pays for points, minutes and wins, and less against easy bots', () => { const s = { points: 1000, minutesWithAHit: 2, won: true }; expect(worth(s)).toBe(1000 + 2 * PAY.minute + PAY.win); expect(worth(s, true)).toBe(Math.round(worth(s) * PAY.easy)); expect(worth({ points: 0, minutesWithAHit: 0, won: true })).toBe(0); });
  it('gives exactly as many picks as there are camos to pick', () => {
    const top = at(upTo(TOP)), start = blank(); expect(picksLeft(start, 'pick')).toBe(0); expect(picksLeft(top, 'pick')).toBe(pickable(start, 'pick').length); expect(picksLeft(top, 'gold')).toBe(pickable(start, 'gold').length);
    let s = top; for (const kind of ['pick', 'gold'] as const) for (const [g, c] of pickable(top, kind)) { expect(canPick(s, g, c)).toBe(true); s = { ...s, picks: [...s.picks, `${g}:${c}`] }; }
    expect(picksLeft(s, 'pick') + picksLeft(s, 'gold')).toBe(0); for (const w of [...PRIMARIES, ...SECONDARIES]) for (const [c] of [...CAMOS, ...PATTERNS]) expect(owns(s, w.id, c)).toBe(true);
    expect(canPick(at(upTo(3)), 'amx27', 'gold')).toBe(false); expect(canPick(at(upTo(3)), 'amx27', 'soot')).toBe(false); expect(canPick(at(upTo(3)), 'nope', 'red')).toBe(false);
  });
  it('brings new camos at 6, 12, 18, 24 and 30, and one with each prestige', () => {
    expect([6, 12, 18, 24, 30].map((l) => rewardAt(l)?.kind)).toEqual(Array(5).fill('camo')); expect(owns(at(upTo(6) - 1), 'bucker', 'soot')).toBe(false); expect(owns(at(upTo(6)), 'bucker', 'soot')).toBe(true);
    const p = at(CLIMB, { prestige: 1 }); expect(rankOf(p).level).toBe(1); expect(owns(p, 'pistol', 'takeover')).toBe(true); expect(owns(p, 'pistol', 'soot-dark')).toBe(true); expect(owns(p, 'pistol', 'rebar-dark')).toBe(false);
    expect(new Set(Array.from({ length: 10 }, (_, i) => prestigeCamo(i + 1))).size).toBe(10); expect(owns(at(CLIMB * 10, { prestige: 10 }), 'pistol', 'takeover-lit')).toBe(true);
  });
});

describe('the save format', () => {
  it('still reads a save from every version there has been', () => { for (const [v, text] of Object.entries(samples)) { const r = unpack(text); expect(r, `version ${v}`).not.toBeNull(); expect(total(r!.save)).toBe(65300); expect(rankOf(r!.save).prestige).toBe(1); expect(r!.save.picks).toEqual(['amx27:gold', 'amx27:red']); expect(r!.save.kept).toEqual(['ripper:walnut']); } });
  it('walks an old save up one step at a time', () => { const steps = { 1: (s: any) => ({ two: s.one }), 2: (s: any) => ({ three: s.two }) }; expect(upgrade({ v: 1, one: 5 }, steps, 3)).toEqual({ v: 3, three: 5 }); expect(upgrade({ v: 1 }, {}, 2)).toBeNull(); expect(upgrade({ v: 'x' })).toBeNull(); expect(upgrade(null)).toBeNull(); });
  it('refuses a damaged copy, wherever the damage is', () => { const t = pack(at(500)); expect(unpack(t)!.save).toEqual(at(500)); for (let i = 0; i < t.length; i++) expect(unpack(t.slice(0, i) + (t[i] === '7' ? '8' : '7') + t.slice(i + 1))).toBeNull(); for (const bad of ['', null, 5, t.slice(0, -1), t + ' ']) expect(unpack(bad)).toBeNull(); });
  it('merges without losing or doubling', () => {
    const a: Save = { ...blank(), seq: 9, by: { aaaa: { p: 100, g: { amx27: 5 } }, both: { p: 50, g: { ripper: 2 } } }, picks: ['amx27:red'] }, b: Save = { ...blank(), seq: 4, by: { bbbb: { p: 30, g: {} }, both: { p: 70, g: { ripper: 1, amx27: 1 } } }, picks: ['ripper:gold'], kept: ['769:silver'] }, m = merge(a, b);
    expect(total(m)).toBe(200); expect(m.by.both).toEqual({ p: 70, g: { ripper: 2, amx27: 1 } }); expect(m.picks).toEqual(['amx27:red', 'ripper:gold']); expect(merge(b, a)).toEqual(m); expect(merge(m, a)).toEqual(m); expect(merge(m, m)).toEqual(m);
  });
  it('drops nonsense instead of believing it', () => { const s = clean({ seq: -1, prestige: 9, by: { good0001: { p: 10.7, g: { amx27: 'x', ripper: 3 } }, 'BAD KEY!': { p: 1e6 }, nan00001: { p: NaN }, neg00001: { p: -5 } }, picks: ['amx27:red', 'amx27:red', 7, '<b>'], kept: 'no' }); expect(total(s)).toBe(10); expect(s.prestige).toBe(0); expect(s.picks).toEqual(['amx27:red']); expect(s.by.good0001.g).toEqual({ ripper: 3 }); for (const x of [null, 5, [], 'a']) expect(total(clean(x))).toBe(0); });
  it('makes codes that catch a slip of the finger', () => {
    const c = makeCode(Array.from({ length: 24 }, (_, i) => i * 9))!; expect(readCode(showCode(c).toLowerCase())).toBe(c); expect(makeCode([250, 251])).toBeNull();
    for (let i = 0; i < 16; i++) for (const x of '2AZ') if (x !== c[i]) expect(readCode(c.slice(0, i) + x + c.slice(i + 1))).toBeNull(); for (let i = 0; i < 14; i++) if (c[i] !== c[i + 1]) expect(readCode(c.slice(0, i) + c[i + 1] + c[i] + c.slice(i + 2))).toBeNull();
  });
});

/* ---------- the three copies on a device ---------- */
const A = 'gear.progress.a', B = 'gear.progress.b';
let disk: Map<string, string>, shelf: Map<string, unknown>, full = false, asked = 0;
const page = async (before = { kills: 0, matches: 0 }, wearing: string[] = []) => { vi.resetModules(); const p = await import('../src/client/progress'); await p.start(before, wearing); return p; };
const play = (p: Awaited<ReturnType<typeof page>>, points: number) => { p.matchBegin(); return p.matchBank({ points, minutesWithAHit: 0, won: false }, true); };
beforeEach(() => {
  disk = new Map(); shelf = new Map(); full = false; asked = 0;
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw Error('full'); disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  const ask = (f: () => unknown) => { const r: any = {}; queueMicrotask(() => { r.result = f(); r.onsuccess?.(); }); return r; }; vi.stubGlobal('indexedDB', { open: () => ask(() => ({ transaction: () => ({ objectStore: () => ({ get: (k: string) => ask(() => shelf.get(k)), put: (v: unknown, k: string) => ask(() => void shelf.set(k, v)) }) }) })) });
  vi.stubGlobal('navigator', { storage: { persist: async () => { asked++; return true; } } });
});

describe('keeping progress on this device', () => {
  it('starts empty, keeps what you earn, and asks to stay after the first level', async () => { let p = await page(); expect(p.rank().level).toBe(1); const g = play(p, 900); expect([g.from.level, g.to.level, g.points]).toEqual([1, 2, 900]); expect(asked).toBe(1); await new Promise((f) => setTimeout(f)); p = await page(); expect(total(p.progress())).toBe(900); expect(unpack(shelf.get('c'))).not.toBeNull(); });
  it('turns an old record into points once, and keeps camos already on a loadout', async () => { let p = await page({ kills: 60, matches: 4 }, ['ripper:walnut']); expect(total(p.progress())).toBe(8000); expect(owns(p.progress(), 'ripper', 'walnut')).toBe(true); play(p, 500); p = await page({ kills: 90, matches: 6 }); expect(total(p.progress())).toBe(8500); });
  it.each([[[A]], [[B]], [['c']], [[A, B]], [[A, 'c']], [[B, 'c']]])('survives damage to %s, and mends it', async (hit) => {
    let p = await page({ kills: 10, matches: 1 }); play(p, 1000); p.pick('amx27', 'red'); await new Promise((f) => setTimeout(f)); const was = p.progress(); expect(total(was)).toBe(2500);
    for (const k of hit) { const m: Map<string, unknown> = k === 'c' ? shelf : disk; m.set(k, String(m.get(k)).replace('"p":', '"p":9')); }
    p = await page({ kills: 10, matches: 1 }); expect(total(p.progress())).toBe(2500); expect(p.progress().picks).toEqual(['amx27:red']); await new Promise((f) => setTimeout(f)); for (const t of [disk.get(A), disk.get(B), shelf.get('c')]) expect(total(unpack(t)!.save)).toBe(2500);
  });
  it('with all three gone, falls back to the record', async () => { let p = await page({ kills: 10, matches: 1 }); play(p, 1000); await new Promise((f) => setTimeout(f)); disk.delete(A); disk.set(B, 'junk'); shelf.clear(); p = await page({ kills: 30, matches: 2 }); expect(total(p.progress())).toBe(4000); });
  it('two tabs both count', async () => { const one = await page(), two = await page(); play(one, 500); play(two, 300); play(one, 100); expect(total((await page()).progress())).toBe(900); });
  it('never writes over a save from a later version, and owes you what you earn meanwhile', async () => {
    const text = pack({ ...at(5000), v: 99 }); disk.set(A, text); disk.set(B, text); let p = await page(); play(p, 700); expect(p.unsaved()).toBe(true); expect(total(p.progress())).toBe(5700); expect(disk.get(A)).toBe(text); expect(disk.get(B)).toBe(text);
    disk.set(A, pack(at(5000))); disk.set(B, pack(at(5000))); shelf.clear(); p = await page(); expect(total(p.progress())).toBe(5700); expect(total((await page()).progress())).toBe(5700);
  });
  it('plays on when nothing can be stored', async () => { full = true; vi.stubGlobal('indexedDB', undefined); const p = await page(); expect(play(p, 900).to.level).toBe(2); expect(p.unsaved()).toBe(true); });
  it('banks a match as it goes, without paying twice, and the win only at the end', async () => { const p = await page(); p.matchBegin(); const s = { points: 400, minutesWithAHit: 1, won: true, gunKills: { amx27: 4 } }; p.matchBank(s, false); p.matchBank(s, false); expect(total(p.progress())).toBe(600); const g = p.matchBank({ ...s, points: 500, gunKills: { amx27: 5 } }, true); expect(g.points).toBe(1000); expect(Object.values(p.progress().by)[0]).toEqual({ p: 1000, g: { amx27: 5 } }); });
  it('prestige keeps everything and starts the climb again at level 1, however far past level 30 you were', async () => { const p = await page(); play(p, CLIMB + 1000); expect(p.pick('amx27', 'red')).toBe(true); expect(p.pick('amx27', 'red')).toBe(false); const before = tokens(p.progress()); expect(p.prestige()).toBe(true); expect(p.rank()).toMatchObject({ prestige: 1, level: 1, into: 0 }); play(p, 900); expect(p.rank()).toMatchObject({ level: 2, into: 100 }); expect(tokens(p.progress()) - before).toBe(1000 + 90); expect(owns(p.progress(), 'amx27', 'red')).toBe(true); expect(p.prestige()).toBe(false); });
});
