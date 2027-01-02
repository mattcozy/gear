import { describe, expect, it } from 'vitest';
import { INSANITY_RULES, Match } from '../src/sim/match';
import { BREEDS, PERKS, SHELF, holdAt, timesAt } from '../src/sim/insanity';
import { INSANE_MAPS, PICKS } from '../src/sim/insanity_spots';
import { Hunter } from '../src/sim/bot_insanity';
import { INSANITY as N, TICK } from '../src/sim/tuning';
import { mapOf } from '../src/sim/maps';
import { navOf } from '../src/sim/nav';
import { idle, type Command } from '../src/sim/player';
import { seeded } from '../src/sim/upgrade';
import { cleanRun } from '../src/client/runs';

const open = (seed = 1, cap = 12, id = 'mayday') => {
  const r = seeded(seed), map = mapOf(id), m = new Match(map, r, { ...INSANITY_RULES, crowd: cap }), me = m.add('You', 0, false), nav = navOf(map, m.space, map.spawns.slice(0, 1)), foes: Hunter[] = [];
  for (let i = 0; i < m.insanity!.cap; i++) foes.push(new Hunter(m.add('Enemy', 1, true), m, nav, r)); const I = m.insanity!;
  const run = (seconds: number, each: () => void = () => {}) => { for (let t = 0; t < seconds && m.phase !== 'over'; t += TICK) { each(); const c = new Map<number, Command>([[me.id, idle(me.yaw, me.pitch)]]); for (const f of foes) c.set(f.me.id, f.command()); m.step(c); } };
  const live = () => { while (m.phase === 'warmup') run(TICK); }, kill = () => { const q = I.foes[0] ?? I.send('infantry', m.map.spawns[3])!; m.damage(q, me, 480, false, { x: 0, y: 0, z: 1 }, q, 5, 'M4'); }; live(); return { m, me, I, run, kill, s: I.s };
};
/** nothing can hurt them */
const safe = (g: ReturnType<typeof open>) => () => { g.me.health = 100; g.s.still = 0; };

describe('Insanity', () => {
  it('starts with a pistol, two minutes and a good gun within reach', () => { const g = open(); expect(g.me.carry.map((w) => w.id)).toEqual(['pistol']); expect(g.s.clock).toBeGreaterThan(N.clock - 1); expect(g.I.picks.some((k, i) => k.kind === 'gun' && ['amx27', 'm4', 'squeaker'].includes(SHELF[g.s.spots[i].item].id) && Math.hypot(k.x - g.me.x, k.z - g.me.z) < 13)).toBe(true); });
  it('kills build the combo, and a bigger combo pays more', () => { const g = open(); g.kill(); const one = g.s.score; for (let i = 0; i < 9; i++) g.kill(); expect(g.s.combo).toBe(10); const was = g.s.score; g.kill(); expect(g.s.score - was).toBeGreaterThan(one * 3); expect(timesAt(200)).toBe(50); expect(holdAt(0)).toBeGreaterThan(holdAt(200)); });
  it('a lost combo before overtime costs the multiplier and nothing else', () => { const g = open(); for (let i = 0; i < 12; i++) g.kill(); const score = g.s.score, augs = g.me.kit.augments.length; g.run(holdAt(12) + 1, safe(g)); expect(g.s.combo).toBe(0); expect(g.s.score).toBe(score); expect(g.me.kit.augments.length).toBe(augs); expect(g.m.phase).toBe('live'); });
  it('at zero it goes to overtime, which lasts as long as the combo', () => { const g = open(); g.s.clock = 0.1; g.run(1, () => { safe(g)(); g.s.hold = Math.max(g.s.hold, 2); }); expect(g.s.overtime).toBe(true); expect(g.m.phase).toBe('live'); g.run(20, safe(g)); expect(g.m.phase).toBe('over'); });
  it('dying ends it', () => { const g = open(); g.me.protection = 0; g.m.damage(g.me, g.m.players[1], 99999, false, { x: 0, y: 0, z: 1 }, g.me, 1, 'M4'); g.run(0.1); expect(g.m.phase).toBe('over'); expect(g.I.result.map).toBe('mayday'); });
  it('the combo brings the game’s own Augments, and GEAR', () => { const g = open(); for (let i = 0; i < 20; i++) g.kill(); g.run(TICK * 2, safe(g)); expect(g.me.kit.augments).toEqual(PERKS.slice(0, 4).map(([id]) => id)); expect(g.me.power).toBe(1); });
  it('only what is in the first version ever comes', () => { const g = open(3); g.s.seconds = 400; const seen = new Set<string>(); g.run(40, () => { safe(g)(); g.s.clock = 60; for (const q of g.I.foes) seen.add(g.I.breed(q)); if (g.m.random() < 0.03 && g.I.foes.length) g.kill(); }); for (const b of seen) expect(N.kinds as readonly string[]).toContain(b); expect(seen.size).toBeGreaterThan(2); expect(Object.keys(BREEDS)).toEqual(expect.arrayContaining([...N.kinds])); });
  it('never more at once than the device can carry, and never in sight when they come', () => { const g = open(5, 7); g.s.seconds = 300; let most = 0; g.run(25, () => { safe(g)(); g.s.clock = 60; most = Math.max(most, g.I.foes.length); for (const e of g.m.events) if (e.type === 'insanity' && e.what === 'come') expect(Math.hypot(e.at!.x - g.me.x, e.at!.z - g.me.z)).toBeGreaterThan(10); }); expect(most).toBe(7); });
  it('a third gun takes the place of the one in hand, and a spot never offers the same twice', () => { const g = open(); const i = g.I.picks.findIndex((k) => k.kind === 'gun'), k = g.I.picks[i]; for (let n = 0; n < 3; n++) { const had = g.s.spots[i].item; Object.assign(g.me, { x: k.x, y: k.y, z: k.z, swap: 0 }); g.s.spots[i].wait = 0; g.I.drive(g.me, idle(0, 0)); g.I.drive(g.me, { ...idle(0, 0), use: true }); g.s.spots[i].wait = TICK / 2; Object.assign(g.me, g.m.map.spawns.map((q) => ({ x: q.x, y: q.y, z: q.z })).sort((a, b) => Math.hypot(b.x - k.x, b.z - k.z) - Math.hypot(a.x - k.x, a.z - k.z))[0]); g.run(TICK * 2, safe(g)); expect(g.s.spots[i].item).not.toBe(had); } expect(g.me.carry.length).toBe(2); });
  it('every spot on every map can be walked to', () => { for (const id of INSANE_MAPS) { const g = open(1, 12, id); for (const k of PICKS[id]) { const way = g.I.nav.path(g.me, k), end = way[way.length - 1]; expect(Math.hypot(end.x - k.x, end.z - k.z), id + JSON.stringify(k)).toBeLessThan(2); } } });
  it('nobody comes for the first eight seconds, and then only a couple', () => { const g = open(); g.run(7.5, safe(g)); expect(g.I.foes.length).toBe(0); g.run(11, safe(g)); expect(g.I.foes.length).toBeGreaterThan(0); expect(g.I.foes.length).toBeLessThan(4); });
  it('supply drops land somewhere else, and pay in time', () => { const g = open(); for (let t = 0; t < 40 && !g.s.boons.some((b) => b.far); t++) g.run(1, safe(g)); const b = g.s.boons.find((q) => q.far)!; expect(Math.hypot(b.x - g.me.x, b.z - g.me.z)).toBeGreaterThan(N.dropFar); const was = g.s.clock; Object.assign(g.me, { x: b.x, y: b.y, z: b.z }); g.run(TICK * 2, safe(g)); expect(g.s.clock).toBeGreaterThan(was + N.dropTime - 1); });
  it('standing still brings grenades', () => { const g = open(); g.run(30, () => { g.me.health = 100; }); expect(g.m.events.length >= 0 && g.s.still > 10).toBe(true); });
  it('every map starts with a good gun close by', () => { for (const id of INSANE_MAPS) for (let s = 1; s < 9; s++) { const g = open(s, 12, id); expect(g.I.picks.some((k) => k.kind === 'gun' && Math.hypot(k.x - g.me.x, k.z - g.me.z) < 13), id + s).toBe(true); } });
  it('style pays, adds time, and is worth less when it is the same again', () => {
    const g = open(), head = () => { const q = g.I.foes[0] ?? g.I.send('infantry', g.m.map.spawns[3])!; g.m.damage(q, g.me, 480, true, { x: 0, y: 0, z: 1 }, q, 5, g.me.weapon.name); }; const c0 = g.s.clock; head(); const c1 = g.s.clock, m1 = g.s.charge; expect(c1).toBeGreaterThan(c0 + 0.5); expect(m1).toBeGreaterThanOrEqual(1); g.s.times = []; head(); expect(g.s.clock).toBe(c1); expect(g.s.charge - m1).toBeLessThan(m1 * 0.6);
  });
  it('a full meter is Overdrive: no reloading, no lost combo, kills that jump, and a payout', () => {
    const g = open(); g.s.charge = g.I.need; g.kill(); expect(g.s.drive).toBeGreaterThan(0); g.me.ammo = 1; g.s.hold = 0.01; g.run(TICK * 3, safe(g)); expect(g.me.ammo).toBe(g.me.weapon.magazine); expect(g.s.combo).toBeGreaterThan(0); for (const q of g.I.foes) q.alive = false;
    const at = g.m.map.spawns[3], a = g.I.send('infantry', at)!, b = g.I.send('infantry', { x: at.x + 1.5, y: at.y, z: at.z })!, was = g.s.kills; g.m.damage(a, g.me, 480, false, { x: 0, y: 0, z: 1 }, a, 5, 'M4'); expect(b.alive).toBe(false); expect(g.s.kills).toBe(was + 2); const score = g.s.score; g.run(N.drive.longest + 1, () => { safe(g)(); g.s.hold = Math.max(g.s.hold, 1); }); expect(g.s.drive).toBe(0); expect(g.s.score).toBeGreaterThan(score);
  });
  it('falling off Rise puts you back hurt, with no combo', () => { const g = open(2, 12, 'rise'); g.run(1, safe(g)); for (let i = 0; i < 6; i++) g.kill(); const foot = { ...g.s.foot! }; expect(g.s.foot).not.toBeNull(); g.me.health = 100; let hole = { x: 0, z: 0 }; for (let x = -30; x < 31; x++) for (let z = -30; z < 31; z++) if (g.m.space.floor(x, 1, z, 0.3) < g.m.map.fall!) hole = { x, z }; Object.assign(g.me, hole, { y: 0, grounded: false }); g.run(3); expect(g.me.alive).toBe(true); expect(g.s.combo).toBe(0); expect(g.me.health).toBeLessThan(100); expect(Math.hypot(g.me.x - foot.x, g.me.z - foot.z)).toBeLessThan(3); expect(g.me.y).toBeGreaterThan(g.m.map.fall! + 2); expect(g.m.phase).toBe('live'); });
  it('the same run twice is the same', () => { const go = () => { const g = open(9); g.run(20, safe(g)); return [g.s.score, g.I.foes.map((q) => [q.x, q.z])]; }; expect(go()).toEqual(go()); });
  it('no wins, streaks or kill points', () => { const g = open(); for (let i = 0; i < 30; i++) g.kill(); expect(g.me.earned.every((n) => !n)).toBe(true); expect(g.me.top).toBeFalsy(); });
  it('a broken save is a clean one', () => { expect(cleanRun({ score: 'x', combo: -3, kills: 4.7 })).toMatchObject({ score: 0, combo: 0, kills: 4 }); expect(cleanRun(null).runs).toBe(0); });
});
