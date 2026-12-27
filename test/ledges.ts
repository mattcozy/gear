import { describe, expect, it } from 'vitest';
import { MOVE } from '../src/sim/tuning';
import { idle } from '../src/sim/player';
import { GEARS, kitOf } from '../src/sim/kit';
import { MAPS, type GameMap } from '../src/sim/maps';
import { Space } from '../src/sim/solid';
import { PISTOL, S769 } from '../src/sim/weapons';
import { Match, PRACTICE } from '../src/sim/match';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
type Entry = Space['solids'][number];
const open = { ...PRACTICE, mode: 'tdm' as const, limit: 1e9, seconds: 1e9 };

/** the parts of a map you can get to: open cells joined to a spawn. Anything open but not joined is outside. */
export const outside = (map: GameMap) => {
  const space = new Space(map.solids, map.ground), C = 0.25, W = Math.floor(map.halfX / C), H = Math.floor(map.halfZ / C), key = (i: number, j: number) => i * 1000 + j, levels = [...new Set([0, ...map.spawns.map((s) => s.y)])], open = (i: number, j: number) => levels.some((l) => [[0.5, 1], [1.75, 0.6], [2.35, 0.2]].some(([y, h]) => !space.blocked(i * C, l + y, j * C, h, 0, 0.12))), inside = new Set<number>(), todo = map.spawns.map((s) => [Math.round(s.x / C), Math.round(s.z / C)]); todo.forEach(([i, j]) => inside.add(key(i, j)));
  while (todo.length) { const [i, j] = todo.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (Math.abs(I) <= W && Math.abs(J) <= H && !inside.has(key(I, J)) && open(I, J)) { inside.add(key(I, J)); todo.push([I, J]); } } }
  return (x: number, z: number) => { const i = Math.round(x / C), j = Math.round(z / C); return open(i, j) && !inside.has(key(i, j)); };
};

/** `part` of 4, so the maps are tried side by side: it is by far the slowest check */
export const ledges = (part: number) => describe('every ledge under a low ceiling, attacked with every GEAR', () => {
  const TRIES = 12;
  for (const map of MAPS.filter((_, i) => i % 4 === part)) it(map.name, () => {
    const r = rng(9), space = new Space(map.solids, map.ground), out = outside(map), room = (s: Entry) => space.solids.reduce((m, c) => (c !== s && c.bottom > s.h && Math.abs(c.x - s.x) < (c.w + s.w) / 2 && Math.abs(c.z - s.z) < (c.d + s.d) / 2 ? Math.min(m, c.bottom) : m), 99) - s.h;
    const ledges = space.solids.filter((s) => !s.soft && s.kind !== 'ceiling' && s.kind !== 'leg' && s.h > 0.5 && room(s) < MOVE.height + 0.1 && room(s) > 0.01); let tried = 0;
    for (const s of ledges) for (const gear of [null, ...GEARS.map((g) => g.id)]) { /* one match for all the tries: building one takes longer than the try does */ const m = new Match(map, r, open); for (let k = 0; k < TRIES; k++) {
      m.players.length = 0; m.doubles.length = m.foams.length = m.cans.length = 0; const p = m.add('a', 0, false, kitOf(k % 2 ? [S769, PISTOL] : undefined, 'mine', [], gear ?? 'stim')), a0 = r() * 6.28, far = 0.8 + r() * 2, x = s.x + Math.cos(a0) * (s.w / 2 + far), z = s.z + Math.sin(a0) * (s.d / 2 + far); if (space.blocked(x, 0, z, MOVE.height) || out(x, z) || Math.abs(x) > map.halfX - 0.4 || Math.abs(z) > map.halfZ - 0.4) continue; tried++;
      Object.assign(p, { x, y: Math.max(0, space.floor(x, 0, z)), z, protection: 0 }); p.spare = p.spare.map(() => 99); if (gear) p.active = 14; if (gear === 'winch') p.hooks = 3; if (gear === 'snapback') { p.anchor = { x, y: p.y, z }; p.trail = [{ ...p.anchor }]; }
      for (let i = 0; i < 150; i++) {
        const a = Math.atan2(-(s.x + (r() - 0.5) * 0.3 - p.x), -(s.z + (r() - 0.5) * 0.3 - p.z)), was = { x: p.x, z: p.z, reel: !!p.reel }; if (!gear && k % 3 === 0 && i === 40) Object.assign(p, { shove: 1.5, shoveX: -Math.sin(a), shoveZ: -Math.cos(a), shoveY: p.y + 1.1, mantle: null, cling: null, slide: 0 });
        m.step(new Map([[p.id, { ...idle(a, gear === 'kickback' ? -1.3 : 0), forward: 1, sprint: true, jump: i % 20 < 10, crouch: i > 10 && r() < 0.05, fire: gear === 'kickback' && i > 10 && i % 3 === 0, gear: (gear === 'snapback' && i === 120) || (gear === 'winch' && i % 40 === 5) }]])); m.events = [];
        if (!p.alive) break; // over the edge
        // said only when something is wrong: building this and four checks a step took longer than the game did
        const far_ = Math.hypot(p.x - was.x, p.z - was.z), roof = space.roof(p.x, p.y + 0.3, p.z, 0.2, true) - 0.1; if ((p.reel || was.reel || far_ < 0.7) && !out(p.x, p.z) && p.y + p.eye < roof && (!p.grounded || space.roof(p.x, p.y + 0.02, p.z, 0.1) - p.y > MOVE.crouchHeight - 0.01)) continue;
        const where = `${gear} at ${s.kind} ${s.x},${s.z}: ${was.x.toFixed(2)},${was.z.toFixed(2)} to ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`; if (!p.reel && !was.reel) expect(Math.hypot(p.x - was.x, p.z - was.z), where).toBeLessThan(0.7); expect(out(p.x, p.z), where).toBe(false); expect(p.y + p.eye, where).toBeLessThan(space.roof(p.x, p.y + 0.3, p.z, 0.2, true) - 0.1);
        if (p.grounded) expect(space.roof(p.x, p.y + 0.02, p.z, 0.1) - p.y, where).toBeGreaterThan(MOVE.crouchHeight - 0.01);
      }
    } }
    expect(tried, map.name).toBeGreaterThan(ledges.length * 20 * (TRIES / 12) - 1);
  }, 1500000);
});
