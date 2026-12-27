import { describe, expect, it } from 'vitest';
import { CORKSCREW, EVICTION, LANDLORD, LAST_WORD, SECOND_OPINION, SLOWBURN, TALLY } from '../src/sim/arsenal';
import { kitOf } from '../src/sim/kit';
import { DOCKYARD } from '../src/sim/dockyard';
import { HEALTH, TICK } from '../src/sim/tuning';
import { Match } from '../src/sim/match';
import { idle } from '../src/sim/player';
import { partsFor } from '../src/sim/parts';
import { PISTOL, SECONDARIES, WEAPONS, damageAt, type Weapon } from '../src/sim/weapons';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const alone = (w: Weapon) => { const m = new Match(DOCKYARD, rng(3)), p = m.add('a', 0, false, w.category === 'Pistol' ? kitOf([w, PISTOL]) : kitOf([w, PISTOL])); let g = 0; while ((!p.alive || m.phase !== 'live') && g++ < 900) m.step(new Map()); for (let i = 0; i < 30; i++) m.step(new Map([[p.id, idle(p.yaw)]])); m.events = [];
  const go = (secs: number, c: object = {}) => { const at: number[] = []; for (let i = 0; i < Math.round(secs / TICK); i++) { const n = p.shotsFired; m.step(new Map([[p.id, { ...idle(p.yaw), ...c }]])); if (p.shotsFired > n) at.push(i); } return at; }; return { m, p, go }; };

describe('one more of each kind', () => {
  it('are all in the game, each with attachments it can use', () => { for (const w of [TALLY, CORKSCREW, SLOWBURN, LANDLORD, SECOND_OPINION, EVICTION, LAST_WORD]) { expect(WEAPONS[w.id]).toBe(w); expect(partsFor(w).length).toBeGreaterThan(1); } expect(SECONDARIES).toContain(LAST_WORD); });
  it('Tally: three rounds a pull, however long it is held, and all three kill', () => { const { go } = alone(TALLY), a = go(1.5, { fire: true }); expect(a.length).toBe(3); expect(a[2] - a[0]).toBeLessThan(10); go(0.1); expect(go(0.05, { fire: true }).length + go(0.3).length).toBe(3); expect(damageAt(TALLY, 15, false) * 3).toBeGreaterThan(HEALTH.max); });
  it('Slowburn: works up to speed on one pull, and starts over on the next', () => { const { go } = alone(SLOWBURN), a = go(3, { fire: true }), gap = (i: number) => a[i] - a[i - 1]; expect(gap(1)).toBeGreaterThan(7); expect((a[24] - a[18]) / 6).toBeLessThan(4.6); go(0.5); const b = go(0.6, { fire: true }); expect(b[1] - b[0]).toBeGreaterThan(7); });
  it('Landlord: goes in one at a time, and the trigger stops it', () => { const { p, go } = alone(LANDLORD); for (let i = 0; i < 4; i++) { go(0.05, { fire: true }); go(0.85); } expect(p.ammo).toBe(2); go(0.02, { reload: true }); go(LANDLORD.reload * 2 + 0.1); expect(p.ammo).toBe(4); expect(p.reload).toBeGreaterThan(0); go(0.04, { fire: true }); expect(p.reload).toBe(0); expect(p.ammo).toBe(3); go(0.9, {}); go(0.02, { reload: true }); go(4); expect(p.ammo).toBe(6); expect(p.reload).toBe(0); });
  it('Second Opinion and Last Word: two hits, or one to the head', () => { for (const w of [SECOND_OPINION, LAST_WORD]) { expect(damageAt(w, 12, false)).toBeLessThan(HEALTH.max); expect(damageAt(w, 12, false) * 2).toBeGreaterThan(HEALTH.max); expect(damageAt(w, 12, true)).toBeGreaterThan(HEALTH.max); } });
  it('Eviction: flies straight and goes off on the first thing it touches', () => { const { m, p, go } = alone(EVICTION); let best = 0, yaw = 0; for (let k = 0; k < 24; k++) { const t = m.space.ray({ x: p.x, y: p.y + 1.6, z: p.z }, { x: -Math.sin(k / 4), y: 0, z: -Math.cos(k / 4) }, 60).t; if (t > best && t < 50) { best = t; yaw = k / 4; } } expect(best).toBeGreaterThan(6); go(1, { yaw, aim: true }); go(0.05, { yaw, aim: true, fire: true }); expect(m.rounds.length).toBe(1); const y = m.rounds[0].y; let t = 0, last = y; while (m.rounds.length && t++ < 200) { last = m.rounds[0].y; go(TICK, { yaw, aim: true }); } expect(Math.abs(last - y)).toBeLessThan(best * 0.03 + 0.1); expect(t * TICK).toBeLessThan(best / 44 + 0.1); expect(m.events.some((e) => e.type === 'boom')).toBe(true); });
});
