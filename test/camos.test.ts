import { describe, expect, it } from 'vitest';
import { allKills, arrives, blank, canPick, clean, killsFor, marksOwned, owns, pack, picksLeft, unpack, type Save } from '../src/sim/levels';
import { CAMOS, FINISHES, MARKS, PATTERNS, PRIMARIES, RARES, SECONDARIES, WEAPONS, camoName, isCamo, isEarned, type Camo } from '../src/sim/weapons';
import { GUNS, PAINTS } from '../src/net/wire';
import { kitOf } from '../src/sim/kit';
import { plain, readKit } from '../src/net/people';
import { withCamo, PISTOL } from '../src/sim/weapons';

const kills = (g: Record<string, number>, more: Partial<Save> = {}): Save => ({ ...blank(), by: { dev00001: { p: 0, g } }, ...more });
describe('camos earned by kills', () => {
  it('there are ten for each gun and five for every gun, all named and different', () => { expect(MARKS).toHaveLength(10); expect(RARES).toHaveLength(5); const all = [...CAMOS, ...PATTERNS, ...MARKS, ...RARES]; expect(all).toHaveLength(25); expect(new Set(all.map(([c]) => c)).size).toBe(25); expect(new Set(all.map(([, n]) => n)).size).toBe(25); for (const [c, n] of [...MARKS, ...RARES]) { expect(camoName(c)).toBe(n); expect(isCamo(c)).toBe(true); expect(isEarned(c)).toBe(true); } expect(isEarned('soot')).toBe(false); });
  it('each gun earns its own, on the very kill', () => { for (const [c, , at] of MARKS) { expect(owns(kills({ m4: at - 1 }), 'm4', c)).toBe(false); expect(owns(kills({ m4: at }), 'm4', c)).toBe(true); expect(owns(kills({ m4: at }), 'kar98', c)).toBe(false); } });
  it('the rare five count every gun, on every device', () => { for (const [c, , at] of RARES) { const s = kills({ m4: at - 2, pistol: 1 }); expect(owns(s, 'kar98', c)).toBe(false); s.by.dev00002 = { p: 0, g: { strgr: 1 } }; expect(allKills(s)).toBe(at); for (const w of [...PRIMARIES, ...SECONDARIES]) expect(owns(s, w.id, c)).toBe(true); } expect(allKills(kills({ nosuchgun: 9999 }))).toBe(0); });
  it('says what is new, once each', () => { expect(marksOwned(blank())).toEqual([]); expect(marksOwned(kills({ m4: 40 }))).toEqual(['m4:scrim', 'm4:primer']); expect(marksOwned(kills({ m4: 19, ripper: 250 })).filter((k) => k.startsWith('*'))).toEqual(['*:capillary']); });
  it('costs no picks, takes no picks and changes nothing about the old ones', () => { const s = kills({ m4: 9999 }); for (const [c] of [...MARKS, ...RARES]) { expect(arrives(c)).toBeNull(); expect(canPick({ ...s, by: { a: { p: 1e6, g: {} } } }, 'm4', c)).toBe(false); } for (const [c] of [...CAMOS, ...PATTERNS]) { expect(killsFor(c)).toBeNull(); if (c !== WEAPONS.m4.camo) expect(owns(s, 'm4', c)).toBe(false); } expect(picksLeft(s, 'pick')).toBe(0); });
  it('needs nothing new in the save', () => { const s = kills({ m4: 70 }); expect(owns(unpack(pack(s))!.save, 'm4', 'splinter')).toBe(true); expect(Object.keys(clean(s)).sort()).toEqual(Object.keys(blank()).sort()); });
});
describe('camos seen by others', () => {
  it('old camos keep their number on the line, and every camo has one', () => { expect(PAINTS.slice(0, 20)).toEqual([...CAMOS.map(([c]) => c), ...PATTERNS.flatMap(([p]) => FINISHES.map(([f]) => p + f))]); expect(PAINTS.slice(20, 35)).toEqual([...MARKS, ...RARES].map(([c]) => c)); expect(PAINTS).toHaveLength(65); expect(new Set(PAINTS).size).toBe(65); });
  it('arrive with the kit, and one nobody knows becomes the gun\'s own', () => { for (const [c] of [...MARKS, ...RARES]) expect(readKit(JSON.parse(JSON.stringify(plain(kitOf([withCamo(WEAPONS.m4, c), PISTOL]))))).guns[0].camo).toBe(c); for (const id of GUNS) for (const bad of ['mothlight', '', 7, null, 'swarm-lit']) { const w = [...PRIMARIES, ...SECONDARIES].find((g) => g.id === id)!, one = SECONDARIES.includes(w); expect(readKit({ guns: one ? [['m4', 'red'], [id, bad]] : [[id, bad]] }).guns[one ? 1 : 0].camo).toBe(w.camo as Camo); } });
});
