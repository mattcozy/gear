import { describe, expect, it } from 'vitest';
import { GUN_LADDER, Match, type GameEvent } from '../src/sim/match';
import { LADDER, TICK } from '../src/sim/tuning';
import { MAPS, mapOf } from '../src/sim/maps';
import { RUNGS, STEPS, TOP, rung, type LadderEvent } from '../src/sim/ladder';
import { BLADE, WEAPONS } from '../src/sim/weapons';
import { idle, type Command, type Player } from '../src/sim/player';
import { navOf } from '../src/sim/nav';
import { Bot, EASY, NORMAL } from '../src/sim/bot';
import { rulesFor, SETUP } from '../src/sim/lobby';
import { arrange, sane } from '../src/net/people';
import { Engine } from '../src/net/engine';
import { NetHost } from '../src/net/host';
import { NetClient, type Person } from '../src/net/client';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function setup(n = 4, map = 'dockyard', seed = 5) {
  const m = new Match(mapOf(map), rng(seed), { ...GUN_LADDER, warmup: 0 }), L = m.ladder!, log: GameEvent[] = [], ps = Array.from({ length: n }, (_, i) => m.add('p' + i, i, false));
  const step = (n: number, c: Record<number, Partial<Command>> = {}) => { for (let i = 0; i < n; i++) { m.step(new Map(m.players.map((p) => [p.id, { ...idle(p.yaw, p.pitch), ...c[p.id] }]))); log.push(...m.events); m.events = []; } };
  const kill = (q: Player, by: Player, how = by.weapon.name) => { if (!q.alive) m.respawn(q); q.protection = 0; m.damage(q, by, 999, false, { x: 0, y: 0, z: 1 }, { x: q.x, y: q.y + 1, z: q.z }, 5, how); log.push(...m.events); m.events = []; };
  const said = (what: string) => log.filter((e): e is LadderEvent => e.type === 'ladder' && e.what === what); return { m, L, ps, log, step, kill, said };
}
/** put q right in front of p, in the open */
const face = (m: Match, p: Player, q: Player, far = 1.4) => { p.yaw = m.facing({ x: p.x, y: p.y, z: p.z, yaw: p.yaw } as never); Object.assign(q, { x: p.x - Math.sin(p.yaw) * far, y: p.y, z: p.z - Math.cos(p.yaw) * far, vx: 0, vz: 0, protection: 0 }); };

describe('the ladder', () => {
  it('has 18 steps that exist, no gun twice, and ends with the Ricola and a knife', () => { expect(STEPS).toHaveLength(18); expect(new Set(STEPS.map(([g]) => g)).size).toBe(18); expect(STEPS.at(-2)![0]).toBe('lastword'); expect(STEPS.at(-1)![0]).toBe('knife'); for (const [g, part] of STEPS.slice(0, -1)) { expect(WEAPONS[g]).toBeTruthy(); if (part) expect(RUNGS.some((k) => k.guns[0].id === g && k.guns[0].parts?.includes(part))).toBe(true); } expect(new Set(RUNGS.map((k) => k.guns[0].category)).size).toBeGreaterThanOrEqual(7); expect(WEAPONS.blade).toBeUndefined(); });
  it('starts everyone on step one with one gun and nothing else', () => { const { m, ps } = setup(8); for (const p of ps) { expect(p.weapon).toBe(rung(0).guns[0]); expect(p.carry).toHaveLength(1); expect([p.gear, p.power, p.kit.augments.length]).toEqual([0, 0, 0]); } expect(new Set(ps.map((p) => p.team)).size).toBe(8); expect(m.scores.every((s) => s === 0)).toBe(true); });
});
describe('climbing', () => {
  it('one kill is one step, at once, with a full gun up in 0.35 seconds', () => { const { ps: [a, b], L, kill, step, said } = setup(); a.ammo = 3; kill(b, a); expect(L.step(a)).toBe(1); expect(a.weapon).toBe(rung(1).guns[0]); expect(a.ammo).toBe(a.weapon.magazine); expect(a.spare).toEqual([a.weapon.reserve]); expect(a.swap).toBe(LADDER.swap); expect(LADDER.swap).toBeLessThanOrEqual(0.35); expect(said('up')).toHaveLength(1); step(Math.ceil(LADDER.swap / TICK) + 1, { [a.id]: { fire: true } }); expect(a.ammo).toBeLessThan(a.weapon.magazine); });
  it('is not held up by a reload or a slide', () => { const { ps: [a, b], kill, step } = setup(); a.ammo = 2; step(2, { [a.id]: { reload: true } }); expect(a.reload).toBeGreaterThan(0); kill(b, a); expect(a.reload).toBe(0); expect(a.ammo).toBe(a.weapon.magazine); step(30); a.slide = 0.4; a.slideX = 1; kill(b, a); expect(a.slide).toBe(0.4); step(22); expect(a.swap).toBeLessThanOrEqual(0); expect(a.weapon).toBe(rung(2).guns[0]); });
  it('a trigger pressed while the gun comes up still fires it', () => { const { m, ps: [a, b], L, kill, step } = setup(); L.put(a, 8); step(40); kill(b, a); expect(a.weapon.auto).toBe(false); const n = a.shotsFired; step(17); step(1, { [a.id]: { fire: true } }); step(10); expect(a.shotsFired).toBeGreaterThan(n); void m; });
  it('a kill after you died still counts, and is in your hands when you are back', () => { const { m, ps: [a, b, c], L, kill } = setup(); kill(a, c); kill(b, a, 'Virtual Bucker'); expect(L.step(a)).toBe(1); m.respawn(a); expect(a.weapon).toBe(rung(1).guns[0]); expect(a.gear).toBe(0); });
});
describe('falling', () => {
  it('a knife kill moves you up and them down', () => { const { m, ps: [a, b], L, step, said } = setup(); L.put(b, 5); face(m, a, b); step(20, { [a.id]: { melee: true, yaw: a.yaw } }); expect(b.alive).toBe(false); expect([L.step(a), L.step(b)]).toEqual([1, 4]); expect(said('down')).toHaveLength(1); m.respawn(b); expect(b.weapon).toBe(rung(4).guns[0]); expect(a.knife).toBeLessThanOrEqual(LADDER.swap); });
  it('any other death costs nothing', () => { const { ps: [a, b], L, kill } = setup(); L.put(b, 5); kill(b, a); expect(L.step(b)).toBe(5); });
  it('killing yourself costs a step, and nobody goes under the first', () => { const { ps: [a, b], L, kill } = setup(); L.put(a, 3); kill(a, a, 'Virtual Bucker'); expect(L.step(a)).toBe(2); kill(b, b); expect(L.step(b)).toBe(0); kill(b, a, 'Knife'); expect(L.step(b)).toBe(0); });
});
describe('the last step', () => {
  it('tells everyone, and is a knife on the trigger too', () => { const { m, ps: [a, b], L, kill, step, said } = setup(); L.put(a, TOP - 1); kill(b, a); expect(a.weapon).toBe(BLADE); expect(said('knife')).toEqual([expect.objectContaining({ who: a.id })]); step(25); const n = a.shotsFired; step(1, { [a.id]: { fire: true, assisted: true } }); expect(a.knife).toBeLessThanOrEqual(0); step(1, { [a.id]: { fire: true } }); expect(a.knife).toBeGreaterThan(0); expect(a.shotsFired).toBe(n); void m; });
  it('only a knife wins it', () => { const { m, ps: [a, b], L, kill, step, said } = setup(); L.put(a, TOP); kill(b, a, 'Virtual Bucker'); expect(said('won')).toHaveLength(0); step(1); expect(m.phase).toBe('live'); m.respawn(b); face(m, a, b); step(12, { [a.id]: { fire: true, yaw: a.yaw } }); expect(m.phase).toBe('over'); expect(m.winner).toBe(a.team); expect(said('won')).toHaveLength(1); expect(m.tally(a).medals.ladder).toBe(1); expect(m.sheet(a).won).toBe(true); expect(m.sheet(b).won).toBe(false); });
  it('being knifed off it sends you back to the Ricola', () => { const { m, ps: [a, b], L, kill } = setup(); L.put(b, TOP); kill(b, a, 'Knife'); m.respawn(b); expect(b.weapon.id).toBe('lastword'); });
});
it('out of time: furthest up, then fewest deaths, then nobody', () => { const end = (f: (s: ReturnType<typeof setup>) => void) => { const s = setup(); f(s); s.m.clock = 0.001; s.step(2); return s.m.winner; }; expect(end((s) => { s.L.put(s.ps[2], 6); s.L.put(s.ps[1], 5); })).toBe(2); expect(end((s) => { s.L.put(s.ps[2], 6); s.L.put(s.ps[1], 6); s.ps[2].deaths = 3; s.ps[1].deaths = 1; })).toBe(1); expect(end((s) => { s.L.put(s.ps[2], 6); s.L.put(s.ps[1], 6); })).toBe(-1); });
it('no equipment, GEAR, second gun or killstreaks, whatever you press', () => { const { m, ps: [a, b], kill, step } = setup(); for (let i = 0; i < 12; i++) kill(b, a); expect(a.earned).toEqual([0, 0, 0]); const w = a.weapon; step(30, { [a.id]: { equip: true, gear: true, swap: true, streak: 1 } }); step(5); expect(a.weapon).toBe(w); expect([m.things.length, m.strikes.list.length, a.active, a.ready]).toEqual([0, 0, 0, -1]); });
it('a latecomer starts one step under the last player', () => { const { m, ps, L } = setup(3); L.put(ps[0], 7); L.put(ps[1], 4); L.put(ps[2], 9); expect(L.step(m.add('late', 3, false))).toBe(3); });
it('is offered in private matches with its own limits, and levels accept it', () => { const r = rulesFor({ ...SETUP, mode: 'ladder', minutes: 0 }); expect(r).toEqual(GUN_LADDER); expect(r.seconds).toBe(600); const all = arrange([{ name: 'Matt', team: 0 }], { ...SETUP, mode: 'ladder' }); expect(new Set(all.map((p) => p.team)).size).toBe(8); const s = { seconds: 240, points: 2300, kills: 18, medals: { ladder: 1, close: 1 }, minutes: [true, true, true, true], won: true, draw: false }; expect(sane(s, 240, 18, 'ladder')).toEqual(s); });
it('the same inputs give the same match, and bots finish it on Easy and Normal', () => {
  const play = (map: string, skill: typeof EASY, seed: number) => { const r = rng(seed), m = new Match(mapOf(map), r, GUN_LADDER), nav = navOf(m.map, m.space, m.map.spawns.slice(0, 1)), all = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i, true), m, nav, skill, r)); let self = 0; while (m.phase !== 'over') { m.step(new Map(all.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill' && e.who === e.by) self++; m.events = []; } return { time: m.time, scores: m.scores.join(), top: Math.max(...m.scores), self }; };
  const a = play('dockyard', NORMAL, 9), b = play('dockyard', NORMAL, 9), e = play(MAPS[1].id, EASY, 4); expect(a).toEqual(b); expect(a.top).toBe(STEPS.length); expect(e.top).toBeGreaterThan(TOP - 4); expect(a.self + e.self).toBeLessThan(8);
}, 240000);

describe('online', () => {
  function link(lag = 4) {
    const m = new Match(mapOf('dockyard'), rng(3), { ...GUN_LADDER, warmup: 0 }), host = new NetHost(m), people: Person[] = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: rung(0), n: 0 })); for (const p of people) m.add(p.name, p.team, false);
    const up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], guest = new NetClient(m.map, { ...GUN_LADDER, warmup: 0 }, people, 1, (a) => up.push([t + lag, a])), news: GameEvent[] = [], jumps: number[] = []; let t = 0; host.join(m.get(1)!, (a) => down.push([t + lag, a])); guest.onFix = (j, life) => { if (!life) jumps.push(j); };
    const tick = (c: Partial<Command> = {}) => { t++; while (down.length && down[0][0] <= t) news.push(...guest.receive(down.shift()![1])); news.push(...guest.frame()); news.push(...guest.press({ ...idle(guest.me.yaw, guest.me.pitch), ...c })); while (up.length && up[0][0] <= t) host.receive(m.get(1)!, up.shift()![1]); host.step(new Map([[0, idle()]])); }; return { m, host, guest, tick, news, jumps };
  }
  it('a guest holds the next gun as soon as the kill is known, without being pulled about', () => {
    const { m, guest, tick, news, jumps } = link(); for (let i = 0; i < 60; i++) tick({ forward: 1 }); const [a, b] = m.players; expect(guest.me.weapon.id).toBe(STEPS[0][0]); jumps.length = 0; a.protection = 0; m.damage(a, b, 999, false, { x: 0, y: 0, z: 1 }, { ...a }, 5, b.weapon.name); let n = 0; while (guest.me.weapon.id !== STEPS[1][0] && n < 40) { tick({ forward: 1 }); n++; }
    expect(n).toBeLessThanOrEqual(8); expect(news.some((e) => e.type === 'ladder' && e.what === 'up' && e.who === 1)).toBe(true); expect(guest.me.ammo).toBe(guest.me.weapon.magazine); for (let i = 0; i < 40; i++) tick({ forward: 1 }); expect(Math.max(0, ...jumps)).toBeLessThan(0.05); expect(guest.match.ladder!.step(guest.me)).toBe(1); expect(guest.me.swap).toBeLessThanOrEqual(0); expect(guest.match.get(0)!.weapon.id).toBe(STEPS[0][0]);
  });
  it('the others’ steps, the knife news and the winner arrive too', () => { const { m, guest, tick, news } = link(); for (let i = 0; i < 30; i++) tick(); const [a, b] = m.players; m.ladder!.put(a, TOP - 1); b.protection = 0; m.damage(b, a, 999, false, { x: 0, y: 0, z: 1 }, { ...b }, 5, 'Ricola'); for (let i = 0; i < 30; i++) tick(); expect(guest.match.get(0)!.weapon).toBe(BLADE); expect(news.some((e) => e.type === 'ladder' && e.what === 'knife' && e.who === 0)).toBe(true); m.respawn(b); b.protection = 0; m.damage(b, a, 999, false, { x: 0, y: 0, z: 1 }, { ...b }, 1, 'Knife'); for (let i = 0; i < 12; i++) tick(); expect(guest.match.ladder!.won).toBe(0); });
  it('a newcomer takes a bot’s place under the last player, and a new host keeps every step', () => {
    const places = Array.from({ length: 4 }, (_, i) => ({ name: 'b' + i, team: i, bot: i > 0, op: '', kit: null })), E = new Engine('dockyard', GUN_LADDER, places, 'normal'), L = E.match.ladder!; [6, 5, 4, 8].forEach((n, i) => L.put(E.match.players[i], n)); const id = E.seat({ name: 'New', team: 0, bot: false, op: '', kit: null }, []), low = Math.min(...E.match.players.filter((p) => p.id !== id).map((p) => L.step(p))); expect(L.step(E.match.get(id)!)).toBe(low - 1); expect(E.match.get(id)!.weapon).toBe(rung(low - 1).guns[0]);
    const s = JSON.parse(JSON.stringify(E.save([]))), F = new Engine('dockyard', GUN_LADDER, E.seats().map((q) => ({ name: q.name, team: q.team, bot: true, op: '', kit: null })), 'normal', s); expect(F.match.players.map((p) => F.match.ladder!.step(p))).toEqual(E.match.players.map((p) => L.step(p))); for (const p of F.match.players) expect(p.weapon).toBe(rung(F.match.ladder!.step(p)).guns[0]);
  });
});
