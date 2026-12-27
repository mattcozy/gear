// How a scripted average player does against the bots. tools/feel/run.sh bots [easy|normal] [matches a map] [damage]
import { FFA, Match, TDM } from '../../src/sim/match';
import { MAPS } from '../../src/sim/maps';
import { Nav } from '../../src/sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../../src/sim/bot';
import { botKit } from '../../src/net/engine';
import type { Command } from '../../src/sim/player';
import { Average, PERSON } from './average';
declare const process: { argv: string[] };
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, [, , name = 'normal', each = '4', hurt = '1', mode = 'tdm'] = process.argv, skill = name === 'easy' ? EASY : NORMAL;
let K = 0, D = 0, T = 0, at = 0, over = 0, crowd = [0, 0, 0, 0, 0], shots = 0, hits = 0; const line: string[] = [], first: number[] = [], life: number[] = [];
for (const map of MAPS) { let k = 0, d = 0; for (let g = 0; g < +each; g++) {
  const r = rng(1000 + g * 77), rules = { ...(mode === 'ffa' ? FFA : TDM), limit: 1e9, seconds: 300, warmup: 0 }, m = new Match(map, r, rules), nav = new Nav(m.space, map.spawns.slice(0, 1)), arm = () => outfit(botKit(), name as 'easy' | 'normal', r), scale = () => { const kit = arm(); if (+hurt !== 1) kit.guns = kit.guns.map((w) => ({ ...w, damage: (Array.isArray(w.damage) ? (w.damage as unknown as number[]).map((v) => v * +hurt) : (w.damage as unknown as number) * +hurt) as never })); return kit; };
  const me = m.add('me', 0, false, scale()), brain = new Average(me, m, nav, PERSON, r), bots: Bot[] = []; for (let i = 1; i < 8; i++) bots.push(new Bot(m.add('b' + i, mode === 'ffa' ? i : i % 2, true, scale()), m, nav, skill, r));
  const shotAt = new Map<number, number>(); let born = 0; const seen = new Map<number, number>();
  while (m.phase !== 'over') { const c = new Map<number, Command>([[0, brain.command()]]); for (const b of bots) c.set(b.me.id, b.command()); m.step(c);
    for (const e of m.events) { if (e.type === 'shot') { const q = m.get(e.who)!; if (q.team !== me.team && me.alive) { const dx = me.x - q.x, dz = me.z - q.z, off = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - q.yaw), Math.cos(Math.atan2(-dx, -dz) - q.yaw))); if (off < 0.2 && m.sees({ x: q.x, y: q.y + q.eye, z: q.z }, { x: me.x, y: me.y + 1.1, z: me.z })) { shotAt.set(q.id, m.time); shots++; const s = seen.get(q.id); if (s !== undefined && s >= 0) { first.push(m.time - s); seen.set(q.id, -1); } if (e.impacts.some((i) => i.hit === 'player' && Math.hypot(i.to.x - me.x, i.to.z - me.z) < 0.7)) hits++; } } } else if (e.type === 'kill' && e.who === 0) { life.push(m.time - born); } else if (e.type === 'spawn' && e.who === 0) born = m.time; } m.events = [];
    // when could each of them first have seen you, and how many are on you
    if (me.alive) { T++; let n = 0; for (const b of bots) if (b.me.team !== me.team) { if (m.time - (shotAt.get(b.me.id) ?? -9) < 1) n++; if (T % 4 === 0) { const sees = b.me.alive && m.sees({ x: b.me.x, y: b.me.y + b.me.eye, z: b.me.z }, { x: me.x, y: me.y + 1.1, z: me.z }); if (!sees) seen.delete(b.me.id); else if (!seen.has(b.me.id)) seen.set(b.me.id, m.time); } } if (n) { at++; if (n > 2) over++; } crowd[Math.min(4, n)]++; } else seen.clear(); }
  k += me.kills; d += me.deaths; } K += k; D += d; line.push(`${map.id} ${(k / Math.max(1, d)).toFixed(2)}`); }
const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`${name} ${mode} damage x${hurt}: K/D ${(K / D).toFixed(2)} (${K}/${D}), life ${med(life)?.toFixed(1)} s, first shot ${(med(first) * 1000).toFixed(0)} ms after a clear line to you, shots at you that hit ${((100 * hits) / shots).toFixed(0)}%, under fire from 3 or more ${((100 * over) / at).toFixed(1)}% of the time under fire`); console.log('  ' + line.join(', '));
