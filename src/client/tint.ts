// Name colours from GEAR Cases, painted onto any name on screen: menus, scoreboard, the names over teammates.
import { nameOf } from '../sim/cases';

/** name colours of more than one colour: each has its own .nc- rule in style.css. The rest are the plain colour in NAMES */
export const DRAWN = new Set(['patina', 'hemlock', 'burn', 'titanium', 'bullion', 'jade', 'prism', 'molten', 'deadair', 'cold']);

/** `id` is a name colour, or '' to put the name back to how the screen colours it */
export function paintName<E extends HTMLElement>(e: E, id: string): E {
  // Ultra-Light keeps them still
  const c = id ? nameOf(id) : undefined, still = !!(globalThis as { __lite?: boolean }).__lite, key = c ? id + (still ? ' still' : '') : '', was = e.dataset.tint ?? ''; if (was === key) return e; e.dataset.tint = key;
  const old = was.split(' ')[0], art = !!c && DRAWN.has(id); if (old) e.classList.remove('nc-' + old); e.classList.toggle('tinted', !!c); e.classList.toggle('nc', art); e.classList.toggle('still', art && still); if (art) e.classList.add('nc-' + id);
  // moving ones all run on one clock, so a scoreboard that fills itself again doesn't start them over
  e.style.color = c ? c[2] : ''; e.style.animationDelay = art && !still ? `-${(performance.now() / 1000).toFixed(2)}s` : ''; return e;
}
