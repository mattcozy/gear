// @ts-expect-error only here
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TICK } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import type { Solid } from '../src/sim/solid';
import type { GameMap } from '../src/sim/dockyard';
import { Match, TDM } from '../src/sim/match';
import { STREAKS, SX, type StreakId } from '../src/sim/streaks';
import { threeOf } from '../src/sim/kit';
import { Bot, NORMAL } from '../src/sim/bot';
import { Nav } from '../src/sim/nav';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 25, halfZ: 22, solids: [...solids, ...[-1, 1].flatMap((q) => [{ x: q * 25.4, z: 0, w: 0.6, d: 46, h: 3, kind: 'rim' }, { x: 0, z: q * 22.4, w: 52, d: 0.6, h: 3, kind: 'rim' }])], spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const make = (solids: Solid[] = []) => { const m = new Match(flat(solids), rng(5), { ...TDM, warmup: 0, limit: 999, seconds: 9999 }), a = m.add('a', 0, false), b = m.add('b', 1, false); Object.assign(a, { x: -20, z: 18, protection: 0 }); Object.assign(b, { x: 6, z: -4, protection: 0 }); const log: string[] = [];
  const go = (t: number, c: Partial<Command> = {}, each: () => void = () => {}) => { for (let i = 0; i < Math.round(t / TICK); i++) { m.step(new Map([[a.id, { ...idle(a.yaw, 0), ...c }]])); for (const e of m.events) log.push(e.type === 'streak' ? `${e.who}:${e.kind}:${e.what}` : e.type); m.events = []; each(); } }; return { m, a, b, go, log }; };
const kill = (m: Match, by: Player, q: Player, weapon = 'M4') => { q.alive = true; q.health = 100; q.protection = 0; m.damage(q, by, 200, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 5, weapon); };

describe('killstreaks', () => {
  it('kills in one life earn them, streak kills do not count, and earned ones survive death', () => {
    const { m, a, b } = make(); for (let i = 0; i < 2; i++) kill(m, a, b); kill(m, a, b, 'Hellfall'); expect(a.streak).toBe(2); expect(a.earned).toEqual([0, 0, 0]); kill(m, a, b); expect(a.earned).toEqual([1, 0, 0]);
    kill(m, b, a); expect(a.streak).toBe(0); expect(a.earned).toEqual([1, 0, 0]); m.respawn(a); expect(a.earned).toEqual([1, 0, 0]); for (let i = 0; i < 7; i++) kill(m, a, b); expect(a.earned).toEqual([2, 1, 0]); kill(m, a, b); expect(a.earned).toEqual([2, 1, 1]); expect(STREAKS.map((s) => s.kills)).toEqual([...STREAKS.map((s) => s.kills)].sort((x, y) => x - y));
  });
  it('nothing happens without having earned one', () => { const { m, go } = make(); go(0.1, { streak: 3 }); expect(m.strikes.list).toEqual([]); });
  it('Dead Signal lasts its time', () => { const { m, a, go, log } = make(); a.earned = [1, 0, 0]; go(TICK, { streak: 1 }); expect(m.strikes.list[0].kind).toBe('signal'); expect(log).toContain('0:signal:call'); expect(a.earned[0]).toBe(0); go(SX.signal.time + 0.1); expect(m.strikes.list.length).toBe(0); });
  it('Hellfall: steered onto someone, while your body stands still', () => {
    const { m, a, b, go } = make(); a.earned = [0, 1, 0]; go(TICK, { streak: 2 }); expect(a.steer).toBeGreaterThan(0); const x = a.x; let n = 0;
    while (a.steer && n++ < 900) { const s = m.strikes.list.find((q) => q.id === a.steer)!, dx = b.x - s.x, dz = b.z - s.z; go(TICK, { yaw: Math.atan2(-dx, -dz), pitch: -Math.atan2(s.y, Math.hypot(dx, dz)), forward: 1, fire: true }); }
    expect(n).toBeGreaterThan(120); expect(n).toBeLessThan(400); expect(b.alive).toBe(false); expect(a.kills).toBe(1); expect(a.x).toBe(x); expect(a.ammo).toBe(30); expect(a.streak).toBe(0);
  });
  it('Hellfall splits into a cluster that reaches the floor', () => {
    const { m, a, go, log } = make([]); a.earned = [0, 2, 0]; go(TICK, { streak: 2 }); go(1, { pitch: -1.3 }); go(TICK, { streak: 1 }); expect(a.steer).toBe(0); expect(m.strikes.list.filter((s) => s.kind === 'bomblet').length).toBe(SX.bomblet.count); let low = 99; const at = m.explode.bind(m); m.explode = (p, ...r) => { low = Math.min(low, p.y); at(p, ...r); }; go(4); expect(log.filter((e) => e === 'boom').length).toBe(SX.bomblet.count); expect(low).toBeLessThan(1);
  });
  it('dying mid-flight lets go of the missile', () => { const { m, a, b, go } = make(); a.earned = [0, 1, 0]; go(TICK, { streak: 2 }); go(0.5); kill(m, b, a); expect(a.steer).toBe(0); go(13); expect(m.strikes.list.length).toBe(0); });
  it('Overwatch shoots who it can see, not who is under cover, and can be shot down', () => {
    const { a, b, go } = make(); a.earned = [0, 0, 1]; b.health = 100; go(TICK, { streak: 3 }); go(12); expect(b.deaths).toBeGreaterThan(0); expect(a.streak).toBe(0);
    const s = make([{ x: 6, z: -4, w: 9, d: 9, b: 2.6, h: 3, kind: 'deck' }, { x: 6, z: 0.4, w: 9, d: 0.3, h: 2.6, kind: 'w' }, { x: 6, z: -8.4, w: 9, d: 0.3, h: 2.6, kind: 'w' }, { x: 10.4, z: -4, w: 0.3, d: 9, h: 2.6, kind: 'w' }, { x: 1.6, z: -4, w: 0.3, d: 9, h: 2.6, kind: 'w' }]); s.a.earned = [0, 0, 1]; s.go(TICK, { streak: 3 }); s.go(12); expect(s.b.health).toBe(100);
    const h = s.m.strikes.list[0]; expect(h.kind).toBe('overwatch'); for (let i = 0; i < 40; i++) s.m.strikes.hit(h, s.b, 20); expect(s.m.strikes.list.length).toBe(0);
  });
  const use = (id: StreakId, solids: Solid[] = []) => { const k = make(solids); k.a.kit = kitOf(undefined, undefined, [], 'boots', [id]); Object.assign(k.a, { x: 2, z: 6, yaw: 0, pitch: 0, protection: 1e9 }); const i = k.a.kit.streaks.indexOf(id); k.a.earned[i] = 1; const call = (c: Partial<Command> = {}) => { k.go(TICK, { streak: i + 1, ...c }); }; return { ...k, call, i }; };
  /** b stands still at a place and is topped up, so what counts is whether it ever dies */
  for (const [id, at, secs] of [['stray', [3, -4], 12], ['rats', [8, -12], 12], ['turncoat', [2, -10], 12], ['gridlock', [2, -6], 12], ['overclock', [2, -8], 14], ['hound', [-12, -14], 12], ['reaper', [-9, 8], 14]] as [StreakId, number[], number][]) it(`${id} gets someone who stands still`, () => {
    const u = use(id); Object.assign(u.b, { x: at[0], z: at[1] }); u.call({ pitch: -0.12 }); expect(u.a.earned[u.i]).toBe(0); expect(u.m.strikes.list.some((s) => s.kind === id)).toBe(true); u.go(secs); expect(u.b.deaths).toBeGreaterThan(0); expect(u.a.streak).toBe(0); u.go(60); expect(u.m.strikes.list).toEqual([]);
  });
  it('Care Drop: the crate opens for whoever stands by it, and what is inside can be used', () => { const u = use('care'); u.call({ pitch: -0.5 }); const c = u.m.strikes.list[0]; expect(c.y).toBeGreaterThan(20); u.go(5); expect(c.y).toBe(0); Object.assign(u.a, { x: c.x + 1, z: c.z }); u.go(1.5); expect(u.a.bonus).toBeGreaterThan(0); expect(u.m.strikes.list).toEqual([]); u.a.bonus = STREAKS.findIndex((s) => s.id === 'signal') + 1; u.go(TICK, { streak: 4 }); expect(u.m.strikes.list[0].kind).toBe('signal'); expect(u.a.bonus).toBe(0); });
  it('Overclock: no harm outside its reach, and leaving lets you cool down', () => { const u = use('overclock'); u.call({ pitch: -0.3 }); const s = u.m.strikes.list[0]; Object.assign(u.b, { x: s.x + 9, z: s.z }); u.go(10); expect(u.b.deaths).toBe(0); expect(u.b.health).toBe(100); });
  it('Hotwire: drives where you look, shoots, and blows up at the end', () => { const u = use('hotwire'); Object.assign(u.b, { x: 2, z: -14 }); u.call(); const s = u.m.strikes.list[0], z = s.z; expect(u.a.steer).toBe(s.id); u.go(1.5, { forward: 1 }); expect(s.z).toBeLessThan(z - 6); expect(u.a.z).toBe(6); u.go(2, { fire: true }); expect(u.b.deaths).toBeGreaterThan(0); u.go(TICK, { streak: 1 }); expect(u.a.steer).toBe(0); expect(u.m.strikes.list).toEqual([]); });
  it("Crow's Nest and Door Gunner: you aim, they fire, and dying lets go", () => { for (const id of ['nest', 'gunner'] as StreakId[]) { const u = use(id); u.call(); const s = u.m.strikes.list[0]; for (let t = 0; t < 60 * 8 && !u.b.deaths; t++) { const h = id === 'gunner' ? 1.1 : 0, dx = u.b.x - s.x, dz = u.b.z - s.z; u.go(TICK, { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(u.b.y + 0.8 - s.y + h, Math.hypot(dx, dz)), fire: true }); } expect(u.b.deaths).toBeGreaterThan(0); u.a.protection = 0; u.m.damage(u.a, u.b, 500, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 5, 'M4'); u.go(0.1); expect(u.m.strikes.list).toEqual([]); } });
  it('Blackout wrecks their machines and darkens only their side', () => { const u = use('blackout'); u.b.earned = [1, 0, 1]; u.m.strikes.press(u.b, 0); u.m.strikes.press(u.b, 2); expect(u.m.strikes.list.length).toBe(2); u.call(); expect(u.m.strikes.list.map((s) => s.kind)).toEqual(['blackout']); expect(u.m.strikes.dark(1)).toBe(true); expect(u.m.strikes.dark(0)).toBe(false); u.go(15.2); expect(u.m.strikes.dark(1)).toBe(false); });
  it('Takeover runs through people by walls and spares those in the open', () => { const W = [{ x: 0, z: -10, w: 12, d: 0.4, h: 3, kind: 'w' }], u = use('takeover', W); Object.assign(u.b, { x: 0, z: -9.2 }); u.call(); u.go(6); expect(u.b.deaths).toBeGreaterThan(0); const o = use('takeover', W); Object.assign(o.b, { x: 0, z: 0 }); o.call(); o.go(10); expect(o.b.health).toBe(100); });
  it('Singularity: everyone earns it at 30 kills in one life, keeps it through death, calls it with its own button, and 15 seconds later the match is won', () => {
    const { m, a, b, go, log } = make(); (m.rules as { limit: number }).limit = 80; for (let i = 0; i < 29; i++) kill(m, a, b); kill(m, a, b, 'Kill Switch'); expect(a.streak).toBe(29); expect(m.strikes.list.some((s) => s.kind === 'singularity')).toBe(false);
    kill(m, a, b); expect(a.top).toBe(1); expect(a.kit.streaks).not.toContain('singularity'); expect(m.strikes.list).toEqual([]); go(TICK); expect(log).toContain('0:singularity:ready');
    kill(m, b, a); m.respawn(a); expect(a.top).toBe(1); m.scores = [31, 70]; go(TICK, { streak: 5 }); expect(a.top).toBe(0); expect(log).toContain('0:singularity:call'); expect(m.strikes.list.map((s) => s.kind)).toEqual(['singularity']); go(14); expect(m.phase).toBe('live'); go(1.2); expect(m.phase).toBe('over'); expect(m.winner).toBe(0);
  });
  it('Kill Switch: two blasts 10 seconds apart kill every enemy anywhere, count as score, and the match goes on', () => {
    const u = use('killswitch'), c = u.m.add('c', 1, false); Object.assign(u.b, { x: 20, z: -18 }); Object.assign(c, { x: -18, z: -15, protection: 0 }); const mate = u.m.add('d', 0, false); Object.assign(mate, { x: 1, z: 1, protection: 0 }); u.call(); expect(u.a.earned[u.i]).toBe(0);
    u.go(1.8); expect(u.b.deaths + c.deaths).toBe(0); u.go(0.4); expect([u.b.deaths, c.deaths]).toEqual([1, 1]); expect(u.m.scores[0]).toBe(2); expect(u.a.streak).toBe(0); u.go(0.6); expect(u.b.alive && c.alive).toBe(true);
    u.go(10); expect([u.b.deaths, c.deaths]).toEqual([2, 2]); expect(u.m.scores[0]).toBe(4); expect(u.a.alive && mate.alive).toBe(true); expect(mate.deaths).toBe(0); expect(u.m.phase).toBe('live'); u.go(2); expect(u.m.strikes.list).toEqual([]);
  });
  it('machines can be shot to pieces', () => { for (const id of ['stray', 'turncoat', 'hound', 'overclock', 'hotwire', 'nest', 'gunner', 'gridlock', 'rats'] as StreakId[]) { const u = use(id); u.call({ pitch: -0.3 }); const s = u.m.strikes.list[0]; u.m.strikes.hit(s, u.b, 2000); expect(u.m.strikes.list.includes(s)).toBe(false); expect(u.a.steer).toBe(0); } });
  it('three picks: junk is replaced, doubles go, cheapest first', () => { expect(threeOf(['hound', 'hound', 'x', 'care'])).toEqual(['care', 'hound', 'signal'].sort((a, b) => STREAKS.findIndex((s) => s.id === a) - STREAKS.findIndex((s) => s.id === b))); expect(threeOf(null)).toEqual(['signal', 'hellfall', 'overwatch']); expect(threeOf(['gunner', 'hound', 'overwatch'])).toEqual(['signal', 'hellfall', 'gunner']); expect(threeOf(['singularity', 'killswitch'])).toEqual(['signal', 'hellfall', 'killswitch']); });
  it('indoors, things that fall come down through an opening', () => { for (const map of MAPS.filter((m) => m.gaps)) { const m = new Match(map, rng(3), { ...TDM, warmup: 0 }), p = m.add('a', 0, false); for (const s of map.spawns) for (const id of ['care', 'overclock'] as StreakId[]) { Object.assign(p, { x: s.x, y: s.y, z: s.z }); const at = m.strikes.spot(p, id, s.yaw, -0.2); expect(at.ok).toBe(true); expect(map.gaps!.some((g) => Math.abs(at.x - g.x) < g.w / 2 && Math.abs(at.z - g.z) < g.d / 2)).toBe(true); } } });
  it('nobody can get on top of an indoor roof', () => { for (const map of MAPS.filter((m) => m.gaps)) { const S = new Match(map).space; for (const c of map.solids.filter((q) => q.kind === 'ceiling')) for (const y of [c.h + 0.05, 5, 7, 8.9]) if (y < 9 && y > c.h) expect(S.blocked(c.x, y, c.z, 1.4)).toBe(true); } });
  for (const map of MAPS) it(`${map.name}: everything can be used by everyone at once`, () => {
    const r = rng(11), m = new Match(map, r, { ...TDM, limit: 250, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf()), m, nav, NORMAL, r)); let n = 0, most = 0; const used: Record<string, number> = {}, called: Record<string, number> = {}, ids = STREAKS.map((s) => s.id).filter((k) => k !== 'singularity'); let k = 0, slow = 0;
    while (m.phase !== 'over' && n++ < 60 * 300) { if (n % 240 === 0) { const p = m.players[k % 8]; p.bonus = STREAKS.findIndex((s) => s.id === ids[k % ids.length]) + 1; k++; } const t = performance.now(); m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); slow = Math.max(slow, performance.now() - t); for (const e of m.events) { if (e.type === 'kill') used[e.weapon] = (used[e.weapon] ?? 0) + 1; if (e.type === 'streak' && e.what === 'call') called[e.kind] = (called[e.kind] ?? 0) + 1; } m.events = []; most = Math.max(most, m.strikes.list.length); for (const s of m.strikes.list) { expect(Number.isFinite(s.x + s.y + s.z + s.yaw + s.pitch)).toBe(true); if (s.kind === 'hound' || s.kind === 'rats' || s.kind === 'hotwire') expect(Math.abs(s.x) <= map.halfX && Math.abs(s.z) <= map.halfZ).toBe(true); } for (const p of m.players) expect(Math.abs(p.x) < map.halfX + 0.5 && Math.abs(p.z) < map.halfZ + 0.5 && p.y < 9).toBe(true); }
    writeFileSync(`/tmp/streaks-${map.id}.json`, JSON.stringify({ used, called, most, slow })); expect(most).toBeLessThan(60); for (const id of ids) expect(called[id] ?? 0, id).toBeGreaterThan(0);
  }, 90000);
});
