import { describe, expect, it } from 'vitest';
import { AMX27, PISTOL, SWAP_TIME } from '../src/sim/weapons';
import { TICK } from '../src/sim/tuning';
import { idle, type Command } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import type { GameMap } from '../src/sim/dockyard';
import { Match, PRACTICE } from '../src/sim/match';
import { LOOK, look, rounded } from '../src/net/wire';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const flat = (): GameMap => ({ id: 't', name: 't', halfX: 200, halfZ: 200, solids: [], spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 });
const make = () => { const m = new Match(flat(), rng(7), { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 }), a = m.add('a', 0, false, kitOf([AMX27, PISTOL])); m.phase = 'live'; return { m, a, log: [] as string[] }; };
type S = ReturnType<typeof make>;
const step = (s: S, c: Partial<Command> = {}) => { s.m.step(new Map([[s.a.id, { ...idle(0, 0), ...c }]])); for (const e of s.m.events) s.log.push(e.type === 'move' ? e.what : e.type); s.m.events = []; };
const go = (s: S, seconds: number, c: Partial<Command> = {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) step(s, c); };

describe('the knife in hand', () => {
  it('one press takes it out like a swap, the trigger swings it, and nothing is fired', () => {
    const s = make(), ammo = s.a.ammo; step(s, { knife: true }); expect(s.a.blade).toBe(true); expect(s.a.swap).toBeGreaterThan(SWAP_TIME * 0.8); go(s, SWAP_TIME + 0.1);
    step(s, { fire: true }); expect(s.a.knife).toBeGreaterThan(0); expect(s.log).toContain('knife'); expect(s.a.ammo).toBe(ammo); go(s, 1, { fire: true }); expect(s.a.ammo).toBe(ammo); expect(s.log.filter((e) => e === 'knife').length).toBeGreaterThan(1);
  });
  it('swap, or the same button again, goes back to the gun you had', () => {
    const s = make(); step(s, { knife: true }); go(s, 0.6); step(s, { swap: true }); expect(s.a.blade).toBe(false); expect(s.a.slot).toBe(0); go(s, 0.6);
    step(s, { knife: true }); go(s, 0.6); step(s, { knife: true }); expect(s.a.blade).toBe(false); go(s, 0.6); const ammo = s.a.ammo; go(s, 0.3, { fire: true }); expect(s.a.ammo).toBeLessThan(ammo);
  });
  it('a quick melee still works without taking it out, and a new life starts with the gun', () => {
    const s = make(); step(s, { melee: true }); expect(s.a.knife).toBeGreaterThan(0); expect(s.a.blade).toBe(false); go(s, 1); step(s, { knife: true }); expect(s.a.blade).toBe(true);
    s.a.alive = false; s.m.respawn(s.a); expect(s.a.blade).toBe(false);
  });
  it('goes over the network: the button both ways and the knife in everyone else’s hand', () => {
    expect(rounded({ ...idle(0, 0), knife: true, streak: 5 }).knife).toBe(true); expect(rounded({ ...idle(0, 0), knife: true, streak: 5 }).streak).toBe(5); expect(rounded(idle(0, 0)).knife).toBeFalsy();
    const s = make(); step(s, { knife: true }); expect(look(s.a) & (1 << LOOK.indexOf('blade'))).toBeTruthy();
  });
});
