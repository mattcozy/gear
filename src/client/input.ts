// Touch, mouse and keyboard, and controllers, all turned into the same small set of wishes.
import { settings } from './settings';

export const TOUCH = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
export type Device = 'touch' | 'mouse' | 'pad';
export interface Wish { lookX: number; lookY: number; forward: number; right: number; jump: boolean; sprint: boolean; aim: boolean; fire: boolean; equip: boolean }
export type Press = 'crouch' | 'reload' | 'gear' | 'pause' | 'swap' | 'melee';

const el = (cls: string, label = '', parent: HTMLElement | null = null) => { const e = document.createElement('button'); e.type = 'button'; e.tabIndex = -1; e.className = cls; e.innerHTML = label; parent?.append(e); return e; };

export class Input {
  device: Device = TOUCH ? 'touch' : 'mouse';
  /** touch controls live in here */
  readonly pad = document.createElement('div');
  equipBtn: HTMLElement | null = null; gearBtn: HTMLElement | null = null;
  active = false;
  /** hold to see the scoreboard */
  get board() { return this.active && (this.keys.has('Tab') || this.padBoard || this.tapBoard); }
  private padBoard = false; tapBoard = false;
  private keys = new Set<string>(); private pressed = new Set<Press>(); private mx = 0; private my = 0; private mouseFire = false; private mouseAim = false; private fresh = false;
  private stick = { id: -1, x: 0, y: 0, sx: 0, sy: 0 }; private look = { id: -1, x: 0, y: 0 }; private touchFire = false; private touchJump = false; private touchEquip = false; private touchAim = false; private aimBtn!: HTMLElement; private nub!: HTMLElement; private base!: HTMLElement;
  private padSprint = false; private padWas: boolean[] = []; private blockAim = false; private lockTries = 0; private everLocked = false; private cx = 0.5; private cy = 0.5;
  onLockLost: () => void = () => {};

  constructor(private surface: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.repeat || (e.target as HTMLElement).matches?.('input,select')) return; this.keys.add(e.code); if (this.active) { const p = ({ KeyC: 'crouch', ControlLeft: 'crouch', KeyR: 'reload', KeyQ: 'gear', KeyP: 'pause', Escape: 'pause', Digit1: 'swap', Digit2: 'swap', KeyX: 'swap', KeyV: 'melee', KeyF: 'melee' } as Record<string, Press>)[e.code]; if (p) this.pressed.add(p); if (/^(Space|Tab|Arrow|Control|Key[SDRP])/.test(e.code)) e.preventDefault(); this.device = 'mouse'; } });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release());
    addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    surface.addEventListener('mousedown', (e) => { if (!this.active || TOUCH) return; if (!this.locked) { if (!this.free) { this.lock(); return; } } this.device = 'mouse'; if (e.button === 0) this.mouseFire = true; if (e.button === 2) this.mouseAim = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseFire = false; if (e.button === 2) this.mouseAim = false; });
    // the first reading after the mouse locks can be a huge fake jump
    document.addEventListener('pointerlockchange', () => { if (this.locked) { this.fresh = this.everLocked = true; this.lockTries = 0; } else if (this.active && !TOUCH) this.onLockLost(); });
    document.addEventListener('pointerlockerror', () => { this.lockTries++; });
    addEventListener('mousemove', (e) => { if (!this.active || TOUCH || (!this.locked && !this.free)) return; this.cx = e.clientX / innerWidth; this.cy = e.clientY / innerHeight; if (this.fresh) { this.fresh = false; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 60) return; } this.mx += e.movementX * 0.0022; this.my += e.movementY * 0.0022; });
    let wheel = 0; addEventListener('wheel', () => { if (this.active && performance.now() - wheel > 250) { wheel = performance.now(); this.pressed.add('swap'); } }, { passive: true });
    if (TOUCH) this.buildTouch();
  }
  /** some pages won't let us lock the mouse at all. Then the bare cursor steers, and resting it on an edge keeps turning. */
  get free() { return !TOUCH && !this.locked && !this.everLocked && this.lockTries > 0; }
  get locked() { return document.pointerLockElement === this.surface; }
  lock() { if (TOUCH || this.locked) return; try { const p = this.surface.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => { if (!this.everLocked) this.lockTries++; }); } catch { this.lockTries++; } }
  unlock() { if (this.locked) document.exitPointerLock(); }

  /** forget the thumbs. A phone doesn't always say when a finger leaves a control that just disappeared. */
  private lift() { this.stick.id = this.look.id = -1; this.stick.sx = this.stick.sy = 0; this.rest(); }
  private rest: () => void = () => {};
  /** let go of everything: used on death, on pause and when the window loses focus */
  release(keepKeys = false) { if (!keepKeys) this.keys.clear(); this.lift(); this.pressed.clear(); this.mouseFire = this.mouseAim = this.touchFire = this.touchEquip = this.touchJump = this.padSprint = this.padBoard = this.tapBoard = false; this.mx = this.my = 0; this.stopAiming(); }
  /** a new life starts from the hip. A held aim button has to be let go first. */
  stopAiming() { this.touchAim = false; this.aimBtn?.classList.remove('on'); this.blockAim = true; }
  take(p: Press) { return this.pressed.delete(p); }

  poll(dt: number, scale: number): Wish {
    const w: Wish = { lookX: 0, lookY: 0, forward: 0, right: 0, jump: false, sprint: false, aim: false, fire: false, equip: false }, K = this.keys, on = (c: string) => K.has(c), inv = settings.invert ? -1 : 1;
    if (!this.active) { this.mx = this.my = 0; this.readPad(w, dt, scale, true); return w; }
    w.forward = (on('KeyW') || on('ArrowUp') ? 1 : 0) - (on('KeyS') || on('ArrowDown') ? 1 : 0); w.right = (on('KeyD') || on('ArrowRight') ? 1 : 0) - (on('KeyA') || on('ArrowLeft') ? 1 : 0);
    w.jump = on('Space'); w.equip = on('KeyG') || on('KeyE') || this.touchEquip; w.sprint = on('ShiftLeft') || on('ShiftRight'); w.fire = this.mouseFire; let aim = this.mouseAim;
    if (TOUCH) { const s = this.stick; if (s.id >= 0) { w.forward = -s.sy; w.right = s.sx; if (s.sy < -0.93 && Math.abs(s.sx) < 0.5) w.sprint = true; } w.fire ||= this.touchFire; w.jump ||= this.touchJump; aim ||= this.touchAim; }
    if (this.free && this.device === 'mouse') { const e = (v: number) => (v < 0.03 ? -1 : v > 0.97 ? 1 : 0); this.mx += e(this.cx) * 1.9 * dt; this.my += e(this.cy) * 0.9 * dt; }
    w.lookX = this.mx * settings.sens * scale; w.lookY = this.my * settings.sens * scale * inv; this.mx = this.my = 0;
    aim = this.readPad(w, dt, scale * 1, false) || aim; if (!aim) this.blockAim = false; w.aim = aim && !this.blockAim; return w;
  }

  /** Tactical layout: right stick clicks to crouch and slide. */
  private readPad(w: Wish, dt: number, scale: number, menu: boolean): boolean {
    const g = navigator.getGamepads?.().find((q) => q && q.connected && q.mapping === 'standard') ?? navigator.getGamepads?.().find((q) => q?.connected); if (!g) return false;
    const b = (i: number) => !!g.buttons[i]?.pressed || (g.buttons[i]?.value ?? 0) > 0.35, hit = (i: number) => b(i) && !this.padWas[i];
    const stick = (x: number, y: number, dead: number, curve: number) => { const l = Math.hypot(x, y); if (l < dead) return [0, 0]; const m = Math.min(1, (l - dead) / (0.96 - dead)) ** curve; return [(x / l) * m, (y / l) * m]; };
    const [lx, ly] = stick(g.axes[0] ?? 0, g.axes[1] ?? 0, 0.16, 1), [rx, ry] = stick(g.axes[2] ?? 0, g.axes[3] ?? 0, 0.11, 1.7); const any = lx || ly || rx || ry || g.buttons.some((q) => q.pressed);
    if (any) this.device = 'pad';
    if (!menu) {
      if (lx || ly) { w.forward = -ly; w.right = lx; } if (hit(10)) this.padSprint = true; if (-ly < 0.4) this.padSprint = false; w.sprint ||= this.padSprint;
      const full = Math.hypot(rx, ry) > 0.97 ? 1.25 : 1; w.lookX += rx * 3.3 * full * dt * settings.sens * scale; w.lookY += ry * 2.3 * dt * settings.sens * scale * (settings.invert ? -1 : 1);
      w.fire ||= b(7); w.jump ||= b(0); if (hit(11)) this.pressed.add('crouch'); if (hit(1)) this.pressed.add('melee'); if (hit(2)) this.pressed.add('reload'); if (hit(3)) this.pressed.add('swap'); this.padBoard = b(8); if (hit(4)) this.pressed.add('gear'); if (b(5)) w.equip = true;
    }
    if (hit(9) && !menu) this.pressed.add('pause'); const aim = b(6); this.padWas = g.buttons.map((_, i) => b(i)); return !menu && aim;
  }

  private buildTouch() {
    const P = this.pad; P.className = 'touch'; const zone = document.createElement('div'); zone.className = 'zone'; P.append(zone);
    this.base = document.createElement('div'); this.base.className = 'stick'; this.nub = document.createElement('i'); this.base.append(this.nub); P.append(this.base);
    const rest = this.rest = () => { this.base.classList.remove('held', 'run'); this.base.style.left = this.base.style.top = ''; this.nub.style.transform = ''; };
    const turn = (e: PointerEvent) => { this.mx += (e.clientX - this.look.x) * 0.0058; this.my += (e.clientY - this.look.y) * 0.0048; this.look.x = e.clientX; this.look.y = e.clientY; };
    const grab = (n: HTMLElement, e: PointerEvent) => { e.preventDefault(); this.device = 'touch'; try { n.setPointerCapture(e.pointerId); } catch { /* already gone */ } };
    zone.addEventListener('pointerdown', (e) => { grab(zone, e); const left = e.clientX < innerWidth * 0.42; if (left && (this.stick.id < 0 || e.isPrimary || !zone.hasPointerCapture(this.stick.id))) { Object.assign(this.stick, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: 0, sy: 0 }); this.base.classList.add('held'); this.base.style.left = e.clientX + 'px'; this.base.style.top = e.clientY + 'px'; } else if (!left && (this.look.id < 0 || e.isPrimary || !zone.hasPointerCapture(this.look.id))) Object.assign(this.look, { id: e.pointerId, x: e.clientX, y: e.clientY }); });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.id) { let x = (e.clientX - this.stick.x) / 46, y = (e.clientY - this.stick.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick.sx = Math.abs(x) < 0.12 ? 0 : x; this.stick.sy = Math.abs(y) < 0.12 ? 0 : y; this.nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; this.base.classList.toggle('run', y < -0.93); }
      if (e.pointerId === this.look.id) turn(e);
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.stick.id) { this.stick.id = -1; this.stick.sx = this.stick.sy = 0; rest(); } if (e.pointerId === this.look.id) this.look.id = -1; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    // no fingers left on the glass means nothing is held, whatever we were told
    const none = (e: TouchEvent) => { if (e.touches.length === 0) { this.lift(); this.touchFire = this.touchJump = this.touchEquip = false; P.querySelectorAll('.down').forEach((n) => n.classList.remove('down')); } }; addEventListener('touchend', none); addEventListener('touchcancel', none);
    // every action button also turns the view if you drag off it
    const button = (cls: string, label: string, down: () => void, lift: () => void = () => {}) => {
      const n = el('tb ' + cls, label, P); let id = -1, x = 0, y = 0;
      n.addEventListener('pointerdown', (e) => { grab(n, e); id = e.pointerId; x = e.clientX; y = e.clientY; n.classList.add('down'); down(); });
      n.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; this.mx += (e.clientX - x) * 0.0058; this.my += (e.clientY - y) * 0.0048; x = e.clientX; y = e.clientY; });
      const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; n.classList.remove('down'); lift(); }; n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end); return n;
    };
    button('fire', 'FIRE', () => { this.touchFire = true; }, () => { this.touchFire = false; });
    this.aimBtn = button('aim', 'AIM', () => { this.touchAim = !this.touchAim; this.aimBtn.classList.toggle('on', this.touchAim); });
    button('jump', 'JUMP', () => { this.touchJump = true; }, () => { this.touchJump = false; });
    button('crouch', 'SLIDE', () => this.pressed.add('crouch')); button('reload', 'LOAD', () => this.pressed.add('reload'));
    button('knife', 'KNIFE', () => this.pressed.add('melee')); button('swap', 'SWAP', () => this.pressed.add('swap')); this.gearBtn = button('gear', 'GEAR', () => this.pressed.add('gear')); this.equipBtn = button('equip', 'FRAG', () => { this.touchEquip = true; }, () => { this.touchEquip = false; });
    const pause = el('tb pause', '<span></span><span></span>', P); pause.setAttribute('aria-label', 'Pause'); pause.addEventListener('pointerdown', (e) => { e.preventDefault(); this.pressed.add('pause'); });
  }
}
