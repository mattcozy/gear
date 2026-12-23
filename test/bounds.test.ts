import { describe, expect, it } from 'vitest';
import { MOVE } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { GEARS, kitOf } from '../src/sim/kit';
import { MAPS, mapOf } from '../src/sim/maps';
import { Match, PRACTICE } from '../src/sim/match';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const open = { ...PRACTICE, mode: 'tdm' as const, limit: 1e9, seconds: 1e9 };

describe('low ceilings', () => {
  it('The Baths: climbing the broken wall in the shower room ducks you under the ceiling, not outside the map', () => {
    for (const side of [-1, 1]) {
      const m = new Match(mapOf('baths'), rng(3), open), p = m.add('a', 0, false); Object.assign(p, { x: side * 7.2, y: 0, z: -5.6 }); const yaw = side * Math.PI / 2, log: string[] = []; let top = 0, low: number = MOVE.height;
      for (let i = 0; i < 60; i++) { m.step(new Map([[p.id, { ...idle(yaw, 0), forward: p.y < 1.6 ? 1 : 0, jump: i > 4 && i < 40 }]])); for (const e of m.events) if (e.type === 'move') log.push(e.what); m.events = []; top = Math.max(top, p.y); if (p.y > 1.65 && !p.mantle) low = p.height; expect(Math.hypot(p.x - side * 6.35, p.z + 5.85), `tick ${i}`).toBeLessThan(2.5); }
      expect(log).toContain('mantle'); expect(top).toBeCloseTo(1.7, 1); expect(low).toBe(MOVE.crouchHeight);
    }
  });
  it('a magnet throw off a high shelf does not shove you through the shop', () => {
    const m = new Match(mapOf('store'), rng(3), open), p = m.add('a', 0, false); const shelf = m.space.floor(2.2, 2.4, -5.9); expect(shelf).toBeGreaterThan(1.7); Object.assign(p, { x: 2.2, y: shelf, z: -5.9, crouching: true, height: MOVE.crouchHeight, shove: 0.5, shoveX: 0, shoveZ: 1, shoveY: shelf + 1.1 });
    let x = p.x, z = p.z; for (let i = 0; i < 60; i++) { m.step(new Map()); expect(Math.hypot(p.x - x, p.z - z), `tick ${i}`).toBeLessThan(1); x = p.x; z = p.z; }
  });
});

describe('nobody is ever moved further than they could go', () => {
  for (const map of MAPS) it(map.name, () => {
    const r = rng(77), m = new Match(map, r, open), ps = GEARS.map((g) => m.add(g.id, 0, false, kitOf(undefined, 'flash', ['carbon'], g.id))), yaw = ps.map(() => r() * 6.28), was = ps.map((p: Player) => ({ x: p.x, z: p.z, reel: false }));
    for (let i = 0; i < 60 * 240; i++) {
      const c = new Map<number, Command>(); ps.forEach((p, k) => { if (r() < 0.03) yaw[k] += (r() - 0.5) * 3; if (Math.hypot(p.vx, p.vz) < 1 && r() < 0.1) yaw[k] = r() * 6.28; c.set(p.id, { ...idle(yaw[k], 0), forward: 1, sprint: true, jump: r() < 0.03, crouch: r() < 0.03, fire: r() < 0.03, gear: r() < 0.002 }); }); m.step(c); m.events = [];
      ps.forEach((p, k) => { const w = was[k], far = Math.hypot(p.x - w.x, p.z - w.z); if (!p.reel && !w.reel) expect(far, `${p.name} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(0.7); was[k] = { x: p.x, z: p.z, reel: !!p.reel }; });
    }
  }, 60000);
});
