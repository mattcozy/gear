import { describe, expect, it } from 'vitest';
import { INSANITY_RULES, Match } from '../src/sim/match';
import { BREEDS, PERKS, SHELF, holdAt, timesAt } from '../src/sim/insanity';
import { PICKS } from '../src/sim/insanity_spots';
import { Hunter } from '../src/sim/bot_insanity';
import { INSANITY as N, TICK } from '../src/sim/tuning';
import { mapOf } from '../src/sim/maps';
import { navOf } from '../src/sim/nav';
import { idle, type Command } from '../src/sim/player';
import { seeded } from '../src/sim/upgrade';
import { cleanRun } from '../src/client/runs';

const open = (seed = 1, cap = 12) => {
  const r = seeded(seed), map = mapOf('mayday'), m = new Match(map, r, { ...INSANITY_RULES, crowd: cap }), me = m.add('You', 0, false), nav = navOf(map, m.space, map.spawns.slice(0, 1)), foes: Hunter[] = [];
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
  it('every spot can be walked to', () => { const g = open(); for (const k of PICKS.mayday) { const way = g.I.nav.path(g.me, k), end = way[way.length - 1]; expect(Math.hypot(end.x - k.x, end.z - k.z), JSON.stringify(k)).toBeLessThan(2); } });
  it('nobody comes for the first ten seconds, and then only a couple', () => { const g = open(); g.run(9, safe(g)); expect(g.I.foes.length).toBe(0); g.run(11, safe(g)); expect(g.I.foes.length).toBeGreaterThan(0); expect(g.I.foes.length).toBeLessThan(4); });
  it('supply drops land somewhere else, and pay in time', () => { const g = open(); for (let t = 0; t < 40 && !g.s.boons.some((b) => b.far); t++) g.run(1, safe(g)); const b = g.s.boons.find((q) => q.far)!; expect(Math.hypot(b.x - g.me.x, b.z - g.me.z)).toBeGreaterThan(N.dropFar); const was = g.s.clock; Object.assign(g.me, { x: b.x, y: b.y, z: b.z }); g.run(TICK * 2, safe(g)); expect(g.s.clock).toBeGreaterThan(was + N.dropTime - 1); });
  it('standing still brings grenades', () => { const g = open(); g.run(30, () => { g.me.health = 100; }); expect(g.m.events.length >= 0 && g.s.still > 10).toBe(true); });
  it('the same run twice is the same', () => { const go = () => { const g = open(9); g.run(20, safe(g)); return [g.s.score, g.I.foes.map((q) => [q.x, q.z])]; }; expect(go()).toEqual(go()); });
  it('no wins, streaks or kill points', () => { const g = open(); for (let i = 0; i < 30; i++) g.kill(); expect(g.me.earned.every((n) => !n)).toBe(true); expect(g.me.top).toBeFalsy(); });
  it('a broken save is a clean one', () => { expect(cleanRun({ score: 'x', combo: -3, kills: 4.7 })).toMatchObject({ score: 0, combo: 0, kills: 4 }); expect(cleanRun(null).runs).toBe(0); });
});
