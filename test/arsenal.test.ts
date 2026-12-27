import { describe, expect, it } from 'vitest';
import { AN94, ARSENAL, FAMAS, FPSMC, INTERMISSION, KAR98, M4 } from '../src/sim/arsenal';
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
  it('all sit in the picker, in their factory look, each with its own name', () => { expect(PRIMARIES.length).toBe(22); expect(new Set(PRIMARIES.map((w) => w.id)).size).toBe(22); for (const w of ARSENAL) { expect(WEAPONS[w.id]).toBe(w); expect(w.camo).toBe('issue'); } });
  it('bots kill with every one of them', () => {
    // one bot a gun in a crowd, so a slow gun can go a whole game without a kill: three games decide it
    /* bots are never handed explosives */ const ALL = ARSENAL.filter((w) => !w.blast), nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1)), shots = new Map<string, number>(), kills = new Map<string, number>(), more = (m: Map<string, number>, id: string, n: number) => m.set(id, (m.get(id) ?? 0) + n);
    for (const seed of [5, 6, 7]) {
      const r = rng(seed), m = new Match(DOCKYARD, r), bots = [...ALL, ...(ALL.length % 2 ? [ALL[0]] : [])].map((w, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([w, PISTOL])), m, nav, NORMAL, r));
      for (let i = 0; i < 60 * 240; i++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'shot') more(shots, m.get(e.who)!.weapon.id, 1); m.events = []; }
      for (const b of bots) more(kills, b.me.kit.guns[0].id, b.me.kills);
    }
    for (const w of ALL) { expect(shots.get(w.id) ?? 0, w.name).toBeGreaterThan(9); expect(kills.get(w.id) ?? 0, w.name).toBeGreaterThan(1); }
  }, 300000);
  const gun = (w: Weapon) => { const m = new Match(DOCKYARD, rng(3)), p = m.add('a', 0, false, kitOf([w, PISTOL])); m.phase = 'live' as never; m.step(new Map([[p.id, idle()]])); for (let i = 0; i < 30; i++) m.step(new Map([[p.id, idle(p.yaw)]])); m.events = []; return { m, p, go: (n: number, c: (i: number) => object) => { const at: number[] = [], kick: number[] = []; for (let i = 0; i < n; i++) { const was = p.shotsFired; m.step(new Map([[p.id, { ...idle(p.yaw), ...c(i) }]])); if (p.shotsFired > was) { at.push(i); kick.push(p.kickUp); } } return { at, kick }; } }; };
  it('puts the FAMAS between the rifles and the SMGs', () => { const { go } = gun(FAMAS), r = go(60, () => ({ fire: true })); expect(r.at.length).toBeGreaterThanOrEqual(16); for (const k of ['aimTime', 'hipSpread', 'interval'] as const) expect(FAMAS[k]).toBeLessThan(M4[k]); expect(FAMAS.moveScale).toBeGreaterThan(M4.moveScale); expect(FAMAS.moveScale).toBeLessThan(FPSMC.moveScale); expect(FAMAS.range).toBeGreaterThan(FPSMC.range); expect(FAMAS.range).toBeLessThan(M4.range); });
  it('opens every pull of the AN-94 with two at once, kicks after them, then settles', () => {
    const { go } = gun(AN94), r = go(90, () => ({ fire: true })), d = r.at.map((t, i) => t - r.at[i - 1]); expect(d[1]).toBeLessThanOrEqual(3); expect(d[2]).toBeGreaterThanOrEqual(7); for (const x of d.slice(3)) expect(Math.abs(x - 6)).toBeLessThanOrEqual(1); expect(r.kick[0]).toBe(0); expect(r.kick[1]).toBeGreaterThan(0.012);
    expect(gun(AN94).go(40, (i) => ({ fire: i < 1 })).at.length).toBe(2);
  });
  it('kills with one Intermission round at any distance, quickly, and leaves the other snipers something', () => { for (const d of [1, 60, 300]) expect(damageAt(INTERMISSION, d, false)).toBeGreaterThan(HEALTH.max); for (const w of [SNPR67, KAR98]) { expect(INTERMISSION.interval).toBeLessThan(w.interval); expect(INTERMISSION.aimTime).toBeLessThan(w.aimTime); expect(INTERMISSION.reload).toBeGreaterThan(w.reload); expect(INTERMISSION.hipSpread).toBeGreaterThan(w.hipSpread); expect(INTERMISSION.recoil[0][0]).toBeGreaterThan(w.recoil[0][0]); } expect(SNPR67.aimFov).toBeLessThan(INTERMISSION.aimFov); expect(KAR98.moveScale).toBeGreaterThan(INTERMISSION.moveScale); });
  it('spreads the picks evenly: no level that brings one comes up empty', () => { for (let l = 2; l <= TOP; l++) { const k = rewardAt(l)?.kind; if (k === 'pick' || k === 'gold') { expect(picksAt(l)).toBeGreaterThan(1); expect(picksAt(l)).toBeLessThan(7); } } });
});
