// How long a match of Gun Ladder lasts between bots, and which steps hold people up. tools/feel/run.sh ladder [matches a map] [easy] [bots] [ffa]
import { FFA, GUN_LADDER, Match } from '../../src/sim/match';
import { MAPS, mapOf } from '../../src/sim/maps';
import { navOf } from '../../src/sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../../src/sim/bot';
import { STEPS } from '../../src/sim/ladder';
import { BOT_GEAR, kitOf } from '../../src/sim/kit';
import { PISTOL, PRIMARIES } from '../../src/sim/weapons';
declare const process: { argv: string[] };
const [, , per = '1', skill = 'normal', people = '8', mode = 'ladder'] = process.argv, rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, times: number[] = [], stay = STEPS.map(() => 0), gone = STEPS.map(() => 0); let won = 0, own = 0, points = 0, mins = 0, knives = 0, kills = 0, top = 0;
for (const { id } of MAPS) { const line: string[] = []; for (let seed = 1; seed <= +per; seed++) {
  const r = rng(id.length * 977 + seed * 131), any = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)], m = new Match(mapOf(id), r, mode === 'ffa' ? FFA : GUN_LADDER), nav = navOf(m.map, m.space, m.map.spawns.slice(0, 1)), all = Array.from({ length: +people }, (_, i) => new Bot(m.add('b' + i, i, true, outfit(kitOf([any(PRIMARIES.slice(0, 4)), PISTOL], any(['frag', 'flash', 'smoke'] as const), [], any(BOT_GEAR)), skill as 'easy', r)), m, nav, skill === 'easy' ? EASY : NORMAL, r));
  while (m.phase !== 'over') { m.step(new Map(all.map((b) => [b.me.id, b.command()]))); if (m.ladder) for (const p of m.players) stay[m.ladder.step(p)] += 1 / 60; for (const e of m.events) if (e.type === 'kill') { kills++; if (e.who === e.by) own++; if (e.weapon === 'Knife') knives++; } else if (e.type === 'ladder' && e.what === 'up') gone[e.step - 1]++; m.events = []; }
  times.push(m.time); line.push((m.time / 60).toFixed(1)); if (Math.max(...m.scores) >= m.rules.limit) won++; top += Math.max(...m.scores); for (const p of m.players) { points += m.tally(p).points; mins += m.time / 60; } }
  console.log(id.padEnd(9), line.join(' ')); }
console.log(`mean ${(times.reduce((a, b) => a + b, 0) / times.length / 60).toFixed(1)} min, finished ${won} of ${times.length}, ${(kills / mins).toFixed(2)} kills and ${Math.round(points / mins)} points a player a minute, ${knives} knife, ${own} own`);
if (mode !== 'ffa') console.log(STEPS.map(([g], i) => `${i + 1} ${g} ${Math.round(stay[i] / Math.max(1, gone[i]))}s`).join(', '));
