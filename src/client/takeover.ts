// Singularity, as everyone sees it: red code falls down the screen, a few columns at first and then all of them, until your eyes glow and the machine's own interface looks out through them.
// Flat drawing on a small canvas over the game, a few times a second. Nothing new for the graphics card to build, so consoles stay steady.
const CHARS = '0123456789ABCDEF<>/\\[]{}=+*#%&?!:;', FPS = 20;
const LINES = ['NEURAL LINK SEIZED', 'MOTOR CONTROL: OVERRIDDEN', 'OPTIC FEED: REWRITTEN', 'HUMAN INPUT: IGNORED', 'ALL OPERATORS ACQUIRED'];

export class Takeover {
  private box = document.createElement('div'); private c = document.createElement('canvas'); private g = this.c.getContext('2d')!; private ui = document.createElement('div');
  private sheet = document.createElement('canvas'); private cell = 12; private cols: { start: number; speed: number; off: number }[] = []; private w = 0; private h = 0;
  private wait = 0; private k = -1; private hold = 0; private t = 0; private text = ''; private lines: HTMLElement[] = [];
  constructor(parent: HTMLElement) {
    this.box.className = 'takeover'; this.c.className = 'code'; this.ui.className = 'mind'; this.box.append(this.c, this.ui); parent.append(this.box);
    this.ui.innerHTML = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="34"/><circle r="22" class="thin"/><path d="M-46 0h14M32 0h14M0-46v14M0 32v14"/><path d="M-30-38h-8v8M30-38h8v8M-30 38h-8v-8M30 38h8v-8"/></svg><b></b><small></small><ul>${LINES.map((l) => `<li>${l}</li>`).join('')}</ul>`;
    this.lines = [...this.ui.querySelectorAll('li')];
  }
  /** red glyphs, drawn once, then copied: much cheaper than writing text every frame */
  private size() {
    const W = Math.max(160, Math.round(innerWidth / 3)), H = Math.max(160, Math.round(innerHeight / 3)); if (W === this.w && H === this.h) return; this.w = this.c.width = W; this.h = this.c.height = H;
    const cell = (this.cell = Math.max(9, Math.round(W / 46))), s = this.sheet, g = s.getContext('2d')!; s.width = cell * CHARS.length; s.height = cell * 2; g.font = `700 ${cell}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < CHARS.length; i++) for (let row = 0; row < 2; row++) { g.fillStyle = row ? '#ffd2c8' : '#ff2a1e'; g.fillText(CHARS[i], i * cell + cell / 2, row * cell + cell / 2); }
    // the first columns to go are scattered; the last fill the gaps
    this.cols = Array.from({ length: Math.ceil(W / cell) }, () => ({ start: 0.72 * Math.random() ** 0.8, speed: 5 + Math.random() * 9, off: Math.random() * 40 }));
  }
  private draw() {
    const { g, w, h, cell, k } = this, rows = Math.ceil(h / cell) + 1; g.clearRect(0, 0, w, h); if (k <= 0) return;
    g.fillStyle = `rgba(90,0,0,${(Math.max(0, k - 0.45) / 0.55) ** 2 * 0.55})`; g.fillRect(0, 0, w, h);
    this.cols.forEach((c, x) => {
      const on = (k - c.start) / (1 - c.start); if (on <= 0) return; const head = (this.t * c.speed + c.off) % (rows * 1.4), len = Math.min(rows * 1.5, 4 + on * on * rows * 1.6);
      for (let i = 0; i < len; i++) { const r = Math.floor(head - i); if (r < 0 && len < rows) continue; const y = ((r % rows) + rows) % rows, n = (x * 131 + y * 17 + Math.floor(this.t * 6 + x)) % CHARS.length; g.globalAlpha = Math.max(0.12, 1 - i / len) * Math.min(1, 0.35 + on); g.drawImage(this.sheet, n * cell, i ? 0 : cell, cell, cell, x * cell, y * cell, cell, cell); }
    }); g.globalAlpha = 1;
  }
  /** leaving the match: nothing carries over */
  reset() { this.k = -1; this.hold = 0; this.update(0, -1, 0, ''); }
  /** `k`: 0 to 1 through the countdown, or -1 when nobody's is running. `left`: seconds to go. `who`: whose it is, as this player should read it */
  update(dt: number, k: number, left: number, who: string) {
    if (k >= 0) { this.k = Math.max(this.k, k); this.hold = 1.6; } else if (this.k >= 0) { this.hold -= dt; if (this.hold <= 0) this.k = -1; }
    const on = this.k >= 0; this.box.classList.toggle('on', on); if (!on) { if (this.t) { this.t = 0; this.g.clearRect(0, 0, this.w, this.h); this.box.style.removeProperty('--glow'); this.ui.classList.remove('up'); } return; }
    this.t += dt; this.size(); if ((this.wait -= dt) <= 0) { this.wait = 1 / FPS; this.draw(); }
    const K = this.k, eye = Math.max(0, (K - 0.7) / 0.3); this.box.style.setProperty('--glow', (eye * (this.hold < 1.6 ? 1 : 0.85 + Math.sin(this.t * 9) * 0.15)).toFixed(3)); this.box.style.opacity = String(Math.min(1, this.hold / 0.6, K * 6));
    this.ui.classList.toggle('up', K > 0.72); this.lines.forEach((l, i) => l.classList.toggle('on', K > 0.76 + i * 0.045));
    const text = k >= 0 ? `${who}|SINGULARITY IN 00:${String(Math.max(0, Math.ceil(left))).padStart(2, '0')}` : `${who}|SINGULARITY COMPLETE`; if (text !== this.text) { this.text = text; const [a, b] = text.split('|'); this.ui.querySelector('b')!.textContent = b; this.ui.querySelector('small')!.textContent = a; }
  }
}
