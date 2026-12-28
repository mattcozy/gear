import { describe, expect, it } from 'vitest';
import { readKit } from '../src/net/people';
import { kitOf } from '../src/sim/kit';
import { PART_KILLS } from '../src/sim/levels';
import { Match } from '../src/sim/match';
import { PACKED, PAIR, cleanParts, packParts, partsFor, unpackParts, withParts } from '../src/sim/parts';
import { idle, spreadOf, type Command, type Player } from '../src/sim/player';
import { TICK } from '../src/sim/tuning';
import { PISTOL, PRIMARIES, WEAPONS } from '../src/sim/weapons';
import { MAPS } from '../src/sim/maps';

const ONE = WEAPONS.strgr, TWO = withParts(ONE, ['dual']), rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
function alone(gun = TWO, gear = 'boots', seed = 3) { const m = new Match(MAPS[0], rng(seed)), p = m.add('a', 0, false, kitOf([gun, PISTOL], 'frag', [], gear as never)); m.step(new Map()); let g = 0; while (!p.alive && g++ < 600) m.step(new Map()); go(m, p, 1); return { m, p }; }
function go(m: Match, p: Player, secs: number, c: Partial<Command> = {}) { let shots = 0; for (let i = 0; i < Math.round(secs / TICK); i++) { m.step(new Map([[p.id, { ...idle(p.yaw, p.pitch), ...c }]])); shots += m.events.filter((e) => e.type === 'shot' && e.who === p.id).length; m.events = []; } return shots; }

describe('Sub-STG', () => {
  it('is an SMG, with its own attachments all earnable', () => { expect(PRIMARIES).toContain(ONE); expect(ONE.category).toBe('SMG'); expect(partsFor(ONE).length).toBeLessThanOrEqual(PART_KILLS.length); });
  it('only it can be carried as a pair', () => { for (const w of Object.values(WEAPONS)) expect(partsFor(w).some((p) => p.id === 'dual'), w.id).toBe(w === ONE); expect(cleanParts(PISTOL, ['dual'])).toEqual([]); });
});
describe('dual wield', () => {
  it('leaves no room for a sight or a laser, and still takes the rest', () => { expect(cleanParts(ONE, ['dot', 'dual'])).toEqual(['dual']); expect(cleanParts(ONE, ['laser', 'dual']).length).toBe(1); expect(cleanParts(ONE, ['dot', 'silencer', 'mag', 'dual'])).toEqual(['silencer', 'mag', 'dual']); });
  it('fits in the number that goes online', () => { for (const a of [null, 'silencer', 'barrel']) for (const b of [null, 'mag']) { const g = cleanParts(ONE, [a, b, 'dual']), n = packParts(g); expect(n).toBeLessThan(PACKED); expect(unpackParts(n)).toEqual(g); } expect(withParts(ONE, ['mag', 'dual']).magazine).toBeLessThan(256); });
  it('reaches friends as a pair', () => { expect(readKit({ guns: [['strgr', 'red', packParts(['dot', 'dual'])], ['pistol', 'gold']] }).guns[0].parts).toEqual(['dual']); });
  it('fires about 1.75 times as fast as one, from twice the rounds', () => { const a = alone(ONE), b = alone(TWO), n = go(a.m, a.p, 0.9, { fire: true }), k = go(b.m, b.p, 0.9, { fire: true }); expect(k / n).toBeGreaterThan(1.6); expect(k / n).toBeLessThan(1.9); expect(TWO.magazine).toBe(ONE.magazine * 2); expect(b.p.ammo).toBe(TWO.magazine - k); });
  it('reloads both together, and takes longer over it', () => { const { m, p } = alone(); go(m, p, 0.5, { fire: true }); const had = p.ammo; go(m, p, TICK, { reload: true }); expect(p.reloadAll).toBeGreaterThan(ONE.reload * 1.4); go(m, p, p.reloadAll - 0.1); expect(p.ammo).toBe(had); go(m, p, 0.2); expect(p.ammo).toBe(TWO.magazine); });
  it('spreads wider than one, opens up while firing even with the aim button down, and aiming only trims it', () => {
    const a = alone(ONE), b = alone(), aim = alone(); expect(spreadOf(b.p)).toBeGreaterThan(spreadOf(a.p) * 1.3); const first = spreadOf(b.p); go(b.m, b.p, 0.6, { fire: true }); expect(spreadOf(b.p)).toBeGreaterThan(first * 1.6);
    go(aim.m, aim.p, 0.6, { aim: true }); const t = spreadOf(aim.p); expect(t).toBeLessThan(first); expect(t).toBeGreaterThan(first * 0.6); go(aim.m, aim.p, 0.6, { aim: true, fire: true }); expect(spreadOf(aim.p)).toBeGreaterThan(t * 1.4);
  });
  it('drops to one gun at its own pace behind a Riot Sleeve', () => { const { m, p } = alone(TWO, 'sleeve'); p.guard = 100; p.active = 5; const n = go(m, p, 0.6, { fire: true }), q = alone(TWO), k = go(q.m, q.p, 0.6, { fire: true }); expect(k / n).toBeGreaterThan(PAIR * 0.88); });
  it('comes out the same every run', () => { const run = () => { const { m, p } = alone(TWO, 'boots', 9); go(m, p, 0.7, { fire: true, forward: 1 }); go(m, p, 0.3, { reload: true }); go(m, p, 0.4, { swap: true }); return JSON.stringify([p.x, p.z, p.ammo, p.mags, p.bloom, p.kickUp, p.fireWait, p.reload]); }; expect(run()).toBe(run()); });
});
describe('AN-94', () => {
  it('survives its aim settling between the two rounds that leave together', () => { const { m, p } = alone(WEAPONS.an94); go(m, p, TICK, { fire: true }); for (let i = 0; i < 30; i++) { p.shots = 0; go(m, p, TICK, { fire: true }); expect(Number.isFinite(p.kickUp + p.kickRight)).toBe(true); } });
});
