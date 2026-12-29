type Kid = Node | string | null | undefined | false;
type Props = Record<string, unknown> & { class?: string };
/** small helper: h('button', { class: 'x', onclick }, 'text') */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = String(v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k in e && !k.startsWith('aria')) (e as unknown as Record<string, unknown>)[k] = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  if (tag === 'button' && !props.type) (e as HTMLButtonElement).type = 'button';
  // one real node at a time: some Safari extensions swap append() for one that breaks on plain text
  for (const k of kids.flat()) if (k != null && k !== false) e.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); return e;
}

/* ---------- controllers and arrow keys move between buttons ---------- */
const usable = () => { const top = [...document.querySelectorAll('.modal')].at(-1) ?? document.getElementById('ui')!; return [...top.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea')].filter((e) => e.offsetParent !== null); };
export function move(dx: number, dy: number) {
  const all = usable(), now = document.activeElement as HTMLElement; if (!all.includes(now)) { (all.find((e) => e.hasAttribute('data-first')) ?? all[0])?.focus(); return; }
  if (dx && now instanceof HTMLInputElement && now.type === 'range') { dx > 0 ? now.stepUp() : now.stepDown(); now.dispatchEvent(new Event('input')); return; }
  const a = now.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2; let best: HTMLElement | null = null, score = Infinity;
  for (const e of all) { if (e === now) continue; const b = e.getBoundingClientRect(), ax = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : 0, ay = dy ? (dy > 0 ? b.top - a.bottom : a.top - b.bottom) : 0, along = dx ? ax : ay; if (along < -4) continue; const off = dx ? Math.max(0, Math.abs(b.y + b.height / 2 - cy) - b.height / 2) : Math.max(0, Math.abs(b.x + b.width / 2 - cx) - b.width / 2), v = Math.max(0, along) + off * 3; if (v < score) { score = v; best = e; } }
  // the yellow button is pinned over the end of a long list, so it is always what comes after it
  if (!best && dy > 0) best = all.find((e) => e !== now && e.matches('.frame > .foot .go')) ?? null;
  // nothing further that way: scroll the words instead, so a controller can read to the end
  if (!best && dy) { const top = [...document.querySelectorAll('.modal')].at(-1) ?? document.getElementById('ui')!; [...top.querySelectorAll<HTMLElement>('.sheet-body,.body,.left,.right')].find((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible')?.scrollBy({ top: dy * 140 }); }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
export class PadNav {
  private was: boolean[] = []; private held = 0; private dir = '';
  constructor(private act: { back(): void; tab(d: number): void; /** return true if the press was used up */ any(): boolean }) {}
  poll(dt: number, on: boolean) {
    const g = navigator.getGamepads?.().find((q) => q?.connected); if (!g) return; const b = (i: number) => !!g.buttons[i]?.pressed, hit = (i: number) => b(i) && !this.was[i], x = g.axes[0] ?? 0, y = g.axes[1] ?? 0;
    if (on) {
      if (g.buttons.some((q, i) => q.pressed && !this.was[i]) && this.act.any()) { this.was = g.buttons.map((q) => q.pressed); return; }
      const d = b(12) || y < -0.6 ? 'u' : b(13) || y > 0.6 ? 'd' : b(14) || x < -0.6 ? 'l' : b(15) || x > 0.6 ? 'r' : '';
      if (d !== this.dir) { this.dir = d; this.held = -0.32; if (d) this.step(d); } else if (d && (this.held += dt) > 0.11) { this.held = 0; this.step(d); }
      if (hit(0)) (document.activeElement as HTMLElement)?.click?.(); if (hit(1)) this.act.back(); if (hit(4)) this.act.tab(-1); if (hit(5)) this.act.tab(1);
    }
    this.was = g.buttons.map((q) => q.pressed);
  }
  private step(d: string) { document.documentElement.classList.add('keys'); move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); }
}
