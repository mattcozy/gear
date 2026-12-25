// The loadout editor. A short list of six slots, and the choices for whichever one is open. The Loadouts tab, the lobby and the pause screen all use it.
import { h } from './dom';
import { narrow, svg, tabs, tap } from './parts';
import * as career from './career';
import { equipIcon, gearIcon, streakIcon } from './icons';
import { gunSlot } from '../art/gunpic';
import { AUGMENTS, EQUIPMENT, GEARS, STREAKS, equipOf, gearOf, streakOf, threeOf, type AugmentId, type StreakId } from '../sim/kit';
import { PRIMARIES, SECONDARIES, camoName, type Category, type Weapon } from '../sim/weapons';
import { CUSTOM, READY, active, cleanName, gunOf, profile, saveProfile, type Loadout } from '../client/profile';

export type Slot = 'primary' | 'secondary' | 'gear' | 'equipment' | 'augments' | 'streaks' | 'ready';
/** which slot is open. Null shows the list alone */
export const at: { slot: Slot | null; paint: 'gun' | 'camo'; /** the slot just closed, to put the focus back on */ left: string } = { slot: null, paint: 'gun', left: '' };
export const shut = () => { at.left = at.slot ? (at.slot === 'ready' ? 'ready' : 'slot ' + at.slot) : ''; at.slot = null; at.paint = 'gun'; picks = null; seen = ''; career.forgetAsk(); };
/** the three being picked, oldest first. Only a full three is ever saved */
let picks: { of: Loadout; ids: StreakId[]; last: StreakId } | null = null, /** the last augment pressed, and the order they went on */ seen = '';

const SUITS: Record<Category, string> = { 'Assault rifle': 'Steady at any distance.', SMG: 'Quick and light. Best up close.', LMG: 'A big magazine, but slow to carry.', Shotgun: 'Hits hardest up close.', Sniper: 'Hits hard from far away.', Launcher: 'Fires explosives.', Pistol: 'For when your main gun runs dry.' };
function facts(w: Weapon) {
  const bar = (label: string, v: number) => h('div', { class: 'bar' }, h('span', {}, label), h('i', { style: `--v:${Math.round(Math.max(0.05, Math.min(1, v)) * 100)}%` }));
  const hit = w.blast ? w.blast.damage : w.damage * (w.pellets ?? 1); return h('div', { class: 'facts' }, bar('Damage', Math.sqrt(hit / 190)), bar('Fire rate', Math.sqrt(0.058 / w.interval)), bar('Range', w.blast ? 0.4 : w.range / 60), bar('Control', 1 - Math.sqrt(w.recoil[0][0] / 0.075)), bar('Mobility', (w.moveScale - 0.88) / 0.23));
}
/** `list`: which loadout, and its six slots. `pane`: the choices for the open slot */
export function editor(changed: () => void): { list: HTMLElement; pane: HTMLElement | null } {
  const custom = profile.active < CUSTOM, L = active(), slot = at.slot, keep = () => { saveProfile(); changed(); };
  const pick = (i: number) => { profile.active = i; if (i < CUSTOM && slot === 'ready') at.slot = null; career.forgetAsk(); keep(); };
  const open = (k: Slot) => tap(() => { at.slot = k; at.paint = 'gun'; picks = null; seen = ''; career.forgetAsk(); changed(); });
  if (picks?.of !== L || slot !== 'streaks') picks = null; const chosen = picks?.ids ?? L.streaks, augs = L.augments.filter((x): x is AugmentId => !!x);

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Loadout' }, ...profile.loadouts.map((l, i) => h('button', { class: profile.active === i ? 'on' : '', 'data-k': 'chip' + i, 'aria-pressed': String(profile.active === i), 'aria-label': l.name, onclick: tap(() => pick(i)) }, String(i + 1))), h('button', { class: 'wide' + (custom ? '' : ' on') + (slot === 'ready' ? ' open' : ''), 'data-k': 'ready', onclick: open('ready') }, 'Ready-made'));
  const name = h('div', { class: 'using' }, custom ? h('input', { type: 'text', class: 'rename', maxLength: 16, value: L.name, 'aria-label': 'Loadout name. Type to change it', title: 'Rename', 'data-k': 'rename', spellcheck: false, onchange: (e: Event) => { L.name = cleanName((e.target as HTMLInputElement).value, `Loadout ${profile.active + 1}`, 16); keep(); } }) : h('b', { class: 'rename' }, L.name), h('span', {}, 'In use'));
  const tile = (k: Slot, label: string, value: string | HTMLElement, art: HTMLElement | null, cls = '') => h('button', { class: `kitrow ${cls}${slot === k ? ' on' : ''}`, 'data-first': !slot && k === 'primary', 'data-k': 'slot ' + k, 'aria-pressed': String(slot === k), onclick: open(k) }, h('div', {}, h('small', {}, label), typeof value === 'string' ? h('span', {}, value) : value), art);
  const thumb = (k: 'primary' | 'secondary') => { const g = gunOf(L, k); return gunSlot(g.id, g.camo); }, order = STREAKS.filter((s) => chosen.includes(s.id));
  const list = h('div', { class: 'build' }, h('div', { class: 'which' }, chips, name), h('div', { class: 'kitlist' },
    tile('primary', 'Primary', gunOf(L, 'primary').name, thumb('primary'), 'gunny'), tile('secondary', 'Secondary', gunOf(L, 'secondary').name, thumb('secondary'), 'gunny'),
    tile('gear', 'GEAR', gearOf(L.gear).name, svg(gearIcon(L.gear))), tile('equipment', 'Equipment', equipOf(L.equipment).name, svg(equipIcon(L.equipment))),
    tile('augments', 'Augments', augs.length ? augs.map((a) => AUGMENTS.find((x) => x.id === a)!.name).join(', ') : 'None yet. Pick up to 3', null, 'long'), tile('streaks', 'Killstreaks', order.map((s) => s.name).join(', ') + (order.length < 3 ? ', pick more' : ''), h('div', { class: 'trio' }, ...order.map((s) => svg(streakIcon(s.id)))), 'long')));
  if (!slot) return { list, pane: null };

  const opt = (key: string, label: string, on: boolean, f: () => void, art: HTMLElement | null = null, note = '') => h('button', { class: 'opt' + (on ? ' on' : ''), disabled: !custom && !on, 'data-first': on, 'data-k': key, 'aria-pressed': String(on), onclick: tap(() => { if (custom) f(); }) }, art, h('span', {}, label), note ? h('small', {}, note) : null);
  /** top: what is chosen, and what it does. Under it: the choices */
  const pane = (title: string, top: (HTMLElement | null)[], ...choices: (HTMLElement | null)[]) => h('div', { class: 'pane of-' + slot },
    h('div', { class: 'pane-top' }, h('div', { class: 'pane-head' }, h('button', { class: 'back', 'data-k': 'shut', onclick: tap(() => { shut(); changed(); }) }, narrow() ? 'Back' : 'Close'), h('h2', {}, title)), ...top, custom || slot === 'ready' ? null : h('p', { class: 'help' }, 'Ready-made loadouts can’t be changed. Pick 1 to 5 to build your own.')),
    h('div', { class: 'pane-pick' }, ...choices), h('div', { class: 'pane-foot' }, h('button', { class: 'go', 'data-k': 'pane done', onclick: tap(() => { shut(); changed(); }) }, 'Done')));
  const says = (b: string, text: string) => h('p', { class: 'say' }, h('b', {}, b), ' ', text);

  if (slot === 'primary' || slot === 'secondary') {
    const all = slot === 'primary' ? PRIMARIES : SECONDARIES, w = gunOf(L, slot), c = slot === 'primary' ? 'camo1' : 'camo2', camo = at.paint === 'camo' || all.length < 2;
    return { list, pane: pane(slot === 'primary' ? 'Primary' : 'Secondary', [h('div', { class: 'peek' }, gunSlot(w.id, w.camo, true)), says(w.name, camo ? `wearing ${w.camo === 'issue' ? 'its factory finish' : camoName(w.camo)}.` : `${w.category}. ${SUITS[w.category]} ${w.magazine} rounds${w.silenced ? '. Silenced, so it stays off the radar' : ''}.`), facts(w)],
      all.length > 1 ? tabs([['gun', 'Guns'], ['camo', 'Camos']], camo ? 'camo' : 'gun', (v) => { at.paint = v; career.forgetAsk(); changed(); }) : null,
      ...(camo ? career.camos(w.id, w.camo, custom, (x) => { L[c] = x; keep(); }, changed, tap) : [h('div', { class: 'opts guns' }, ...all.map((g) => opt('gun ' + g.id, g.name, g.id === w.id, () => { L[slot] = g.id; L[c] = undefined; keep(); }, gunSlot(g.id, g.id === w.id ? w.camo : g.camo))))])) };
  }
  if (slot === 'gear') return { list, pane: pane('GEAR', [says(gearOf(L.gear).name, gearOf(L.gear).about + ' One use per life.')], h('div', { class: 'opts' }, ...GEARS.map((g) => opt(g.id, g.name, g.id === L.gear, () => { L.gear = g.id; keep(); }, svg(gearIcon(g.id)))))) };
  if (slot === 'equipment') return { list, pane: pane('Equipment', [says(equipOf(L.equipment).name, equipOf(L.equipment).about)], h('div', { class: 'opts' }, ...EQUIPMENT.map((e) => opt(e.id, e.name, e.id === L.equipment, () => { L.equipment = e.id; keep(); }, svg(equipIcon(e.id)))))) };
  if (slot === 'augments') {
    // pressing one you have takes it off. With three on, the rest wait until there is room
    const flip = (id: AugmentId) => { const on = augs.includes(id) ? augs.filter((x) => x !== id) : [...augs, id]; seen = id; L.augments = [0, 1, 2].map((i) => on[i] ?? null); keep(); }, full = augs.length === 3;
    return { list, pane: pane('Augments', [says(`${augs.length} of 3 on.`, full ? 'Take one off to try another.' : 'They work all match. Press one to put it on.')], h('div', { class: 'opts told' }, ...AUGMENTS.map((x) => { const on = augs.includes(x.id), b = opt(x.id, x.name, on, () => flip(x.id), null, x.about); b.append(h('em', {}, on ? 'On' : '')); if (full && !on) b.disabled = true; if (seen === x.id) b.setAttribute('data-first', ''); return b; }))) };
  }
  if (slot === 'streaks') {
    // pressing one you have takes it out. A fourth pushes out the one you picked longest ago
    const short = chosen.length < 3, flip = (id: StreakId) => { const ids = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen.slice(-2 - +short), id]; picks = { of: L, ids, last: id }; if (ids.length === 3) L.streaks = threeOf(ids); keep(); }, last = streakOf(picks?.last ?? chosen[0]);
    return { list, pane: pane(short ? `Killstreaks: pick ${3 - chosen.length} more` : 'Killstreaks', [says(`${last.name}, ${last.kills} kills.`, last.about)], h('div', { class: 'opts streaks' }, ...STREAKS.map((s) => { const b = opt(s.id, s.name, chosen.includes(s.id), () => flip(s.id), svg(streakIcon(s.id)), String(s.kills)); b.setAttribute('aria-label', `${s.name}, ${s.kills} kills`); if (!custom) { b.disabled = false; b.onclick = tap(() => { picks = { of: L, ids: [...L.streaks], last: s.id }; changed(); }); } return b; })), h('p', { class: 'help' }, 'The number is how many kills in one life it takes. Pick three.')) };
  }
  return { list, pane: pane('Ready-made', [says('Pick one and play.', 'Your own five stay as they are.')], h('div', { class: 'opts pair' }, ...READY.map((l, i) => { const b = opt('made' + i, l.name, profile.active === CUSTOM + i, () => {}, gunSlot(gunOf(l, 'primary').id, gunOf(l, 'primary').camo), `${gunOf(l, 'primary').name}, ${gearOf(l.gear).name}`); b.disabled = false; b.onclick = tap(() => pick(CUSTOM + i)); return b; }))) };
}
/** where the focus belongs after a change: on the slot just closed, or wherever it was */
export const landing = (was: string) => { const to = at.left || was; at.left = ''; return to; };
