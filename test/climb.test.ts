import { describe, expect, it } from 'vitest';
import { MOVE, TICK } from '../src/sim/tuning';
import { idle, makePlayer, spawn, stepPlayer, tryFire, type Command, type Player } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { AMX27 } from '../src/sim/weapons';
import { LASTCALL } from '../src/sim/maps';
import { LADDER, WALKWAY } from '../src/sim/map_lastcall';
import { Space } from '../src/sim/solid';
import { Match, PRACTICE } from '../src/sim/match';
import { Bot, NORMAL } from '../src/sim/bot';
import { navOf } from '../src/sim/nav';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';

const space = new Space(LASTCALL.solids, LASTCALL.ground), TOP = WALKWAY.y, FOOT = WALKWAY.z1;
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, open = { ...PRACTICE, mode: 'tdm' as const, limit: 1e9, seconds: 1e9 };
/** at the bottom, a step back from it, facing it */
const stand = (z = FOOT + 1.2, y = 0, yaw = 0): Player => { const p = makePlayer(1, 'a', 0, false, kitOf([AMX27])); spawn(p, LADDER.x, y, z, yaw); return p; };
const go = (p: Player, seconds: number, c: Partial<Command>, until: (p: Player) => boolean = () => false) => { const log: string[] = []; let t = 0; for (; t < seconds && !until(p); t += TICK) stepPlayer(p, { ...idle(p.yaw, p.pitch), ...c }, space, TICK, (e) => log.push(e)); return { log, t }; };
const on = (y = 2) => { const p = stand(); go(p, 5, { forward: 1 }, (q) => q.climb > 0 && q.y >= y); expect(p.climb).toBe(1); return p; };

describe('the ladder', () => {
  it('walk into it and you go up at 2.4 m/s, then step off cleanly at the top', () => {
    const p = stand(); go(p, 2, { forward: 1 }, (q) => q.y > 0.5); const a = p.y, { t } = go(p, 1, { forward: 1 }); expect((p.y - a) / t).toBeCloseTo(2.4, 1);
    const { log } = go(p, 3, { forward: 1 }, (q) => q.climb === 0 && q.grounded); expect(log).toContain('mantle'); expect(p.y).toBeCloseTo(TOP, 2); expect(p.z).toBeLessThan(FOOT); expect(space.blocked(p.x, p.y, p.z, MOVE.height, 0.1)).toBe(false);
  });
  it('works the same sprinting, at an angle, and strafing into it', () => { for (const [yaw, c] of [[0, { forward: 1, sprint: true }], [0.6, { forward: 1 }], [Math.PI / 2, { right: 1 }], [-Math.PI / 2, { right: -1 }]] as [number, Partial<Command>][]) { const p = stand(FOOT + 0.5, 0, yaw); go(p, 5, c, (q) => q.y > TOP - 0.01); expect(p.y, `facing ${yaw}`).toBeCloseTo(TOP, 1); } });
  it('looking down takes you down to the ground and lets you walk away', () => { const p = on(3), { log } = go(p, 4, { forward: 1, pitch: -0.8 }, (q) => q.climb === 0); expect(p.grounded).toBe(true); expect(p.y).toBeCloseTo(0, 2); expect(log).toContain('rung'); go(p, 0.5, { forward: 1, pitch: -0.8 }); expect(p.climb).toBe(0); expect(p.y).toBeCloseTo(0, 2); go(p, 0.6, { forward: -1 }); expect(p.z).toBeGreaterThan(FOOT + 1.2); });
  it('pulling back goes down, and letting go of the stick holds you where you are', () => { const p = on(2.5), y = p.y; go(p, 1, {}); expect(p.y).toBeCloseTo(y, 3); go(p, 0.5, { forward: -1 }); expect(p.y).toBeCloseTo(y - 1.2, 1); expect(p.climb).toBe(1); });
  it('at the top: looking down you take hold and climb down, looking ahead you walk off and drop', () => {
    const p = stand(FOOT - 0.9, TOP, Math.PI); go(p, 1, { forward: 1, pitch: -0.9 }, (q) => q.climb > 0); expect(p.climb).toBe(1); go(p, 4, { forward: 1, pitch: -0.9 }, (q) => q.climb === 0); expect(p.y).toBeCloseTo(0, 2); expect(p.grounded).toBe(true);
    const q = stand(FOOT - 0.9, TOP, Math.PI); go(q, 2, { forward: 1 }); expect(q.climb).toBe(0); expect(q.y).toBeCloseTo(0, 2); expect(q.z).toBeGreaterThan(FOOT + 1);
  });
  it('jump lets go, pushes you off, and it does not grab you straight back', () => { const p = on(2.5); go(p, TICK * 1.5, { forward: 1, jump: true }); expect(p.climb).toBe(0); go(p, 0.3, { forward: 1 }); expect(p.climb).toBe(0); expect(p.z).toBeGreaterThan(FOOT + 0.6); go(p, 1, {}); expect(p.grounded).toBe(true); expect(p.y).toBeCloseTo(0, 2); });
  it('falling past it, you can catch it', () => { const p = stand(FOOT + 0.5, 2.8); p.grounded = false; go(p, 0.4, { forward: 1 }); expect(p.climb).toBe(1); expect(p.y).toBeGreaterThan(2); });
  it('both hands are busy: no shooting, aiming, reloading, knife, throwing or GEAR', () => { const p = on(1); p.ammo = 5; go(p, 0.6, { fire: true, aim: true, reload: true, melee: true, equip: true, gear: true }); expect(tryFire(p, { ...idle(), fire: true })).toBe(false); expect(p.ammo).toBe(5); expect(p.aim).toBe(0); expect(p.reload).toBe(0); expect(p.knife).toBeLessThanOrEqual(0); expect(p.ready).toBeLessThan(0); expect(p.rig).toBeLessThan(0); expect(p.power).toBe(1); });
  it('every piece of GEAR already switched on can climb, and nobody ends up inside anything', () => {
    for (const id of ['boots', 'kickback', 'stick', 'stim', 'knees', 'magnet', 'snapback', 'winch', 'sleeve', 'double', 'hood', 'ear', 'foam', 'arm']) { const p = makePlayer(1, 'a', 0, false, kitOf([AMX27], 'flash', [], id as never)); spawn(p, LADDER.x, 0, FOOT + 1, 0); p.active = 20; if (id === 'snapback') p.trail = [(p.anchor = { x: p.x, y: 0, z: p.z })]; let top = 0; go(p, 5, { forward: 1 }, (q) => (top = Math.max(top, q.y)) > TOP - 0.02); expect(top, id).toBeGreaterThan(TOP - 0.03); expect(space.blocked(p.x, p.y, p.z, MOVE.crouchHeight), id).toBe(false); }
  });
  it('reeled in, thrown by a magnet, knifed or killed, you come off it', () => {
    const p = on(3); p.reel = { path: [{ x: p.x, y: p.y, z: p.z }, { x: p.x, y: 0, z: p.z + 6 }], at: [0, Math.hypot(p.y, 6)], gone: 0, speed: 14 }; go(p, 2, {}); expect(p.climb).toBe(0); expect(p.z).toBeGreaterThan(FOOT + 4);
    const q = on(3); Object.assign(q, { shove: 0.4, shoveX: 0, shoveZ: 1, shoveY: 3.5 }); go(q, 0.3, { forward: 1 }); expect(q.climb).toBe(0); expect(q.z).toBeGreaterThan(FOOT + 1);
    const m = new Match(LASTCALL, rng(5), open), a = m.add('a', 0, false), b = m.add('b', 1, false); m.respawn(a); m.respawn(b); a.protection = b.protection = 0; Object.assign(a, { x: LADDER.x, y: 0, z: FOOT + 1, yaw: 0 }); for (let i = 0; i < 60 && !a.climb; i++) m.step(new Map([[a.id, { ...idle(0, 0), forward: 1 }]])); expect(a.climb).toBe(1);
    Object.assign(b, { x: LADDER.x, y: 0, z: FOOT + 1.7, yaw: 0, vx: 0, vz: 0 }); let died = false; for (let i = 0; i < 90 && !died; i++) { m.step(new Map([[a.id, idle(0, 0)], [b.id, { ...idle(0, 0), melee: i === 5 }]])); died = !a.alive; } expect(died).toBe(true); expect(a.climb).toBe(0); for (let i = 0; i < 600 && !a.alive; i++) m.step(new Map()); expect(a.alive).toBe(true); expect(a.climb).toBe(0);
  });
  it('bots can go up it and come back down, and pick it now and then', () => {
    const m = new Match(LASTCALL, rng(9), open), p = m.add('b', 0, true), nav = navOf(LASTCALL, m.space, LASTCALL.spawns), bot = new Bot(p, m, nav, NORMAL, rng(4)); m.respawn(p); bot.command(); Object.assign(p, { x: -5, y: 0, z: -10 }); const up = nav.nodes.filter((n) => n.y > 4); expect(up.length / nav.nodes.length).toBeGreaterThan(0.002); expect(up.length / nav.nodes.length).toBeLessThan(0.03);
    const send = (x: number, y: number, z: number) => { const B = bot as unknown as { path: unknown[]; lastSeen: unknown }; B.path = []; B.lastSeen = { x, y, z }; }; send(-3, TOP, -16); let top = 0; for (let i = 0; i < 60 * 12 && top < TOP - 0.1; i++) { m.step(new Map([[p.id, bot.command()]])); top = Math.max(top, p.y); } expect(top).toBeGreaterThan(TOP - 0.2);
    for (let i = 0; i < 60; i++) m.step(new Map([[p.id, bot.command()]])); send(5, 0, 12); for (let i = 0; i < 60 * 15 && p.z < 5; i++) m.step(new Map([[p.id, bot.command()]])); expect(p.z).toBeGreaterThan(4.9); expect(p.y).toBeLessThan(1.4);
  });
  it('online, a guest climbs with nothing to put right, and everyone else sees them on it', () => {
    const R = rng(6), m = new Match(LASTCALL, R, open), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: kitOf() })); for (const q of people) m.add(q.name, q.team, false, q.kit); let t = 0; for (const p of m.players) m.respawn(p); Object.assign(m.players[0], { x: LADDER.x, y: 0, z: FOOT + 1.5, yaw: 0 }); Object.assign(m.players[1], { x: 0, y: 0, z: -9, yaw: 0.8 });
    const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(LASTCALL, open, people, id, (a) => { if (R() >= 0.03) up.push([t + 6, a]); }); host.join(p, (a) => { if (R() >= 0.03) down.push([t + 6, a]); }); return { p, c, up, down }; });
    const step = (c0: Partial<Command>) => { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { while (e.down[0]?.[0] <= t) e.c.receive(e.down.shift()![1]); e.c.frame(); e.c.press({ ...idle(e.c.me.yaw, e.c.me.pitch), ...(i ? {} : c0) }); }); };
    for (let i = 0; i < 60; i++) step({ yaw: 0 }); const [e, foe] = ends, was = host.stats(e.p)!.fixes; let saw = 0, both = 0; for (let i = 0; i < 100; i++) { step({ forward: 1, yaw: 0 }); if (e.p.climb && e.c.me.climb) both++; if (foe.c.match.get(0)!.climb) saw++; } expect(both).toBeGreaterThan(40); expect(saw).toBeGreaterThan(40);
    for (let i = 0; i < 60; i++) step({ forward: 1, yaw: 0, pitch: -0.8 }); for (let i = 0; i < 40; i++) step({ jump: i === 10, yaw: 0 }); expect(host.stats(e.p)!.fixes - was).toBeLessThan(2); expect(Math.hypot(e.p.x - e.c.me.x, e.p.y - e.c.me.y, e.p.z - e.c.me.z)).toBeLessThan(0.3);
  });
});
