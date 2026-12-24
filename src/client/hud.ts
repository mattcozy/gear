import type { Match, Rules } from '../sim/match';
import * as T from 'three';
import type { Player } from '../sim/player';
import { spreadOf } from '../sim/player';
import type { GameMap } from '../sim/dockyard';
import type { Device, TouchButtons } from './input';
import { sound } from './audio';
import { EQUIPMENT, GEARS, equipOf, gearOf } from '../sim/kit';
import { KILL_POINTS, MEDALS, medalOf, type MedalId } from '../sim/medals';
import { STREAKS } from '../sim/streaks';
import { HEALTH } from '../sim/tuning';
import { Q } from '../art/materials.js';
import { gunPicture, gunThumb } from '../art/gunpic';
import { gearHands } from '../sim/gear';
import { actionIcon, equipIcon, gearIcon, medalBadge, streakIcon } from '../ui/icons';

const add = (cls: string, html = '') => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; return e; };
interface Blip { x: number; z: number; t: number; far?: boolean }

export class Hud {
  readonly root = document.getElementById('hud')!;
  private cross = add('cross', '<i></i><i></i><i></i><i></i>'); private mark = add('mark', '<svg viewBox="0 0 34 34"><path d="M5 5l7 7M29 5l-7 7M5 29l7-7M29 29l-7-7"/></svg>'); private ring = add('ring', '<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/></svg>');
  private feed = add('feed'); private ammo = add('ammo', '<b></b><i></i><span></span>'); private lens = add('lens', '<i></i><i></i>'); private slots = add('slots', '<div class="slot equip"><b></b><em></em></div><div class="slot gear"><b></b><em></em><i></i></div>'); private note = add('note'); private name = add('name', '<b></b><span></span>'); private score = add('score', '<b class="mate">0</b><time></time><b class="foe">0</b>'); private table = add('table'); private final = add('final', '<b></b><span></span>'); private timer = add('timer'); private tags: HTMLElement[] = []; private team = 0; /** a match with a score */ private tdm = false; private ffa = false; private boardOn = false; private boardT = 0; private counted = 0; private scoreText = '';
  btn: TouchButtons | null = null; private held = false; private gearText = ''; private knifeT = 0;
  /** your rank icon, set as a match starts */ badge = '';
  /** the GEAR slot: ready, going on, running down, or used */
  private gearSlot(me: Player, device: Device) {
    const G = gearOf(me.kit.gear), on = me.active > 0, state = me.rig >= 0 ? 'rigging' : on ? 'on' : me.power > 0 ? 'have' : 'spent', left = on ? Math.ceil(me.active) : 0, slot = this.slots.children[1] as HTMLElement, key = state + left + G.id + device, k = on ? me.active / G.time : me.rig >= 0 ? me.rig / G.rig : 0, all = this.btn ? [slot, this.btn.gear] : [slot];
    for (const e of all) e.style.setProperty('--k', k.toFixed(3)); if (key === this.gearText) return; this.gearText = key; const time = on ? String(left) : '';
    slot.children[0].innerHTML = gearIcon(G.id); slot.children[1].textContent = time; if (this.btn) this.btn.gear.innerHTML = gearIcon(G.id) + (on ? `<em>${time}</em>` : '');
    // the belt is the one thing you press twice, so it stays lit
    for (const e of all) { e.setAttribute('aria-label', G.name); e.classList.remove('rigging', 'on', 'have', 'spent', 'again'); e.classList.add(state); e.classList.toggle('again', on && G.id === 'snapback'); }
  }
  /** a tap on the score opens the scoreboard on phones */
  onScoreTap: () => void = () => {}; /** a tap on one of the killstreaks */ onStreak: (i: number) => void = () => {};
  private runs = add('runs'); private seeker = add('seeker', '<i></i><i></i><i></i><i></i><b></b><span>Fire to split</span>'); private runText = '';
  /** what this life has earned so far, and what is ready to use */
  private streaks(me: Player, high: number) {
    const key = me.streak + '/' + me.earned.join(); if (key !== this.runText) { this.runText = key; STREAKS.forEach((s, i) => { const e = this.runs.children[i] as HTMLElement, n = me.earned[i]; e.classList.toggle('have', n > 0); e.style.setProperty('--k', String(Math.min(1, me.streak / s.kills))); e.children[1].textContent = n > 1 ? '×' + n : n ? '' : String(Math.max(0, s.kills - me.streak) || ''); }); }
    this.root.classList.toggle('flying', high >= 0); if (high >= 0) this.seeker.querySelector('b')!.textContent = Math.max(0, Math.round(high)) + ' m';
  }
  /** `high`: metres up, while your eyes are in a missile. -1 otherwise */
  fly(me: Player, high: number) { this.streaks(me, high); } private fade = add('fade'); private cheap = add('cheap');
  private map = document.createElement('canvas'); private g = this.map.getContext('2d')!; private plan: HTMLCanvasElement; private blips = new Map<number, Blip>(); private shown = ''; private gap = -1; private noteT = 0;

  private white = add('white');

  /* ---------- the death screen, points and medals ----------
     Every picture in here exists before the match starts. A death or a kill only switches things on. */
  private dead = add('dead', '<div class="whom"><span class="by"></span><b class="nm"></b></div><div class="it gun"><div class="pic"></div><b></b></div><div class="it has"><div class="disc"></div><b></b></div><i class="drain"></i>'); private pts = add('pts'); private meds = add('meds');
  private pics = new Map<string, HTMLElement>(); private badges = new Map<MedalId, HTMLElement>(); private queue: MedalId[] = []; private shownMeds: { id: MedalId; t: number }[] = []; private ptsT = 0; private paidSum = 0; private warmT = 0; private newMatch = true;
  /** put every death and medal picture this match can need on the page, unseen, during the countdown */
  rehearse(foes: Player[], all: Player[]) {
    for (const p of all) for (const w of p.kit.guns) gunPicture(w.id, w.camo); if (!this.newMatch) return; this.newMatch = false;
    const pic = this.dead.querySelector('.pic')!, put = (key: string, make: () => HTMLElement) => { let e = this.pics.get(key); if (!e) this.pics.set(key, (e = make())); if (!e.isConnected) pic.append(e); }, icon = (html: string) => () => { const e = document.createElement('div'); e.innerHTML = html; return e; };
    for (const p of foes) for (const w of p.kit.guns) put(w.id + w.camo, () => gunPicture(w.id, w.camo)); for (const e of EQUIPMENT) put(e.id, icon(equipIcon(e.id))); put('knife', icon(actionIcon('knife'))); put('magnet', icon(gearIcon('magnet'))); for (const s of STREAKS) put(s.id, icon(streakIcon(s.id)));
    this.root.classList.add('warming'); this.warmT = 1;
  }
  /** who got you, with what, and the GEAR they carry. Gone the moment you are back. */
  died(by: Player, me: Player, weapon: string) {
    const self = by === me, D = this.dead, gun = by.kit.guns.find((w) => w.name === weapon), key = gun ? gun.id + gun.camo : EQUIPMENT.find((e) => e.name === weapon)?.id ?? (weapon === gearOf('magnet').name ? 'magnet' : STREAKS.find((s) => s.name === weapon)?.id ?? 'knife'), G = gearOf(by.kit.gear), nm = D.querySelector<HTMLElement>('.nm')!;
    D.querySelector('.by')!.textContent = self ? 'Your own' : 'Killed by'; nm.textContent = self ? weapon : by.name; nm.style.setProperty('--len', String(Math.max(5, nm.textContent.length))); D.classList.toggle('self', self);
    for (const [k, e] of this.pics) e.classList.toggle('on', k === key); D.querySelector('.gun b')!.textContent = weapon; D.querySelector('.disc')!.innerHTML = gearIcon(G.id); D.querySelector('.has b')!.textContent = G.name;
  }
  /** points by the crosshair, medals under the score. Two medals at a time, the rest wait their turn. */
  paid(medals: MedalId[]) {
    this.paidSum = this.ptsT > 0.85 ? this.paidSum + KILL_POINTS : KILL_POINTS; this.pts.textContent = '+' + this.paidSum; this.ptsT = 1.1; if (medals.length) this.name.classList.remove('on'); this.pts.classList.remove('on'); void this.pts.offsetWidth; this.pts.classList.add('on');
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
  constructor(private gm: GameMap, touch: HTMLElement) {
    this.map.className = 'abs map'; this.root.append(this.white, this.lens, this.fade, this.cheap, this.map, this.cross, this.ring, this.mark, this.feed, this.ammo, this.slots, this.name, this.note, this.timer, touch, this.runs, this.seeker, this.pts, this.meds, this.dead, this.score, this.table, this.final); for (const m of MEDALS) { const e = document.createElement('div'); e.className = 'med'; e.innerHTML = `${medalBadge(m.id)}<div><b>${m.name}</b><span>+${medalOf(m.id).points}</span></div>`; this.badges.set(m.id, e); this.meds.append(e); } STREAKS.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'run'; b.setAttribute('aria-label', s.name); b.innerHTML = streakIcon(s.id) + '<em></em>'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onStreak(i); }); this.runs.append(b); }); this.score.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onScoreTap(); }); for (let i = 0; i < 5; i++) { const t = add('tag'); this.tags.push(t); this.root.append(t); } this.plan = this.drawPlan();
  }
  private drawPlan() {
    const S = 8, c = document.createElement('canvas'); c.width = (this.gm.halfX * 2 + 4) * S; c.height = (this.gm.halfZ * 2 + 4) * S; const g = c.getContext('2d')!; g.scale(S, S); g.translate(this.gm.halfX + 2, this.gm.halfZ + 2);
    g.fillStyle = '#3a4245'; g.fillRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2); g.strokeStyle = '#c9c6bb'; g.lineWidth = 0.35; g.strokeRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2);
    const tone: Record<string, string> = { container: '#a7a79d', crate: '#8b8a80', barrier: '#8b8a80', hut: '#a7a79d', power: '#a7a79d', forklift: '#8b8a80', pallets: '#8b8a80', deck: '#68757a', stair: '#7d898d', tunnel: '#59656a', 'tunnel-part': '#a7a79d', 'crane-leg': '#a7a79d', wall: '#a7a79d', part: '#a7a79d', jag: '#a7a79d', sill: '#a7a79d', glass: '#7fa6ad', coolL: '#8b8a80', coolB: '#8b8a80', shelf: '#8b8a80', rack: '#8b8a80', till: '#8b8a80', stock: '#8b8a80', stock2: '#8b8a80', stock3: '#8b8a80', ice: '#8b8a80', vend: '#8b8a80', dump: '#8b8a80', pump: '#8b8a80', can: '#8b8a80', isl: '#59656a', post: '#a7a79d', tw: '#a7a79d', slab: '#a7a79d', pil: '#a7a79d', broke: '#8b8a80', sink: '#8b8a80', wc: '#8b8a80', base: '#68757a', base2: '#68757a', topr: '#a7a79d', ramp: '#7d898d', ply: '#a7a79d', aframe: '#a7a79d', jersey: '#8b8a80', low: '#8b8a80', wing: '#a7a79d', tyre: '#8b8a80', cont: '#a7a79d', rubble: '#8b8a80', tree: '#6f8464', mast: '#8b8a80', gpost: '#a7a79d', bench: '#68757a' };
    if (this.gm.wet) { g.fillStyle = '#3f8f86'; for (let x = -this.gm.halfX; x < this.gm.halfX; x += 0.25) for (let z = -this.gm.halfZ; z < this.gm.halfZ; z += 0.25) if (this.gm.wet(x, z)) g.fillRect(x, z, 0.27, 0.27); }
    for (const s of [...this.gm.solids].sort((a, b) => a.h - b.h)) { const f = tone[s.kind]; if (!f) continue; g.save(); g.translate(s.x, s.z); g.rotate(-(s.r ?? 0)); g.fillStyle = f; g.fillRect(-s.w / 2, -s.d / 2, s.w, s.d); g.restore(); } return c;
  }

  setMap(gm: GameMap) { if (gm === this.gm) return; this.gm = gm; this.plan = this.drawPlan(); }
  show(on: boolean) { this.root.classList.toggle('on', on); }
  title(t: string, sub = '') { this.name.children[0].textContent = t; this.name.children[1].textContent = sub; this.name.classList.remove('on'); void this.name.offsetWidth; this.name.classList.add('on'); }
  say(t: string, seconds: number) { this.note.textContent = t; this.noteT = seconds; }
  hit(kill: boolean) { this.mark.className = 'abs mark'; void this.mark.offsetWidth; this.mark.classList.add(kill ? 'kill' : 'hit'); }
  kill(by: Player, who: Player, weapon: string, head: boolean, me: Player) {
    const side = (p: Player) => (p === me ? 'self' : p.team === me.team ? 'mate' : 'foe'), e = document.createElement('div'), n = (p: Player) => { const s = document.createElement('span'); s.className = side(p); s.textContent = p.name; return s; }, w = document.createElement('small'); w.textContent = weapon + (head ? ', headshot' : '');
    const gun = by.kit.guns.find((g) => g.name === weapon), art = by === who ? null : gun ? gunThumb(gun.id, gun.camo, true) : null, id = EQUIPMENT.find((q) => q.name === weapon)?.id, G = GEARS.find((g) => g.name === weapon), K = STREAKS.find((s) => s.name === weapon), icon = by === who || art ? '' : id ? equipIcon(id) : G ? gearIcon(G.id) : K ? streakIcon(K.id) : weapon === 'Knife' ? actionIcon('knife') : '';
    if (art || icon) { w.className = 'how'; w.textContent = ''; w.setAttribute('role', 'img'); w.setAttribute('aria-label', weapon + (head ? ', headshot' : '')); if (art) w.append(art); else w.innerHTML = icon; if (head) w.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="hs"><circle cx="12" cy="12" r="7"/><path d="M12 1v7M12 16v7M1 12h7M16 12h7"/></svg>'); }
    if (by === who) w.textContent = 'blew themselves up'; e.append(n(by), w); if (by !== who) e.append(n(who)); this.feed.append(e); while (this.feed.children.length > 4) this.feed.firstChild!.remove(); setTimeout(() => e.remove(), 5000);
  }
  empty() { for (const e of [this.slots.children[1] as HTMLElement, this.btn?.gear]) { if (!e) continue; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); } this.say('GEAR used. It comes back next life.', 1.4); }
  /** someone fired without a silencer: show where they were, then let it fade */
  ping(p: Player, now: number, far = false) { this.blips.set(p.id, { x: p.x, z: p.z, t: now, far }); }
  reset(team: number, rules: Rules) { this.newMatch = true; this.clearMedals(); this.gearText = this.runText = ''; this.knifeT = 0; this.blips.clear(); this.feed.replaceChildren(); this.team = team; this.tdm = rules.mode !== 'practice'; this.ffa = rules.mode === 'ffa'; this.score.style.display = this.tdm ? '' : 'none'; this.final.className = 'abs final'; this.table.className = 'abs table'; this.boardOn = false; this.timer.textContent = ''; this.counted = 0; this.noteT = 0; this.note.textContent = ''; this.shown = this.scoreText = ''; this.tags.forEach((t) => { t.style.opacity = '0'; }); }
  scope(on: boolean) { this.lens.classList.toggle('on', on); }
  count(n: number) { if (n === this.counted) return; this.counted = n; this.timer.textContent = n > 0 ? String(n) : ''; if (n > 0 && n < 4) sound.tick(); }
  result(t: string, m: Match, me: Player) { this.say('', 0); this.clearMedals(); this.fade.style.opacity = '0'; this.final.children[0].textContent = t; this.final.children[1].textContent = `${m.scores[me.team]} to ${this.rival(m)}`; this.final.className = 'abs final on ' + t.toLowerCase(); setTimeout(() => { if (this.final.classList.contains('on')) { this.fill(m, me); this.table.className = 'abs table on low'; } }, 1500); }
  /** hold to see the scoreboard */
  board(m: Match, me: Player, on: boolean) { on = on && this.tdm && m.phase !== 'over'; if (on !== this.boardOn) { this.boardOn = on; this.boardT = -1; this.table.className = 'abs table' + (on ? ' on' : ''); } if (on && m.time - this.boardT > 0.3) { this.boardT = m.time; this.fill(m, me); } }
  /** the other side's score. In Free-for-all, whoever is doing best besides you */
  private rival(m: Match) { return this.ffa ? Math.max(0, ...m.scores.filter((_, i) => i !== this.team)) : m.scores[1 - this.team]; }
  private fill(m: Match, me: Player) {
    const side = (team: number, label: string, cls: string) => { const d = document.createElement('section'); d.className = cls; const h = document.createElement('header'); for (const [t, c] of [[label, 'n'], ['Points', ''], ['Kills', ''], ['Deaths', '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; h.append(x); } d.append(h);
      for (const p of m.players.filter((q) => this.ffa || q.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)) { const r = document.createElement('div'); if (p === me) r.className = 'self'; for (const [t, c] of [[p.name, 'n'], [String(m.tally(p).points), ''], [String(p.kills), ''], [String(p.deaths), '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; r.append(x); } if (p === me && this.badge) r.children[0].insertAdjacentHTML('afterbegin', this.badge); d.append(r); } return d; };
    this.table.classList.toggle('solo', this.ffa); if (this.ffa) { this.table.replaceChildren(side(me.team, 'Free-for-all', 'solo')); return; }
    this.table.replaceChildren(side(me.team, `Your team ${m.scores[me.team]}`, 'mate'), side(1 - me.team, `Enemy ${m.scores[1 - me.team]}`, 'foe'));
  }
  /** teammates' names float over their heads. Enemies get nothing. */
  names(m: Match, me: Player, cam: T.PerspectiveCamera, w: number, h: number) {
    let i = 0; const v = this.v; if (m.phase !== 'over') for (const p of m.players) { if (p === me || p.team !== me.team || !p.alive || i >= this.tags.length) continue; v.set(p.x, p.y + p.height + 0.28, p.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue; const t = this.tags[i++], d = Math.hypot(p.x - me.x, p.z - me.z), mid = Math.hypot(v.x * w, v.y * h) / 2; if (t.textContent !== p.name) t.textContent = p.name; t.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-100%)`; t.style.opacity = String((mid < 40 && me.aim > 0.5 ? 0.25 : 1) * (d > 30 ? 0.55 : 0.9)); }
    for (; i < this.tags.length; i++) this.tags[i].style.opacity = '0';
  }
  private v = new T.Vector3();

  update(match: Match, me: Player, x: number, z: number, yaw: number, dt: number, device: Device, charge: number, fovScale: number, cheapHurt: number) {
    this.root.classList.toggle('touching', device === 'touch');
    const gap = Math.round(3 + spreadOf(me) * fovScale); if (gap !== this.gap) { this.gap = gap; this.cross.style.setProperty('--g', gap + 'px'); }
    this.cross.style.opacity = me.alive && me.knife <= 0 && me.tossed <= 0 && (!gearHands(me) || (me.kit.gear === 'magnet' && me.active > 0)) && (me.slide <= 0 || me.kit.augments.includes('evasion')) && me.aim < 0.45 && !me.sprinting && !me.mantle ? '1' : '0';
    const spare = me.spare[me.slot], low = me.ammo <= me.weapon.magazine * 0.27, text = me.reload > 0 ? 'Reloading' : me.ammo === 0 && spare === 0 ? 'Out of ammo' : me.weapon.name, s = [me.ammo, spare, text, me.gear, me.kit.equipment].join('/'), B = this.btn;
    if (s !== this.shown) {
      this.shown = s; const rounds = (b: Element, i: Element) => { b.textContent = String(me.ammo); b.className = low ? 'low' : ''; i.textContent = spare === Infinity ? '' : String(spare); i.className = spare === 0 ? 'low' : ''; }, e = equipOf(me.kit.equipment), many = me.gear > 1 && me.gear < 9 ? `×${me.gear}` : '', slot = this.slots.children[0];
      rounds(this.ammo.children[0], this.ammo.children[1]); this.ammo.children[2].textContent = text; slot.children[0].innerHTML = equipIcon(e.id); slot.children[1].textContent = many;
      if (B) { rounds(B.reload.children[0], B.reload.children[1]); B.swap.textContent = me.weapon.name; B.swap.classList.toggle('long', me.weapon.name.length > 9); B.equip.innerHTML = equipIcon(e.id) + (many && `<em>${many}</em>`); }
      for (const q of B ? [slot, B.equip] : [slot]) { q.setAttribute('aria-label', e.name); q.classList.toggle('have', me.gear > 0); q.classList.toggle('spent', me.gear <= 0); }
    }
    this.gearSlot(me, device); this.runMedals(dt);
    if (B) {
      B.reload.style.setProperty('--k', me.reload > 0 ? (1 - me.reload / (me.reloadAll || 1)).toFixed(2) : '0');
      if (this.held !== !!me.cling) { this.held = !!me.cling; B.jump.innerHTML = actionIcon(this.held ? 'drop' : 'jump'); B.jump.setAttribute('aria-label', this.held ? 'Drop' : 'Jump'); B.jump.classList.toggle('drop', this.held); }
      // the knife button stays a moment longer than the enemy, so it can't vanish from under a thumb
      this.knifeT = match.phase === 'live' && match.knifeNear(me) ? 0.35 : this.knifeT - dt; B.knife.classList.toggle('near', me.alive && this.knifeT > 0);
    }
    const gone = !me.alive && match.phase !== 'over'; this.root.classList.toggle('gone', gone); if (gone) this.dead.style.setProperty('--k', Math.max(0, Math.min(1, me.respawn / HEALTH.respawn)).toFixed(3));
    if (this.tdm) { const c = Math.max(0, Math.ceil(match.phase === 'warmup' ? match.rules.seconds : match.clock)), t = `${match.scores[this.team]}|${Number.isFinite(c) ? `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}` : ''}|${this.rival(match)}`; if (t !== this.scoreText) { this.scoreText = t; t.split('|').forEach((x, i) => { this.score.children[i].textContent = x; }); this.score.classList.toggle('late', c <= 30 && match.phase === 'live'); } }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.textContent = '';
    this.ring.style.opacity = charge > 0.03 ? '1' : '0'; this.ring.style.setProperty('--k', charge.toFixed(2)); this.fade.style.opacity = me.alive || match.phase === 'over' ? '0' : String(Math.max(0, 1 - me.respawn / 0.35)); this.cheap.style.opacity = String(cheapHurt); this.white.style.opacity = me.alive ? String(Math.min(1, me.blind * 0.9)) : '0';
    if (Q.trim < 1 || (this.turn = !this.turn)) this.radar(match, me, x, z, yaw);
  }
  private turn = false;
  private radar(match: Match, me: Player, x: number, z: number, yaw: number) {
    const size = this.map.clientWidth || 150, dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(size * dpr); if (this.map.width !== px) this.map.width = this.map.height = px;
    const g = this.g, k = (px / 34), P = this.plan; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.fillStyle = '#14181ab8'; g.fillRect(0, 0, px, px); g.save(); g.translate(px / 2, px * 0.56); g.rotate(yaw); g.scale(k, k); g.translate(-x, -z); g.globalAlpha = 0.9; g.drawImage(P, -this.gm.halfX - 2, -this.gm.halfZ - 2, this.gm.halfX * 2 + 4, this.gm.halfZ * 2 + 4); g.globalAlpha = 1;
    const dot = (X: number, Z: number, c: string, a: number, r = 0.85) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(X, Z, r, 0, 7); g.fill(); g.globalAlpha = 1; };
    for (const p of match.players) if (p !== me && p.alive && p.team === me.team) dot(p.x, p.z, '#6fb9d6', 1);
    for (const [id, b] of this.blips) { const a = 1 - (match.time - b.t) / 1.6; if (a <= 0) { this.blips.delete(id); continue; } 
      // a satellite sees past the edge of the radar: those further off sit on its rim
      let X = b.x, Z = b.z, r = 1.05; if (b.far) { const c = Math.cos(yaw), s = Math.sin(yaw), u = (X - x) * c - (Z - z) * s, v = (X - x) * s + (Z - z) * c, q = Math.min(1, 16 / Math.abs(u || 1e-6), (v < 0 ? 18 : 14) / Math.abs(v || 1e-6)); if (q < 1) { X = x + (u * c + v * s) * q; Z = z + (-u * s + v * c) * q; r = 0.8; } }
      dot(X, Z, '#ff5a2e', Math.min(1, a * 1.6), r); }
    g.restore(); g.save(); g.translate(px / 2, px * 0.56); g.scale(k, k); g.fillStyle = '#f4f2ea'; g.beginPath(); g.moveTo(0, -1.35); g.lineTo(0.95, 1.05); g.lineTo(0, 0.5); g.lineTo(-0.95, 1.05); g.fill(); g.restore();
  }
}
