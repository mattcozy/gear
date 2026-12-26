// The pieces every screen is built from. One look for each kind of control, so a player only has to learn it once.
import { h } from './dom';
import { sound, unlock } from '../client/audio';
import { TOUCH } from '../client/input';

type Kids = (HTMLElement | null | undefined | false)[];
const root = document.getElementById('ui')!, small = matchMedia('(max-height: 520px), (orientation: portrait) and (max-width: 820px)');
/** a phone, either way up: one step at a time instead of two panels side by side */
export const narrow = () => small.matches;
export const tap = (f: () => void) => () => { unlock(); sound.ui(); f(); };
export const svg = (s: string, cls = 'ico') => { const i = h('i', { class: cls }); i.innerHTML = s; return i; };

/** the yellow one: what most people came to this screen to do */
export const main = (label: string, f: () => void, note = '') => h('button', { class: 'go', 'data-first': true, 'data-k': 'main', onclick: tap(f) }, h('span', {}, label), note && h('small', {}, note));
/** any other choice: a name, and what happens in plain words */
export const item = (label: string, f: (() => void) | null, note = '', first = false) => h('button', { class: 'item', disabled: !f, 'data-first': first, 'data-k': label, onclick: f && tap(f) }, h('span', {}, label), note && h('small', {}, note));
export const row = (label: string, control: HTMLElement, note = '') => h('div', { class: 'row' }, h('span', {}, label), control, note && h('small', {}, note));
export function seg<V extends string | number | boolean>(label: string, get: () => V, set: (v: V) => void, opts: [V, string][], note = '') {
  const box = h('div', { class: 'seg', role: 'group', 'aria-label': label }), paint = () => [...box.children].forEach((c, i) => { const on = opts[i][0] === get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  for (const [v, t] of opts) box.append(h('button', { 'data-k': label + t, onclick: tap(() => { set(v); paint(); }) }, t)); paint(); return row(label, box, note);
}
/** a row of tabs inside a panel or sheet. LB and RB step through them */
export const tabs = <V extends string>(all: [V, string][], at: V, set: (v: V) => void) => h('div', { class: 'tabs', role: 'tablist' }, ...all.map(([v, t]) => h('button', { role: 'tab', class: v === at ? 'on' : '', 'aria-selected': String(v === at), 'data-k': 'tab ' + v, onclick: tap(() => set(v)) }, t)));

/** the sheet on top, if there is one */
export const topSheet = () => [...root.querySelectorAll<HTMLElement>('.modal')].at(-1) ?? null;
const name = (e: Element | null) => (e as HTMLElement | null)?.dataset?.k ?? e?.textContent ?? '';
export const focused = () => name(document.activeElement);
/** put a keyboard or controller user back where they were, or on the first thing worth pressing */
export function refocus(box: HTMLElement, was = '') {
  if (TOUCH) return; const all = [...box.querySelectorAll<HTMLElement>('button:not(:disabled),input')].filter((e) => e.offsetParent), of = (f: (e: HTMLElement) => boolean) => all.find(f);
  ((was && of((e) => name(e) === was)) || of((e) => e.hasAttribute('data-first')) || (box.matches('[data-first]') ? box : null) || all[0])?.focus({ preventScroll: true });
}
export function repaint(box: HTMLElement, ...kids: Kids) { const was = box.contains(document.activeElement) ? focused() : null; box.replaceChildren(...kids.filter((k): k is HTMLElement => !!k)); if (was !== null) refocus(box, was); }

export interface SheetLook { /** the words on the pinned button */ done?: string; /** not the main thing here, so not yellow */ plain?: boolean; cls?: string; /** another button beside it */ also?: HTMLElement; /** B or Esc: true if it was used for a step back inside the sheet */ step?: () => boolean }
/** a sheet over everything: heading, a body that scrolls if it must, and a button pinned underneath that is always in view */
export function modal(title: string, body: Kids, close: () => void = () => {}, look: SheetLook = {}) {
  const from = document.activeElement as HTMLElement | null, was = focused();
  const done = () => { if (!m.isConnected) return; m.remove(); close(); if (from?.isConnected && !TOUCH) from.focus({ preventScroll: true }); else refocus(topSheet() ?? root, was); };
  const m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'sheet ' + (look.cls ?? '') }, h('h2', {}, title), h('div', { class: 'sheet-body' }, ...body), h('div', { class: 'sheet-foot' }, look.also, h('button', { class: look.plain ? 'plain' : 'go', 'data-k': 'done', onclick: tap(done) }, look.done ?? 'Done'))));
  m.addEventListener('close', () => { if (!look.step?.()) done(); }); m.addEventListener('shut', done); root.append(m); if (!TOUCH) (m.querySelector<HTMLElement>('[data-first]') ?? m.querySelector<HTMLElement>('.sheet-body :is(button:not(:disabled), input, textarea)') ?? m.querySelector<HTMLElement>('.sheet-foot button:last-child'))?.focus(); return done;
}
/** put sheets away because the game has moved on under them. Each still saves what it holds */
export const closeSheets = (which = '.modal') => { for (const m of [...root.querySelectorAll<HTMLElement>('.modal')].reverse()) if (m.matches(which) || m.querySelector('.sheet' + (which === '.modal' ? '' : which))) m.dispatchEvent(new Event('shut')); };
/** are you sure? The safe answer is the yellow one */
export function ask(title: string, say: string, yes: string, no: string, f: () => void) { const b = h('button', { class: 'plain', onclick: tap(() => { done(); f(); }) }, yes), done: () => void = modal(title, [h('p', {}, say)], () => {}, { done: no, also: b, cls: 'ask' }); }
