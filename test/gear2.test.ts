import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL, PRIMARIES } from '../src/sim/weapons';
import { MOVE, TICK } from '../src/sim/tuning';
import { eyeOf, idle, type Command, type Player } from '../src/sim/player';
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

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 60, halfZ: 60, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const rules = { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 };
const make = (gear: GearId, solids: Solid[] = [], map = flat(solids)) => { const m = new Match(map, rng(7), rules), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], 'frag', [], gear)); a.protection = 0; Object.assign(a, { x: 0, y: 0, z: 0, yaw: 0 }); return { m, a, log: [] as GameEvent[] }; };
type S = ReturnType<typeof make>;
const go = (s: S, seconds: number, c: Partial<Command> = {}, others: (p: Player) => Partial<Command> = () => ({}), each?: () => void) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { s.m.step(new Map(s.m.players.map((p) => [p.id, { ...idle(p.yaw, p.pitch), ...(p === s.a ? { ...c, gear: !!c.gear && i === 0 } : others(p)) }]))); s.log.push(...s.m.events); s.m.events = []; each?.(); } };
const wear = (s: S) => { go(s, gearOf(s.a.kit.gear).rig + 0.05, { gear: true }); expect(s.a.active).toBeGreaterThan(gearOf(s.a.kit.gear).time - 1); };
const foe = (s: S, x: number, z: number, yaw = Math.PI): Player => { const b = s.m.add('b', 1, false); Object.assign(b, { x, z, y: 0, yaw, protection: 0 }); return b; };
const of = <T extends GameEvent['type']>(s: S, t: T) => s.log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === t);
const moved = (s: S) => of(s, 'move').filter((e) => e.who === s.a.id).map((e) => e.what);
const box: Solid[] = [[0, 15, 30, 1], [0, -15, 30, 1], [15, 0, 1, 30], [-15, 0, 1, 30]].map(([x, z, w, d]) => ({ x, z, w, d, h: 5, kind: 'w' }));
const wall = (x: number, z: number, w: number, d: number, h = 4): Solid => ({ x, z, w, d, h, kind: 'w' });

describe('Riot Sleeve', () => {
  it('takes bullets from the front, not from behind, at the legs or in the head', () => {
    const s = make('sleeve'), b = foe(s, 0, -8); wear(s); go(s, 0.5); go(s, 0.3, {}, () => ({ fire: true, pitch: Math.atan2(-0.6, 8) })); expect(s.a.health).toBe(100); expect(s.a.guard).toBeLessThan(GX.sleeve.health); expect(of(s, 'shield').length).toBeGreaterThan(1); expect(of(s, 'hit')).toHaveLength(0);
    expect(of(s, 'shot').some((e) => e.impacts[0].hit === 'shield')).toBe(true);
    const g = s.a.guard; Object.assign(b, { kickUp: 0, punchUp: 0, kickRight: 0, punchRight: 0 }); go(s, 0.2, {}, () => ({ fire: true, pitch: Math.atan2(-1.35, 8) })); expect(s.a.health).toBeLessThan(100); expect(s.a.guard).toBeGreaterThan(g - 60);
    const k = make('sleeve'); foe(k, 0, 8, 0); wear(k); go(k, 0.5); k.a.health = 1000; go(k, 0.3, {}, () => ({ fire: true, pitch: Math.atan2(-0.6, 8) })); expect(k.a.guard).toBe(GX.sleeve.health); expect(k.a.health).toBeLessThan(1000);
    const c = make('sleeve'); foe(c, 0, -8); wear(c); go(c, 0.5, { crouch: false }); c.a.crouching = true; c.a.height = MOVE.crouchHeight; go(c, 0.2, {}, () => ({ fire: true, pitch: Math.atan2(-1.35, 8) })); expect(c.a.health).toBe(100); expect(c.a.guard).toBeLessThan(GX.sleeve.health);
  });
  it('breaks, folds away for good, and gives you your gun back', () => {
    const s = make('sleeve'); foe(s, 0, -6); wear(s); expect(s.a.weapon.id).toBe('pistol'); s.a.guard = 20; go(s, 0.4, {}, () => ({ fire: true, pitch: Math.atan2(-0.6, 6) })); expect(s.a.guard).toBe(0); expect(s.a.active).toBe(0); expect(moved(s)).toContain('smashed');
    const f = make('sleeve'); wear(f); go(f, 0.6, { swap: true, melee: true, equip: true, sprint: true, forward: 1 }); expect(f.a.slot).toBe(1); expect(f.a.knife).toBeLessThanOrEqual(0); expect(f.a.ready).toBe(-1); expect(f.a.sprinting).toBe(false); expect(Math.hypot(f.a.vx, f.a.vz)).toBeLessThan(MOVE.walk);
    go(f, 0.1, { gear: true }); expect(f.a.guard).toBe(0); expect(f.a.slot).toBe(0); expect(moved(f)).toContain('folded'); go(f, 1, { gear: true }); expect(f.a.active).toBe(0); expect(f.a.rig).toBe(-1);
  });
  it('fires the sidearm, turns a knife, bounces what is thrown, and takes most of a blast', () => {
    const s = make('sleeve'), b = foe(s, 0, -1.4); wear(s); go(s, 0.5); go(s, 0.1, { fire: true }); expect(s.a.ammo).toBe(PISTOL.magazine - 1); b.health = 100; go(s, 0.5, {}, () => ({ melee: true })); expect(s.a.alive).toBe(true); expect(s.a.guard).toBe(GX.sleeve.health - GX.sleeve.blow);
    const t = make('sleeve'), k = foe(t, 0, -9); k.kit = kitOf([AMX27, PISTOL], 'tknife'); wear(t); let back = false; go(t, 1.2, {}, () => ({ equip: t.m.time < 0.95, pitch: -0.05 }), () => { back ||= t.m.things.some((q) => q.vz < 0 && q.z < 0); }); expect(t.a.alive).toBe(true); expect(back).toBe(true);
    const hurt = (on: boolean) => { const e = make('sleeve'), q = foe(e, 9, -9); if (on) wear(e); e.m.explode({ x: 0, y: 0.8, z: -1.6 }, q); return 100 - Math.max(0, e.a.health); }; expect(hurt(false)).toBe(100); expect(hurt(true)).toBeLessThan(35);
  });
});

describe('Body Double', () => {
  it('runs ahead, finds its way round a wall, turns when told, pretends to fire, and ends', () => {
    const s = make('double', [wall(0, -8, 6, 1)]); wear(s); expect(s.m.doubles).toHaveLength(1); const b = s.m.doubles[0].body; let far = 0; go(s, 4, {}, undefined, () => { far = Math.min(far, b.z); expect(s.m.space.blocked(b.x, b.y, b.z, MOVE.height, MOVE.step, 0.28)).toBe(false); }); expect(far).toBeLessThan(-12);
    s.a.yaw = Math.PI; go(s, 0.1, { gear: true }); const z = b.z; go(s, 1); expect(b.z).toBeGreaterThan(z + 3); go(s, 7.5); expect(s.m.doubles).toHaveLength(0); const what = of(s, 'double').map((e) => e.what); for (const w of ['out', 'turn', 'shot', 'down']) expect(what).toContain(w);
  });
  it('stops bullets, is worth nothing, and says who was fooled', () => {
    const s = make('double'), b = foe(s, 0, -12); wear(s); s.a.x = 20; go(s, 0.6, {}, () => ({ fire: true, pitch: -0.05 })); const down = of(s, 'double').find((e) => e.what === 'down')!; expect(down.by).toBe(b.id); expect(b.kills).toBe(0); expect(of(s, 'hit')).toHaveLength(0); expect(s.m.scores).toEqual([0, 0]); expect(s.a.active).toBe(0);
  });
  it('fools a bot, until it has had a good look', () => {
    const s = make('double', box); s.a.x = 12; s.a.z = 12; wear(s); const d = s.m.doubles[0], q = s.m.add('bot', 1, true); Object.assign(q, { x: 0, y: 0, z: 0, yaw: 0, protection: 0 }); q.spare = [0, 0]; q.mags = [0, 0]; q.ammo = 0; const bot = new Bot(q, s.m, new Nav(s.m.space, [{ x: 0, y: 0, z: 0 }]), NORMAL, rng(3)), on = () => (bot as unknown as { foe: Player | null }).foe === d.body; let took = 0;
    for (let i = 0; i < 240; i++) { Object.assign(d.body, { x: q.x - Math.sin(q.yaw) * 6, y: 0, z: q.z - Math.cos(q.yaw) * 6 }); s.m.step(new Map([[q.id, bot.command()]])); s.m.events = []; if (on()) took++; } expect(took * TICK).toBeGreaterThan(1); expect(took * TICK).toBeLessThan(2.2); expect(on()).toBe(false);
  });
});

describe('Chameleon Hood', () => {
  it('nearly gone when still, a shimmer moving, given away by a shot or a hit', () => {
    const s = make('hood'); expect(s.a.veil).toBe(1); wear(s); go(s, 1.5); expect(s.a.veil).toBeCloseTo(0.06, 1); go(s, 1.5, { forward: 1 }); expect(s.a.veil).toBeCloseTo(0.38, 1); go(s, 1.5); go(s, 0.3, { fire: true }); expect(s.a.veil).toBeGreaterThan(0.8); go(s, 2.2); expect(s.a.veil).toBeLessThan(0.1);
    s.m.damage(s.a, foe(s, 20, 20), 5, false, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1, 'x'); go(s, 0.3); expect(s.a.veil).toBeGreaterThan(0.8); go(s, 14); expect(s.a.veil).toBe(1);
  });
  it('bots notice you late, and not at all when you are still and far', () => {
    const seen = (on: boolean, far: number) => { const s = make('hood', box); if (on) wear(s); go(s, 1); const q = s.m.add('bot', 1, true); Object.assign(q, { x: 0, y: 0, z: -far, yaw: Math.PI }); q.protection = 0; const bot = new Bot(q, s.m, new Nav(s.m.space, [{ x: 0, y: 0, z: 0 }]), NORMAL, rng(3)); s.a.protection = 0; (bot as unknown as { look(): void }).look(); return !!(bot as unknown as { foe: Player | null }).foe; };
    expect(seen(false, 12)).toBe(true); expect(seen(true, 12)).toBe(false); expect(seen(true, 2)).toBe(true);
  });
});

describe('Ground Ear', () => {
  it('hears running, walking and landing, not crouch-walking, teammates or anyone out of reach', () => {
    const hear = (c: Partial<Command>, x = 8, team = 1, crouch = false) => { const s = make('ear'), b = foe(s, x, 0, 0); b.team = team; wear(s); s.log.length = 0; if (crouch) { b.crouching = true; } go(s, 1.5, {}, () => c); return of(s, 'tremor'); };
    const run = hear({ forward: 1, sprint: true }), walk = hear({ forward: 1 }); expect(run.length).toBeGreaterThan(2); expect(walk.length).toBeGreaterThan(1); expect(run[0].power).toBeGreaterThan(walk[0].power); expect(run[0].who).toBe(0);
    expect(hear({ forward: 1 }, 8, 1, true)).toHaveLength(0); expect(hear({ forward: 1, sprint: true }, 8, 0)).toHaveLength(0); expect(hear({ forward: 1, sprint: true }, 40)).toHaveLength(0); expect(hear({})).toHaveLength(0);
    const land = hear({ jump: true }); expect(land.length).toBeGreaterThan(0); expect(land[0].power).toBeGreaterThan(run[0].power);
  });
});

describe('Hard Foam', () => {
  const place = (s: S, pitch = -0.35) => { s.a.pitch = pitch; wear(s); go(s, 2); return s.m.foams[0]; };
  it('grows across the way you face, fitted to the space, and blocks sight, bullets and people', () => {
    const s = make('foam'), f = place(s); expect(f.left + f.right).toBeCloseTo(3.4, 1); expect(f.high).toBeCloseTo(2.1, 1); expect(f.up.every(Boolean)).toBe(true); const b = foe(s, 0, f.z - 5); expect(s.m.space.clear(eyeOf(s.a), eyeOf(b))).toBe(false);
    go(s, 0.3, { fire: true, pitch: 0 }); expect(b.health).toBe(100); expect(f.health).toBeLessThan(1); go(s, 2.5, { forward: 1, pitch: 0 }); expect(s.a.z).toBeGreaterThan(f.z); s.a.pitch = 0;
    const n = make('foam', [wall(-1.2, -5, 1, 30), wall(1.4, -5, 1, 30)]), g = place(n); expect(g.left + g.right).toBeCloseTo(1.6, 1); expect(g.up.every(Boolean)).toBe(true);
    const lid = make('foam', [{ x: 0, z: -5, w: 20, d: 30, b: 1.9, h: 2.4, kind: 'ceiling' }]), l = place(lid); expect(l.high).toBeLessThan(1.9); expect(l.high).toBeGreaterThan(1.7);
  });
  it('can be climbed, stands 20 seconds, breaks sooner to a blast than to bullets, and leaves nothing behind', () => {
    const s = make('foam'), n = s.m.space.solids.length, f = place(s); let top = 0; go(s, 2, { forward: 1, pitch: 0 }); go(s, 0.8, { forward: 1, jump: true, pitch: 0 }, undefined, () => { top = Math.max(top, s.a.y); }); expect(top).toBeGreaterThan(1.9); go(s, 18); expect(s.m.foams).toHaveLength(0); expect(s.m.space.solids).toHaveLength(n); expect(s.m.space.extra).toHaveLength(0); expect(s.a.y).toBe(0);
    const e = make('foam'), g = place(e), q = foe(e, 20, 20); e.m.explode({ x: g.x, y: 1, z: g.z - 1.2 }, q); const once = g.health; expect(once).toBeLessThan(0.2); e.m.explode({ x: g.x, y: 1, z: g.z - 1.2 }, q); expect(e.m.foams).toHaveLength(0); expect(e.m.space.extra).toHaveLength(0); expect(e.a.active).toBe(0); void f;
    const d = make('foam'); place(d); d.m.damage(d.a, foe(d, 20, 20), 500, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 1, 'x'); go(d, 3); expect(d.a.alive).toBe(true); expect(d.m.foams).toHaveLength(1); expect(d.m.space.extra.length).toBeGreaterThan(0);
    // still one each: the next life's wall takes the place of the last one's
    const old = d.m.foams[0].id; d.a.protection = 0; Object.assign(d.a, { x: 8, z: 8, yaw: 0, pitch: -0.35 }); wear(d); go(d, 2); expect(d.m.foams).toHaveLength(1); expect(d.m.foams[0].id).not.toBe(old); expect(d.m.space.extra).toHaveLength(d.m.foams[0].up.length); d.m.damage(d.a, d.m.players[1], 500, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 1, 'x'); go(d, 21); expect(d.m.foams).toHaveLength(0); expect(d.m.space.extra).toHaveLength(0);
  });
  it('never moves or shuts in someone standing where it grows, and closes once they leave', () => {
    const t = make('foam'), at = place(t); for (let k = 0; k < 9; k++) {
      const s = make('foam'), b = foe(s, at.x - 1.6 + k * 0.4, at.z + (k % 3) * 0.2 - 0.2), x = b.x, z = b.z; b.health = 1e6; const f = place(s); expect(Math.hypot(b.x - x, b.z - z), `spot ${k}`).toBeLessThan(0.01); expect(f.up.some((u) => !u)).toBe(true); b.yaw = 0; go(s, 1, {}, () => ({ forward: 1 })); expect(b.z).toBeLessThan(z - 2); go(s, 0.2); expect(f.up.every(Boolean)).toBe(true);
    }
  });
  it('a cable stops short of it, a climber lets go when it falls, and bots find a way round', () => {
    const s = make('snapback'); wear(s); go(s, 1.6, { forward: 1 }); const f: S['m']['foams'][0] = { id: 9, who: 0, x: 0, y: 0, z: -3, yaw: 0, left: 1.7, right: 1.7, high: 2.1, health: 1, age: 0, up: [true, true, true] }; for (let i = 0; i < 3; i++) s.m.space.put({ x: -1.13 + i * 1.13, z: f.z, w: 1.14, d: 0.6, h: 2.1, b: 0, kind: 'foam' }); expect(s.a.z).toBeLessThan(-4); go(s, 1.2, { gear: true }); expect(s.a.reel).toBeNull(); expect(s.a.z).toBeLessThan(-3.6);
    const m = make('boots', [wall(-6, -3, 9, 1), wall(6, -3, 9, 1), ...box]), nav = new Nav(m.m.space, [{ x: 0, y: 0, z: 0 }]), A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: -6 }; expect(nav.path(A, B, m.m.space).every((p) => Math.abs(p.x) < 1.6)).toBe(true); const e = m.m.space.put({ x: 0, z: -3, w: 3.4, d: 0.6, h: 2.1, b: 0, kind: 'foam' }); expect(nav.straight(A, B, m.m.space)).toBe(false); expect(nav.path(A, B, m.m.space).length).toBeGreaterThan(5); m.m.space.take(e); expect(nav.straight(A, B, m.m.space)).toBe(true);
  });
});

describe('Third Arm', () => {
  it('fires by itself at whoever is in front and near, not behind, far, hidden or while you sprint', () => {
    const shots = (x: number, z: number, c: Partial<Command> = {}, veil = 1, solids: Solid[] = []) => { const s = make('arm', solids), b = foe(s, x, z); b.health = 1e5; wear(s); s.log.length = 0; go(s, 2, c, undefined, () => { b.veil = veil; }); return of(s, 'arm'); };
    const hit = shots(0, -10); expect(hit.length).toBeGreaterThanOrEqual(5); expect(hit.length).toBeLessThanOrEqual(7); expect(hit.filter((e) => e.foe === 1).length).toBeGreaterThan(2);
    expect(shots(0, 10)).toHaveLength(0); expect(shots(0, -30)).toHaveLength(0); expect(shots(0, -10, {}, 0.06)).toHaveLength(0); expect(shots(0, -20, { forward: 1, sprint: true }).length).toBe(0); expect(shots(0, -10, {}, 1, [wall(0, -5, 8, 1)])).toHaveLength(0);
  });
  it('its kills are yours, and a Body Double fools it', () => {
    const s = make('arm'), b = foe(s, 0, -6); b.health = 15; wear(s); go(s, 3); expect(s.a.kills).toBe(1); expect(of(s, 'kill')[0].weapon).toBe('Third Arm'); expect(s.a.ammo).toBe(30);
    const d = make('arm'), q = foe(d, 0, 40, 0); q.kit = kitOf([AMX27, PISTOL], 'frag', [], 'double'); go(d, 0.7, {}, () => ({ gear: true })); Object.assign(d.m.doubles[0].body, { x: 0, z: -8 }); wear(d); d.log.length = 0; go(d, 1.5, {}, undefined, () => { const x = d.m.doubles[0]; if (x) Object.assign(x.body, { x: 0, z: -8, y: 0 }); }); expect(of(d, 'arm').length).toBeGreaterThan(0); expect(of(d, 'double').some((e) => e.by === 0)).toBe(true);
  });
});

describe('all six', () => {
  const NEW: GearId[] = ['sleeve', 'double', 'hood', 'ear', 'foam', 'arm'];
  it('once a life, gone at death, back next life', () => { for (const g of NEW) { const s = make(g); wear(s); go(s, 0.8); const walls = s.m.foams.length; s.m.damage(s.a, foe(s, 30, 30), 5000, false, { x: 0, y: 0, z: -1 }, { x: 0, y: 1.6, z: 0 }, 1, 'x', true); go(s, 0.1); expect(s.a.alive, g).toBe(false); expect([s.a.active, s.a.guard, s.m.doubles.length, s.m.cans.length, s.m.foams.length], g).toEqual([0, 0, 0, 0, walls]); go(s, HEAL); expect(s.a.alive).toBe(true); expect(s.a.power).toBe(1); expect(s.a.veil).toBe(1); } });
  it('the edge of every map', () => {
    for (const map of MAPS) for (const g of ['double', 'foam'] as GearId[]) for (const side of [0, 1, 2, 3]) {
      const s = make(g, [], map), far = [...map.spawns].sort((a, b) => (side < 2 ? b.x - a.x : b.z - a.z) * (side % 2 ? 1 : -1))[0], yaw = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][side]; Object.assign(s.a, { x: far.x, y: far.y, z: far.z, yaw, pitch: 0.1, protection: 0 }); wear(s);
      go(s, 11, {}, undefined, () => { for (const d of s.m.doubles) { expect(Math.abs(d.body.x)).toBeLessThan(map.halfX); expect(Math.abs(d.body.z)).toBeLessThan(map.halfZ); expect(d.body.y).toBeGreaterThan(-20); } for (const f of s.m.foams) for (const k of [-f.left, f.right]) { expect(Math.abs(f.x + Math.cos(f.yaw) * k)).toBeLessThan(map.halfX + 0.1); expect(Math.abs(f.z - Math.sin(f.yaw) * k)).toBeLessThan(map.halfZ + 0.1); } }); if (s.a.alive) expect(Math.hypot(s.a.x - far.x, s.a.z - far.z)).toBeLessThan(0.7);
    }
  }, 60000);
  it('bots use all of them, and the same start gives the same match', () => {
    const play = () => { const map = MAPS[0], r = rng(5), m = new Match(map, r, { ...TDM, limit: 60, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([PRIMARIES[i % 4], PISTOL], 'frag', [], NEW[i % 6])), m, nav, NORMAL, r)), used = new Set<string>(); let sum = 0;
      for (let t = 0; t < 60 * 150; t++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'move' && e.what === 'geared') used.add(m.get(e.who)!.kit.gear); m.events = []; } for (const p of m.players) sum += p.x * 3 + p.z + p.kills * 100; return { used: [...used].sort(), sum }; };
    const a = play(); expect(a.used).toEqual([...NEW].sort()); expect(play()).toEqual(a);
  }, 120000);
  it('online, the other side sees every one, and your own keeps up', () => {
    expect(WORDS.length).toBeLessThan(256); for (const g of NEW) {
      const R = rng(4), map = MAPS[0], m = new Match(map, R, { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 }), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: kitOf([AMX27, PISTOL], 'frag', [], g) })); for (const q of people) m.add(q.name, q.team, false, q.kit);
      let t = 0; const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, m.rules, people, id, (a) => up.push([t + 5, a])); host.join(p, (a) => down.push([t + 5, a])); return { p, c, up, down }; }), seen = new Set<string>(); let kinds = new Set<string>();
      const step = (press: (i: number) => Partial<Command>) => { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { while (e.down[0]?.[0] <= t) e.c.receive(e.down.shift()![1]); for (const v of e.c.frame()) if (i === 1) kinds.add(v.type); e.c.press({ ...idle(e.c.me.yaw, -0.3), ...press(i) }); }); };
      for (let i = 0; i < 60; i++) step(() => ({})); for (let i = 0; i < 200; i++) { step((w) => (w === 0 ? { gear: i === 0, forward: i > 120 ? 1 : 0 } : {})); const o = ends[1].c.match, q = o.get(0)!; if (q.guard > 100) seen.add('sleeve'); if (q.veil < 0.3) seen.add('hood'); if (o.doubles[0]?.body.alive) seen.add('double'); if (o.cans.length) seen.add('can'); if (o.foams[0]?.up.every(Boolean) && o.space.extra.length === m.space.extra.length) seen.add('foam'); }
      if (g === 'ear' || g === 'arm') expect(ends[1].c.match.get(0)!.active, g).toBeGreaterThan(0); else expect([...seen], g).toContain(g); if (g === 'foam') expect([...seen]).toContain('can'); const e = ends[0]; expect(Math.hypot(e.p.x - e.c.me.x, e.p.z - e.c.me.z), g).toBeLessThan(1.2); expect(e.c.me.active > 0, g).toBe(true); expect(e.c.me.slot, g).toBe(e.p.slot);
    }
  });
  it('bots know every GEAR they are given', () => { for (const g of NEW) expect(BOT_GEAR).toContain(g); void GX; });
});
const HEAL = 2.1;
