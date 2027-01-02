import { describe, expect, it } from 'vitest';
import { SALES, backAt, discount, left, priceAt, saleAt } from '../src/sim/sale';
import { TOKENS, tokens, canOpen } from '../src/sim/cases';
import { blank, clean, merge, pack, unpack, type Save } from '../src/sim/levels';

const S = SALES[0], during = S.from + 1000, later = S.to + 1000;
/** open one the way the game does */
const open = (s: Save, dev: string, dup: boolean, now: number): Save => ({ ...s, cases: { ...s.cases, [dev]: (s.cases[dev] ?? 0) + 1 }, dupes: dup ? { ...s.dupes, [dev]: (s.dupes[dev] ?? 0) + 1 } : s.dupes, gifts: discount(s, dev, dup, now) });

describe('the sale', () => {
  it('runs January 2 to the end of January 4, Eastern time', () => { const at = (t: number) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York' }); expect(at(S.from)).toContain('1/2/2027'); expect(at(S.to - 1)).toContain('1/4/2027'); expect(at(S.to)).toContain('1/5/2027'); expect(saleAt(S.from - 1)).toBeNull(); expect(saleAt(S.to)).toBeNull(); expect(saleAt(during)).toBe(S); });
  it('half price while it is on, full price either side', () => { expect(priceAt(during)).toBe(250); expect(backAt(during)).toBe(125); for (const t of [S.from - 1, S.to]) { expect(priceAt(t)).toBe(TOKENS.price); expect(backAt(t)).toBe(TOKENS.back); } });
  it('a case costs 250, a repeat costs 125, and never nothing', () => { let s = blank(); s = open(s, 'dev-one', false, during); expect(tokens(s)).toBe(2250); s = open(s, 'dev-one', true, during); expect(tokens(s)).toBe(2125); });
  it('what was saved stays saved after it ends, and the next one is full price', () => { let s = blank(); for (let i = 0; i < 4; i++) s = open(s, 'dev-one', false, during); expect(tokens(s)).toBe(1500); s = open(s, 'dev-one', false, later); expect(tokens(s)).toBe(1000); s = open(s, 'dev-one', true, later); expect(tokens(s)).toBe(750); });
  it('250 tokens is enough for one', () => { let s = blank(); for (let i = 0; i < 9; i++) s = open(s, 'dev-one', false, during); expect(tokens(s)).toBe(250); expect(canOpen(s, priceAt(during))).toBe(true); expect(canOpen(s, priceAt(later))).toBe(false); });
  it('survives being saved, tidied and read back', () => { const s = open(open(blank(), 'dev-one', false, during), 'dev-one', true, during); expect(tokens(unpack(pack(s))!.save)).toBe(tokens(s)); expect(tokens(clean(JSON.parse(JSON.stringify(s))))).toBe(tokens(s)); });
  it('two devices opening while apart add up, and merging twice changes nothing', () => { const a = open(open(blank(), 'dev-one', false, during), 'dev-one', false, during), b = open(blank(), 'dev-two', true, during), m = merge(a, b); expect(tokens(m)).toBe(2500 - 500 - 125); expect(tokens(merge(m, a))).toBe(tokens(m)); expect(tokens(merge(b, a))).toBe(tokens(m)); });
  it('says how long is left', () => { expect(left(2 * 864e5 + 21 * 36e5)).toBe('2d 21h'); expect(left(36e5 + 6e4)).toBe('1h 1m'); expect(left(1000)).toBe('1m'); });
});
