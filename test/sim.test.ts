import { describe, expect, it } from 'vitest';
import { Space } from '../src/sim/solid';
import { AMX27, damageAt } from '../src/sim/weapons';
import { HEALTH, MOVE, TICK } from '../src/sim/tuning';
import { idle, makePlayer, spawn, stepPlayer, type Command, type MoveEvent, type Player } from '../src/sim/player';
import { DOCKYARD } from '../src/sim/dockyard';
import { Match } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const fresh = (space: Space, x = 0, y = 0, z = 0) => { const p = makePlayer(0, 'a', 0, false, AMX27); spawn(p, x, y, z, 0); return { p, space }; };
const run = (p: Player, space: Space, seconds: number, c: Partial<Command>, log: MoveEvent[] = []) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { stepPlayer(p, { ...idle(p.yaw, p.pitch), ...c }, space, TICK, (e) => log.push(e)); if (c.crouch) c = { ...c, crouch: false }; } return log; };

describe('movement', () => {
  const open = new Space([]);
  it('walks and sprints at the agreed speeds', () => {
    const { p } = fresh(open); run(p, open, 1, { forward: 1 }); expect(-p.vz).toBeCloseTo(MOVE.walk, 1);
    run(p, open, 1, { forward: 1, sprint: true }); expect(-p.vz).toBeCloseTo(MOVE.sprint, 1);
  });
  it('runs out of sprint after four seconds, then gets it back', () => {
    const { p } = fresh(open), log = run(p, open, 4.2, { forward: 1, sprint: true }); expect(log).toContain('winded'); expect(p.sprinting).toBe(false);
    run(p, open, 4, {}); expect(p.stamina).toBe(1); run(p, open, 0.5, { forward: 1, sprint: true }); expect(p.sprinting).toBe(true);
  });
  it('slides only from a sprint, and not twice in a row', () => {
    const { p } = fresh(open); expect(run(p, open, 0.2, { forward: 1, crouch: true })).not.toContain('slide');
    const q = fresh(open).p; run(q, open, 0.6, { forward: 1, sprint: true }); expect(run(q, open, 0.1, { forward: 1, sprint: true, crouch: true })).toContain('slide');
    run(q, open, 0.8, { forward: 1, sprint: true }); expect(run(q, open, 0.1, { forward: 1, sprint: true, crouch: true })).not.toContain('slide');
  });
  it('can steer in the air and jump again at once', () => {
    const { p } = fresh(open); run(p, open, 0.5, { forward: 1 }); run(p, open, TICK, { forward: 1, jump: true }); run(p, open, 0.4, { right: 1 }); expect(p.vx).toBeGreaterThan(3.5);
    const log = run(p, open, 0.6, {}); expect(log).toContain('land'); expect(run(p, open, 0.05, { jump: true })).toContain('jump');
  });
  it('climbs a crate when you jump at it, and only then', () => {
    const s = new Space([{ x: 0, z: -2, w: 1.3, d: 1.3, h: 1.3, kind: 'crate' }]);
    const a = fresh(s).p; run(a, s, 1.5, { forward: 1 }); expect(a.y).toBe(0);
    const b = fresh(s).p; run(b, s, 0.1, { forward: 1 }); const log = run(b, s, 0.9, { forward: 1, jump: true }); expect(log).toContain('mantle'); 
    const c = fresh(new Space([{ x: 0, z: -2, w: 2, d: 2, h: 2.6, kind: 'container' }])); const log2 = run(c.p, c.space, 1.2, { forward: 1, jump: true }); expect(log2).not.toContain('mantle');
  });
  it('can get from a crate onto a container', () => {
    const s = new Space([{ x: 0, z: -2, w: 1.3, d: 1.3, h: 1.3, kind: 'crate' }, { x: 0, z: -4, w: 4, d: 2.44, h: 2.6, kind: 'container' }]);
    const p = fresh(s, 0, 1.3, -2).p; run(p, s, 0.2, {}); run(p, s, 0.8, { forward: 1, jump: true }); expect(p.y).toBeCloseTo(2.6, 1);
  });
  it('a new life never starts aimed, crouched or reloading', () => {
    const { p } = fresh(open); run(p, open, 0.5, { aim: true, crouch: true }); expect(p.aim).toBe(1); spawn(p, 0, 0, 0, 0); expect(p.aim).toBe(0); expect(p.crouching).toBe(false); expect(p.reload).toBe(0);
  });
});

describe('AMX 27', () => {
  it('kills in four body shots, or three with one headshot', () => {
    expect(damageAt(AMX27, 10, false) * 3).toBeLessThan(100); expect(damageAt(AMX27, 10, false) * 4).toBeGreaterThanOrEqual(100);
    expect(damageAt(AMX27, 10, true) + damageAt(AMX27, 10, false) * 2).toBeGreaterThanOrEqual(100);
  });
  it('fires at its real rate and aims in 0.2 s', () => {
    const m = new Match(DOCKYARD, rng(5)), p = m.add('a', 0, false); let first = 0, n = 0, last = 0;
    for (let i = 0; i < 120; i++) { m.step(new Map([[p.id, { ...idle(p.yaw, 1.2), fire: true, aim: true }]])); for (const e of m.events) if (e.type === 'shot') { n++; last = m.time; if (n === 1) first = m.time; } m.events = []; }
    expect((last - first) / (n - 1)).toBeCloseTo(AMX27.interval, 2);
  });
  it('kicks the same way every time and settles after a burst', () => {
    const spray = () => { const m = new Match(DOCKYARD, rng(9)), p = m.add('a', 0, false); for (let i = 0; i < 90; i++) m.step(new Map([[p.id, { ...idle(p.yaw, 0), fire: true, aim: true }]])); const top = p.punchUp; for (let i = 0; i < 90; i++) m.step(new Map([[p.id, idle(p.yaw, 0)]])); return [top, p.punchUp]; };
    const a = spray(), b = spray(); expect(a).toEqual(b); expect(a[0]).toBeGreaterThan(0.03); expect(a[0]).toBeLessThan(0.16); expect(a[1]).toBeLessThan(0.002);
  });
  it('auto-fire never scores a headshot, a pulled trigger can', () => {
    const shoot = (assisted: boolean) => { const r = rng(3), m = new Match(DOCKYARD, r), a = m.add('a', 0, false), b = m.add('b', 1, false); Object.assign(a, { x: 0, y: 0, z: 5.4, triggerHeld: false }); Object.assign(b, { x: 4, y: 0, z: 5.4, protection: 0 }); const c = { ...idle(-Math.PI / 2, Math.atan2(1.63 - 1.6, 4)), aim: true }; for (let i = 0; i < 20; i++) m.step(new Map([[0, c]])); m.events = []; m.step(new Map([[0, { ...c, fire: true, assisted }]])); return m.events.find((e) => e.type === 'hit'); };
    expect(shoot(true)).toMatchObject({ head: false }); expect(shoot(false)).toMatchObject({ head: true });
  });
  it('heals after four quiet seconds', () => {
    const { p, space } = fresh(new Space([])); p.health = 40; p.sinceHurt = 0; run(p, space, 3.9, {}); expect(p.health).toBe(40); run(p, space, 2, {}); expect(p.health).toBe(HEALTH.max);
  });
});

describe('Dockyard Grid', () => {
  const space = new Space(DOCKYARD.solids), nav = new Nav(space, DOCKYARD.spawns.slice(0, 1));
  it('every spawn is clear and connected to the others', () => {
    for (const s of DOCKYARD.spawns) { expect(space.blocked(s.x, s.y, s.z, MOVE.height), `spawn ${s.x},${s.z}`).toBe(false); const n = nav.nodes[nav.nearest(s)]; expect(Math.hypot(n.x - s.x, n.z - s.z), `reach ${s.x},${s.z}`).toBeLessThan(0.8); }
  });
  it('platforms, catwalk and tunnels can be reached on foot', () => {
    for (const [x, y, z] of [[-14.2, 3, 0], [-2, 3, -6.7], [2, 3, -14.6], [2.6, 0, 15.3], [-9.6, 0, -19.4]]) { const p = nav.path(DOCKYARD.spawns[0], { x, y, z }); expect(p.length, `${x},${z}`).toBeGreaterThan(5); const e = p[p.length - 1]; expect(Math.hypot(e.x - x, e.y - y, e.z - z)).toBeLessThan(1); }
  });
  it('the two home sides cannot see each other', () => {
    let seen = 0; for (const a of DOCKYARD.spawns.slice(0, 6)) for (const b of DOCKYARD.spawns.slice(6, 12)) if (space.clear({ x: a.x, y: 1.6, z: a.z }, { x: b.x, y: 1.6, z: b.z })) seen++; expect(seen).toBe(0);
  });
  it('targets stand on something, not in it', () => { for (const t of DOCKYARD.targets) { expect(space.blocked(t.x, t.y, t.z, 1.7, 0.1, 0.25), `target ${t.x},${t.z}`).toBe(false); expect(space.floor(t.x, t.y, t.z)).toBeCloseTo(t.y, 1); } });
  it('bots fight for three minutes without leaving the map, breaking or freezing', () => {
    const r = rng(77), m = new Match(DOCKYARD, r), bots: Bot[] = []; for (let i = 0; i < 6; i++) bots.push(new Bot(m.add('b' + i, i % 2, true), m, nav, NORMAL, r));
    let kills = 0, far = 0; const still = bots.map(() => 0), pos = bots.map((b) => ({ x: b.me.x, z: b.me.z }));
    for (let i = 0; i < 60 * 180; i++) {
      m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill') kills++; m.events = [];
      for (const b of bots) { const p = b.me; if (![p.x, p.y, p.z, p.yaw, p.pitch].every(Number.isFinite)) throw Error('NaN'); if (Math.abs(p.x) > DOCKYARD.halfX || Math.abs(p.z) > DOCKYARD.halfZ || p.y < -0.01) far++; }
      if (i % 300 === 299) bots.forEach((b, k) => { if (b.me.alive && Math.hypot(b.me.x - pos[k].x, b.me.z - pos[k].z) < 0.3) still[k]++; pos[k] = { x: b.me.x, z: b.me.z }; });
    }
    console.log('bot match: kills', kills, 'nodes', nav.nodes.length, 'still windows', still.join(' ')); expect(far).toBe(0); expect(kills).toBeGreaterThan(20); expect(Math.max(...still)).toBeLessThan(5);
  });
});
