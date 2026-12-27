// Who wins Lockout when bots play it. tools/feel/run.sh lockout [rounds] [easy]
import { LOCKOUT, Match } from '../../src/sim/match';
import { MAPS, mapOf } from '../../src/sim/maps';
import { navOf } from '../../src/sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../../src/sim/bot';
import { BOT_GEAR, kitOf } from '../../src/sim/kit';
import { PISTOL, PRIMARIES } from '../../src/sim/weapons';
declare const process: { argv: string[] };
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, rounds = +(process.argv[2] ?? 60), easy = process.argv[3] === 'easy'; let A = 0, N = 0; const line: string[] = [];
for (const { id } of MAPS) { let attack = 0, ended = 0; for (let seed = 1; ended < rounds; seed++) {
  const r = rng(id.length * 977 + seed * 131), m = new Match(mapOf(id), r, { ...LOCKOUT, limit: 999 }), nav = navOf(m.map, m.space, m.map.spawns.slice(0, 1)), any = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)], all = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, outfit(kitOf([any(PRIMARIES.slice(0, 4)), PISTOL], any(['frag', 'flash', 'smoke'] as const), [], any(BOT_GEAR)), easy ? 'easy' : 'normal', r)), m, nav, easy ? EASY : NORMAL, r));
  for (let n = 0; n < 20; ) { m.step(new Map(all.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'lock' && e.what === 'end') { n++; ended++; if (e.won === m.lock!.attack) attack++; } m.events = []; } }
  A += attack; N += ended; line.push(`${id} ${Math.round((100 * attack) / ended)}`); }
console.log(`attackers win % over ${rounds} rounds a map: ${line.join(', ')}; all ${Math.round((100 * A) / N)}`);
