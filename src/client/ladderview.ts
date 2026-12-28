// Everything Gun Ladder puts on this screen: your step, the gun in your hands and the one after it, and how far up the best of the others is.
import { STEPS, TOP, rung, type LadderEvent } from '../sim/ladder';
import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import type { Hud } from './hud';
import { sound } from './audio';
import { actionIcon } from '../ui/icons';

export const stepOf = (score: number) => Math.min(STEPS.length, score + 1);
export class LadderView {
  private bar = document.createElement('div'); private shown = ''; private pop = 0;
  constructor(private hud: Hud) {
    this.bar.className = 'abs ld'; this.bar.innerHTML = `<section class="me"><small>Step</small><b></b></section><time></time><section class="top"><small></small><b></b></section><div class="rungs">${'<i></i>'.repeat(STEPS.length)}</div><p><b></b><span></span></p>`;
    this.bar.addEventListener('pointerdown', (e) => { e.preventDefault(); hud.onScoreTap(); }); hud.root.append(this.bar);
  }
  begin(m: Match) { this.shown = ''; this.hud.root.classList.toggle('ladder', !!m.ladder); this.hud.root.classList.remove('bladed'); }
  end() { this.hud.root.classList.remove('ladder', 'bladed'); this.trigger(false); }
  /** on the last step the phone's fire button is the knife */
  private trigger(knife: boolean) { const b = this.hud.root.querySelector<HTMLElement>('.tb.fire'); if (b && b.dataset.knife !== String(knife)) { b.dataset.knife = String(knife); b.innerHTML = actionIcon(knife ? 'knife' : 'fire'); b.setAttribute('aria-label', knife ? 'Knife' : 'Fire'); } }
  event(e: LadderEvent, m: Match, me: Player) {
    const mine = e.who === me.id, by = m.get(e.who);
    if (e.what === 'up') { sound.ladder('up', e.step / TOP); this.pop = 0.5; if (e.step < TOP) this.hud.say(rung(e.step).guns[0].name, 1.1); }
    else if (e.what === 'down') { sound.ladder('down'); this.hud.say('Down a step', 1.8); }
    else if (e.what === 'knife') { sound.ladder('knife'); this.hud.title(mine ? 'You’re on the knife' : `${by?.name ?? 'Somebody'} is on the knife`, mine ? 'One knife kill wins it' : 'One knife kill and they win'); }
  }
  update(m: Match, me: Player, dt: number) {
    const L = m.ladder; if (!L) return; if (this.pop > 0 && (this.pop -= dt) <= 0) this.bar.classList.remove('pop'); else if (this.pop > 0) this.bar.classList.add('pop');
    const mine = L.step(me), other = L.order(m.players.filter((p) => p !== me))[0], best = other ? L.step(other) : -1, c = Math.max(0, Math.ceil(m.phase === 'warmup' ? m.rules.seconds : m.clock)), late = m.phase === 'live' && c <= 30, s = [mine, best, other?.name, c].join(); if (s === this.shown) return; this.shown = s;
    const [a, time, b, rungs, p] = [...this.bar.children] as HTMLElement[], put = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
    put(a.children[1], `${mine + 1}/${STEPS.length}`); put(time, `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`); time.classList.toggle('late', late); put(b.children[0], other?.name ?? ''); put(b.children[1], other ? String(best + 1) : ''); b.classList.toggle('ahead', best > mine);
    [...rungs.children].forEach((r, i) => { r.className = (i <= mine ? 'up' : '') + (i === best ? ' lead' : '') + (i === mine ? ' at' : ''); });
    this.hud.root.classList.toggle('bladed', mine === TOP); this.trigger(mine === TOP); put(p.children[0], rung(mine).guns[0].name); put(p.children[1], mine < TOP ? `Next: ${rung(mine + 1).guns[0].name}` : 'Win with it'); this.bar.setAttribute('aria-label', `You are on step ${mine + 1} of ${STEPS.length}.${other ? ` ${other.name} is on ${best + 1}.` : ''}`);
  }
}
