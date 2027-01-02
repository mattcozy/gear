// What each kind of enemy in Insanity does with itself. The bot brain walks, aims and shoots; this tells it where to come from, how good it is by now, and when to just run at you.
import { MOVE, TICK } from './tuning';
import { wrap, type Vec3 } from './solid';
import { type Command, type Player } from './player';
import { BLADE } from './weapons';
import { Bot, type Habit, type Skill } from './bot';
import type { Breed, Insanity } from './insanity';
import type { Match } from './match';
import type { Nav } from './nav';

/** how they shoot as a run begins, and once it has gone on too long */
const GREEN: Skill = { react: [0.9, 1.5], aside: 0.6, afar: 0.3, view: 1.5, turn: 5, error: 0.22, settle: 0.7, steady: 0.55, cross: 0.2, range: 0.3, hold: 0.25, burst: [2, 4], rest: [0.8, 1.4], chain: null };
const SHARP: Skill = { react: [0.28, 0.45], aside: 0.4, afar: 0.12, view: 1.6, turn: 8, error: 0.065, settle: 1.5, steady: 0.28, cross: 0.11, range: 0.1, hold: 0.6, burst: [5, 9], rest: [0.2, 0.4], chain: null };
/** always coming, hardly ever holding still */
const PUSH: Habit = { jog: 0, camp: 0, stay: [0, 0], push: 0.9, hop: 0.06, duck: 0.03, wait: [0, 0] };
const mix = (a: number, b: number, k: number) => a + (b - a) * k, pair = (a: [number, number], b: [number, number], k: number): [number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
export const skillAt = (k: number): Skill => ({ react: pair(GREEN.react, SHARP.react, k), aside: mix(GREEN.aside, SHARP.aside, k), afar: mix(GREEN.afar, SHARP.afar, k), view: GREEN.view, turn: mix(GREEN.turn, SHARP.turn, k), error: mix(GREEN.error, SHARP.error, k), settle: mix(GREEN.settle, SHARP.settle, k), steady: mix(GREEN.steady, SHARP.steady, k), cross: mix(GREEN.cross, SHARP.cross, k), range: mix(GREEN.range, SHARP.range, k), hold: mix(GREEN.hold, SHARP.hold, k), burst: pair(GREEN.burst, SHARP.burst, k), rest: pair(GREEN.rest, SHARP.rest, k), chain: null });

export class Hunter {
  private bot: Bot; private wait = 0; private was = false; private way: Vec3 | null = null; private lane = 0; private I: Insanity; private learnt = -1;
  constructor(readonly me: Player, private match: Match, private nav: Nav, private random: () => number = Math.random) { this.I = match.insanity!; this.bot = new Bot(me, match, nav, GREEN, random, { ...PUSH }); }
  command(): Command {
    const p = this.me, I = this.I, you = I.me; if (!p.alive || !you) { this.was = false; return this.bot.command(); }
    const breed = I.breed(p); if (!this.was) { this.was = true; this.wait = 0; this.lane = (this.random() - 0.5) * 4.4; this.way = null; }
    const k = Math.round(I.skill * 12) / 12; if (k !== this.learnt) { this.learnt = k; this.bot.skill = skillAt(k); this.bot.crowd = 1 + Math.round(k * 5); }
    if ((this.wait -= TICK) <= 0 || this.bot.idle) { this.wait = 1 + this.random() * 0.7; this.bot.send(this.goal(you, breed)); }
    const c = this.bot.command(), d = Math.hypot(you.x - p.x, you.z - p.z);
    if (breed === 'sapper') { c.melee = c.fire = false; if (I.s.bodies[p.id].fuse > 0) { c.forward *= 0.4; c.sprint = false; } }
    // the slow ones never back off, and the shield comes straight on
    if (this.bot.target && (breed === 'elite' || breed === 'armored' || breed === 'shield')) { c.forward = d > (breed === 'shield' ? 3 : 6) ? 1 : Math.max(0, c.forward); c.crouch = c.jump = false; if (breed !== 'armored') c.right *= 0.45; }
    // within arm's reach of somebody up on a step: climb after them
    if (p.weapon === BLADE && you.y - p.y > MOVE.step && you.y - p.y < 1.8 && d < 2.2) c.jump = Math.floor(this.match.time * 3) % 2 === 0;
    return c;
  }
  /** Half of them come round the side: first to a spot off to one side of you, then in */
  private goal(you: Player, breed: Breed): Vec3 {
    const p = this.me, d = Math.hypot(you.x - p.x, you.z - p.z); if (d < 11 || breed === 'elite' || breed === 'sapper' || Math.abs(this.lane) < 0.9) return you; if (this.way && Math.hypot(this.way.x - p.x, this.way.z - p.z) < 3) { this.lane = 0; this.way = null; return you; }
    if (this.way && Math.hypot(this.way.x - you.x, this.way.z - you.z) < 17) return this.way;
    const a = Math.atan2(p.x - you.x, p.z - you.z) + this.lane, n = this.nav.nodes; let best: Vec3 | null = null, v = 0.5; for (let k = 0; k < 40; k++) { const q = n[Math.floor(this.random() * n.length)], x = q.x - you.x, z = q.z - you.z, l = Math.hypot(x, z); if (l < 6 || l > 14 || Math.abs(q.y - you.y) > 3) continue; const o = Math.abs(wrap(Math.atan2(x, z) - a)); if (o < v) { v = o; best = q; } } this.way = best; return best ?? you;
  }
}
