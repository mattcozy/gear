import { describe, expect, it } from 'vitest';
import { BLOOM, idle, spreadOf } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { blank, clean, ownsPart, partAt, partsOwned, PART_KILLS } from '../src/sim/levels';
import { LIMITS, SETUP, WERE } from '../src/sim/lobby';
import { MAPS } from '../src/sim/maps';
import { FFA, Match, TDM } from '../src/sim/match';
import { partsFor } from '../src/sim/parts';
import { AMX27, PISTOL, PRIMARIES, S769 } from '../src/sim/weapons';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const live = (rules = TDM, map = MAPS[0]) => new Match(map, rng(4), { ...rules, warmup: 0 });
const run = (m: Match, n: number, c: Map<number, ReturnType<typeof idle>> = new Map()) => { for (let i = 0; i < n; i++) m.step(c); };

describe('throwing knives', () => {
  const setup = (up = 0) => { const m = live(), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], 'tknife')), b = m.add('b', 1, false, kitOf([AMX27, PISTOL], 'tknife')); const s = m.map.spawns[0]; Object.assign(b, { x: s.x, y: s.y, z: s.z, gear: 0 }); Object.assign(a, { x: -s.x, z: -s.z, gear: 0 }); m.things.push({ id: 999, kind: 'tknife', who: a.id, x: s.x + 1.2, y: s.y + 0.05 + up, z: s.z, vx: 0, vy: 0, vz: 0, age: 1, stuck: 0.2, yaw: 0, pitch: 0, tick: 0 }); return { m, a, b }; };
  it('go to whoever carries knives and walks up, not only to who threw them', () => { const { m, b } = setup(); run(m, 3); expect(b.gear).toBe(1); expect(m.things).toHaveLength(0); });
  it('stay put when your hand is full', () => { const { m, b } = setup(); b.gear = 1; run(m, 3); expect(m.things).toHaveLength(1); });
  it('drop when they are stuck out of reach, and hurt nobody on the way down', () => { const { m, b } = setup(3.2); run(m, 120); expect(b.alive).toBe(true); expect(b.gear).toBe(1); });
});
describe('hip fire', () => {
  const open = (w: typeof AMX27, aim: boolean) => { const m = live(), a = m.add('a', 0, false, kitOf([w, PISTOL])); run(m, 90); const one = spreadOf(a); run(m, 60, new Map([[a.id, { ...idle(a.yaw, 0), fire: true, aim }]])); return { one, many: spreadOf(a), a, m }; };
  it('opens up while you hold the trigger and closes once you let go', () => { const { one, many, a, m } = open(AMX27, false); expect(many / one).toBeGreaterThan(1.9); expect(many / one).toBeLessThan(1 + BLOOM.by['Assault rifle']! + 0.2); run(m, 40); expect(spreadOf(a)).toBeCloseTo(one, 4); });
  it('never touches aimed fire or shotguns', () => { const r = open(AMX27, true); expect(r.many).toBeLessThan(r.one * 0.3); const s = open(S769, false); expect(s.many).toBeCloseTo(s.one, 4); });
});
describe('coming back to life', () => {
  it('every map has at least 30 places, all with room to stand', () => { for (const map of MAPS) { const m = live(TDM, map); expect(map.spawns.length, map.name).toBeGreaterThanOrEqual(30); for (const s of map.spawns) expect(m.space.blocked(s.x, s.y, s.z, 1.78), `${map.name} ${s.x},${s.z}`).toBe(false); } });
  it('is never in plain view of an enemy when somewhere else is free', () => { for (const map of MAPS) for (const rules of [TDM, FFA]) { const m = live(rules, map), r = rng(8), all = Array.from({ length: 6 }, (_, i) => m.add('p' + i, rules === FFA ? i : i % 2, false)); m.time = 20; let seen = 0; for (let k = 0; k < 60; k++) { for (const p of all) { const s = map.spawns[Math.floor(r() * map.spawns.length)]; Object.assign(p, { x: s.x, y: s.y, z: s.z, alive: true }); } m.time += 9; all[0].alive = false; const s = m.pickSpawn(all[0]); if (all.some((q, i) => i && q.team !== all[0].team && m.space.clear({ x: s.x, y: s.y + 1.6, z: s.z }, { x: q.x, y: q.y + 1.6, z: q.z }))) seen++; } expect(seen, map.name).toBeLessThan(4); } });
});
describe('attachments', () => {
  const save = (gun: string, n: number, kept: string[] = []) => ({ ...blank(), by: { 'dev-0001': { p: 0, g: { [gun]: n } } }, kept });
  it('are earned one after another, by kills with that gun alone', () => { for (const w of PRIMARIES) partsFor(w).forEach((p, i) => { expect(ownsPart(save(w.id, PART_KILLS[i] - 1), w.id, p.id)).toBe(false); expect(ownsPart(save(w.id, PART_KILLS[i]), w.id, p.id)).toBe(true); expect(ownsPart(save('pistol', 999), w.id, p.id)).toBe(false); }); });
  it('kills on two devices count together', () => { const s = save('m4', 3); (s.by as Record<string, unknown>)['dev-0002'] = { p: 0, g: { m4: 3 } }; expect(ownsPart(s, 'm4', 'dot')).toBe(true); });
  it('what you had before stays yours, through a save and back', () => { const s = clean(save('m4', 0, ['m4:feed'])); expect(ownsPart(s, 'm4', 'feed')).toBe(true); expect(partsOwned(s)).toEqual(['m4:feed']); });
  it('nothing that fits no gun can be earned', () => { expect(partAt('769', 'mag')).toBe(Infinity); expect(partAt('nope', 'dot')).toBe(Infinity); });
});
it('score limits: each old choice has a higher one, and the usual one is on offer', () => { for (const k of ['tdm', 'ffa'] as const) { WERE[k].forEach((n, i) => expect(LIMITS[k][i]).toBeGreaterThan(n)); expect(LIMITS[k]).toContain(SETUP.limit[k]); } expect(TDM.limit).toBe(SETUP.limit.tdm); expect(FFA.limit).toBe(SETUP.limit.ffa); });
