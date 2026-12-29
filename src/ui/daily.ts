// Daily challenges and the login streak: the panel on the Cases tab, the line on the Play tab, and the welcome when today's bonus comes in.
import { h } from './dom';
import { modal, tap } from './parts';
import { DAILY, challenges, claimed, loginPay, progressOn, streak, untilTomorrow, type Challenge } from '../sim/daily';
import { checkIn, dayNow, minutesIn, progress } from '../client/progress';
import { backUp } from '../client/backup';

const n = (v: number) => v.toLocaleString('en-US');
const days = (k: number) => `${k} ${k === 1 ? 'day' : 'days'}`;
function today() { const all = progress().daily, d = dayNow(), list = challenges(d), have = progressOn(all, d), got = claimed(all, d); return { list, have, got, s: streak(all, d), done: list.filter((_, i) => got & (2 << i)).length }; }

/** a row for one challenge: what it asks, how far along, and what it pays */
const row = (c: Challenge, have: number, done: boolean) => h('div', { class: 'ch' + (done ? ' done' : ''), style: `--v:${Math.min(100, (have / c.goal) * 100)}%` }, h('span', {}, c.text), h('em', {}, done ? 'Done' : `+${n(c.pay)}`), h('i', { class: 'bar', 'aria-hidden': 'true' }), h('small', {}, `${n(Math.min(have, c.goal))} / ${n(c.goal)}`));
/** the streak and today's three challenges, on the Cases tab */
export function dailyPanel() {
  const t = today(), next = loginPay(t.s + 1);
  return h('div', { class: 'daily' },
    h('div', { class: 'streak' }, h('b', {}, t.s ? `${days(t.s)} in a row` : 'No streak yet'), h('span', {}, t.s ? `Tomorrow: +${n(next)}${(t.s + 1) % 7 === 0 ? ', with the 7th day bonus' : ''}` : 'Open GEAR each day for a growing bonus')),
    h('h3', {}, 'Daily challenges', h('small', {}, `New in ${untilTomorrow(minutesIn())}`)), ...t.list.map((c, i) => row(c, t.have[i], !!(t.got & (2 << i)))),
    h('p', { class: 'help' }, `Every match counts, public or private. Login bonus: +${DAILY.step} a day in a row, up to +${DAILY.most}, and +${DAILY.week} on every 7th day.`));
}
/** one line on the Play tab, opening the Cases tab */
export const dailyChip = (open: () => void) => { const t = today(); return h('button', { class: 'daily-chip', 'data-k': 'daily', onclick: tap(open) }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', {}, `Daily challenges ${t.done} of 3`), h('small', {}, t.s ? `${days(t.s)} in a row` : 'Start a streak today')); };
/** today's login bonus, once a day, said when it arrives. Nothing if it is already in */
export function greet(then: () => void) {
  const r = checkIn(); if (!r) return; void backUp(); const week = r.streak % 7 === 0;
  modal(r.streak === 1 ? 'Daily bonus' : `${days(r.streak)} in a row`, [h('div', { class: 'tokens daily-in' }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', {}, `+${n(r.paid)}`), h('span', {}, 'Crypto Tokens')), h('p', { class: 'help' }, `${week ? '7th day bonus included. ' : ''}Come back tomorrow for +${n(loginPay(r.streak + 1))}. Three new daily challenges are waiting on the Cases tab.`)], then, { done: 'Nice', cls: 'ask' });
}
