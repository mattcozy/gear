// Everything Insanity puts on this screen and in your ears: the multiplier and its meter, the clock, the score, perks, power-ups, and what is coming.
import { INSANITY as N } from '../sim/tuning';
import { PERKS, POWERS, SHELF, STYLES, SURGES, holdAt, nextPerk, stepAt, timesAt, type Breed, type InsanityEvent, type Power, type Style, type Surge } from '../sim/insanity';
import { streakOf } from '../sim/streaks';
import { InsaneArt, powerIcon } from '../art/insanity';
import { TAKEN } from '../art/skins';
import { augIcon } from '../ui/icons';
import { runs } from './runs';
import { sound } from './audio';
import type { Effects } from '../art/effects';
import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import type { Device } from './input';
import type { Hud } from './hud';
import { Vector3 } from 'three';
import type * as T from 'three';

const LASTS = ['double', 'freeze', 'rage', 'guard'] as const;
/** who wears what: a big suit for the big ones, a light one for whoever runs */
export const bodyOf = (b: Breed) => (b === 'armored' || b === 'elite' || b === 'shield' ? 'bulwark' : b === 'runner' || b === 'sapper' ? 'cinder' : 'static') as 'bulwark' | 'cinder' | 'static';
export { TAKEN };
/** what each Augment does, short enough to read mid-fight */
const DOES: Record<string, string> = { bearings: 'You reload and swap faster', carbon: 'You never run out of sprint', draw: 'Gun up instantly after a sprint', evasion: 'Slide further, and shoot while sliding', adrenal: 'Badly hurt? You speed up and heal sooner', loads: 'Your bullets go through walls', mesh: 'Blasts hurt you much less', salvage: 'Every second kill gives equipment back', reflex: 'You slap grenades back' };
const GIVES: Record<Power, string> = { time: 'More time on the clock', ammo: 'Every gun is full', double: 'All points doubled for 15 seconds', freeze: 'Your combo can’t run out for 8 seconds', rage: 'Double damage for 12 seconds', guard: 'Nothing hurts you for 7 seconds', turret: 'Tap the gold button to put it down', rats: 'Tap the gold button to send them' };
const MEET: Partial<Record<Breed, string>> = { runner: 'Yellow: Runner. Fast, with a knife', armored: 'Purple: Armored. Aim for the head', shield: 'Blue: Shield. Get behind it', sapper: 'Orange: Sapper. Shoot it before it reaches you', elite: 'Pink: Elite. Kill it for a power-up' };
/** the first few runs explain themselves, one thing at a time */
const TIPS: [at: number, text: string][] = [[0.3, 'Grab a better gun. Names float above them'], [5, 'Kills build your combo. Every kill is worth more'], [11, 'Here they come. Don’t let the bar run out'], [20, 'Gold marks are ammo. White marks are guns'], [30, 'Supply drops add time. Follow the marker'], [42, 'Keep moving. Spots refill once you leave them'], [52, 'Headshots, slides, jumps, long shots: mix it up to fill Overdrive']];
const say = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; };
const again = (e: HTMLElement, c: string) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };

export class InsanityView {
  readonly art = new InsaneArt();
  private bar = document.createElement('div'); private pills = document.createElement('div'); private grab = document.createElement('div'); private shown = ''; private lastPerks = -1; private on = false; private beat = 0; private line = 0; private pop = 0; private roll = 0; private beeps = new Map<number, number>(); private last = 99; private near = ''; private tip = document.createElement('div'); private way = document.createElement('div'); private teach = false; private said = 0; private tipT = 0; private met = new Set<Breed>(); private v = new Vector3();
  /** the last few ways you did it, and the edge of the screen while Overdrive runs */ private flair = document.createElement('div'); private edge = document.createElement('div'); private flairT = 0; private driving = false;
  constructor(stage: T.Object3D, private fx: Effects, private hud: Hud) {
    stage.add(this.art.root); this.art.root.visible = false; this.bar.className = 'abs ins'; this.bar.innerHTML = `<time></time><div class="x"><b>×1</b></div><div class="sc"><b>0</b><small></small></div><div class="fuse"><s></s></div><p><b></b><span></span></p><div class="perks">${PERKS.map(([id, name]) => `<i aria-label="${name}">${augIcon(id)}</i>`).join('')}</div><div class="odrive"><s></s><em>Overdrive</em></div>`; this.flair.className = 'abs iflair'; this.edge.className = 'abs iedge';
    this.pills.className = 'abs pills'; for (const k of LASTS) { const e = document.createElement('div'); e.dataset.k = k; e.append(powerIcon(k), document.createElement('b'), document.createElement('i')); this.pills.append(e); } this.grab.className = 'abs grab'; this.tip.className = 'abs itip'; this.way.className = 'abs iway'; this.way.innerHTML = '<i></i><b></b><span></span>'; hud.root.append(this.edge, this.flair, this.bar, this.pills, this.grab, this.tip, this.way);
  }
  begin(m: Match) { const I = m.insanity; this.on = !!I; this.hud.root.classList.toggle('insane', !!I); this.hud.root.classList.remove('over-time'); this.art.root.visible = !!I; this.flair.replaceChildren(); this.flairT = 0; this.driving = false; this.hud.root.classList.remove('odriving'); this.shown = this.near = ''; this.lastPerks = -1; this.beeps.clear(); this.last = 99; this.roll = 0; this.line = 0; this.grab.classList.remove('on'); this.tip.classList.remove('on'); this.way.classList.remove('on'); this.said = this.tipT = 0; this.met.clear(); this.teach = !!I && runs(m.map.id).runs < 5; if (I) this.art.begin(I); }
  private hint(t: string, long = 3.6) { this.tip.textContent = t; this.tipT = long; again(this.tip, 'on'); }
  end() { if (!this.on) return; this.on = false; this.hud.root.classList.remove('insane', 'over-time', 'odriving'); this.art.end(); this.art.root.visible = false; }

  event(e: InsanityEvent, m: Match) {
    const I = m.insanity; if (!I) return; const s = I.s, H = this.hud;
    if (e.what === 'kill') { H.paid([], e.n, e.n >= 5000); this.pop = 0.22; sound.insane('tick', Math.min(1, s.combo / 60)); }
    else if (e.what === 'chip') { sound.insane('chip', Math.min(1, s.combo / 60)); if (e.at) this.fx.spray({ x: e.at.x, y: e.at.y + 0.5, z: e.at.z }, 4, '#ffc648', 1.6, 0.25, { x: 0, y: 0.6, z: 0 }); }
    else if (e.what === 'take') { sound.ammo(); H.say(e.id === 'Ammo' || e.id === 'GEAR' || SHELF.some((w) => w.name === e.id) ? e.id : (({ frag: 'Frags', tknife: 'Throwing knives', digi: 'Digi-Charges', thermite: 'Thermite', mine: 'Landmines' }) as Record<string, string>)[e.id] ?? '', 1); }
    else if (e.what === 'power') { const k = e.id as Power; sound.insane(k === 'time' ? 'time' : 'power'); H.title(k === 'turret' || k === 'rats' ? `${POWERS[k]} ready` : POWERS[k], GIVES[k]); if (e.at) this.fx.ring(e.at, '#ffc648', 1.4); }
    else if (e.what === 'step') { again(this.bar, 'up'); sound.insane('step', e.n / (N.steps.length - 1)); }
    else if (e.what === 'perk') { sound.insane('perk'); if (s.drive > 0) this.tell(`Augment: ${e.id}`, 2.4); else H.title(e.id, DOES[PERKS[e.n][0]]); }
    else if (e.what === 'gear') { sound.insane('gear'); this.tell(`GEAR: ${e.id}`, 2.4); }
    else if (e.what === 'lost') { sound.insane('lost'); again(this.bar, 'lost'); H.say('Combo lost', 1.4); }
    else if (e.what === 'overtime') { sound.insane('over'); H.root.classList.add('over-time'); H.title('Overtime', 'Lose the combo and it’s over'); }
    else if (e.what === 'surge') { sound.insane('surge'); if (s.drive > 0) H.say(SURGES[e.id as Surge], 1.8); else H.title(SURGES[e.id as Surge]); }
    else if (e.what === 'style') { const all = e.id.split(',') as Style[]; this.flairT = 1.5; this.flair.replaceChildren(); for (const k of all.slice(0, 3)) { const d = document.createElement('b'); d.textContent = STYLES[k][0]; this.flair.append(d); } if (e.n && !s.overtime) { const d = document.createElement('i'); d.textContent = '+ time'; this.flair.append(d); } if (all.length > 1) sound.insane('step', Math.min(1, all.length / 4)); }
    else if (e.what === 'drive') { this.line = 0; sound.insane('surge'); sound.insane('power'); H.title('Overdrive', 'Free ammo and double points'); this.fx.ring(I.me, '#ffc648', 2.2); }
    else if (e.what === 'arc') { const [x, y, z] = e.id.split(',').map(Number); if (e.at) { this.fx.tracer({ x, y, z }, e.at); this.fx.spray(e.at, 7, '#ffd25e', 4.5, 0.3, { x: 0, y: 0.5, z: 0 }); } }
    else if (e.what === 'driven') { const n = +e.id; if (n > 1) { H.title(`${n} kills`, `Overdrive pays ${e.n.toLocaleString('en-US')}`); sound.insane('perk'); } }
    else if (e.what === 'caught') { sound.insane('lost'); again(this.bar, 'lost'); H.say('You fell. Combo lost', 2); }
    else if (e.what === 'dropped') { sound.insane('surge'); H.say(`Supply drop: +${N.dropTime} seconds and ${POWERS[e.id as Power].toLowerCase()}`, 2.6); }
    else if (e.what === 'supply') sound.insane('time');
    else if (e.what === 'come') { const b = e.id as Breed; if (this.teach && MEET[b] && !this.met.has(b) && s.seconds > 12) { this.met.add(b); this.hint(MEET[b]!, 4); } }
    else if (e.what === 'fuse') { this.beeps.set(e.n, 0); }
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
    if (this.tipT > 0 && (this.tipT -= dt) <= 0) this.tip.classList.remove('on'); if (this.teach && live && this.said < TIPS.length && s.seconds >= TIPS[this.said][0]) this.hint(TIPS[this.said++][1]);
    if (this.flairT > 0 && (this.flairT -= dt) <= 0) this.flair.replaceChildren(); const on = live && s.drive > 0, od = this.bar.children[6] as HTMLElement; if (on !== this.driving) { this.driving = on; this.hud.root.classList.toggle('odriving', on); say(od.children[1], on ? 'Overdrive on' : 'Overdrive'); } od.style.setProperty('--k', (on ? Math.min(1, s.drive / N.drive.lasts) : Math.min(1, s.charge / I.need)).toFixed(3));
    // the way to the supply drop: on it when it is in view, at the edge nearest to it when it isn't
    const far = live ? s.boons.find((b) => b.far) : undefined; this.way.classList.toggle('on', !!far); if (far) {
      const v = this.v.set(far.x, far.y + 1.6, far.z).project(cam), back = v.z > 1; const edge = device === 'touch' ? 0.66 : 0.86, off = back || Math.abs(v.x) > edge; /* never down where the thumbs are */ const x = off ? Math.sign((back ? -v.x : v.x) || 1) * edge : v.x, y = off ? 0.34 : Math.max(0.02, Math.min(0.5, v.y)); this.way.classList.toggle('off', off);
      this.way.style.left = `${(x * 50 + 50).toFixed(1)}%`; this.way.style.top = `${(50 - y * 50).toFixed(1)}%`; say(this.way.children[1], `+${N.dropTime}s`); say(this.way.children[2], `${Math.round(Math.hypot(far.x - me.x, far.z - me.z))} m`);
    }
    // sappers: the closer, the quicker
    for (const p of I.foes) if (I.breed(p) === 'sapper') { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d > 22) continue; const t = (this.beeps.get(p.id) ?? 0) - dt; if (t <= 0 && dt) { sound.beep(p); this.beeps.set(p.id, s.bodies[p.id].fuse > 0 ? 0.09 : Math.max(0.16, d * 0.045)); } else this.beeps.set(p.id, t); }
    this.roll += (s.score - this.roll) * Math.min(1, dt * 12); if (Math.abs(s.score - this.roll) < 1) this.roll = s.score; const c = Math.max(0, Math.ceil(m.phase === 'warmup' ? N.clock : s.clock)), step = stepAt(s.combo), [time, x, sc, hold, p, perks] = [...this.bar.children] as HTMLElement[];
    if (live && !s.overtime && c <= 10 && c !== this.last) { this.last = c; if (c > 0) sound.insane('clock'); }
    hold.style.setProperty('--k', (s.combo || s.overtime ? Math.max(0, Math.min(1, s.hold / (s.overtime ? I.full : holdAt(s.combo)))) : 0).toFixed(3)); x.style.scale = this.pop > 0 ? String(1 + this.pop * 0.6) : ''; if (this.line > 0) { this.line -= dt; if (this.line <= 0) this.shown = ''; }
    const key = [c, s.overtime, s.combo, Math.round(this.roll), s.perks, s.freeze > 0].join(); if (key !== this.shown) {
      this.shown = key; say(time, s.overtime ? 'OT' : `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`); time.classList.toggle('late', !s.overtime && c <= 15); say(x.children[0], `×${timesAt(s.combo)}`); this.bar.style.setProperty('--heat', (step / (N.steps.length - 1)).toFixed(2)); this.bar.classList.toggle('blaze', step >= 6); this.bar.classList.toggle('ice', s.freeze > 0);
      say(sc.children[0], Math.round(this.roll).toLocaleString('en-US')); const best = runs(m.map.id).score; say(sc.children[1], best && s.score > best ? 'New best' : best ? `Best ${short(best)}` : 'Score'); sc.classList.toggle('best', !!best && s.score > best);
      const n = nextPerk(s.perks), g = I.gearAt(s.handed); if (this.line <= 0) { p.classList.remove('new'); say(p.children[0], s.combo ? `${s.combo} combo` : ''); say(p.children[1], n ? `${n.name} at ${n.at}` : `GEAR at ${g}`); }
    }
    if (s.perks !== this.lastPerks) { [...perks.children].forEach((e, i) => { e.classList.toggle('on', i < s.perks); if (i === s.perks - 1 && this.lastPerks >= 0) again(e as unknown as HTMLElement, 'fresh'); }); this.lastPerks = s.perks; }
    LASTS.forEach((k, i) => { const e = this.pills.children[i] as HTMLElement, v = s[k], on = v > 0; if (e.classList.contains('on') !== on) e.classList.toggle('on', on); if (on) { say(e.children[1], String(Math.ceil(v))); e.style.setProperty('--k', (v / N.lasts[k]).toFixed(2)); } });
    const at = live ? I.offer(me) : -1, w = at >= 0 ? SHELF[s.spots[at].item] : null, near = w ? w.id + device + me.carry.length : ''; if (near !== this.near) { this.near = near; this.grab.classList.toggle('on', !!w); const b = this.hud.btn?.use; b?.classList.toggle('near', !!w); if (w) { this.grab.innerHTML = `${device === 'touch' ? '' : `${device === 'pad' ? 'Hold <kbd>X</kbd>' : '<kbd>F</kbd>'} `}<b>${w.name}</b>${me.carry.length > 1 ? `<span>for ${me.weapon.name}</span>` : ''}`; if (b) { b.innerHTML = `<svg viewBox="0 0 24 24" class="gi"><path d="M12 4v10M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4"/></svg><em>${me.carry.length > 1 ? 'Swap' : 'Take'}</em>`; b.setAttribute('aria-label', `Take the ${w.name}`); } } }
  }
  /** loot and power-ups on the radar */
  radar(g: CanvasRenderingContext2D, m: Match) {
    const I = m.insanity; if (!I) return; const a = m.insanity!.me.yaw; I.picks.forEach((k, i) => { if (k.kind === 'power' || I.s.spots[i].wait > 0) return; g.save(); g.translate(k.x, k.z); g.rotate(-a); g.scale(1.35, 1.35);
      if (k.kind === 'gun') { g.fillStyle = '#ffffff'; g.fillRect(-1.5, -0.55, 2.9, 0.6); g.fillRect(-1.5, -0.2, 0.75, 0.9); g.fillRect(-0.1, 0, 0.5, 0.95); } else if (k.kind === 'ammo') { g.fillStyle = '#ffc648'; for (const x of [-0.95, -0.25, 0.45]) g.fillRect(x, -0.75, 0.48, 1.5); } else { g.fillStyle = '#8fbf87'; g.beginPath(); g.arc(0, 0, 0.6, 0, 7); g.fill(); } g.restore(); });
    for (const b of I.s.boons) { g.fillStyle = b.far ? '#ffffff' : '#ffc648'; g.beginPath(); g.arc(b.x, b.z, (b.far ? 1.9 : 1.15) + Math.sin(this.beat * 6) * 0.35, 0, 7); g.fill(); if (b.far) { g.fillStyle = '#ffae2b'; g.beginPath(); g.arc(b.x, b.z, 1.15, 0, 7); g.fill(); } }
  }
}
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
