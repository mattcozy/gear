import { describe, expect, it } from 'vitest';
import { OneButton, type Act } from '../src/client/onebutton';
import type { Press, Wish } from '../src/client/input';
import { kitOf } from '../src/sim/kit';
import { MAPS } from '../src/sim/maps';
import { Match } from '../src/sim/match';
import { climbs, idle, type Player } from '../src/sim/player';
import { PISTOL, WEAPONS } from '../src/sim/weapons';
import { TICK } from '../src/sim/tuning';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
function phone(gun = 'm4', map = MAPS[0]) {
  const m = new Match(map, rng(4)), me = m.add('a', 0, false, kitOf([WEAPONS[gun], PISTOL])), one = new OneButton(), seen: string[] = []; m.step(new Map()); let g = 0; while ((!me.alive || m.phase !== 'live') && g++ < 900) m.step(new Map()); me.protection = 0;
  const go = (secs: number, o: { fwd?: number; fire?: boolean; act?: boolean } = {}) => { for (let i = 0; i < Math.round(secs / TICK); i++) { const w: Wish = { lookX: 0, lookY: 0, forward: o.fwd ?? 0, right: 0, jump: false, sprint: false, aim: false, fire: false, equip: false, use: false }, hit = new Set<Press>(); one.apply(w, !!o.fire, !!o.act, m, me, TICK, (p) => hit.add(p)); m.step(new Map([[me.id, { ...idle(me.yaw, me.pitch), forward: w.forward, right: w.right, jump: w.jump, sprint: w.sprint, aim: w.aim, fire: w.fire, crouch: hit.has('crouch'), melee: hit.has('melee') }]])); for (const e of m.events as { type: string; who?: number; what?: string }[]) if (e.who === me.id) seen.push(e.type === 'move' ? e.what! : e.type); m.events = []; } };
  return { m, me, one, go, seen };
}
/** open ground to run on: the longest clear line from any spawn */
function open(p: Player, m: Match) { let best = 0; for (const s of m.map.spawns) for (let k = 0; k < 16; k++) { const yaw = (k * Math.PI) / 8, t = Math.min(...[0.3, 1.2].map((h) => m.space.ray({ x: s.x, y: s.y + h, z: s.z }, { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, 40).t)); if (t > best) { best = t; Object.assign(p, { x: s.x, y: s.y, z: s.z, yaw, vx: 0, vz: 0 }); } } }

describe('the one-button set', () => {
  it('runs on a normal push, walks on a gentle one, and slides from a run', () => { const s = phone(); open(s.me, s.m); s.go(0.5, { fwd: 0.4 }); expect(s.me.sprinting).toBe(false); s.go(0.6, { fwd: 0.8 }); expect(s.me.sprinting).toBe(true); expect(s.one.act).toBe('slide'); s.go(0.05, { fwd: 0.8, act: true }); s.go(0.1, { fwd: 0.8 }); expect(s.me.slide).toBeGreaterThan(0); expect(s.one.act).toBe('jump'); s.go(0.05, { fwd: 0.8, act: true }); expect(s.seen).toContain('jump'); });
  it('standing still, a tap jumps and a hold crouches, then the same button stands you up', () => { const s = phone(); open(s.me, s.m); s.go(0.3); s.go(0.1, { act: true }); s.go(0.2); expect(s.seen).toContain('jump'); s.go(1); const n = s.seen.filter((x) => x === 'jump').length; s.go(0.5, { act: true }); s.go(0.2); expect(s.me.crouching).toBe(true); expect(s.seen.filter((x) => x === 'jump').length).toBe(n); expect(s.one.act).toBe('stand'); s.go(0.05, { act: true }); s.go(0.3); expect(s.me.crouching).toBe(false); });
  it('never does anything on its own', () => { const s = phone(); open(s.me, s.m); s.go(4, { fwd: 0.8 }); for (const x of ['shot', 'knife', 'jump', 'slide', 'mantle', 'reload', 'swap']) expect(s.seen).not.toContain(x); });
  it('shows the knife when someone is in reach, and only then', () => { const s = phone(), b = s.m.add('b', 1, false); open(s.me, s.m); let g = 0; while (!b.alive && g++ < 900) s.m.step(new Map()); Object.assign(b, { x: s.me.x - Math.sin(s.me.yaw) * 1.6, y: s.me.y, z: s.me.z - Math.cos(s.me.yaw) * 1.6, protection: 0 }); s.go(0.05); expect(s.one.act).toBe('knife'); s.go(0.3, { act: true }); expect(b.alive).toBe(false); });
  it('a tap fires from the hip, a hold aims and keeps firing, even with a gun that fires once a pull', () => { const s = phone(); open(s.me, s.m); s.go(0.3); s.go(0.06, { fire: true }); expect(s.seen.filter((x) => x === 'shot').length).toBe(1); expect(s.me.aim).toBeLessThan(0.05); s.go(0.5); s.go(0.8, { fire: true }); expect(s.me.aim).toBeGreaterThan(0.9); expect(s.seen.filter((x) => x === 'shot').length).toBeGreaterThan(6); const q = phone('quad'); open(q.me, q.m); q.go(0.3); q.go(1.6, { fire: true }); expect(q.seen.filter((x) => x === 'shot').length).toBeGreaterThan(1); });
  it('a scope waits for you to let go', () => { const s = phone('snpr67'); open(s.me, s.m); s.go(0.3); s.go(1, { fire: true }); expect(s.seen).not.toContain('shot'); expect(s.me.aim).toBeGreaterThan(0.9); s.go(0.2); expect(s.seen.filter((x) => x === 'shot').length).toBe(1); s.go(1.5); s.go(0.05, { fire: true }); s.go(0.3); expect(s.seen.filter((x) => x === 'shot').length).toBe(1); });
});
describe('climbing by button', () => {
  it('when it says climb, one press gets you up, on every map', () => {
    let said = 0, got = 0; for (const map of MAPS) { const s = phone('m4', map), r = rng(9); for (let n = 0, tries = 0; n < 14 && tries < 4000; tries++) { const a = map.spawns[Math.floor(r() * map.spawns.length)], yaw = r() * Math.PI * 2, d = r() * 6, x = a.x - Math.sin(yaw) * d, z = a.z - Math.cos(yaw) * d, y = s.m.space.floor(x, a.y, z); if (Math.abs(y - a.y) > 0.6 || s.m.space.blocked(x, y, z, 1.8, 0.3)) continue; Object.assign(s.me, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, grounded: true, mantle: null, slide: 0, crouching: false, height: 1.8, stamina: 1, health: 100, alive: true }); if (!climbs(s.me, s.m.space)) continue; s.go(0.03, { fwd: 0.8 }); if (s.one.act !== ('climb' as Act)) continue; n++; said++; const y0 = s.me.y; const k = s.seen.length; let high = y0; s.go(0.12, { fwd: 0.8, act: true }); for (let i = 0; i < 22; i++) { s.go(0.05, { fwd: 0.4 }); if (s.me.grounded) high = Math.max(high, s.me.y); } if (s.seen.slice(k).includes('mantle') || high > y0 + 0.25) got++; } } expect(said).toBeGreaterThan(40); expect(got / said).toBeGreaterThan(0.9);
  });
});
