import { describe, expect, it } from 'vitest';
import { MOVE } from '../src/sim/tuning';
import { idle, type Command, type Player } from '../src/sim/player';
import { GEARS, kitOf } from '../src/sim/kit';
import { MAPS, mapOf, type GameMap } from '../src/sim/maps';
import { Space } from '../src/sim/solid';
import { PISTOL, S769 } from '../src/sim/weapons';
import { Match, PRACTICE } from '../src/sim/match';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
type Entry = Space['solids'][number];
const open = { ...PRACTICE, mode: 'tdm' as const, limit: 1e9, seconds: 1e9 };

describe('low ceilings', () => {
  it('The Baths: climbing the broken wall in the shower room ducks you under the ceiling, not outside the map', () => {
    for (const side of [-1, 1]) {
      const m = new Match(mapOf('baths'), rng(3), open), p = m.add('a', 0, false); Object.assign(p, { x: side * 7.2, y: 0, z: -5.6 }); const yaw = side * Math.PI / 2, log: string[] = []; let top = 0, low: number = MOVE.height;
      for (let i = 0; i < 60; i++) { m.step(new Map([[p.id, { ...idle(yaw, 0), forward: p.y < 1.6 ? 1 : 0, jump: i > 4 && i < 40 }]])); for (const e of m.events) if (e.type === 'move') log.push(e.what); m.events = []; top = Math.max(top, p.y); if (p.y > 1.65 && !p.mantle) low = p.height; expect(Math.hypot(p.x - side * 6.35, p.z + 5.85), `tick ${i}`).toBeLessThan(2.5); }
      expect(log).toContain('mantle'); expect(top).toBeCloseTo(1.7, 1); expect(low).toBe(MOVE.crouchHeight);
    }
  });
  it('Bargain Morty’s: climbing the drinks coolers keeps your eyes under the ceiling the whole way, and never jerks them', () => {
    const m = new Match(mapOf('store'), rng(3), open), p = m.add('a', 0, false), space = m.space; Object.assign(p, { x: -4.7, y: 0, z: -10.4 }); let climbed = false, up = 0, last = p.y + p.eye;
    for (let i = 0; i < 90; i++) { m.step(new Map([[p.id, { ...idle(0, 0), forward: p.y < 2.25 ? 1 : 0, jump: i > 4 && i < 20 }]])); climbed ||= !!p.mantle; up = Math.max(up, p.y); const eye = p.y + p.eye; expect(eye, `tick ${i}`).toBeLessThan(space.roof(p.x, p.y + 0.3, p.z) - 0.1); expect(Math.abs(eye - last), `tick ${i}`).toBeLessThan(0.25); last = eye; }
    expect(climbed).toBe(true); expect(up).toBeCloseTo(2.3, 1); expect(p.crouching).toBe(true);
  });
  it('a magnet throw off a high shelf does not shove you through the shop', () => {
    const m = new Match(mapOf('store'), rng(3), open), p = m.add('a', 0, false); const shelf = m.space.floor(2.2, 2.4, -5.9); expect(shelf).toBeGreaterThan(1.7); Object.assign(p, { x: 2.2, y: shelf, z: -5.9, crouching: true, height: MOVE.crouchHeight, shove: 0.5, shoveX: 0, shoveZ: 1, shoveY: shelf + 1.1 });
    let x = p.x, z = p.z; for (let i = 0; i < 60; i++) { m.step(new Map()); expect(Math.hypot(p.x - x, p.z - z), `tick ${i}`).toBeLessThan(1); x = p.x; z = p.z; }
  });
});

it('however deep something is stuck, one push is a small step', () => {
  const s = new Space([{ x: 0, z: 0, w: 40, d: 20, h: 3, kind: 'block' }]), p = { x: 0, y: 0, z: 0 }; let steps = 0, ok = false; while (!ok && steps++ < 99) { const z = p.z; ok = s.resolve(p, 1.78); expect(Math.abs(p.z - z)).toBeLessThanOrEqual(MOVE.push + 1e-9); } expect(ok).toBe(true); expect(Math.abs(p.z)).toBeGreaterThan(10);
  const c = new Space([{ x: 0, z: 0, w: 40, d: 20, b: 1.5, h: 3, kind: 'ceiling' }]), q = { x: 0, y: 0, z: 0 }; c.resolve(q, 1.78); expect(q.z).toBe(0);
});

describe('no place to stand without room to crouch', () => {
  for (const map of MAPS) it(map.name, () => {
    // every quarter metre of the map, at every height something can be stood on: if someone sliding fits, a crouch fits
    const space = new Space(map.solids, map.ground), tops = [...new Set([0, ...map.solids.map((s) => s.h)])], bad: string[] = [];
    for (let x = -map.halfX + 0.4; x < map.halfX - 0.3; x += 0.25) for (let z = -map.halfZ + 0.4; z < map.halfZ - 0.3; z += 0.25) for (const h of tops) {
      const y = space.floor(x, h, z, 0.01); if (Math.abs(y - h) > 0.01 && h > 0) continue; if (!space.blocked(x, y, z, MOVE.slideHeight) && space.blocked(x, y, z, MOVE.crouchHeight - 0.001) && space.roof(x, y + 0.02, z) - y < MOVE.crouchHeight - 0.001) bad.push([x, y, z].map((v) => v.toFixed(2)).join(' '));
    }
    expect(bad).toEqual([]);
  });
});

/** the parts of a map you can get to: open cells joined to a spawn. Anything open but not joined is outside. */
const outside = (map: GameMap) => {
  const space = new Space(map.solids, map.ground), C = 0.25, W = Math.floor(map.halfX / C), H = Math.floor(map.halfZ / C), key = (i: number, j: number) => i * 1000 + j, levels = [...new Set([0, ...map.spawns.map((s) => s.y)])], open = (i: number, j: number) => levels.some((l) => [[0.5, 1], [1.75, 0.6], [2.35, 0.2]].some(([y, h]) => !space.blocked(i * C, l + y, j * C, h, 0, 0.12))), inside = new Set<number>(), todo = map.spawns.map((s) => [Math.round(s.x / C), Math.round(s.z / C)]); todo.forEach(([i, j]) => inside.add(key(i, j)));
  while (todo.length) { const [i, j] = todo.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (Math.abs(I) <= W && Math.abs(J) <= H && !inside.has(key(I, J)) && open(I, J)) { inside.add(key(I, J)); todo.push([I, J]); } } }
  return (x: number, z: number) => { const i = Math.round(x / C), j = Math.round(z / C); return open(i, j) && !inside.has(key(i, j)); };
};

describe('every ledge under a low ceiling, attacked with every GEAR', () => {
  const TRIES = 12;
  for (const map of MAPS) it(map.name, () => {
    const r = rng(9), space = new Space(map.solids, map.ground), out = outside(map), room = (s: Entry) => space.solids.reduce((m, c) => (c !== s && c.bottom > s.h && Math.abs(c.x - s.x) < (c.w + s.w) / 2 && Math.abs(c.z - s.z) < (c.d + s.d) / 2 ? Math.min(m, c.bottom) : m), 99) - s.h;
    const ledges = space.solids.filter((s) => !s.soft && s.kind !== 'ceiling' && s.kind !== 'leg' && s.h > 0.5 && room(s) < MOVE.height + 0.1 && room(s) > 0.01); let tried = 0;
    for (const s of ledges) for (const gear of [null, ...GEARS.map((g) => g.id)]) for (let k = 0; k < TRIES; k++) {
      const m = new Match(map, r, open), p = m.add('a', 0, false, kitOf(k % 2 ? [S769, PISTOL] : undefined, 'mine', [], gear ?? 'stim')), a0 = r() * 6.28, far = 0.8 + r() * 2, x = s.x + Math.cos(a0) * (s.w / 2 + far), z = s.z + Math.sin(a0) * (s.d / 2 + far); if (space.blocked(x, 0, z, MOVE.height) || out(x, z) || Math.abs(x) > map.halfX - 0.4 || Math.abs(z) > map.halfZ - 0.4) continue; tried++;
      Object.assign(p, { x, y: Math.max(0, space.floor(x, 0, z)), z, protection: 0 }); p.spare = p.spare.map(() => 99); if (gear) p.active = 14; if (gear === 'snapback') { p.anchor = { x, y: p.y, z }; p.trail = [{ ...p.anchor }]; }
      for (let i = 0; i < 150; i++) {
        const a = Math.atan2(-(s.x + (r() - 0.5) * 0.3 - p.x), -(s.z + (r() - 0.5) * 0.3 - p.z)), was = { x: p.x, z: p.z, reel: !!p.reel }; if (!gear && k % 3 === 0 && i === 40) Object.assign(p, { shove: 1.5, shoveX: -Math.sin(a), shoveZ: -Math.cos(a), shoveY: p.y + 1.1, mantle: null, cling: null, slide: 0 });
        m.step(new Map([[p.id, { ...idle(a, gear === 'kickback' ? -1.3 : 0), forward: 1, sprint: true, jump: i % 20 < 10, crouch: i > 10 && r() < 0.05, fire: gear === 'kickback' && i > 10 && i % 3 === 0, gear: gear === 'snapback' && i === 120 }]])); m.events = [];
        if (!p.alive) break; // over the edge
        const where = `${gear} at ${s.kind} ${s.x},${s.z}: ${was.x.toFixed(2)},${was.z.toFixed(2)} to ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`; if (!p.reel && !was.reel) expect(Math.hypot(p.x - was.x, p.z - was.z), where).toBeLessThan(0.7); expect(out(p.x, p.z), where).toBe(false); expect(p.y + p.eye, where).toBeLessThan(space.roof(p.x, p.y + 0.3, p.z, 0.2, true) - 0.1);
        if (p.grounded) expect(space.roof(p.x, p.y + 0.02, p.z, 0.1) - p.y, where).toBeGreaterThan(MOVE.crouchHeight - 0.01);
      }
    }
    expect(tried, map.name).toBeGreaterThan(ledges.length * 20 * (TRIES / 12) - 1);
  }, 600000);
});

describe('nobody is ever moved further than they could go', () => {
  for (const map of MAPS) it(map.name, () => {
    const r = rng(77), m = new Match(map, r, open), ps = GEARS.map((g) => m.add(g.id, 0, false, kitOf(undefined, 'flash', ['carbon'], g.id))), yaw = ps.map(() => r() * 6.28), was = ps.map((p: Player) => ({ x: p.x, z: p.z, reel: false, deaths: 0 }));
    for (let i = 0; i < 60 * 240; i++) {
      const c = new Map<number, Command>(); ps.forEach((p, k) => { if (r() < 0.03) yaw[k] += (r() - 0.5) * 3; if (Math.hypot(p.vx, p.vz) < 1 && r() < 0.1) yaw[k] = r() * 6.28; c.set(p.id, { ...idle(yaw[k], 0), forward: 1, sprint: true, jump: r() < 0.03, crouch: r() < 0.03, fire: r() < 0.03, gear: r() < 0.002 }); }); m.step(c); m.events = [];
      ps.forEach((p, k) => { const w = was[k], far = Math.hypot(p.x - w.x, p.z - w.z); if (!p.reel && !w.reel && p.deaths === w.deaths && p.alive) expect(far, `${p.name} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(0.7); if (p.alive) was[k] = { x: p.x, z: p.z, reel: !!p.reel, deaths: p.deaths }; });
    }
  }, 60000);
});
