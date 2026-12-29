import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL, PRIMARIES } from '../src/sim/weapons';
import { TICK } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { BOT_GEAR, GX, gearOf, kitOf, type GearId } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import type { GameMap } from '../src/sim/dockyard';
import type { Solid } from '../src/sim/solid';
import { Match, PRACTICE, TDM, type GameEvent } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';
import { WORDS } from '../src/net/wire';
import { standing } from '../src/sim/gear3';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 60, halfZ: 60, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const rules = { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 };
const make = (gear: GearId, solids: Solid[] = []) => { const m = new Match(flat(solids), rng(7), rules), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], 'frag', [], gear)); a.protection = 0; Object.assign(a, { x: 0, y: 0, z: 0, yaw: 0 }); return { m, a, log: [] as GameEvent[] }; };
type S = ReturnType<typeof make>;
const go = (s: S, seconds: number, c: Partial<Command> = {}, others: (p: Player) => Partial<Command> = () => ({})) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { s.m.step(new Map(s.m.players.map((p) => [p.id, { ...idle(p.yaw, p.pitch), ...(p === s.a ? { ...c, gear: !!c.gear && i === 0 } : others(p)) }]))); s.log.push(...s.m.events); s.m.events = []; } };
const wear = (s: S) => go(s, gearOf(s.a.kit.gear).rig + 0.05, { gear: true });
const add = (s: S, x: number, z: number, team = 1): Player => { const b = s.m.add('b' + s.m.players.length, team, false); Object.assign(b, { x, z, y: 0, yaw: 0, protection: 0 }); return b; };
const of = <T extends GameEvent['type']>(s: S, t: T) => s.log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === t);
const wall = (x: number, z: number, w: number, d: number, h = 4): Solid => ({ x, z, w, d, h, kind: 'w' });

describe('Mag Plate', () => {
  it('lands ahead of you on the floor, and an enemy on it can barely walk', () => {
    const s = make('plate'), b = add(s, 0, -3.6), mate = add(s, 1, -3.6, 0), far = add(s, 30, 0); wear(s); expect(s.m.plates.length).toBe(1); const P = s.m.plates[0];
    expect(P.z).toBeCloseTo(-GX.plate.out, 1); expect(P.y).toBe(0); expect(of(s, 'plate').some((e) => e.what === 'down')).toBe(true);
    const run = (q: Player) => { const z = q.z; go(s, 1, {}, (p) => (p === q ? { forward: 1, sprint: true } : {})); return Math.abs(q.z - z); };
    const slow = run(b), free = run(far); expect(b.drag).toBeGreaterThan(0); expect(b.sprinting).toBe(false); expect(slow).toBeLessThan(free * 0.4); expect(mate.drag).toBe(0); expect(of(s, 'plate').filter((e) => e.what === 'caught').length).toBe(1);
  });
  it('a jump on it is low', () => {
    const s = make('plate'), b = add(s, 0, -3.6); wear(s); go(s, 0.1); expect(standing(s.m.plates[0], b)).toBe(true); let h = 0;
    for (let i = 0; i < 40; i++) { go(s, TICK, {}, (p) => (p === b ? { jump: i === 0 } : {})); h = Math.max(h, b.y); } expect(h).toBeGreaterThan(0.05); expect(h).toBeLessThan(0.5);
  });
  it('stops at a wall, lasts its time even after you die, then goes', () => {
    const s = make('plate', [wall(0, -2.2, 8, 0.4)]); wear(s); expect(s.m.plates[0].z).toBeGreaterThan(-2); s.m.damage(s.a, add(s, 20, 20), 5000, false, { x: 0, y: 0, z: -1 }, { x: 0, y: 1.6, z: 0 }, 1, 'x', true); go(s, 1); expect(s.a.alive).toBe(false); expect(s.m.plates.length).toBe(1);
    go(s, GX.plate.life); expect(s.m.plates.length).toBe(0); expect(of(s, 'plate').some((e) => e.what === 'gone')).toBe(true);
  });
});

describe('Pulse Glasses', () => {
  it('four pulses, showing enemies through walls in range, never teammates or anyone too far', () => {
    const s = make('specs', [wall(0, -5, 20, 1, 6)]), b = add(s, 0, -12), mate = add(s, 3, -12, 0), gone = add(s, 0, -GX.specs.range - 5); wear(s); go(s, gearOf('specs').time);
    const seen = of(s, 'seen'), pulses = seen.filter((e) => e.foe < 0); expect(pulses.length).toBe(GX.specs.pulses); expect(seen.filter((e) => e.foe === b.id).length).toBe(GX.specs.pulses);
    expect(seen.some((e) => e.foe === mate.id || e.foe === gone.id)).toBe(false); expect(s.a.active).toBe(0); expect(s.a.felt).not.toBeNull();
  });
});

describe('both', () => {
  const NEW: GearId[] = ['plate', 'specs'];
  it('bots know them and use them', () => {
    for (const g of NEW) expect(BOT_GEAR).toContain(g);
    const map = MAPS[0], r = rng(5), m = new Match(map, r, { ...TDM, limit: 60, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([PRIMARIES[i % 4], PISTOL], 'frag', [], NEW[i % 2])), m, nav, NORMAL, r)), used = new Set<string>();
    for (let t = 0; t < 60 * 150; t++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'move' && e.what === 'geared') used.add(m.get(e.who)!.kit.gear); m.events = []; } expect([...used].sort()).toEqual([...NEW].sort());
  }, 120000);
  it('online: the plate shows on the other side and holds their feet; only the wearer gets the pulses', () => {
    expect(WORDS.length).toBeLessThan(256);
    for (const g of NEW) {
      const R = rng(4), map = flat(), m = new Match(map, R, { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 }), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: kitOf([AMX27, PISTOL], 'frag', [], g) })); for (const q of people) m.add(q.name, q.team, false, q.kit);
      Object.assign(m.get(0)!, { x: 0, z: 0, yaw: 0, protection: 0 }); Object.assign(m.get(1)!, { x: 0, z: -3.6, yaw: 0, protection: 0 });
      let t = 0; const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, m.rules, people, id, (a) => up.push([t + 5, a])); host.join(p, (a) => down.push([t + 5, a])); return { p, c, up, down }; }), got = [new Set<string>(), new Set<string>()]; let plated = 0, dragged = 0;
      const step = (press: (i: number) => Partial<Command>) => { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { while (e.down[0]?.[0] <= t) e.c.receive(e.down.shift()![1]); for (const v of e.c.frame()) got[i].add(v.type); e.c.press({ ...idle(e.c.me.yaw, 0), ...press(i) }); }); };
      for (let i = 0; i < 30; i++) step(() => ({})); Object.assign(m.get(1)!, { x: 0, z: -3.6, protection: 0 }); for (let i = 0; i < 260; i++) { step((w) => (w === 0 ? { gear: i === 0 } : {})); if (ends[1].c.match.plates.length) plated++; if (ends[1].c.me.drag > 0) dragged++; }
      if (g === 'plate') { expect(plated).toBeGreaterThan(100); expect(dragged).toBeGreaterThan(50); expect(got[1].has('plate')).toBe(true); } else { expect(got[0].has('seen')).toBe(true); expect(got[1].has('seen')).toBe(false); }
    }
  });
});
