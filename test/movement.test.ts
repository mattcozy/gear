import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL } from '../src/sim/weapons';
import { MOVE, TICK } from '../src/sim/tuning';
import { idle, type Command } from '../src/sim/player';
import { kitOf, type AugmentId, type GearId } from '../src/sim/kit';
import { DOCKYARD, type GameMap } from '../src/sim/dockyard';
import type { Solid } from '../src/sim/solid';
import { Match, PRACTICE, TDM } from '../src/sim/match';
import { MAPS } from '../src/sim/maps';
import { Nav } from '../src/sim/nav';
import { Bot, EASY, NORMAL, type Skill } from '../src/sim/bot';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 200, halfZ: 200, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const make = (aug: AugmentId[] = [], solids: Solid[] = [], gear: GearId = 'boots', guns = [AMX27, PISTOL]) => { const m = new Match(flat(solids), rng(7), { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 }), a = m.add('a', 0, false, kitOf(guns, 'glass', aug, gear)), log: string[] = []; a.protection = 0; return { m, a, log }; };
type S = ReturnType<typeof make>;
const RUN: Partial<Command> = { forward: 1, sprint: true };
const step = (s: S, c: Partial<Command> = RUN) => { s.m.step(new Map([[s.a.id, { ...idle(0, 0), ...c }]])); for (const e of s.m.events) s.log.push(e.type === 'move' ? e.what : e.type); s.m.events = []; };
const go = (s: S, seconds: number, c: Partial<Command> = RUN) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(s, c); };
const count = (s: S, what: string) => s.log.filter((e) => e === what).length;
const slide = (s: S) => { go(s, 0.7); step(s, { ...RUN, crouch: true }); expect(count(s, 'slide')).toBe(1); };

describe('chained movement', () => {
  it('slide, jump, slide again on landing, with slide pressed any time in the air', () => {
    for (const when of [2, 20, 40]) { const s = make(); slide(s); step(s, { ...RUN, jump: true }); for (let i = 0; i < 99 && !s.a.grounded; i++) step(s, { ...RUN, crouch: i === when }); step(s); expect(count(s, 'slide')).toBe(2); }
  });
  it('a sprint jump lands in a slide too, but landing without speed only crouches', () => {
    const s = make(); go(s, 0.7); step(s, { ...RUN, jump: true }); go(s, 0.2); step(s, { ...RUN, crouch: true }); go(s, 0.7); expect(count(s, 'slide')).toBe(1);
    const t = make(); go(t, 0.7); step(t, { ...RUN, jump: true }); step(t, { ...RUN, crouch: true }); go(t, 1, {}); expect(count(t, 'slide')).toBe(0); expect(t.a.crouching).toBe(true);
  });
  it('sliding straight after a slide is allowed but weaker, and full strength comes back', () => {
    const s = make(); slide(s); const first = s.a.slidePace; while (s.a.slide > 0.1) step(s); step(s, { ...RUN, crouch: true }); go(s, 0.4); expect(count(s, 'slide')).toBe(2); expect(s.a.slidePace).toBeLessThan(first - 1); go(s, 2.2); step(s, { ...RUN, crouch: true }); expect(s.a.slidePace).toBe(MOVE.slideSpeed);
  });
  it('a perfect chain never runs away from a sprint, and tires you just as fast', () => {
    const far = (aug: AugmentId[], T: number, hold: number) => { const s = make(aug); let top = 0, held = 0; for (let i = 0; i < T * 60; i++) { held = s.a.slide > 0 ? held + 1 : 0; step(s, { ...RUN, jump: held > hold, crouch: s.a.grounded ? s.a.sprinting : s.a.vy < 0 }); top = Math.max(top, Math.hypot(s.a.vx, s.a.vz)); } return { d: -s.a.z, top, s }; };
    const run = make(['carbon']); go(run, 10);
    for (const hold of [0, 6, 12, 20]) { const c = far(['carbon'], 10, hold); expect(count(c.s, 'slide')).toBeGreaterThan(8); expect(c.d / -run.a.z).toBeLessThan(1.06); expect(c.d / -run.a.z).toBeGreaterThan(0.97); expect(c.top).toBeLessThan(MOVE.slideSpeed); }
    expect(far([], 4.3, 6).s.log).toContain('winded');
  });
  it('firing or aiming ends a slide early, auto-fire does not', () => {
    const until = (c: Partial<Command>) => { const s = make(); slide(s); let n = 0; while (s.a.slide > 0) { step(s, { forward: 1, ...c }); n++; } return { t: n * TICK, s }; };
    const f = until({ fire: true }); expect(f.t).toBeLessThan(MOVE.slideGun + 0.04); expect(count(f.s, 'shot')).toBe(1); expect(until({ aim: true }).t).toBeLessThan(MOVE.slideGun + 0.04); expect(until({ fire: true, assisted: true }).t).toBeGreaterThan(0.58);
  });
  it('slides under something low, wanting the gun, end in a crouch', () => {
    const s = make([], [{ x: 0, z: -9, w: 6, d: 8, b: 1.3, h: 3, kind: 'w' }]); go(s, 0.7); for (let i = 0; i < 200 && s.a.z > -3.9; i++) step(s); step(s, { ...RUN, crouch: true }); go(s, 0.8, { forward: 1, fire: true }); expect(s.a.z).toBeLessThan(-5.1); expect(s.a.crouching).toBe(true); expect(s.m.space.blocked(s.a.x, s.a.y, s.a.z, s.a.height, 0.4, 0.3)).toBe(false);
  });
});

describe('a press slightly early still counts', () => {
  it('a quick trigger tap fires when the gun comes up, exactly once', () => {
    const s = make(); go(s, 0.7); step(s, { forward: 1, sprint: true, fire: true }); go(s, 0.5); expect(count(s, 'shot')).toBe(1); expect(s.a.sprinting).toBe(true);
    const w = make(); step(w, { swap: true }); go(w, 0.32, {}); step(w, { fire: true }); go(w, 0.4, {}); expect(count(w, 'shot')).toBe(1);
  });
  it('it never raises the rate of fire', () => { const s = make([], [], 'boots', [PISTOL]); step(s, {}); step(s, { fire: true }); step(s, {}); step(s, { fire: true }); go(s, 0.4, {}); expect(count(s, 'shot')).toBe(1); });
  it('an early tap by auto-fire still cannot score a headshot', () => {
    const s = make(), b = s.m.add('b', 1, false); Object.assign(b, { x: 0, y: 0, z: -4, protection: 0 }); s.a.fireHeld = s.a.triggerHeld = false; go(s, 0.4, { aim: true }); s.a.sprintOut = 0.05; const c = { aim: true, pitch: Math.atan2(0.03, 4) }; let head = false; s.m.step(new Map([[0, { ...idle(0, c.pitch), aim: true, fire: true, assisted: true }]])); s.m.events = [];
    let hits = 0; for (let i = 0; i < 20; i++) { s.m.step(new Map([[0, { ...idle(0, c.pitch), aim: true }]])); for (const e of s.m.events) if (e.type === 'hit') { hits++; head ||= e.head; } s.m.events = []; } expect(hits).toBe(1); expect(head).toBe(false);
  });
  it('swap, reload and knife pressed while climbing or swapping happen right after', () => {
    const crate: Solid[] = [{ x: 0, z: -3, w: 3, d: 3, h: 1.2, kind: 'crate' }], climb = (c: Partial<Command>) => { const s = make([], crate); step(s, {}); for (let i = 0; i < 200 && !s.a.mantle; i++) step(s, { forward: 1, jump: true }); go(s, 0.2, {}); step(s, c); go(s, 0.2, {}); return s; };
    expect(climb({ swap: true }).a.slot).toBe(1); expect(climb({ melee: true }).log).toContain('knife');
    const r = make(); r.a.mags[1] = 3; step(r, { swap: true }); step(r, { reload: true }); go(r, 0.6, {}); expect(r.log).toContain('reload');
    // but asking for a reload with a full gun is not saved up for the next shot
    const f = make(); step(f, { reload: true }); step(f, { fire: true }); go(f, 0.3, {}); expect(f.log).not.toContain('reload');
  });
});

describe('GEAR with chained movement', () => {
  const wear = (gear: GearId) => { const s = make([], [], gear); step(s, { gear: true }); go(s, 1.1, {}); expect(s.a.active).toBeGreaterThan(13); s.log.length = 0; return s; };
  it('Stim Slide and Teflon Knees also start on landing', () => {
    const a = wear('stim'); go(a, 0.5); step(a, { ...RUN, jump: true }); step(a, { ...RUN, crouch: true }); go(a, 0.8); expect(count(a, 'boost')).toBe(1);
    const b = wear('knees'); go(b, 0.5); step(b, { ...RUN, jump: true }); step(b, { ...RUN, crouch: true }); go(b, 0.8); expect(count(b, 'roll')).toBe(1);
  });
  it('letting go of a wall or being thrown forgets a slide you asked for', () => { const s = make(); go(s, 0.7); step(s, { ...RUN, jump: true }); step(s, { ...RUN, crouch: true }); expect(s.a.slideAsked).toBe(true); Object.assign(s.a, { shove: 0.2, shoveX: 0, shoveZ: 1, shoveY: 1 }); go(s, 1.2); expect(count(s, 'slide')).toBe(0); });
});

describe('bots', () => {
  const play = (map: GameMap, skill: Skill, seed: number) => { const r = rng(seed), m = new Match(map, r, { ...TDM, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, kitOf()), m, nav, skill, r)); let slides = 0; while (m.phase !== 'over') { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'move' && e.what === 'slide') slides++; m.events = []; } return { slides, minutes: m.time / 60, top: Math.max(...m.scores) }; };
  it('Normal ones slide jump now and then on a clear run, Easy ones never do', () => {
    let slides = 0; for (const map of MAPS) { const g = play(map, NORMAL, 77); slides += g.slides; expect(g.top).toBeGreaterThanOrEqual(50); expect(g.slides / g.minutes).toBeLessThan(30); } expect(slides).toBeGreaterThan(10); expect(play(DOCKYARD, EASY, 77).slides).toBe(0);
  }, 60000);
  it('aim, react and shoot exactly as before', () => { const { chain: _a, ...n } = NORMAL, { chain: _b, ...e } = EASY; expect(n).toEqual({ react: [0.28, 0.5], turn: 7.5, error: 0.055, settle: 1.6, burst: [4, 8], rest: [0.2, 0.4] }); expect(e).toEqual({ react: [0.42, 0.75], turn: 5.5, error: 0.085, settle: 1.1, burst: [3, 6], rest: [0.3, 0.6] }); });
});
