import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import { spreadOf } from '../sim/player';
import type { GameMap } from '../sim/dockyard';
import type { Device } from './input';

const add = (cls: string, html = '') => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; return e; };
interface Blip { x: number; z: number; t: number }

export class Hud {
  readonly root = document.getElementById('hud')!;
  private cross = add('cross', '<i></i><i></i><i></i><i></i>'); private mark = add('mark', '<svg viewBox="0 0 34 34"><path d="M5 5l7 7M29 5l-7 7M5 29l7-7M29 29l-7-7"/></svg>'); private ring = add('ring', '<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20"/></svg>');
  private feed = add('feed'); private ammo = add('ammo', '<b></b><span></span>'); private slots = add('slots', '<div class="slot">EQUIP<kbd></kbd></div><div class="slot">GEAR<kbd></kbd></div>'); private note = add('note'); private name = add('name'); private fade = add('fade'); private cheap = add('cheap');
  private map = document.createElement('canvas'); private g = this.map.getContext('2d')!; private plan: HTMLCanvasElement; private blips = new Map<number, Blip>(); private shown = ''; private gap = -1; private noteT = 0;

  constructor(private gm: GameMap, touch: HTMLElement) {
    this.map.className = 'abs map'; this.root.append(this.fade, this.cheap, this.map, this.cross, this.ring, this.mark, this.feed, this.ammo, this.slots, this.name, this.note, touch); this.plan = this.drawPlan();
  }
  private drawPlan() {
    const S = 8, c = document.createElement('canvas'); c.width = (this.gm.halfX * 2 + 4) * S; c.height = (this.gm.halfZ * 2 + 4) * S; const g = c.getContext('2d')!; g.scale(S, S); g.translate(this.gm.halfX + 2, this.gm.halfZ + 2);
    g.fillStyle = '#3a4245'; g.fillRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2); g.strokeStyle = '#c9c6bb'; g.lineWidth = 0.35; g.strokeRect(-this.gm.halfX, -this.gm.halfZ, this.gm.halfX * 2, this.gm.halfZ * 2);
    const tone: Record<string, string> = { container: '#a7a79d', crate: '#8b8a80', barrier: '#8b8a80', hut: '#a7a79d', power: '#a7a79d', forklift: '#8b8a80', pallets: '#8b8a80', deck: '#68757a', stair: '#7d898d', tunnel: '#59656a', 'tunnel-part': '#a7a79d', 'crane-leg': '#a7a79d' };
    for (const s of [...this.gm.solids].sort((a, b) => a.h - b.h)) { const f = tone[s.kind]; if (!f) continue; g.save(); g.translate(s.x, s.z); g.rotate(-(s.r ?? 0)); g.fillStyle = f; g.fillRect(-s.w / 2, -s.d / 2, s.w, s.d); g.restore(); } return c;
  }

  show(on: boolean) { this.root.classList.toggle('on', on); }
  title(t: string) { this.name.textContent = t; this.name.classList.remove('on'); void this.name.offsetWidth; this.name.classList.add('on'); }
  say(t: string, seconds: number) { this.note.textContent = t; this.noteT = seconds; }
  hit(kill: boolean) { this.mark.className = 'abs mark'; void this.mark.offsetWidth; this.mark.classList.add(kill ? 'kill' : 'hit'); }
  kill(by: Player, who: Player, weapon: string, head: boolean) {
    const side = (p: Player) => (p.team === 0 ? 'mate' : 'foe'), e = document.createElement('div'), n = (p: Player) => { const s = document.createElement('span'); s.className = side(p); s.textContent = p.name; return s; }, w = document.createElement('small'); w.textContent = weapon + (head ? ', headshot' : '');
    e.append(n(by), w, n(who)); this.feed.append(e); while (this.feed.children.length > 4) this.feed.firstChild!.remove(); setTimeout(() => e.remove(), 5000);
  }
  empty(slot: 'gear' | 'equipment') { const s = this.slots.children[slot === 'gear' ? 1 : 0] as HTMLElement; s.classList.remove('no'); void s.offsetWidth; s.classList.add('no'); this.say(slot === 'gear' ? 'GEAR abilities arrive in a later build' : 'Equipment arrives in a later build', 1.6); }
  /** someone fired without a silencer: show where they were, then let it fade */
  ping(p: Player, now: number) { this.blips.set(p.id, { x: p.x, z: p.z, t: now }); }
  reset() { this.blips.clear(); this.feed.replaceChildren(); }

  update(match: Match, me: Player, x: number, z: number, yaw: number, dt: number, device: Device, charge: number, fovScale: number, cheapHurt: number) {
    this.root.classList.toggle('touching', device === 'touch');
    const gap = Math.round(3 + spreadOf(me) * fovScale); if (gap !== this.gap) { this.gap = gap; this.cross.style.setProperty('--g', gap + 'px'); }
    this.cross.style.opacity = me.alive && me.aim < 0.45 && !me.sprinting && !me.mantle ? '1' : '0';
    const text = me.reload > 0 ? 'Reloading' : me.weapon.name, s = me.ammo + text + device; if (s !== this.shown) { this.shown = s; const b = this.ammo.children[0], n = this.ammo.children[1]; b.textContent = String(me.ammo); b.className = me.ammo <= 8 ? 'low' : ''; n.textContent = text; const k = this.slots.querySelectorAll('kbd'); k[0].textContent = device === 'pad' ? 'RB' : 'G'; k[1].textContent = device === 'pad' ? 'LB' : 'Q'; }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.textContent = '';
    this.ring.style.opacity = charge > 0.03 ? '1' : '0'; this.ring.style.setProperty('--k', charge.toFixed(2)); this.fade.style.opacity = me.alive ? '0' : String(Math.max(0, 1 - me.respawn / 0.35)); this.cheap.style.opacity = String(cheapHurt);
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
