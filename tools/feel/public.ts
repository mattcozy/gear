// How a scripted average player does in public matches, where every computer player has its own skill and habits. tools/feel/run.sh public [matches a map] [tdm|ffa]
import { FFA, Match, TDM } from '../../src/sim/match';
import { MAPS } from '../../src/sim/maps';
import { Nav } from '../../src/sim/nav';
import { Bot, outfit } from '../../src/sim/bot';
import { mindOf, split } from '../../src/net/crew';
import { botKit } from '../../src/net/engine';
import type { Command } from '../../src/sim/player';
import { Average, PERSON } from './average';
declare const process: { argv: string[] };
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, [, , each = '3', mode = 'tdm'] = process.argv; let K = 0, D = 0; const each_: number[] = [], line: string[] = [], theirs: [number, number][] = [], gap: number[] = [];
for (const map of MAPS) { let k = 0, d = 0; for (let g = 0; g < +each; g++) {
  const r = rng(5000 + g * 91 + MAPS.indexOf(map) * 1301), ffa = mode === 'ffa', m = new Match(map, r, { ...(ffa ? FFA : TDM), limit: ffa ? 30 : 75, seconds: 600, warmup: 0 }), nav = new Nav(m.space, map.spawns.slice(0, 1)), all = Array.from({ length: 7 }, () => mindOf(Math.floor(r() * 2 ** 31))), [a, b] = split(all, [3, 4], [1, 0], r);
  const me = m.add('me', 0, false, outfit(botKit(), 'normal', r)), brain = new Average(me, m, nav, PERSON, r), bots = [...a.map((x) => ({ x, t: 0 })), ...b.map((x) => ({ x, t: 1 }))].map(({ x, t }, i) => ({ x, b: new Bot(m.add('b' + i, ffa ? i + 1 : t, true, x.kit), m, nav, x.skill, r, x.habit) }));
  while (m.phase !== 'over') { const c = new Map<number, Command>([[0, brain.command()]]); for (const { b } of bots) c.set(b.me.id, b.command()); m.step(c); m.events = []; }
  k += me.kills; d += me.deaths; each_.push(me.kills / Math.max(1, me.deaths)); for (const { x, b } of bots) theirs.push([x.level, b.me.kills / Math.max(1, b.me.deaths)]); if (!ffa) gap.push(Math.abs(m.scores[0] - m.scores[1])); }
  K += k; D += d; line.push(`${map.id} ${(k / Math.max(1, d)).toFixed(2)}`); }
each_.sort((x, y) => x - y); const at = (q: number) => each_[Math.floor(q * (each_.length - 1))].toFixed(2), mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length, part = (lo: number, hi: number) => { const l = theirs.filter(([v]) => v >= lo && v < hi).map(([, v]) => v); return l.length ? `${mean(l).toFixed(2)} (${l.length})` : '-'; };
console.log(`public ${mode}: K/D ${(K / D).toFixed(2)} (${K}/${D}); a tenth of matches under ${at(0.1)}, half under ${at(0.5)}, a tenth over ${at(0.9)}. Computer players: level ${mean(theirs.map(([v]) => v)).toFixed(2)} on average; K/D under 0.5: ${part(-9, 0.5)}, to 1: ${part(0.5, 1)}, over 1: ${part(1, 9)}. Final gap ${mean(gap).toFixed(0)}`); console.log('  ' + line.join(', '));
