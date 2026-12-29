// GEAR Cases: the Cases tab, the case breaking open, the reel of everything inside running past the line, and what you wear from them on the Operator tab.
import { h } from './dom';
import { tap } from './parts';
import { camoPicture } from '../art/guns.js';
import { skinColours } from '../art/skins';
import { OPERATORS, operatorOf, type OperatorId } from '../art/operators';
import { ITEMS, NAMES, SKINS, TIERS, TOKENS, canOpen, itemOf, missing, odds, opened, type Item } from '../sim/cases';
import { isDrop, type Camo } from '../sim/weapons';
import { openCase, progress, tokens } from '../client/progress';
import { backUp } from '../client/backup';
import { profile, saveProfile, skinOn, tintOn, CUSTOM } from '../client/profile';
import { paintName } from '../client/tint';
import { sound, unlock } from '../client/audio';

const n = (v: number) => v.toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const KIND = { skin: 'Operator skin', camo: 'Camo, every gun', name: 'Name colour' } as const;
const owns = (id: string) => progress().got.includes(id);

/* ---------- pictures: drawn here, nothing to download ---------- */
const pics = new Map<string, string>(); const camoPic = (c: string) => { let p = pics.get(c); if (!p) pics.set(c, (p = camoPicture(c as Camo))); return p; };
/** an operator's head and shoulders in the skin's own colours, with a hint of its pattern */
function bust(op: string, k: number) {
  const c = skinColours(op as OperatorId, k); if (!c) return '';
  const p = c.pattern, b = c.second, l = c.light || '#7fd6ff', marks = p === 1 ? [[22, 80], [30, 86], [70, 78], [78, 88], [26, 92], [74, 94]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="5" fill="${b}"/>`).join('')
    : p === 2 ? `<path d="M14 92 30 72h6L20 96zM64 70h7L86 92l-4 6z" fill="${b}"/>` : p === 3 ? `<ellipse cx="24" cy="86" rx="8" ry="5" fill="${b}"/><ellipse cx="76" cy="82" rx="9" ry="5" fill="${b}"/>`
    : p === 4 ? `<path d="M16 96 26 76l8 6-6 14zM70 72l12 6-4 16-10-8z" fill="${b}"/>` : p === 5 ? `<path d="M20 80l5-3 5 3v6l-5 3-5-3zM70 80l5-3 5 3v6l-5 3-5-3z" fill="none" stroke="${l}" stroke-width="1.6"/>`
    : p === 6 ? `<path d="M18 92v-8h8l4-6M82 92v-8h-8l-4-6M40 80h20" fill="none" stroke="${l}" stroke-width="1.6"/>` : p === 7 ? `<path d="M22 98 30 70M78 98 70 70M50 98V74" stroke="${l}" stroke-width="2" opacity=".85"/>` : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M8 100c2-20 10-30 28-34h28c18 4 26 14 28 34z" fill="${c.cloth}"/>${marks}<path d="M35 70h30l-4 30H39z" fill="${c.plate}"/><path d="M33 46c0-14 7-24 17-24s17 10 17 24c0 9-6 18-17 18s-17-9-17-18z" fill="${c.cloth}"/><path d="M36 44c0-6 6-8 14-8s14 2 14 8v4H36z" fill="${c.plate}"/><rect x="37" y="45" width="26" height="6" rx="2.5" fill="${l}" style="filter:drop-shadow(0 0 3px ${l})"/><path d="M42 58h16" stroke="${b}" stroke-width="3"/></svg>`;
}
/** one thing from a case, as a card: its picture, its name, and how rare it is along the bottom */
export function cardOf(it: Item, locked = false) {
  const art = h('div', { class: 'art' }); if (it.kind === 'camo') art.style.backgroundImage = `url(${camoPic(it.id.slice(5))})`; else if (it.kind === 'skin') art.innerHTML = bust(it.op!, it.n!); else { const t = h('b', { class: 'nm' }, profile.name); paintName(t, it.id.slice(5)); art.append(t); }
  return h('div', { class: `case-card t${it.tier}${locked ? ' locked' : ''}`, style: `--tier:${TIERS[it.tier].hue}` }, art, h('b', {}, it.name), h('small', {}, it.kind === 'skin' ? operatorOf(it.op).name : KIND[it.kind]));
}

/* ---------- the tab ---------- */
let show: 'skin' | 'camo' | 'name' = 'skin';
/** what the Cases tab shows. `draw` paints the whole menu again */
export function casesTab(draw: () => void): { left: HTMLElement[]; right: HTMLElement[] } {
  const s = progress(), have = tokens(), ready = canOpen(s), all = ITEMS.length, found = all - missing(s).length, p = odds(s), done = found >= all;
  const left = [h('div', { class: 'case-shop' },
    h('div', { class: 'crate-pic', 'aria-hidden': 'true' }, h('i', { class: 'lid' }), h('i', { class: 'seam' }), h('b', {}, 'GEAR')),
    h('div', { class: 'tokens' }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', {}, n(have)), h('span', {}, 'Crypto Tokens')),
    h('p', { class: 'help' }, done ? 'You own everything GEAR Cases hold. Your tokens keep counting for whatever comes next.' : ready ? `A case costs ${n(TOKENS.price)}. Nothing inside is ever a repeat.` : `A case costs ${n(TOKENS.price)}. Play to earn ${n(TOKENS.price - have)} more: every ${TOKENS.points} points you score brings a token.`),
    h('button', { class: 'go', 'data-first': true, 'data-k': 'open case', disabled: !ready, onclick: tap(() => openSequence(draw)) }, h('span', {}, ready ? 'Open a GEAR Case' : 'Not enough tokens yet'), h('small', {}, `${n(TOKENS.price)} tokens`)),
    h('div', { class: 'odds', 'aria-label': 'What the next case can hold' }, ...TIERS.map((t, i) => (p[i] > 0 ? h('span', { style: `--tier:${t.hue}` }, h('i', {}), `${t.name} ${p[i] < 0.01 ? '<1' : Math.round(p[i] * 100)}%`) : null))),
    h('p', { class: 'help' }, `${found} of ${all} found${opened(s) ? `, ${opened(s)} ${opened(s) === 1 ? 'case' : 'cases'} opened` : ''}. Tokens are earned by playing, never bought.`))];
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' }, ...(['skin', 'camo', 'name'] as const).map((k) => h('button', { role: 'tab', class: k === show ? 'on' : '', 'aria-selected': String(k === show), 'data-k': 'tab ' + k, onclick: tap(() => { show = k; draw(); }) }, k === 'skin' ? 'Skins' : k === 'camo' ? 'Camos' : 'Names')));
  const list = ITEMS.filter((i) => i.kind === show), grid = (items: Item[]) => h('div', { class: 'case-grid' }, ...items.map((i) => cardOf(i, !owns(i.id))));
  const body = show === 'skin' ? OPERATORS.map((o) => h('div', { class: 'case-group' }, h('h3', {}, o.name, h('small', {}, `${list.filter((i) => i.op === o.id && owns(i.id)).length} of ${SKINS[o.id].length}`)), grid(list.filter((i) => i.op === o.id)))) : [grid(list)];
  return { left, right: [h('div', { class: 'case-shelf' }, tabsEl, h('p', { class: 'help' }, show === 'skin' ? 'Wear them from the Operator tab.' : show === 'camo' ? 'Each one works on every gun. Pick them in Loadouts.' : 'Shown on your name in menus and in matches. Pick one on the Operator tab.'), ...body)] };
}

/* ---------- opening one ---------- */
const CARDS = 52, WIN = 45;
/** a random thing for the reel, about as likely as it would be in a real case */
const filler = () => { const t = Math.random() * 100; let k = 0, x = t; while (k < 4 && x >= TIERS[k].weight) { x -= TIERS[k].weight; k++; } const pool = ITEMS.filter((i) => i.tier === k); return pool[Math.floor(Math.random() * pool.length)]; };
let busy = false;
export function openSequence(draw: () => void) {
  if (busy) return; unlock(); const id = openCase(); if (!id) { draw(); return; } const it = itemOf(id)!; busy = true; void backUp();
  const quick = calm.matches, root = document.getElementById('ui')!, title = h('h2', { class: 'glitch', 'data-t': 'Decrypting case' }, 'Decrypting case');
  const crate = h('div', { class: 'crate' }, h('i', { class: 'half l' }), h('i', { class: 'half r' }), h('i', { class: 'seam' }), h('i', { class: 'band' }), h('b', {}, 'GEAR'));
  const strip = h('div', { class: 'strip' }), reel = h('div', { class: 'reel' }, strip, h('i', { class: 'mark' })), skip = h('button', { class: 'plain skip', 'data-k': 'skip', onclick: tap(() => finish()) }, 'Skip');
  const all = Array.from({ length: CARDS }, (_, i) => (i === WIN ? it : filler())); for (const x of all) strip.append(cardOf(x));
  const box = h('div', { class: 'modal case-open', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Opening a GEAR Case' }, h('div', { class: 'scan', 'aria-hidden': 'true' }), title, crate, reel, h('div', { class: 'case-foot' }, skip), h('div', { class: 'flash', 'aria-hidden': 'true' }));
  let raf = 0, timers: ReturnType<typeof setTimeout>[] = [], over = false, last = -1;
  const close = () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); box.remove(); busy = false; draw(); };
  box.addEventListener('close', () => (over ? close() : finish())); box.addEventListener('shut', close); root.append(box); skip.focus({ preventScroll: true });
  const later = (ms: number, f: () => void) => timers.push(setTimeout(f, quick ? Math.min(ms, 60) : ms));
  // the case: lands, shudders, the seal glows, and it splits
  box.classList.add('landing'); later(380, () => sound.caseOpen()); later(1250, () => box.classList.add('split')); later(1650, () => { box.classList.add('rolling'); title.textContent = title.dataset.t = 'Inside'; spin(); });
  function spin() {
    const card = strip.children[0] as HTMLElement, w = card.offsetWidth + parseFloat(getComputedStyle(strip).columnGap || '0'), mid = reel.clientWidth / 2, nudge = (Math.random() - 0.5) * card.offsetWidth * 0.7, end = WIN * w + card.offsetWidth / 2 - mid + nudge, long = quick ? 600 : 5600, t0 = performance.now();
    const frame = (now: number) => { const t = Math.min(1, (now - t0) / long), e = 1 - (1 - t) ** 4, x = end * e; strip.style.transform = `translate3d(${-x}px,0,0)`; const at = Math.floor((x + mid) / w); if (at !== last) { if (last >= 0 && !quick) sound.caseTick(1 - t); last = at; } if (t < 1) raf = requestAnimationFrame(frame); else land(); };
    raf = requestAnimationFrame(frame);
  }
  function finish() { if (over) return; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; land(); }
  function land() {
    if (over) return; over = true; sound.caseWon(it.tier); box.className = `modal case-open won t${it.tier}`; box.style.setProperty('--tier', TIERS[it.tier].hue);
    const wear = it.kind === 'skin' ? 'Wear it' : it.kind === 'name' ? 'Use it' : profile.active < CUSTOM ? 'Put it on your primary' : '', again = canOpen(progress());
    const put = () => { if (it.kind === 'skin') { profile.operator = it.op as OperatorId; profile.skins[it.op as OperatorId] = it.n; } else if (it.kind === 'name') profile.tint = it.id.slice(5); else if (isDrop(it.id.slice(5))) profile.loadouts[profile.active].camo1 = it.id.slice(5) as Camo; saveProfile(); onWear(); };
    const shown = h('div', { class: 'reveal' }, h('div', { class: 'rays', 'aria-hidden': 'true' }), cardOf(it), h('em', {}, TIERS[it.tier].name), h('h3', {}, it.name), h('p', {}, it.kind === 'skin' ? `A skin for ${operatorOf(it.op).name}` : it.kind === 'camo' ? 'A camo for every gun' : 'A colour for your name, in menus and in matches'));
    const foot = h('div', { class: 'case-foot' }, wear ? h('button', { class: 'go', 'data-first': true, 'data-k': 'wear', onclick: tap(() => { put(); close(); }) }, wear) : null, again ? h('button', { class: 'plain', 'data-k': 'again', onclick: tap(() => { close(); openSequence(draw); }) }, 'Open another') : null, h('button', { class: 'plain', 'data-k': 'done', 'data-first': !wear, onclick: tap(close) }, 'Done'));
    reel.after(shown); box.querySelector('.case-foot')!.replaceWith(foot); title.textContent = title.dataset.t = 'New'; (foot.querySelector('[data-first]') as HTMLElement | null)?.focus({ preventScroll: true });
  }
}
/** told when something from a case is put on, so the operator and the online lobby can catch up */
let onWear = () => {}; export const whenWorn = (f: () => void) => { onWear = f; };

/* ---------- the Operator tab: skins and name colour ---------- */
export function dressing(op: OperatorId, draw: () => void): HTMLElement[] {
  const on = skinOn(op), tint = tintOn(), skins = ITEMS.filter((i) => i.kind === 'skin' && i.op === op);
  const pick = (k: string, active: boolean, have: boolean, label: string, kids: (HTMLElement | null)[], f: () => void, tier = -1) => h('button', { class: 'look' + (active ? ' on' : '') + (have ? '' : ' locked'), disabled: !have, 'aria-pressed': String(active), 'data-k': k, 'aria-label': label + (have ? '' : ', from GEAR Cases'), style: tier >= 0 ? `--tier:${TIERS[tier].hue}` : '', onclick: tap(() => { f(); saveProfile(); onWear(); draw(); }) }, ...kids);
  const art = (i: Item) => { const a = h('i', { class: 'art' }); a.innerHTML = bust(op, i.n!); return a; };
  const issue = h('i', { class: 'art issue' }, 'Issue');
  return [h('div', { class: 'panel dress' },
    h('h3', {}, 'Skin', h('small', {}, `${skins.filter((i) => owns(i.id)).length} of ${skins.length} from GEAR Cases`)),
    h('div', { class: 'looks' }, pick('skin 0', !on, true, 'As issued', [issue, h('span', {}, 'Issue')], () => { profile.skins[op] = 0; }), ...skins.map((i) => pick('skin ' + i.n, on === i.n, owns(i.id), i.name, [art(i), h('span', {}, i.name)], () => { profile.skins[op] = i.n; }, i.tier))),
    h('h3', {}, 'Name colour', h('small', {}, 'Menus and matches')),
    h('div', { class: 'looks names' }, pick('name none', !tint, true, 'Plain', [h('b', {}, 'Aa'), h('span', {}, 'Plain')], () => { profile.tint = ''; }), ...NAMES.map(([k, name, , tier]) => { const b = h('b', {}, 'Aa'); paintName(b, k); return pick('name ' + k, tint === k, owns('name:' + k), name, [b, h('span', {}, name)], () => { profile.tint = k; }, tier); })))];
}
