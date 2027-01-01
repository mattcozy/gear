import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import samples from './saves.json';
import { MAPS } from '../src/sim/maps';
import { PICS } from '../src/ui/pics';
import { GIFTS, ITEMS, MELEE, NAMES, SCENES, SKINS, giftText, TIERS, TOKENS, canOpen, dress, missing, nameOf, odds, roll, tokens, worn } from '../src/sim/cases';
import { blank, clean, merge, owns, pack, unpack, type Save } from '../src/sim/levels';
import { DROPS, isCamo, camoName } from '../src/sim/weapons';
import { DRAWN } from '../src/client/tint';
import { PAINTS } from '../src/net/wire';

const at = (p: number, more: Partial<Save> = {}): Save => ({ ...blank(), by: { dev00001: { p, g: {} } }, ...more });

describe('GEAR Cases', () => {
  it('holds 48 operator skins, 30 camos and 27 name colours, every one with a rarity', () => {
    expect(ITEMS.filter((i) => i.kind === 'skin')).toHaveLength(48); expect(Object.values(SKINS).every((l) => l.length === 8)).toBe(true); expect(ITEMS.filter((i) => i.kind === 'skin' && i.n! > 5).every((i) => i.tier === 4 && !!i.about)).toBe(true); expect(ITEMS.filter((i) => i.kind === 'melee').every((i) => i.tier === 4)).toBe(true);
    expect(DROPS).toHaveLength(30); expect(NAMES).toHaveLength(27); expect(TIERS.map((_, t) => NAMES.filter((n) => n[3] === t).length)).toEqual([7, 6, 5, 5, 4]); expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) expect(TIERS[i.tier]).toBeDefined(); for (const t of TIERS.keys()) expect(ITEMS.some((i) => i.kind === 'camo' && i.tier === t) && ITEMS.some((i) => i.kind === 'name' && i.tier === t) && ITEMS.some((i) => i.kind === 'skin' && i.tier === t)).toBe(true);
    for (const [c] of DROPS) { expect(isCamo(c)).toBe(true); expect(PAINTS).toContain(c); expect(camoName(c)).not.toBe(c); expect(c).not.toContain('-'); }
  });
  it('holds six rare melee weapons and a rare menu background for every map', () => {
    expect(MELEE).toHaveLength(6); expect(SCENES.map(([k]) => k)).toEqual(MAPS.map((m) => m.id)); expect(SCENES.map(([k]) => k)).toContain('op55'); for (const [k] of SCENES) expect(PICS[k], k).toBeTruthy(); for (const i of ITEMS.filter((x) => x.kind === 'melee' || x.kind === 'scene')) expect(i.tier).toBeGreaterThanOrEqual(3);
    const u = unpack(samples['4'])!.save; expect(u.got).toContain('melee:katana'); expect(clean({ ...u, v: 4, got: ['scene:rise', 'melee:mace'] }).got).toEqual(['melee:mace', 'scene:rise']);
  });
  it('starts everyone at 2,500 tokens, then earns them by playing: about a case every two matches', () => {
    expect(tokens(blank())).toBe(2500); expect(tokens(at(4990))).toBe(2500 + 499); expect(canOpen(blank())).toBe(true);
    const average = 2630; expect(TOKENS.price * TOKENS.points / average).toBeGreaterThan(1.5); expect(TOKENS.price * TOKENS.points / average).toBeLessThan(2.5);
  });
  it('resets old saves to 2,500: earlier points and cases count for levels, not tokens, and what was won stays', () => {
    const old = { v: 2, seq: 3, by: { phone001: { p: 380000, g: {} }, laptop01: { p: 9000, g: {} } }, prestige: 0, picks: [], kept: [], cases: { phone001: 12 }, got: ['camo:ember', 'skin:vesper-2'] };
    const s = clean(old); expect(tokens(s)).toBe(2500); expect(s.got).toEqual(old.got); expect(clean(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const up = unpack(samples['2'])!; expect(tokens(up.save)).toBe(2500);
    const played = { ...s, by: { ...s.by, phone001: { p: 385000, g: {} } }, cases: { phone001: 13 } }; expect(tokens(played)).toBe(2500 + 500 - 500);
    // a copy that hadn't caught up (the backup, say) can't hand the old points back
    const stale = clean({ ...old, by: { phone001: { p: 100000, g: {} } }, cases: {} }); expect(tokens(merge(played, stale))).toBe(2500);
  });
  it('can give duplicates, at the odds it shows', () => {
    const s = at(1e8, { got: ITEMS.map((i) => i.id) }), count = [0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) count[roll(s, (i + 0.5) / 20000, 0.3).tier]++; odds(s).forEach((p, i) => expect(count[i] / 20000).toBeCloseTo(p, 2));
    expect(canOpen(s)).toBe(true); expect(roll(s, 0.999999, 0.999).tier).toBe(4); expect(roll(s, 0, 0).tier).toBe(0); expect(odds(s).map((p) => Math.round(p * 100))).toEqual([50, 27, 14, 7, 2]);
    const seen = new Set<string>(); for (let i = 0; i < 20000; i++) seen.add(roll(s, Math.random(), Math.random()).id); expect(seen.size).toBe(ITEMS.length); expect(missing(blank())).toHaveLength(ITEMS.length);
  });
  it('keeps every case and drop when two devices merge, and spends tokens only once', () => {
    const a = at(20000, { cases: { phone001: 2 }, got: ['camo:ember', 'name:amber'] }), b = { ...at(0), by: { laptop01: { p: 5000, g: {} } }, cases: { laptop01: 1 }, got: ['skin:wren-2'] }, m = merge(a, b);
    expect(m.got).toEqual(['camo:ember', 'name:amber', 'skin:wren-2']); expect(m.cases).toEqual({ laptop01: 1, phone001: 2 }); expect(tokens(m)).toBe(2500 + 2500 - 1500); expect(merge(m, m)).toEqual(m); expect(merge(b, a)).toEqual(m);
    expect(owns(m, 'amx27', 'ember')).toBe(true); expect(owns(m, 'amx27', 'carbon')).toBe(false);
    expect(clean({ ...JSON.parse(JSON.stringify(m)), v: 3 }).got).toEqual(m.got); expect(clean({ ...m, v: 3, got: ['camo:ember', 'bad thing', 7], cases: { phone001: -3, 'x!': 2 } }).got).toEqual(['camo:ember']);
  });
  it('reads every older save', () => { const r = unpack(samples['1'])!; expect(r.save.cases).toEqual({}); expect(r.save.got).toEqual([]); expect(tokens(r.save)).toBe(2500); const two = unpack(samples['2'])!; expect(two.save.got).toEqual(['camo:ember', 'skin:vesper-1']); expect(unpack(pack(two.save))!.save).toEqual(two.save); const three = unpack(samples['3'])!.save; expect(three.since).toEqual({ '0123456789abcdef': { p: 61200, c: 2 }, 'r-0123456789abcdef': { p: 4100, c: 0 } }); expect(three.dupes).toEqual({ '0123456789abcdef': 1 }); expect(tokens(three)).toBe(2500 + 250); });
  it('hands back 250 tokens for a duplicate, kept per device like everything else', () => { const s = { ...blank(), cases: { phone001: 3 }, dupes: { phone001: 2 } }; expect(tokens(s)).toBe(2500 - 1500 + 500); expect(tokens(merge(s, { ...blank(), cases: { laptop01: 1 }, dupes: { laptop01: 1 } }))).toBe(2500 - 2000 + 750); expect(clean({ ...s, v: 3 }).dupes).toEqual({ phone001: 2 }); expect(clean({ ...s, v: 2 }).dupes).toEqual({}); });
  it('adds a gift code’s tokens once, and keeps them through merges', () => {
    const g = unpack(samples['5'])!.save; expect(g.gifts).toEqual({ '0a1b2c3d4e5f': 5000 }); expect(tokens(g)).toBe(2500 + 250 - 500 + 5000); expect(merge(g, g).gifts).toEqual(g.gifts); expect(tokens(merge(g, blank()))).toBe(tokens(g));
    expect(clean({ ...g, v: 5, gifts: { 'nothex!': 99, '0a1b2c3d4e5f': 5000 } }).gifts).toEqual({ '0a1b2c3d4e5f': 5000 }); expect(giftText(' test-ab cd ')).toBe('TESTABCD'); for (const [k, n] of Object.entries(GIFTS)) { expect(k).toMatch(/^[a-f0-9]{64}$/); expect(n).toBeGreaterThan(0); }
  });
  it('keeps every gift code apart in a save, and the test code and the five case codes are worth 10 cases each', () => {
    const keys = Object.keys(GIFTS).map((k) => k.slice(0, 12)); expect(new Set(keys).size).toBe(keys.length); for (const k of keys) expect(k.startsWith('ffffffff')).toBe(false);
    const ten = Object.values(GIFTS).filter((n) => n === 10 * TOKENS.price); expect(ten).toHaveLength(6); expect(10 * TOKENS.price).toBeLessThanOrEqual(1e6);
    const s = { ...blank(), gifts: Object.fromEntries(Object.keys(GIFTS).filter((k) => GIFTS[k] === 10 * TOKENS.price).slice(0, 2).map((k) => [k.slice(0, 12), GIFTS[k]])) }; expect(tokens(s)).toBe(2500 + 20 * TOKENS.price); expect(clean(JSON.parse(JSON.stringify(s))).gifts).toEqual(s.gifts); expect(tokens(merge(s, s))).toBe(tokens(s));
  });
  it('sends what you wear with your operator, and ignores anything odd', () => {
    expect(dress('vesper', 3, 'amber')).toBe('vesper.3.amber'); expect(dress('wren', 0, '')).toBe('wren'); expect(dress('static', 0, 'prism')).toBe('static..prism');
    expect(worn('vesper.3.amber')).toEqual({ op: 'vesper', skin: 3, name: 'amber' }); expect(worn('cinder')).toEqual({ op: 'cinder', skin: 0, name: '' }); expect(worn('bulwark.99.<b>')).toEqual({ op: 'bulwark', skin: 0, name: '' }); expect(worn('wren.8')).toEqual({ op: 'wren', skin: 8, name: '' }); expect(worn('wren.9').skin).toBe(0); expect(worn(undefined).skin).toBe(0);
    for (const [k] of NAMES) { expect(dress('undertow', 8, k).length, k).toBeLessThanOrEqual(20); expect(worn(dress('undertow', 8, k)).name).toBe(k); } expect(worn('wren.2.notyet').name).toBe('');
  });
  it('keeps every name colour there has ever been, and draws each one that is more than one colour', () => {
    for (const k of ['slate', 'sand', 'moss', 'brick', 'ice', 'amber', 'rose', 'volt', 'arc', 'violet', 'crimson', 'prism']) expect(nameOf(k), k).toBeTruthy(); expect(new Set(NAMES.map((n) => n[2])).size).toBeGreaterThan(25);
    const css = readFileSync('src/client/style.css', 'utf8'); for (const k of DRAWN) { expect(nameOf(k), k).toBeTruthy(); expect(css).toContain(`.nc-${k} {`); }
  });
});
