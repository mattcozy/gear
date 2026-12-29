// Daily challenges and the login streak, both paid in Crypto Tokens. No browser calls: the backup server runs this file too.
// Each device keeps one small entry in the save and only ever moves it forward, so merging never loses or doubles anything.
import { WEAPONS, type Category } from './weapons';

/** the login bonus: 25 tokens for each day in a row, up to 150 a day, and 250 more on every 7th day in a row. Challenges pay 50, 100 and 150 */
export const DAILY = { step: 25, most: 150, week: 250, pay: [50, 100, 150] } as const;
/** one device's day: tokens earned from daily rewards ever, the day it last played, the streak that day, what was claimed that day (1 login, 2 4 8 the challenges) and its progress on each challenge */
export interface Day { t: number; d: number; s: number; m: number; p: number[] }
export interface Played { kills: number; headshots: number; won: boolean; points: number; /** kills with each gun, by id */ guns: Record<string, number> }
type Stat = 'kills' | 'heads' | 'wins' | 'matches' | 'points' | Category;
export interface Challenge { stat: Stat; goal: number; pay: number; text: string }

const CATS: Category[] = [...new Set(Object.values(WEAPONS).map((w) => w.category))].filter((c) => c !== 'Launcher');
const WITH: Record<Category, string> = { 'Assault rifle': 'an assault rifle', SMG: 'an SMG', LMG: 'an LMG', Shotgun: 'a shotgun', Sniper: 'a sniper rifle', Launcher: 'a launcher', Pistol: 'a pistol' };
/** what each kind asks for, easy to hard */
const GOALS: Record<string, number[]> = { kills: [10, 25, 45], heads: [2, 6, 12], wins: [1, 2, 3], matches: [2, 3, 5], points: [2500, 6000, 10000], cat: [5, 12, 20] };
const say = (s: Stat, n: number) => s === 'kills' ? `Get ${n} kills` : s === 'heads' ? `Get ${n} headshot kills` : s === 'wins' ? (n === 1 ? 'Win a match' : `Win ${n} matches`) : s === 'matches' ? `Finish ${n} matches` : s === 'points' ? `Score ${n.toLocaleString('en-US')} points` : `Get ${n} kills with ${WITH[s]}`;
const mix = (n: number) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; };
/** the day's three, the same for everyone: easy, medium, hard, never two of a kind */
export function challenges(day: number): Challenge[] {
  const kinds = ['kills', 'heads', 'wins', 'matches', 'points', 'cat'], out: Challenge[] = []; let r = mix(day * 7919 + 13);
  for (let i = 0; i < 3; i++) { const k = kinds.splice(r % kinds.length, 1)[0]; r = mix(r + i + 1); const stat: Stat = k === 'cat' ? CATS[r % CATS.length] : (k as Stat), goal = GOALS[k][i]; out.push({ stat, goal, pay: DAILY.pay[i], text: say(stat, goal) }); r = mix(r + 31); }
  return out;
}
const count = (c: Challenge, g: Played) => c.stat === 'kills' ? g.kills : c.stat === 'heads' ? g.headshots : c.stat === 'wins' ? +g.won : c.stat === 'matches' ? 1 : c.stat === 'points' ? g.points : Object.entries(g.guns).reduce((a, [id, n]) => a + (WEAPONS[id]?.category === c.stat ? Math.max(0, n) : 0), 0);

/** a day's login bonus, for the nth day in a row */
export const loginPay = (n: number) => (n < 1 ? 0 : Math.min(DAILY.most, DAILY.step * n) + (n % 7 === 0 ? DAILY.week : 0));
type Days = Record<string, Day>;
const on = (all: Days, day: number) => Object.values(all).filter((e) => e.d === day);
/** what has been claimed today, on any device */
export const claimed = (all: Days, day: number) => on(all, day).reduce((a, e) => a | e.m, 0);
/** the streak today: today's if the bonus is in, otherwise yesterday's (0 if it broke) */
export const streak = (all: Days, day: number) => { const t = on(all, day).filter((e) => e.m & 1); return t.length ? Math.max(...t.map((e) => e.s)) : Math.max(0, ...on(all, day - 1).filter((e) => e.m & 1).map((e) => e.s)); };
/** today's progress on each challenge, every device added up */
export const progressOn = (all: Days, day: number) => [0, 1, 2].map((i) => on(all, day).reduce((a, e) => a + (e.p[i] ?? 0), 0));
export const dailyTokens = (all: Days) => Object.values(all).reduce((a, e) => a + e.t, 0);
/** the later of two entries for the same device. Its tokens only grow, and within a day so does its progress */
export const newer = (a?: Day, b?: Day): Day | undefined => { if (!a || !b) return a ?? b; const k = (e: Day) => [e.t, e.d, e.p.reduce((x, y) => x + y, 0), e.m]; const x = k(a), y = k(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b; return a; };
const fresh = (all: Days, dev: string, day: number): Day => { const e = all[dev]; return e && e.d === day ? { ...e, p: [...e.p] } : { t: e?.t ?? 0, d: day, s: 0, m: 0, p: [0, 0, 0] }; };

/** today's login bonus, once a day across every device. `paid` is 0 if it was already in */
export function checkIn(all: Days, dev: string, day: number): { all: Days; paid: number; streak: number } {
  if (claimed(all, day) & 1) return { all, paid: 0, streak: streak(all, day) };
  const n = streak(all, day) + 1, paid = loginPay(n), e = fresh(all, dev, day); e.s = n; e.m |= 1; e.t += paid; return { all: { ...all, [dev]: e }, paid, streak: n };
}
/** a finished match: the login bonus if it is still due, the match added to today's challenges, and any that are now done paid at once */
export function play(all: Days, dev: string, day: number, g: Played): { all: Days; paid: number; done: Challenge[] } {
  const c = checkIn(all, dev, day), list = challenges(day), e = fresh(c.all, dev, day), done: Challenge[] = []; let paid = c.paid;
  list.forEach((ch, i) => { e.p[i] = Math.min(1e7, (e.p[i] ?? 0) + count(ch, g)); }); const next = { ...c.all, [dev]: e }, have = progressOn(next, day), was = claimed(next, day);
  list.forEach((ch, i) => { if (!(was & (2 << i)) && have[i] >= ch.goal) { e.m |= 2 << i; e.t += ch.pay; paid += ch.pay; done.push(ch); } });
  return { all: next, paid, done };
}
/** hours and minutes until tomorrow's challenges, from the minutes already gone today */
export const untilTomorrow = (minutesIn: number) => { const left = Math.max(1, 1440 - Math.floor(minutesIn)); return left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`; };
