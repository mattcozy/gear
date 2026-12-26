import { afterEach, describe, expect, it } from 'vitest';
import { nap, numb, outage, shut, working, world, type Net, type Person } from './rooms_help';

afterEach(shut);
const SLOW: Partial<Net> = { direct: false, lag: 90, loss: 0.05, load: 5000 };
async function three(a: Partial<Net> = {}, b: Partial<Net> = {}, c: Partial<Net> = SLOW, seed = 1) { const w = await world({ seed }), h = w.person('Host', a), G = [w.person('Ana', b), w.person('Ben', c)]; await w.lobby(h, G); return { w, h, G, ana: G[0], ben: G[1] }; }
const boards = (P: Person[]) => P.map((p) => p.room.list.map((g) => g.name).join());
describe('friends whose devices are nothing alike', () => {
  it('everyone sees everyone, whoever loads first', async () => {
    for (const [a, b, c] of [[300, 9000, 2000], [9000, 300, 2000], [14000, 500, 1000], [500, 20000, 40000]]) { const { w, h, G } = await three({ load: a }, { load: b }, { ...SLOW, load: c }); expect(boards([h, ...G])).toEqual(Array(3).fill('Host,Ana,Ben')); w.go(h); await w.run(Math.max(a, b, c) + 6000); expect(await working(w, h, G), [a, b, c].join()).toEqual([]); shut(); }
  });
  it('a direct line that has quietly died when the host presses start', async () => { const { w, h, G, ana } = await three(); numb(ana); await w.run(500); w.go(h); await w.run(30000); expect(await working(w, h, G)).toEqual([]); });
  it('a direct line that has quietly died when the match ends, then the next match', async () => { const { w, h, G, ana } = await three(); w.go(h); await w.run(12000); expect(await working(w, h, G)).toEqual([]); numb(ana); w.as(h, () => h.room.again()); await w.run(25000); expect(ana.room.status).toBe('lobby'); w.go(h); await w.run(15000); expect(await working(w, h, G)).toEqual([]); });
  it('two people with one name keep their own scores', async () => { const w = await world(), h = w.person('Matt'), g = w.person('Danny'); (g as { name: string }).name = 'Matt'; await w.lobby(h, [g]); expect(new Set(h.room.list.map((x) => x.name)).size).toBe(2); });
  it('asleep for a while in the lobby, in a match, as host and as guest', async () => {
    for (const ms of [6000, 20000, 45000]) for (const who of ['h', 'ana', 'ben'] as const) for (const when of ['lobby', 'match']) { const t = await three(), { w, h, G } = t; if (when === 'match') { w.go(h); await w.run(12000); } nap(t[who], ms); await w.run(ms + 1000); if (when === 'lobby') { await w.run(9000); w.go(h); } await w.run(20000); expect(await working(w, h, G), `${who} ${when} ${ms}: ${[h, ...G].map((p) => p.notes.at(-1)).join('|')}`).toEqual([]); shut(); }
  }, 120000);
  it('the network goes away and comes back', async () => {
    for (const ms of [3000, 12000, 30000]) for (const who of ['h', 'ana', 'ben'] as const) for (const when of ['lobby', 'match']) { const t = await three(), { w, h, G } = t; if (when === 'match') { w.go(h); await w.run(12000); } outage(t[who], ms); await w.run(ms + 1000); if (when === 'lobby') { await w.run(25000); w.go(h); } await w.run(30000); expect(await working(w, h, G), `${who} ${when} ${ms}: ${[h, ...G].map((p) => p.notes.at(-1)).join('|')}`).toEqual([]); shut(); }
  }, 120000);
});
