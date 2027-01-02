// GEAR Cases: the Cases tab, the case breaking open, the reel of everything inside running past the line, and what you wear from them on the Operator tab.
import { h } from './dom';
import { modal, tap } from './parts';
import { camoPicture } from '../art/guns.js';
import { skinColours } from '../art/skins';
import { OPERATORS, operatorOf, type OperatorId } from '../art/operators';
import { ITEMS, MELEE, NAMES, SCENES, SKINS, TIERS, TOKENS, itemOf, missing, odds, opened, type Item, type Kind } from '../sim/cases';
import { left, priceAt, saleAt } from '../sim/sale';
import { PICS } from './pics';
import { isDrop, type Camo } from '../sim/weapons';
import { caseReady, openCase, progress, redeem, tokens } from '../client/progress';
import { backUp } from '../client/backup';
import { meleeOn, profile, saveProfile, sceneOn, skinOn, tintOn, CUSTOM } from '../client/profile';
import { paintName } from '../client/tint';
import { sound, unlock } from '../client/audio';
import { dailyPanel } from './daily';

const n = (v: number) => v.toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const KIND: Record<Kind, string> = { skin: 'Operator skin', camo: 'Camo, every gun', name: 'Name color', melee: 'Melee weapon', scene: 'Menu background' };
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
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${c.fx === 7 ? `<defs><linearGradient id="tf${op}${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7ad9"/><stop offset=".5" stop-color="#7ff7ff"/><stop offset="1" stop-color="#ffe066"/></linearGradient></defs>` : ''}<path d="M8 100c2-20 10-30 28-34h28c18 4 26 14 28 34z" fill="${c.cloth}"/>${marks}${fxMarks(c.fx, l, c.light2 || l, `tf${op}${k}`)}<path d="M35 70h30l-4 30H39z" fill="${c.fx === 7 ? `url(#tf${op}${k})` : c.plate}"/><path d="M33 46c0-14 7-24 17-24s17 10 17 24c0 9-6 18-17 18s-17-9-17-18z" fill="${c.cloth}"/><path d="M36 44c0-6 6-8 14-8s14 2 14 8v4H36z" fill="${c.plate}"/><rect x="37" y="45" width="26" height="6" rx="2.5" fill="${l}" style="filter:drop-shadow(0 0 3px ${l})"/><path d="M42 58h16" stroke="${b}" stroke-width="3"/></svg>`;
}
/** the living effect of a machine-mind skin, as a few glowing marks on the bust */
function fxMarks(fx: number, a: string, b: string, grad: string) {
  if (!fx) return ''; const g = (d: string, c: string, w = 1.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" style="filter:drop-shadow(0 0 2.5px ${c})"/>`, dots = (pts: number[][], c: string, r = 2.2) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" style="filter:drop-shadow(0 0 3px ${c})"/>`).join('');
  const m = fx === 1 ? g('M14 96c6-8 8-14 18-18M22 86l-6-6M86 96c-6-8-8-14-18-18M78 86l6-6M50 99v-8l-6-6M50 91l6-6', a) + dots([[32, 78], [68, 78], [44, 85]], b, 1.8)
    : fx === 2 ? [74, 80, 86, 92].map((y) => g(`M12 ${y}h20M68 ${y}h20`, a, 0.9)).join('') + g('M8 100c2-20 10-30 28-34h28c18 4 26 14 28 34', b, 1.2)
    : fx === 3 ? `<path d="M38 72h24l-2 8H40z" fill="#fff" opacity=".55"/>` + g('M16 88c8-4 14 2 20-2M64 86c8 4 14-2 20 2', a, 1.2)
    : fx === 4 ? g('M14 98l8-12 6 4 6-14M86 98l-8-12-6 4-4-12M44 99l4-9 6 3', a) + g('M22 86l-6-4M78 86l6-6', b, 1)
    : fx === 5 ? dots([[20, 84], [28, 94], [74, 82], [82, 92], [58, 96], [18, 96]], a, 2.6) + dots([[26, 80], [78, 96]], b, 1.6)
    : fx === 6 ? dots([[18, 88], [24, 80], [30, 94], [72, 84], [80, 92], [76, 78], [86, 96], [22, 97]], a, 0.9) + `<ellipse cx="78" cy="88" rx="9" ry="5" fill="${b}" opacity=".35"/>`
    : fx === 7 ? g('M8 100c2-20 10-30 28-34h28c18 4 26 14 28 34', `url(#${grad})`, 1.4)
    : fx === 8 ? [16, 22, 28, 72, 78, 84].map((x, i) => g(`M${x} ${76 + (i % 3) * 4}v3M${x} ${86 + (i % 2) * 3}v2M${x} ${93 - (i % 3) * 2}v2`, i % 2 ? b : a, 1.4)).join('')
    : fx === 9 ? g('M10 92c10-8 18 4 28-4M62 84c10 6 18-6 28 2', a, 2) + g('M12 98c10-6 18 2 26-4M62 92c10 4 18-4 26 2', b, 1.4)
    : g('M14 96v-8h8v-6M86 96v-8h-8v-6M40 82h8v6h4', a) + dots([[22, 82], [78, 82]], b, 1.6);
  return `<g class="fx">${m}</g>`;
}
/** a melee weapon's outline, drawn flat */
const BLADES: Record<string, string> = {
  karambit: '<path d="M44 74c-4-14 2-30 16-40 8-6 18-8 22-6-10 2-18 8-22 16-4 8-4 18 0 26z" fill="#c3cad0"/><rect x="38" y="72" width="12" height="16" rx="3" fill="#25292c"/><circle cx="44" cy="94" r="6" fill="none" stroke="#c3cad0" stroke-width="3"/>',
  katana: '<path d="M24 78 84 14c2 0 3 1 3 3L30 82z" fill="#d4dade"/><circle cx="27" cy="80" r="6" fill="#1d2022"/><path d="M12 96 26 82" stroke="#2c3136" stroke-width="7" stroke-linecap="round"/>',
  pickaxe: '<path d="M30 92 66 30" stroke="#7a5432" stroke-width="7" stroke-linecap="round"/><path d="M40 20c14 2 30 10 40 24-12-8-26-12-40-12zM66 30" fill="#b9c0c5"/><path d="M62 26c-10-6-24-10-36-8 12-6 30-4 40 4z" fill="#b9c0c5"/>',
  mace: '<path d="M30 92 58 40" stroke="#25292c" stroke-width="7" stroke-linecap="round"/><circle cx="62" cy="34" r="14" fill="#a9b0b5"/><path d="M62 14v8M62 46v8M42 34h8M74 34h8M48 20l6 6M76 48l-6-6M76 20l-6 6M48 48l6-6" stroke="#e2e7ea" stroke-width="5" stroke-linecap="round"/>',
  knuckles: '<g fill="none" stroke="#d4ac52" stroke-width="5"><circle cx="30" cy="44" r="9"/><circle cx="48" cy="40" r="9"/><circle cx="66" cy="40" r="9"/><circle cx="84" cy="44" r="9"/></g><path d="M24 58c20 14 46 14 66 0l-4 14c-18 10-40 10-58 0z" fill="#d4ac52"/>',
  steak: '<path d="M22 80 74 24c4 0 6 3 4 7L34 84z" fill="#c9cfd3"/><path d="M26 76l3 1 1-4 3 1 1-4 3 1 1-4 3 1 1-4 3 1 1-4 3 1 1-4 3 1" fill="none" stroke="#8a9196" stroke-width="1.5"/><path d="M10 94 26 80" stroke="#4a2a18" stroke-width="9" stroke-linecap="round"/>',
};
/** one thing from a case, as a card: its picture, its name, and how rare it is along the bottom */
export function cardOf(it: Item, locked = false) {
  const art = h('div', { class: 'art' }); const key = it.id.slice(it.id.indexOf(':') + 1); if (it.kind === 'camo') art.style.backgroundImage = `url(${camoPic(key)})`; else if (it.kind === 'scene') art.style.backgroundImage = `url(${PICS[key]})`; else if (it.kind === 'melee') art.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${BLADES[key] ?? ''}</svg>`; else if (it.kind === 'skin') art.innerHTML = bust(it.op!, it.n!); else { const t = h('b', { class: 'nm' }, profile.name); paintName(t, it.id.slice(5)); art.append(t); }
  return h('div', { class: `case-card t${it.tier}${locked ? ' locked' : ''}`, style: `--tier:${TIERS[it.tier].hue}` }, art, h('b', {}, it.name), h('small', {}, it.kind === 'skin' ? operatorOf(it.op).name : KIND[it.kind]));
}

/** a gift code, typed in. Each works once */
function redeemSheet(draw: () => void) {
  const i = h('input', { type: 'text', maxLength: 24, placeholder: 'Gift code', autocomplete: 'off', spellcheck: false, 'aria-label': 'Gift code' }), say = h('p', { class: 'help', role: 'status' }, 'Each code works once.');
  const go = h('button', { class: 'go', 'data-k': 'redeem', onclick: tap(() => { void redeem(i.value).then((r) => { say.textContent = r === null ? 'That code doesn’t work.' : r === 'used' ? 'You’ve already used that code.' : `+${n(r)} Crypto Tokens added${r >= 2 * TOKENS.price && r % TOKENS.price === 0 ? `, enough for ${r / TOKENS.price} cases` : ''}.`; if (typeof r === 'number') { void backUp(); draw(); } }); }) }, 'Redeem');
  modal('Redeem a code', [i, go, say], draw, { done: 'Close', plain: true }); setTimeout(() => i.focus(), 30);
}

/* ---------- a sale ---------- */
const ends = (t: number) => new Date(t - 6e4).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** what is on, when it ends and how long that is from now, and it keeps time while you look at it. `go` makes it a button */
export function saleBanner(go?: () => void): HTMLElement | null {
  const s = saleAt(Date.now()); if (!s) return null; const time = h('small', {}, ''), tick = () => { time.textContent = `Ends ${ends(s.to)}. ${left(s.to - Date.now())} left`; }; tick();
  const inside = [h('strong', {}, `${Math.round(s.off * 100)}% off`), h('b', {}, s.name), time], el = go ? h('button', { class: 'sale', 'data-k': 'sale', onclick: tap(go) }, ...inside) : h('div', { class: 'sale' }, ...inside);
  const beat = setInterval(() => { if (!el.isConnected) clearInterval(beat); else if (Date.now() < s.to) tick(); else { clearInterval(beat); el.remove(); dispatchEvent(new Event('sale-over')); } }, 1e4); return el;
}
export const onSale = () => !!saleAt(Date.now());
/** the price on a button, with the old one struck through beside it */
const priceTag = () => { const now = priceAt(Date.now()); return now < TOKENS.price ? h('small', { 'aria-label': `${n(now)} tokens, was ${n(TOKENS.price)}` }, h('s', {}, n(TOKENS.price)), ` ${n(now)} tokens`) : h('small', {}, `${n(now)} tokens`); };

/* ---------- the tab ---------- */
let show: Kind = 'skin';
/** what the Cases tab shows. `draw` paints the whole menu again */
export function casesTab(draw: () => void): { left: HTMLElement[]; right: HTMLElement[] } {
  const s = progress(), have = tokens(), ready = caseReady(), cost = priceAt(Date.now()), all = ITEMS.length, found = all - missing(s).length, p = odds(s);
  const left = [h('div', { class: 'case-shop' }, saleBanner(),
    h('div', { class: 'crate-pic', 'aria-hidden': 'true' }, h('i', { class: 'lid' }), h('i', { class: 'seam' }), h('b', {}, 'GEAR')),
    h('div', { class: 'tokens' }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', {}, n(have)), h('span', {}, 'Crypto Tokens')),
    h('p', { class: 'help' }, 'A case costs ', cost < TOKENS.price ? h('s', {}, n(TOKENS.price)) : null, cost < TOKENS.price ? ' ' : null, h('b', { class: cost < TOKENS.price ? 'now' : '' }, n(cost)), ready ? '. Anything can come out, repeats included.' : `. Play to earn ${n(cost - have)} more: every ${TOKENS.points} points you score brings a token, and daily challenges pay extra.`),
    h('button', { class: 'go', 'data-first': true, 'data-k': 'open case', disabled: !ready, onclick: tap(() => openSequence(draw, cost)) }, h('span', {}, ready ? 'Open a GEAR Case' : 'Not enough tokens yet'), priceTag()),
    h('div', { class: 'odds', 'aria-label': 'What the next case can hold' }, ...TIERS.map((t, i) => (p[i] > 0 ? h('span', { style: `--tier:${t.hue}` }, h('i', {}), `${t.name} ${p[i] < 0.01 ? '<1' : Math.round(p[i] * 100)}%`) : null))),
    h('p', { class: 'help' }, `${found} of ${all} found${opened(s) ? `, ${opened(s)} ${opened(s) === 1 ? 'case' : 'cases'} opened` : ''}. Tokens are earned by playing, never bought.`), h('button', { class: 'plain', 'data-k': 'redeem code', onclick: tap(() => redeemSheet(draw)) }, 'Redeem a code')), dailyPanel()];
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' }, ...(['skin', 'camo', 'name', 'melee', 'scene'] as const).map((k) => h('button', { role: 'tab', class: k === show ? 'on' : '', 'aria-selected': String(k === show), 'data-k': 'tab ' + k, onclick: tap(() => { show = k; draw(); }) }, { skin: 'Skins', camo: 'Camos', name: 'Names', melee: 'Melee', scene: 'Scenes' }[k])));
  const list = ITEMS.filter((i) => i.kind === show), grid = (items: Item[]) => h('div', { class: 'case-grid' }, ...items.map((i) => cardOf(i, !owns(i.id))));
  const body = show === 'skin' ? OPERATORS.map((o) => h('div', { class: 'case-group' }, h('h3', {}, o.name, h('small', {}, `${list.filter((i) => i.op === o.id && owns(i.id)).length} of ${SKINS[o.id].length}`)), grid(list.filter((i) => i.op === o.id)))) : [grid(list)];
  return { left, right: [h('div', { class: 'case-shelf' }, tabsEl, h('p', { class: 'help' }, show === 'skin' ? 'Wear them from the Operator tab.' : show === 'camo' ? 'Each one works on every gun. Pick them in Loadouts.' : show === 'melee' ? 'Looks only: every one is the knife underneath. Pick one on the Operator tab.' : show === 'scene' ? 'A map behind your operator in the menus. Pick one on the Operator tab.' : 'Shown on your name in menus and in matches. Pick one on the Operator tab.'), ...body)] };
}

/* ---------- opening one: built to make you wait for it ---------- */
const CARDS = 64, WIN = 56;
/** a random thing for the reel, about as likely as it would be in a real case */
const filler = (most = 4) => { let x = Math.random() * TIERS.slice(0, most + 1).reduce((a, t) => a + t.weight, 0), k = 0; while (k < most && x >= TIERS[k].weight) { x -= TIERS[k].weight; k++; } const pool = ITEMS.filter((i) => i.tier === k); return pool[Math.floor(Math.random() * pool.length)]; };
const rare = () => { const pool = ITEMS.filter((i) => i.tier >= 3); return pool[Math.floor(Math.random() * pool.length)]; };
let busy = false;
export function openSequence(draw: () => void, said = priceAt(Date.now())) {
  if (busy) return; unlock(); const got = openCase(Math.random, said); if (!got) { draw(); return; } const it = itemOf(got.id)!, dup = got.dup, back = got.back; busy = true; void backUp();
  const quick = calm.matches, root = document.getElementById('ui')!, title = h('h2', { class: 'glitch', 'data-t': 'Decrypting case' }, 'Decrypting case');
  const locks = [0, 1, 2].map(() => h('i', { class: 'lock' })), meter = h('i', {}), pct = h('span', {}, '0%');
  const crate = h('div', { class: 'crate' }, h('i', { class: 'half l' }), h('i', { class: 'half r' }), h('i', { class: 'seam' }), h('i', { class: 'band' }), h('div', { class: 'locks' }, ...locks), h('b', {}, 'GEAR'), h('div', { class: 'decrypt' }, meter, pct));
  // the cards either side of the winner: a rare one is often right next to it, so it could have been
  const near = it.tier < 3 && Math.random() < 0.65, side = Math.random() < 0.5 ? -1 : 1;
  const all = Array.from({ length: CARDS }, (_, i) => (i === WIN ? it : near && i === WIN + side ? rare() : i > WIN - 12 && i < WIN + 4 ? filler(i % 5 === 0 ? 4 : 2) : filler()));
  const strip = h('div', { class: 'strip' }, ...all.map((x) => cardOf(x))), reel = h('div', { class: 'reel' }, strip, h('i', { class: 'mark' })), skip = h('button', { class: 'plain skip', 'data-k': 'skip', onclick: tap(() => finish()) }, 'Skip');
  const box = h('div', { class: 'modal case-open', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Opening a GEAR Case' }, h('div', { class: 'scan', 'aria-hidden': 'true' }), h('div', { class: 'vignette', 'aria-hidden': 'true' }), title, crate, reel, h('div', { class: 'case-foot' }, skip), h('div', { class: 'flash', 'aria-hidden': 'true' }));
  let raf = 0, timers: ReturnType<typeof setTimeout>[] = [], over = false, last = -1, beat = 0;
  const close = () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); box.remove(); busy = false; draw(); };
  box.addEventListener('close', () => (over ? close() : finish())); box.addEventListener('shut', close); root.append(box); skip.focus({ preventScroll: true });
  const later = (ms: number, f: () => void) => timers.push(setTimeout(f, quick ? Math.min(ms, 60) : ms)), set = (c: string, on = true) => box.classList.toggle(c, on);
  // the case: lands, then three locks let go one at a time while the decryption climbs and it shakes harder, then it splits
  set('landing'); const D = 3400;
  for (let k = 0; k <= 20; k++) later(400 + k * 120, () => { const v = Math.min(100, Math.round((k / 20) ** 1.6 * 100)); meter.style.width = v + '%'; pct.textContent = v + '%'; });
  locks.forEach((l, k) => later(1000 + k * 700, () => { l.classList.add('off'); set('shake' + (k + 1)); sound.caseTick(1.6 + k * 0.6); sound.beat(0.5 + k * 0.25); }));
  later(2900, () => { set('charged'); sound.beat(1.1); }); later(D, () => { set('split'); sound.caseOpen(); });
  later(D + 450, () => { set('rolling'); title.textContent = title.dataset.t = 'Inside'; spin(); });
  function spin() {
    const card = strip.children[0] as HTMLElement, cw = card.offsetWidth, w = cw + parseFloat(getComputedStyle(strip).columnGap || '0'), mid = reel.clientWidth / 2;
    // stop near the edge that touches the rare one beside it, so it nearly goes the other way
    const nudge = near ? side * cw * (0.3 + Math.random() * 0.16) : (Math.random() - 0.5) * cw * 0.8, end = WIN * w + cw / 2 - mid + nudge, long = quick ? 600 : 8200, t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / long), e = 1 - (1 - t) ** 5, x = end * e, at = Math.floor((x + mid) / w); strip.style.transform = `translate3d(${-x}px,0,0)`;
      if (at !== last) { if (last >= 0 && !quick) sound.caseTick(Math.max(0.2, 1 - t)); last = at; }
      // the last stretch: everything closes in on the line, and a heartbeat counts it down
      if (t > 0.55 && !box.classList.contains('tense')) set('tense'); if (!quick && t > 0.55 && now - beat > 640 - t * 200) { beat = now; sound.beat(0.6 + t * 0.6); }
      if (t < 1) raf = requestAnimationFrame(frame); else hold();
    };
    raf = requestAnimationFrame(frame);
  }
  /** stopped. The card under the line glows its rarity first, and only then shows what it is */
  function hold() { const c = strip.children[WIN] as HTMLElement; c.classList.add('chosen'); c.style.setProperty('--tier', TIERS[it.tier].hue); set('stopped'); set('tense', false); sound.caseTick(0.1); later(it.tier >= 3 ? 1500 : 950, land); }
  function finish() { if (over) return; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; land(); }
  function land() {
    if (over) return; over = true; sound.caseWon(it.tier); box.className = `modal case-open won t${it.tier}`; box.style.setProperty('--tier', TIERS[it.tier].hue);
    const next = priceAt(Date.now());
    const wear = it.kind === 'skin' ? 'Wear it' : it.kind === 'name' || it.kind === 'scene' || it.kind === 'melee' ? 'Use it' : profile.active < CUSTOM ? 'Put it on your primary' : '', again = caseReady();
    const put = () => { if (it.kind === 'skin') { profile.operator = it.op as OperatorId; profile.skins[it.op as OperatorId] = it.n; } else if (it.kind === 'name') profile.tint = it.id.slice(5); else if (it.kind === 'melee') profile.melee = it.id.slice(6); else if (it.kind === 'scene') profile.scene = it.id.slice(6); else if (isDrop(it.id.slice(5))) profile.loadouts[profile.active].camo1 = it.id.slice(5) as Camo; saveProfile(); onWear(); };
    const shown = h('div', { class: 'reveal' }, h('div', { class: 'rays', 'aria-hidden': 'true' }), cardOf(it), h('em', {}, TIERS[it.tier].name), h('h3', {}, it.name), dup ? h('strong', { class: 'dup' }, `Duplicate, +${back} tokens back`) : null, it.about ? h('p', { class: 'about' }, it.about) : null, h('p', {}, it.kind === 'skin' ? `A skin for ${operatorOf(it.op).name}` : it.kind === 'camo' ? 'A camo for every gun' : it.kind === 'melee' ? 'A new look for your knife' : it.kind === 'scene' ? 'A background for your menus' : 'A color for your name, in menus and in matches'));
    const foot = h('div', { class: 'case-foot' }, wear && !dup ? h('button', { class: 'go', 'data-first': true, 'data-k': 'wear', onclick: tap(() => { put(); close(); }) }, wear) : null, again ? h('button', { class: dup ? 'go' : 'plain', 'data-first': dup, 'data-k': 'again', onclick: tap(() => { close(); openSequence(draw, next); }) }, 'Open another ', priceTag()) : null, h('button', { class: 'plain', 'data-k': 'done', 'data-first': !(wear && !dup) && !again, onclick: tap(close) }, 'Done'));
    reel.after(shown); box.querySelector('.case-foot')!.replaceWith(foot); title.textContent = title.dataset.t = dup ? 'Duplicate' : 'New'; (foot.querySelector('[data-first]') as HTMLElement | null)?.focus({ preventScroll: true });
  }
}
/** told when something from a case is put on, so the operator and the online lobby can catch up */
let onWear = () => {}; export const whenWorn = (f: () => void) => { onWear = f; };

/* ---------- the Operator tab: skins and name colour ---------- */
const pick = (k: string, active: boolean, have: boolean, label: string, kids: (HTMLElement | null)[], f: () => void, after: () => void, tier = -1) => h('button', { class: 'look' + (active ? ' on' : '') + (have ? '' : ' locked'), disabled: !have, 'aria-pressed': String(active), 'data-k': k, 'aria-label': label + (have ? '' : ', from GEAR Cases'), style: tier >= 0 ? `--tier:${TIERS[tier].hue}` : '', onclick: tap(() => { f(); saveProfile(); onWear(); after(); }) }, ...kids);
/** a grid that paints itself again when something in it is picked, for use inside a sheet */
const live = (cls: string, kids: (after: () => void) => HTMLElement[], also: () => void) => { const box = h('div', { class: cls }), paint = () => box.replaceChildren(...kids(() => { paint(); also(); })); paint(); return box; };
/** name colours: shown with your name, where you change it */
export const nameColours = (also: () => void) => live('looks names', (after) => { const tint = tintOn(); return [pick('name none', !tint, true, 'Plain', [h('b', {}, 'Aa'), h('span', {}, 'Plain')], () => { profile.tint = ''; }, after), ...NAMES.map(([k, name, , tier]) => { const b = h('b', {}, 'Aa'); paintName(b, k); return pick('name ' + k, tint === k, owns('name:' + k), name, [b, h('span', {}, name)], () => { profile.tint = k; }, after, tier); })]; }, also);
const blade = (k: string) => { const a = h('i', { class: 'art' }); a.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${BLADES[k]}</svg>`; return a; };
/** the knife's looks, in a sheet of their own */
function meleeSheet(draw: () => void) {
  const grid = live('looks', (after) => { const m = meleeOn(); return [pick('melee none', !m, true, 'Knife', [h('i', { class: 'art issue' }, 'Knife'), h('span', {}, 'Knife')], () => { profile.melee = ''; }, after), ...MELEE.map(([k, name, tier]) => pick('melee ' + k, m === k, owns('melee:' + k), name, [blade(k), h('span', {}, name)], () => { profile.melee = k; }, after, tier))]; }, () => {});
  modal('Melee', [h('p', { class: 'help' }, 'Looks only. Every one is the knife underneath.'), grid], draw, { done: 'Done' });
}
export function dressing(op: OperatorId, draw: () => void): HTMLElement[] {
  const on = skinOn(op), melee = meleeOn(), scene = sceneOn(), skins = ITEMS.filter((i) => i.kind === 'skin' && i.op === op), M = MELEE.find(([k]) => k === melee);
  const art = (i: Item) => { const a = h('i', { class: 'art' }); a.innerHTML = bust(op, i.n!); return a; };
  return [h('div', { class: 'panel dress' },
    h('h3', {}, 'Skin', h('small', {}, `${skins.filter((i) => owns(i.id)).length} of ${skins.length} from GEAR Cases`)),
    (() => { const w = skins.find((i) => i.n === on); return w?.about ? h('p', { class: 'help about' }, h('b', {}, w.name + ': '), w.about) : null; })(),
    h('div', { class: 'looks' }, pick('skin 0', !on, true, 'As issued', [h('i', { class: 'art issue' }, 'Issue'), h('span', {}, 'Issue')], () => { profile.skins[op] = 0; }, draw), ...skins.map((i) => pick('skin ' + i.n, on === i.n, owns(i.id), i.name, [art(i), h('span', {}, i.name)], () => { profile.skins[op] = i.n; }, draw, i.tier))),
    h('button', { class: 'melee-row', 'data-k': 'melee', onclick: tap(() => meleeSheet(draw)) }, M ? blade(M[0]) : h('i', { class: 'art issue' }, 'Knife'), h('div', {}, h('small', {}, 'Melee'), h('b', {}, M ? M[1] : 'Knife')), h('em', {}, 'Change')),
    h('h3', {}, 'Background', h('small', {}, 'Behind you in the menus')),
    h('div', { class: 'looks' }, pick('scene none', !scene, true, 'Rooftop', [h('i', { class: 'art issue' }, 'Rooftop'), h('span', {}, 'Rooftop')], () => { profile.scene = ''; }, draw), ...SCENES.map(([k, name, tier]) => pick('scene ' + k, scene === k, owns('scene:' + k), name, [h('i', { class: 'art', style: `background:url(${PICS[k]}) center / cover` }), h('span', {}, name)], () => { profile.scene = k; }, draw, tier))))];
}
