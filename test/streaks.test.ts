import { describe, expect, it } from 'vitest';
import { TICK } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import type { Solid } from '../src/sim/solid';
import type { GameMap } from '../src/sim/dockyard';
import { Match, TDM } from '../src/sim/match';
import { STREAKS, SX } from '../src/sim/streaks';
import { Bot, NORMAL } from '../src/sim/bot';
import { Nav } from '../src/sim/nav';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 25, halfZ: 22, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const make = (solids: Solid[] = []) => { const m = new Match(flat(solids), rng(5), { ...TDM, warmup: 0, limit: 999, seconds: 9999 }), a = m.add('a', 0, false), b = m.add('b', 1, false); Object.assign(a, { x: -20, z: 18, protection: 0 }); Object.assign(b, { x: 6, z: -4, protection: 0 }); const log: string[] = [];
  const go = (t: number, c: Partial<Command> = {}, each: () => void = () => {}) => { for (let i = 0; i < Math.round(t / TICK); i++) { m.step(new Map([[a.id, { ...idle(a.yaw, 0), ...c }]])); for (const e of m.events) log.push(e.type === 'streak' ? `${e.who}:${e.kind}:${e.what}` : e.type); m.events = []; each(); } }; return { m, a, b, go, log }; };
const kill = (m: Match, by: Player, q: Player, weapon = 'M4') => { q.alive = true; q.health = 100; q.protection = 0; m.damage(q, by, 200, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 5, weapon); };

describe('killstreaks', () => {
  it('kills in one life earn them, streak kills do not count, and earned ones survive death', () => {
    const { m, a, b } = make(); for (let i = 0; i < 2; i++) kill(m, a, b); kill(m, a, b, 'Hellfall'); expect(a.streak).toBe(2); expect(a.earned).toEqual([0, 0, 0]); kill(m, a, b); expect(a.earned).toEqual([1, 0, 0]);
    kill(m, b, a); expect(a.streak).toBe(0); expect(a.earned).toEqual([1, 0, 0]); m.respawn(a); expect(a.earned).toEqual([1, 0, 0]); for (let i = 0; i < 7; i++) kill(m, a, b); expect(a.earned).toEqual([2, 1, 1]); expect(STREAKS.map((s) => s.kills)).toEqual([3, 5, 7]);
  });
  it('nothing happens without having earned one', () => { const { m, go } = make(); go(0.1, { streak: 3 }); expect(m.strikes.list).toEqual([]); });
  it('Dead Signal lasts its time', () => { const { m, a, go, log } = make(); a.earned = [1, 0, 0]; go(TICK, { streak: 1 }); expect(m.strikes.list[0].kind).toBe('signal'); expect(log).toContain('0:signal:call'); expect(a.earned[0]).toBe(0); go(SX.signal.time + 0.1); expect(m.strikes.list.length).toBe(0); });
  it('Hellfall: steered onto someone, while your body stands still', () => {
    const { m, a, b, go } = make(); a.earned = [0, 1, 0]; go(TICK, { streak: 2 }); expect(a.steer).toBeGreaterThan(0); const x = a.x; let n = 0;
    while (a.steer && n++ < 900) { const s = m.strikes.list.find((q) => q.id === a.steer)!, dx = b.x - s.x, dz = b.z - s.z; go(TICK, { yaw: Math.atan2(-dx, -dz), pitch: -Math.atan2(s.y, Math.hypot(dx, dz)), forward: 1, fire: true }); }
    expect(n).toBeGreaterThan(120); expect(n).toBeLessThan(400); expect(b.alive).toBe(false); expect(a.kills).toBe(1); expect(a.x).toBe(x); expect(a.ammo).toBe(30); expect(a.streak).toBe(0);
  });
  it('Hellfall splits into a cluster, and comes through a thin roof but not a deck', () => {
    const { m, a, go, log } = make([{ x: 0, z: 0, w: 60, d: 60, b: 3.4, h: 3.6, kind: 'ceiling' }]); a.earned = [0, 2, 0]; go(TICK, { streak: 2 }); go(1, { pitch: -1.3 }); go(TICK, { streak: 1 }); expect(a.steer).toBe(0); expect(m.strikes.list.filter((s) => s.kind === 'bomblet').length).toBe(SX.bomblet.count); let low = 99; const at = m.explode.bind(m); m.explode = (p, ...r) => { low = Math.min(low, p.y); at(p, ...r); }; go(4); expect(log.filter((e) => e === 'boom').length).toBe(SX.bomblet.count); expect(low).toBeLessThan(1);
  });
  it('dying mid-flight lets go of the missile', () => { const { m, a, b, go } = make(); a.earned = [0, 1, 0]; go(TICK, { streak: 2 }); go(0.5); kill(m, b, a); expect(a.steer).toBe(0); go(13); expect(m.strikes.list.length).toBe(0); });
  it('Overwatch shoots who it can see, not who is under cover, and can be shot down', () => {
    const { a, b, go } = make(); a.earned = [0, 0, 1]; b.health = 100; go(TICK, { streak: 3 }); go(12); expect(b.deaths).toBeGreaterThan(0); expect(a.streak).toBe(0);
    const s = make([{ x: 6, z: -4, w: 9, d: 9, b: 2.6, h: 3, kind: 'deck' }, { x: 6, z: 0.4, w: 9, d: 0.3, h: 2.6, kind: 'w' }, { x: 6, z: -8.4, w: 9, d: 0.3, h: 2.6, kind: 'w' }, { x: 10.4, z: -4, w: 0.3, d: 9, h: 2.6, kind: 'w' }, { x: 1.6, z: -4, w: 0.3, d: 9, h: 2.6, kind: 'w' }]); s.a.earned = [0, 0, 1]; s.go(TICK, { streak: 3 }); s.go(12); expect(s.b.health).toBe(100);
    const h = s.m.strikes.list[0]; expect(h.kind).toBe('overwatch'); for (let i = 0; i < 40; i++) s.m.strikes.hit(h, s.b, 20); expect(s.m.strikes.list.length).toBe(0);
  });
  for (const map of MAPS) it(`${map.name}: everything can be used by everyone at once`, () => {
    const r = rng(11), m = new Match(map, r, { ...TDM, limit: 60, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf()), m, nav, NORMAL, r)); let n = 0; const used: Record<string, number> = {};
    while (m.phase !== 'over' && n++ < 60 * 400) { if (n % 600 === 0) for (const p of m.players) p.earned = [1, 1, 1]; m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill') used[e.weapon] = (used[e.weapon] ?? 0) + 1; m.events = []; for (const s of m.strikes.list) expect(Number.isFinite(s.x + s.y + s.z)).toBe(true); expect(m.strikes.list.length).toBeLessThan(80); }
    console.log(map.name, JSON.stringify(used)); expect(used.Hellfall).toBeGreaterThan(0); expect(used.Overwatch).toBeGreaterThan(0);
  }, 60000);
});
