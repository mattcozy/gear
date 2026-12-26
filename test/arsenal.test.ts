import { describe, expect, it } from 'vitest';
import { AN94, ARSENAL, FAMAS, INTERMISSION, KAR98 } from '../src/sim/arsenal';
import { idle } from '../src/sim/player';
import { HEALTH } from '../src/sim/tuning';
import { Bot, NORMAL } from '../src/sim/bot';
import { DOCKYARD } from '../src/sim/dockyard';
import { kitOf } from '../src/sim/kit';
import { TOP, picksAt, rewardAt } from '../src/sim/levels';
import { Match } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Space } from '../src/sim/solid';
import { PISTOL, PRIMARIES, SNPR67, WEAPONS, damageAt, type Weapon } from '../src/sim/weapons';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
describe('the second set of guns', () => {
  it('all sit in the picker, in their factory look, each with its own name', () => { expect(PRIMARIES.length).toBe(15); expect(new Set(PRIMARIES.map((w) => w.id)).size).toBe(15); for (const w of ARSENAL) { expect(WEAPONS[w.id]).toBe(w); expect(w.camo).toBe('issue'); } });
  it('bots kill with every one of them', () => {
    const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1)), r = rng(5), m = new Match(DOCKYARD, r), bots = [...ARSENAL, ARSENAL[0]].map((w, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([w, PISTOL])), m, nav, NORMAL, r)), shots = new Map<string, number>();
    for (let i = 0; i < 60 * 240; i++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'shot') { const id = m.get(e.who)!.weapon.id; shots.set(id, (shots.get(id) ?? 0) + 1); } m.events = []; }
    for (const w of ARSENAL) { expect(shots.get(w.id) ?? 0, w.name).toBeGreaterThan(3); expect(bots.filter((b) => b.me.kit.guns[0].id === w.id).reduce((n, b) => n + b.me.kills, 0), w.name).toBeGreaterThan(0); }
  }, 60000);
  const gun = (w: Weapon) => { const m = new Match(DOCKYARD, rng(3)), p = m.add('a', 0, false, kitOf([w, PISTOL])); m.phase = 'live' as never; m.step(new Map([[p.id, idle()]])); for (let i = 0; i < 30; i++) m.step(new Map([[p.id, idle(p.yaw)]])); m.events = []; return { m, p, go: (n: number, c: (i: number) => object) => { const at: number[] = [], kick: number[] = []; for (let i = 0; i < n; i++) { const was = p.shotsFired; m.step(new Map([[p.id, { ...idle(p.yaw), ...c(i) }]])); if (p.shotsFired > was) { at.push(i); kick.push(p.kickUp); } } return { at, kick }; } }; };
  it('fires three to a pull, whether you tap or hold, and no more until you pull again', () => {
    for (const hold of [1, 60]) { const { p, go } = gun(FAMAS), r = go(60, (i) => ({ fire: i < hold })); expect(r.at.length).toBe(3); expect(r.at[2] - r.at[0]).toBeLessThanOrEqual(7); expect(p.owed).toBe(0); }
    const { go } = gun(FAMAS), r = go(120, (i) => ({ fire: i % 4 < 2 })), gap = r.at[3] - r.at[2]; expect(gap).toBeGreaterThanOrEqual(12); expect(gap).toBeLessThanOrEqual(16); expect(r.at.length % 3).toBe(0);
    const last = gun(FAMAS); last.p.ammo = 2; last.p.spare[0] = 0; expect(last.go(40, (i) => ({ fire: i < 2 })).at.length).toBe(2); expect(last.p.owed).toBe(0);
  });
  it('drops the rest of a burst when you swap', () => { const { p, go } = gun(FAMAS); go(2, () => ({ fire: true })); expect(p.owed).toBeGreaterThan(0); go(1, () => ({ swap: true })); go(60, () => ({})); expect(p.owed).toBe(0); expect(p.shotsFired).toBeLessThan(3); });
  it('opens every pull of the AN-94 with two at once, kicks after them, then settles', () => {
    const { go } = gun(AN94), r = go(90, () => ({ fire: true })), d = r.at.map((t, i) => t - r.at[i - 1]); expect(d[1]).toBeLessThanOrEqual(3); expect(d[2]).toBeGreaterThanOrEqual(7); for (const x of d.slice(3)) expect(Math.abs(x - 6)).toBeLessThanOrEqual(1); expect(r.kick[0]).toBe(0); expect(r.kick[1]).toBeGreaterThan(0.012);
    expect(gun(AN94).go(40, (i) => ({ fire: i < 1 })).at.length).toBe(2);
  });
  it('kills with one Intermission round at any distance, and is slower in every way', () => { for (const d of [1, 60, 300]) expect(damageAt(INTERMISSION, d, false)).toBeGreaterThan(HEALTH.max); for (const w of [SNPR67, KAR98]) { expect(INTERMISSION.interval).toBeGreaterThan(w.interval); expect(INTERMISSION.aimTime).toBeGreaterThan(w.aimTime); expect(INTERMISSION.moveScale).toBeLessThan(w.moveScale); expect(INTERMISSION.reload).toBeGreaterThan(w.reload); expect(INTERMISSION.magazine).toBeLessThan(w.magazine); } });
  it('spreads the picks evenly: no level that brings one comes up empty', () => { for (let l = 2; l <= TOP; l++) { const k = rewardAt(l)?.kind; if (k === 'pick' || k === 'gold') { expect(picksAt(l)).toBeGreaterThan(1); expect(picksAt(l)).toBeLessThan(5); } } });
});
