// Limited-time prices. A sale is a start, an end and how much comes off; everything that shows or takes a price asks here.
import { TOKENS } from './cases';
import type { Save } from './levels';

export interface Sale { /** never reuse one: it is the key its discounts are kept under */ n: number; name: string; from: number; to: number; off: number }
/** midnight to midnight, Eastern time */
export const SALES: Sale[] = [{ n: 1, name: 'Half-price cases', from: Date.UTC(2027, 0, 2, 5), to: Date.UTC(2027, 0, 5, 5), off: 0.5 }];
export const saleAt = (now: number, all = SALES): Sale | null => all.find((s) => now >= s.from && now < s.to) ?? null;
export const priceAt = (now: number) => Math.round(TOKENS.price * (1 - (saleAt(now)?.off ?? 0)));
/** a duplicate hands back half of what the case cost, sale or not. Any more and a repeat would be free */
export const backAt = (now: number) => Math.round(TOKENS.back * (1 - (saleAt(now)?.off ?? 0)));

const mark = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
/** What a save records is a full price case and, beside it, what the sale gave back, one running total for each sale on each device. It sits with the gift codes, which every version of the game already knows how to keep and merge */
export const discount = (s: Save, dev: string, dup: boolean, now: number): Save['gifts'] => {
  const sale = saleAt(now); if (!sale) return s.gifts; const key = 'fe' + sale.n.toString(16).padStart(6, '0') + mark(dev), gave = TOKENS.price - priceAt(now) - (dup ? TOKENS.back - backAt(now) : 0); return { ...s.gifts, [key]: (s.gifts[key] ?? 0) + gave };
};
/** '2d 21h', then '5h 12m', then '12m' */
export const left = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), k = m % 60; return d ? `${d}d ${h}h` : h ? `${h}h ${k}m` : `${k}m`; };
