// What a full match costs whoever runs it: thinking time and data. Bots everywhere is the worst case for thinking.
import { MAPS, play, rng } from './lab';
import { Match, TDM } from '../../src/sim/match';
import { Nav } from '../../src/sim/nav';
import { Bot, NORMAL } from '../../src/sim/bot';
import { idle, type Command } from '../../src/sim/player';
import { kitOf, type GearId } from '../../src/sim/kit';
import { PISTOL, PRIMARIES } from '../../src/sim/weapons';
import { NetHost } from '../../src/net/host';
import { getSnap, putInput, sumOf } from '../../src/net/wire';
const pct = (a: Float64Array, q: number) => a.slice().sort()[Math.floor((a.length - 1) * q)].toFixed(3);
for (const map of MAPS) for (const seats of [8, 12]) for (const people of [2, seats]) {
  const R = rng(3), any = <T,>(a: T[]) => a[Math.floor(R() * a.length)], m = new Match(map, R, { ...TDM, limit: 1e9, seconds: 1e9, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), host = new NetHost(m), bots: Bot[] = []; const fixes: number[] = []; let bytes = 0, packets = 0, most = 0;
  for (let i = 0; i < seats; i++) { const p = m.add('p' + i, i % 2, true, kitOf([any(PRIMARIES), PISTOL], any(['frag', 'thermite', 'mine', 'glass']), [], any(['stim', 'knees', 'magnet'] as GearId[]))); bots.push(new Bot(p, m, nav, NORMAL, R)); if (i < people) host.join(p, (a) => { const s = getSnap(a); if (s?.fix) fixes[i] = s.fix.id; bytes += a.length; packets++; most = Math.max(most, a.length); }); }
  const N = 14400, all = new Float64Array(N), sim = new Float64Array(N), think = new Float64Array(N), waiting: Command[][] = bots.map(() => []);
  for (let t = 0; t < N; t++) {
    const local = new Map<number, Command>(), a = performance.now(); for (const [i, b] of bots.entries()) { const c = b.command(); if (i < people) { waiting[i].push(c); if (waiting[i].length > 8) waiting[i].shift(); } else local.set(b.me.id, c); } const b0 = performance.now();
    // people's buttons arrive as packets; their thinking is not the host's bill
    const packs = t % 2 ? bots.slice(0, people).map((b, i) => putInput({ seq: t + 1, heard: host.tick, fix: fixes[i] ?? 0, view: host.tick, at: b.me, sum: sumOf(b.me), commands: waiting[i] })) : []; const c0 = performance.now(); packs.forEach((x, i) => host.receive(bots[i].me, x)); host.step(local); const d = performance.now(); sim[t] = d - c0; think[t] = b0 - a; all[t] = d - c0 + (b0 - a) * ((seats - people) / seats);
  }
  const mean = (a: Float64Array) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(3), kb = (bytes * 8) / (N / 60) / 1000;
  console.log(map.id.padEnd(9), `${seats} seats, ${people} people: per tick mean ${mean(all)} ms, p95 ${pct(all, 0.95)}, p99 ${pct(all, 0.99)}, worst ${pct(all, 1)} | rules+net ${mean(sim)}, bots thinking ${mean(think)} | snapshot mean ${(bytes / packets).toFixed(0)} B, max ${most} B, host sends ${kb.toFixed(0)} kbit/s (+headers ${(kb + (packets * 85 * 8) / (N / 60) / 1000).toFixed(0)})`);
}
void idle; void play;
