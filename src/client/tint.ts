// Name colours from GEAR Cases, painted onto any name on screen: menus, scoreboard, the names over teammates.
import { nameOf } from '../sim/cases';

/** `id` is a name colour, or '' to put the name back to how the screen colours it */
export function paintName<E extends HTMLElement>(e: E, id: string): E {
  const c = id ? nameOf(id) : undefined, was = e.dataset.tint ?? ''; if (was === (c ? id : '')) return e; e.dataset.tint = c ? id : '';
  e.classList.toggle('tinted', !!c); e.classList.toggle('nc-prism', id === 'prism'); e.style.color = c && id !== 'prism' ? c[2] : ''; return e;
}
