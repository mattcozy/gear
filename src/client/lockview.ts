// Everything Lockout puts on this screen: the servers, the key, the round's own score, what to press, and the eyes of whoever is still alive once you are not.
import * as T from 'three';
import { LYING, type LockEvent, type Lockout, type Why } from '../sim/lockout';
import { LETTERS } from '../sim/sites';
import { LOCK } from '../sim/tuning';
import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import { wrap } from '../sim/solid';
import { ServerModel, keyModel } from '../art/server';
import { J, type Figure } from '../art/figures';
import type { Effects } from '../art/effects';
import type { Device, TouchButtons } from './input';
import type { Hud } from './hud';
import { sound } from './audio';

const add = (cls: string, html = '', to?: HTMLElement) => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; to?.append(e); return e; };
export const KEY_ICON = '<svg viewBox="0 0 48 48" class="gi" aria-hidden="true"><path d="M12 14h24v28H12z"/><path d="M18 14V6h12v8" class="w"/><path d="M18 21h12M18 27h12M18 33h7" class="w"/></svg>';
const RESULT: Record<Why, string> = { locked: 'Server locked out', decrypted: 'Decrypted in time', attackers: 'Attackers down', defenders: 'Defenders down', time: 'Time’s up' };
/** seconds of seeing who got you before your eyes move on to a teammate */
const LINGER = 2.2;
/** the lights when a server locks out: for how many seconds, and how much of the light goes at most */
const SHORT = 0.5, DIM = 0.4;

export class LockView {
  private servers: ServerModel[] = []; private on = false; private key = keyModel(); private work = new Map<number, number>(); private beatT = 0; private t = 0; /** when a server last died, on the real clock: a slow device must not stretch the dark */ private flash = -1e6; private opened = -1;
  private bar: HTMLElement; private tags: HTMLElement[]; private drop: HTMLElement; private hold: HTMLElement; private chip: HTMLElement; private eyes: HTMLElement; private shown = ''; private said = ''; private watchT = 0; private counted = 0;
  /** who you are watching, and whether through their eyes */
  watching: Player | null = null; first = false; canFirst: (p: Player) => boolean = () => false; private back = 2.6; private yaw = 0; private pitch = 0;
  constructor(private stage: T.Group, private fx: Effects, private hud: Hud) {
    const R = hud.root, before = (cls: string, html = '') => { const e = add(cls, html); R.insertBefore(e, R.firstChild); return e; };
    this.tags = LETTERS.map((l) => before('site', `<i><b>${l}</b></i><span></span>`)); this.drop = before('site key', `<i>${KEY_ICON}</i><span></span>`);
    this.bar = add('lk', '', R); const side = (c: string) => `<section class="${c}"><b>0</b><em></em><div></div></section>`; this.bar.innerHTML = side('mate') + '<div class="mid"><time></time><small></small></div>' + side('foe'); this.bar.addEventListener('pointerdown', (e) => { e.preventDefault(); hud.onScoreTap(); });
    this.hold = add('hold', '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42"/></svg><b></b><span></span>', R); this.chip = add('haskey', `${KEY_ICON}<b>You have the key</b>`, R); this.eyes = add('eyes', '<small>Watching</small><b></b><span></span>', R);
  }
  /** a match begins. Builds what it needs now, so nothing is new later */
  begin(m: Match) {
    this.end(); const L = m.lock; this.hud.root.classList.toggle('lockout', !!L); if (!L) return; this.on = true; this.servers = L.sites.map((s, i) => { const v = new ServerModel(LETTERS[i]); v.root.position.set(s.x, s.y, s.z); v.root.rotation.y = s.yaw; this.stage.add(v.root); v.update('idle', 0, 0, 0.1); return v; }); this.stage.add(this.key); this.key.visible = false; this.shown = this.said = ''; this.watching = null; this.first = false; this.opened = -1; this.flash = -1e6; this.work.clear();
    for (const s of this.bar.querySelectorAll('section')) { s.querySelector('div')!.replaceChildren(...Array.from({ length: m.rules.limit }, () => document.createElement('i'))); }
  }
  end() { for (const s of this.servers) s.root.removeFromParent(); this.servers = []; this.key.removeFromParent(); this.on = false; this.watching = null; this.hud.root.classList.remove('lockout', 'watching'); }
  parade(on: boolean) { for (const s of this.servers) s.parade(on); }
  /** how much dimmer the world is because a server just died close by. Two dips and it's over: never long enough or dark enough to hide anyone */
  gloom(at: { x: number; z: number }, L: Lockout | null) { const t = (performance.now() - this.flash) / 1000; if (!L || t >= SHORT || L.site < 0) return 0; const s = L.sites[L.site]; return Math.max(0, 1 - Math.hypot(s.x - at.x, s.z - at.z) / 26) * DIM * (t < 0.12 ? 1 : t < 0.24 ? 0.1 : (SHORT - t) / (SHORT - 0.24)); }

  event(e: LockEvent, m: Match, me: Player) {
    const L = m.lock; if (!L) return; const ours = m.get(e.who)?.team === me.team, mine = e.who === me.id, atk = me.team === L.attack, at = mine && me.alive ? undefined : e.at, S = LETTERS[e.site] ?? '';
    if (e.what === 'round') { this.watching = null; this.opened = -1; this.flash = -1e6; this.counted = 0; sound.lock('round'); this.hud.title(atk ? 'Attack' : 'Defend', atk ? 'Encrypt one server' : 'Keep both servers running'); }
    else if (e.what === 'go') { sound.go(); this.hud.count(0); }
    else if (e.what === 'given') { if (mine) this.hud.say('You have the key', 2.5); }
    else if (e.what === 'key') { sound.lock('key', at); if (atk) this.hud.say(mine ? 'You have the key' : 'Key picked up', 1.8); }
    else if (e.what === 'drop') { sound.lock('drop', e.at); if (atk) this.hud.say('Key dropped', 2.2); }
    else if (e.what === 'start') { sound.lock('in', at, 1, L.stage === 'locked' ? 0.86 : 1); if (ours && !mine) this.hud.say(`${L.stage === 'locked' ? 'Decrypting' : 'Encrypting'} ${S}`, 2); }
    else if (e.what === 'stop') sound.lock('off', at);
    else if (e.what === 'encrypted') { this.beatT = 1; sound.lock('lock', e.at); this.hud.title(`${S} is encrypted`, atk ? `Guard it for ${LOCK.lockout} seconds` : 'Decrypt it before it locks out'); this.sparks(e.at, 14, '#ff5a3a'); }
    else if (e.what === 'decrypted') { this.opened = e.site; sound.lock('open', e.at); this.sparks(e.at, 10, '#7df0c0'); this.hud.say(`${S} decrypted`, 2); }
    else if (e.what === 'last') { if (mine) this.hud.say('Last one alive', 2.5); }
    else if (e.what === 'end') { if (e.why === 'locked') { this.flash = performance.now(); sound.lock('slam', e.at); this.sparks(e.at, 46, '#cfe6ff'); this.sparks(e.at, 26, '#ff8a4a'); this.fx.smoke({ ...e.at, y: e.at.y + 0.7 }, 0.3, 1.6, 2.4, '#4a4d50', 0.5, 0.8); } if (m.phase !== 'over' && Math.max(...m.scores) < m.rules.limit) sound.over(e.won === me.team); this.hud.title(RESULT[e.why as Why] ?? '', `${e.won === me.team ? 'Your' : 'Their'} round. ${m.scores[me.team]} to ${m.scores[1 - me.team]}`); }
  }
  private sparks(at: { x: number; y: number; z: number }, n: number, c: string) { this.fx.spray(at, n, c, 3.6, 0.5, { x: 0, y: 0.6, z: 0 }); this.fx.spray({ ...at, y: at.y + 0.5 }, n >> 1, '#fff3da', 4.6, 0.3, { x: 0, y: 0.2, z: 0 }); }

  /** once a frame, before the camera is final. `body` is a drawn person's skeleton */
  update(m: Match, me: Player, dt: number, body: (id: number) => Figure | undefined) {
    const L = m.lock; if (!L || !this.on) return; this.t += dt; const hot = L.stage === 'locked' ? Math.max(0, Math.min(1, 1 - L.clock / LOCK.lockout)) : 0;
    this.servers.forEach((s, i) => { const by = m.players.find((p) => p.using > 0 && p.useAt === i), dead = L.dead && L.site === i, state = dead ? 'dead' : L.site === i && L.stage !== 'end' && !(by && L.stage === 'locked') ? 'locked' : by ? 'using' : L.site === i && L.why !== 'decrypted' && L.stage === 'end' ? 'locked' : this.opened === i ? 'open' : 'idle'; s.update(state, by ? by.using / L.need(by) : 0, hot, dt); });
    // hands on a server grind and tick for everyone near it
    for (const p of m.players) { if (p.using <= 0) { this.work.delete(p.id); continue; } const left = (this.work.get(p.id) ?? 0.3) - dt; if (left <= 0) sound.lock(p.team === L.attack ? 'work' : 'undo', p === me ? undefined : p); this.work.set(p.id, left <= 0 ? 1 : left); if (dt && Math.random() < dt * 9) { const s = L.sites[p.useAt]; if (s) this.fx.spray({ x: s.x - Math.sin(s.yaw) * 0.42 + Math.cos(s.yaw) * 0.16, y: s.y + 1.2, z: s.z - Math.cos(s.yaw) * 0.42 - Math.sin(s.yaw) * 0.16 }, 2, '#ffb45c', 1.6, 0.35, { x: 0, y: 0.5, z: 0 }); } }
    if (L.stage === 'locked' && dt && (this.beatT -= dt) <= 0) { const late = L.clock <= LOCK.hot; this.beatT = late ? Math.max(0.16, L.clock * 0.055) : L.clock < 20 ? 0.7 : 1; const s = L.sites[L.site]; sound.lock('beat', late ? undefined : { x: s.x, y: s.y + 1, z: s.z }, late ? 0.45 : 1, late ? 1 + (1 - L.clock / LOCK.hot) * 0.9 : 1); }
    if (L.stage === 'play' && L.clock <= LOCK.hot && Math.ceil(L.clock) !== this.counted) { this.counted = Math.ceil(L.clock); if (this.counted > 0) sound.lock('beat', undefined, 0.45, 1 + (LOCK.hot - L.clock) * 0.06); }
    this.keyAt(L, m, me, body);
  }
  /** on its carrier's back, on the floor, or in the slot */
  private keyAt(L: Lockout, m: Match, me: Player, body: (id: number) => Figure | undefined) {
    const K = this.key, k = L.key, at = L.stage === 'end' && L.why === 'decrypted' ? -1 : L.stage === 'play' ? (m.get(k.who)?.using ?? 0) > 0 ? m.get(k.who)!.useAt : -1 : L.site; K.visible = false; if (k.who >= 0 && at < 0) { const p = m.get(k.who), f = body(k.who)?.joints; if (p && p !== me && p.alive && f) { const n = f[J.neck], q = f[J.pelvis], sl = f[J.shL], sr = f[J.shR]; side.subVectors(sr, sl).normalize(); up.subVectors(n, q).normalize(); out.crossVectors(side, up).normalize(); if (out.x * Math.sin(p.yaw) + out.z * Math.cos(p.yaw) < 0) out.negate(); side.crossVectors(up, out); basis.makeBasis(side, out, back.copy(up).negate()); K.visible = true; K.quaternion.setFromRotationMatrix(basis); K.position.copy(q).lerp(n, 0.62).addScaledVector(out, 0.24); } }
    else if (k.who === LYING && L.stage !== 'ready' && L.stage !== 'end') { K.visible = true; K.position.set(k.x, k.y + 0.05, k.z); K.rotation.set(0, 0.7, 0); }
    else if (at >= 0) { const s = L.sites[at]; K.visible = true; K.position.set(s.x - Math.sin(s.yaw) * 0.42 + Math.cos(s.yaw) * 0.16, s.y + 1.194, s.z - Math.cos(s.yaw) * 0.42 - Math.sin(s.yaw) * 0.16); K.rotation.set(0, s.yaw + Math.PI, 0); }
  }

  /* ---------- the eyes of the living ---------- */
  private mates(m: Match, me: Player) { return m.players.filter((p) => p !== me && p.alive && p.team === me.team); }
  /** pressed while watching: the next teammate, or in and out of their eyes */
  next(m: Match, me: Player, by = 1) { const all = this.mates(m, me); if (!all.length) return; const i = this.watching ? all.indexOf(this.watching) : -1; this.watching = all[(i + by + all.length) % all.length]; this.watchT = 0; }
  eyesOn() { if (this.watching) { this.first = !this.first && this.canFirst(this.watching); this.watchT = 0; } }
  /** Where to look from while you are out of the round, or null. `ghost` is where they are drawn */
  look(m: Match, me: Player, deathT: number, dt: number, ghost: (p: Player) => { x: number; y: number; z: number; yaw: number; pitch: number }): { x: number; y: number; z: number; yaw: number; pitch: number; first: boolean; who: Player } | null {
    const L = m.lock, was = this.watching; if (!L || me.alive || m.phase === 'over' || deathT < LINGER) { this.watching = null; return null; } if (was && !was.alive) { this.watching = null; } if (!this.watching) { this.next(m, me); if (!this.watching) return null; } const p = this.watching, g = ghost(p), first = this.first && this.canFirst(p); this.watchT += dt;
    if (p !== was || this.watchT <= dt) { this.yaw = g.yaw; this.pitch = g.pitch; } this.yaw += wrap(g.yaw - this.yaw) * Math.min(1, dt * (first ? 40 : 9)); this.pitch += ((first ? g.pitch : g.pitch * 0.6 - 0.1) - this.pitch) * Math.min(1, dt * (first ? 40 : 9));
    if (first) return { x: g.x, y: g.y + p.eye, z: g.z, yaw: this.yaw, pitch: this.pitch, first, who: p };
    const o = { x: g.x, y: g.y + p.eye + 0.28, z: g.z }, c = Math.cos(this.pitch), d = { x: Math.sin(this.yaw) * c, y: -Math.sin(this.pitch) + 0.06, z: Math.cos(this.yaw) * c }, right = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }, room = Math.max(0.35, Math.min(2.7, m.space.ray(o, d, 3.2).t - 0.25)); this.back += (room - this.back) * (room < this.back ? 1 : Math.min(1, dt * 5)); const s = 0.42 * Math.min(1, this.back / 2);
    return { x: o.x + d.x * this.back + right.x * s, y: o.y + d.y * this.back, z: o.z + d.z * this.back + right.z * s, yaw: this.yaw, pitch: this.pitch, first, who: p };
  }

  /* ---------- the screen ---------- */
  screen(m: Match, me: Player, cam: T.PerspectiveCamera, w: number, h: number, device: Device, btn: TouchButtons | null) {
    const L = m.lock; if (!L || !this.on) return; const A = L.attack === me.team, T0 = me.team, clock = Math.max(0, Math.ceil(L.clock - 1e-3)), locked = L.stage === 'locked', time = L.stage === 'end' ? '' : `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`, living = [L.alive(T0), L.alive(1 - T0)], of = [L.size(T0), L.size(1 - T0)], text = [m.scores[T0], m.scores[1 - T0], ...living, ...of, time, A, L.stage].join();
    if (text !== this.shown) {
      this.shown = text; [...this.bar.querySelectorAll('section')].forEach((s, i) => { const n = m.scores[i ? 1 - T0 : T0]; s.children[0].textContent = String(n); s.children[1].innerHTML = Array.from({ length: of[i] }, (_, k) => `<i class="${k < living[i] ? 'up' : ''}"></i>`).join(''); s.setAttribute('aria-label', `${i ? 'Enemy' : 'Your team'}: ${n} rounds, ${living[i]} alive`); [...s.children[2].children].forEach((p, k) => p.classList.toggle('won', k < n)); });
      this.bar.querySelector('time')!.textContent = time; this.bar.querySelector('small')!.textContent = L.stage === 'ready' ? `Round ${L.round}` : A ? 'Attack' : 'Defend'; this.bar.classList.toggle('locked', locked); this.bar.classList.toggle('hot', (locked || L.stage === 'play') && L.clock <= LOCK.hot);
    }
    if (L.stage === 'ready') this.hud.count(Math.ceil(L.clock) <= 3 ? Math.ceil(L.clock) : 0);
    // what to press, and how far along you are
    const at = L.offer(me), using = me.using > 0, near = at >= 0 && m.phase === 'live' && L.stage !== 'end'; this.hold.classList.toggle('on', near); this.hold.classList.toggle('busy', using); this.hold.style.setProperty('--k', String(using ? Math.min(1, me.using / L.need(me)) : 0)); btn?.use.classList.toggle('near', near); btn?.use.style.setProperty('--k', String(using ? Math.min(1, me.using / L.need(me)) : 0));
    if (near) { const say = `${device}${using}${at}${A}`; if (say !== this.said) { this.said = say; this.hold.children[1].textContent = LETTERS[at]; const key = device === 'pad' ? 'X' : 'F'; this.hold.children[2].innerHTML = using ? `${A ? 'Encrypting' : 'Decrypting'} ${LETTERS[at]}` : device === 'touch' ? `Hold to ${A ? 'encrypt' : 'decrypt'}` : `Hold <kbd>${key}</kbd> to ${A ? 'encrypt' : 'decrypt'}`; if (btn) btn.use.innerHTML = `${KEY_ICON}<em>${A ? 'Encrypt' : 'Decrypt'}</em>`; } }
    this.chip.classList.toggle('on', me.alive && L.key.who === me.id);
    // where things are. Never anything on an enemy
    const v = pos, show = (e: HTMLElement, x: number, y: number, z: number, far: string, on = true) => {
      if (!on) { e.style.opacity = '0'; return; } v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const behind = v.z > -0.05; v.set(x, y, z).project(cam); let X = v.x * (behind ? -1 : 1), Y = v.y * (behind ? -1 : 1); if (behind) Y = -1.5; const mx = 1 - 56 / w, top = 1 - 2 * (w < h ? 130 : 96) / h, low = -1 + 2 * (w < h ? 330 : 130) / h, off = behind || Math.abs(X) > mx || Y > top || Y < low; X = Math.max(-mx, Math.min(mx, X)); Y = Math.max(low, Math.min(top, Y));
      e.classList.toggle('off', off); if (e.lastElementChild!.textContent !== far) e.lastElementChild!.textContent = far; e.style.transform = `translate(${((X + 1) / 2) * w}px,${((1 - Y) / 2) * h}px) translate(-50%,-50%)`; const mid = Math.hypot(X * w, Y * h) / 2; e.style.opacity = me.aim > 0.5 && mid < 120 ? '.2' : mid < 46 ? '.45' : '.95';
    }, from = cam.position, dist_ = (s: { x: number; z: number }) => Math.hypot(s.x - from.x, s.z - from.z), dist = (x: number, z: number) => Math.round(Math.hypot(x - from.x, z - from.z)) + ' m';
    this.tags.forEach((e, i) => { const s = L.sites[i], hot = locked && L.site === i; e.classList.toggle('hot', hot); e.classList.toggle('dead', L.dead && L.site === i); e.classList.toggle('mine', !A); show(e, s.x, s.y + 2.75, s.z, dist(s.x, s.z), m.phase !== 'over' && L.stage !== 'end' && !near && (dist_(s) > 6 || hot) && (!locked || hot) && !this.hud.root.classList.contains('flying')); });
    const k = L.key, by = k.who >= 0 ? m.get(k.who) : null; this.drop.classList.toggle('down', !by); show(this.drop, k.x, k.y + (by ? by.height + 0.62 : 0.7), k.z, by ? '' : dist(k.x, k.z), A && m.phase !== 'over' && k.who > -2 && (L.stage === 'play' || L.stage === 'ready') && (by ? by !== me && by !== this.watching : L.stage === 'play'));
    // whose eyes
    const W = this.watching, line = W ? `${W.name}|${this.first}|${device}` : ''; this.hud.root.classList.toggle('watching', !!W); if (W && line !== this.eyes.dataset.s) { this.eyes.dataset.s = line; this.eyes.children[1].textContent = W.name; const many = this.mates(m, me).length > 1, K = (s: string) => `<kbd>${s}</kbd>`; this.eyes.children[2].innerHTML = device === 'touch' ? (many ? 'Tap for the next teammate' : '') : [many ? `${K(device === 'pad' ? 'RT' : 'Click')} next` : '', this.canFirst(W) ? `${K(device === 'pad' ? 'A' : 'Space')} ${this.first ? 'step back' : 'their eyes'}` : ''].filter(Boolean).join(' '); }
  }
  /** the letters on the radar, and the key for attackers */
  radar(g: CanvasRenderingContext2D, m: Match, me: Player, x: number, z: number, yaw: number) {
    const L = m.lock; if (!L) return; const c = Math.cos(yaw), s = Math.sin(yaw), rim = (X: number, Z: number, r: number) => { const u = (X - x) * c - (Z - z) * s, v = (X - x) * s + (Z - z) * c, q = Math.min(1, (17 - r) / Math.abs(u || 1e-6), (v < 0 ? 19 - r : 15 - r) / Math.abs(v || 1e-6)); return [x + (u * c + v * s) * q, z + (-u * s + v * c) * q]; };
    L.sites.forEach((q, i) => { if (L.stage === 'locked' && L.site !== i) return; const [X, Z] = rim(q.x, q.z, 1.9), hot = L.site === i; g.save(); g.translate(X, Z); g.rotate(-yaw); g.fillStyle = hot ? (Math.sin(this.t * 8) > 0 ? '#ff3a1e' : '#8f1d0d') : '#d9a22a'; g.fillRect(-1.7, -1.7, 3.4, 3.4); g.fillStyle = hot ? '#fff' : '#14181a'; g.font = '700 3.6px "Saira Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LETTERS[i], 0, 0.25); g.restore(); });
    if (me.team === L.attack && L.key.who > -2 && L.key.who !== me.id && L.stage === 'play') { const [X, Z] = rim(L.key.x, L.key.z, 1.2); g.save(); g.translate(X, Z); g.rotate(-yaw); g.strokeStyle = '#14181a'; g.lineWidth = 0.5; g.fillStyle = '#ffc648'; g.beginPath(); g.rect(-0.8, -0.9, 1.6, 2.1); g.rect(-0.4, -1.6, 0.8, 0.7); g.stroke(); g.fill(); g.restore(); }
  }
}
const pos = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), out = new T.Vector3(), back = new T.Vector3(), basis = new T.Matrix4();
