import { afterEach, describe, expect, it } from 'vitest';
import { LEVELS, callsign, mindOf, newMind, split } from '../src/net/crew';
import { decent, rude } from '../src/net/names';
import { readKit, readName, plain } from '../src/net/people';
import { shut, world, working, type Person } from './rooms_help';
import type { Engine } from '../src/net/engine';

afterEach(shut); const eng = (p: Person) => (p.room as unknown as { engine: Engine }).engine;
describe('computer players in public', () => {
  it('names are clean, fit, differ, and look like many hands made them', () => {
    const used = new Set(['matt']), all: string[] = []; for (let i = 0; i < 6000; i++) { const n = callsign(used); expect(used.has(n.toLowerCase())).toBe(false); used.add(n.toLowerCase()); all.push(n); expect(rude(n)).toBe(false); expect(decent(readName(n))).toBe(n); }
    const share = (f: RegExp) => all.filter((n) => f.test(n)).length / all.length; expect(all.some((n) => /bot\b|player|recruit/i.test(n))).toBe(false); expect(share(/^[a-z]+$/)).toBeGreaterThan(0.07); expect(share(/\d/)).toBeGreaterThan(0.2); expect(share(/\d/)).toBeLessThan(0.6); expect(share(/_/)).toBeGreaterThan(0.03); expect(share(/ /)).toBeGreaterThan(0.01); expect(share(/^[A-Z][a-z]+$/)).toBeGreaterThan(0.07);
  });
  it('skill runs from a bit under Easy to a bit over Normal, around Normal, and the same number makes the same one', () => {
    const all = Array.from({ length: 3000 }, (_, i) => mindOf(i * 7919)), L = all.map((m) => m.level), mean = L.reduce((a, b) => a + b, 0) / L.length; expect(mean).toBeGreaterThan(0.85); expect(mean).toBeLessThan(1.1); expect(Math.min(...L)).toBeGreaterThanOrEqual(LEVELS.low); expect(Math.min(...L)).toBeLessThan(0.1); expect(Math.max(...L)).toBeLessThanOrEqual(LEVELS.high);
    expect(mindOf(42)).toEqual(mindOf(42)); for (const m of all) { for (const v of [...m.skill.react, m.skill.error, m.skill.turn, ...m.skill.rest, m.skill.steady]) expect(v).toBeGreaterThan(0); expect(plain(readKit(plain(m.kit)))).toEqual(plain(m.kit)); expect(m.kit.guns[0].blast).toBeUndefined(); }
    expect(new Set(all.map((m) => m.kit.guns[0].id)).size).toBeGreaterThan(12); expect(new Set(all.map((m) => m.op)).size).toBe(6);
  });
  it('sides come out even', () => { const used = new Set<string>(); let off = 0; for (let i = 0; i < 200; i++) { const [a, b] = split(Array.from({ length: 7 }, () => newMind(used)), [3, 4], [1, 0]), sum = (l: typeof a) => l.reduce((n, m) => n + m.level, 0); expect([a.length, b.length]).toEqual([3, 4]); off += Math.abs(sum(a) + LEVELS.mid - sum(b)); } expect(off / 200).toBeLessThan(0.3); });
});
describe('a public room', () => {
  it('fills with computer players who stay who they are, come and go between matches, and give way', async () => {
    const w = await world({ public: true, seed: 11 }), h = w.person('Matt'), g = w.person('Danny'), x = w.person('Xan'); w.as(h, () => h.room.find('tdm', w.me('Matt'))); await w.run(6000); const E = eng(h), bots = () => E.match.players.filter((p) => p.bot), names = bots().map((p) => p.name); expect(new Set(names).size).toBe(7); expect(names.some((n) => ['Marlowe', 'Okafor', 'Reyes'].includes(n))).toBe(false);
    // somebody real turns up with a name a computer player has
    const same = names[0]; (g as { name: string }).name = same; w.as(g, () => g.room.find('any', w.me(same))); await w.run(9000); expect(E.match.players.filter((p) => p.name === same)).toHaveLength(1); expect(E.match.players.find((p) => p.name === same)!.bot).toBe(false); expect(E.match.players).toHaveLength(8); expect(await working(w, h, [g])).toEqual([]);
    // and leaves: the name goes with them
    const id = E.match.players.find((p) => p.name === same)!.id; w.as(g, () => g.room.leave()); await w.run(3000); const p = E.match.get(id)!; expect(p.bot).toBe(true); expect(p.name).not.toBe(same); expect(new Set(E.match.players.map((q) => q.name.toLowerCase())).size).toBe(8); expect(h.room.client!.match.get(id)!.name).toBe(p.name);
    // the next matches: mostly the same people, not all
    let kept = 0, all = 0; for (let i = 0; i < 6; i++) { const was = eng(h).match.players.filter((q) => q.bot).map((q) => q.name); w.as(h, () => h.room.again()); await w.run(1000); expect(h.room.others).toHaveLength(7); const next = [...h.room.others]; await w.run(16000); /* a vote to skip the map adds a few seconds */ for (let k = 0; k < 15 && !eng(h); k++) await w.run(1000); expect(eng(h).match.players.filter((q) => q.bot).map((q) => q.name).sort()).toEqual(next.sort()); kept += next.filter((n) => was.includes(n)).length; all += 7; const T = eng(h).match.players; expect(T.filter((q) => q.team === 0)).toHaveLength(4); }
    expect(kept / all).toBeGreaterThan(0.55); expect(kept / all).toBeLessThan(0.98);
    w.as(x, () => x.room.find('any', w.me('Xan'))); await w.run(9000); w.as(h, () => h.room.again()); await w.run(1500); expect(x.room.others).toHaveLength(6); expect(x.room.others).toEqual(h.room.others);
  }, 90000);
  it('a new host has the same computer players, and the old host’s name is gone soon after', async () => {
    const w = await world({ public: true, seed: 21 }), h = w.person('Matt'), g = w.person('Danny'); w.as(h, () => h.room.find('ffa', w.me('Matt'))); await w.run(6000); w.as(g, () => g.room.find('ffa', w.me('Danny'))); await w.run(9000); const was = eng(h).crew(); expect(was).toHaveLength(6);
    w.as(h, () => h.room.leave()); await w.run(6000); const now = eng(g).crew(); expect(now.map((m) => [m.name, m.seed, m.level])).toEqual(was.map((m) => [m.name, m.seed, m.level])); await w.run(16000); const all = g.room.client!.match.players.map((p) => p.name); expect(all).not.toContain('Matt'); expect(new Set(all).size).toBe(8);
  }, 60000);
  it('a private match keeps its own names and skill', async () => { const w = await world(), h = w.person('Host'); await w.lobby(h, [], { rivals: 7, mode: 'ffa' }); w.go(h); await w.run(4000); expect(eng(h).match.players.map((p) => p.name)).toContain('Marlowe'); expect(eng(h).crew()).toEqual([]); });
});
