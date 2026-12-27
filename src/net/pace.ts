// When the rules run, and what is drawn between two runs of them. Shared by the game and the tools that measure how it feels.
import { TICK } from '../sim/tuning';
import type { Player } from '../sim/player';

/** a screen's clock: time in, ticks out */
export class Pace {
  private left = 0; /** the longest time one frame may make up. Shorter, and a slow device plays in slow motion */ static readonly most = 0.12;
  add(dt: number) { this.left = Math.min(this.left + dt, Pace.most); }
  due() { if (this.left < TICK) return false; this.left -= TICK; return true; }
  /** how far this frame is into the next tick, 0 to 1 */
  get f() { return this.left / TICK; } reset() { this.left = 0; }
}

/** The host's clock. A page that stood still finds its own timer first in the queue and what everyone else pressed behind it, so `wait` lets that in before the match catches up */
export class HostClock {
  private last = -1; private owed = 0; private waiting = false;
  constructor(private tick: () => void, private wait: (then: () => void) => void) {}
  run(now: number, caught = false) {
    if (this.last < 0) this.last = now; this.owed = Math.min(this.owed + now - this.last, 500); this.last = now; if (caught) this.waiting = false; else if (this.waiting) return;
    if (!caught && this.owed >= TICK * 2000) { this.waiting = true; return this.wait(() => this.run(now, true)); } for (; this.owed >= TICK * 1000; this.owed -= TICK * 1000) this.tick();
  }
}

export interface Slip { x: number; y: number; z: number }
type Seen = Slip & { eye: number; aim: number; up: number; right: number };
/** Your own eyes between two ticks. Whatever moves you without you walking there, a correction or a stair, is taken out here and given back smoothly */
export class Eyes {
  private was: Seen = { x: 0, y: 0, z: 0, eye: 1.62, aim: 0, up: 0, right: 0 }; private slip: Slip = { x: 0, y: 0, z: 0 }; lift = 0;
  private read(p: Player): Seen { return { x: p.x, y: p.y, z: p.z, eye: p.eye, aim: p.aim, up: p.punchUp, right: p.punchRight }; }
  /** the start of a tick */
  remember(p: Player) { this.was = this.read(p); }
  /** a new life, or a new match */
  reset(p: Player) { this.remember(p); this.slip = { x: 0, y: 0, z: 0 }; this.lift = 0; }
  /** you were put right by this much: keep looking from where you were, for now */
  shift(d: Slip) { for (const k of ['x', 'y', 'z'] as const) { this.was[k] += d[k]; this.slip[k] -= d[k]; } }
  /** a stair took you up or down by this much in one tick */
  stair(dy: number) { this.was.y += dy; this.lift = Math.max(-0.6, Math.min(0.6, this.lift - dy)); }
  /** time passes on screen */
  ease(dt: number) { this.lift *= Math.exp(-dt * 13); const far = Math.hypot(this.slip.x, this.slip.y, this.slip.z), k = Math.exp(-dt * (far > 0.6 ? 16 : 9)); this.slip.x *= k; this.slip.y *= k; this.slip.z *= k; }
  at(p: Player, f: number): Seen { const o = this.read(p), w = this.was; for (const k of Object.keys(o) as (keyof Seen)[]) o[k] = w[k] + (o[k] - w[k]) * f; o.x += this.slip.x; o.y += this.slip.y + this.lift; o.z += this.slip.z; return o; }
}
/** too far for one tick on foot */
export const farOff = (g: { px: number; py: number; pz: number }, p: Slip) => Math.hypot(p.x - g.px, p.y - g.py, p.z - g.pz) > 1.5;
