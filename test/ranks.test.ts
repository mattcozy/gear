import { describe, expect, it } from 'vitest';
import { PRESTIGES, RANKS, badge, prestigeIcon, rankIcon } from '../src/ui/ranks';

const upTo = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const LEVELS = upTo(1, 30), TIMES = upTo(0, 10);
const bare = (s: string) => s.replace(/rk\d+/g, 'rk');
const sound = (s: string) => {
  expect(s).toMatch(/^<svg [^>]*viewBox="[^"]+"[^>]*>.*<\/svg>$/);
  expect(s).not.toMatch(/NaN|undefined|Infinity|d=""/);
  const open: string[] = [];
  for (const [, end, tag, self] of s.matchAll(/<(\/?)(\w+)[^>]*?(\/?)>/g)) if (end) expect(open.pop()).toBe(tag); else if (!self) open.push(tag);
  expect(open).toEqual([]);
  for (const [, u] of s.matchAll(/url\(#(\w+)\)/g)) expect(s).toContain(`id="${u}"`);
};

describe('rank and prestige icons', () => {
  it('names every rank and prestige once', () => { expect(new Set(RANKS).size).toBe(30); expect(new Set(PRESTIGES).size).toBe(10); });
  it('draws a different, sound picture for every level, prestige and pair', () => {
    const all = [...LEVELS.map(rankIcon), ...TIMES.map(prestigeIcon), ...TIMES.slice(1).flatMap((p) => LEVELS.map((l) => badge(p, l)))];
    all.forEach(sound);
    expect(new Set(all.map(bare)).size).toBe(30 + 11 + 300);
    expect(bare(badge(0, 7))).toBe(bare(rankIcon(7)));
  });
  it('never repeats a gradient id', () => { const ids = [rankIcon(4), rankIcon(4), badge(3, 14)].flatMap((s) => [...s.matchAll(/ id="(\w+)"/g)].map((m) => m[1])); expect(ids.length).toBe(4); expect(new Set(ids).size).toBe(4); });
  it('holds at the ends', () => { expect(bare(rankIcon(99))).toBe(bare(rankIcon(30))); expect(bare(rankIcon(0))).toBe(bare(rankIcon(1))); expect(bare(prestigeIcon(99))).toBe(bare(prestigeIcon(10))); });
});
