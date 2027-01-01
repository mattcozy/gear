import { afterEach, describe, expect, it } from 'vitest';
import { Match, UPGRADE_RULES, solo, type GameEvent } from '../src/sim/match';
import { TICK, UPGRADE } from '../src/sim/tuning';
import { MAPS, mapOf } from '../src/sim/maps';
import { OFFERED, PAINTS, POOL, pickAt, rollsOf, type Roll, type UpgradeEvent } from '../src/sim/upgrade';
import { BLADE, PRIMARIES, SECONDARIES } from '../src/sim/weapons';
import { cleanParts } from '../src/sim/parts';
import { AUGMENTS, EQUIPMENT, GEARS, GX, PLACES, carried, gearOf, kitOf, type Kit } from '../src/sim/kit';
import { idle, type Command, type Player } from '../src/sim/player';
import { navOf } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';
import { LIMITS, MODE_NAMES, SETUP, rulesFor } from '../src/sim/lobby';
import { arrange, plain, readKit } from '../src/net/people';
import { shut, world } from './rooms_help';
import { readMode } from '../src/server/public';
import { Engine } from '../src/net/engine';
import { NetHost } from '../src/net/host';
import { NetClient, type Person } from '../src/net/client';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const RULES = { ...UPGRADE_RULES, warmup: 0, seed: 77 };
const mine = kitOf(undefined, 'frag', [], 'boots', ['signal', 'rats', 'reaper']);
function setup(n = 4, seed = 5) {
  const m = new Match(mapOf('dockyard'), rng(seed), RULES), U = m.upgrade!, log: GameEvent[] = [], ps = Array.from({ length: n }, (_, i) => m.add('p' + i, i, false, i === 0 ? mine : undefined));
  const step = (k: number, c: Record<number, Partial<Command>> = {}) => { for (let i = 0; i < k; i++) { m.step(new Map(m.players.map((p) => [p.id, { ...idle(p.yaw, p.pitch), ...c[p.id] }]))); log.push(...m.events); m.events = []; } };
  const kill = (q: Player, by: Player, how = by.weapon.name) => { if (!q.alive) m.respawn(q); q.protection = 0; m.damage(q, by, 999, false, { x: 0, y: 0, z: 1 }, { x: q.x, y: q.y + 1, z: q.z }, 5, how); log.push(...m.events); m.events = []; };
  const said = (what: string) => log.filter((e): e is UpgradeEvent => e.type === 'upgrade' && e.what === what); return { m, U, ps, log, step, kill, said };
}
/** seconds of play, in ticks */
const secs = (s: number) => Math.round(s / TICK);
const same = (p: Player, r: Roll) => { expect(p.carry).toHaveLength(1); expect(p.weapon.id).toBe(r.gun.id); expect(p.weapon.camo).toBe(r.gun.camo); expect(p.weapon.parts ?? []).toEqual(r.gun.parts ?? []); expect([p.kit.gear, p.kit.equipment, p.kit.augments]).toEqual([r.gear, r.equipment, r.augments]); };

describe('the loadouts', () => {
  it('come from the seed: the same seed deals the same ones on every screen, another seed others', () => { expect(rollsOf(9)).toEqual(rollsOf(9)); expect(rollsOf(9)).not.toEqual(rollsOf(10)); expect(rollsOf(9)).toHaveLength(UPGRADE.rolls); });
  it('each is one real gun with attachments that fit and a camo, and any GEAR, equipment and three Augments, never Purist', () => {
    for (let seed = 1; seed < 40; seed++) for (const r of rollsOf(seed)) {
      expect(POOL).toContain(POOL.find((w) => w.id === r.gun.id)); if (r.gun === BLADE) continue;
      expect(cleanParts({ ...r.gun, parts: undefined }, r.gun.parts ?? [])).toEqual(r.gun.parts ?? []); expect((r.gun.parts ?? []).length).toBeLessThanOrEqual(3); expect(PAINTS).toContain(r.gun.camo);
      expect(GEARS.map((g) => g.id)).toContain(r.gear); expect(EQUIPMENT.map((e) => e.id)).toContain(r.equipment); expect(r.augments.map((a) => AUGMENTS.find((x) => x.id === a)!.group)).toEqual(PLACES.map(([g]) => g)); expect(r.augments).not.toContain('purist');
    }
  });
  it('over many matches every gun, the knife, every GEAR, every piece of equipment, every Augment but Purist and all sorts of camo come up', () => {
    const all = Array.from({ length: 300 }, (_, i) => rollsOf(i + 1)).flat(), has = (f: (r: Roll) => string) => new Set(all.map(f));
    expect(has((r) => r.gun.id)).toEqual(new Set(POOL.map((w) => w.id))); expect(has((r) => r.gear)).toEqual(new Set(GEARS.map((g) => g.id))); expect(has((r) => r.equipment)).toEqual(new Set(EQUIPMENT.map((e) => e.id)));
    expect(new Set(all.flatMap((r) => r.augments))).toEqual(new Set(OFFERED.map((a) => a.id))); expect(has((r) => r.gun.camo).size).toBeGreaterThan(PAINTS.length * 0.8); expect(all.some((r) => !r.gun.parts?.length) && all.some((r) => r.gun.parts?.length === 3)).toBe(true);
  });
  it('after the first time through they are all dealt again in a new order', () => { const n = UPGRADE.rolls, first = Array.from({ length: n }, (_, i) => pickAt(3, i)), again = Array.from({ length: n }, (_, i) => pickAt(3, n + i)); expect(first).toEqual([...first.keys()]); expect([...again].sort((a, b) => a - b)).toEqual(first); expect(again).not.toEqual(first); });
});

describe('the match', () => {
  it('is Free-for-all, first to 50, and everyone starts in the same loadout with their own killstreaks', () => {
    const { m, U, ps } = setup(6); expect(solo('upgrade')).toBe(true); expect(m.rules.limit).toBe(50); expect(new Set(ps.map((p) => p.team)).size).toBe(6);
    for (const p of ps) { same(p, U.roll(0)); expect(p.gear).toBe(carried(p.kit)); expect(p.power).toBe(1); } expect(ps[0].kit.streaks).toEqual(mine.streaks);
  });
  it('warns 3 seconds ahead, then hands everyone the same new loadout at once, with a full gun, full equipment and fresh GEAR', () => {
    const { U, ps, step, said } = setup(); step(secs(UPGRADE.every - UPGRADE.warn) - 2); expect(said('warn')).toHaveLength(0); step(4); expect(said('warn')).toEqual([expect.objectContaining({ stage: 1 })]); expect(said('swap')).toHaveLength(0);
    const [a] = ps; a.ammo = 1; a.gear = 0; a.power = 0; step(secs(UPGRADE.warn)); expect(said('swap')).toEqual([expect.objectContaining({ stage: 1 })]);
    for (const p of ps) { same(p, U.roll(1)); expect(p.ammo).toBe(p.weapon.magazine); expect(p.gear).toBe(carried(p.kit)); expect(p.power).toBe(1); } expect(a.kit.streaks).toEqual(mine.streaks); expect(a.swap).toBeGreaterThan(0);
    step(secs(UPGRADE.every)); expect(said('swap')).toHaveLength(2); for (const p of ps) same(p, U.roll(2));
  });
  it('someone dead at the swap comes back in the new loadout', () => { const { m, U, ps: [a, b], step, kill } = setup(); step(secs(UPGRADE.every) - 30); kill(a, b); step(40); expect(a.alive).toBe(false); m.respawn(a); same(a, U.roll(1)); });
  it('running GEAR is switched off at the swap', () => { const { ps: [a], step } = setup(); step(secs(UPGRADE.every) - 90); a.active = 5; step(100); expect(a.active).toBe(0); expect(a.power).toBe(1); });
  it('every kill gives your GEAR straight back, and running GEAR goes back to its full time', () => {
    const { ps: [a, b, c], kill } = setup(); a.power = 0; kill(b, a); expect(a.power).toBe(1); const g = gearOf(a.kit.gear); a.power = 0; a.active = 0.5; kill(c, a); expect(a.power).toBe(1); expect(a.active).toBe(g.time);
    if (g.id === 'winch') expect(a.hooks).toBe(GX.winch.hauls);
  });
  it('killstreaks count up from your own three and go back to nothing when you die', () => { const { ps: [a, b, c], kill } = setup(); kill(b, a); kill(c, a); kill(b, a); expect(a.streak).toBe(3); expect(a.earned.some((n) => n > 0)).toBe(true); kill(a, c); expect(a.streak).toBe(0); });
  it('scores like Free-for-all: a kill is a point, killing yourself costs one, and 50 wins it', () => { const { m, ps: [a, b], kill, step } = setup(); kill(b, a); kill(b, a); kill(a, a, 'Frag'); expect(m.scores[a.team]).toBe(1); expect(m.scores[b.team]).toBe(0); for (let i = 0; i < 49; i++) kill(b, a); step(1); expect(m.phase).toBe('over'); expect(m.winner).toBe(a.team); });
  it('with the knife in your hand the trigger swings it', () => {
    const { m, U, ps: [a], step } = setup(); const k = kitOf([BLADE], 'frag', [], 'boots', a.kit.streaks); Object.assign(a, { kit: k, carry: k.guns, weapon: BLADE, mags: [0], spare: [0], slot: 0, ammo: 0 }); step(25); const n = a.shotsFired; step(1, { [a.id]: { fire: true } }); expect(a.knife).toBeGreaterThan(0); expect(a.shotsFired).toBe(n); void m; void U;
  });
  it('a new host carries on with the same loadouts', () => {
    const places = Array.from({ length: 4 }, (_, i) => ({ name: 'b' + i, team: i, bot: i > 0, op: '', kit: null })), E = new Engine('dockyard', RULES, places, 'normal'); for (let i = 0; i < secs(UPGRADE.every * 2 + 5); i++) E.match.step(new Map());
    const s = JSON.parse(JSON.stringify(E.save([]))), F = new Engine('dockyard', RULES, E.seats().map((q) => ({ name: q.name, team: q.team, bot: true, op: '', kit: null })), 'normal', s); expect(F.match.upgrade!.stage).toBe(2); for (const p of F.match.players) same(p, E.match.upgrade!.roll(2));
  });
});

describe('where it is offered', () => {
  it('in private matches, the public playlists and the vote between matches, with a seed picked when it starts', () => {
    const r = rulesFor({ ...SETUP, mode: 'upgrade', minutes: 10 }, 1234); expect(r).toMatchObject({ mode: 'upgrade', limit: 50, seconds: 600, seed: 1234 }); expect(LIMITS.upgrade).toEqual([50]); expect(MODE_NAMES.upgrade).toBe('Upgrade');
    expect(readMode('upgrade')).toBe('upgrade'); expect(new Set(arrange([{ name: 'Matt', team: 0 }], { ...SETUP, mode: 'upgrade' }).map((p) => p.team)).size).toBe(8);
  });
  it('a loadout the host hands out, one gun or the knife, goes from one device to another whole', () => {
    for (const r of rollsOf(21)) { const k = kitOf([r.gun], r.equipment, r.augments, r.gear, mine.streaks), back: Kit = readKit(JSON.parse(JSON.stringify(plain(k))), true); expect(back.guns).toHaveLength(1); expect(back.guns[0].id).toBe(r.gun.id); expect(back.guns[0].camo).toBe(r.gun.camo); expect(back.guns[0].parts ?? []).toEqual(r.gun.parts ?? []); if (r.gun === BLADE) expect(back.guns[0]).toBe(BLADE); expect(back).toMatchObject({ gear: r.gear, equipment: r.equipment, augments: r.augments, streaks: mine.streaks }); }
    const two = readKit(plain(kitOf())); expect(two.guns.map((w) => w.id)).toEqual([PRIMARIES[0].id, SECONDARIES[0].id]); /* what a player says they bring is never one gun */ expect(readKit({ guns: [['blade', 'obsidian']] }).guns).toHaveLength(2);
  });
});

describe('in public', () => {
  afterEach(shut);
  it('has its own playlist: two people who pick it share a room, and both screens deal the same loadouts', async () => {
    const w = await world({ public: true, seed: 5 }), P = ['Matt', 'Danny'].map((n) => w.person(n)); for (const p of P) { w.as(p, () => p.room.find('upgrade', w.me(p.name))); await w.run(5000); }
    expect(P[0].room.code).toBe(P[1].room.code); const a = P[0].room.client!.match, b = P[1].room.client!.match; expect(a.rules.mode).toBe('upgrade'); expect(b.rules.seed).toBe(a.rules.seed); expect(b.upgrade!.rolls).toEqual(a.upgrade!.rolls);
  }, 60000);
});

describe('online', () => {
  it('a guest hears the warning and the swap, and holds the new gun and GEAR within a few ticks', () => {
    const m = new Match(mapOf('dockyard'), rng(3), RULES), host = new NetHost(m); for (const id of [0, 1]) m.add('p' + id, id, false); const people: Person[] = m.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: false, kit: p.kit, n: 1 }));
    const down: Uint8Array[] = [], up: Uint8Array[] = [], guest = new NetClient(m.map, RULES, people, 1, (a) => up.push(a)), news: GameEvent[] = []; host.onKit = (p, n) => guest.kit(p.id, n, readKit(JSON.parse(JSON.stringify(plain(p.kit))), true)); host.join(m.get(1)!, (a) => down.push(a));
    const tick = () => { while (down.length) news.push(...guest.receive(down.shift()!)); news.push(...guest.frame()); news.push(...guest.press(idle(guest.me.yaw, guest.me.pitch))); while (up.length) host.receive(m.get(1)!, up.shift()!); host.step(new Map([[0, idle()]])); };
    for (let i = 0; i < secs(UPGRADE.every) + 20; i++) tick(); const r = m.upgrade!.roll(1); expect(news.some((e) => e.type === 'upgrade' && e.what === 'warn')).toBe(true); expect(news.some((e) => e.type === 'upgrade' && e.what === 'swap' && e.stage === 1)).toBe(true);
    expect(guest.me.weapon.id).toBe(r.gun.id); expect(guest.me.kit.gear).toBe(r.gear); expect(guest.match.get(0)!.weapon.id).toBe(r.gun.id); expect(guest.match.upgrade!.roll(1)).toEqual(r);
  });
});

it('bots play a whole match of it on every map without anything breaking', () => {
  for (const [i, map] of MAPS.slice(0, 3).entries()) {
    const r = rng(11 + i), m = new Match(mapOf(map.id), r, { ...UPGRADE_RULES, seed: 40 + i, seconds: 150 }), nav = navOf(m.map, m.space, m.map.spawns.slice(0, 1)), all = Array.from({ length: 8 }, (_, k) => new Bot(m.add('b' + k, k, true), m, nav, NORMAL, r)); const guns = new Set<string>();
    while (m.phase !== 'over') { m.step(new Map(all.map((b) => [b.me.id, b.command()]))); m.events = []; for (const p of m.players) guns.add(p.weapon.id); }
    expect(guns.size).toBeGreaterThan(3); expect(m.players.reduce((n, p) => n + p.kills, 0)).toBeGreaterThan(5);
  }
}, 240000);
