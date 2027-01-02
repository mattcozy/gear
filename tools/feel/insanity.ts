// A robot that plays Insanity: runs the lap, fights what it sees, grabs what it passes. sh tools/feel/run.sh insanity [runs] [crowd] [map]
import { TICK, INSANITY as N } from '../../src/sim/tuning'; import { mapOf } from '../../src/sim/maps'; import { navOf } from '../../src/sim/nav'; import { INSANITY_RULES, Match } from '../../src/sim/match';
import { Hunter } from '../../src/sim/bot_insanity'; import { Bot, type Skill } from '../../src/sim/bot'; import { clamp } from '../../src/sim/solid'; import { seeded } from '../../src/sim/upgrade'; import { INSANE_MAPS } from '../../src/sim/insanity_spots'; import { SHELF } from '../../src/sim/insanity'; import type { Command, Player } from '../../src/sim/player';
/** aim, and how much of what is going on they take in */
export const LEVELS: Record<string, { skill: Skill; move: number; wit: number }> = {
  weak: { skill: { react: [0.5, 0.85], aside: 0.9, afar: 0.3, view: 0.75, turn: 4.6, error: 0.105, settle: 0.9, steady: 0.4, cross: 0.16, range: 0.2, hold: 0.3, burst: [3, 7], rest: [0.35, 0.65], chain: null }, move: 0.8, wit: 0.35 },
  decent: { skill: { react: [0.3, 0.5], aside: 0.6, afar: 0.18, view: 0.95, turn: 7, error: 0.07, settle: 1.5, steady: 0.26, cross: 0.1, range: 0.12, hold: 0.5, burst: [5, 9], rest: [0.18, 0.34], chain: null }, move: 0.9, wit: 0.75 },
  great: { skill: { react: [0.18, 0.28], aside: 0.35, afar: 0.08, view: 1.2, turn: 11, error: 0.042, settle: 2.6, steady: 0.14, cross: 0.05, range: 0.06, hold: 0.85, burst: [8, 14], rest: [0.06, 0.14], chain: null }, move: 1, wit: 1 },
};
export class Robot {
  private bot: Bot; private at = -1; private wait = 0; private dir = 1; private had: Player | null = null; private hadT = 0; private turn = 0; private way: { x: number; y: number; z: number }[] = [];
  constructor(private p: Player, private m: Match, private L: (typeof LEVELS)[string], private r: () => number) { this.bot = new Bot(p, m, navOf(m.map, m.space, m.map.spawns.slice(0, 1)), L.skill, r, { jog: 0, camp: 0, stay: [0, 0], push: -0.5, hop: 0.02, duck: 0, wait: [0, 0] }); }
  command(): Command {
    const I = this.m.insanity!, p = this.p, foe = this.bot.target, D = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z);
    if ((this.wait -= TICK) <= 0 || this.bot.idle) {
      this.wait = 1.1; const boon = I.s.boons.filter((b) => D(b) < 30 * this.L.wit).sort((a, b) => D(a) - D(b))[0], low = p.spare[p.slot] + p.ammo < p.weapon.magazine * 1.5, chip = I.s.chips.filter((c) => D(c) < 10).sort((a, b) => D(a) - D(b))[0];
      if (this.at < 0) this.at = I.picks.reduce((b, k, i) => (k.kind !== 'power' && D(k) < D(I.picks[b]) ? i : b), 0);
      for (let n = 0; n < 16 && (D(I.picks[this.at]) < 1.3 || I.s.spots[this.at].wait > 4 || (low && !['ammo', 'gun'].includes(I.picks[this.at].kind))); n++) this.at = (this.at + this.dir + I.picks.length) % I.picks.length;
      this.bot.send(boon ?? (low ? I.picks[this.at] : chip ?? I.picks[this.at]));
    }
    const c = this.bot.command(), o = I.offer(p), L = this.L; c.use = o >= 0 && !SHELF[I.s.spots[o].item].scope && SHELF[I.s.spots[o].item].id !== 'hammer50' && Math.floor(this.m.time * 4) % 2 === 0 && (p.carry.length < 2 || p.spare[p.slot] < p.weapon.magazine || SHELF[I.s.spots[o].item].category !== 'SMG' && p.weapon.id === 'pistol');
    if (p.power > 0 && foe && this.r() < TICK * 0.5) c.gear = true; if (p.bonus && foe && this.r() < TICK) c.streak = 4; c.swap = p.carry.length > 1 && ((p.ammo === 0 && p.spare[p.slot] === 0) || (p.weapon.id === 'pistol' && p.mags[1 - p.slot] + p.spare[1 - p.slot] > 0 && p.swap <= 0));
    // somebody new in sight takes less noticing than the first one did
    const B = this.bot as unknown as { react: number; seen: number }; if (foe && this.had && foe !== this.had && this.m.time - this.hadT < 1.5) B.react *= 0.3; if (foe) { this.had = foe; this.hadT = this.m.time; }
    if (p.ammo + p.spare[p.slot] < p.weapon.magazine && (this.at < 0 || !['ammo', 'gun'].includes(I.picks[this.at].kind) || I.s.spots[this.at].wait > 3)) { let b = -1; I.picks.forEach((k, i) => { if (['ammo', 'gun'].includes(k.kind) && I.s.spots[i].wait < 3 && (b < 0 || D(k) < D(I.picks[b]))) b = i; }); if (b >= 0) { this.at = b; this.turn = 0; } }
    // keep running the lap while they shoot, and give ground to whatever is on top of them
    if (foe && p.weapon.id !== 'blade' && this.r() < 0.3 + L.wit) {
      if ((this.turn -= TICK) <= 0) { this.turn = 0.5; const N_ = navOf(this.m.map, this.m.space, []); this.way = N_.path(p, I.picks[this.at < 0 ? 0 : this.at]); if (this.way.length < 4) this.at = (this.at + 1) % I.picks.length; } while (this.way.length > 1 && D(this.way[0]) < 0.9) this.way.shift();
      const near = this.m.players.filter((q) => q.team && q.alive && D(q) < 9), w0 = this.way[Math.min(2, this.way.length - 1)]; let x = 0, z = 0; if (w0 && (near.length > 1 || I.s.still > 8 - L.wit * 5)) { const d = D(w0) || 1; x = (w0.x - p.x) / d; z = (w0.z - p.z) / d; }
      for (const q of near) { const d = D(q) || 1, w = ((9 - d) / 9) * L.wit * (['runner', 'sapper'].includes(I.breed(q)) ? 2.2 : 1); x += ((p.x - q.x) / d) * w; z += ((p.z - q.z) / d) * w; }
      const l = Math.hypot(x, z); if (l > 0.15) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); c.forward = clamp(-(s * x + q * z) / l, -1, 1); c.right = clamp((q * x - s * z) / l, -1, 1); } c.forward *= L.move; c.right *= L.move; }
    // heads, sometimes
    if (foe && L.wit === 1) c.pitch = p.pitch + clamp(Math.atan2(foe.y + foe.height - 0.2 - p.y - p.eye, D(foe)) - p.punchUp - p.pitch, -0.05, 0.05); if (this.m.map.fall !== undefined) (this.bot as unknown as { mind(c: Command): void }).mind(c); return c;
  }
}
export function play(id: string, level: string, seed: number, crowd: number, most = 1500) {
  const log: [number, number, string][] = [], r = seeded(seed), map = mapOf(id), m = new Match(map, r, { ...INSANITY_RULES, crowd }), me = m.add('You', 0, false), nav = navOf(map, m.space, map.spawns.slice(0, 1)); for (let i = 0; i < crowd; i++) m.add('Enemy', 1, true); const hs = m.players.slice(1).map((p) => new Hunter(p, m, nav, r)), bot = new Robot(me, m, LEVELS[level], r), c = new Map<number, Command>(); const I = m.insanity!, harm = I.harm.bind(I); I.harm = (q, by, a, w) => { const v = harm(q, by, a, w); if (q === me) log.push([m.time, v, `${by.name}/${w}`]); return v; }; let quiet = 0, at = 0, alive = 0, n = 0, why = 'combo';
  while (m.phase !== 'over' && m.time < most) { c.clear(); c.set(me.id, bot.command()); for (const h of hs) if (h.me.alive) c.set(h.me.id, h.command()); m.step(c); if (m.time > N.warmup + 8) quiet = Math.max(quiet, m.insanity!.s.quiet); alive += m.insanity!.foes.length; n++; for (const e of m.events) if (e.type === 'kill' && e.who === me.id) why = `${m.get(e.by)!.name}/${e.weapon}`; m.events = []; at++; }
  return { ...m.insanity!.result, quiet, crowd: alive / n, why, m, log };
}
for (const [k, v] of Object.entries(JSON.parse(process.env.TRY ?? '{}'))) (N as unknown as Record<string, unknown>)[k] = v;
const runs = +(process.argv[2] ?? 20), crowd = +(process.argv[3] ?? 14), only = process.argv[4], mid = (a: number[], q = 0.5) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
if (process.argv[1]?.includes('insanity')) for (const id of INSANE_MAPS) if (!only || only === id) for (const level of Object.keys(LEVELS)) {
  const t = performance.now(), all = Array.from({ length: runs }, (_, i) => { const { m: _m, ...q } = play(id, level, 1000 + i * 77, crowd); return q; }), g = (k: 'seconds' | 'score' | 'combo' | 'kills' | 'quiet' | 'crowd') => all.map((q) => q[k]), why: Record<string, number> = {}; for (const q of all) why[q.why] = (why[q.why] ?? 0) + 1;
  console.log(`${id} ${level}: seconds ${mid(g('seconds'))} (p10 ${mid(g('seconds'), 0.1)}, best ${Math.max(...g('seconds'))}), over 10 min ${all.filter((q) => q.seconds > 600).length}, score ${mid(g('score'))} best ${Math.max(...g('score'))}, combo ${mid(g('combo'))} best ${Math.max(...g('combo'))}, kills ${mid(g('kills'))} best ${Math.max(...g('kills'))}, quiet ${Math.max(...g('quiet')).toFixed(1)}, crowd ${mid(g('crowd')).toFixed(1)}, ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => k + ' ' + n).join(', ')} [${((performance.now() - t) / 1000).toFixed(0)}s]`);
}
