// Gun Ladder: everyone climbs the same list of guns, one step for every kill, and the last step is a knife.
// Rules only. A player's score is how many steps they have climbed, so nothing else has to be kept or sent.
import { LADDER } from './tuning';
import { BLADE, WEAPONS } from './weapons';
import { withParts, type PartId } from './parts';
import { kitOf, type Kit } from './kit';
import type { Command, Player } from './player';
import type { Match } from './match';

/** strong and easy first, then a new kind of gun every step or two, then the ones that ask the most of you */
export const STEPS: [gun: string, part?: PartId][] = [
  ['corkscrew'], ['amx27'], ['squeaker'], ['m4', 'dot'], ['strgr'], ['warmonger'], ['ruin', 'grip'], ['an94', 'dot'], ['landlord'],
  ['tally', 'dot'], ['slowburn'], ['arma22'], ['hammer50'], ['kar98'], ['bucker'], ['pistol'], ['lastword'], ['knife'],
];
export const TOP = STEPS.length - 1;
/** what you hold on each step. The same object every time, so a step is a loadout like any other */
export const RUNGS: Kit[] = STEPS.map(([id, part]) => kitOf([id === 'knife' ? BLADE : withParts(WEAPONS[id], part ? [part] : [])]));
export const rung = (step: number): Kit => RUNGS[Math.max(0, Math.min(TOP, step | 0))];

export type LadderWhat = /** a kill, or caught by a knife or your own doing */ 'up' | 'down' | /** somebody is on the last step: everyone hears */ 'knife' | 'won';
export type LadderEvent = { type: 'ladder'; what: LadderWhat; who: number; /** the step they are on now, counting from 0 */ step: number };

export class Ladder {
  /** the team that won, or -1 */
  won = -1;
  constructor(private m: Match) {}
  step(p: { team: number }) { return Math.max(0, Math.min(TOP, this.m.scores[p.team] ?? 0)); }
  /** furthest up, then fewest deaths */
  order(all: readonly Player[] = this.m.players): Player[] { const S = this.m.scores; return [...all].sort((a, b) => (S[b.team] ?? 0) - (S[a.team] ?? 0) || a.deaths - b.deaths || b.kills - a.kills || a.id - b.id); }

  /** put somebody on a step. Alive, the gun is in their hands at once; dead, it is there when they are back */
  put(p: Player, step: number) { this.m.scores[p.team] = Math.max(0, Math.min(TOP, step)); if (p.alive) this.arm(p); else p.nextKit = rung(step); }
  kitFor(p: { team: number }) { return rung(this.step(p)); }
  /** a latecomer starts one step under whoever is last */
  late(p: Player) { const rest = this.m.players.filter((q) => q !== p).map((q) => this.step(q)); this.put(p, rest.length ? Math.min(...rest) - 1 : 0); }
  /** no equipment and no GEAR, for anyone */
  bare(p: Player) { p.gear = p.power = 0; p.streak = 0; p.earned = p.earned.map(() => 0); p.bonus = 0; }
  /** The next gun is up in a moment whatever your hands were doing: a reload is forgotten, and a slide, a climb or a held trigger carries on */
  private arm(p: Player) {
    const kit = rung(this.step(p)), w = kit.guns[0]; Object.assign(p, { kit, nextKit: null, carry: kit.guns, mags: [w.magazine], waits: [0], rested: [0], spare: [w.reserve], slot: 0, weapon: w, ammo: w.magazine, swap: LADDER.swap, reload: 0, fireWait: 0, shots: 0, pull: 0, owed: 0, bloom: 0, aim: 0, zoom: 0, bipod: 0, fed: 99, triggerHeld: true });
    p.early.reload = p.early.swap = 0; p.knife = Math.min(p.knife, LADDER.swap); this.bare(p);
  }
  private move(p: Player, by: number) { const from = this.step(p), to = Math.max(0, Math.min(TOP, from + by)); if (to === from) return; this.put(p, to); this.say(by > 0 ? 'up' : 'down', p); if (to === TOP) this.say('knife', p); }
  private say(what: LadderWhat, p: Player) { this.m.events.push({ type: 'ladder', what, who: p.id, step: this.step(p) }); }

  /** somebody died. `weapon` is what did it, by name */
  killed(q: Player, by: Player, weapon: string) {
    if (this.won >= 0) return; const knife = weapon === BLADE.name;
    if (q === by) return this.move(q, -1);
    if (this.step(by) === TOP) { if (knife) { this.m.scores[by.team] = STEPS.length; this.win(by); } } else this.move(by, 1);
    if (knife) this.move(q, -1);
  }
  private win(p: Player) { this.won = p.team; this.say('won', p); this.m.honour(p, 'ladder'); }
  /** out of time: furthest up, then fewest deaths. Level on both and nobody has it */
  judge() { if (this.won >= 0) return; const t = this.best(), p = this.m.players.find((q) => q.team === t); if (p) this.win(p); }
  /** the team in front, or -1 when two are level on both */
  best(): number { const [a, b] = this.order(); return a && (!b || this.m.scores[a.team] !== this.m.scores[b.team] || a.deaths !== b.deaths) ? a.team : -1; }

  /** one player's buttons, before they move */
  drive(p: Player, c: Command): Command {
    const d = { ...c, equip: false, gear: false, swap: false, streak: 0 }; if (p.weapon !== BLADE) return d;
    // with a knife in your hand the trigger swings it. A phone's auto-fire doesn't
    return { ...d, melee: c.melee || (c.fire && !c.assisted), fire: false, aim: false, reload: false };
  }
}
