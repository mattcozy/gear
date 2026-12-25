import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL, PRIMARIES, S769 } from '../src/sim/weapons';
import { TICK } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { GEARS, GX, gearOf, kitOf, type GearId } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import type { GameMap } from '../src/sim/dockyard';
import type { Solid } from '../src/sim/solid';
import { Match, PRACTICE, TDM } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 60, halfZ: 60, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const rules = { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 };
const make = (gear: GearId, solids: Solid[] = [], guns = [AMX27, PISTOL]) => { const m = new Match(flat(solids), rng(7), rules), a = m.add('a', 0, false, kitOf(guns, 'frag', [], gear)), log: string[] = []; a.protection = 0; Object.assign(a, { x: 0, z: 0, yaw: 0 }); return { m, a, log }; };
type S = ReturnType<typeof make>;
const go = (s: S, seconds: number, c: Partial<Command> = {}, each?: () => void) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { s.m.step(new Map([[s.a.id, { ...idle(s.a.yaw, 0), ...c }]])); for (const e of s.m.events) s.log.push(e.type === 'move' ? `${e.who}:${e.what}` : e.type); s.m.events = []; c = { ...c, gear: false, crouch: false }; each?.(); } return s.log; };
const wear = (s: S) => { go(s, gearOf(s.a.kit.gear).rig + 0.1, { gear: true }); expect(s.a.active).toBeGreaterThan(gearOf(s.a.kit.gear).time - 1); };
const foe = (s: S, x: number, z: number): Player => { const b = s.m.add('b', 1, false); Object.assign(b, { x, z, y: 0, protection: 0 }); return b; };

describe('GEAR', () => {
  it('works once a life, takes time to put on, runs out after 15 seconds, and comes back next life', () => {
    const s = make('boots'); go(s, 0.3, { gear: true, fire: true }); expect(s.a.rig).toBeGreaterThan(0); expect(s.a.ammo).toBe(30); go(s, 0.9); expect(s.a.active).toBeGreaterThan(14);
    go(s, 15); expect(s.a.active).toBe(0); expect(s.log).toContain('0:gearoff'); go(s, 0.2, { gear: true }); expect(s.a.rig).toBe(-1); s.m.respawn(s.a); expect(s.a.power).toBe(1);
  });
  it('Jump Boots: three times the height', () => { const top = (on: boolean) => { const s = make('boots'); if (on) wear(s); let h = 0; go(s, 0.05); go(s, 1.6, { jump: true }, () => { h = Math.max(h, s.a.y); }); return h; }; expect(top(true) / top(false)).toBeGreaterThan(2.8); expect(top(true) / top(false)).toBeLessThan(3.2); });
  it('Stim Slide: longer and steerable, with a wait before the next one that a jump does not skip', () => {
    const s = make('stim'); wear(s); go(s, 0.4, { forward: 1 }); const z = s.a.z, boosts = () => s.log.filter((e) => e === '0:boost').length; go(s, 1.1, { crouch: true }); expect(z - s.a.z).toBeGreaterThan(11);
    go(s, 0.2, { forward: 1 }); go(s, 0.1, { forward: 1, crouch: true }); expect(boosts()).toBe(1); go(s, 0.8, { forward: 1 }); expect(boosts()).toBe(2); expect(s.a.crouching).toBe(false); go(s, 0.5, { right: 1 }); expect(s.a.vx).toBeGreaterThan(8);
    const j = make('stim'); wear(j); go(j, 0.4, { forward: 1 }); go(j, 0.3, { crouch: true }); go(j, 0.05, { forward: 1, jump: true }); go(j, 0.4, { forward: 1 }); go(j, 0.05, { forward: 1, crouch: true }); expect(j.a.slide).toBeLessThanOrEqual(0);
  });
  it('Sentry Stick: leaps like a frog, holds a wall, shoots from it, and launches where you look', () => {
    const f = make('stick'); wear(f); go(f, 0.4, { forward: 1 }); const z = f.a.z; go(f, 0.05, { forward: 1, jump: true }); go(f, 1.4, { forward: 1 }); expect(z - f.a.z).toBeGreaterThan(8);
    const s = make('stick', [{ x: 0, z: -3, w: 8, d: 1, h: 6, kind: 'w' }, { x: 0, z: 9, w: 8, d: 1, h: 6, kind: 'w' }]); wear(s); go(s, 0.05, { jump: true, forward: 1 }); go(s, 0.7, { forward: 1 }); expect(s.a.cling).toBeTruthy(); const y = s.a.y; expect(y).toBeGreaterThan(0.4);
    go(s, 2); expect(s.a.y).toBe(y); const n = s.a.ammo; go(s, 0.3, { fire: true }); expect(s.a.ammo).toBeLessThan(n);
    // turn round and jump: across to the far wall, and stuck to it
    s.log.length = 0; go(s, 0.05, { yaw: Math.PI, pitch: 0.2 }); go(s, 0.05, { yaw: Math.PI, pitch: 0.2, jump: true }); go(s, 1, { yaw: Math.PI, pitch: 0.2, forward: 1 }); expect(s.log).toContain('0:leap'); expect(s.a.cling).toBeTruthy(); expect(s.a.z).toBeGreaterThan(7);
    go(s, 20); expect(s.a.cling).toBeNull(); go(s, 1); expect(s.a.y).toBe(0);
  });
  it('Sentry Stick: holds a ceiling, and still climbs crates', () => {
    const s = make('stick', [{ x: 0, z: 0, w: 20, d: 20, b: 2.7, h: 3, kind: 'c' }]); wear(s); go(s, 0.05); go(s, 0.6, { jump: true }); expect(s.a.cling?.y).toBe(-1); go(s, 0.1, { crouch: true }); go(s, 0.7); expect(s.a.y).toBe(0);
    const c = make('stick', [{ x: 0, z: -2, w: 1.3, d: 1.3, h: 1.3, kind: 'crate' }]); wear(c); go(c, 0.4, { forward: 1 }); go(c, 0.8, { forward: 1, jump: true }); expect(c.log).toContain('0:mantle');
  });
  it('Sentry Stick lets go when you walk away from the wall, but not when you lean on it', () => {
    const s = make('stick', [{ x: 0, z: -2, w: 8, d: 1, h: 6, kind: 'c' }]); wear(s); s.a.yaw = 0; go(s, 0.6, { jump: true, forward: 1 }); go(s, 0.4, { forward: 1 }); expect(s.a.cling).toBeTruthy(); go(s, 1, { forward: 1 }); expect(s.a.cling).toBeTruthy(); go(s, 0.2, { forward: -1 }); expect(s.a.cling).toBeTruthy(); go(s, 0.3, { forward: -1 }); expect(s.a.cling).toBeNull(); go(s, 1); expect(s.a.y).toBe(0);
  });
  it('Teflon Knees: rolls behind the nearest cover, out of sight', () => {
    const s = make('knees', [{ x: 3, z: -1.5, w: 3, d: 0.6, h: 1.3, kind: 'barrier' }]), b = foe(s, 3, -14); wear(s); go(s, 0.7, { crouch: true }); expect(s.log).toContain('0:roll'); expect(Math.hypot(s.a.x, s.a.z)).toBeGreaterThan(0.8); expect(s.a.crouching).toBe(true); expect(s.m.space.clear({ x: b.x, y: 1.6, z: b.z }, { x: s.a.x, y: 0.9, z: s.a.z })).toBe(false);
    const o = make('knees'); foe(o, 0, -10); wear(o); go(o, 0.4, { crouch: true, right: 1 }); expect(o.a.x).toBeGreaterThan(3.5); expect(o.a.crouching).toBe(false);
    const e = make('knees'); wear(e); go(e, 0.5, { crouch: true }); expect(e.a.z).toBeLessThan(-4);
  });
  it('Magnetic Repulsion: throws the one you look at for 75, more for hitting a wall, one try', () => {
    const s = make('magnet'), b = foe(s, 0, -6); wear(s); go(s, 0.1, { fire: true }); go(s, 2.6); expect(b.z).toBeLessThan(-45); expect(b.health).toBe(25); expect(s.a.active).toBe(0);
    const w = make('magnet', [{ x: 0, z: -14, w: 10, d: 0.3, h: 4, kind: 'w' }]), c = foe(w, 0, -6); wear(w); go(w, 0.1, { fire: true }); go(w, 1.5); expect(c.z).toBeGreaterThan(-14); expect(c.health).toBe(10); expect(w.log).toContain('1:thud');
    const n = make('magnet', [{ x: 0, z: -8, w: 10, d: 0.3, h: 4, kind: 'w' }]), e = foe(n, 0, -6.5); wear(n); go(n, 0.1, { fire: true }); go(n, 1); expect(e.health).toBe(25);
    const k = make('magnet'), h = foe(k, 0, -6); wear(k); h.health = 60; go(k, 0.2, { fire: true }); expect(h.alive).toBe(false); expect(k.a.kills).toBe(1);
    const x = make('magnet', [{ x: 0, z: -3, w: 10, d: 0.3, h: 4, kind: 'w' }]), d = foe(x, 0, -6); wear(x); go(x, 0.5, { fire: true }); expect(d.z).toBe(-6); expect(d.health).toBe(100); expect(x.a.active).toBe(0);
  });
  it('Kickback Gloves: firing at the floor flies for free, shooting back drives you forward, and every gun pushes alike', () => {
    const up = make('kickback'); wear(up); let h = 0, low = 99; go(up, 1, { fire: true, pitch: -1.4 }, () => { h = Math.max(h, up.a.y); }); expect(h).toBeGreaterThan(2.5); const left = up.a.ammo; go(up, 2, { fire: true, pitch: -1.4 }, () => { low = Math.min(low, up.a.y); }); expect(low).toBeGreaterThan(1.5); expect(up.a.ammo).toBe(left); expect(up.a.health).toBe(100);
    const g = make('kickback', [], [S769, PISTOL]); wear(g); go(g, 0.1, { jump: true }); go(g, 0.4, { fire: true, yaw: Math.PI, pitch: -0.2 }); expect(g.a.vz).toBeLessThan(-4); expect(g.a.ammo).toBeLessThan(S769.magazine);
    const off = make('kickback'); go(off, 0.5, { fire: true, pitch: -1.4 }); expect(off.a.y).toBe(0);
  });
  it('Snapback Belt: brings you back the way you came, round corners', () => {
    const s = make('snapback', [{ x: 3, z: -4, w: 10, d: 0.5, h: 4, kind: 'w' }]); wear(s); go(s, 0.8, { right: -1 }); go(s, 2.2, { forward: 1 }); go(s, 1.2, { right: 1 }); const far = Math.hypot(s.a.x, s.a.z); expect(far).toBeGreaterThan(7);
    let hit = false; go(s, 1.3, { gear: true }, () => { if (s.m.space.blocked(s.a.x, s.a.y, s.a.z, 1.5, 0.45, 0.25)) hit = true; }); expect(Math.hypot(s.a.x, s.a.z)).toBeLessThan(0.5); expect(hit).toBe(false); expect(s.a.active).toBeGreaterThan(5); expect(s.a.reel).toBeNull();
    // out and back a second time, to the same anchor
    go(s, 1, { right: -1 }); expect(Math.hypot(s.a.x, s.a.z)).toBeGreaterThan(3); go(s, 1.3, { gear: true }); expect(Math.hypot(s.a.x, s.a.z)).toBeLessThan(0.5); expect(s.log.filter((e) => e === '0:snapped').length).toBe(2); go(s, 14); expect(s.a.active).toBe(0); expect(s.a.anchor).toBeNull();
    const n = make('snapback'); wear(n); go(n, 20.2, { forward: 0.3 }); expect(n.a.anchor).toBeNull(); expect(Math.hypot(n.a.x, n.a.z)).toBeGreaterThan(5);
  });
  it('Teflon Knees: with nobody in sight it still finds cover from what lies ahead', () => { const s = make('knees', [{ x: 2.5, z: -2, w: 3, d: 0.6, h: 1.3, kind: 'barrier' }]); wear(s); expect(s.m.coverFor(s.a)).toBeTruthy(); go(s, 0.8, { crouch: true }); expect(s.a.crouching).toBe(true); expect(s.a.x).toBeGreaterThan(0.6); });
  it('every one is described', () => { expect(GEARS.length).toBe(13); for (const g of GEARS) expect(g.about.length).toBeGreaterThan(30); expect(GX.boots.height).toBe(3); });
});

describe('GEAR on every map', () => {
  for (const map of MAPS) it(`${map.name}: mashing buttons never breaks out or gets stuck in a wall`, () => {
    const r = rng(31), m = new Match(map, r, rules), ps = GEARS.map((g, i) => m.add(g.id, i % 2, false, kitOf([PRIMARIES[i % 4], PISTOL], 'flash', [], g.id))); const c = ps.map(() => idle()); let stuck = 0, high = 0;
    for (let i = 0; i < 60 * 150; i++) {
      ps.forEach((p, k) => { p.spare = p.spare.map(() => 99); if (i % 20 === k) c[k] = { ...c[k], forward: r() < 0.8 ? 1 : -1, right: r() * 2 - 1, yaw: r() * 6.28, pitch: r() < 0.4 ? -1.3 : r() - 0.5, jump: r() < 0.5, sprint: r() < 0.6, fire: r() < 0.4 }; c[k].crouch = r() < 0.03; c[k].gear = r() < 0.02; });
      m.step(new Map(ps.map((p, k) => [p.id, { ...c[k] }]))); m.events = [];
      for (const p of ps) if (p.alive) { expect(Number.isFinite(p.x + p.y + p.z)).toBe(true); expect(Math.abs(p.x)).toBeLessThanOrEqual(map.halfX); expect(Math.abs(p.z)).toBeLessThanOrEqual(map.halfZ); high = Math.max(high, p.y); expect(p.y).toBeGreaterThan(Math.min(0, map.ground?.(p.x, p.z) ?? 0) - 0.6); if (!p.reel && !p.mantle && m.space.blocked(p.x, p.y, p.z, 0.9, 0.5, 0.15)) stuck++; }
    }
    console.log(map.name, 'highest', high.toFixed(1), 'ticks inside something', stuck); expect(stuck).toBeLessThan(60);
  }, 60000);
  for (const map of MAPS) it(`${map.name}: bots use it and matches still finish`, () => {
    const r = rng(5), m = new Match(map, r, { ...TDM, limit: 40, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), ids: GearId[] = ['stim', 'knees', 'magnet'], bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf([PRIMARIES[i % 4], PISTOL], 'frag', [], ids[i % 3])), m, nav, NORMAL, r)), used: Record<string, number> = {};
    let n = 0; while (m.phase !== 'over' && n++ < 60 * 600) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'move' && ['geared', 'boost', 'roll'].includes(e.what)) used[e.what] = (used[e.what] ?? 0) + 1; else if (e.type === 'pulse') used[e.hit >= 0 ? 'push' : 'miss'] = (used[e.hit >= 0 ? 'push' : 'miss'] ?? 0) + 1; m.events = []; }
    console.log(map.name, Math.round(n / 60) + 's', m.scores.join('-'), JSON.stringify(used)); expect(Math.max(...m.scores)).toBeGreaterThanOrEqual(40); expect(used.geared).toBeGreaterThan(3);
  }, 60000);
});
