import type { Match, Rules } from '../sim/match';
import * as T from 'three';
import type { Player } from '../sim/player';
import { spreadOf } from '../sim/player';
import type { GameMap } from '../sim/dockyard';
import type { Device } from './input';
import { sound } from './audio';

const add = (cls: string, html = '') => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; return e; };
interface Blip { x: number; z: number; t: number }

export class Hud {
  readonly root = document.getElementById('hud')!;
  private cross = add('cross', '<i></i><i></i><i></i><i></i>'); private mark = add('mark', '<svg viewBox="0 0 34 34"><path d="M5 5l7 7M29 5l-7 7M5 29l7-7M29 29l-7-7"/></svg>'); private ring = add('ring', '<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/></svg>');
  private feed = add('feed'); private ammo = add('ammo', '<b></b><i></i><span></span>'); private lens = add('lens', '<i></i><i></i>'); private slots = add('slots', '<div class="slot">EQUIP<kbd></kbd></div><div class="slot">GEAR<kbd></kbd></div>'); private note = add('note'); private name = add('name', '<b></b><span></span>'); private score = add('score', '<b class="mate">0</b><time></time><b class="foe">0</b>'); private table = add('table'); private final = add('final', '<b></b><span></span>'); private timer = add('timer'); private tags: HTMLElement[] = []; private team = 0; private tdm = false; private boardOn = false; private boardT = 0; private counted = 0; private scoreText = '';
  /** a tap on the score opens the scoreboard on phones */
  onScoreTap: () => void = () => {}; private fade = add('fade'); private cheap = add('cheap');
  private map = document.createElement('canvas'); private g = this.map.getContext('2d')!; private plan: HTMLCanvasElement; private blips = new Map<number, Blip>(); private shown = ''; private gap = -1; private noteT = 0;

  constructor(private gm: GameMap, touch: HTMLElement) {
    this.map.className = 'abs map'; this.root.append(this.lens, this.fade, this.cheap, this.map, this.cross, this.ring, this.mark, this.feed, this.ammo, this.slots, this.name, this.note, this.timer, touch, this.score, this.table, this.final); this.score.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onScoreTap(); }); for (let i = 0; i < 5; i++) { const t = add('tag'); this.tags.push(t); this.root.append(t); } this.plan = this.drawPlan();
  }
  private drawPlan() {
    const S = 8, c = document.createElement('canvas'); c.width = (this.gm.halfX * 2 + 4) * S; c.height = (this.gm.halfZ * 2 + 4) * S; const g = c.getContext('2d')!; g.scale(S, S); g.translate(this.gm.halfX + 2, this.gm.halfZ + 2);
    g.fillStyle = '#3a4245'; g.fillRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2); g.strokeStyle = '#c9c6bb'; g.lineWidth = 0.35; g.strokeRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2);
    const tone: Record<string, string> = { container: '#a7a79d', crate: '#8b8a80', barrier: '#8b8a80', hut: '#a7a79d', power: '#a7a79d', forklift: '#8b8a80', pallets: '#8b8a80', deck: '#68757a', stair: '#7d898d', tunnel: '#59656a', 'tunnel-part': '#a7a79d', 'crane-leg': '#a7a79d' };
    for (const s of [...this.gm.solids].sort((a, b) => a.h - b.h)) { const f = tone[s.kind]; if (!f) continue; g.save(); g.translate(s.x, s.z); g.rotate(-(s.r ?? 0)); g.fillStyle = f; g.fillRect(-s.w / 2, -s.d / 2, s.w, s.d); g.restore(); } return c;
  }

  show(on: boolean) { this.root.classList.toggle('on', on); }
  title(t: string, sub = '') { this.name.children[0].textContent = t; this.name.children[1].textContent = sub; this.name.classList.remove('on'); void this.name.offsetWidth; this.name.classList.add('on'); }
  say(t: string, seconds: number) { this.note.textContent = t; this.noteT = seconds; }
  hit(kill: boolean) { this.mark.className = 'abs mark'; void this.mark.offsetWidth; this.mark.classList.add(kill ? 'kill' : 'hit'); }
  kill(by: Player, who: Player, weapon: string, head: boolean, me: Player) {
    const side = (p: Player) => (p === me ? 'self' : p.team === me.team ? 'mate' : 'foe'), e = document.createElement('div'), n = (p: Player) => { const s = document.createElement('span'); s.className = side(p); s.textContent = p.name; return s; }, w = document.createElement('small'); w.textContent = weapon + (head ? ', headshot' : '');
    if (by === who) w.textContent = 'blew themselves up'; e.append(n(by), w); if (by !== who) e.append(n(who)); this.feed.append(e); while (this.feed.children.length > 4) this.feed.firstChild!.remove(); setTimeout(() => e.remove(), 5000);
  }
  empty(slot: 'gear' | 'equipment') { const s = this.slots.children[slot === 'gear' ? 1 : 0] as HTMLElement; s.classList.remove('no'); void s.offsetWidth; s.classList.add('no'); this.say(slot === 'gear' ? 'GEAR abilities arrive in a later build' : 'Equipment arrives in a later build', 1.6); }
  /** someone fired without a silencer: show where they were, then let it fade */
  ping(p: Player, now: number) { this.blips.set(p.id, { x: p.x, z: p.z, t: now }); }
reset(team: number, rules: Rules) { this.blips.clear(); this.feed.replaceChildren(); this.team = team; this.tdm = rules.mode === 'tdm'; this.score.style.display = this.tdm ? '' : 'none'; this.final.className = 'abs final'; this.table.className = 'abs table'; this.boardOn = false; this.timer.textContent = ''; this.counted = 0; this.noteT = 0; this.note.textContent = ''; this.shown = this.scoreText = ''; this.tags.forEach((t) => { t.style.opacity = '0'; }); }
  scope(on: boolean) { this.lens.classList.toggle('on', on); }
  count(n: number) { if (n === this.counted) return; this.counted = n; this.timer.textContent = n > 0 ? String(n) : ''; if (n > 0 && n < 4) sound.tick(); }
  result(t: string, m: Match, me: Player) { this.say('', 0); this.fade.style.opacity = '0'; this.final.children[0].textContent = t; this.final.children[1].textContent = `${m.scores[me.team]} to ${m.scores[1 - me.team]}`; this.final.className = 'abs final on ' + t.toLowerCase(); setTimeout(() => { if (this.final.classList.contains('on')) { this.fill(m, me); this.table.className = 'abs table on low'; } }, 1500); }
  /** hold to see the scoreboard */
  board(m: Match, me: Player, on: boolean) { on = on && this.tdm && m.phase !== 'over'; if (on !== this.boardOn) { this.boardOn = on; this.boardT = -1; this.table.className = 'abs table' + (on ? ' on' : ''); } if (on && m.time - this.boardT > 0.3) { this.boardT = m.time; this.fill(m, me); } }
  private fill(m: Match, me: Player) {
    const side = (team: number, label: string, cls: string) => { const d = document.createElement('section'); d.className = cls; const h = document.createElement('header'); for (const [t, c] of [[label, 'n'], ['Kills', ''], ['Deaths', '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; h.append(x); } d.append(h);
      for (const p of m.players.filter((q) => q.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)) { const r = document.createElement('div'); if (p === me) r.className = 'self'; for (const [t, c] of [[p.name, 'n'], [String(p.kills), ''], [String(p.deaths), '']]) { const x = document.createElement('span'); x.textContent = t; x.className = c; r.append(x); } d.append(r); } return d; };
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
    this.cross.style.opacity = me.alive && me.knife <= 0 && me.aim < 0.45 && !me.sprinting && !me.mantle ? '1' : '0';
    const text = me.reload > 0 ? 'Reloading' : me.ammo === 0 && me.spare[me.slot] === 0 ? 'Out of ammo' : me.weapon.name, left = me.spare[me.slot], s = me.ammo + '/' + left + text + device; if (s !== this.shown) { this.shown = s; const b = this.ammo.children[0], n = this.ammo.children[2]; b.textContent = String(me.ammo); b.className = me.ammo <= me.weapon.magazine * 0.27 ? 'low' : ''; this.ammo.children[1].textContent = left === Infinity ? '' : String(left); (this.ammo.children[1] as HTMLElement).className = left === 0 ? 'low' : ''; n.textContent = text; const k = this.slots.querySelectorAll('kbd'); k[0].textContent = device === 'pad' ? 'RB' : 'G'; k[1].textContent = device === 'pad' ? 'LB' : 'Q'; }
    if (this.tdm) { const c = Math.max(0, Math.ceil(match.phase === 'warmup' ? match.rules.seconds : match.clock)), t = `${match.scores[this.team]}|${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}|${match.scores[1 - this.team]}`; if (t !== this.scoreText) { this.scoreText = t; t.split('|').forEach((x, i) => { this.score.children[i].textContent = x; }); this.score.classList.toggle('late', c <= 30 && match.phase === 'live'); } }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.textContent = '';
    this.ring.style.opacity = charge > 0.03 ? '1' : '0'; this.ring.style.setProperty('--k', charge.toFixed(2)); this.fade.style.opacity = me.alive || match.phase === 'over' ? '0' : String(Math.max(0, 1 - me.respawn / 0.35)); this.cheap.style.opacity = String(cheapHurt);
    this.radar(match, me, x, z, yaw);
  }
  private radar(match: Match, me: Player, x: number, z: number, yaw: number) {
    const size = this.map.clientWidth || 150, dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(size * dpr); if (this.map.width !== px) this.map.width = this.map.height = px;
    const g = this.g, k = (px / 34), P = this.plan; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.fillStyle = '#14181ab8'; g.fillRect(0, 0, px, px); g.save(); g.translate(px / 2, px * 0.56); g.rotate(yaw); g.scale(k, k); g.translate(-x, -z); g.globalAlpha = 0.9; g.drawImage(P, -this.gm.halfX - 2, -this.gm.halfZ - 2, this.gm.halfX * 2 + 4, this.gm.halfZ * 2 + 4); g.globalAlpha = 1;
    const dot = (X: number, Z: number, c: string, a: number, r = 0.85) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(X, Z, r, 0, 7); g.fill(); g.globalAlpha = 1; };
    for (const p of match.players) if (p !== me && p.alive && p.team === me.team) dot(p.x, p.z, '#6fb9d6', 1);
    for (const [id, b] of this.blips) { const a = 1 - (match.time - b.t) / 1.6; if (a <= 0) { this.blips.delete(id); continue; } dot(b.x, b.z, '#ff5a2e', Math.min(1, a * 1.6), 1.05); }
    g.restore(); g.save(); g.translate(px / 2, px * 0.56); g.scale(k, k); g.fillStyle = '#f4f2ea'; g.beginPath(); g.moveTo(0, -1.35); g.lineTo(0.95, 1.05); g.lineTo(0, 0.5); g.lineTo(-0.95, 1.05); g.fill(); g.restore();
  }
}
