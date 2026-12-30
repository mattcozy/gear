import { describe, expect, it } from 'vitest';
import samples from './saves.json';
import { DAILY, challenges, checkIn, claimed, dailyTokens, loginPay, play, progressOn, streak, untilTomorrow, type Played } from '../src/sim/daily';
import { blank, clean, merge, pack, rankOf, total, unpack, CLIMB, type Save } from '../src/sim/levels';
import { prestigeGift, tokens } from '../src/sim/cases';

const D = 20816, match = (o: Partial<Played> = {}): Played => ({ kills: 0, headshots: 0, won: false, points: 0, guns: {}, ...o });
const withDaily = (daily: Save['daily']): Save => ({ ...blank(), daily });

describe('daily challenges and the login streak', () => {
  it('gives three different challenges a day, easy to hard, the same for everyone', () => {
    for (let d = D; d < D + 60; d++) { const c = challenges(d); expect(c).toHaveLength(3); expect(c.map((x) => x.pay)).toEqual([...DAILY.pay]); expect(new Set(c.map((x) => (['kills', 'heads', 'wins', 'matches', 'points'].includes(x.stat) ? x.stat : 'cat'))).size).toBe(3); expect(challenges(d)).toEqual(c); for (const x of c) { expect(x.goal).toBeGreaterThan(0); expect(x.text).not.toMatch(/undefined|NaN/); } }
    expect(new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(challenges(D + i)))).size).toBeGreaterThan(20);
  });
  it('pays a login bonus that grows with the streak, once a day, and starts again after a missed day', () => {
    expect([1, 2, 3, 6, 7, 8, 14].map(loginPay)).toEqual([25, 50, 75, 150, 400, 150, 400]);
    let all: Save['daily'] = {}; for (let d = D; d < D + 8; d++) { const r = checkIn(all, 'phone001', d); expect(r.streak).toBe(d - D + 1); all = r.all; expect(checkIn(all, 'phone001', d).paid).toBe(0); }
    expect(dailyTokens(all)).toBe([1, 2, 3, 4, 5, 6, 7, 8].reduce((a, k) => a + loginPay(k), 0)); expect(streak(all, D + 8)).toBe(8); expect(streak(all, D + 9)).toBe(0); expect(checkIn(all, 'phone001', D + 9).streak).toBe(1);
  });
  it('counts matches toward the challenges and pays each one once, the moment it is done', () => {
    const c = challenges(D); let all: Save['daily'] = {}, paid = 0; const big = match({ kills: 60, headshots: 20, won: true, points: 12000, guns: { amx27: 25, ripper: 25, '769': 25, snpr67: 25, pistol: 25, lastword: 25 } });
    for (let i = 0; i < 6; i++) { const r = play(all, 'phone001', D, big); all = r.all; paid += r.paid; }
    expect(claimed(all, D)).toBe(15); expect(paid).toBe(loginPay(1) + 300); expect(dailyTokens(all)).toBe(paid); expect(progressOn(all, D)[0]).toBeGreaterThanOrEqual(c[0].goal);
    const r = play(all, 'phone001', D, big); expect(r.paid).toBe(0); expect(r.done).toEqual([]);
  });
  it('adds up two devices on the same day, and never pays a challenge twice', () => {
    const c = challenges(D), half = (i: number) => match({ kills: c[i].stat === 'kills' ? c[i].goal / 2 + 1 : 0 });
    let all = play({}, 'phone001', D, half(0)).all; all = merge(withDaily(all), withDaily(play(all, 'laptop01', D, half(0)).all)).daily;
    if (c[0].stat === 'kills') expect(claimed(all, D) & 2).toBe(2); expect(claimed(all, D) & 1).toBe(1); expect(Object.values(all).filter((e) => e.d === D && e.m & 1)).toHaveLength(1);
  });
  it('keeps every daily token through merges, old copies and the backup', () => {
    let a: Save['daily'] = {}; for (let d = D; d < D + 3; d++) a = play(a, 'phone001', d, match({ kills: 30 })).all;
    const older = play({}, 'phone001', D, match()).all, s = withDaily(a), m = merge(s, withDaily(older));
    expect(m.daily).toEqual(a); expect(merge(withDaily(older), s)).toEqual(m); expect(merge(m, m)).toEqual(m); expect(tokens(m)).toBe(2500 + dailyTokens(a));
    expect(clean(JSON.parse(JSON.stringify(m))).daily).toEqual(a); expect(clean({ ...m, daily: { 'x!': a.phone001, phone001: { t: -5, d: 'x', p: 'no' } } }).daily).toEqual({ phone001: { t: 0, d: 0, s: 0, m: 0, p: [0, 0, 0] } });
    expect(unpack(pack(m))!.save.daily).toEqual(a);
  });
  it('reads older saves with no daily rewards, and the newest one with them', () => {
    expect(unpack(samples['5'])!.save.daily).toEqual({}); const six = unpack(samples['6'])!.save; expect(six.daily['0123456789abcdef'].t).toBe(425); expect(tokens(six)).toBe(tokens(unpack(samples['5'])!.save) + 425);
  });
  it('gives two free cases for every prestige, once each, kept through the backup', () => {
    const keys = Array.from({ length: 10 }, (_, i) => prestigeGift(i + 1)); expect(new Set(keys.map(([k]) => k)).size).toBe(10); for (const [k, n] of keys) { expect(k).toMatch(/^[a-f0-9]{8,16}$/); expect(n).toBe(1000); }
    const s = { ...blank(), gifts: Object.fromEntries([prestigeGift(1), prestigeGift(2)]) }; expect(tokens(s)).toBe(4500); expect(tokens(merge(s, s))).toBe(4500); expect(clean(JSON.parse(JSON.stringify(s))).gifts).toEqual(s.gifts);
  });
  it('starts the climb again at level 1 after a prestige, however far past level 30 you were', () => {
    const before: Save = { ...blank(), by: { phone001: { p: 3 * CLIMB + 5000, g: {} } } }; expect(rankOf(before)).toMatchObject({ level: 30, canPrestige: true });
    const after: Save = { ...before, prestige: 1, restart: total(before) }; expect(rankOf(after)).toMatchObject({ prestige: 1, level: 1, into: 0, canPrestige: false });
    const later = { ...after, by: { phone001: { p: total(before) + 900, g: {} } } }; expect(rankOf(later)).toMatchObject({ level: 2, into: 100 });
    for (const m of [merge(later, before), merge(before, later), clean(JSON.parse(JSON.stringify(later))), unpack(pack(later))!.save]) expect(rankOf(m)).toEqual(rankOf(later));
    // a save from before this fix keeps the level it had
    for (const v of ['6', '7']) { const s = unpack(samples[v as '6'])!.save; expect(s.restart).toBe(0); expect(rankOf(s)).toEqual(rankOf(unpack(samples['5'])!.save)); }
    expect(clean({ ...after, v: 7, restart: 1e12 }).restart).toBe(total(after)); expect(clean({ ...after, v: 7, prestige: 0 }).restart).toBe(0);
  });
  it('says how long until tomorrow', () => { expect(untilTomorrow(0)).toBe('24h 0m'); expect(untilTomorrow(1439)).toBe('1m'); expect(untilTomorrow(600)).toBe('14h 0m'); });
});
