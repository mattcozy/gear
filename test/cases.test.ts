import { describe, expect, it } from 'vitest';
import samples from './saves.json';
import { ITEMS, NAMES, SKINS, TIERS, TOKENS, canOpen, dress, missing, odds, roll, tokens, worn } from '../src/sim/cases';
import { CLIMB, blank, clean, merge, owns, pack, unpack, type Save } from '../src/sim/levels';
import { DROPS, isCamo, camoName } from '../src/sim/weapons';
import { PAINTS } from '../src/net/wire';

const at = (p: number, more: Partial<Save> = {}): Save => ({ ...blank(), by: { dev00001: { p, g: {} } }, ...more });

describe('GEAR Cases', () => {
  it('holds 30 operator skins, 30 camos and 12 name colours, every one with a rarity', () => {
    expect(ITEMS.filter((i) => i.kind === 'skin')).toHaveLength(30); expect(Object.values(SKINS).every((l) => l.length === 5)).toBe(true);
    expect(DROPS).toHaveLength(30); expect(NAMES).toHaveLength(12); expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) expect(TIERS[i.tier]).toBeDefined(); for (const t of TIERS.keys()) expect(ITEMS.some((i) => i.kind === 'camo' && i.tier === t) && ITEMS.some((i) => i.kind === 'name' && i.tier === t) && ITEMS.some((i) => i.kind === 'skin' && i.tier === t)).toBe(true);
    for (const [c] of DROPS) { expect(isCamo(c)).toBe(true); expect(PAINTS).toContain(c); expect(camoName(c)).not.toBe(c); expect(c).not.toContain('-'); }
  });
  it('earns tokens by playing: about a case every two matches', () => {
    expect(tokens(at(0))).toBe(0); expect(canOpen(at(4990))).toBe(false); expect(canOpen(at(5000))).toBe(true);
    const average = 2630; expect(TOKENS.price * TOKENS.points / average).toBeGreaterThan(1.5); expect(TOKENS.price * TOKENS.points / average).toBeLessThan(2.5);
    expect(tokens(at(CLIMB))).toBe(Math.floor(CLIMB / 10));
  });
  it('never gives a repeat, and runs out only when everything is owned', () => {
    let s = at(1e8); const seen = new Set<string>(); let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    while (canOpen(s)) { const it = roll(s, rnd(), rnd())!; expect(seen.has(it.id)).toBe(false); seen.add(it.id); s = { ...s, cases: { dev00001: (s.cases.dev00001 ?? 0) + 1 }, got: [...s.got, it.id].sort() }; }
    expect(seen.size).toBe(ITEMS.length); expect(missing(s)).toHaveLength(0); expect(roll(s, 0.5, 0.5)).toBeNull();
  });
  it('lands on rarities about as often as it says', () => {
    const s = at(1e8), count = [0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) count[roll(s, (i + 0.5) / 20000, 0.3)!.tier]++; odds(s).forEach((p, i) => expect(count[i] / 20000).toBeCloseTo(p, 2));
    expect(roll(s, 0.999999, 0.999)!.tier).toBe(4); expect(roll(s, 0, 0)!.tier).toBe(0);
  });
  it('keeps every case and drop when two devices merge, and spends tokens only once', () => {
    const a = at(20000, { cases: { phone001: 2 }, got: ['camo:ember', 'name:amber'] }), b = { ...at(0), by: { laptop01: { p: 5000, g: {} } }, cases: { laptop01: 1 }, got: ['skin:wren-2'] }, m = merge(a, b);
    expect(m.got).toEqual(['camo:ember', 'name:amber', 'skin:wren-2']); expect(m.cases).toEqual({ laptop01: 1, phone001: 2 }); expect(tokens(m)).toBe(2500 - 1500); expect(merge(m, m)).toEqual(m); expect(merge(b, a)).toEqual(m);
    expect(owns(m, 'amx27', 'ember')).toBe(true); expect(owns(m, 'amx27', 'carbon')).toBe(false);
    expect(clean(JSON.parse(JSON.stringify(m))).got).toEqual(m.got); expect(clean({ ...m, got: ['camo:ember', 'bad thing', 7], cases: { phone001: -3, 'x!': 2 } }).got).toEqual(['camo:ember']);
  });
  it('reads every older save with nothing opened yet', () => { const r = unpack(samples['1'])!; expect(r.save.cases).toEqual({}); expect(r.save.got).toEqual([]); const two = unpack(samples['2'])!; expect(two.save.got).toEqual(['camo:ember', 'skin:vesper-1']); expect(unpack(pack(two.save))!.save).toEqual(two.save); });
  it('sends what you wear with your operator, and ignores anything odd', () => {
    expect(dress('vesper', 3, 'amber')).toBe('vesper.3.amber'); expect(dress('wren', 0, '')).toBe('wren'); expect(dress('static', 0, 'prism')).toBe('static..prism');
    expect(worn('vesper.3.amber')).toEqual({ op: 'vesper', skin: 3, name: 'amber' }); expect(worn('cinder')).toEqual({ op: 'cinder', skin: 0, name: '' }); expect(worn('bulwark.99.<b>')).toEqual({ op: 'bulwark', skin: 0, name: '' }); expect(worn(undefined).skin).toBe(0);
    expect('undertow.5.crimson'.length).toBeLessThanOrEqual(20);
  });
});
