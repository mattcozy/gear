// The loadout editor. A short list of six slots, and the choices for whichever one is open. The Loadouts tab, the lobby and the pause screen all use it.
import { h } from './dom';
import { TOUCH } from '../client/input';
import { narrow, svg, tabs, tap } from './parts';
import * as career from './career';
import { equipIcon, gearIcon, kindIcon, partIcon, streakIcon } from './icons';
import { MOST, SLOTS, cleanParts, partOf, partsFor, withParts, type Part, type PartId, type Slot as Place } from '../sim/parts';
import { gunSlot } from '../art/gunpic';
import { AUGMENTS, EQUIPMENT, GEARS, STREAKS, equipOf, gearOf, streakOf, threeOf, type AugmentId, type StreakId } from '../sim/kit';
import { KINDS, PRIMARIES, SECONDARIES, withCamo, type Category, type Weapon } from '../sim/weapons';
import { CUSTOM, READY, active, cleanName, gunOf, profile, saveProfile, type Loadout } from '../client/profile';

export type Slot = 'primary' | 'secondary' | 'gear' | 'equipment' | 'augments' | 'streaks' | 'ready';
/** which slot is open. Null shows the list alone */
interface At { slot: Slot | null; paint: 'gun' | 'parts' | 'camo'; /** the slot just closed, to put the focus back on */ left: string; /** the kind of gun being looked through, if it isn't the one carried */ kind: Category | null; /** the place on the gun that is open, and the attachment last pressed */ place: Place; look: PartId | null; /** waiting for one of the three to come off */ extra: PartId | null }
export const at: At = { slot: null, paint: 'gun', left: '', kind: null, place: 'sight', look: null, extra: null };
const fresh = () => { at.paint = 'gun'; at.kind = at.look = at.extra = null; at.place = 'sight'; picks = null; seen = ''; career.forgetAsk(); };
export const shut = () => { at.left = at.slot ? (at.slot === 'ready' ? 'ready' : 'slot ' + at.slot) : ''; at.slot = null; fresh(); };
/** B or Esc inside the editor: one step at a time. False once there is nothing left to step out of */
export const stepOut = () => { if (at.extra) { at.extra = null; return true; } if (!at.slot) return false; shut(); return true; };
/** the three being picked, oldest first. Only a full three is ever saved */
let picks: { of: Loadout; ids: StreakId[]; last: StreakId } | null = null, /** the last augment pressed, and the order they went on */ seen = '';

/** one plain sentence for each gun */
const SAYS: Record<string, string> = {
  amx27: 'Steady and simple. A good first gun.', m4: 'Fires fast and kicks little.', warmonger: 'Hits harder than the other rifles, and kicks harder too.', ripper: 'The fastest gun here, and silenced.', fpsmc: 'More reach and punch than the Sonic Ripper.', ruin: 'Sixty rounds, and light enough to move with.', mp60: 'A hundred rounds. Slow to raise and slow to reload.',
  '769': 'Two huge shots, then a reload.', quad: 'Four barrels, weaker each, for a second try.', snpr67: 'Reaches right across the map.', kar98: 'Quicker to aim, for closer shots.', bucker: 'Bouncing explosives, six at a time.', pistol: 'Quick to draw when your main gun runs dry.',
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
type Fitted = Loadout & { parts1?: PartId[]; parts2?: PartId[] };
const partsOf = (L: Fitted, k: 'primary' | 'secondary') => cleanParts(gunOf(L, k), k === 'primary' ? L.parts1 : L.parts2);
/** the gun as it is carried, attachments and all */
export const carried = (L: Loadout, k: 'primary' | 'secondary') => { const g = gunOf(L, k); return g.parts ? g : withParts(g, partsOf(L, k)); };
/** what is attached to a loadout's guns, as small pictures */
export const mini = (L: Loadout, k: 'primary' | 'secondary') => { const on = partsOf(L, k); return on.length ? h('div', { class: 'mini', role: 'img', 'aria-label': 'With ' + on.map((id) => partOf(id)!.name).join(', ') }, ...on.map((id) => svg(partIcon(id)))) : null; };
/** the three a few years ahead of everything else */
const AHEAD: PartId[] = ['lens', 'gyro', 'feed'];
/** `list`: which loadout, and its six slots. `pane`: the choices for the open slot */
export function editor(changed: () => void): { list: HTMLElement; pane: HTMLElement | null } {
  const custom = profile.active < CUSTOM, L: Fitted = active(), slot = at.slot, keep = () => { saveProfile(); changed(); };
  const pick = (i: number) => { profile.active = i; if (i < CUSTOM && slot === 'ready') at.slot = null; career.forgetAsk(); keep(); };
  const open = (k: Slot) => tap(() => { at.slot = k; fresh(); changed(); });
  if (picks?.of !== L || slot !== 'streaks') picks = null; const chosen = picks?.ids ?? L.streaks, augs = L.augments.filter((x): x is AugmentId => !!x);

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Loadout' }, ...profile.loadouts.map((l, i) => h('button', { class: profile.active === i ? 'on' : '', 'data-k': 'chip' + i, 'aria-pressed': String(profile.active === i), 'aria-label': l.name, onclick: tap(() => pick(i)) }, String(i + 1))), h('button', { class: 'wide' + (custom ? '' : ' on') + (slot === 'ready' ? ' open' : ''), 'data-k': 'ready', onclick: open('ready') }, 'Ready-made'));
  const name = h('div', { class: 'using' }, custom ? h('input', { type: 'text', class: 'rename', maxLength: 16, value: L.name, 'aria-label': 'Loadout name. Type to change it', title: 'Rename', 'data-k': 'rename', spellcheck: false, onchange: (e: Event) => { L.name = cleanName((e.target as HTMLInputElement).value, `Loadout ${profile.active + 1}`, 16); keep(); } }) : h('b', { class: 'rename' }, L.name), h('span', {}, 'In use'));
  const tile = (k: Slot, label: string, value: string | HTMLElement, art: HTMLElement | null, cls = '') => h('button', { class: `kitrow ${cls}${slot === k ? ' on' : ''}`, 'data-first': !slot && k === 'primary', 'data-k': 'slot ' + k, 'aria-pressed': String(slot === k), onclick: open(k) }, h('div', {}, h('small', {}, label), typeof value === 'string' ? h('span', {}, value) : value), art);
  const armed = (k: 'primary' | 'secondary') => h('div', { class: 'armed' }, h('span', {}, gunOf(L, k).name), mini(L, k));
  const thumb = (k: 'primary' | 'secondary') => { const g = gunOf(L, k); return gunSlot(g.id, g.camo); }, order = STREAKS.filter((s) => chosen.includes(s.id));
  const list = h('div', { class: 'build' }, h('div', { class: 'which' }, chips, name), h('div', { class: 'kitlist' },
    tile('primary', 'Primary', armed('primary'), thumb('primary'), 'gunny'), tile('secondary', 'Secondary', armed('secondary'), thumb('secondary'), 'gunny'),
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
    const all = slot === 'primary' ? PRIMARIES : SECONDARIES, w = carried(L, slot), one = slot === 'primary', c = one ? 'camo1' : 'camo2', on = partsOf(L, slot), show = all.length < 2 && at.paint === 'gun' ? 'parts' : at.paint;
    const bare = withCamo(all.find((g) => g.id === w.id)!, w.camo), fit = (ids: PartId[]) => { L[one ? 'parts1' : 'parts2'] = cleanParts(bare, ids); at.extra = null; keep(); }, bars = facts(show === 'parts' ? FITTED : GUN), rest = () => bars.show(w);
    const step = tabs<'gun' | 'parts' | 'camo'>([...(all.length > 1 ? [['gun', 'Guns'] as ['gun', string]] : []), ['parts', on.length ? `Attachments, ${on.length} of ${MOST}` : 'Attachments'], ['camo', 'Camos']], show, (v) => { at.paint = v; at.extra = at.look = null; career.forgetAsk(); changed(); }), peek = h('div', { class: 'peek' }, gunSlot(w.id, w.camo, true));
    const made = (...kids: (HTMLElement | null)[]) => { const p = pane(w.name, [peek, bars.box], step, ...kids); p.classList.add('gunpane', 'on-' + show); if (show === 'parts' && custom && on.length && !at.extra) p.querySelector('.pane-head h2')!.after(h('button', { class: 'plain bare', 'data-k': 'bare', onclick: tap(() => { at.look = null; fit([]); }) }, 'Take all off')); return { list, pane: p }; }; rest();
    if (show === 'camo') return made(...career.camos(w.id, w.camo, custom, (x) => { L[c] = x; keep(); }, changed, tap));
    if (show === 'gun') {
      const kind = at.kind ?? w.category, at2 = KINDS.find(([k]) => k === kind)!, guns = all.filter((g) => g.category === kind);
      return made(h('div', { class: 'turns kinds', role: 'group', 'aria-label': 'Kind of gun' }, ...KINDS.map(([k, name]) => h('button', { class: 'opt' + (k === kind ? ' on' : ''), 'data-k': 'kind ' + k, 'aria-pressed': String(k === kind), onclick: tap(() => { at.kind = k; changed(); }) }, svg(kindIcon(k), 'kind'), h('span', {}, name)))),
        h('p', { class: 'kindly' }, h('b', {}, at2[2] + '.'), TOUCH ? null : h('small', {}, 'Q and E, or LB and RB')),
        h('div', { class: 'guns n' + guns.length }, ...guns.map((g, i) => { const mine = g.id === w.id, b = opt('gun ' + g.id, g.name, mine, () => { if (mine) return; L[slot] = g.id; L[c] = undefined; L[one ? 'parts1' : 'parts2'] = cleanParts(g, on); keep(); }, gunSlot(g.id, mine ? w.camo : g.camo, true), SAYS[g.id] ?? ''); if (!i && kind !== w.category) b.setAttribute('data-first', ''); return looking(b, () => { if (!mine) bars.show(w, withParts(g, cleanParts(g, on))); }, rest); })));
    }
    /* attachments: four places on the gun, and what fits the one that is open */
    const fits = partsFor(bare), places = SLOTS.filter(([s]) => fits.some((p) => p.slot === s)), place = places.some(([s]) => s === at.place) ? at.place : places[0][0], here = (s: Place) => on.map((id) => partOf(id)!).find((p) => p.slot === s), full = (p: Part) => on.length >= MOST && !here(p.slot);
    const without = (id: PartId) => on.filter((x) => x !== id), look = (p: Part) => { if (on.includes(p.id)) bars.show(withParts(bare, without(p.id)), w); else if (full(p)) bars.show(bare, withParts(bare, [p.id])); else { const was = here(p.slot); bars.show(w, withParts(bare, [...(was ? without(was.id) : on), p.id])); } };
    const press = (p: Part) => { at.look = p.id; if (on.includes(p.id)) fit(without(p.id)); else if (full(p)) { at.extra = p.id; changed(); } else { const was = here(p.slot); fit([...(was ? without(was.id) : on), p.id]); } };
    const steady = () => { const p = at.look && partOf(at.look); if (p && fits.includes(p) && (on.includes(p.id) || at.extra === p.id)) look(p); else rest(); }; steady();
    const spots = h('div', { class: 'turns places', role: 'group', 'aria-label': 'Places on the gun' }, ...places.map(([s, name]) => { const p = here(s); return h('button', { class: 'opt' + (s === place ? ' on' : '') + (p ? ' has' : ''), 'data-k': 'place ' + s, 'data-first': s === place && !at.extra, 'aria-pressed': String(s === place), onclick: tap(() => { at.place = s; at.extra = at.look = null; changed(); }) }, p ? svg(partIcon(p.id)) : h('i', { class: 'none' }), h('small', {}, name), h('span', {}, p?.name ?? 'Empty')); }));
    const extra = at.extra && partOf(at.extra);
    if (extra) return made(spots, h('div', { class: 'swap', role: 'alert' }, h('p', {}, h('b', {}, 'Three is the most a gun can carry.'), ` Take one off to make room for the ${extra.name}.`), ...on.map((id, i) => h('button', { class: 'plain', 'data-k': 'off ' + id, 'data-first': !i, onclick: tap(() => { at.look = extra.id; fit([...without(id), extra.id]); }) }, svg(partIcon(id)), h('span', {}, `Take off ${partOf(id)!.name}`))), h('button', { class: 'plain quiet', 'data-k': 'as is', onclick: tap(() => { at.extra = at.look = null; changed(); }) }, 'Leave it as it is')));
    return made(spots, h('div', { class: 'opts parts' }, ...fits.filter((p) => p.slot === place).map((p) => { const b = opt('part ' + p.id, p.name, on.includes(p.id), () => press(p), svg(partIcon(p.id)), p.about); b.removeAttribute('data-first'); b.append(h('small', { class: p.cost ? 'cost' : '' }, p.cost ? h('b', {}, 'But: ') : null, p.cost || 'No downside.'), h('em', {}, on.includes(p.id) ? 'On' : '')); if (AHEAD.includes(p.id)) b.classList.add('ahead'); return looking(b, () => look(p), steady); })));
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
