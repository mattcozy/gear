// Two equal players, one of them hosting. How often does the host win?
import { rng } from './lab';
declare const process: { argv: string[] };
import { Match } from '../../src/sim/match';
import { mapOf } from '../../src/sim/maps';
import { Nav } from '../../src/sim/nav';
import { Bot, NORMAL } from '../../src/sim/bot';
import { kitOf } from '../../src/sim/kit';
import type { Command } from '../../src/sim/player';
import { AMX27, PISTOL } from '../../src/sim/weapons';
import { NetHost } from '../../src/net/host';
import { NetClient, type Person } from '../../src/net/client';
const map = mapOf('store'), rules = { mode: 'tdm' as const, limit: Infinity, seconds: Infinity, warmup: 0 }, MS = 1000 / 60, minutes = +(process.argv[2] ?? 20), nav = new Nav(new Match(map).space, map.spawns.slice(0, 1));
/** lag of the host player's own view, or null when they play straight on the real match */
function duel(rtt: number, hostLag: number | null, seed: number) {
  const R = rng(seed), kit = kitOf([AMX27, PISTOL], 'mine', [], 'boots'), people: Person[] = [0, 1].map((id) => ({ id, name: '' + id, team: id ^ (seed & 1), bot: false, kit })); const m = new Match(map, R, rules), host = new NetHost(m); for (const q of people) m.add(q.name, q.team, false, q.kit); let now = 0;
  const link = (ms: number) => { let q: { at: number; a: Uint8Array }[] = []; return { send: (a: Uint8Array) => { if (ms && R() < 0.02) return; q.push({ at: now + ms / 2 + R() * ms * 0.2, a }); }, due: () => { const out = q.filter((p) => p.at <= now); q = q.filter((p) => p.at > now); return out.map((p) => p.a); } }; };
  const guest = (id: number, ms: number) => { const p = m.get(id)!, up = link(ms), down = link(ms), c = new NetClient(map, rules, people, id, up.send), brain = new Bot(c.me, c.match, nav, NORMAL, R); host.join(p, down.send); return { in: () => { for (const a of up.due()) host.receive(p, a); }, run: () => { for (const a of down.due()) c.receive(a); c.frame(); c.press(brain.command()); } }; };
  const guests = [guest(1, rtt)], own = hostLag === null ? new Bot(m.get(0)!, m, nav, NORMAL, R) : null; if (hostLag !== null) guests.push(guest(0, hostLag));
  for (let t = 0; t < minutes * 3600; t++) { now = t * MS; for (const g of guests) g.in(); host.step(new Map<number, Command>(own ? [[0, own.command()]] : [])); for (const g of guests) g.run(); } return [m.get(0)!.kills, m.get(1)!.kills];
}
for (const rtt of [50, 100, 200]) for (const [name, lag] of [['plain host', null], ['host through the same door', 0], ['fair host (same delay as guest)', rtt]] as [string, number | null][]) { let h = 0, g = 0; for (let s = 1; s <= 4; s++) { const [a, b] = duel(rtt, lag, s * 7 + (s & 1)); h += a; g += b; } const n = h + g, p = h / n; console.log(`${rtt} ms, ${name}: host won ${(p * 100).toFixed(1)}% of ${n} fights (+-${(196 * Math.sqrt((p * (1 - p)) / n)).toFixed(1)})`); }
