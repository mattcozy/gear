import { describe, expect, it } from 'vitest';
import { WEAPONS, damageAt, type Weapon } from '../src/sim/weapons';
import { partsFor, withParts } from '../src/sim/parts';
import { HEALTH } from '../src/sim/tuning';

const hits = (w: Weapon, d: number, head = false) => Math.ceil((HEALTH.max - 0.01) / (damageAt(w, d, head) * (w.pellets ?? 1)));
const NEAR: Record<string, [number, number]> = { 'Assault rifle': [3, 4], SMG: [4, 4], LMG: [3, 4], Shotgun: [1, 1], Sniper: [1, 2], Pistol: [2, 3] }, FAR: Record<string, number> = { 'Assault rifle': 5, SMG: 6, LMG: 4, Shotgun: 99, Sniper: 2, Pistol: 5 };
describe('hits to kill', () => {
  const guns = Object.values(WEAPONS).filter((w) => !w.blast);
  it('every gun, near and far', () => { for (const w of guns) { const [a, b] = NEAR[w.category]; expect(hits(w, 5), w.name).toBeGreaterThanOrEqual(a); /* one pull of the 22 Arma is two shells */ expect(hits(w, 5), w.name).toBeLessThanOrEqual(w.repeat && b === 1 ? w.repeat.rounds : b); expect(hits(w, 150), w.name + ' far').toBeLessThanOrEqual(FAR[w.category]); expect(hits(w, 5, true), w.name + ' head').toBeLessThanOrEqual(hits(w, 5)); } });
  it('no attachment takes a gun below the hits it should need, or adds one up close', () => { for (const w of guns) for (const p of partsFor(w)) { const g = withParts(w, [p.id]); if (p.id === 'dual') { expect(hits(g, 5)).toBe(6); continue; } expect(hits(g, 5), `${w.name} ${p.name}`).toBe(hits(w, 5)); expect(hits(g, 150)).toBe(hits(w, 150)); } });
  it('nothing full-auto kills quicker than 170 ms on the body', () => { for (const w of guns) if (w.auto && !w.ramp) expect((hits(w, 5) - 1) * w.interval, w.name).toBeGreaterThan(0.17); });
});
