// Smoke and the Winch Glove, alone, in a whole match, and online.
import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL, WEAPONS } from '../src/sim/weapons';
import { MOVE, TICK } from '../src/sim/tuning';
import { eyeOf, idle, spreadOf, type Command, type Player } from '../src/sim/player';
import { EQUIPMENT, FX, GEARS, GX, gearOf, kitOf, type AugmentId, type EquipId, type GearId } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import type { GameMap } from '../src/sim/dockyard';
import { Space, type Solid } from '../src/sim/solid';
import { FFA, Match, PRACTICE, type GameEvent } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';
import { Assist } from '../src/client/assist';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';
import { NET } from '../src/net/wire';
import { outside } from './ledges';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 60, halfZ: 60, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const rules = { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 };
const make = (equip: EquipId, gear: GearId, solids: Solid[] = [], augs: AugmentId[] = []) => { const m = new Match(flat(solids), rng(7), rules), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], equip, augs, gear)), log: GameEvent[] = []; a.protection = 0; Object.assign(a, { x: 0, z: 0, yaw: 0 }); return { m, a, log }; };
type S = ReturnType<typeof make>;
const go = (s: S, seconds: number, c: Partial<Command> = {}, each?: () => void) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { s.m.step(new Map([[s.a.id, { ...idle(s.a.yaw, s.a.pitch), ...c }]])); s.log.push(...s.m.events); s.m.events = []; c = { ...c, gear: false, crouch: false, reload: false }; each?.(); } };
const moves = (s: S, what: string) => s.log.filter((e) => e.type === 'move' && e.who === s.a.id && e.what === what).length;
const foe = (s: S, x: number, z: number, bot = false, equip: EquipId = 'frag', augs: AugmentId[] = []): Player => { const b = s.m.add('b', 1, bot, kitOf([AMX27, PISTOL], equip, augs)); Object.assign(b, { x, z, y: 0, protection: 0 }); return b; };
/** a fence, so there is an end to what bots map out */
const PEN = [[0, -20, 30, 1], [0, 20, 30, 1], [-15, 0, 1, 41], [15, 0, 1, 41]].map(([x, z, w, d]): Solid => ({ x, z, w, d, h: 4, kind: 'crate' }));
const wall = (x: number, z: number, w: number, d: number, h: number, b?: number): Solid => ({ x, z, w, d, h, b, kind: 'crate' });

/** a cloud standing at a spot, as if a can had just gone off there */
const cloud = (s: S, x: number, z: number, y = 0.05) => { s.m.things.push({ id: 900 + s.m.things.length, kind: 'smoke', who: s.a.id, x, y, z, vx: 0, vy: 0, vz: 0, age: 2, stuck: 0, yaw: 0, pitch: 0, tick: 2 }); };

describe('Smoke', () => {
  it('goes off a second after it lands, stands for eleven, thins out and is gone', () => {
    const s = make('smoke', 'boots'); s.a.pitch = -0.2; go(s, 0.1); go(s, 0.3, { equip: true }); go(s, 0.02); expect(s.m.things).toHaveLength(1); let landed = -1, popped = -1, thin = -1; const t0 = s.m.time;
    go(s, 18, {}, () => { const t = s.m.things[0]; if (!t) return; if (landed < 0 && t.tick > 0) landed = s.m.time; if (popped < 0 && t.stuck >= 0) popped = s.m.time; if (t.stuck >= 0) thin = s.m.time; });
    expect(landed - t0).toBeGreaterThan(0.3); expect(popped - landed).toBeCloseTo(FX.smoke.fuse, 1); expect(thin - popped).toBeCloseTo(12.5, 1); expect(s.m.things).toHaveLength(0); expect(s.log.filter((e) => e.type === 'smoke')).toHaveLength(1); expect(EQUIPMENT[EQUIPMENT.length - 1].id).toBe('smoke');
  });
  it('nobody sees through it from any side, and everybody sees past it, over it and up close', () => {
    const s = make('smoke', 'boots'); cloud(s, 0, 0); const see = (a: [number, number, number], b: [number, number, number]) => s.m.sees({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] }); expect(see([-9, 1.6, 0], [9, 1.2, 0])).toBe(true); go(s, 2);
    for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); for (const off of [0, 1, 2, 3]) for (const h of [0.4, 1, 1.6]) expect(see([c * 10 - n * off, 1.6, n * 10 + c * off], [-c * 10 - n * off, h, -n * 10 + c * off]), `${i} ${off} ${h}`).toBe(false); expect(see([c * 14, 25, n * 14], [0, 1, 0])).toBe(false); }
    expect(see([-9, 1.6, 4.6], [9, 1.6, 4.6])).toBe(true); expect(see([-9, 5, 0], [9, 5, 0])).toBe(true); expect(see([0, 1.6, 0], [0, 1.6, 9])).toBe(false); expect(see([0, 1.6, 0], [0.8, 1.4, 0.4])).toBe(true); expect(s.m.space.clear({ x: -9, y: 1.6, z: 0 }, { x: 9, y: 1.2, z: 0 })).toBe(true);
    go(s, 10.4); expect(see([-9, 1.6, 0], [9, 1.2, 0])).toBe(true);
  });
  it('walls hold it in: the room next door stays clear', () => {
    const s = make('smoke', 'boots', [wall(2, 0, 0.3, 20, 4)]); cloud(s, 1, 0); go(s, 2); for (const q of s.m.clouds[0].puffs) expect(q.x).toBeLessThan(1.86); expect(s.m.sees({ x: 2.6, y: 1.6, z: -8 }, { x: 2.6, y: 1.6, z: 8 })).toBe(true); expect(s.m.sees({ x: 0.5, y: 1.6, z: -8 }, { x: 0.5, y: 1.6, z: 8 })).toBe(false);
  });
  it('bullets go through it, aim help and machines do not', () => {
    const s = make('smoke', 'arm'), b = foe(s, 0, -14); const pull = () => { const w = { forward: 1, right: 0, lookX: 0, lookY: 0 } as never as Parameters<Assist['apply']>[0], h = new Assist(); s.a.yaw = 0.08; h.apply(w, 'touch', s.m, s.a, 0.016, true); s.a.yaw = 0; return w.lookX; };
    expect(pull()).not.toBe(0); s.a.rig = -1; s.a.active = 12; b.z = -12; go(s, 0.5); expect(s.a.armFoe).toBe(b.id); const had = b.health; cloud(s, 0, -6); go(s, 1); expect(pull()).toBe(0); expect(s.a.armFoe).toBe(-1); b.health = 100; void had; s.a.active = 0;
    go(s, 0.4, { fire: true, aim: true, pitch: -0.03 }); expect(b.health).toBeLessThan(100);
  });
  it('a bot stops shooting at someone it lost in it', () => {
    const play = (smoke: boolean) => { const s = make('smoke', 'boots', PEN), b = foe(s, 0, -16, true), bot = new Bot(b, s.m, new Nav(s.m.space, s.m.map.spawns), NORMAL, rng(5)); b.yaw = Math.PI; let early = 0, late = 0; for (let i = 0; i < 200; i++) { s.a.health = 100; b.x = 0; b.z = -16; if (i === 90 && smoke) cloud(s, 0, -8); const c = bot.command(); if (c.fire) i < 90 ? early++ : i > 115 ? late++ : 0; s.m.step(new Map([[b.id, c]])); s.m.events = []; } return [early, late]; };
    const [e0, l0] = play(false), [e1, l1] = play(true); expect(e0).toBeGreaterThan(5); expect(l0).toBeGreaterThan(5); expect(e1).toBe(e0); expect(l1).toBe(0);
  });
  it('a bot that is losing throws one between you', () => {
    let thrown = 0; for (let k = 0; k < 6; k++) { const s = make('frag', 'boots', PEN), b = foe(s, 0, -15, true, 'smoke'), bot = new Bot(b, s.m, new Nav(s.m.space, s.m.map.spawns), NORMAL, rng(50 + k)); b.yaw = Math.PI; for (let i = 0; i < 1200 && b.gear > 0; i++) { b.health = 50; s.a.health = 100; s.m.step(new Map([[b.id, bot.command()]])); for (const e of s.m.events) if (e.type === 'toss') thrown++; s.m.events = []; } } expect(thrown).toBeGreaterThan(3);
  });
  it('Rear Sensor and Trace say nothing about someone behind it', () => {
    const feel = (smoke: boolean) => { const s = make('smoke', 'boots', [], ['nape']), b = foe(s, 0, 14); s.a.yaw = 0; b.yaw = 0; if (smoke) cloud(s, 0, 7); let n = 0; for (let i = 0; i < 90; i++) { s.m.step(new Map([[b.id, idle(0, -0.02)]])); for (const e of s.m.events) if (e.type === 'nape' && i > 40) n++; s.m.events = []; } return n; }; expect(feel(false)).toBeGreaterThan(0); expect(feel(true)).toBe(0);
  });
  it('a fifth cloud makes the oldest thin out', () => { const s = make('smoke', 'boots'); for (let i = 0; i < 4; i++) { cloud(s, i * 9 - 14, -20); go(s, 0.5); } const t = { ...s.m.things[0] }; s.m.things.push({ ...t, id: 950, x: 20, z: 20, stuck: -1, tick: FX.smoke.fuse }); go(s, 1.6); expect(s.m.things).toHaveLength(4); expect(s.m.things.some((q) => q.id === t.id)).toBe(false); });
});

describe('Winch Glove', () => {
  const on = (s: S) => { go(s, gearOf('winch').rig + 0.05, { gear: true }); expect(s.a.hooks).toBe(3); expect(s.a.active).toBeGreaterThan(14); };
  it('hauls you to a wall fast, three times, then it is spent', () => {
    const s = make('frag', 'winch', [wall(0, -24, 20, 1, 9), wall(0, 4, 20, 1, 9)]); on(s); let t = 0, top = 0; go(s, 2.4, { gear: true }, () => { if (s.a.reel) { t += TICK; top = Math.max(top, Math.hypot(s.a.vx, s.a.vy, s.a.vz)); } }); expect(s.a.z).toBeCloseTo(-23.5 + 0.38, 1); expect(top).toBeCloseTo(16, 0); expect(t).toBeGreaterThan(1.4); expect(t).toBeLessThan(2.2); expect(s.a.hooks).toBe(2); expect(moves(s, 'hooked')).toBe(1);
    s.a.yaw = Math.PI; go(s, 3.6, { gear: true }); expect(s.a.z).toBeGreaterThan(2.9); s.a.yaw = 0; go(s, 3.6, { gear: true }); expect(s.a.z).toBeLessThan(-22.9); expect(s.a.active).toBe(0); expect(s.a.hooks).toBe(0); expect(moves(s, 'gearoff')).toBe(1); expect(s.log.filter((e) => e.type === 'hook')).toHaveLength(3); const z = s.a.z; go(s, 0.5, { gear: true }); expect(s.a.z).toBeCloseTo(z, 3); expect(GEARS[GEARS.length - 1].id).toBe('specs');
  });
  it('a miss clicks and costs nothing: sky, too far, or already there', () => { const s = make('frag', 'winch', [wall(0, -40, 20, 1, 9), wall(20, 0, 1, 20, 9)]); on(s); go(s, 0.1, { gear: true }); go(s, 0.1, { gear: true, pitch: 1.2 }); s.a.x = 19.1; go(s, 0.1, { gear: true, yaw: -Math.PI / 2, pitch: 0 }); expect(moves(s, 'nohook')).toBe(3); expect(s.a.hooks).toBe(3); expect(s.a.reel).toBeNull(); });
  it('helps you up on to a ledge', () => { const s = make('frag', 'winch', [wall(0, -12, 6, 6, 3.4)]); on(s); go(s, 3, { gear: true, pitch: Math.atan2(3.1 - 1.6, 9) }); expect(moves(s, 'mantle')).toBe(1); expect(s.a.y).toBeCloseTo(3.4, 2); expect(s.a.grounded).toBe(true); const f = make('frag', 'winch', [wall(0, -12, 6, 6, 1.2)]); on(f); go(f, 3, { gear: true, pitch: -Math.atan2(0.4, 11) }); expect(f.a.y).toBeCloseTo(1.2, 2); });
  it('never through anything: it lifts you over what the hook cleared and stops at what it did not', () => {
    const s = make('frag', 'winch', [wall(0, -10, 8, 1, 1.1), wall(0, -20, 20, 1, 8)]); on(s); go(s, 2.5, { gear: true, pitch: 0.02 }, () => { expect(s.m.space.blocked(s.a.x, s.a.y, s.a.z, 1.7, 0.06, MOVE.radius - 0.02)).toBe(false); }); expect(s.a.z).toBeCloseTo(-19.12, 1);
    // a rail lets the hook by, not you
    const r = make('frag', 'winch', [{ ...wall(0, -10, 40, 0.1, 5), soft: true }, wall(0, -20, 20, 1, 8)]); on(r); go(r, 2.5, { gear: true }); expect(r.a.z).toBeGreaterThan(-9.7); expect(r.a.z).toBeLessThan(-8); expect(r.a.reel).toBeNull();
  });
  it('jump lets go and keeps some of the speed', () => { const s = make('frag', 'winch', [wall(0, -26, 20, 1, 9)]); on(s); go(s, 0.8, { gear: true }); go(s, 0.02, { jump: true }); expect(s.a.reel).toBeNull(); expect(s.a.vz).toBeLessThan(-9); expect(s.a.vy).toBeGreaterThan(1); const z = s.a.z; go(s, 0.6); expect(z - s.a.z).toBeGreaterThan(3.5); expect(moves(s, 'unhook')).toBe(1); expect(s.a.hooks).toBe(2); expect(s.a.active).toBeGreaterThan(5); });
  it('you can shoot on the way, less straight, and a press on the way fires it again', () => {
    const s = make('frag', 'winch', [wall(0, -26, 20, 1, 9), wall(-14, -10, 1, 20, 9)]); on(s); const still = spreadOf(s.a); go(s, 0.5, { gear: true, fire: true }); expect(s.a.ammo).toBeLessThan(30); expect(spreadOf(s.a)).toBeGreaterThan(still + GX.winch.spread); expect(s.a.aim).toBe(0); go(s, 1.6, { gear: true, yaw: Math.PI / 2 }); expect(s.a.x).toBeLessThan(-12.9); expect(s.a.hooks).toBe(1);
    // a reload asked for on the way comes at the end of it
    s.a.yaw = -0.6; go(s, 0.3, { gear: true, reload: true }); expect(s.a.reel).toBeTruthy(); go(s, 1.6); expect(s.a.reload > 0 || s.a.ammo === 30).toBe(true);
  });
  it('time running out on the way does not drop you', () => { const s = make('frag', 'winch', [wall(0, -26, 20, 1, 9)]); on(s); s.a.active = 0.3; go(s, 2.6, { gear: true }); expect(s.a.z).toBeLessThan(-25); expect(s.a.active).toBe(0); });
  it('it lets go when you die', () => { const s = make('frag', 'winch', [wall(0, -26, 20, 1, 9)]), b = foe(s, 20, 20); on(s); go(s, 0.4, { gear: true }); s.m.damage(s.a, b, 500, false, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 1, 'x'); expect(s.a.reel).toBeNull(); go(s, 3); expect(s.a.hooks).toBe(0); });
  for (const map of MAPS) it(`${map.name}: fired at everything from everywhere, it never leaves you in a wall, outside or stuck`, () => {
    const r = rng(31), out = outside(map), m = new Match(map, r, { ...FFA, limit: 1e9, seconds: 1e9, warmup: 0 }), p = m.add('a', 0, false, kitOf(undefined, 'frag', [], 'winch')); let hauls = 0, high = 0, inside = 0;
    for (let k = 0; k < 260; k++) {
      if (!p.alive || k % 6 === 0) { p.alive = true; m.respawn(p); } p.active = 15; p.hooks = 3; let yaw = r() * 6.28; const pitch = (r() - 0.35) * 1.3, slip = r() < 0.25 ? 10 + Math.floor(r() * 50) : 999, at = { x: p.x, z: p.z };
      for (let i = 0; i < 170; i++) {
        const was = { x: p.x, y: p.y, z: p.z }; m.step(new Map([[p.id, { ...idle(yaw, pitch), gear: i === 0, jump: i === slip, forward: i > 130 ? 1 : 0 }]])); if (i === 0 && p.reel) hauls++; m.events = []; if (!p.alive) break; if (i === 130) yaw = r() * 6.28; high = Math.max(high, p.y);
        const where = `${was.x.toFixed(2)},${was.y.toFixed(2)},${was.z.toFixed(2)} to ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)} try ${k} tick ${i}`;
        if (Math.hypot(p.x - was.x, p.z - was.z) > 0.7) expect(0, where).toBe(1); if (out(p.x, p.z) && !out(at.x, at.z)) expect('outside', where).toBe(''); /* brushing a lintel for a moment is how every jump works. Staying there is not */ inside = !p.mantle && m.space.blocked(p.x, p.y, p.z, MOVE.crouchHeight, MOVE.step, MOVE.radius - 0.08) ? inside + 1 : 0; if (inside > (p.reel ? 0 : 12)) expect('in a wall', where).toBe('');
      }
    }
    expect(hauls).toBeGreaterThan(60); expect(high).toBeLessThan(12);
  }, 120000);
});

describe('online', () => {
  /** a host with one player a tenth of a second away, and somebody watching */
  const link = (kit: ReturnType<typeof kitOf>, solids: Solid[]) => {
    const map = flat(solids), m = new Match(map, rng(3), rules), wire: { t: number; f: () => void }[] = []; let t = 0; const lag = (f: () => void) => { wire.push({ t: t + 6, f }); };
    const host = new NetHost(m), ps = [m.add('a', 0, false, kit), m.add('b', 1, false, kitOf())], people = ps.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: false, kit: p.kit })), cs: NetClient[] = [];
    Object.assign(ps[0], { x: 0, y: 0, z: 0, yaw: 0, protection: 0 }); Object.assign(ps[1], { x: 8, y: 0, z: 6, yaw: 0, protection: 0 }); let fixes = 0;
    ps.forEach((p, i) => { host.join(p, (a: Uint8Array) => lag(() => cs[i].receive(a))); cs.push(new NetClient(map, rules, people, p.id, (a) => lag(() => host.receive(p, a)))); }); cs[0].onFix = (jump, life) => { if (!life && jump > 0.05) fixes++; };
    const run = (n: number, c: (i: number) => Partial<Command>, each?: () => void) => { for (let i = 0; i < n; i++) { t++; for (const w of wire.splice(0)) if (w.t <= t) w.f(); else wire.push(w); cs.forEach((q, k) => { q.frame(); q.press({ ...idle(q.me.yaw, q.me.pitch), ...(k ? {} : c(i)) }); }); host.step(new Map()); each?.(); } };
    run(60, () => ({})); return { m, ps, cs, run, fixes: () => fixes };
  };
  it('the Winch Glove: your own device and the host agree the whole way, and everyone sees the cable', () => {
    const L = link(kitOf([AMX27, PISTOL], 'frag', [], 'winch'), [wall(0, -22, 20, 1, 9)]), [a, b] = L.cs; L.run(60, (i) => ({ gear: i === 0 })); expect(a.me.hooks).toBe(3); const before = L.fixes(); let far = 0, cable = 0, away = 0, own = 0;
    L.run(150, (i) => ({ gear: i === 0, pitch: 0.05 }), () => { if (a.me.reel) own++; const seen = b.match.get(a.me.id)!; if (seen.reel?.hook) { cable++; away = Math.max(away, Math.hypot(seen.reel.hook.x - L.ps[0].x, 0), Math.abs(seen.reel.hook.z + 21.5)); } });
    far = Math.hypot(a.me.x - L.ps[0].x, a.me.y - L.ps[0].y, a.me.z - L.ps[0].z); expect(far).toBeLessThan(0.05); expect(L.ps[0].z).toBeLessThan(-20.9); expect(L.fixes() - before).toBe(0); expect(own).toBeGreaterThan(80); expect(cable).toBeGreaterThan(70); expect(away).toBeLessThan(0.1); expect(b.match.get(a.me.id)!.reel).toBeNull(); expect(a.me.hooks).toBe(2); expect(L.ps[0].hooks).toBe(2);
    // half way there it is let go
    L.run(100, (i) => ({ yaw: Math.PI, pitch: -0.05, gear: i === 0, jump: i === 40 })); expect(Math.hypot(a.me.x - L.ps[0].x, a.me.z - L.ps[0].z)).toBeLessThan(0.05); expect(L.fixes() - before).toBe(0);
  });
  it('smoke stands for as long on your screen as it does for the host, and hides the same people', () => {
    const L = link(kitOf([AMX27, PISTOL], 'smoke', [], 'boots'), []), [a, b] = L.cs; let host = 0, seen = 0, wrong = 0; L.run(1000, (i) => ({ equip: i < 20, pitch: -0.3, seen: 0 }), () => { const h = L.m.clouds[0], c = b.match.clouds[0]; if (h) host++; if (c) seen++; if (h && c && Math.abs(h.age - c.age) > 0.4) wrong++; if (h && h.age > 1.5 && h.age < 10.5) { const e = eyeOf(b.me), t = { x: h.x * 2 - e.x, y: 1, z: h.z * 2 - e.z }; if (b.match.sees(e, t) !== L.m.sees(e, t) || L.m.sees(e, t)) wrong++; } });
    expect(host).toBeGreaterThan(740); expect(Math.abs(seen - host)).toBeLessThan(20); expect(wrong).toBe(0); expect(a.match.things).toHaveLength(0); void NET; void Space;
  });
  it('a rocket is seen flying by everyone, and lands where the host says', () => {
    const L = link(kitOf([WEAPONS.eviction, PISTOL], 'frag', [], 'boots'), [wall(0, -22, 20, 1, 9)]), [a, b] = L.cs; Object.assign(L.ps[1], { x: 0, z: -18 }); L.run(90, () => ({})); let host = 0, seen = 0, near = 9; const off = { x: 0, z: -18 };
    L.run(120, (i) => ({ fire: i < 3 }), () => { if (L.m.rounds.some((r) => r.rocket)) host++; for (const r of b.match.rounds) if (r.rocket) { seen++; near = Math.min(near, Math.hypot(r.x - off.x, r.z - off.z)); } });
    expect(host).toBeGreaterThan(10); expect(seen).toBeGreaterThan(5); expect(near).toBeLessThan(6); expect(L.ps[1].deaths).toBe(1); expect(a.match.get(L.ps[0].id)!.kills).toBe(1); expect(a.match.rounds).toHaveLength(0);
  });
});
