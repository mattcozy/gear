import { RUNGS, TOP } from '../sim/ladder';
import { stepOf } from './ladderview';
import { solo } from '../sim/match';
import { smokeBetween } from '../sim/smoke';
import { FELL, type Match, type Rules } from '../sim/match';
import * as T from 'three';
import type { Player } from '../sim/player';
import { spreadOf } from '../sim/player';
import type { GameMap } from '../sim/dockyard';
import type { Device, TouchButtons } from './input';
import { sound } from './audio';
import { EQUIPMENT, GEARS, carried, equipOf, gearOf } from '../sim/kit';
import { KILL_POINTS, MEDALS, medalOf, type MedalId } from '../sim/medals';
import { STREAKS, streakOf, type StreakId } from '../sim/streaks';
import { TOP as BIG } from '../sim/kit';
import { LADDER, HEALTH, LOCK } from '../sim/tuning';
import { Q } from '../art/materials.js';
import type { Act } from './onebutton';
import { gunPicture, gunThumb } from '../art/gunpic';
import { gearHands } from '../sim/gear';
import { actionIcon, equipIcon, gearIcon, medalBadge, streakIcon } from '../ui/icons';
import { paintName } from './tint';

/** start an animation again from the top */
const again = (e: Element, cls: string) => { e.classList.remove(cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); };
const add = (cls: string, html = '') => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; return e; };
/** while you fly, drive or aim something: which, metres up, seconds left, and health or reload from 0 to 1 */
export interface Seat { kind: StreakId; high: number; left: number; health?: number; reload?: number }
const SEATS: Partial<Record<StreakId, { fire: string; bar: string }>> = { hellfall: { fire: 'Fire to split', bar: '' }, nest: { fire: 'Fire to shoot. One hit kills', bar: '' }, gunner: { fire: 'Fire to shoot. Rounds explode', bar: 'Heat' }, hotwire: { fire: 'Fire the cannon', bar: 'Health' } };
interface Blip { x: number; z: number; t: number; far?: boolean }

/** what sits in the middle of each view. A tenth of the short side is 10 units */
const RETICLE: Record<string, string> = {
  nest: `<path d="M-78 0H-14M14 0H78M0 14V78M0-78V-14"/><path d="M-7 0H7M0-7V7" class="fine"/><path d="${[1, 2, 3, 4].map((i) => `M-3 ${14 + i * 8}h6M${14 + i * 8}-3v6M${-14 - i * 8}-3v6`).join('')}" class="fine"/><circle r="1" class="dot"/>`,
  gunner: '<path d="M-26-16V-26H-16M26-16V-26H16M-26 16V26H-16M26 16V26H16"/><path d="M-60 0H-10M10 0H60M0 10V34M0-34V-10"/><path d="M-60-4v8M60-4v8" class="fine"/><circle r="1.4" class="dot"/>',
  hotwire: '<path d="M-14 12L0 0 14 12"/><path d="M-9 24L0 15 9 24M-6 35l6-6 6 6" class="fine"/><path d="M-84-52V-64H-72M84-52V-64H72M-84 52V64H-72M84 52V64H72"/>',
};

/** the gun behind a kill. On the ladder it has already been handed in for the next one */
const gunIn = (by: Player, name: string) => by.kit.guns.find((w) => w.name === name) ?? RUNGS.slice(0, TOP).map((k) => k.guns[0]).find((w) => w.name === name);
export class Hud {
  readonly root = document.getElementById('hud')!;
  private cross = add('cross', '<i></i><i></i><i></i><i></i>'); private mark = add('mark', '<svg viewBox="0 0 34 34"><path class="x" d="M5 5l7 7M29 5l-7 7M5 29l7-7M29 29l-7-7"/><path class="h" d="M17 1.5v5M17 32.5v-5M1.5 17h5M32.5 17h-5"/><path class="b" d="M9 9h5M9 9v5M25 9h-5M25 9v5M9 25h5M9 25v-5M25 25h-5M25 25v-5"/></svg>'); private ring = add('ring', '<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/></svg>');
  /** a player's name colour from GEAR Cases, or '' */ tint: (p: Player) => string = () => ''; private feed = add('feed'); private ammo = add('ammo', '<b></b><i></i><span></span>'); private lens = add('lens', '<i></i><i></i><s></s><b></b>'); private slots = add('slots', '<div class="slot equip"><b></b><em></em><kbd></kbd></div><div class="slot gear"><b></b><em></em><i></i><kbd></kbd></div>'); private note = add('note'); private name = add('name', '<b></b><span></span>'); private score = add('score', '<b class="mate">0</b><time></time><b class="foe">0</b>'); private table = add('table'); private final = add('final', '<b></b><span></span>'); private timer = add('timer'); private tags: HTMLElement[] = []; private team = 0; /** a match with a score */ private tdm = false; private ffa = false; private boardOn = false; private boardT = 0; private counted = 0; private scoreText = '';
  btn: TouchButtons | null = null; private held = false; private gearText = ''; private knifeT = 0;
  /** your rank icon, set as a match starts */ badge = '';
  private tenBox = add('lastten'); private ten = 99;
  /** the GEAR slot: ready, going on, running down, or used */
  private gearSlot(me: Player, device: Device) {
    // Purist: the slot holds the piece of equipment that stands in for GEAR, and how many are left
    if (me.alt) { const e = EQUIPMENT[me.alt - 1], n = me.altLeft, slot = this.slots.children[1] as HTMLElement, all = this.btn ? [slot, this.btn.gear] : [slot], key = 'alt' + e.id + n + device; if (key === this.gearText) return; this.gearText = key; const many = n > 1 && n < 99 ? String(n) : ''; slot.children[0].innerHTML = equipIcon(e.id); slot.children[1].textContent = many; if (this.btn) this.btn.gear.innerHTML = equipIcon(e.id) + (many && `<em>${many}</em>`); for (const x of all) { x.style.setProperty('--k', '0'); x.setAttribute('aria-label', e.name); x.classList.remove('rigging', 'on', 'have', 'spent', 'again'); x.classList.add(n > 0 ? 'have' : 'spent'); } return; }
    const G = gearOf(me.kit.gear), on = me.active > 0, state = me.rig >= 0 ? 'rigging' : on ? 'on' : me.power > 0 ? 'have' : 'spent', left = on ? Math.ceil(me.active) : 0, slot = this.slots.children[1] as HTMLElement, hooks = G.id === 'winch' ? me.hooks : -1, key = state + left + G.id + device + hooks, k = on ? me.active / G.time : me.rig >= 0 ? me.rig / G.rig : 0, all = this.btn ? [slot, this.btn.gear] : [slot];
    for (const e of all) e.style.setProperty('--k', k.toFixed(3)); if (key === this.gearText) return; this.gearText = key; /* the winch counts the hooks you have left. The ring shows its time */ const time = !on ? '' : hooks < 0 ? String(left) : '\u00d7' + hooks;
    slot.children[0].innerHTML = gearIcon(G.id); slot.children[1].textContent = time; if (this.btn) this.btn.gear.innerHTML = gearIcon(G.id) + (on ? `<em>${time}</em>` : '');
    // the belt and the winch are pressed again and again, so they stay lit
    for (const e of all) { e.setAttribute('aria-label', G.name); e.classList.remove('rigging', 'on', 'have', 'spent', 'again'); e.classList.add(state); e.classList.toggle('again', on && (G.id === 'snapback' || (G.id === 'winch' && me.hooks > 0))); }
  }
  /** a tap on the score opens the scoreboard on phones */
  onScoreTap: () => void = () => {}; /** a tap on one of the killstreaks */ onStreak: (i: number) => void = () => {};
  /** Cancel, while choosing a spot on a phone */ onCancel: () => void = () => {};
  private runs = add('runs'); private seeker = add('seeker', '<i></i><i></i><i></i><i></i><b></b><span>Fire to split</span>'); private runText = '';
  /** what this life has earned so far, and what is ready to use. The fourth is one from a crate, the fifth Singularity once earned */
  private streaks(me: Player) {
    const has = me.kit.streaks, key = [me.streak, me.earned, has, me.bonus, me.top, this.device].join('/'); if (key === this.runText) return; this.runText = key;
    for (let i = 0; i < 5; i++) {
      const e = this.runs.children[i] as HTMLElement, s = this.streakAt(me, i), n = i < 3 ? me.earned[i] : 1; e.classList.toggle('off', !s); if (!s) continue;
      if (e.dataset.s !== s.id) { e.dataset.s = s.id; e.setAttribute('aria-label', s.name); e.innerHTML = streakIcon(s.id) + '<em></em><kbd></kbd>'; }
      e.classList.toggle('have', n > 0); e.classList.toggle('next', !n && s.kills - me.streak === 1); e.children[2].textContent = n > 0 ? this.key(me, i) : ''; e.style.setProperty('--k', String(Math.min(1, me.streak / s.kills))); e.children[1].textContent = n > 1 ? '×' + n : n ? '' : String(Math.max(0, s.kills - me.streak) || '');
    }
  }
  /** what to press for a killstreak. A controller has two ways in: right for the biggest you hold, left for the smallest */
  private key(me: Player, i: number) { if (this.device === 'touch') return ''; if (this.device === 'mouse') return String(3 + i); const all = me.earned.map((n, k) => (n > 0 ? k : -1)).filter((k) => k >= 0), best = me.top ? 4 : all.length ? all[all.length - 1] : 3, low = all.length ? all[0] : me.bonus ? 3 : 4; return i === best ? '►' : i === low ? '◄' : ''; }
  /** the streak on each of the five */
  private streakAt(me: Player, i: number) { return i < 3 ? streakOf(me.kit.streaks[i]) : i === 3 ? STREAKS[me.bonus - 1] ?? null : me.top ? BIG : null; }
  /* ---------- the offer: something of yours is ready, and this is how to use it ----------
     It comes up in the middle when you earn a streak, again when you come back to life still holding one, and now and then while it goes unused. GEAR gets the same at the start of each life. */
  private offerBox = document.createElement('button'); private offerT = 0; private offered = -2; private idleT = 0; private lived = false; /** a streak has been waiting: played once, softly */ onWaiting: () => void = () => {}; onGear: () => void = () => {};
  offer(i: number, seconds = 5, again = false) {
    const me = this.me; if (!me || this.root.classList.contains('flying')) return; const G = gearOf(me.kit.gear), s = i < 0 ? null : this.streakAt(me, i); if (i >= 0 && !s) return; const B = this.offerBox, k = i < 0 ? (this.device === 'mouse' ? 'Q' : 'LB') : this.key(me, i), t = this.device === 'touch';
    this.offered = i; this.offerT = seconds; this.idleT = 0; B.innerHTML = `${i < 0 ? gearIcon(G.id) : streakIcon(s!.id)}<div><b>${i < 0 ? G.name : s!.name}</b><span>${t ? 'Tap to use' : k ? `Press <kbd>${k === '►' ? 'D-pad ►' : k === '◄' ? 'D-pad ◄' : k}</kbd>` : 'Ready'}</span></div>`; B.className = 'abs offer on' + (i < 0 || again ? ' soft' : '');
  }
  private hush() { if (this.offered === -2) return; this.offered = -2; this.offerT = 0; this.offerBox.classList.remove('on'); }
  private me: Player | null = null;
  /** once a frame: when to speak up, and when to stop */
  private offers(me: Player, live: boolean, dt: number) {
    this.me = me; if (!me.alive || !live || this.root.classList.contains('flying') || this.root.classList.contains('placing')) { this.hush(); this.lived = me.alive && this.lived && live; this.idleT = 0; return; }
    const holds = me.top ? 4 : me.bonus && !me.earned.some((n) => n > 0) ? 3 : me.earned.reduce((a, n, i) => (n > 0 ? i : a), -1);
    if (!this.lived) { this.lived = true; if (holds >= 0) this.offer(holds, 3.5, true); else if (me.power > 0) this.offer(-1, 3); }
    if (this.offerT > 0) { const i = this.offered, gone = i < 0 ? me.power <= 0 || me.rig >= 0 || me.active > 0 : i < 3 ? me.earned[i] <= 0 : i === 3 ? !me.bonus : !me.top; if ((this.offerT -= dt) <= 0 || gone) this.hush(); }
    else if (holds >= 0 && (this.idleT += dt) > 20) { this.offer(holds, 3, true); this.onWaiting(); }
  }
  /** your throwing knives, wherever they landed, while you have room for one */
  private spots: HTMLElement[] = [];
  knives(m: Match, me: Player, cam: T.PerspectiveCamera, w: number, h: number) {
    let i = 0; const v = this.v; if (me.alive && m.phase === 'live' && me.kit.equipment === 'tknife' && me.gear < carried(me.kit)) for (const t of m.things) { if (t.kind !== 'tknife' || t.stuck < 0 || i >= this.spots.length) continue; const d = Math.hypot(t.x - me.x, t.z - me.z); if (d > 40) continue; v.set(t.x, t.y + 0.35, t.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; const e = this.spots[i++], s = Math.round(d) + ' m'; if (e.children[1].textContent !== s) e.children[1].textContent = s; e.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-100%)`; e.style.opacity = me.aim > 0.5 ? '.35' : '1'; }
    for (; i < this.spots.length; i++) this.spots[i].style.opacity = '0';
  }
  private seat = add('seat', '<svg class="reticle" viewBox="-100 -100 200 200"></svg><div class="read"><b></b><div><small></small><i></i></div></div><p></p>'); private seatText = '';
  /** what you are flying, driving or aiming, or null for your own eyes */
  fly(me: Player, view: Seat | null) {
    this.streaks(me); const kind = view?.kind ?? '', S = this.seat, read = S.children[1], key = view ? [kind, Math.max(0, Math.ceil(view.left)), Math.round(view.high)].join() : '', k = view?.kind === 'gunner' ? view.reload : view?.health;
    if (k !== undefined) { S.style.setProperty('--k', Math.max(0, Math.min(1, k)).toFixed(2)); S.classList.toggle('bad', kind === 'gunner' ? k > 0.8 : k < 0.3); }
    if (key === this.seatText) return; const was = this.seatText.split(',')[0]; this.seatText = key;
    if (was !== kind) {
      this.root.classList.toggle('flying', !!view); if (kind) this.root.dataset.seat = kind; else delete this.root.dataset.seat; this.pad.classList.toggle('seated', !!view); this.pad.classList.toggle('driving', kind === 'hotwire');
      const say = view && SEATS[view.kind]; S.children[2].textContent = say?.fire ?? 'Fire to shoot'; read.querySelector('small')!.textContent = say?.bar ?? ''; S.children[0].innerHTML = RETICLE[kind] ?? '';
    }
    if (!view) return; const s = Math.ceil(view.left); read.children[0].textContent = s > 0 ? String(s) : ''; S.classList.toggle('late', s > 0 && s <= 5); this.seeker.querySelector('b')!.textContent = Math.max(0, Math.round(view.high)) + ' m';
  }
  private spot = add('spot', '<b></b><span></span><button type="button" tabindex="-1">Cancel</button>'); private spotText = ''; private device: Device = 'mouse';
  /** choosing where a streak goes: its name, or null when you are done, and whether it fits where you are looking */
  placing(name: string | null, ok: boolean) {
    const key = name ? name + ok + this.device : ''; if (key === this.spotText) return; this.spotText = key; this.root.classList.toggle('placing', !!name); if (!name) return;
    this.spot.classList.toggle('no', !ok); this.spot.children[0].textContent = ok ? `Fire to place ${name}` : 'No room here'; this.spot.children[1].textContent = this.device === 'pad' ? 'B to cancel' : 'Right click to cancel';
  }
  private hiss = add('hiss'); private isDark = false;
  /** an enemy Blackout: your displays break up and go out */
  dark(on: boolean) { if (on === this.isDark) return; this.isDark = on; this.root.classList.toggle('dark', on); this.hiss.classList.remove('on'); void this.hiss.offsetWidth; this.hiss.classList.add('on'); }
  private hot = add('hot'); private hotK = 0;
  /** 0 to 1: how badly Overclock is cooking you */
  heat(k: number) { const q = Math.round(Math.max(0, Math.min(1, k)) * 25) / 25; if (q === this.hotK) return; this.hotK = q; this.hot.style.opacity = String(Math.min(1, q * 1.6)); this.hot.style.setProperty('--k', String(q)); }
  private box = add('box', `<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/><circle cx="23" cy="23" r="20"/></svg>${streakIcon('care')}`); private boxK = 0;
  /** 0 to 1: opening a care crate */
  crate(k: number) { const q = Math.round(Math.max(0, Math.min(1, k)) * 100) / 100; if (q === this.boxK) return; this.boxK = q; this.box.classList.toggle('on', q > 0); this.box.style.setProperty('--k', String(q)); }
  private fade = add('fade'); private cheap = add('cheap');
  private map = document.createElement('canvas'); private g = this.map.getContext('2d')!; private plan: HTMLCanvasElement; private blips = new Map<number, Blip>(); private shown = ''; private gap = -1; private noteT = 0;

  private white = add('white');

  /* ---------- the death screen, points and medals ----------
     Every picture in here exists before the match starts. A death or a kill only switches things on. */
  private dead = add('dead', '<div class="whom"><span class="by"></span><b class="nm"></b></div><div class="it gun"><div class="pic"></div><b></b></div><div class="it has"><div class="disc"></div><b></b></div><i class="drain"></i>'); private pts = add('pts'); private meds = add('meds');
  private pics = new Map<string, HTMLElement>(); private badges = new Map<MedalId, HTMLElement>(); private queue: MedalId[] = []; private shownMeds: { id: MedalId; t: number }[] = []; private ptsT = 0; private paidSum = 0; private warmT = 0; private newMatch = true;
  /** put every death and medal picture this match can need on the page, unseen, during the countdown */
  rehearse(foes: Player[], all: Player[]) {
    for (const p of all) for (const w of p.kit.guns) gunPicture(w.id, w.camo, w.parts); if (!this.newMatch) return; this.newMatch = false;
    const pic = this.dead.querySelector('.pic')!, put = (key: string, make: () => HTMLElement) => { let e = this.pics.get(key); if (!e) this.pics.set(key, (e = make())); if (!e.isConnected) pic.append(e); }, icon = (html: string) => () => { const e = document.createElement('div'); e.innerHTML = html; return e; };
    for (const p of foes) for (const w of p.kit.guns) put(w.id + w.camo + (w.parts?.join() ?? ''), () => gunPicture(w.id, w.camo, w.parts)); for (const e of EQUIPMENT) put(e.id, icon(equipIcon(e.id))); put('knife', icon(actionIcon('knife'))); put('magnet', icon(gearIcon('magnet'))); for (const s of STREAKS) put(s.id, icon(streakIcon(s.id)));
    this.root.classList.add('warming'); this.warmT = 1;
  }
  /** who got you, with what, and the GEAR they carry. Gone the moment you are back. */
  died(by: Player, me: Player, weapon: string) {
    const self = by === me, D = this.dead, gun = gunIn(by, weapon), key = gun ? gun.id + gun.camo : EQUIPMENT.find((e) => e.name === weapon)?.id ?? (weapon === gearOf('magnet').name ? 'magnet' : STREAKS.find((s) => s.name === weapon)?.id ?? 'knife'), G = gearOf(by.kit.gear), nm = D.querySelector<HTMLElement>('.nm')!;
    D.querySelector('.by')!.textContent = self ? 'Your own' : 'Killed by'; nm.textContent = self ? weapon : by.name; paintName(nm, self ? '' : this.tint(by)); nm.style.setProperty('--len', String(Math.max(5, nm.textContent.length))); D.classList.toggle('self', self);
    for (const [k, e] of this.pics) e.classList.toggle('on', k === key); D.querySelector('.gun b')!.textContent = weapon; D.querySelector('.disc')!.innerHTML = gearIcon(G.id); D.querySelector('.has b')!.textContent = G.name;
  }
  /** points by the crosshair, medals under the score. Two medals at a time, the rest wait their turn. */
  paid(medals: MedalId[], points = KILL_POINTS * this.times, gold = false) {
    this.paidSum = this.ptsT > 0.85 ? this.paidSum + points : points; this.pts.textContent = '+' + this.paidSum; this.ptsT = 1.1; if (medals.length) this.name.classList.remove('on'); this.pts.classList.remove('on'); this.pts.classList.toggle('gold', gold); void this.pts.offsetWidth; this.pts.classList.add('on');
    for (const id of medals) { const at = this.shownMeds.findIndex((m) => m.id === id); if (at >= 0) this.dropMedal(at); if (!this.queue.includes(id)) this.queue.push(id); }
  }
  private dropMedal(i: number) { const [m] = this.shownMeds.splice(i, 1); this.badges.get(m.id)!.classList.remove('on'); }
  private runMedals(dt: number) {
    if (this.warmT > 0 && (this.warmT -= dt) <= 0) this.root.classList.remove('warming');
    if (this.ptsT > 0 && (this.ptsT -= dt) <= 0) this.pts.classList.remove('on');
    for (let i = this.shownMeds.length - 1; i >= 0; i--) if ((this.shownMeds[i].t -= dt * (this.queue.length ? 1.5 : 1)) <= 0) this.dropMedal(i);
    while (this.queue.length && this.shownMeds.length < 2) { const id = this.queue.shift()!, e = this.badges.get(id)!; this.shownMeds.push({ id, t: 2.1 }); this.meds.append(e); e.classList.add('on'); }
  }
  private clearMedals() { this.queue = []; while (this.shownMeds.length) this.dropMedal(0); this.ptsT = 0; this.pts.classList.remove('on'); }
  /** what this mode multiplies points by */
  private times = 1; private worth(n: number) { if (n === this.times) return; this.times = n; for (const [id, e] of this.badges) e.querySelector('span')!.textContent = '+' + medalOf(id).points * n; }
  /** a mode that draws on the radar too */
  onRadar: ((g: CanvasRenderingContext2D, m: Match, me: Player, x: number, z: number, yaw: number) => void) | null = null;
  constructor(private gm: GameMap, private pad: HTMLElement) {
    const touch = pad;
    this.map.className = 'abs map'; this.root.append(add('edges'), this.tenBox, add('nudge', 'Reload'), this.white, this.lens, this.hot, this.seat, this.fade, this.cheap, this.map, this.cross, this.ring, this.mark, this.feed, this.ammo, this.slots, this.name, this.note, this.timer, touch, this.runs, this.seeker, this.spot, this.offerBox, this.box, this.hiss, this.pts, this.meds, this.dead, this.score, this.table, this.final); for (const m of MEDALS) { const e = document.createElement('div'); e.className = 'med'; e.innerHTML = `${medalBadge(m.id)}<div><b>${m.name}</b><span>+${medalOf(m.id).points}</span></div>`; this.badges.set(m.id, e); this.meds.append(e); } for (let i = 0; i < 5; i++) { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'run off'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onStreak(i); }); this.runs.append(b); } this.spot.children[2].addEventListener('pointerdown', (e) => { e.preventDefault(); this.onCancel(); });
    // one small square of static, drawn once
    const n = document.createElement('canvas'); n.width = n.height = 96; const q = n.getContext('2d')!, d = q.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = Math.random() * 235; } q.putImageData(d, 0, 0); this.root.style.setProperty('--static', `url(${n.toDataURL()})`);
    this.score.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onScoreTap(); }); for (let i = 0; i < 5; i++) { const t = add('tag'); this.tags.push(t); this.root.append(t); } for (let i = 0; i < 4; i++) { const t = add('found', equipIcon('tknife') + '<span></span>'); this.spots.push(t); this.root.append(t); }
    this.offerBox.type = 'button'; this.offerBox.tabIndex = -1; this.offerBox.className = 'abs offer'; this.offerBox.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.offerT <= 0) return; const i = this.offered; this.hush(); if (i === -1) this.onGear(); else this.onStreak(i); }); this.plan = this.drawPlan();
  }
  private drawPlan() {
    const S = 8, c = document.createElement('canvas'); c.width = (this.gm.halfX * 2 + 4) * S; c.height = (this.gm.halfZ * 2 + 4) * S; const g = c.getContext('2d')!; g.scale(S, S); g.translate(this.gm.halfX + 2, this.gm.halfZ + 2);
    g.fillStyle = '#3a4245'; g.fillRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2); g.strokeStyle = '#c9c6bb'; g.lineWidth = 0.35; g.strokeRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2);
    const tone: Record<string, string> = { city: '#a7a79d', bar: '#8b8a80', kitchen: '#8b8a80', oven: '#a7a79d', order: '#59656a', kegs: '#59656a', darts: '#59656a', stalls: '#8b8a80', coats: '#59656a', cardeck: '#59656a', boxdeck: '#59656a', leg: '#8b8a80', ladder: '#d9a53a', mwallin: '#a7a79d', mwallout: '#a7a79d', mpier: '#a7a79d', washwall: '#a7a79d', mbakewall: '#a7a79d', mlint: '#3f4a45', mhead: '#3f4a45', mglass: '#7fa6ad', mcool: '#7fa6ad', mfreeze: '#7fa6ad', cagemesh: '#7fa6ad', mshelter: '#7fa6ad', mshelf: '#8b8a80', mtill: '#8b8a80', mself: '#8b8a80', mlockerin: '#8b8a80', mtower: '#8b8a80', mpallet: '#8b8a80', mcagecart: '#8b8a80', mpallets: '#8b8a80', mbaler: '#8b8a80', mpicker: '#8b8a80', mstocker: '#8b8a80', mscrub: '#8b8a80', mcaseback: '#8b8a80', mlockers: '#8b8a80', mkitchen: '#8b8a80', mdump: '#8b8a80', mvend: '#8b8a80', mice: '#8b8a80', mlocker: '#8b8a80', mrecycle: '#8b8a80', mgenset: '#8b8a80', mcondense: '#8b8a80', mbattery: '#8b8a80', madwall: '#8b8a80', mbooth: '#8b8a80', mcharger: '#8b8a80', mpump: '#8b8a80', mgascage: '#8b8a80', mbrush: '#8b8a80', mvac: '#8b8a80', mtrolley: '#8b8a80', mpost: '#8b8a80', mtotem: '#8b8a80', mcar: '#b9b6a8', mtruck: '#b9b6a8', mfruit: '#5f7355', mstand: '#5f7355', mbakery: '#59656a', mfile: '#59656a', mtable: '#59656a', mkrail: '#59656a', mtrolleyrow: '#59656a', misland: '#59656a', mjag: '#59656a', tmod: '#a7a79d', tcore: '#a7a79d', hwall2: '#a7a79d', mwall2: '#a7a79d', sfront: '#a7a79d', sback: '#a7a79d', modwall: '#a7a79d', gwall: '#a7a79d', pscreens: '#a7a79d', kiosk2: '#a7a79d', tcol: '#8b8a80', tcase: '#8b8a80', tdesk: '#8b8a80', hpanel: '#8b8a80', hblock: '#8b8a80', mblock: '#8b8a80', mstairs: '#8b8a80', mdesk: '#8b8a80', mrack: '#8b8a80', mcase: '#8b8a80', mframe: '#8b8a80', sbar: '#8b8a80', stable: '#8b8a80', sshelf: '#8b8a80', pchairs: '#8b8a80', pbar: '#8b8a80', pscreen2: '#8b8a80', plectern: '#8b8a80', modbench: '#8b8a80', lowwall: '#8b8a80', drone: '#8b8a80', dcase: '#8b8a80', mast2: '#8b8a80', charge2: '#8b8a80', cartbox: '#8b8a80', buggy: '#8b8a80', targetbot: '#8b8a80', treebed: '#5f7355', tdeck: '#59656a', tramp: '#7d898d', tstair: '#7d898d', waterb: '#8b8a80', bscreen: '#8b8a80', kitpile: '#8b8a80', shellcar: '#8b8a80', bwall: '#a7a79d', blint: '#3f4a45', endpost: '#a7a79d', fall: '#a7a79d', pier: '#a7a79d', slat: '#a7a79d', headwall: '#a7a79d', scabin: '#a7a79d', bwin: '#7fa6ad', bhigh: '#7fa6ad', bentry: '#7fa6ad', blouvre: '#7fa6ad', pwin: '#7fa6ad', sglass: '#7fa6ad', gscreen: '#7fa6ad', loungestack: '#8b8a80', scrubber: '#8b8a80', guard: '#8b8a80', towelcart: '#8b8a80', plunge: '#8b8a80', vanity: '#8b8a80', icewell: '#8b8a80', teabar: '#8b8a80', tub: '#8b8a80', rackisle: '#8b8a80', towelwall: '#8b8a80', lockers: '#8b8a80', dryers: '#8b8a80', bincart: '#8b8a80', filter: '#8b8a80', exchanger: '#8b8a80', boiler: '#8b8a80', livewall: '#5f7355', gbed: '#5f7355', ledge: '#5f7355', tier: '#59656a', stove: '#59656a', boxbench: '#59656a', lounger: '#59656a', hotbed: '#59656a', footbath: '#59656a', tubstep: '#59656a', box: '#7d898d', agv: '#b9b6a8', cage: '#8b8a80', pack: '#8b8a80', reel: '#8b8a80', straddle: '#b9b6a8', 'crane-post': '#c0703f', cabroof: '#a7a79d', offwall: '#a7a79d', offdesk: '#8b8a80', swall: '#a7a79d', front: '#a7a79d', trainside: '#a7a79d', trainback: '#a7a79d', arc: '#a7a79d', retain: '#a7a79d', baywall: '#a7a79d', mapboard: '#a7a79d', column: '#a7a79d', hcolumn: '#a7a79d', ticket: '#a7a79d', infodesk: '#a7a79d', plantbox: '#a7a79d', transformer: '#a7a79d', charger: '#a7a79d', shaft: '#a7a79d', drive: '#a7a79d', console: '#a7a79d', dwall: '#a7a79d', alleywall: '#a7a79d', wellwall: '#a7a79d', pod: '#a7a79d', shelter: '#a7a79d', platbench: '#8b8a80', gatefence: '#8b8a80', battery: '#8b8a80', gridhub: '#8b8a80', panels: '#8b8a80', intake: '#8b8a80', parkbench: '#8b8a80', lantern: '#8b8a80', mower: '#8b8a80', cradle: '#8b8a80', workbench: '#8b8a80', planter2: '#8b8a80', dumpster: '#8b8a80', toolcart: '#8b8a80', glasswall: '#7fa6ad', hedge: '#5f7355', isle: '#5f7355', arm: '#7d898d', rail: '#8b8a80', ground: '#3f4a45', hwall: '#a7a79d', hsill: '#a7a79d', win: '#7fa6ad', hlint: '#3f4a45', curtain: '#5f7355', station: '#8b8a80', wardrobe: '#8b8a80', 'shelf-med': '#8b8a80', reception: '#8b8a80', signwall: '#a7a79d', pillar: '#a7a79d', plantpot: '#8b8a80', couch: '#5f7355', stall: '#a7a79d', sluice: '#8b8a80', 'landing-in': '#7d898d', 'stairs-up': '#7d898d', plant: '#a7a79d', pipes: '#8b8a80', strut: '#8b8a80', gurney: '#8b8a80', foam: '#8b8a80', lookdeck: '#68757a', louvre: '#a7a79d', pumps: '#8b8a80', panel: '#8b8a80', shed: '#a7a79d', chiller: '#8b8a80', ductrun: '#8b8a80', walkover: '#7d898d', gen: '#8b8a80', wheelchair: '#8b8a80', netting: '#59656a', lintel: '#3f4a45', racking: '#8b8a80', skip: '#8b8a80', mwall: '#a7a79d', msill: '#7fa6ad', pwall: '#a7a79d', ywall: '#a7a79d', hoard: '#a7a79d', krail: '#8b8a80', cabin: '#a7a79d', wingtop: '#7d898d', box20: '#a7a79d', backs: '#a7a79d', booth2: '#a7a79d', chain: '#8b8a80', sandbags: '#8b8a80', acbox: '#8b8a80', lift: '#8b8a80', drawers: '#8b8a80', grill: '#8b8a80', booth: '#8b8a80', locker: '#8b8a80', sofa: '#8b8a80', genset: '#8b8a80', cot: '#8b8a80', gun: '#8b8a80', easel: '#8b8a80', bin: '#8b8a80', boxes: '#a7a79d', courier: '#a7a79d', units: '#8b8a80', toppled: '#a7a79d', totem: '#8b8a80', curve: '#3f4a45', pond: '#2f5a6a', step: '#7d898d', esc: '#7d898d', psd: '#7fa6ad', solar: '#8b8a80', control: '#a7a79d', core: '#c9653a', bus: '#8b8a80', hub: '#a7a79d', gate: '#8b8a80', bot: '#8b8a80', vent: '#8b8a80', cooler: '#8b8a80', duct: '#8b8a80', cabinet: '#8b8a80', trolley: '#8b8a80', sinks: '#8b8a80', monitor: '#8b8a80', chairs: '#8b8a80', drums: '#8b8a80', heli: '#8b8a80', stand: '#8b8a80', footing: '#8b8a80', parapet: '#a7a79d', rim: '#a7a79d', oxygen: '#a7a79d', tank: '#a7a79d', landing: '#68757a', platform: '#68757a', grate: '#7d898d', skylight: '#c9a86a', hull: '#c3c1b6', 'hull-floor': '#59656a', nose: '#c3c1b6', 'wing-step': '#7d898d', 'wing-low': '#8b8a80', engine: '#8b8a80', growth: '#8b8a80', cargo: '#8b8a80', wreck: '#8b8a80', board: '#a7a79d', tyres: '#8b8a80', car: '#8b8a80', trailer: '#a7a79d', kiosk: '#a7a79d', crates: '#a7a79d', row: '#68757a', standback: '#a7a79d', standside: '#a7a79d', bridge: '#68757a', 'bridge-step': '#7d898d', screen: '#a7a79d', stone: '#8b8a80', balus: '#8b8a80', bed: '#5f7355', planter: '#5f7355', desk: '#8b8a80', table: '#8b8a80', island: '#8b8a80', counter: '#8b8a80', fridge: '#8b8a80', files: '#8b8a80', cab: '#8b8a80', iron: '#68757a', pane: '#7fa6ad', container: '#a7a79d', crate: '#8b8a80', barrier: '#8b8a80', hut: '#a7a79d', power: '#a7a79d', forklift: '#8b8a80', pallets: '#8b8a80', deck: '#68757a', stair: '#7d898d', tunnel: '#59656a', 'tunnel-part': '#a7a79d', 'crane-leg': '#a7a79d', wall: '#a7a79d', part: '#a7a79d', jag: '#a7a79d', sill: '#a7a79d', glass: '#7fa6ad', coolL: '#8b8a80', coolB: '#8b8a80', shelf: '#8b8a80', rack: '#8b8a80', till: '#8b8a80', stock: '#8b8a80', stock2: '#8b8a80', stock3: '#8b8a80', ice: '#8b8a80', vend: '#8b8a80', dump: '#8b8a80', pump: '#8b8a80', can: '#8b8a80', isl: '#59656a', post: '#a7a79d', tw: '#a7a79d', slab: '#a7a79d', pil: '#a7a79d', broke: '#8b8a80', sink: '#8b8a80', wc: '#8b8a80', base: '#68757a', base2: '#68757a', topr: '#a7a79d', ramp: '#7d898d', ply: '#a7a79d', aframe: '#a7a79d', jersey: '#8b8a80', low: '#8b8a80', wing: '#a7a79d', tyre: '#8b8a80', cont: '#a7a79d', rubble: '#8b8a80', tree: '#6f8464', mast: '#8b8a80', gpost: '#a7a79d', bench: '#68757a', iwall: '#a7a79d', lot: '#a7a79d', shed2: '#a7a79d', relay: '#a7a79d', silver: '#8fa9b5', silverdeck: '#8fa9b5', rust: '#8a5a4c', rustdeck: '#8a5a4c', works: '#8b8a80', saloon: '#8b8a80', hatch: '#8b8a80', pickup: '#8b8a80', patrol: '#8b8a80', delivery: '#8b8a80', backbar: '#8b8a80', pool: '#8b8a80', pcounter: '#8b8a80', pback: '#8b8a80', barricade: '#8b8a80', hedgelow: '#8b8a80', tallhedge: '#8b8a80', gfence: '#8b8a80', railgate: '#8b8a80', fire: '#8b8a80' };
    if (this.gm.wet) { g.fillStyle = '#3f8f86'; for (let x = -this.gm.halfX; x < this.gm.halfX; x += 0.25) for (let z = -this.gm.halfZ; z < this.gm.halfZ; z += 0.25) if (this.gm.wet(x, z)) g.fillRect(x, z, 0.27, 0.27); }
    for (const s of [...this.gm.solids].sort((a, b) => a.h - b.h)) { const f = tone[s.kind]; if (!f) continue; g.save(); g.translate(s.x, s.z); g.rotate(-(s.r ?? 0)); g.fillStyle = f; g.fillRect(-s.w / 2, -s.d / 2, s.w, s.d); g.restore(); } return c;
  }

  setMap(gm: GameMap) { if (gm === this.gm) return; this.gm = gm; this.plan = this.drawPlan(); }
  show(on: boolean) { this.root.classList.toggle('on', on); }
  title(t: string, sub = '') { this.name.children[0].textContent = t; this.name.children[1].textContent = sub; this.name.classList.remove('on'); void this.name.offsetWidth; this.name.classList.add('on'); }
  say(t: string, seconds: number) { this.note.textContent = t; this.noteT = seconds; }
  /** `block`: a shield took it. A kill's mark stays up over whatever lands straight after it */
  hit(kill: boolean, head = false, block = false, /** it came through something solid */ past = false) {
    const t = performance.now(); if (kill) this.killT = t; else if (t - this.killT < 260) return; const m = this.mark, k = kill ? 3 : block ? 1 : 2; m.className = 'abs mark'; m.style.setProperty('--kx', `${((Math.random() * 2 - 1) * k).toFixed(1)}px`); m.style.setProperty('--ky', `${(-Math.random() * k).toFixed(1)}px`); m.style.setProperty('--kr', `${((Math.random() * 2 - 1) * k * 1.6).toFixed(1)}deg`); void m.offsetWidth; m.classList.add(kill ? 'kill' : block ? 'block' : 'hit'); m.classList.toggle('head', head); m.classList.toggle('past', past && !block);
  } private killT = -999;
  kill(by: Player, who: Player, weapon: string, head: boolean, me: Player) {
    const side = (p: Player) => (p === me ? 'self' : p.team === me.team ? 'mate' : 'foe'), e = document.createElement('div'), n = (p: Player) => { const s = document.createElement('span'); s.className = side(p); s.textContent = p.name; return paintName(s, this.tint(p)); }, w = document.createElement('small'); w.textContent = weapon + (head ? ', headshot' : '');
    const gun = gunIn(by, weapon), art = by === who ? null : gun ? gunThumb(gun.id, gun.camo, true, gun.parts) : null, id = EQUIPMENT.find((q) => q.name === weapon)?.id, G = GEARS.find((g) => g.name === weapon), K = STREAKS.find((s) => s.name === weapon), icon = by === who || art ? '' : id ? equipIcon(id) : G ? gearIcon(G.id) : K ? streakIcon(K.id) : weapon === 'Knife' ? actionIcon('knife') : '';
    if (art || icon) { w.className = 'how'; w.textContent = ''; w.setAttribute('role', 'img'); w.setAttribute('aria-label', weapon + (head ? ', headshot' : '')); if (art) w.append(art); else w.innerHTML = icon; if (head) w.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="hs"><circle cx="12" cy="12" r="7"/><path d="M12 1v7M12 16v7M1 12h7M16 12h7"/></svg>'); }
    if (by === who) w.textContent = weapon === FELL.name ? 'fell' : 'blew themselves up'; e.append(n(by), w); if (by !== who) e.append(n(who)); this.feed.append(e); while (this.feed.children.length > 4) this.feed.firstChild!.remove(); setTimeout(() => e.remove(), 5000);
  }
  /** the action button's picture and name */
  private acting = ''; act(a: Act) { if (a === this.acting || !this.btn) return; this.acting = a; const b = this.btn.act, say = { jump: 'Jump', climb: 'Climb', slide: 'Slide', knife: 'Knife', drop: 'Drop', stand: 'Stand', crouch: 'Crouch' }[a]; b.innerHTML = actionIcon(a === 'stand' || a === 'crouch' ? 'jump' : a) + `<em>${say}</em>`; b.setAttribute('aria-label', say); b.dataset.act = a; }
  empty(purist = false) { for (const e of [this.slots.children[1] as HTMLElement, this.btn?.gear]) { if (!e) continue; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); } this.say(purist ? 'Thrown. Another comes next life.' : 'GEAR used. It comes back next life.', 1.4); }
  /** someone fired without a silencer: show where they were, then let it fade */
  ping(p: Player, now: number, far = false) { this.blips.set(p.id, { x: p.x, z: p.z, t: now, far }); }
  reset(team: number, rules: Rules) { this.newMatch = true; this.worth(rules.mode === 'lockout' ? LOCK.pay : rules.mode === 'ladder' ? LADDER.pay : 1); this.clearMedals(); this.gearText = this.runText = ''; this.lived = false; this.hush(); this.knifeT = 0; this.blips.clear(); this.feed.replaceChildren(); this.team = team; this.tdm = rules.mode !== 'practice'; this.ffa = solo(rules.mode); this.score.style.display = this.tdm && rules.mode !== 'lockout' && rules.mode !== 'ladder' ? '' : 'none'; this.final.className = 'abs final'; this.table.className = 'abs table'; this.boardOn = false; this.timer.textContent = ''; this.counted = 0; this.noteT = 0; this.note.textContent = ''; this.shown = this.scoreText = ''; this.tags.forEach((t) => { t.style.opacity = '0'; }); }
  scope(on: boolean, gun = '') { this.lens.classList.toggle('on', on); if (on && this.lens.dataset.gun !== gun) this.lens.dataset.gun = gun; }
  count(n: number) { if (n === this.counted) return; this.counted = n; this.timer.textContent = n > 0 ? String(n) : ''; if (n > 0 && n < 4) sound.tick(); }
  result(t: string, m: Match, me: Player) { this.say('', 0); this.clearMedals(); this.fade.style.opacity = '0'; this.final.children[0].textContent = t; this.final.children[1].textContent = m.ladder ? `Step ${stepOf(m.scores[me.team])} of ${m.rules.limit}` : `${m.scores[me.team]} to ${this.rival(m)}`; this.final.className = 'abs final on ' + t.toLowerCase(); setTimeout(() => { if (this.final.classList.contains('on')) { this.fill(m, me); this.table.className = 'abs table on low'; } }, 1500); }
  /** hold to see the scoreboard */
  board(m: Match, me: Player, on: boolean) { on = on && this.tdm && m.phase !== 'over'; if (on !== this.boardOn) { this.boardOn = on; this.boardT = -1; this.table.className = 'abs table' + (on ? ' on' : ''); } if (on && m.time - this.boardT > 0.3) { this.boardT = m.time; this.fill(m, me); } }
  /** the other side's score. In Free-for-all, whoever is doing best besides you */
  private rival(m: Match) { return this.ffa ? Math.max(0, ...m.scores.filter((_, i) => i !== this.team)) : m.scores[1 - this.team]; }
  private fill(m: Match, me: Player) {
    const side = (team: number, label: string, cls: string) => { const d = document.createElement('section'); d.className = cls; const h = document.createElement('header'); const L = m.ladder; for (const [t, c] of [[label, 'n'], [L ? 'Step' : 'Points', ''], ['Kills', ''], ['Deaths', '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; h.append(x); } d.append(h);
      for (const p of L ? L.order() : m.players.filter((q) => this.ffa || q.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)) { const r = document.createElement('div'); if (p === me) r.className = 'self'; for (const [t, c] of [[p.name, 'n'], [String(L ? stepOf(m.scores[p.team]) : m.tally(p).points), ''], [String(p.kills), ''], [String(p.deaths), '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; r.append(x); } paintName(r.children[0] as HTMLElement, this.tint(p)); if (p === me && this.badge) r.children[0].insertAdjacentHTML('afterbegin', this.badge); d.append(r); } return d; };
    this.table.classList.toggle('solo', this.ffa); if (this.ffa) { this.table.replaceChildren(side(me.team, m.ladder ? 'Gun Ladder' : m.upgrade ? 'Upgrade' : 'Free-for-all', 'solo')); return; }
    this.table.replaceChildren(side(me.team, `Your team ${m.scores[me.team]}`, 'mate'), side(1 - me.team, `Enemy ${m.scores[1 - me.team]}`, 'foe'));
  }
  /** teammates' names float over their heads. Enemies get nothing. */
  names(m: Match, me: Player, cam: T.PerspectiveCamera, w: number, h: number) {
    // walls don't hide a teammate's name, but smoke does, or it would show you who is where in it
    let i = 0; const v = this.v, C = m.clouds, smoky = (p: Player) => C.length > 0 && smokeBetween(m.space, C, cam.position, { x: p.x, y: p.y + p.height * 0.7, z: p.z }) >= 1; if (m.phase !== 'over') for (const p of m.players) { if (p === me || p.team !== me.team || !p.alive || i >= this.tags.length || smoky(p)) continue; v.set(p.x, p.y + p.height + 0.28, p.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue; const t = this.tags[i++], d = Math.hypot(p.x - me.x, p.z - me.z), mid = Math.hypot(v.x * w, v.y * h) / 2; if (t.textContent !== p.name) t.textContent = p.name; paintName(t, this.tint(p)); t.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-100%)`; t.style.opacity = String((mid < 40 && me.aim > 0.5 ? 0.25 : 1) * (d > 30 ? 0.55 : 0.9)); }
    for (; i < this.tags.length; i++) this.tags[i].style.opacity = '0';
  }
  private v = new T.Vector3();

  update(match: Match, me: Player, x: number, z: number, yaw: number, dt: number, device: Device, charge: number, fovScale: number, cheapHurt: number) {
    this.root.classList.toggle('touching', device === 'touch'); this.device = device;
    const gap = Math.round(3 + spreadOf(me) * fovScale); if (gap !== this.gap) { this.gap = gap; this.cross.style.setProperty('--g', gap + 'px'); }
    this.cross.style.opacity = me.alive && me.knife <= 0 && me.tossed <= 0 && (!gearHands(me) || (me.kit.gear === 'magnet' && me.active > 0)) && (me.slide <= 0 || me.kit.augments.includes('evasion')) && (me.aim < 0.45 || !!me.weapon.parts?.includes('dual')) && !me.sprinting && !me.mantle && !me.climb ? '1' : '0';
    const spare = me.spare[me.slot], bare = !me.weapon.magazine || me.blade, low = !bare && me.ammo <= me.weapon.magazine * 0.27, text = me.blade ? 'Knife' : bare ? me.weapon.name : me.reload > 0 ? 'Reloading' : me.ammo === 0 && spare === 0 ? 'Out of ammo' : me.weapon.name + (me.weapon.parts?.includes('dual') ? ' ×2' : ''), s = [me.ammo, spare, text, me.gear, me.kit.equipment, me.blade].join('/'), B = this.btn;
    if (s !== this.shown) {
      this.shown = s; const rounds = (b: Element, i: Element) => { b.textContent = bare ? '' : String(me.ammo); b.className = low ? 'low' : ''; i.textContent = bare || spare === Infinity ? '' : String(spare); i.className = spare === 0 ? 'low' : ''; }, e = equipOf(me.kit.equipment), many = me.gear > 1 && me.gear < 9 ? `×${me.gear}` : '', slot = this.slots.children[0];
      rounds(this.ammo.children[0], this.ammo.children[1]); this.ammo.children[2].textContent = text; slot.children[0].innerHTML = equipIcon(e.id); slot.children[1].textContent = many;
      if (B) { rounds(B.reload.children[0], B.reload.children[1]); B.swap.textContent = me.blade ? 'Knife' : me.weapon.name; B.swap.classList.toggle('long', !me.blade && me.weapon.name.length > 9); B.equip.innerHTML = equipIcon(e.id) + (many && `<em>${many}</em>`); }
      for (const q of B ? [slot, B.equip] : [slot]) { q.setAttribute('aria-label', e.name); q.classList.toggle('have', me.gear > 0); q.classList.toggle('spent', me.gear <= 0); }
    }
    this.gearSlot(me, device); this.runMedals(dt); this.offers(me, match.phase === 'live', dt); if (this.keyed !== device) { this.keyed = device; [...this.slots.children].forEach((e, i) => { e.querySelector('kbd')!.textContent = device === 'mouse' ? 'GQ'[i] : device === 'pad' ? ['RB', 'LB'][i] : ''; }); }
    if (B) {
      B.reload.style.setProperty('--k', me.reload > 0 ? (1 - me.reload / (me.reloadAll || 1)).toFixed(2) : '0');
      if (this.held !== (!!me.cling || me.climb > 0)) { this.held = !!me.cling || me.climb > 0; B.jump.innerHTML = actionIcon(this.held ? 'drop' : 'jump'); B.jump.setAttribute('aria-label', this.held ? 'Drop' : 'Jump'); B.jump.classList.toggle('drop', this.held); }
      // the knife button stays a moment longer than the enemy, so it can't vanish from under a thumb
      this.knifeT = match.phase === 'live' && match.knifeNear(me) ? 0.35 : this.knifeT - dt; B.knife.classList.toggle('near', me.alive && this.knifeT > 0);
    }
    const gone = !me.alive && match.phase !== 'over'; if (this.root.classList.contains('gone') && !gone && me.alive) again(this.root, 'boot'); this.root.classList.toggle('gone', gone); this.root.classList.toggle('hurt', me.alive && me.health > 0 && me.health <= 40 && match.phase === 'live');
    this.root.classList.toggle('reloadnow', me.alive && !!me.weapon.magazine && me.ammo <= me.weapon.magazine * 0.27 && me.spare[me.slot] > 0 && me.reload <= 0 && match.phase === 'live'); if (gone) this.dead.style.setProperty('--k', Math.max(0, Math.min(1, me.respawn / HEALTH.respawn)).toFixed(3));
    if (this.tdm) { const c = Math.max(0, Math.ceil(match.phase === 'warmup' ? match.rules.seconds : match.clock)), t = `${match.scores[this.team]}|${Number.isFinite(c) ? `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}` : ''}|${this.rival(match)}`; if (t !== this.scoreText) { this.scoreText = t; t.split('|').forEach((x, i) => { const e = this.score.children[i], was = Number(e.textContent); e.textContent = x; if (i !== 1 && match.phase === 'live' && Number(x) > was) again(e, 'up'); }); if (match.phase === 'live' && c > 0 && c <= 10 && c !== this.ten) { this.tenBox.textContent = String(c); again(this.tenBox, 'on'); } this.ten = c; this.score.classList.toggle('late', c <= 30 && match.phase === 'live'); } }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.textContent = '';
    this.ring.style.opacity = charge > 0.03 ? '1' : '0'; this.ring.style.setProperty('--k', charge.toFixed(2)); this.fade.style.opacity = me.alive || match.phase === 'over' ? '0' : String(Math.max(0, 1 - me.respawn / 0.35)); this.cheap.style.opacity = String(cheapHurt); this.white.style.opacity = me.alive ? String(Math.min(1, me.blind * 0.9)) : '0';
    if (Q.trim < 1 || (this.turn = !this.turn)) this.radar(match, me, x, z, yaw);
  }
  private turn = false; private keyed = '';
  private radar(match: Match, me: Player, x: number, z: number, yaw: number) {
    const size = this.map.clientWidth || 150, dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(size * dpr); if (this.map.width !== px) this.map.width = this.map.height = px;
    const g = this.g, k = (px / 34), P = this.plan; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.fillStyle = '#14181ab8'; g.fillRect(0, 0, px, px); g.save(); g.translate(px / 2, px * 0.56); g.rotate(yaw); g.scale(k, k); g.translate(-x, -z); g.globalAlpha = 0.9; g.drawImage(P, -this.gm.halfX - 2, -this.gm.halfZ - 2, this.gm.halfX * 2 + 4, this.gm.halfZ * 2 + 4); g.globalAlpha = 1;
    const dot = (X: number, Z: number, c: string, a: number, r = 0.85) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(X, Z, r, 0, 7); g.fill(); g.globalAlpha = 1; };
    for (const p of match.players) if (p !== me && p.alive && p.team === me.team) dot(p.x, p.z, '#6fb9d6', 1);
    for (const [id, b] of this.blips) { const a = 1 - (match.time - b.t) / 1.6; if (a <= 0) { this.blips.delete(id); continue; } 
      // a satellite sees past the edge of the radar: those further off sit on its rim
      let X = b.x, Z = b.z, r = 1.05; if (b.far) { const c = Math.cos(yaw), s = Math.sin(yaw), u = (X - x) * c - (Z - z) * s, v = (X - x) * s + (Z - z) * c, q = Math.min(1, 16 / Math.abs(u || 1e-6), (v < 0 ? 18 : 14) / Math.abs(v || 1e-6)); if (q < 1) { X = x + (u * c + v * s) * q; Z = z + (-u * s + v * c) * q; r = 0.8; } }
      dot(X, Z, '#ff5a2e', Math.min(1, a * 1.6), r); }
    this.onRadar?.(g, match, me, x, z, yaw); g.restore(); g.save(); g.translate(px / 2, px * 0.56); g.scale(k, k); g.fillStyle = '#f4f2ea'; g.beginPath(); g.moveTo(0, -1.35); g.lineTo(0.95, 1.05); g.lineTo(0, 0.5); g.lineTo(-0.95, 1.05); g.fill(); g.restore();
  }
}
