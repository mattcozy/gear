// Random bad luck: naps, dead lines, no network, matches ending, people leaving. Afterwards everyone must be playing together. SEEDS=25 tries more of it.
import { afterEach, expect, it } from 'vitest';
import { nap, numb, outage, shut, working, world, type Person } from './rooms_help';
afterEach(shut);
const R = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const eng = (h: Person) => (h.room as any).engine, SEEDS = Number((globalThis as any).process?.env.SEEDS ?? 3);
it('friends, whatever happens to them', async () => {
  const out: string[] = []; for (let s = 1; s <= SEEDS; s++) { const r = R(s * 991 + 7), w = await world({ seed: s * 13 }), any = (a: number, b: number) => a + r() * (b - a), net = () => ({ lag: any(5, 150), loss: r() < 0.5 ? 0 : any(0, 0.15), direct: r() < 0.6, load: any(200, 12000) }), h = w.person('Host', net()), G = ['Ana', 'Ben', 'Cai', 'Dee'].map((n) => w.person(n, net())); await w.lobby(h, G); w.go(h); const log: string[] = [];
    for (let i = 0; i < 12; i++) { await w.run(any(300, 9000)); const p = [h, ...G][Math.floor(r() * 5)], k = Math.floor(r() * 6), ms = any(500, 25000); log.push(`${p.name} ${['nap', 'numb', 'outage', 'over', 'rejoin', 'go'][k]} ${Math.round(ms)}`); if (k === 0) nap(p, ms); else if (k === 1) numb(p, ms); else if (k === 2) outage(p, Math.min(ms, 25000)); else if (k === 3) { if (eng(h)) eng(h).match.clock = 0.1; } else if (k === 4 && p !== h && !p.asleep) { const c = h.room.code; w.as(p, () => { p.room.leave(); p.room.join(c, w.me(p.name)); }); } else if (k === 5 && h.room.status === 'lobby') w.go(h); }
    await w.run(60000); if (h.room.status === 'lobby') { w.go(h); await w.run(30000); } for (const g of G) if (g.room.status === 'off' && !g.asleep) { w.as(g, () => g.room.join(h.room.code, w.me(g.name))); } await w.run(25000); const bad = await working(w, h, G); if (bad.length) out.push(`seed ${s}: ${bad.join('; ')}\n   ${log.join(', ')} | ${[h, ...G].map((p) => p.notes.at(-1)).join('|')}`); shut(); }
  expect(out).toEqual([]);
}, 600000);
it('strangers, whatever happens to them', async () => {
  const out: string[] = []; for (let s = 1; s <= SEEDS; s++) { const r = R(s * 991 + 7), w = await world({ seed: s * 13, public: true }), any = (a: number, b: number) => a + r() * (b - a), net = () => ({ lag: any(5, 120), direct: false, load: any(200, 9000) }), P = ['Host', 'Ana', 'Ben', 'Cai', 'Dee'].map((n) => w.person(n, net())), find = (p: Person) => w.as(p, () => p.room.find((['tdm', 'lockout', 'ladder', 'any'] as const)[s % 4], w.me(p.name))), log: string[] = []; 
    for (const p of P) { find(p); await w.run(any(0, 4000)); }
    for (let i = 0; i < 12; i++) { await w.run(any(300, 9000)); const p = P[Math.floor(r() * 5)], k = Math.floor(r() * 5), ms = any(500, 25000); log.push(`${p.name} ${['nap', 'outage', 'over', 'refind', 'leave host'][k]} ${Math.round(ms)}`); if (k === 0) nap(p, ms); else if (k === 1) outage(p, ms); else if (k === 2) { for (const h of P) if (h.room.hosting && eng(h)) eng(h).match.clock = 0.1; } else if (k === 3 && !p.asleep) find(p); else if (k === 4) { const h = P.find((q) => q.room.hosting && !q.asleep); if (h) find(h); } }
    await w.run(45000); for (const p of P) if (p.room.status === 'off') { log.push(p.name + ' was off: ' + p.room.note); find(p); } await w.run(45000); const rooms = new Map<string, Person[]>(); for (const p of P) rooms.set(p.room.code, [...(rooms.get(p.room.code) ?? []), p]);
    for (const [c, L] of rooms) { const h = L.filter((p) => p.room.hosting); if (h.length !== 1) { out.push(`seed ${s} ${c}: ${h.length} hosts, ${L.map((p) => p.name + ' ' + p.room.status).join()} | ${log.join(', ')}`); continue; } let bad = await working(w, h[0], L.filter((p) => p !== h[0])); if (bad.length) { await w.run(40000); bad = await working(w, h[0], L.filter((p) => p !== h[0])); } if (bad.length) out.push(`seed ${s} ${c}: ${bad.join('; ')} | ${log.join(', ')}`); } shut(); }
  expect(out).toEqual([]);
}, 600000);
