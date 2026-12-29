// Levels on screen: the card on the Stats tab, the level-up page, what everything unlocks, and the backup.
import type { SheetLook } from './parts';
import { cue } from '../client/music';
import { h } from './dom';
import { PRESTIGES, RANKS, badge, prestigeIcon, rankIcon } from './ranks';
import { camoPicture } from '../art/guns.js';
import { CAMOS, DROPS, FINISHES, MARKS, PATTERNS, PRIMARIES, RARES, SECONDARIES, camoName, isDrop, withCamo, type Camo, type Weapon } from '../sim/weapons';
import { MOST, TOP, allKills, arrives, canPick, gunKills, killsFor, owns, pickable, picksAt, picksLeft, prestigeCamo, rewardAt, showCode, readCode } from '../sim/levels';
import { pick, prestige, progress, rank, unsaved, type Gain } from '../client/progress';
import { backUp, forget, myCode, restore, status } from '../client/backup';
import { PRESTIGE_CASES } from '../sim/cases';

/** what these pages need from the menu around them */
export interface Host { tap(f: () => void): () => void; modal(title: string, body: (HTMLElement | null)[], close?: () => void, look?: SheetLook): () => void; redraw(): void; picks(): void; gun(id: string): void }
const n = (v: number) => v.toLocaleString('en-US'), GUNS = [...PRIMARIES, ...SECONDARIES];
const icon = (html: string, cls = '') => { const i = h('i', { class: 'emblem ' + cls }); i.innerHTML = html; return i; };
const pics = new Map<Camo, string>(); const sample = (c: Camo) => { let p = pics.get(c); if (!p) pics.set(c, (p = c === 'issue' ? 'linear-gradient(150deg, #6d7376, #34383b 55%, #1d2022)' : `url(${camoPicture(c)})`)); return p; };
export const chip = (c: Camo) => h('i', { class: 'chip', style: `background-image:${sample(c)}` });
export const waiting = () => picksLeft(progress(), 'pick') + picksLeft(progress(), 'gold');
export const myBadge = () => { const r = rank(); return badge(r.prestige, r.level); };
/** prestige × 100 + level, yours */
export const myRank = () => { const r = rank(); return r.prestige * 100 + r.level; };
/** somebody's plate and level, for a line in a lobby */
export const plate = (code: number) => { const i = h('i', { class: 'mark-rank' }); i.innerHTML = badge(Math.floor(code / 100), code % 100); return [i, h('em', { class: 'lvl' }, String(code % 100))]; };
/** where you are on the ladder, for the small bar by your name */
export const climb = () => { const r = rank(); return { level: r.level, share: r.of ? Math.round((r.into / r.of) * 100) : 100 }; };
export const bar = () => { const r = rank(); return h('div', { class: 'climb' }, h('i', { style: `--v:${r.of ? Math.round((r.into / r.of) * 100) : 100}%` }), h('span', {}, r.of ? `${n(r.into)} of ${n(r.of)} to level ${r.level + 1}` : r.canPrestige ? 'Ready to prestige' : 'Top of the ladder')); };

/* ---------- the Stats tab ---------- */
export function card(host: Host): HTMLElement[] {
  const r = rank(), w = waiting(), up = rewardAt(r.level + 1), row = (label: string, note: string, f: () => void) => h('button', { class: 'item', 'data-k': label, onclick: host.tap(f) }, h('span', {}, label), h('small', {}, note));
  return [h('div', { class: 'standing' }, icon(myBadge()), h('div', {}, h('b', {}, `Level ${r.level}`), h('span', {}, RANKS[r.level - 1] + (r.prestige ? `, ${PRESTIGES[r.prestige - 1]}` : ''))), bar(), up ? h('p', {}, `Level ${r.level + 1} brings `, h('b', {}, up.kind === 'camo' ? `the ${up.name} camo` : `${picksAt(r.level + 1)} ${up.kind === 'gold' ? 'Gold' : 'camo'} pick${picksAt(r.level + 1) === 1 ? '' : 's'}`)) : null),
    h('div', { class: 'menu-list' }, w ? row(`Pick ${w === 1 ? 'a camo' : 'camos'}`, w === 1 ? '1 waiting' : `${w} waiting`, host.picks) : null, row('Unlocks', r.canPrestige ? `Prestige ${r.prestige + 1} is ready` : 'See what every level brings.', () => unlocks(host, r.canPrestige)), row('Backup', unsaved() ? 'Not being saved' : status(), () => backup(host)))];
}

/* ---------- after a match: the new level, and picking what it brings ---------- */
let gun = 0, want: Camo | null = null, took: Camo | null = null;
const open = () => { const all = [...pickable(progress(), 'pick'), ...pickable(progress(), 'gold')].filter(([g, c]) => canPick(progress(), g, c)); return GUNS.filter((w) => all.some(([g]) => g === w.id)); };
/** which gun, wearing what, the page is showing right now */
export const trying = () => { const w = GUNS[gun]; return { gun: w, camo: want ?? took ?? w.camo }; };
const settleOn = () => { const g = open(); if (g.length && !g.includes(GUNS[gun])) gun = GUNS.indexOf(g[0]); const w = GUNS[gun]; if (!want || !canPick(progress(), w.id, want)) want = CAMOS.map(([c]) => c).find((c) => canPick(progress(), w.id, c)) ?? null; };
export function begin(id: string) { gun = Math.max(0, GUNS.findIndex((w) => w.id === id)); want = took = null; settleOn(); }
export function page(host: Host, gain: Gain | null, done: () => void): [HTMLElement[], HTMLElement[]] {
  settleOn(); const s = progress(), r = rank(), w = GUNS[gun], left = waiting(), fresh = gain ? Array.from({ length: TOP }, (_, i) => i + 1).filter((l) => l <= gain.to.level && l > gain.from.level).map(rewardAt).filter((x) => x?.kind === 'camo') : [];
  const step = (d: number) => host.tap(() => { const g = open(); if (!g.length) return; gun = GUNS.indexOf(g[(g.indexOf(GUNS[gun]) + d + g.length) % g.length]); want = null; settleOn(); host.redraw(); });
  const card = h('div', { class: 'levelup' }, icon(badge(r.prestige, r.level)), h('div', {}, h('b', {}, `Level ${r.level}`), h('span', {}, RANKS[r.level - 1])), bar(), gain ? h('p', {}, h('b', {}, `+${n(gain.points)}`), ' last match') : null,
    ...fresh.map((x) => (x?.kind === 'camo' ? h('div', { class: 'got' }, chip(x.camo), h('b', {}, x.name), h('small', {}, 'New, for every gun')) : null)), gain && gain.from.level < 5 && gain.to.level >= 5 && myCode() ? h('p', { class: 'help' }, 'Backed up. Your recovery code is under Stats, Backup.') : null, r.canPrestige && gain ? h('p', { class: 'help' }, `Prestige ${r.prestige + 1} is ready. Find it under Stats, Unlocks.`) : null);
  if (!left || !want) return [[card], [h('div', { class: 'pane picking' }, h('h3', {}, 'All picked'), h('p', { class: 'say' }, 'Your camos are waiting in Loadouts.'), h('button', { class: 'go', 'data-first': true, onclick: host.tap(done) }, 'Done'))]];
  const sw = CAMOS.map(([c, name]) => { const have = owns(s, w.id, c), can = canPick(s, w.id, c); return h('button', { class: 'sw' + (c === want ? ' on' : ''), disabled: !can, 'aria-pressed': String(c === want), onclick: host.tap(() => { want = c; host.redraw(); }) }, chip(c), h('span', {}, name), h('small', {}, have ? 'Yours' : can ? '' : c === 'gold' ? 'Level 25' : 'No picks')); });
  return [[card], [h('div', { class: 'pane picking' }, h('h3', {}, 'Pick a camo', h('small', {}, left === 1 ? '1 left' : `${left} left`)), h('div', { class: 'turn' }, h('button', { 'aria-label': 'Previous gun', onclick: step(-1) }, '‹'), h('b', {}, w.name), h('button', { 'aria-label': 'Next gun', onclick: step(1) }, '›')), h('div', { class: 'sws' }, ...sw),
    h('div', { class: 'take' }, h('button', { class: 'go', 'data-first': true, onclick: host.tap(() => { if (want && pick(w.id, want)) { host.gun(`${w.id}:${want}`); void backUp(); took = want; want = null; } host.redraw(); }) }, `Take ${camoName(want)}`), h('button', { class: 'plain', onclick: host.tap(done) }, left ? 'Later' : 'Done')))]];
}

/* ---------- camos inside the loadout editor ---------- */
let asking = '';
export function camos(id: string, now: Camo, custom: boolean, set: (c: Camo) => void, redraw: () => void, tap: Host['tap']): (HTMLElement | null)[] {
  const s = progress(), [base, finish] = now.split('-'), shown = PATTERNS.some(([k]) => k === base), w = GUNS.find((g) => g.id === id)!, r = rank(), here = gunKills(s, id), all = allKills(s), kills = (v: number) => `${n(v)} kill${v === 1 ? '' : 's'}`;
  const ask = asking.startsWith(id + ':') ? (asking.split(':')[1] as Camo) : null, far = (c: Camo) => { const k = killsFor(c); return k ? { ...k, had: k.every ? all : here } : null; };
  const button = (c: Camo, name: string, on: boolean) => {
    const have = owns(s, id, c) || on, at = arrives(c), k = far(c), how = k ? `${n(k.had)}/${n(k.kills)}` : at ? `Level ${at.level}` : isDrop(c) ? 'Case' : '1 pick';
    return h('button', { class: (on ? 'on' : '') + (have ? '' : ' locked') + (c === ask ? ' asked' : ''), disabled: !custom && !on, 'aria-pressed': String(on), 'data-k': 'camo ' + c, 'data-first': on, 'aria-label': name + (have ? '' : `, locked, ${k ? `${k.had} of ${k.kills} kills` : how}`), style: `background-image:${sample(c)}`, onclick: tap(() => { if (!custom) return; if (have) { asking = ''; set(c); } else { asking = id + ':' + c; redraw(); } }) }, h('span', {}, name), have ? null : h('small', k ? { style: `--k:${Math.min(1, k.had / k.kills)}` } : {}, how));
  };
  /** how to get the one you pressed, right under its own row */
  const earn = (list: readonly (readonly [Camo, ...unknown[]])[]) => {
    if (!ask || owns(s, id, ask) || !list.some(([c]) => c === ask)) return null; const k = far(ask), at = arrives(ask), name = camoName(ask);
    const box = h('div', { class: 'earn', role: 'status' }, isDrop(ask) ? h('p', {}, `${name} comes from GEAR Cases, for every gun. Open them on the Cases tab.`) : canPick(s, id, ask) ? h('button', { class: 'go', onclick: tap(() => { if (pick(id, ask)) { asking = ''; void backUp(); set(ask); } }) }, `Use a pick on ${name}`)
      : h('p', {}, k ? `${name}: ${kills(k.kills)} ${k.every ? 'with any guns' : `with the ${w.name}`}. ${n(k.kills - k.had)} to go.` : at ? `${name} comes at level ${at.level}, for every gun.` : ask === 'gold' ? 'Levels 25 to 29 bring Gold picks.' : 'Level up to earn camo picks.')); requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest' })); return box;
  };
  const group = (title: string, note: string, list: readonly (readonly [Camo, string, ...unknown[]])[]) => [h('h3', { class: 'camos' }, title, h('small', {}, note)), h('div', { class: 'swatches' + (list.length === 6 ? ' six' : ''), role: 'group', 'aria-label': title }, ...list.map(([c, name]) => button(c, name, c === now || (c === base && !!arrives(c))))), earn(list)];
  const free = waiting(), basic: [Camo, string][] = [...(w.camo === 'issue' ? [['issue', 'Factory'] as [Camo, string]] : []), ...CAMOS];
  return [...group('Basic', free ? `${free} pick${free === 1 ? '' : 's'} to spend` : 'Levels bring picks', basic), ...group(`Earned with the ${w.name}`, kills(here), MARKS), ...group('For every gun', `${kills(all)}, all guns`, RARES), ...group('Levels', `You are level ${r.level}`, PATTERNS), ...group('GEAR Cases', `${DROPS.filter(([c]) => owns(s, id, c)).length} of ${DROPS.length}, every gun`, DROPS),
    shown && r.prestige && custom ? h('div', { class: 'seg finish', role: 'group', 'aria-label': 'Finish' }, ...FINISHES.map(([f, name]) => { const c = (base + f) as Camo, have = owns(s, id, c) || c === now; return h('button', { class: (finish ? '-' + finish : '') === f ? 'on' : '', disabled: !have, onclick: tap(() => set(c)) }, have ? name : `Prestige ${arrives(c)!.prestige}`); })) : null];
}
/** the gun wearing the camo you are asking about, so you can see it before you have it */
export const wishing = (w: Weapon) => (asking.startsWith(w.id + ':') ? withCamo(w, asking.split(':')[1] as Camo) : w);
export const forgetAsk = () => { asking = ''; };

/* ---------- everything there is to unlock ---------- */
export function unlocks(host: Host, second = false) {
  const box = h('div', { class: 'unlocks' }); let sure = false;
  const levels = () => { const r = rank(); return h('div', { class: 'track' }, ...RANKS.map((name, i) => { const l = i + 1, w = rewardAt(l), got = l <= r.level; return h('div', { class: `cell${got ? '' : ' far'}${l === r.level ? ' here' : ''}` }, h('em', {}, String(l)), icon(rankIcon(l)), h('b', {}, name), w?.kind === 'camo' ? h('span', { class: 'camo', style: `background-image:${sample(w.camo)}` }, h('i', {}, w.name)) : h('span', {}, w ? `${picksAt(l)} ${w.kind === 'gold' ? 'Gold' : 'camo'} pick${picksAt(l) === 1 ? '' : 's'}` : 'Start')); })); };
  const rings = () => { const r = rank(); return h('div', { class: 'rings' }, h('div', { class: 'track ten' }, ...PRESTIGES.map((name, i) => { const c = prestigeCamo(i + 1); return h('div', { class: `cell${i < r.prestige ? '' : ' far'}${i + 1 === r.prestige ? ' here' : ''}` }, icon(prestigeIcon(i + 1)), h('b', {}, name), h('span', { class: 'camo', style: `background-image:${sample(c)}` }, h('i', {}, camoName(c.split('-')[0] as Camo)))); })),
    h('div', { class: 'choose' }, h('p', {}, r.prestige >= MOST ? 'Every prestige done.' : r.canPrestige ? (sure ? 'Your rank goes back to level 1. Everything else stays yours.' : `Prestige ${r.prestige + 1} is ready. You keep every camo, loadout and stat, and get ${camoName(prestigeCamo(r.prestige + 1))}, for every gun, plus ${PRESTIGE_CASES} free GEAR Cases.`) : `Reach level ${TOP} to prestige. Your rank starts again, and you keep every camo, loadout and stat.`), r.canPrestige ? h('button', { class: 'go', onclick: host.tap(() => { if (!sure) { sure = true; paint(); return; } sure = false; if (prestige()) { void cue('prestige'); void backUp(true); host.modal(`Prestige ${rank().prestige}`, [h('p', {}, `${PRESTIGE_CASES} free GEAR Cases are waiting for you on the Cases tab.`)], () => host.redraw(), { done: 'Nice', cls: 'ask' }); } paint(); }) }, sure ? 'Yes, prestige' : `Prestige ${r.prestige + 1}`) : null)); };
  const paint = () => box.replaceChildren(h('div', { class: 'seg' }, ...(['Levels', 'Prestige'] as const).map((t, i) => h('button', { class: +second === i ? 'on' : '', 'aria-pressed': String(+second === i), onclick: host.tap(() => { second = !!i; sure = false; paint(); }) }, t))), second ? rings() : levels()); paint(); host.modal('Unlocks', [box], host.redraw, { cls: 'wide' });
}

/* ---------- the backup ---------- */
const SAID = { done: 'Done. Your progress is here.', typo: 'That code has a typing mistake in it. Check each letter.', missing: 'No backup has that code.', off: 'Backups aren’t running right now. Try again tomorrow.', busy: 'Too many tries. Wait a minute.', offline: 'Couldn’t reach the backup. Check your connection.' };
export function backup(host: Host, moving = false) {
  const box = h('div', { class: 'backup' }); let shown = false, said = '', gone = false, busy = false;
  const input = h('input', { type: 'text', maxLength: 24, placeholder: 'XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Recovery code' }), bring = async () => { if (busy) return; const c = readCode(input.value); if (c) input.value = showCode(c); busy = true; said = 'Looking…'; paint(); const r = await restore(input.value); busy = false; said = SAID[r]; if (r === 'done') void backUp(); paint(); };
  const paint = () => { const c = myCode(), at = input.isConnected && document.activeElement === input; box.replaceChildren(...[
    h('p', { class: 'say' }, unsaved() ? 'This window can’t keep your progress. Private windows forget everything when they close.' : status()),
    c && !moving ? h('div', { class: 'code' }, shown ? h('b', {}, c) : h('b', { class: 'hidden', 'aria-label': 'Hidden' }, '••••-••••-••••-••••'), h('div', {}, h('button', { class: 'go', onclick: host.tap(() => { shown = !shown; paint(); }) }, shown ? 'Hide code' : 'Show code'), shown ? h('button', { class: 'plain', onclick: host.tap(() => { void navigator.clipboard?.writeText(c).then(() => { said = 'Copied.'; paint(); }).catch(() => {}); }) }, 'Copy') : null), h('p', { class: 'help' }, 'This code brings your progress back on any device. There is no other way in, so keep it somewhere safe and private.')) : null,
    h('div', { class: 'bring' }, h('span', {}, 'Played on another device?'), input, h('button', { class: 'plain', disabled: busy, onclick: host.tap(() => void bring()) }, 'Bring it here')), said ? h('p', { class: 'said', role: 'status' }, said) : null,
    c && !moving ? h('button', { class: 'plain', onclick: host.tap(() => { if (!gone) { gone = true; said = 'Your code will stop working. Progress stays on this device. Tap again to delete.'; paint(); return; } void forget().then((ok) => { gone = shown = false; said = ok ? 'Backup deleted.' : SAID.offline; paint(); }); }) }, 'Delete my backup') : null].filter((x) => x !== null)); if (at) input.focus(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void bring(); } }); paint(); return host.modal('Backup', [box], host.redraw);
}
