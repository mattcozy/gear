// Everything Insanity puts on this screen and in your ears: the multiplier and its meter, the clock, the score, perks, power-ups, and what is coming.
import { INSANITY as N } from '../sim/tuning';
import { PERKS, POWERS, SHELF, SURGES, holdAt, nextPerk, stepAt, timesAt, type Breed, type InsanityEvent, type Power, type Surge } from '../sim/insanity';
import { streakOf } from '../sim/streaks';
import { InsaneArt, powerIcon } from '../art/insanity';
import { TAKEN } from '../art/skins';
import { runs } from './runs';
import { sound } from './audio';
import type { Effects } from '../art/effects';
import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import type { Device } from './input';
import type { Hud } from './hud';
import type * as T from 'three';

const LASTS = ['double', 'freeze', 'rage', 'guard'] as const;
/** the small marks for perks, in the order they come */
const GLYPH = ['M7 5h7v14H7zM17 8l3 4-3 4', 'M9 4l-2 8 5 3-1 6M13 9l5 3', 'M12 3v5M12 16v5M3 12h5M16 12h5M12 11.9v.1', 'M12 20S4 14 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 11-8 11z', 'M12 3l8 3c0 8-3 12-8 15-5-3-8-7-8-15z', 'M5 9h12l-3-3M19 15H7l3 3', 'M8 20v-9l2-4 2 4v9zM14 20v-9l2-4 2 4v9z'];
/** who wears what: a big suit for the big ones, a light one for whoever runs */
export const bodyOf = (b: Breed) => (b === 'armored' || b === 'elite' || b === 'shield' ? 'bulwark' : b === 'runner' || b === 'sapper' ? 'cinder' : 'static') as 'bulwark' | 'cinder' | 'static';
export { TAKEN };
const say = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
const again = (e: HTMLElement, c: string) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };

export class InsanityView {
  readonly art = new InsaneArt();
  private bar = document.createElement('div'); private pills = document.createElement('div'); private grab = document.createElement('div'); private shown = ''; private lastPerks = -1; private on = false; private beat = 0; private line = 0; private pop = 0; private roll = 0; private beeps = new Map<number, number>(); private last = 99; private near = '';
  constructor(stage: T.Object3D, private fx: Effects, private hud: Hud) {
    stage.add(this.art.root); this.art.root.visible = false; this.bar.className = 'abs ins'; this.bar.innerHTML = `<time></time><div class="x"><b>×1</b></div><div class="sc"><b>0</b><small></small></div><i class="hold"><s></s></i><p><b></b><span></span></p><div class="perks">${GLYPH.map((d, i) => `<svg viewBox="0 0 24 24" aria-label="${PERKS[i][1]}"><path d="${d}"/></svg>`).join('')}</div>`;
    this.pills.className = 'abs pills'; for (const k of LASTS) { const e = document.createElement('div'); e.dataset.k = k; e.append(powerIcon(k), document.createElement('b'), document.createElement('i')); this.pills.append(e); } this.grab.className = 'abs grab'; hud.root.append(this.bar, this.pills, this.grab);
  }
  begin(m: Match) { const I = m.insanity; this.on = !!I; this.hud.root.classList.toggle('insane', !!I); this.hud.root.classList.remove('over-time'); this.art.root.visible = !!I; this.shown = this.near = ''; this.lastPerks = -1; this.beeps.clear(); this.last = 99; this.roll = 0; this.line = 0; this.grab.classList.remove('on'); if (I) this.art.begin(I); }
  end() { if (!this.on) return; this.on = false; this.hud.root.classList.remove('insane', 'over-time'); this.art.end(); this.art.root.visible = false; sound.drive(false); }

  event(e: InsanityEvent, m: Match) {
    const I = m.insanity; if (!I) return; const s = I.s, H = this.hud;
    if (e.what === 'kill') { H.paid([], e.n, e.n >= 5000); this.pop = 0.22; sound.insane('tick', Math.min(1, s.combo / 60)); }
    else if (e.what === 'chip') { sound.insane('chip', Math.min(1, s.combo / 60)); if (e.at) this.fx.spray({ x: e.at.x, y: e.at.y + 0.5, z: e.at.z }, 4, '#ffc648', 1.6, 0.25, { x: 0, y: 0.6, z: 0 }); }
    else if (e.what === 'take') { sound.ammo(); H.say(e.id === 'Ammo' || e.id === 'GEAR' || SHELF.some((w) => w.name === e.id) ? e.id : (({ frag: 'Frags', tknife: 'Throwing knives', digi: 'Digi-Charges', thermite: 'Thermite', mine: 'Landmines' }) as Record<string, string>)[e.id] ?? '', 1); }
    else if (e.what === 'power') { const k = e.id as Power; sound.insane(k === 'time' ? 'time' : 'power'); if (k === 'turret' || k === 'rats') H.say(`${POWERS[k]} ready`, 1.6); else H.title(POWERS[k]); if (e.at) this.fx.ring(e.at, '#ffc648', 1.4); }
    else if (e.what === 'step') { again(this.bar, 'up'); sound.insane('step', e.n / (N.steps.length - 1)); }
    else if (e.what === 'perk') { sound.insane('perk'); this.tell(e.id, 2.4); }
    else if (e.what === 'gear') { sound.insane('gear'); this.tell(`GEAR: ${e.id}`, 2.4); }
    else if (e.what === 'lost') { sound.insane('lost'); again(this.bar, 'lost'); H.say('Combo lost', 1.4); }
    else if (e.what === 'overtime') { sound.insane('over'); sound.drive(true); H.root.classList.add('over-time'); H.title('Overtime', 'Lose the combo and it’s over'); }
    else if (e.what === 'surge') { sound.insane('surge'); H.title(SURGES[e.id as Surge]); }
    else if (e.what === 'come') { if (e.id !== 'infantry' && e.at) sound.warn(e.id as Breed, e.at); }
    else if (e.what === 'fuse') { if (e.at) sound.warn('sapper', e.at); this.beeps.set(e.n, 0); }
    else if (e.what === 'still') { H.say('Keep moving', 2.2); sound.insane('still'); }
    else if (e.what === 'deploy') H.say(`${streakOf(e.id).name} deployed`, 1.2);
    else if (e.what === 'toss' && e.at) sound.beep(e.at);
  }
  /** a line under the meter, in place of what comes next */
  private tell(t: string, long: number) { this.line = long; const p = this.bar.children[4]; say(p.children[0], ''); say(p.children[1], t); again(p as HTMLElement, 'new'); }

  /** an enemy's extra kit, right after the body */
  dress(m: Match, p: Player, bones: T.Matrix4[]) { const I = m.insanity!, b = I.s.bodies[p.id]; if (!b) return; const k = b.breed !== 'sapper' ? 0 : b.fuse > 0 ? (Math.sin(b.fuse * 60) > 0 ? 1 : 0) : 0.25 + 0.25 * Math.sin(m.time * (Math.hypot(p.x - I.me.x, p.z - I.me.z) < 12 ? 16 : 6)); this.art.dress(b.breed, bones, p.boost?.size ?? 1, k); }

  update(m: Match, me: Player, cam: T.Camera, device: Device, dt: number) {
    const I = m.insanity; if (!I) return; const s = I.s, live = m.phase === 'live'; this.art.update(I, cam, dt); if (this.pop > 0) this.pop -= dt; this.beat += dt;
    // sappers: the closer, the quicker
    for (const p of I.foes) if (I.breed(p) === 'sapper') { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d > 22) continue; const t = (this.beeps.get(p.id) ?? 0) - dt; if (t <= 0 && dt) { sound.beep(p); this.beeps.set(p.id, s.bodies[p.id].fuse > 0 ? 0.09 : Math.max(0.16, d * 0.045)); } else this.beeps.set(p.id, t); }
    this.roll += (s.score - this.roll) * Math.min(1, dt * 12); if (Math.abs(s.score - this.roll) < 1) this.roll = s.score; const c = Math.max(0, Math.ceil(m.phase === 'warmup' ? N.clock : s.clock)), step = stepAt(s.combo), [time, x, sc, hold, p, perks] = [...this.bar.children] as HTMLElement[];
    if (live && !s.overtime && c <= 10 && c !== this.last) { this.last = c; if (c > 0) sound.insane('clock'); }
    hold.style.setProperty('--k', (s.combo || s.overtime ? Math.max(0, Math.min(1, s.hold / (s.overtime ? I.full : holdAt(s.combo)))) : 0).toFixed(3)); x.style.scale = this.pop > 0 ? String(1 + this.pop * 0.6) : ''; if (this.line > 0) { this.line -= dt; if (this.line <= 0) this.shown = ''; }
    const key = [c, s.overtime, s.combo, Math.round(this.roll), s.perks, s.freeze > 0].join(); if (key !== this.shown) {
      this.shown = key; say(time, s.overtime ? 'OT' : `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`); time.classList.toggle('late', !s.overtime && c <= 15); say(x.children[0], `×${timesAt(s.combo)}`); this.bar.style.setProperty('--heat', (step / (N.steps.length - 1)).toFixed(2)); this.bar.classList.toggle('hot', step >= 6); this.bar.classList.toggle('ice', s.freeze > 0);
      say(sc.children[0], Math.round(this.roll).toLocaleString('en-US')); const best = runs(m.map.id).score; say(sc.children[1], best && s.score > best ? 'New best' : best ? `Best ${short(best)}` : 'Score'); sc.classList.toggle('best', !!best && s.score > best);
      const n = nextPerk(s.perks), g = I.gearAt(s.handed); if (this.line <= 0) { p.classList.remove('new'); say(p.children[0], s.combo ? `${s.combo} combo` : ''); say(p.children[1], n ? `${n.name} at ${n.at}` : `GEAR at ${g}`); }
    }
    if (s.perks !== this.lastPerks) { [...perks.children].forEach((e, i) => { e.classList.toggle('on', i < s.perks); if (i === s.perks - 1 && this.lastPerks >= 0) again(e as unknown as HTMLElement, 'got'); }); this.lastPerks = s.perks; }
    LASTS.forEach((k, i) => { const e = this.pills.children[i] as HTMLElement, v = s[k], on = v > 0; if (e.classList.contains('on') !== on) e.classList.toggle('on', on); if (on) { say(e.children[1], String(Math.ceil(v))); e.style.setProperty('--k', (v / N.lasts[k]).toFixed(2)); } });
    const at = live ? I.offer(me) : -1, w = at >= 0 ? SHELF[s.spots[at].item] : null, near = w ? w.id + device + me.carry.length : ''; if (near !== this.near) { this.near = near; this.grab.classList.toggle('on', !!w); const b = this.hud.btn?.use; b?.classList.toggle('near', !!w); if (w) { this.grab.innerHTML = `${device === 'touch' ? '' : `${device === 'pad' ? 'Hold <kbd>X</kbd>' : '<kbd>F</kbd>'} `}<b>${w.name}</b>${me.carry.length > 1 ? `<span>for ${me.weapon.name}</span>` : ''}`; if (b) { b.innerHTML = `<svg viewBox="0 0 24 24" class="gi"><path d="M12 4v10M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4"/></svg><em>${me.carry.length > 1 ? 'Swap' : 'Take'}</em>`; b.setAttribute('aria-label', `Take the ${w.name}`); } } }
  }
  /** loot and power-ups on the radar */
  radar(g: CanvasRenderingContext2D, m: Match) { const I = m.insanity; if (!I) return; I.picks.forEach((k, i) => { if (k.kind === 'power' || I.s.spots[i].wait > 0) return; g.fillStyle = k.kind === 'gear' ? '#ffb42e' : '#e9e6dc'; g.globalAlpha = 0.85; const r = k.kind === 'gun' ? 0.75 : 0.5; g.fillRect(k.x - r, k.z - r, r * 2, r * 2); }); g.globalAlpha = 1; for (const b of I.s.boons) { g.fillStyle = '#ffc648'; g.beginPath(); g.arc(b.x, b.z, 1.15 + Math.sin(this.beat * 6) * 0.3, 0, 7); g.fill(); } }
}
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
