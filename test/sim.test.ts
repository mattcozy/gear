import { describe, expect, it } from 'vitest';
import { Space } from '../src/sim/solid';
import { AMX27, BUCKER, PISTOL, PRIMARIES, RIPPER, S769, SNPR67, damageAt, withCamo, type Weapon } from '../src/sim/weapons';
import { HEALTH, MOVE, TICK } from '../src/sim/tuning';
import { idle, makePlayer, spawn, stepPlayer, type Command, type MoveEvent, type Player } from '../src/sim/player';
import { DOCKYARD } from '../src/sim/dockyard';
import { AUG, EQUIPMENT, FX, kitOf, type AugmentId, type EquipId } from '../src/sim/kit';
import { MAPS, mapOf } from '../src/sim/maps';
import { Match, TDM, FFA } from '../src/sim/match';
import { Lobby, SETUP } from '../src/sim/lobby';
import { Nav } from '../src/sim/nav';
import { Bot, NORMAL } from '../src/sim/bot';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const fresh = (space: Space, x = 0, y = 0, z = 0) => { const p = makePlayer(0, 'a', 0, false, kitOf()); spawn(p, x, y, z, 0); return { p, space }; };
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
  it('slides only from a sprint, and not again until the last one is over', () => {
    const { p } = fresh(open); expect(run(p, open, 0.2, { forward: 1, crouch: true })).not.toContain('slide');
    const q = fresh(open).p; run(q, open, 0.6, { forward: 1, sprint: true }); expect(run(q, open, 0.1, { forward: 1, sprint: true, crouch: true })).toContain('slide');
    run(q, open, 0.2, { forward: 1, sprint: true }); expect(run(q, open, 0.1, { forward: 1, sprint: true, crouch: true })).not.toContain('slide');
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
    const shoot = (assisted: boolean) => { const r = rng(3), m = new Match(DOCKYARD, r), a = m.add('a', 0, false), b = m.add('b', 1, false); Object.assign(a, { x: 0, y: 0, z: 7, triggerHeld: false }); Object.assign(b, { x: 4, y: 0, z: 7, protection: 0 }); const c = { ...idle(-Math.PI / 2, Math.atan2(1.63 - 1.6, 4)), aim: true }; for (let i = 0; i < 20; i++) m.step(new Map([[0, c]])); m.events = []; m.step(new Map([[0, { ...c, fire: true, assisted }]])); return m.events.find((e) => e.type === 'hit'); };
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
    for (const [x, y, z] of [[-17.3, 3, 0], [-2, 3, -8.2], [2, 3, -17.4], [3.2, 0, 18.6], [-11.6, 0, -23.6]]) { const p = nav.path(DOCKYARD.spawns[0], { x, y, z }); expect(p.length, `${x},${z}`).toBeGreaterThan(5); const e = p[p.length - 1]; expect(Math.hypot(e.x - x, e.y - y, e.z - z)).toBeLessThan(1); }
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

describe('weapon swap', () => {
  it('remembers the rounds in each gun, blocks firing while swapping, and cancels a reload', () => {
    const { p, space } = fresh(new Space([])); p.ammo = 7; run(p, space, TICK, { swap: true }); expect(p.weapon.id).toBe('pistol'); expect(p.ammo).toBe(12); expect(p.swap).toBeGreaterThan(0.3);
    run(p, space, 0.5, {}); run(p, space, TICK, { swap: true }); expect(p.ammo).toBe(7); run(p, space, 0.5, {}); run(p, space, 0.1, { reload: true }); expect(p.reload).toBeGreaterThan(0); run(p, space, TICK, { swap: true }); expect(p.reload).toBe(0);
  });
  it('swapping away and back does not skip the wait between shots', () => {
    const m = new Match(DOCKYARD, rng(5)), p = m.add('a', 0, false, kitOf([SNPR67, PISTOL])), at: number[] = []; for (let i = 0; i < 120; i++) { m.step(new Map([[p.id, { ...idle(p.yaw, 1.2), fire: i === 5 || (i > 7 && p.slot === 0 && p.swap <= 0 && i % 2 === 0), swap: i === 7 || (i > 7 && i < 60 && p.slot === 1 && p.swap <= 0) }]])); for (const e of m.events) if (e.type === 'shot') at.push(m.time); m.events = []; }
    expect(at.length).toBe(2); expect(at[1] - at[0]).toBeGreaterThan(SNPR67.interval - TICK); expect(at[1] - at[0]).toBeLessThan(SNPR67.interval + 0.1);
  });
  it('a new loadout arrives at the next spawn, not mid-life', () => { const { p } = fresh(new Space([])); p.nextKit = kitOf([PISTOL]); expect(p.weapon.id).toBe('amx27'); spawn(p, 0, 0, 0, 0); expect(p.weapon.id).toBe('pistol'); });
});

describe('Team Deathmatch', () => {
  const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1));
  const play = (rules: typeof TDM, seed: number) => { const r = rng(seed), m = new Match(DOCKYARD, r, rules), bots: Bot[] = []; for (let i = 0; i < 8; i++) bots.push(new Bot(m.add('b' + i, i % 2, true), m, nav, NORMAL, r)); let n = 0; const own = [0, 0]; while (m.phase !== 'over' && n++ < 60 * 900) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill' && e.by === e.who) own[1 - m.get(e.who)!.team]++; m.events = []; } return { m, own, seconds: n / 60 }; };
  it('holds everyone still for the countdown', () => { const r = rng(4), m = new Match(DOCKYARD, r, TDM), p = m.add('a', 0, false), x = p.x, z = p.z; for (let i = 0; i < 60; i++) m.step(new Map([[p.id, { ...idle(p.yaw, 0), forward: 1, fire: true }]])); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01); expect(p.ammo).toBe(30); });
  it('ends on the kill limit, and scores match the kills', () => { const { m, own, seconds } = play({ ...TDM, limit: 20 }, 11); console.log('4v4 to 20 took', seconds.toFixed(0), 's', m.scores.join('-')); expect(Math.max(...m.scores)).toBe(20); for (const t of [0, 1]) expect(m.players.filter((p) => p.team === t).reduce((a, p) => a + p.kills, own[t])).toBe(m.scores[t]); expect(m.winner).toBe(m.scores[0] > m.scores[1] ? 0 : 1); });
  it('ends on time, and calls an equal score a draw', () => { const m = new Match(DOCKYARD, rng(2), { ...TDM, seconds: 1, warmup: 1 }); m.add('a', 0, false); for (let i = 0; i < 130; i++) m.step(new Map()); expect(m.phase).toBe('over'); expect(m.winner).toBe(-1); });
  it('four players of a team start apart from each other and on their own side', () => { for (let s = 1; s < 12; s++) { const m = new Match(DOCKYARD, rng(s * 91), TDM); for (let i = 0; i < 8; i++) m.add('p', i % 2, true); for (const a of m.players) { expect(a.team === 0 ? a.x : -a.x).toBeLessThan(-10); for (const b of m.players) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1); } } });
});

describe('Free-for-all', () => {
  const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1));
  it('everyone fights everyone, and the first to the limit wins', () => { const r = rng(21), m = new Match(DOCKYARD, r, { ...FFA, limit: 6 }), bots: Bot[] = []; for (let i = 0; i < 8; i++) bots.push(new Bot(m.add('b' + i, i, true), m, nav, NORMAL, r)); for (const a of m.players) for (const b of m.players) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1); const fights = new Set<string>(); let n = 0; while (m.phase !== 'over' && n++ < 60 * 600) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill') fights.add(e.by + '>' + e.who); m.events = []; } expect(m.phase).toBe('over'); expect(Math.max(...m.scores)).toBe(6); expect(m.scores[m.winner]).toBe(6); expect(fights.size).toBeGreaterThan(8); });
});

describe('lobby', () => {
  it('seats exactly who the host asked for, and swaps modes without losing anyone', () => { const l = new Lobby('Matt'); l.arrange({ ...SETUP, mates: 2, foes: 4 }); expect(l.members.map((m) => m.team)).toEqual([0, 0, 0, 1, 1, 1, 1]); expect(new Set(l.members.map((m) => m.name)).size).toBe(7); const names = l.members.map((m) => m.name); l.arrange({ ...SETUP, mode: 'ffa', rivals: 7 }); expect(new Set(l.members.map((m) => m.team)).size).toBe(8); expect(l.members.slice(0, 7).map((m) => m.name)).toEqual(names); l.arrange({ ...SETUP, mates: 0, foes: 0 }); expect(l.members.length).toBe(1); });
});

describe('the five guns', () => {
  /** two people facing each other across open ground on the south quay */
  const duel = (w: Weapon, gap: number, seed = 5) => { const m = new Match(DOCKYARD, rng(seed), { ...TDM, warmup: 0 }), a = m.add('a', 0, false, kitOf([w, PISTOL])), b = m.add('b', 1, false); Object.assign(a, { x: -4, y: 0, z: 7, yaw: -Math.PI / 2 }); Object.assign(b, { x: -4 + gap, y: 0, z: 7, protection: 0 }); a.protection = 0; m.events = []; return { m, a, b }; };
  const fire = (w: Weapon, gap: number, pitch: number, seconds: number, aim = true, seed = 5) => { const { m, a, b } = duel(w, gap, seed); let shots = 0, at = -1; for (let i = 0; i < 60 * (0.6 + seconds); i++) { const on = i > 30 && b.alive; m.step(new Map([[a.id, { ...idle(-Math.PI / 2, pitch), aim, fire: on && (w.auto || (a.fireWait <= 0 && !a.triggerHeld)) }]])); for (const e of m.events) if (e.type === 'shot' || e.type === 'round') { shots++; if (at < 0) at = m.time; } else if (e.type === 'kill') return { shots, time: m.time - at, m, a, b }; m.events = []; } return { shots, time: Infinity, m, a, b }; };
  it('Sonic Ripper: four shots up close, and it never shows on radar', () => { const r = fire(RIPPER, 6, -0.07, 1); expect(r.shots).toBe(4); expect(r.time).toBeLessThan(0.26); expect(r.a.pinged).toBeLessThan(0); });
  it('769: one shell in a doorway, more than two at long range', () => { let one = 0; for (let s = 1; s < 30; s++) if (fire(S769, 3.5, -0.12, 0.3, true, s * 77).shots === 1) one++; expect(one).toBeGreaterThan(24); expect(damageAt(S769, 20, false) * 10).toBeLessThan(50); });
  it('SN-PR67: one body shot when scoped, wild from the hip', () => { expect(fire(SNPR67, 8, -0.05, 1.5).shots).toBe(1); let hip = 0; for (let s = 1; s < 40; s++) if (fire(SNPR67, 8.5, -0.05, 0.2, false, s * 31).time < 9) hip++; expect(hip).toBeLessThan(26); });
  it('Virtual Bucker: rounds bounce, then kill by blast; a wall stops it', () => {
    const { m, a, b } = duel(BUCKER, 7); let bounced = 0, boom = 0, kill = 0; for (let i = 0; i < 200; i++) { m.step(new Map([[a.id, { ...idle(-Math.PI / 2, -0.22), fire: i === 30 }]])); for (const e of m.events) { if (e.type === 'bounce') bounced++; if (e.type === 'boom') boom++; if (e.type === 'kill') kill++; } m.events = []; } expect(bounced).toBeGreaterThan(0); expect(boom).toBe(1); expect(kill).toBe(1); expect(b.deaths).toBe(1); expect(m.rounds.length).toBe(0);
  });
  it('blowing yourself up gives the other side the point', () => { const { m, a, b } = duel(BUCKER, 12); Object.assign(a, { x: -1.7, z: 15.7 }); Object.assign(b, { x: 20, z: -20 }); for (let i = 0; i < 900 && !a.deaths; i++) m.step(new Map([[a.id, { ...idle(0, -0.3), fire: a.fireWait <= 0 && !a.triggerHeld }]])); expect(a.deaths).toBe(1); expect(a.kills).toBe(0); expect(m.scores).toEqual([0, 1]); });
  it('camo changes the look and nothing else', () => { const g = withCamo(AMX27, 'gold'); expect({ ...g, camo: 'silver' }).toEqual(AMX27); expect(withCamo(AMX27, 'gold')).toBe(g); expect(AMX27.camo).toBe('silver'); });
});

describe('ammo and knife', () => {
  it('runs dry, and a dropped gun tops you up without going over the start', () => {
    const m = new Match(DOCKYARD, rng(6), { ...TDM, warmup: 0 }), p = m.add('a', 0, false); p.ammo = 0; p.spare[0] = 10; for (let i = 0; i < 160; i++) m.step(new Map()); expect(p.ammo).toBe(10); expect(p.spare[0]).toBe(0); p.ammo = 0; for (let i = 0; i < 160; i++) m.step(new Map()); expect(p.ammo).toBe(0); expect(p.reload).toBe(0);
    m.drops.push({ id: 99, x: p.x, y: p.y, z: p.z, weapon: 'ripper', camo: 'red', parts: [], age: 0 }); m.step(new Map()); expect(p.spare[0]).toBe(30); expect(p.spare[1]).toBe(36); expect(m.drops.length).toBe(0);
    p.spare = [90, 36]; m.drops.push({ id: 100, x: p.x, y: p.y, z: p.z, weapon: 'ripper', camo: 'red', parts: [], age: 0 }); m.step(new Map()); expect(m.drops.length).toBe(1);
  });
  it('practice never runs out', () => { const m = new Match(DOCKYARD, rng(6)), p = m.add('a', 0, false); p.ammo = 0; for (let i = 0; i < 160; i++) m.step(new Map()); expect(p.ammo).toBe(30); m.respawn(p); expect(p.spare[0]).toBe(Infinity); });
  it('one stab kills, but only within reach, in front, and not through a wall', () => {
    const stab = (x: number, z: number, yaw: number, from = { x: -4, z: 7 }) => { const m = new Match(DOCKYARD, rng(8), { ...TDM, warmup: 0 }), a = m.add('a', 0, false), b = m.add('b', 1, false); Object.assign(a, { ...from, y: 0, yaw, protection: 0 }); Object.assign(b, { x, y: 0, z, protection: 0 }); for (let i = 0; i < 50; i++) m.step(new Map([[a.id, { ...idle(yaw, 0), melee: i === 2 }]])); return b.deaths; };
    expect(stab(-2.3, 7, -Math.PI / 2)).toBe(1); expect(stab(-1.4, 7, -Math.PI / 2)).toBe(1); expect(stab(0.2, 7, -Math.PI / 2)).toBe(0); expect(stab(-2.3, 7, Math.PI / 2)).toBe(0); expect(stab(-1.7, 9, 0, { x: -1.7, z: 15.3 })).toBe(0);
  });
  it('bots play a full match with every gun', () => {
    const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1)), tally: Record<string, number> = {}; let secs = 0;
    for (let g = 0; g < 3; g++) { const r = rng(300 + g * 7), m = new Match(DOCKYARD, r, { ...TDM, limit: 60 }), bots: Bot[] = []; for (let i = 0; i < 8; i++) bots.push(new Bot(m.add('b' + i, i % 2, true, kitOf([PRIMARIES[(i >> 1) % 4], PISTOL])), m, nav, NORMAL, r)); while (m.phase !== 'over') { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill') tally[e.weapon] = (tally[e.weapon] ?? 0) + 1; m.events = []; for (const p of m.players) if (![p.x, p.y, p.z, p.yaw].every(Number.isFinite)) throw Error('NaN'); } secs += m.time; }
    console.log('KILLS BY GUN', JSON.stringify(tally), 'avg match', (secs / 3).toFixed(0), 's'); for (const w of PRIMARIES.slice(0, 4)) expect(tally[w.name], w.name).toBeGreaterThan(8);
  }, 30000);
});

describe('equipment', () => {
  const foeAt = (x: number, z = 7) => (id: EquipId, aug: AugmentId[] = []) => { const m = new Match(DOCKYARD, rng(12), { ...TDM, warmup: 0 }), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], id, aug)), b = m.add('b', 1, false); Object.assign(a, { x: -4, y: 0, z: 7, protection: 0, equipHeld: false }); Object.assign(b, { x, y: 0, z, protection: 0, yaw: Math.PI / 2 }); m.events = []; return { m, a, b }; };
  const go = (s: ReturnType<ReturnType<typeof foeAt>>, seconds: number, hold: number, pitch = 0, after: Partial<Command> = {}) => { const log: string[] = []; for (let i = 0; i < seconds * 60; i++) { s.m.step(new Map([[s.a.id, { ...idle(-Math.PI / 2, pitch), equip: i < hold * 60, ...after }]])); for (const e of s.m.events) log.push(e.type === 'kill' ? 'kill:' + e.weapon : e.type); s.m.events = []; } return log; };
  it('one per life, or two with Tactical Harness, and back again next life', () => { const s = foeAt(20)('glass'); expect(s.a.gear).toBe(1); go(s, 0.6, 0.2); expect(s.a.gear).toBe(0); expect(go(s, 0.6, 0.2)).not.toContain('toss'); s.m.respawn(s.a); expect(s.a.gear).toBe(1); expect(foeAt(20)('glass', ['harness']).a.gear).toBe(2); });
  it('frag: thrown it kills, held too long it kills you', () => { const s = foeAt(4); expect(go(s('frag'), 4, 2.1, -0.05)).toContain('kill:Frag'); const c = s('frag'); go(c, 3, 3); expect(c.a.deaths).toBe(1); expect(c.m.scores).toEqual([0, 1]); });
  it('throwing knife: one hit, and you can pick it back up', () => { const s = foeAt(4)('tknife'); expect(go(s, 1.2, 0.2)).toContain('kill:Throwing knife'); const t = foeAt(20, -20)('tknife'); go(t, 2, 0.2, -0.3); expect(t.m.things.length).toBe(1); const k = t.m.things[0]; Object.assign(t.a, { x: k.x, z: k.z, y: 0 }); expect(go(t, 0.2, 0)).toContain('pickup'); expect(t.a.gear).toBe(1); });
  it('thermite burns whoever stands in it, then goes out', () => { const s = foeAt(1.5)('thermite'); const log = go(s, 7, 0.2, -0.75); expect(log).toContain('kill:Thermite'); expect(s.m.things.length).toBe(0); });
  it('flashbang blinds by facing and distance, never through walls', () => { const s = foeAt(5)('flash'); go(s, 1.75, 0.2, -0.05); const front = s.b.blind; const t = foeAt(5)('flash'); t.b.yaw = -Math.PI / 2; t.b.x = 1; for (let i = 0; i < 1; i++) go(t, 1.75, 0.2, -0.05); expect(front).toBeGreaterThan(1); const w = foeAt(-1.5, 15.7)('flash'); go(w, 1.9, 0.2, -0.4); expect(w.b.blind).toBe(0); });
  it('landmine waits, then goes off under an enemy but not a friend', () => { const s = foeAt(20, -20)('mine'), f = s.m.add('f', 0, false); go(s, 2.4, 0.2, -0.5); const mine = s.m.things[0]; Object.assign(f, { x: mine.x, z: mine.z, y: 0 }); expect(go(s, 0.3, 0)).not.toContain('boom'); Object.assign(f, { x: 20, z: 20 }); Object.assign(s.b, { x: mine.x + 0.5, z: mine.z, y: 0, protection: 0 }); expect(go(s, 0.3, 0)).toContain('kill:Landmine'); });
  it('broken glass slows and cuts enemies only', () => { const s = foeAt(-0.4)('glass'); go(s, 2.5, 0.2, -0.55); expect(s.b.slowed).toBeGreaterThan(0); expect(s.b.health).toBeLessThan(100); expect(s.a.health).toBe(100); });
  it('you cannot shoot while holding equipment', () => { const s = foeAt(20, -20)('frag'); s.a.ammo = 30; go(s, 0.8, 0.8, 0, { fire: true }); expect(s.a.ammo).toBe(30); });
  it('flashbangs and smoke come two at a time, three with Tactical Harness', () => { expect(foeAt(20)('flash').a.gear).toBe(2); expect(foeAt(20)('smoke').a.gear).toBe(2); expect(foeAt(20)('smoke', ['harness']).a.gear).toBe(3); expect(foeAt(20)('frag').a.gear).toBe(1); });
  it('Digi-Charge: goes off the moment it touches someone, and kills', () => { const s = foeAt(3)('digi'); const log = go(s, 1.5, 0.2, -0.02); expect(log).toContain('zap'); expect(log).toContain('kill:Digi-Charge'); expect(log).not.toContain('boom'); expect(s.m.things.length).toBe(0); });
  it('Digi-Charge: off a wall or the floor it goes off at once, not later', () => { const s = foeAt(20, -20)('digi'); const log = go(s, 0.9, 0.2, -0.6); expect(log).toContain('zap'); expect(s.m.things.length).toBe(0); });
  it('Purist: no GEAR, a random piece of equipment in its place, thrown with the GEAR button', () => {
    const s = foeAt(20, -20)('frag', ['purist']); s.m.respawn(s.a); Object.assign(s.a, { x: -4, y: 0, z: 7, protection: 0 }); expect(s.a.power).toBe(0); expect(s.a.alt).toBeGreaterThan(0); const left = s.a.altLeft; expect(left).toBeGreaterThan(0);
    const log: string[] = []; for (let i = 0; i < 60; i++) { s.m.step(new Map([[s.a.id, { ...idle(-Math.PI / 2, -0.3), gear: i < 12 }]])); for (const e of s.m.events) log.push(e.type === 'toss' ? 'toss:' + e.kind : e.type); s.m.events = []; }
    expect(log).toContain('toss:' + EQUIPMENT[s.a.alt - 1].id); expect(s.a.altLeft).toBe(left - 1); expect(s.a.gear).toBe(1); expect(s.a.rig).toBe(-1);
  });
  it('every kind is described', () => { for (const e of EQUIPMENT) expect(e.about.length).toBeGreaterThan(10); expect(FX.frag.fuse).toBe(2.6); });
});

describe('Augments', () => {
  const open = new Space([]), with_ = (...a: AugmentId[]) => { const p = makePlayer(0, 'a', 0, false, kitOf([AMX27, PISTOL], 'frag', a)); spawn(p, 0, 0, 0, 0); return p; };
  const slide = (p: Player) => { run(p, open, 0.7, { forward: 1, sprint: true }); const z = p.z; run(p, open, TICK, { forward: 1, sprint: true, crouch: true }); while (p.slide > 0) run(p, open, TICK, {}); return z - p.z; };
  it('Carbon Fiber: sprint never runs out', () => { const p = with_('carbon'); expect(run(p, open, 12, { forward: 1, sprint: true })).not.toContain('winded'); expect(p.sprinting).toBe(true); });
  it('Quick Reload: quicker reload and swap', () => { const time = (p: Player) => { p.ammo = 3; run(p, open, TICK, { reload: true }); let n = 1; while (p.reload > 0) { run(p, open, TICK, {}); n++; } return n * TICK; }; expect(time(with_('bearings')) / time(with_())).toBeCloseTo(AUG.reload, 1); const p = with_('bearings'), q = with_(); run(p, open, TICK, { swap: true }); run(q, open, TICK, { swap: true }); expect(p.swap).toBeLessThan(q.swap * 0.7); });
  it('Evasion: a longer slide you can shoot from; nobody else can', () => {
    const a = slide(with_()), b = slide(with_('evasion')); expect(b / a).toBeGreaterThan(1.3); expect(b).toBeLessThan(7);
    const shots = (aug: AugmentId[]) => { const m = new Match(DOCKYARD, rng(2), { ...TDM, warmup: 0 }), p = m.add('a', 0, false, kitOf([AMX27, PISTOL], 'frag', aug)); Object.assign(p, { x: -27, y: 0, z: 18.4, triggerHeld: false }); const c = { ...idle(-Math.PI / 2, 0), forward: 1, sprint: true }; for (let i = 0; i < 40; i++) m.step(new Map([[0, c]])); m.step(new Map([[0, { ...c, crouch: true }]])); let n = 0; while (p.slide > 0) { m.events = []; m.step(new Map([[0, { ...c, sprint: false, fire: true }]])); if (p.slide > 0) n += m.events.filter((e) => e.type === 'shot').length; } return n; };
    expect(shots([])).toBe(0); expect(shots(['evasion'])).toBeGreaterThan(3);
  });
});

it('going over the edge kills you by your own hand, or for whoever threw you in the last four seconds', () => {
  for (const [wait, mine] of [[-1, false], [0, true], [260, false]] as const) {
    const m = new Match(mapOf('rise'), rng(4), { ...TDM, warmup: 0, limit: 99 }), a = m.add('a', 0, false), b = m.add('b', 1, false), kills: unknown[] = [], go = (n: number) => { for (let i = 0; i < n; i++) { m.step(new Map()); kills.push(...m.events.filter((e) => e.type === 'kill')); m.events = []; } };
    Object.assign(a, { x: -7.7, y: 0, z: 14, yaw: Math.PI / 2, protection: 0 }); Object.assign(b, { x: -8.4, y: 0, z: 14, protection: 0 }); if (wait >= 0) (m as unknown as { repel(p: unknown): void }).repel(a); Object.assign(b, { shove: 0, x: 10, y: 0, z: 9 }); go(Math.max(0, wait));
    Object.assign(b, { x: -5.5, y: 0, z: 23, vx: 0, vz: 0, protection: 0 }); go(90); expect(kills).toMatchObject([{ who: b.id, by: mine ? a.id : b.id, weapon: mine ? 'Magnetic Repulsion' : 'Fell' }]); expect(a.kills).toBe(mine ? 1 : 0); expect(m.drops.length).toBe(0);
  }
});

describe('every map', () => {
  for (const map of MAPS) it(map.name, () => {
    const space = new Space(map.solids, map.ground), nav = new Nav(space, map.spawns.slice(0, 1)); expect(map.spawns.length).toBeGreaterThanOrEqual(18); expect(mapOf(map.id)).toBe(map);
    for (const s of map.spawns) { expect(space.blocked(s.x, s.y, s.z, MOVE.height), `spawn ${s.x},${s.z}`).toBe(false); const n = nav.nodes[nav.nearest(s)]; expect(Math.hypot(n.x - s.x, n.z - s.z)).toBeLessThan(0.8); }
    for (const a of map.spawns.slice(0, map.home)) for (const b of map.spawns.slice(map.home, map.home * 2)) expect(space.clear({ x: a.x, y: 1.6, z: a.z }, { x: b.x, y: 1.6, z: b.z })).toBe(false);
    for (const t of map.targets) expect(space.blocked(t.x, t.y, t.z, 1.7, 0.1, 0.25), `target ${t.x},${t.z}`).toBe(false);
    const kinds: EquipId[] = ['frag', 'flash', 'thermite', 'smoke'], r = rng(900), m = new Match(map, r, { ...TDM, limit: 50 }), bots: Bot[] = []; for (let i = 0; i < 8; i++) bots.push(new Bot(m.add('b' + i, i % 2, true, kitOf([PRIMARIES[(i >> 1) % 4], PISTOL], kinds[i % 3])), m, nav, NORMAL, r));
    const how: Record<string, number> = {}; let out = 0, tossed = 0; const still = bots.map(() => 0), pos = bots.map((b) => ({ x: b.me.x, z: b.me.z }));
    for (let i = 0; m.phase !== 'over'; i++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'kill') how[e.weapon] = (how[e.weapon] ?? 0) + 1; else if (e.type === 'toss') tossed++; m.events = []; for (const p of m.players) { if (![p.x, p.y, p.z, p.yaw].every(Number.isFinite)) throw Error('NaN'); if (Math.abs(p.x) > map.halfX + 0.3 || Math.abs(p.z) > map.halfZ + 0.3 || p.y < Math.min(0, map.ground?.(p.x, p.z) ?? 0, map.fall ?? 0) - 0.5) out++; } if (i % 300 === 299) bots.forEach((b, k) => { if (b.me.alive && Math.hypot(b.me.x - pos[k].x, b.me.z - pos[k].z) < 0.3) still[k]++; pos[k] = { x: b.me.x, z: b.me.z }; }); }
    console.log('MAP', map.name, m.time.toFixed(0) + 's', m.scores.join('-'), 'tossed', tossed, JSON.stringify(how), 'stuck', still.join('')); expect(out).toBe(0); expect(Math.max(...still)).toBeLessThan(6); expect(Math.max(...m.scores)).toBeGreaterThanOrEqual(50);
  }, 30000);
  it('The Baths: you can walk into the pool and back out, and shoot its floor', () => { const map = mapOf('baths'), space = new Space(map.solids, map.ground), p = fresh(space, 1.5, 0, 4.6).p; run(p, space, 0.8, { forward: 1 }); expect(p.y).toBeLessThan(-0.4); expect(p.y).toBeCloseTo(map.ground!(p.x, p.z), 2); run(p, space, 2, { forward: -1 }); expect(p.y).toBeCloseTo(0, 2); const h = space.ray({ x: 1.5, y: 1.6, z: 6.2 }, { x: 0, y: -0.5, z: -Math.sqrt(0.75) }); expect(1.6 - 0.5 * h.t).toBeCloseTo(-0.44, 1); });
});
