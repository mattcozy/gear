import { describe, expect, it } from 'vitest';
import { ARSENAL } from '../src/sim/arsenal';
import { Bot, NORMAL } from '../src/sim/bot';
import { DOCKYARD } from '../src/sim/dockyard';
import { kitOf } from '../src/sim/kit';
import { TOP, picksAt, rewardAt } from '../src/sim/levels';
import { Match } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Space } from '../src/sim/solid';
import { PISTOL, PRIMARIES, WEAPONS } from '../src/sim/weapons';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
describe('the second set of guns', () => {
  it('all sit in the picker, in their factory look, each with its own name', () => { expect(PRIMARIES.length).toBe(12); expect(new Set(PRIMARIES.map((w) => w.id)).size).toBe(12); for (const w of ARSENAL) { expect(WEAPONS[w.id]).toBe(w); expect(w.camo).toBe('issue'); } });
  it('bots kill with every one of them', () => {
    const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1)), r = rng(5), m = new Match(DOCKYARD, r), bots = [...ARSENAL, ARSENAL[0]].map((w, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([w, PISTOL])), m, nav, NORMAL, r)), shots = new Map<string, number>();
    for (let i = 0; i < 60 * 240; i++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'shot') { const id = m.get(e.who)!.weapon.id; shots.set(id, (shots.get(id) ?? 0) + 1); } m.events = []; }
    for (const w of ARSENAL) { expect(shots.get(w.id) ?? 0, w.name).toBeGreaterThan(3); expect(bots.filter((b) => b.me.kit.guns[0].id === w.id).reduce((n, b) => n + b.me.kills, 0), w.name).toBeGreaterThan(0); }
  }, 60000);
  it('spreads the picks evenly: no level that brings one comes up empty', () => { for (let l = 2; l <= TOP; l++) { const k = rewardAt(l)?.kind; if (k === 'pick' || k === 'gold') { expect(picksAt(l)).toBeGreaterThan(1); expect(picksAt(l)).toBeLessThan(4); } } });
});
