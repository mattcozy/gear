import { describe, expect, it } from 'vitest';
import { AMX27, BUCKER, PISTOL, SNPR67, type Weapon } from '../src/sim/weapons';
import { TICK } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { kitOf, type EquipId, type GearId } from '../src/sim/kit';
import type { GameMap } from '../src/sim/dockyard';
import { Match, PRACTICE, type GameEvent } from '../src/sim/match';
import { KILL_POINTS, MEDALS, award, newTally, type KillFacts, type MedalId } from '../src/sim/medals';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat: GameMap = { id: 't', name: 't', halfX: 60, halfZ: 60, solids: [], spawns: [{ x: 0, y: 0, z: 50, yaw: 0 }], targets: [], side: 'x', home: 1 };
type Kill = Extract<GameEvent, { type: 'kill' }>;
/** you at the middle looking down -z, one enemy `far` metres ahead */
const duel = (far: number, gun: Weapon = AMX27, equip: EquipId = 'frag', gear: GearId = 'boots') => {
  const m = new Match(flat, rng(7), { ...PRACTICE, mode: 'tdm', limit: 999, seconds: 9999 }), a = m.add('a', 0, false, kitOf([gun, PISTOL], equip, [], gear)), b = m.add('b', 1, false, kitOf()), kills: Kill[] = [];
  Object.assign(a, { x: 0, y: 0, z: 0, yaw: 0, protection: 0 }); Object.assign(b, { x: 0, y: 0, z: -far, protection: 0 });
  const go = (seconds: number, c: Partial<Command> = {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { m.step(new Map([[a.id, { ...idle(0, c.pitch ?? 0), ...c, melee: !!c.melee && i === 0 }]])); for (const e of m.events) if (e.type === 'kill') kills.push(e); m.events = []; } return kills; };
  const back = (p: Player, x: number, z: number) => { m.respawn(p); Object.assign(p, { x, y: 0, z, protection: 0 }); }; return { m, a, b, go, kills, back };
};
const facts = (o: Partial<KillFacts> = {}): KillFacts => ({ victim: 1, time: 100, head: false, weapon: 'AMX 27', distance: 8, health: 100, geared: false, victimGeared: false, ...o });
const one = (o: Partial<KillFacts> = {}): MedalId[] => award(newTally(), facts(o)).medals;

describe('points and medals', () => {
  it('a plain kill pays 100 and no medal, and the event says how far it was', () => {
    const s = duel(8); s.b.health = 20; const [k] = s.go(0.6, { aim: true, fire: true, pitch: -0.08 }); expect(k).toMatchObject({ points: KILL_POINTS, medals: [], head: false }); expect(k.distance).toBeCloseTo(8, 1); expect(s.m.tally(s.a).points).toBe(100); expect(s.m.tally(s.b).points).toBe(0);
  });
  it('High Mark: a headshot from a pulled trigger, never from auto-fire', () => {
    const shot = (assisted: boolean) => { const s = duel(8); s.go(0.3, { aim: true }); s.b.health = 20; return s.go(0.2, { aim: true, fire: true, assisted, pitch: Math.atan2(1.63 - 1.6, 8) })[0]; };
    expect(shot(false)).toMatchObject({ head: true, medals: ['high'], points: 125 }); expect(shot(true)).toMatchObject({ head: false, medals: [], points: 100 });
  });
  it('Far Reach: 30 metres and up, for things you aim', () => {
    const s = duel(34, SNPR67); s.go(0.6, { aim: true }); expect(s.go(0.2, { aim: true, fire: true, pitch: -0.015 })[0].medals).toEqual(['far']); expect(one({ distance: 29.9 })).toEqual([]); expect(one({ distance: 40, weapon: 'Landmine' })).toEqual(['deliver']); expect(one({ distance: 31, weapon: 'Throwing knife' })).toEqual(['close', 'far']);
  });
  it('Close Work and Delivered: blades, blasts and traps', () => {
    expect(duel(1.4).go(0.6, { melee: true })[0]).toMatchObject({ weapon: 'Knife', medals: ['close'] });
    const f = duel(5, BUCKER); f.b.health = 30; f.go(0.3); expect(f.go(2, { fire: true })[0]).toMatchObject({ weapon: 'Virtual Bucker', medals: ['deliver'] });
    for (const weapon of ['Frag', 'Thermite', 'Landmine', 'Broken glass']) expect(one({ weapon })).toEqual(['deliver']);
  });
  it('Evened Up: whoever killed you last, once', () => {
    const s = duel(1.4), hit = (q: Player, by: Player) => { q.protection = 0; (s.m as any).damage(q, by, 1000, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 1, 'AMX 27'); return (s.m.events.filter((e) => e.type === 'kill') as Kill[]).pop()!; };
    expect(hit(s.a, s.b).medals).toEqual([]); expect(s.m.tally(s.a).killedBy).toBe(s.b.id); s.back(s.a, 0, 0); expect(hit(s.b, s.a).medals).toEqual(['even']); s.m.time += 20; s.back(s.b, 0, -2); expect(hit(s.b, s.a).medals).toEqual([]);
  });
  it('In Gear and Unplugged: GEAR is read before death switches it off', () => {
    const s = duel(1.4); s.a.active = s.b.active = 8; const [k] = s.go(0.6, { melee: true }); expect(k.medals).toEqual(['unplug', 'ingear', 'close']); expect(k.points).toBe(225); expect(s.b.active).toBe(0);
  });
  it('Last Thread: under 20 health, and you have to be alive', () => { expect(one({ health: 19 })).toEqual(['thread']); expect(one({ health: 20 })).toEqual([]); expect(one({ health: 0, weapon: 'Landmine' })).toEqual(['deliver']); });
  it('Two Down and Clear the Room: each kill counts once', () => {
    const run = (...at: number[]) => { const t = newTally(); return at.map((time) => award(t, facts({ time })).medals.join()); };
    expect(run(0, 4)).toEqual(['', 'two']); expect(run(0, 4.1)).toEqual(['', '']); expect(run(0, 2, 6)).toEqual(['', 'two', 'room']); expect(run(0, 3.5, 7, 10.5)).toEqual(['', 'two', '', 'two']); expect(run(0, 1, 2, 3, 4)).toEqual(['', 'two', 'room', '', 'two']); expect(run(0, 5, 6)).toEqual(['', '', 'room']);
  });
  it('blowing yourself up pays nothing and is nobody’s kill', () => {
    const s = duel(30, AMX27, 'frag'); s.go(0.1); const [k] = s.go(3, { equip: true }); expect(k).toMatchObject({ who: s.a.id, by: s.a.id, points: 0, medals: [] }); expect(s.m.tally(s.a)).toMatchObject({ points: 0, killedBy: -1 });
  });
  it('the match sheet adds up: points, medals, the minutes you fought in, and who won', () => {
    const s = duel(1.4); s.go(0.6, { melee: true }); s.go(70); s.b.respawn = 99; s.m.scores[0] = 999; s.go(0.1); const mine = s.m.sheet(s.a), theirs = s.m.sheet(s.b); expect(mine).toMatchObject({ points: 125, kills: 1, medals: { close: 1 }, minutes: [true, false], won: true, draw: false }); expect(theirs).toMatchObject({ points: 0, won: false, minutes: [false, false] }); s.go(120); expect(s.m.sheet(s.a).minutes.length).toBe(2);
  });
  it('knows when an enemy is close enough to offer the knife', () => { const c = duel(2.8); expect(c.m.knifeNear(c.a)).toBe(true); const s = duel(4.5); expect(s.m.knifeNear(s.a)).toBe(false); s.b.z = 2; expect(s.m.knifeNear(s.a)).toBe(false); });
  it('every medal is described and worth 25, 50 or 100', () => { expect(MEDALS.length).toBe(10); for (const m of MEDALS) { expect(m.about.length).toBeGreaterThan(15); expect([25, 50, 100]).toContain(m.points); } });
});
