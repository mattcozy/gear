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

/* ---------- controllers and arrow keys move between buttons ----------
   One system for every screen: anything that can be pressed is a button (or a field), and the stick, the D-pad and the arrow keys move to the nearest one that way.
   A new screen needs nothing of its own: mark its first choice with data-first, and it joins in. */
const top = () => [...document.querySelectorAll('.modal')].at(-1) ?? document.getElementById('ui')!;
/** everything that can be reached on what is showing now: the newest sheet, or the screen under it */
export const usable = () => [...top().querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea,select,[data-nav]')].filter((e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.pointerEvents !== 'none' && !e.closest('[inert],[aria-hidden="true"]'); });
/** the button that way from `now`, or null. Exported for the check that nothing can't be reached */
export function next(now: HTMLElement, dx: number, dy: number, all = usable()): HTMLElement | null {
  const a = now.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2; let best: HTMLElement | null = null, score = Infinity;
  for (const e of all) { if (e === now) continue; const b = e.getBoundingClientRect(), ax = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : 0, ay = dy ? (dy > 0 ? b.top - a.bottom : a.top - b.bottom) : 0, along = dx ? ax : ay; if (along < -4) continue; const off = dx ? Math.max(0, Math.abs(b.y + b.height / 2 - cy) - b.height / 2) : Math.max(0, Math.abs(b.x + b.width / 2 - cx) - b.width / 2), v = Math.max(0, along) + off * 3; if (v < score) { score = v; best = e; } }
  // overlapping or staggered layouts: anything whose middle lies that way, the closest by angle and distance
  if (!best) for (const e of all) { if (e === now) continue; const b = e.getBoundingClientRect(), ex = b.x + b.width / 2 - cx, ey = b.y + b.height / 2 - cy, along = dx * ex + dy * ey, side = Math.abs(dx ? ey : ex); if (along <= 2) continue; const v = along + side * 2; if (v < score) { score = v; best = e; } }
  return best;
}
export function move(dx: number, dy: number) {
  const all = usable(), now = document.activeElement as HTMLElement; if (!all.includes(now)) { (all.find((e) => e.hasAttribute('data-first')) ?? all[0])?.focus(); all[0] && (document.activeElement as HTMLElement)?.scrollIntoView({ block: 'nearest' }); return; }
  if (dx && now instanceof HTMLInputElement && now.type === 'range') { dx > 0 ? now.stepUp() : now.stepDown(); now.dispatchEvent(new Event('input')); return; }
  let best = next(now, dx, dy, all);
  // the yellow button is pinned over the end of a long list, so it is always what comes after it
  if (!best && dy > 0) best = all.find((e) => e !== now && e.matches('.frame > .foot .go')) ?? null;
  // nothing further that way: scroll the words instead, so a controller can read to the end
  if (!best && dy) { [...top().querySelectorAll<HTMLElement>('.sheet-body,.body,.left,.right')].find((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible')?.scrollBy({ top: dy * 140 }); }
  best?.focus({ preventScroll: true }); best?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/** every button on screen that can't be reached from the first one by moving: should always be empty. For the automated checks */
export function stranded(): string[] {
  const all = usable(), first = all.find((e) => e.hasAttribute('data-first')) ?? all[0]; if (!first) return []; const seen = new Set([first]), todo = [first];
  while (todo.length) { const e = todo.pop()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = next(e, dx, dy, all); if (n && !seen.has(n)) { seen.add(n); todo.push(n); } } }
  return all.filter((e) => !seen.has(e)).map((e) => e.getAttribute('data-k') ?? e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 30) ?? e.tagName);
}
/** what the controller's buttons do in the menus, shown while a controller is in use */
const hint = () => { let e = document.getElementById('padhint'); if (!e) { e = h('div', { id: 'padhint', 'aria-hidden': 'true' }, ...([['A', 'Select'], ['B', 'Back'], ['LB', ''], ['RB', 'Tabs']] as const).map(([k, w]) => h('span', {}, h('b', { class: 'k' + k }, k), w || null))); document.body.append(e); } return e; };
export class PadNav {
  private was: boolean[] = []; private held = 0; private dir = ''; private shown = false;
  constructor(private act: { back(): void; tab(d: number): void; /** return true if the press was used up */ any(): boolean }) {}
  poll(dt: number, on: boolean) {
    const g = navigator.getGamepads?.().find((q) => q?.connected); if (!g) return; const b = (i: number) => !!g.buttons[i]?.pressed, hit = (i: number) => b(i) && !this.was[i], x = g.axes[0] ?? 0, y = g.axes[1] ?? 0;
    const used = document.documentElement.classList.contains('pad'), show = on && used; if (show !== this.shown) { this.shown = show; hint().classList.toggle('on', show); }
    if (on) {
      if (g.buttons.some((q) => q.pressed) || Math.abs(x) > 0.6 || Math.abs(y) > 0.6) document.documentElement.classList.add('pad');
      if (g.buttons.some((q, i) => q.pressed && !this.was[i]) && this.act.any()) { this.was = g.buttons.map((q) => q.pressed); return; }
      const d = b(12) || y < -0.6 ? 'u' : b(13) || y > 0.6 ? 'd' : b(14) || x < -0.6 ? 'l' : b(15) || x > 0.6 ? 'r' : '';
      if (d !== this.dir) { this.dir = d; this.held = -0.32; if (d) this.step(d); } else if (d && (this.held += dt) > 0.11) { this.held = 0; this.step(d); }
      if (hit(0)) { const e = document.activeElement as HTMLElement | null; if (e?.matches('input:not([type=range]),textarea')) { (e as HTMLInputElement).blur(); e.focus(); (e as HTMLInputElement).select?.(); } else e?.click?.(); } if (hit(1)) this.act.back(); if (hit(4)) this.act.tab(-1); if (hit(5)) this.act.tab(1);
    }
    this.was = g.buttons.map((q) => q.pressed);
  }
  private step(d: string) { document.documentElement.classList.add('keys'); move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); }
}
