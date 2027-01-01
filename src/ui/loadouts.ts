// The loadout editor. A short list of six slots, and the choices for whichever one is open. The Loadouts tab, the lobby and the pause screen all use it.
import { h } from './dom';
import { TOUCH } from '../client/input';
import { narrow, svg, tabs, tap } from './parts';
import * as career from './career';
import { augIcon, equipIcon, gearIcon, partIcon, streakIcon } from './icons';
import { MOST, SHUTS, SLOTS, cleanParts, partOf, partsFor, withParts, type Part, type PartId, type Slot as Place } from '../sim/parts';
import { gunSlot } from '../art/gunpic';
import { AUGMENTS, EQUIPMENT, GEARS, PICKABLE, PLACES, TOP, augOf, cleanAugs, equipOf, gearOf, streakOf, threeOf, type AugmentId, type Gear, type GearId, type Place as Site, type StreakId } from '../sim/kit';
import { KINDS, PRIMARIES, SECONDARIES, WEAPONS, withCamo, type Category, type Weapon } from '../sim/weapons';
import { gunKills, ownsPart, partAt } from '../sim/levels';
import { progress } from '../client/progress';
import { CUSTOM, READY, active, cleanName, gunOf, profile, saveProfile, worn, type Loadout } from '../client/profile';

export type Slot = 'primary' | 'secondary' | 'gear' | 'equipment' | 'augments' | 'ready';
/** which slot is open. Null shows the list alone */
interface At { slot: Slot | null; paint: 'gun' | 'parts' | 'camo'; /** the slot just closed, to put the focus back on */ left: string; /** the kind of gun being looked through, if it isn't the one carried */ kind: Category | null; /** the place on the gun that is open, and the attachment last pressed */ place: Place; look: PartId | null; /** waiting for one of the three to come off */ extra: PartId | null; /** the place on the operator that is open. Null on a phone shows the whole operator first */ site: Site | null }
export const at: At = { slot: null, paint: 'gun', left: '', kind: null, place: 'sight', look: null, extra: null, site: null };
const fresh = () => { at.paint = 'gun'; at.kind = at.look = at.extra = null; at.place = 'sight'; at.site = null; picks = null; seen = ''; career.forgetAsk(); };
export const shut = () => { at.left = at.slot ? (at.slot === 'ready' ? 'ready' : 'slot ' + at.slot) : ''; at.slot = null; fresh(); };
/** B or Esc inside the editor: one step at a time. False once there is nothing left to step out of */
export const stepOut = () => { if (at.extra) { at.extra = null; return true; } if (!at.slot) return false; if (at.site && narrow()) { seen = 'site ' + at.site; at.site = null; return true; } shut(); return true; };
/** the three being picked, oldest first. Only a full three is ever saved */
let picks: { ids: StreakId[]; last: StreakId } | null = null, /** where the focus belongs once an implant is in or out */ seen = '';

/** the gun whose outline stands for its kind */
const FACE: Record<Category, string> = { 'Assault rifle': 'm4', SMG: 'fpsmc', LMG: 'mp60', Shotgun: 'quad', Sniper: 'kar98', Launcher: 'bucker', Pistol: 'pistol' };
/** one plain sentence for each gun */
const SAYS: Record<string, string> = {
  amx27: 'Steady and simple. Easy to handle.', m4: 'Fires fast and kicks little.', warmonger: 'Hits hard and kicks hard.', ripper: 'Fires extremely fast, and silenced.', fpsmc: 'Punchy, with good reach.', famas: 'Full auto and very fast. Best at short range.', an94: 'The first two rounds land as one.', intermission: 'One hit kills. Fast, and it kicks.', ruin: 'Sixty rounds, and light enough to move with.', mp60: 'A hundred rounds. Slow to raise and slow to reload.',
  '769': 'Two barrels. Devastating up close.', quad: 'Four shots before you have to reload.', snpr67: 'Reaches right across the map.', kar98: 'Bolt-action. Quick to aim, one hit kills.', bucker: 'Bouncing explosives, six at a time.', pistol: 'Quick to draw and easy to aim.', strgr: 'Tiny, light and very fast. Best up close.',
  hammer50: 'Semi-auto .50. One hit kills, and every shot throws your aim.', squeaker: 'Very fast and very accurate, with barely any kick.', arma22: 'Hold the trigger: two shells at a time, over and over.',
  tally: 'Three rounds a pull. All three will drop someone.', corkscrew: 'Sixty-four rounds, steady, and good well past a room’s length.', slowburn: 'Fires faster the longer you hold the trigger.', landlord: 'Pump-action, with long reach. Loads one shell at a time.', opinion: 'Two hits to kill, and the second comes quickly.', eviction: 'One rocket. Flies straight and goes off on contact.', lastword: 'A heavy revolver. Five rounds, two hits.',
};
type Bar = [string, (w: Weapon) => number]; const hit = (w: Weapon) => (w.blast ? w.blast.damage : w.damage * (w.pellets ?? 1)), few = (v: number) => Math.max(0.04, Math.min(1, v));
const RANGE: Bar = ['Range', (w) => (w.blast ? 0.4 : w.range / 60)], CONTROL: Bar = ['Control', (w) => 1 - Math.sqrt(w.recoil[0][0] / 0.075)], MOBILITY: Bar = ['Mobility', (w) => (w.moveScale - 0.8) / 0.32];
/** what tells guns apart, and what attachments change. Longer is always better */
const GUN: Bar[] = [['Damage', (w) => Math.sqrt(hit(w) / 190)], ['Fire rate', (w) => Math.sqrt(0.058 / w.interval)], RANGE, CONTROL, MOBILITY];
const FITTED: Bar[] = [RANGE, CONTROL, ['Aim speed', (w) => 1.12 - w.aimTime / 0.45], ['Hip fire', (w) => 1 - Math.sqrt(w.hipSpread / 0.13)], ['Rounds', (w) => Math.sqrt(w.magazine / 145)], ['Reload', (w) => 1.1 - w.reload / 5.9], MOBILITY];
/** bars that can show a change: a striped green end and an up arrow for a gain, a hollow red end and a down arrow for a loss */
function facts(bars: Bar[]) {
  const rows = bars.map(([label]) => { const i = h('i'), e = h('em', {}); return { box: h('div', { class: 'bar' }, h('span', {}, label), i, e), i, e }; }), box = h('div', { class: 'facts' }, ...rows.map((r) => r.box));
  const show = (was: Weapon, now = was) => rows.forEach(({ box, i, e }, n) => { const f = bars[n][1], a = few(f(was)), b = few(f(now)), up = b > a + 0.004, down = b < a - 0.004; i.style.cssText = `--v:${(Math.min(a, b) * 100).toFixed(1)}%;--to:${(Math.max(a, b) * 100).toFixed(1)}%`; box.className = 'bar' + (up ? ' up' : down ? ' down' : ''); e.textContent = up ? '\u25b2' : down ? '\u25bc' : ''; e.setAttribute('aria-label', up ? 'better' : down ? 'worse' : ''); });
  return { box, show };
}
/** show something while a mouse, or the focus, is on it */
const looking = (b: HTMLElement, on: () => void, off: () => void) => { if (!TOUCH) for (const e of ['pointerenter', 'focus']) b.addEventListener(e, on); if (!TOUCH) for (const e of ['pointerleave', 'blur']) b.addEventListener(e, off); return b; };
const partsOf = (L: Loadout, k: 'primary' | 'secondary') => cleanParts(gunOf(L, k), worn(L, k));
/** what is attached to a loadout's guns, as small pictures */
export const mini = (L: Loadout, k: 'primary' | 'secondary') => { const on = partsOf(L, k); return on.length ? h('div', { class: 'mini', role: 'img', 'aria-label': 'With ' + on.map((id) => partOf(id)!.name).join(', ') }, ...on.map((id) => svg(partIcon(id)))) : null; };
/** the three a few years ahead of everything else */
const AHEAD: PartId[] = ['lens', 'gyro', 'feed'];
/** top to bottom, the way they sit on the operator */
const SITES: Site[] = ['Head', 'Body', 'Hands'], KNOW = Object.fromEntries(PLACES) as Record<Site, string>, fitted = (L: Loadout, s: Site) => augOf(L.augments[PLACES.findIndex(([p]) => p === s)] ?? '');
const refit = (L: Loadout, s: Site, id: AugmentId | null) => { const now = cleanAugs(L.augments); now[PLACES.findIndex(([p]) => p === s)] = id; L.augments = now; };
/** the operator as a drawing: hood, visor, plates, gloves. Each place lights up when something is in it */
const BODY = `<path class="far" d="M58 196h64l8 104h-34l-6-78-6 78H50z"/><path class="far" d="M57 92L38 101c-7 4-10 10-11 18L16 184l-4 44c-1 12 15 14 18 2l7-40 16-56zM123 92l19 9c7 4 10 10 11 18l11 65 4 44c1 12-15 14-18 2l-7-40-16-56z"/><path class="far" d="M66 88l-10 5-4 42 6 64h64l6-64-4-42-10-5-10-10H76z"/><path class="near" d="M66 100l12-6c7 6 17 6 24 0l12 6 5 30-5 34H66l-5-34zM60 176h16v20H60zM82 176h16v20H82zM104 176h16v20h-16z"/><path class="near" d="M39 102l17-7 2 22-24 8c0-10 1-19 5-23zM141 102l-17-7-2 22 24 8c0-10-1-19-5-23zM24 148l18 4-5 30-19-3zM156 148l-18 4 5 30 19-3zM13 208l20 3-2 18c-3 13-20 12-20-2zM167 208l-20 3 2 18c3 13 20 12 20-2z"/><path class="near" d="M62 88C52 40 66 14 90 12c24 2 38 28 28 76-8 7-14 10-28 10s-20-3-28-10z"/><path class="far" d="M69 78c-6-32 4-48 21-49 17 1 27 17 21 49-6 7-12 10-21 10s-15-3-21-10z"/><path class="glass" d="M69 46c12-4 30-4 42 0l1 14c-12 5-32 5-44 0z"/><path class="near" d="M80 72h20l-3 9H83z"/>`;
function figure(L: Loadout) {
  const spots: [Site, number, number][] = [['Head', 90, 53], ['Body', 90, 130], ['Hands', 157, 222]], box = svg(`<svg aria-hidden="true"><g class="him">${BODY}</g>${spots.map(([s]) => `<g class="${fitted(L, s) ? 'in' : ''}"><path/><circle r="8"/><circle class="dot" r="3.5"/></g>`).join('')}</svg>`, 'body-map'), [him, ...marks] = [...box.querySelectorAll('g')];
  // the lines meet the middle of each slot, whatever shape the screen is
  new ResizeObserver(() => { const w = box.clientWidth, t = box.clientHeight, k = Math.min((w - 14) / 166, t / 300), top = (t - k * 300) / 2; him.setAttribute('transform', `translate(${-7 * k} ${top}) scale(${k})`); marks.forEach((g, n) => { const [, x, y] = spots[n], a = (x - 7) * k, b = top + y * k, to = (t * (2 * n + 1)) / 6; g.querySelector('path')!.setAttribute('d', `M${a} ${b}${n === 1 ? '' : `L${w - 12} ${b}`}L${w - 12} ${n === 1 ? b : to}V${to}H${w}`); g.querySelectorAll('circle').forEach((c) => { c.setAttribute('cx', String(a)); c.setAttribute('cy', String(b)); }); }); }).observe(box);
  return box;
}
/** the same three places, marked on the operator standing behind the menu */
export const pins = (changed: () => void) => h('div', { class: 'pins' }, svg(`<svg viewBox="0 0 100 100" aria-hidden="true">${SITES.map((s) => `<path class="${s}${at.site === s ? ' on' : ''}" d="${{ Head: 'M50 8L66 5H72', Body: 'M50 30L34 27H28', Hands: 'M58 40L66 44H72' }[s]}"/>`).join('')}</svg>`, 'wires'), ...SITES.map((s) => { const a = fitted(active(), s); return h('button', { class: `pin ${s}${at.site === s ? ' on' : ''}${a ? ' in' : ''}`, tabIndex: -1, 'aria-label': `${s}: ${a?.name ?? 'empty'}`, onpointerdown: (e: Event) => e.stopPropagation(), onclick: tap(() => { at.site = s; seen = 'site ' + s; changed(); }) }, a ? svg(augIcon(a.id)) : h('i', { class: 'plus' }), h('span', {}, s)); }));
/** the movement that sets each piece of GEAR off */
const SET: Record<GearId, string> = {
  boots: 'You press the button on your boot.', stim: 'You rip the knob off your ankle.', stick: 'You shrug off your jacket.', knees: 'You slap both knees.', magnet: 'You raise your fist while it charges.', kickback: 'You pull your gloves tight.', snapback: 'You punch your belt buckle.',
  sleeve: 'You punch your own forearm.', double: 'You tap your collar.', hood: 'You pull the hood up.', ear: 'You slam your palm on the floor.', foam: 'You throw the canister.', arm: 'It unfolds over your shoulder.', winch: 'You lock the winch on your forearm and run the drum up.', plate: 'You crack your knuckles and swipe the floor forward.', specs: 'You put the glasses on.',
};
/** `list`: which loadout, and its six slots. `pane`: the choices for the open slot */
export function editor(changed: () => void): { list: HTMLElement; pane: HTMLElement | null } {
  const custom = profile.active < CUSTOM, L = active(), slot = at.slot, keep = () => { saveProfile(); changed(); };
  const pick = (i: number) => { profile.active = i; if (i < CUSTOM && slot === 'ready') at.slot = null; career.forgetAsk(); keep(); };
  const open = (k: Slot) => tap(() => { at.slot = k; fresh(); changed(); });
  const worn = SITES.map((s) => [s, fitted(L, s)] as const);

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Loadout' }, ...profile.loadouts.map((l, i) => h('button', { class: profile.active === i ? 'on' : '', 'data-k': 'chip' + i, 'aria-pressed': String(profile.active === i), 'aria-label': l.name, onclick: tap(() => pick(i)) }, String(i + 1))), h('button', { class: 'wide' + (custom ? '' : ' on') + (slot === 'ready' ? ' open' : ''), 'data-k': 'ready', onclick: open('ready') }, 'Ready-made'));
  const name = h('div', { class: 'using' }, custom ? h('input', { type: 'text', class: 'rename', maxLength: 16, value: L.name, 'aria-label': 'Loadout name. Type to change it', title: 'Rename', 'data-k': 'rename', spellcheck: false, onchange: (e: Event) => { L.name = cleanName((e.target as HTMLInputElement).value, `Loadout ${profile.active + 1}`, 16); keep(); } }) : h('b', { class: 'rename' }, L.name), h('span', {}, 'In use'));
  const tile = (k: Slot, label: string, value: string | HTMLElement, art: HTMLElement | null, cls = '') => h('button', { class: `kitrow ${cls}${slot === k ? ' on' : ''}`, 'data-first': !slot && k === 'primary', 'data-k': 'slot ' + k, 'aria-pressed': String(slot === k), onclick: open(k) }, h('div', {}, h('small', {}, label), typeof value === 'string' ? h('span', {}, value) : value), art);
  const armed = (k: 'primary' | 'secondary') => h('div', { class: 'armed' }, h('span', {}, gunOf(L, k).name), mini(L, k));
  const thumb = (k: 'primary' | 'secondary') => { const g = gunOf(L, k); return gunSlot(g.id, g.camo, g.parts); };
  const list = h('div', { class: 'build' }, h('div', { class: 'which' }, chips, name), h('div', { class: 'kitlist' },
    tile('primary', 'Primary', armed('primary'), thumb('primary'), 'gunny'), tile('secondary', 'Secondary', armed('secondary'), thumb('secondary'), 'gunny'),
    tile('gear', 'GEAR', gearOf(L.gear).name, svg(gearIcon(L.gear))), tile('equipment', 'Equipment', equipOf(L.equipment).name, svg(equipIcon(L.equipment))),
    tile('augments', 'Augments', h('div', { class: 'worn' }, ...worn.map(([p, a]) => h('span', { class: a ? '' : 'nil' }, a ? svg(augIcon(a.id)) : h('i', { class: 'none' }), h('b', {}, a?.name ?? 'Add ' + p.toLowerCase())))), null, 'long augs')));
  if (!slot) return { list, pane: null };

  const opt = (key: string, label: string, on: boolean, f: () => void, art: HTMLElement | null = null, note = '') => h('button', { class: 'opt' + (on ? ' on' : ''), disabled: !custom && !on, 'data-first': on, 'data-k': key, 'aria-pressed': String(on), onclick: tap(() => { if (custom) f(); }) }, art, h('span', {}, label), note ? h('small', {}, note) : null);
  /** top: what is chosen, and what it does. Under it: the choices */
  const pane = (title: string, top: (HTMLElement | null)[], ...choices: (HTMLElement | null)[]) => h('div', { class: 'pane of-' + slot },
    h('div', { class: 'pane-top' }, h('div', { class: 'pane-head' }, h('button', { class: 'back', 'data-k': 'shut', onclick: tap(() => { stepOut(); changed(); }) }, narrow() ? 'Back' : 'Close'), h('h2', {}, title)), ...top, custom || slot === 'ready' ? null : h('p', { class: 'help' }, 'Ready-made loadouts can’t be changed. Pick 1 to 5 to build your own.')),
    h('div', { class: 'pane-pick' }, ...choices), h('div', { class: 'pane-foot' }, h('button', { class: 'go', 'data-k': 'pane done', onclick: tap(() => { stepOut(); changed(); }) }, 'Done')));
  const says = (b: string, text: string) => h('p', { class: 'say' }, h('b', {}, b), ' ', text);

  if (slot === 'primary' || slot === 'secondary') {
    const all = slot === 'primary' ? PRIMARIES : SECONDARIES, w = gunOf(L, slot), one = slot === 'primary', c = one ? 'camo1' : 'camo2', on = partsOf(L, slot), show = all.length < 2 && at.paint === 'gun' ? 'parts' : at.paint;
    const bare = withCamo(all.find((g) => g.id === w.id)!, w.camo), fit = (ids: PartId[]) => { L[one ? 'parts1' : 'parts2'] = cleanParts(bare, ids); at.extra = null; keep(); }, bars = facts(show === 'parts' ? FITTED : GUN), rest = () => bars.show(w);
    const step = tabs<'gun' | 'parts' | 'camo'>([...(all.length > 1 ? [['gun', 'Guns'] as ['gun', string]] : []), ['parts', on.length ? `Attachments, ${on.length} of ${MOST}` : 'Attachments'], ['camo', 'Camos']], show, (v) => { at.paint = v; at.extra = at.look = null; career.forgetAsk(); changed(); }), peek = h('div', { class: 'peek' }, gunSlot(w.id, career.wishing(w).camo, w.parts, true));
    const made = (...kids: (HTMLElement | null)[]) => { const p = pane(w.name, [peek, bars.box], step, ...kids); p.classList.add('gunpane', 'on-' + show); if (show === 'parts' && custom && on.length && !at.extra) p.querySelector('.pane-head h2')!.after(h('button', { class: 'plain bare', 'data-k': 'bare', onclick: tap(() => { at.look = null; fit([]); }) }, 'Take all off')); return { list, pane: p }; }; rest();
    if (show === 'camo') return made(...career.camos(w.id, w.camo, custom, (x) => { L[c] = x; keep(); }, changed, tap));
    if (show === 'gun') {
      const kind = at.kind ?? w.category, at2 = KINDS.find(([k]) => k === kind)!, guns = one ? all.filter((g) => g.category === kind) : all;
      return made(...(!one ? [says('Your second gun.', 'It comes out when you swap.')] : [h('div', { class: 'turns kinds', role: 'group', 'aria-label': 'Kind of gun' }, ...KINDS.map(([k, name]) => h('button', { class: 'opt' + (k === kind ? ' on' : ''), 'data-k': 'kind ' + k, 'aria-pressed': String(k === kind), onclick: tap(() => { at.kind = k; changed(); }) }, h('i', { class: 'kind' }, gunSlot(FACE[k], WEAPONS[FACE[k]].camo)), h('span', {}, name)))),
        h('p', { class: 'kindly' }, h('b', {}, at2[2] + '.'), TOUCH ? null : h('small', {}, 'Q and E, or LB and RB'))]),
        h('div', { class: 'guns n' + guns.length }, ...guns.map((g, i) => { const mine = g.id === w.id, b = opt('gun ' + g.id, g.name, mine, () => { if (mine) return; L[slot] = g.id; L[c] = undefined; L[one ? 'parts1' : 'parts2'] = cleanParts(g, on); keep(); }, gunSlot(g.id, mine ? w.camo : g.camo, mine ? w.parts : [], true), SAYS[g.id] ?? ''); if (one && !i && kind !== w.category) b.setAttribute('data-first', ''); return looking(b, () => { if (!mine) bars.show(w, withParts(g, cleanParts(g, on))); }, rest); })));
    }
    /* attachments: four places on the gun, and what fits the one that is open */
    const fits = partsFor(bare), places = SLOTS.filter(([s]) => fits.some((p) => p.slot === s)), place = places.some(([s]) => s === at.place) ? at.place : places[0][0], here = (s: Place) => on.map((id) => partOf(id)!).find((p) => p.slot === s), /* everything that can stay on beside this one. Dual wield and a sight push each other off */ beside = (p: Part) => on.filter((id) => partOf(id)!.slot !== p.slot && SHUTS[p.id] !== partOf(id)!.slot && SHUTS[id] !== p.slot), full = (p: Part) => beside(p).length >= MOST;
    const without = (id: PartId) => on.filter((x) => x !== id), look = (p: Part) => { if (on.includes(p.id)) bars.show(withParts(bare, without(p.id)), w); else if (full(p)) bars.show(bare, withParts(bare, [p.id])); else bars.show(w, withParts(bare, [...beside(p), p.id])); };
    const mine = (p: Part) => !custom || ownsPart(progress(), bare.id, p.id), press = (p: Part) => { at.look = p.id; if (!mine(p)) { at.extra = null; changed(); return; } if (on.includes(p.id)) fit(without(p.id)); else if (full(p)) { at.extra = p.id; changed(); } else fit([...beside(p), p.id]); };
    const steady = () => { const p = at.look && partOf(at.look); if (p && fits.includes(p) && (on.includes(p.id) || at.extra === p.id || !mine(p))) look(p); else rest(); }; steady();
    const spots = h('div', { class: 'turns places', role: 'group', 'aria-label': 'Places on the gun' }, ...places.map(([s, name]) => { const p = here(s); return h('button', { class: 'opt' + (s === place ? ' on' : '') + (p ? ' has' : ''), 'data-k': 'place ' + s, 'data-first': s === place && !at.extra, 'aria-pressed': String(s === place), onclick: tap(() => { at.place = s; at.extra = at.look = null; changed(); }) }, p ? svg(partIcon(p.id)) : h('i', { class: 'none' }), h('small', {}, name), h('span', {}, p?.name ?? 'Empty')); }));
    const extra = at.extra && partOf(at.extra);
    if (extra) return made(spots, h('div', { class: 'swap', role: 'alert' }, h('p', {}, h('b', {}, 'Three is the most a gun can carry.'), ` Take one off to make room for the ${extra.name}.`), ...on.map((id, i) => h('button', { class: 'plain', 'data-k': 'off ' + id, 'data-first': !i, onclick: tap(() => { at.look = extra.id; fit([...beside(extra).filter((x) => x !== id), extra.id]); }) }, svg(partIcon(id)), h('span', {}, `Take off ${partOf(id)!.name}`))), h('button', { class: 'plain quiet', 'data-k': 'as is', onclick: tap(() => { at.extra = at.look = null; changed(); }) }, 'Leave it as it is')));
    const pair = on.find((id) => SHUTS[id] === place), sight = here('sight'), note = pair ? [`No sight fits with ${partOf(pair)!.name} on.`, 'You hold a gun in each hand and never look down either. Pick a sight and you go back to one gun.'] : place === 'tech' && sight && fits.some((p) => SHUTS[p.id]) ? ['Dual wield has no sight.', `Put it on and your ${sight.name} comes off.`] : null;
    return made(spots, note && says(note[0], note[1]), h('div', { class: 'opts parts' }, ...fits.filter((p) => p.slot === place).map((p) => { const b = opt('part ' + p.id, p.name, on.includes(p.id), () => press(p), svg(partIcon(p.id))); b.removeAttribute('data-first'); b.append(h('div', {}, h('small', {}, p.about), ' ', h('small', { class: p.cost ? 'cost' : '' }, p.cost ? h('b', {}, 'But: ') : null, p.cost || 'No downside.')), h('em', {}, on.includes(p.id) ? 'On' : '')); if (AHEAD.includes(p.id)) b.classList.add('ahead'); if (!mine(p)) { const need = partAt(bare.id, p.id), k = Math.min(need, gunKills(progress(), bare.id)); b.classList.add('locked'); b.setAttribute('aria-label', `${p.name}, locked. ${k} of ${need} kills with the ${bare.name}`); b.style.setProperty('--k', String(k / need)); b.querySelector('em')!.replaceChildren(h('b', {}, `${k} / ${need}`), h('small', {}, 'kills')); } return looking(b, () => look(p), steady); })));
  }
  if (slot === 'gear') {
    // thirteen at once, and one place that says everything about the one being looked at
    const about = h('div', { class: 'gear-says' }), tell = (g: Gear) => about.replaceChildren(svg(gearIcon(g.id)), h('div', {}, h('b', {}, g.name), h('small', {}, `${g.time} seconds, once per life`)), h('p', {}, g.about), h('p', { class: 'how' }, h('b', {}, 'To start it: '), SET[g.id])), mine = gearOf(L.gear); tell(mine);
    return { list, pane: pane('GEAR', [about], h('div', { class: 'opts gears' }, ...GEARS.map((g) => looking(opt(g.id, g.name, g.id === L.gear, () => { L.gear = g.id; keep(); }, svg(gearIcon(g.id)), `${g.time}s`), () => tell(g), () => tell(mine))))) };
  }
  if (slot === 'equipment') return { list, pane: pane('Equipment', [says(equipOf(L.equipment).name, equipOf(L.equipment).about)], h('div', { class: 'opts' }, ...EQUIPMENT.map((e) => opt(e.id, e.name, e.id === L.equipment, () => { L.equipment = e.id; keep(); }, svg(equipIcon(e.id)))))) };
  if (slot === 'augments') {
    // a phone shows the operator first, then the six for one place. A big screen has room for both
    const small = narrow(), site = at.site ?? (small ? null : at.site = worn.find(([, a]) => !a)?.[0] ?? 'Head'), go = (p: Site) => tap(() => { at.site = p; seen = ''; changed(); });
    const put = (p: Site, id: AugmentId | null) => { if (!custom) return; refit(L, p, id); seen = small ? 'site ' + p : id ?? seen; if (small) at.site = null; keep(); }, first = (e: HTMLElement, on: boolean) => { e.toggleAttribute('data-first', on); return e; };
    if (!site) {
      const next = seen.startsWith('site ') ? seen.slice(5) : worn.find(([, a]) => !a)?.[0] ?? 'Head', p = pane('Augments', [], h('div', { class: 'fitting' }, figure(L), ...worn.map(([p, a]) => h('div', { class: 'site' + (a ? ' in' : '') },
        first(h('button', { class: 'opt', 'data-k': 'site ' + p, disabled: !custom && !a, onclick: go(p) }, a ? svg(augIcon(a.id)) : h('i', { class: 'plus' }), h('div', {}, h('small', {}, p), h('b', {}, a?.name ?? 'Empty'), h('span', {}, a?.about ?? KNOW[p] + '. Press to choose.'))), p === next),
        a && custom ? h('button', { class: 'plain out', 'data-k': 'out ' + p, 'aria-label': `Take out ${a.name}`, onclick: tap(() => put(p, null)) }, 'Take out') : null))));
      p.classList.add('fit-all'); return { list, pane: p };
    }
    const spots = h('div', { class: 'turns places sites', role: 'group', 'aria-label': 'Places on your operator' }, ...worn.map(([p, a]) => first(h('button', { class: 'opt' + (p === site ? ' on' : '') + (a ? ' has' : ''), 'data-k': 'site ' + p, 'aria-pressed': String(p === site), onclick: go(p) }, a ? svg(augIcon(a.id)) : h('i', { class: 'none' }), h('small', {}, p), h('span', {}, a?.name ?? 'Empty')), p === site)));
    const mine = fitted(L, site), six = h('div', { class: 'opts parts six' }, ...AUGMENTS.filter((x) => x.group === site).map((x) => { const on = mine === x, b = opt(x.id, x.name, on, () => put(site, on ? null : x.id), svg(augIcon(x.id))); b.removeAttribute('data-first'); b.append(h('div', {}, h('small', {}, x.about))); if (on && custom) b.append(h('em', {}, 'Take out')); return b; }));
    const p = pane(small ? site : 'Augments', [], spots, h('p', { class: 'kindly' }, h('b', {}, KNOW[site] + '.'), TOUCH ? null : h('small', {}, 'Q and E, or LB and RB')), six); p.classList.add('fit-one');
    return { list, pane: p };
  }
  return { list, pane: pane('Ready-made', [says('Pick one and play.', 'Your own five stay as they are.')], h('div', { class: 'opts pair' }, ...READY.map((l, i) => { const b = opt('made' + i, l.name, profile.active === CUSTOM + i, () => {}, gunSlot(gunOf(l, 'primary').id, gunOf(l, 'primary').camo, l.parts1), `${gunOf(l, 'primary').name}, ${gearOf(l.gear).name}`); b.disabled = false; b.onclick = tap(() => pick(CUSTOM + i)); return b; }))) };
}
/** where the focus belongs after a change: on the slot just closed, or wherever it was */
export const landing = (was: string) => { const to = at.left || was; at.left = ''; return to; };
/** the Killstreaks tab: one set of three for every loadout, no two at the same number of kills. Pressing one you have takes it out; one at a kill count you already have swaps with it; otherwise a fourth pushes out the one picked longest ago */
export function streakPage(changed: () => void): { left: HTMLElement[]; right: HTMLElement[] } {
  const chosen = picks?.ids ?? profile.streaks, kills = (id: StreakId) => streakOf(id).kills, short = chosen.length < 3, last = streakOf(picks?.last ?? chosen[chosen.length - 1] ?? 'signal');
  const flip = (id: StreakId) => { const rest = chosen.filter((x) => x !== id && kills(x) !== kills(id)), ids = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...rest.slice(-2), id]; picks = ids.length === 3 ? null : { ids, last: id }; if (ids.length === 3) { profile.streaks = threeOf(ids); picks = { ids: profile.streaks, last: id }; } saveProfile(); changed(); };
  const row = (id: StreakId | undefined, n: number) => { const s = id ? streakOf(id) : null; return h('div', { class: 'kitrow' + (s ? '' : ' nil') }, h('div', {}, h('small', {}, s ? `${s.kills} kills` : `Pick ${3 - n} more`), h('span', {}, s?.name ?? 'Empty')), s ? svg(streakIcon(s.id)) : null); };
  const left = [h('div', { class: 'streakset' }, h('h2', {}, short ? `Killstreaks: pick ${3 - chosen.length} more` : 'Killstreaks'), h('p', { class: 'help' }, 'The same three go with every loadout, each at a different number of kills.'), h('div', { class: 'kitlist' }, ...[0, 1, 2].map((i) => row(chosen[i], i)), h('div', { class: 'kitrow top' }, h('div', {}, h('small', {}, `${TOP.kills} kills, everyone`), h('span', {}, TOP.name)), svg(streakIcon(TOP.id)))))];
  const right = [h('div', { class: 'streakpick' }, h('p', { class: 'say' }, h('b', {}, `${last.name}, ${last.kills} kills.`), ' ', last.about), h('div', { class: 'opts streaks' }, ...PICKABLE.map((s) => { const on = chosen.includes(s.id), clash = chosen.find((x) => x !== s.id && kills(x) === s.kills), b = h('button', { class: 'opt' + (on ? ' on' : ''), 'data-k': s.id, 'data-first': on && s.id === chosen[0], 'aria-pressed': String(on), 'aria-label': `${s.name}, ${s.kills} kills${clash ? `. Swaps out ${streakOf(clash).name}` : ''}`, onclick: tap(() => flip(s.id)) }, svg(streakIcon(s.id)), h('span', {}, s.name), h('small', {}, String(s.kills))); return b; })),
    h('p', { class: 'help' }, `The number is how many kills in one life it takes. Streak kills don't count. ${TOP.name} is everyone's at ${TOP.kills}, on its own button.`))];
  return { left, right };
}
