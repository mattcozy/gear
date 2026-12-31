// Touch, mouse and keyboard, and controllers, all turned into the same small set of wishes.
import { settings } from './settings';
import { FEEL, Rest, round, runs, StickLook } from './look';
import { actionIcon } from '../ui/icons';

/** seconds Y is held to take the knife out: shorter than that, it swaps guns */
export const HOLD_Y = 0.32;
export const TOUCH = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
export type Device = 'touch' | 'mouse' | 'pad';
export interface Wish { lookX: number; lookY: number; forward: number; right: number; jump: boolean; sprint: boolean; aim: boolean; fire: boolean; equip: boolean; /** Lockout: hands on a server */ use: boolean }
export type Press = 'crouch' | 'reload' | 'gear' | 'pause' | 'swap' | 'melee' | /** take the knife out or put it away */ 'knife' | /** look your weapon over */ 'inspect' | 's1' | 's2' | 's3' | 's4' | 's5' | 'cheap' | 'best' | /** while you watch a teammate */ 'next' | 'eyes';

const el = (cls: string, label = '', parent: HTMLElement | null = null) => { const e = document.createElement('button'); e.type = 'button'; e.tabIndex = -1; e.className = cls; e.innerHTML = label; parent?.append(e); return e; };

export class Input {
  device: Device = TOUCH ? 'touch' : 'mouse';
  /** touch controls live in here */
  readonly pad = document.createElement('div');
  /** the thumb buttons whose look changes during a match. Null without a touch screen */
  btn: TouchButtons | null = null;
  active = false;
  /** hold to see the scoreboard */
  get board() { return this.active && (this.keys.has('Tab') || this.padBoard || this.tapBoard); }
  private readonly rightStick = new StickLook(); private running = false;
  private padBoard = false; tapBoard = false;
  private keys = new Set<string>(); private pressed = new Set<Press>(); private mx = 0; private my = 0; private mouseFire = false; /** pressed since the last frame. A quick tap can begin and end between two frames of a slow device, and still counts */ private quickFire = false; private quickJump = false; private mouseAim = false; private fresh = false;
  private stick = { on: false, x: 0, y: 0, sx: 0, sy: 0 }; private buttons: Btn[] = []; private touchFire = false; private touchJump = false; private touchEquip = false; private touchAim = false; private touchAct = false; private touchUse = false; private aimBtn!: HTMLElement; private nub!: HTMLElement; private base!: HTMLElement;
  private padSprint = false; private padWas: boolean[] = []; /** Y held: a tap swaps guns when it lets go, holding it takes the knife out */ private yAt = -1; private blockAim = false; private lockTries = 0; private everLocked = false; private cx = 0.5; private cy = 0.5;
  onLockLost: () => void = () => {};

  constructor(private surface: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.repeat || (e.target as HTMLElement).matches?.('input,select,textarea')) return; this.keys.add(e.code); if (this.active) { if (e.code === 'Space') this.quickJump = true; const p = ({ KeyC: 'crouch', ControlLeft: 'crouch', KeyR: 'reload', KeyQ: 'gear', KeyP: 'pause', Escape: 'pause', Digit1: 'swap', Digit2: 'swap', Digit3: 's1', Digit4: 's2', Digit5: 's3', Digit6: 's4', Digit7: 's5', KeyX: 'swap', KeyV: 'melee', KeyF: 'melee', KeyB: 'knife', KeyI: 'inspect', Space: 'eyes', ArrowRight: 'next' } as Record<string, Press>)[e.code]; if (p) this.pressed.add(p); if (/^(Space|Tab|Arrow|Control|Key[SDRP])/.test(e.code)) e.preventDefault(); this.device = 'mouse'; } });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release()); /* a controller that ran flat or was unplugged pauses, like a console does */ addEventListener('gamepaddisconnected', () => { if (this.active && this.device === 'pad') this.onLockLost(); });
    // a controller that drops out mid-match lets go of everything and pauses, so nothing it held stays held
    addEventListener('gamepaddisconnected', () => { if (this.device !== 'pad') return; this.release(true); this.padWas = []; if (this.active) this.onLockLost(); });
    addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    surface.addEventListener('mousedown', (e) => { if (!this.active || TOUCH) return; if (!this.locked) { if (!this.free) { this.lock(); return; } } this.device = 'mouse'; if (e.button === 0) { this.mouseFire = this.quickFire = true; this.pressed.add('next'); } if (e.button === 2) this.mouseAim = true; });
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

  /** let go of everything: used on death, on pause and when the window loses focus */
  release(keepKeys = false) { if (!keepKeys) this.keys.clear(); this.lift(); this.pressed.clear(); this.quickFire = this.quickJump = this.mouseFire = this.mouseAim = this.touchFire = this.touchAct = this.touchUse = this.touchEquip = this.touchJump = this.padSprint = this.padBoard = this.tapBoard = false; this.mx = this.my = 0; this.stopAiming(); }
  /** a new life starts from the hip. A held aim button has to be let go first. */
  stopAiming() { this.touchAim = false; this.aimBtn?.classList.remove('on'); this.blockAim = true; }
  /** tests only */
  stickNow() { return { ...this.stick }; }
  /** the two buttons of the one-button set, as they are held */
  get thumbs() { return { fire: this.touchFire, act: this.touchAct }; }
  press(p: Press) { this.pressed.add(p); }
  take(p: Press) { return this.pressed.delete(p); }

  poll(dt: number, scale: number): Wish {
    const w: Wish = { lookX: 0, lookY: 0, forward: 0, right: 0, jump: false, sprint: false, aim: false, fire: false, equip: false, use: false }, K = this.keys, on = (c: string) => K.has(c), inv = settings.invert ? -1 : 1;
    if (!this.active) { this.mx = this.my = 0; this.readPad(w, dt, scale, true); return w; }
    w.forward = (on('KeyW') || on('ArrowUp') ? 1 : 0) - (on('KeyS') || on('ArrowDown') ? 1 : 0); w.right = (on('KeyD') || on('ArrowRight') ? 1 : 0) - (on('KeyA') || on('ArrowLeft') ? 1 : 0);
    w.jump = on('Space'); w.equip = on('KeyG') || on('KeyE') || this.touchEquip; w.sprint = on('ShiftLeft') || on('ShiftRight'); w.fire = this.mouseFire; w.use = on('KeyF') || this.touchUse; let aim = this.mouseAim;
    if (TOUCH) { const s = this.stick; if (s.on) { const [x, y] = round(s.sx, s.sy, FEEL.glassDead, FEEL.glassFull); w.forward = -y; w.right = x; if (this.running) w.sprint = true; } w.fire ||= this.touchFire; w.jump ||= this.touchJump; aim ||= this.touchAim; }
    w.fire ||= this.quickFire; w.jump ||= this.quickJump; this.quickFire = this.quickJump = false;
    if (this.free && this.device === 'mouse') { const e = (v: number) => (v < 0.03 ? -1 : v > 0.97 ? 1 : 0); this.mx += e(this.cx) * 1.9 * dt; this.my += e(this.cy) * 0.9 * dt; }
    w.lookX = this.mx * settings.sens * scale; w.lookY = this.my * settings.sens * scale * inv; this.mx = this.my = 0;
    aim = this.readPad(w, dt, scale * 1, false) || aim; if (!aim) this.blockAim = false; w.aim = aim && !this.blockAim; return w;
  }

  /** Tactical layout: right stick clicks to crouch and slide. */
  private restL = new Rest(); private restR = new Rest();
  private readPad(w: Wish, dt: number, scale: number, menu: boolean): boolean {
    const g = navigator.getGamepads?.().find((q) => q && q.connected && q.mapping === 'standard') ?? navigator.getGamepads?.().find((q) => q?.connected); if (!g) return false;
    const b = (i: number) => !!g.buttons[i]?.pressed || (g.buttons[i]?.value ?? 0) > 0.35, hit = (i: number) => b(i) && !this.padWas[i];
    let L = this.restL.read(g.axes[0] ?? 0, g.axes[1] ?? 0, dt), R = this.restR.read(g.axes[2] ?? 0, g.axes[3] ?? 0, dt); // a pad left on the desk must not turn someone who is on the mouse: it takes a real push or a button to pick it up
    if (this.device !== 'pad' && Math.hypot(...L) < 0.35 && Math.hypot(...R) < 0.35 && !g.buttons.some((q) => q.pressed)) L = R = [0, 0];
    const [lx, ly] = round(L[0], L[1], FEEL.walkDead, FEEL.walkFull), [rx, ry] = this.rightStick.turn(R[0], R[1], dt); const any = lx || ly || rx || ry || g.buttons.some((q) => q.pressed);
    if (any) this.device = 'pad';
    if (!menu) {
      if (lx || ly) { w.forward = -ly; w.right = lx; } if (hit(10)) this.padSprint = true; if (-ly < 0.4) this.padSprint = false; w.sprint ||= this.padSprint;
      w.lookX += rx * settings.sens * scale; w.lookY += ry * settings.sens * scale * (settings.invert ? -1 : 1);
      w.fire ||= b(7); w.jump ||= b(0); if (hit(11)) this.pressed.add('crouch'); if (hit(1)) this.pressed.add('melee'); if (hit(2)) this.pressed.add('reload'); if (b(2)) w.use = true; if (hit(7)) this.pressed.add('next'); if (hit(0)) this.pressed.add('eyes'); if (hit(3)) this.yAt = 0; else if (b(3) && this.yAt >= 0) { this.yAt += dt; if (this.yAt >= HOLD_Y) { this.pressed.add('knife'); this.yAt = -1; } } else if (!b(3) && this.yAt >= 0) { this.pressed.add('swap'); this.yAt = -1; } if (hit(13)) this.pressed.add('inspect'); this.padBoard = b(8) || b(12); if (hit(14)) this.pressed.add('cheap'); if (hit(15)) this.pressed.add('best'); if (hit(4)) this.pressed.add('gear'); if (b(5)) w.equip = true;
    }
    if (hit(9) && !menu) this.pressed.add('pause'); if (menu) this.yAt = -1; const aim = b(6); this.padWas = g.buttons.map((_, i) => b(i)); return !menu && aim;
  }

  /* ---------- thumbs ----------
     Every touch event carries the full list of fingers on the glass, so that list is the truth. Nothing here depends on being told that a finger left,
     and a thumb that was already down when the controls appeared is picked up the next time it moves. */
  private fingers = new Map<number | string, Finger>();
  private grabStick(id: number | string, x: number, y: number) {
    for (const f of this.fingers.values()) if (f.kind === 'stick') f.kind = 'idle'; // the newest thumb wins: a resting palm can't hold the stick hostage
    this.fingers.set(id, { kind: 'stick', x, y }); Object.assign(this.stick, { on: true, x, y, sx: 0, sy: 0 }); this.base.classList.add('held'); this.base.style.left = x + 'px'; this.base.style.top = y + 'px';
  }
  private down(id: number | string, x: number, y: number, target: Element | null, fresh: boolean) {
    if (fresh) this.pressed.add('next'); const b = fresh ? this.buttons.find((q) => target && q.node.contains(target)) : undefined; this.device = 'touch';
    if (b) { this.fingers.set(id, { kind: 'button', x, y, b }); b.node.classList.add('down'); b.press(); }
    else if (x < innerWidth * 0.42 && !this.lookOnly) this.grabStick(id, x, y); else this.fingers.set(id, { kind: [...this.fingers.values()].some((f) => f.kind === 'look') ? 'idle' : 'look', x, y });
  }
  /** aiming a killstreak: there is nothing to walk, so the whole screen looks */
  private get lookOnly() { const c = this.pad.classList; return c.contains('seated') && !c.contains('driving'); }
  private slideTo(f: Finger, x: number, y: number) {
    if (f.kind === 'stick' && this.lookOnly) { this.dropStick(); f.kind = 'look'; f.x = x; f.y = y; return; }
    if (f.kind === 'stick') {
      const s = this.stick, R = 46; let dx = x - s.x, dy = y - s.y; const l = Math.hypot(dx, dy), slack = R * 1.35;
      // the stick trails a thumb that wanders, so turning back always answers at once
      if (l > slack) { s.x = x - (dx / l) * slack; s.y = y - (dy / l) * slack; dx = x - s.x; dy = y - s.y; this.base.style.left = s.x + 'px'; this.base.style.top = s.y + 'px'; }
      let u = dx / R, v = dy / R; const m = Math.hypot(u, v); if (m > 1) { u /= m; v /= m; } s.sx = u; s.sy = v; this.running = runs(u, v, this.running); this.nub.style.transform = `translate(${u * 40}px,${v * 40}px)`; this.base.classList.toggle('sprint', settings.thumbs === 'one' ? -v > 0.55 && Math.abs(u) < -v : this.running);
    } else if (f.kind !== 'idle') {
      // with the one-button set, slow drags stay exact and a flick turns further, so looking behind you takes one swipe
      const now = performance.now(), dx = x - f.x, dy = y - f.y, v = Math.hypot(dx, dy) / Math.max(4, now - (f.t ?? now - 16)), k = settings.thumbs === 'one' ? 1 + Math.min(1.5, Math.max(0, v - 0.3) * 1.2) : 1; f.t = now; this.mx += dx * 0.0058 * k; this.my += dy * 0.0048 * Math.min(k, 1.4);
    } // every action button also turns the view if you drag off it
    f.x = x; f.y = y;
  }
  private up(id: number | string) {
    const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id);
    if (f.kind === 'stick') this.dropStick();
    if (f.b && ![...this.fingers.values()].some((q) => q.b === f.b)) { f.b.node.classList.remove('down'); f.b.lift(); }
  }
  private dropStick() { this.stick.on = this.running = false; this.stick.sx = this.stick.sy = 0; this.base.classList.remove('held', 'sprint'); this.base.style.left = this.base.style.top = ''; this.nub.style.transform = ''; }
  private lift() { for (const id of [...this.fingers.keys()]) this.up(id); }

  private buildTouch() {
    const P = this.pad; P.className = 'touch'; this.base = document.createElement('div'); this.base.className = 'stick'; this.nub = document.createElement('i'); this.base.append(this.nub); const zone = document.createElement('div'); zone.className = 'zone'; P.append(zone, this.base);
    const watched = new WeakSet<EventTarget>();
    const hear = (e: TouchEvent) => {
      // a finger that began on something since removed from the page only reports to that thing, so listen there too
      if (e.type === 'touchstart' && e.target && !watched.has(e.target)) { watched.add(e.target); for (const k of ['touchmove', 'touchend', 'touchcancel'] as const) e.target.addEventListener(k, hear as EventListener, { passive: false }); }
      if (!this.active) { if (this.fingers.size) this.lift(); return; }
      const now = [...e.touches], fresh = new Set(e.type === 'touchstart' ? [...e.changedTouches].map((t) => t.identifier) : []);
      for (const id of [...this.fingers.keys()]) if (typeof id === 'number' && !now.some((t) => t.identifier === id)) this.up(id);
      let ours = false;
      for (const t of now) {
        const el = t.target as Element, mine = P.contains(el) || !el.isConnected, f = this.fingers.get(t.identifier); if (!mine) continue; ours = true;
        if (!f || (fresh.has(t.identifier) && f.kind !== 'button')) this.down(t.identifier, t.clientX, t.clientY, el, fresh.has(t.identifier)); else this.slideTo(f, t.clientX, t.clientY);
      }
      // stops Safari's swipe-back, its magnifier and double-tap zoom, all of which take the finger away mid-fight
      if (ours && e.cancelable) e.preventDefault();
    };
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) document.addEventListener(k, hear, { passive: false, capture: true });
    // a mouse on a touch screen drives the same controls
    P.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || !this.active) return; e.preventDefault(); this.down('mouse', e.clientX, e.clientY, e.target as Element, true); });
    addEventListener('pointermove', (e) => { const f = this.fingers.get('mouse'); if (f && e.pointerType !== 'touch') this.slideTo(f, e.clientX, e.clientY); }); addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') this.up('mouse'); });

    const button = (cls: string, label: string, art: string, press: () => void, lift: () => void = () => {}, parent = P) => { const node = el('tb ' + cls, art, parent); node.setAttribute('aria-label', label); this.buttons.push({ node, press, lift }); return node; }, tap = (p: Press) => () => { this.pressed.add(p); };
    button('fire', 'Fire', actionIcon('fire'), () => { this.touchFire = true; this.quickFire = settings.thumbs !== 'one'; }, () => { this.touchFire = false; });
    this.aimBtn = button('aim', 'Aim', actionIcon('aim'), () => { this.touchAim = !this.touchAim; this.aimBtn.classList.toggle('on', this.touchAim); });
    const jump = button('jump', 'Jump', actionIcon('jump'), () => { this.touchJump = this.quickJump = true; }, () => { this.touchJump = false; }); button('crouch', 'Slide or crouch', actionIcon('slide'), tap('crouch'));
    const gear = button('gear', 'GEAR', '', tap('gear')), equip = button('equip', 'Equipment', '', () => { this.touchEquip = true; }, () => { this.touchEquip = false; }), knife = button('knife', 'Knife', actionIcon('knife'), tap('melee'));
    const act = button('act', 'Action', '', () => { this.touchAct = true; }, () => { this.touchAct = false; }), use = button('use', 'Use the server', '', () => { this.touchUse = true; }, () => { this.touchUse = false; });
    // one plate, two buttons: the gun's name swaps, its rounds reload
    const plate = document.createElement('div'); plate.className = 'plate'; P.append(plate);
    let swapAt = 0, swapHold: ReturnType<typeof setTimeout> | undefined; /* tap the gun's name to swap, hold it to take the knife out */
    const swap = button('swap', 'Swap guns, hold for the knife', '', () => { swapAt = performance.now(); clearTimeout(swapHold); swapHold = setTimeout(() => { swapAt = 0; this.pressed.add('knife'); }, HOLD_Y * 1000); }, () => { clearTimeout(swapHold); if (swapAt) this.pressed.add('swap'); swapAt = 0; }, plate), reload = button('reload', 'Reload', '<b></b><i></i>', tap('reload'), undefined, plate);
    button('pause', 'Pause', '<span></span><span></span>', tap('pause')); this.btn = { act, use, jump, gear, equip, knife, swap, reload };
  }
}
export type TouchButtons = Record<'act' | 'use' | 'jump' | 'gear' | 'equip' | 'knife' | 'swap' | 'reload', HTMLElement>;
interface Btn { node: HTMLElement; press: () => void; lift: () => void }
interface Finger { kind: 'stick' | 'look' | 'button' | 'idle'; x: number; y: number; b?: Btn; /** when it last moved */ t?: number }
