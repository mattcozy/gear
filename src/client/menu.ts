import { save, settings, type Settings } from './settings';
import { MAXL } from '../art/materials.js';
import { TOUCH } from './input';
import { sound, unlock } from './audio';

export class Menu {
  readonly root = document.getElementById('menu')!; private started = false;
  constructor(private go: () => void, private changed: (k: keyof Settings) => void) {}
  get open() { return this.root.classList.contains('on'); }
  hide() { this.root.classList.remove('on'); }
  show(paused = this.started) {
    this.started = true; const col = document.createElement('div'); col.className = 'col'; const h = document.createElement('h1'); h.textContent = 'GEAR'; const p = document.createElement('p'); p.textContent = paused ? 'Paused.' : 'Build 1: movement, the AMX 27 and Dockyard Grid.'; const b = document.createElement('button'); b.className = 'go'; b.textContent = paused ? 'Back in' : 'Drop in'; b.addEventListener('click', () => { unlock(); sound.ui(); this.go(); });
    const gfx: [string, string][] = [['auto', 'Auto'], ['0', 'Low'], ['1', 'Med']]; if (MAXL > 1) gfx.push(['2', 'High'], ['3', 'Ultra']);
    col.append(h, p, b, this.seg('Bots', 'bots', [['0', 'None'], ['1', '1'], ['3', '3'], ['5', '5']], (v) => +v), this.seg('Bot skill', 'skill', [['easy', 'Easy'], ['normal', 'Normal']]), this.seg('Targets', 'targets', [['true', 'On'], ['false', 'Off']], (v) => v === 'true'), this.range('Field of view', 'fov', 60, 100, 1), this.range('Look speed', 'sens', 0.2, 3, 0.05), this.range('Volume', 'volume', 0, 1, 0.05), this.seg('Graphics', 'graphics', gfx)); if (TOUCH) col.append(this.seg('Auto-fire', 'autoFire', [['true', 'On'], ['false', 'Off']], (v) => v === 'true'));
    const keys = document.createElement('p'); keys.className = 'keys'; keys.innerHTML = TOUCH ? 'Left thumb moves, all the way up sprints. Right thumb looks. Tap SLIDE while sprinting to slide. Jump at a crate to climb it.' : 'WASD move, Shift sprint, C slide or crouch, Space jump and climb, R reload, right click aim, Esc pause.<br>Controller: Tactical layout. Click the right stick to slide or crouch.'; col.append(keys);
    this.root.replaceChildren(col); this.root.classList.add('on'); if (!TOUCH) b.focus({ preventScroll: true });
  }
  private set(k: keyof Settings, v: unknown) { (settings as unknown as Record<string, unknown>)[k] = v; save(); this.changed(k); }
  private row(label: string, control: HTMLElement) { const r = document.createElement('div'); r.className = 'row'; const l = document.createElement('span'); l.textContent = label; r.append(l, control); return r; }
  private seg(label: string, k: keyof Settings, opts: [string, string][], parse: (v: string) => unknown = (v) => v) {
    const s = document.createElement('div'); s.className = 'seg'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', label); const paint = () => [...s.children].forEach((c, i) => { const on = String(settings[k]) === opts[i][0]; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
    for (const [v, t] of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => { unlock(); sound.ui(); this.set(k, parse(v)); paint(); }); s.append(b); } paint(); return this.row(label, s);
  }
  private range(label: string, k: 'fov' | 'sens' | 'volume', min: number, max: number, step: number) {
    const v = document.createElement('div'), i = document.createElement('input'), o = document.createElement('output'); v.className = 'v'; Object.assign(i, { type: 'range', min, max, step }); i.value = String(settings[k]); i.setAttribute('aria-label', label); const paint = () => { o.textContent = k === 'volume' ? Math.round(settings.volume * 100) + '%' : k === 'sens' ? settings.sens.toFixed(2) : String(settings[k]); }; i.addEventListener('input', () => { this.set(k, +i.value); paint(); }); v.append(i, o); paint(); return this.row(label, v);
  }
}
