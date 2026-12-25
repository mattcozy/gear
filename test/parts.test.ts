import { describe, expect, it } from 'vitest';
import { MOST, PARTS, cleanParts, partsFor, withParts } from '../src/sim/parts';
import { KINDS, PRIMARIES, SECONDARIES, WEAPONS } from '../src/sim/weapons';

describe('attachments', () => {
  it('every gun belongs to one kind and takes at least two attachments', () => { for (const w of PRIMARIES) expect(KINDS.filter(([k]) => k === w.category)).toHaveLength(1); for (const w of [...PRIMARIES, ...SECONDARIES]) expect(partsFor(w).length, w.id).toBeGreaterThan(1); });
  it('every attachment fits something, and changes the gun it is on without touching the original', () => { for (const p of PARTS) { const w = [...PRIMARIES, ...SECONDARIES].find((x) => partsFor(x).includes(p))!; expect(w, p.id).toBeTruthy(); const was = JSON.stringify(w), g = withParts(w, [p.id]); expect(g.parts).toEqual([p.id]); expect(JSON.stringify(w)).toBe(was); for (const v of Object.values(g)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true); } });
  it('keeps one to a place, three at most, and drops what does not fit', () => { const m4 = WEAPONS.m4; expect(cleanParts(m4, ['dot', 'lens', 'silencer', 'barrel', 'mag', 'gyro'])).toEqual(['dot', 'silencer', 'mag']); expect(cleanParts(m4, ['choke', 'nonsense', null])).toEqual([]); expect(cleanParts(m4, 'dot')).toEqual([]); expect(cleanParts(m4, PARTS.map((p) => p.id)).length).toBeLessThanOrEqual(MOST); });
  it('gives back the same gun for the same attachments in any order', () => { expect(withParts(WEAPONS.m4, ['mag', 'dot'])).toBe(withParts(WEAPONS.m4, ['dot', 'mag'])); expect(withParts(WEAPONS.m4, [])).toBe(WEAPONS.m4); });
});
