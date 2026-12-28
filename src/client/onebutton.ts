// The one-button thumb set, for phones that choose it. You still decide everything: one action button does what the moment calls for and shows it first,
// and one fire button aims while it is held. Nothing here ever presses anything by itself.
import type { Match } from '../sim/match';
import { climbs, forwardOf, type Player } from '../sim/player';
import type { Press, Wish } from './input';

export type Act = 'jump' | 'climb' | 'slide' | 'knife' | 'drop' | 'stand' | 'crouch';
/** hold fire this long and the gun comes up; hold the action button this long, standing still, and you crouch */
export const HOLD = { aim: 0.13, crouch: 0.28 } as const;
export class OneButton {
  /** what the action button would do now, for the picture on it */
  act: Act = 'jump'; private was = false; private down = 0; private doing: Act | null = null; private pulled = false; private pull = 0; private up = 0; private near = 0;
  reset() { this.act = 'jump'; this.was = this.pulled = false; this.down = this.pull = this.up = this.near = 0; this.doing = null; }

  /** what this moment calls for */
  private reads(match: Match, me: Player, w: Wish): Act {
    if (me.cling || me.climb) return 'drop'; if (this.near > 0) return 'knife'; const space = match.space, f = forwardOf(me.yaw, 0);
    if (me.grounded && w.forward > -0.2 && climbs(me, space)) return 'climb'; if (me.crouching && me.slide <= 0) return 'stand'; if (me.slide > 0) return 'jump';
    // off the ground at speed, the next thing you want is to land in a slide
    if (!me.grounded) return me.hop || me.sprinting ? 'slide' : 'jump';
    // running at a gap or the edge of a roof is a jump, whatever your speed
    const gap = [0.9, 1.6].some((d) => space.floor(me.x + f.x * d, me.y, me.z + f.z * d) < me.y - 0.8); return me.sprinting && !gap && me.slideCooldown <= 0 ? 'slide' : 'jump';
  }

  /** turns the two held buttons into wishes. `press` is a tap on something that isn't held */
  apply(w: Wish, fire: boolean, action: boolean, match: Match, me: Player, dt: number, press: (p: Press) => void) {
    if (!me.alive) { this.reset(); w.fire = w.aim = w.jump = false; return; }
    // a normal push runs. A gentle one still walks
    if (w.forward > 0.55 && Math.abs(w.right) < w.forward) w.sprint = true;

    // the picture stays a moment longer than the enemy, so it can't change under a thumb
    this.near = match.phase === 'live' && me.knife <= 0 && match.knifeNear(me) ? 0.3 : this.near - dt; if (!action) this.act = this.reads(match, me, w);
    const still = Math.hypot(w.forward, w.right) < 0.15; w.jump = false;
    if (action && !this.was) { this.down = 0; this.doing = this.act; if (this.act === 'knife') press('melee'); else if (this.act === 'slide' || this.act === 'stand') press('crouch'); else if (this.act === 'jump' && still && me.grounded) this.doing = 'crouch'; }
    if (action) { const before = this.down; this.down += dt; if (this.doing === 'crouch') { if (before < HOLD.crouch && this.down >= HOLD.crouch) press('crouch'); } else if (this.doing === 'jump' || this.doing === 'climb' || this.doing === 'drop') w.jump = true; if (this.doing === 'climb') w.forward = Math.max(w.forward, 0.6); }
    // standing still, a tap jumps as you let go and a hold crouches
    else { if (this.was && this.doing === 'crouch' && this.down < HOLD.crouch) this.up = 0.08; else if (this.was && this.doing === 'climb') this.up = -0.3; this.doing = null; }
    if (this.up > 0) { this.up -= dt; w.jump = true; } else if (this.up < 0) { this.up = Math.min(0, this.up + dt); if (!me.mantle) w.forward = Math.max(w.forward, 0.6); }
    this.was = action;

    // fire: a tap shoots from the hip, a hold brings the gun up and keeps shooting. A scope waits: hold to look through it, let go to take the shot
    const W = me.weapon, scoped = !!W.scope; if (fire) this.pull += dt; const ready = scoped && !fire && this.pulled && me.aim > 0.8 && me.sinceShot > this.pull; if (ready) this.shot = 0.09;
    w.aim = fire && (scoped || this.pull > HOLD.aim) && !W.blast; w.fire = scoped ? false : fire && (W.auto || !me.triggerHeld); if (w.fire || w.aim) w.sprint = false;
    if (this.shot > 0) { this.shot -= dt; w.aim = w.fire = true; } if (!fire) this.pull = 0; this.pulled = fire;
  }
  private shot = 0;
}
