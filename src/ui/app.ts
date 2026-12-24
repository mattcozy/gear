// Every screen outside the match: title, menu tabs, lobby, settings and pause.
// The look blends Matt's two sketches: operator in the middle and tabs on top, a plain list menu, and the player list with its countdown.
import { h, move, PadNav } from './dom';
import * as game from '../client/game';
import { Studio } from '../art/studio';
import { setQuality, MAXL } from '../art/materials.js';
import { view } from '../art/renderer';
import { OPERATORS, operatorOf } from '../art/operators';
import { MAPS, mapOf } from '../sim/maps';
import { AUGMENTS, EQUIPMENT, GEARS, STREAKS, equipOf, gearOf, streakOf, threeOf, type GearId, type StreakId } from '../sim/kit';
import { LOBBY, Lobby, type Mode } from '../sim/lobby';
import { FFA, TDM, type Match, type Rules } from '../sim/match';
import type { Player } from '../sim/player';
import type { Summary } from '../sim/levels';
import { matchBank, matchBegin, start as startProgress, whenChanged, type Gain } from '../client/progress';
import { backUp, catchUp } from '../client/backup';
import * as career from './career';
import { gunSlot } from '../art/gunpic';
import { actionIcon, equipIcon, gearIcon, streakIcon } from './icons';
import { PRIMARIES, SECONDARIES, WEAPONS, withCamo, type Camo, type Weapon } from '../sim/weapons';
import { CUSTOM, READY, active, addMatch, cleanName, clearRecord, gunOf, kit, profile, saveProfile, type Loadout } from '../client/profile';
import { save, settings, type Settings } from '../client/settings';
import { setVolume, sound, unlock } from '../client/audio';
import { cue, music, setMusic } from '../client/music';
import { TOUCH } from '../client/input';
import { room } from '../net/room';
import * as online from './online';
import { newsBody, reportBody, unread } from './news';

type Tab = 'play' | 'loadouts' | 'operator' | 'stats';
type Screen = 'title' | 'menu' | 'lobby' | 'match' | 'paused' | 'loading' | 'rank';
type Slot = 'primary' | 'secondary' | 'equipment' | 'gear' | 'streaks' | 0 | 1 | 2;

const PICS: Record<string, string> = { mujin: new URL('./maps/mujin.jpg', import.meta.url).href, rise: new URL('./maps/rise.jpg', import.meta.url).href, mayday: new URL('./maps/mayday.jpg', import.meta.url).href, dockyard: new URL('./maps/dockyard.jpg', import.meta.url).href, stack: new URL('./maps/stack.jpg', import.meta.url).href, baths: new URL('./maps/baths.jpg', import.meta.url).href, store: new URL('./maps/store.jpg', import.meta.url).href, office: new URL('./maps/office.jpg', import.meta.url).href };
const TABS: [Tab, string][] = [['play', 'Play'], ['loadouts', 'Loadouts'], ['operator', 'Operator'], ['stats', 'Stats']];
const root = document.getElementById('ui')!, studio = new Studio();
let menuT = 0, called = false;
let screen: Screen = 'title', tab: Tab = 'play', lobby: Lobby | null = null, slot: Slot | 'ready' | null = null, titleT = 0, back: () => void = () => {}, listEl: HTMLElement | null = null, listKey = '', leaving: ReturnType<typeof setTimeout> | undefined;

const tap = (f: () => void) => () => { unlock(); sound.ui(); f(); };
const go = (s: Screen, t: Tab = tab) => { screen = s; tab = t; slot = null; career.forgetAsk(); draw(); };

/* ---------- pieces ---------- */
const item = (label: string, f: (() => void) | null, note = '', first = false) => h('button', { class: 'item', disabled: !f, 'data-first': first, onclick: f && tap(f) }, h('span', {}, label), note && h('small', {}, note));
const row = (label: string, control: HTMLElement) => h('div', { class: 'row' }, h('span', {}, label), control);
function seg<V extends string | number | boolean>(label: string, get: () => V, set: (v: V) => void, opts: [V, string][]) {
  const box = h('div', { class: 'seg', role: 'group', 'aria-label': label }), paint = () => [...box.children].forEach((c, i) => { const on = opts[i][0] === get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  for (const [v, t] of opts) box.append(h('button', { onclick: tap(() => { set(v); paint(); }) }, t)); paint(); return row(label, box);
}
function range(label: string, k: 'fov' | 'sens' | 'volume' | 'music', min: number, max: number, step: number) {
  const o = h('output'), text = () => { o.textContent = k === 'volume' || k === 'music' ? Math.round(settings[k] * 100) + '%' : k === 'sens' ? settings.sens.toFixed(2) : String(settings[k]); }, i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label, oninput: () => { set(k, +i.value); text(); } }); i.value = String(settings[k]); text(); return row(label, h('div', { class: 'v' }, i, o));
}
function set<K extends keyof Settings>(k: K, v: Settings[K]) { settings[k] = v; save(); if (k === 'volume') setVolume(settings.volume); if (k === 'volume' || k === 'music') setMusic(settings.music, settings.volume); if (k === 'graphics') { const g = settings.graphics; setQuality(g === 'auto' || g === 'lite' ? g : +g); } }
function modal(title: string, body: (HTMLElement | null)[], close: () => void = () => {}) {
  const from = document.activeElement as HTMLElement | null, done = () => { m.remove(); close(); const label = from?.querySelector('span')?.textContent ?? from?.textContent, to = from?.isConnected ? from : [...root.querySelectorAll('button')].find((b) => (b.querySelector('span')?.textContent ?? b.textContent) === label); if (!TOUCH) to?.focus({ preventScroll: true }); }, m = h('div', { class: 'modal', role: 'dialog', 'aria-label': title }, h('div', { class: 'sheet' }, h('h2', {}, title), ...body, h('button', { class: 'go', onclick: tap(done) }, 'Done'))); m.addEventListener('close', done); root.append(m); if (!TOUCH) m.querySelector<HTMLElement>('button,input')?.focus(); return done;
}
/** the only place that says which button does what. The match itself shows pictures and nothing else */
const TOUCHES: [string, string, string][] = [[actionIcon('fire'), 'Fire', 'Auto-fire also shoots when you hold your aim on someone'], [actionIcon('aim'), 'Aim', 'Tap on, tap off'], [actionIcon('jump'), 'Jump and climb', 'On a wall it lets you drop'], [actionIcon('slide'), 'Crouch', 'Slide, if you are sprinting'], [equipIcon('frag'), 'Equipment', 'Hold, then let go to throw'], [gearIcon('boots'), 'GEAR', 'Once per life'], [streakIcon('overwatch'), 'Killstreaks', 'Under the map. Tap one when it lights up. One from a crate sits beside them'], [actionIcon('knife'), 'Knife', 'Shows up when an enemy is close'], ['', 'Rounds left', 'Tap to reload'], ['', 'Gun name', 'Tap to swap guns'], ['', 'Score', 'Tap for the scoreboard'], ['', 'Left thumb', 'Move. All the way up sprints'], ['', 'Right thumb', 'Look, also from any button']];
const KEYS: [string, string, string][] = [['Move', 'W A S D', 'Left stick'], ['Look', 'Mouse', 'Right stick'], ['Fire', 'Left click', 'RT'], ['Aim', 'Right click', 'LT'], ['Sprint', 'Shift', 'Click left stick'], ['Jump and climb', 'Space', 'A'], ['Slide or crouch', 'C', 'Click right stick'], ['Reload', 'R', 'X'], ['Swap guns', 'X or wheel', 'Y'], ['Knife', 'V', 'B'], ['Equipment', 'G', 'RB'], ['GEAR', 'Q', 'LB'], ['Killstreaks', '3, 4, 5. From a crate: 6', 'D-pad right: best, left: first'], ['Cancel a placement', 'Esc or right click', 'B'], ['Scoreboard', 'Tab', 'View or D-pad up'], ['Pause', 'Esc', 'Menu or D-pad down']];
function controls() {
  const art = (s: string) => { const i = h('i', { class: 'ico' }); i.innerHTML = s; return i; };
  return h('div', { class: 'controls' }, h('h3', {}, 'Controls'), ...(TOUCH ? TOUCHES.map(([i, a, b]) => h('div', { class: 'ctl' }, art(i), h('b', {}, a), h('span', {}, b))) : [h('div', { class: 'ctl keys-head' }, h('span', {}, ''), h('span', {}, 'Keyboard'), h('span', {}, 'Controller')), ...KEYS.map(([a, b, c]) => h('div', { class: 'ctl key' }, h('b', {}, a), h('span', {}, b), h('span', {}, c)))]));
}
const settingsSheet = () => modal('Settings', [
  range('Field of view', 'fov', 60, 100, 1), range('Look speed', 'sens', 0.2, 3, 0.05), seg('Invert look', () => settings.invert, (v) => set('invert', v), [[false, 'Off'], [true, 'On']]), range('Volume', 'volume', 0, 1, 0.05), range('Music', 'music', 0, 1, 0.05),
  seg('Graphics', () => settings.graphics, (v) => set('graphics', v), [['auto', 'Auto'], ['0', 'Low'], ['1', 'Med'], ...(MAXL > 1 ? ([['2', 'High'], ['3', 'Ultra']] as [Settings['graphics'], string][]) : [])]), TOUCH ? seg('Auto-fire', () => settings.autoFire, (v) => set('autoFire', v), [[true, 'On'], [false, 'Off']]) : null,
  controls(),
]);
function nameSheet(then: () => void = () => {}) {
  const i = h('input', { type: 'text', maxLength: 14, value: profile.named ? profile.name : '', placeholder: 'Up to 14 letters', autocomplete: 'off', spellcheck: false, 'aria-label': 'Your name', onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === 'Enter') { e.preventDefault(); done(); } } });
  const done = modal('Your name', [i, profile.named ? null : h('button', { class: 'quiet', onclick: tap(() => { done(); career.backup(host, true); }) }, 'Played before? Enter your code')], () => { profile.name = cleanName(i.value, profile.name); profile.named = true; saveProfile(); if (lobby) lobby.me.name = profile.name; room.update(online.card()); draw(); then(); }); setTimeout(() => i.focus(), 30);
}
const mapCard = (id: string, note = 'Team Deathmatch') => h('div', { class: 'map-card' }, h('img', { src: PICS[id], alt: '' }), h('div', {}, h('b', {}, mapOf(id).name), h('span', {}, note)));
/** a row of small pictures to pick from */
const mapPick = (get: () => string, set: (id: string) => void) => { const box = h('div', { class: 'map-pick', role: 'group', 'aria-label': 'Map' }), paint = () => [...box.children].forEach((c, i) => { const on = MAPS[i].id === get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); for (const m of MAPS) box.append(h('button', { onclick: tap(() => { set(m.id); paint(); }) }, h('img', { src: PICS[m.id], alt: '' }), h('span', {}, m.name))); paint(); return box; };

/* ---------- loadouts: used by the tab, the lobby and the pause menu ---------- */
function gunFacts(w: Weapon) {
  const bar = (label: string, v: number) => h('div', { class: 'bar' }, h('span', {}, label), h('i', { style: `--v:${Math.round(Math.max(0.05, Math.min(1, v)) * 100)}%` }));
  const hit = w.blast ? w.blast.damage : w.damage * (w.pellets ?? 1); return h('div', { class: 'facts' }, bar('Damage', Math.sqrt(hit / 190)), bar('Fire rate', Math.sqrt(0.058 / w.interval)), bar('Range', w.blast ? 0.4 : w.range / 60), bar('Control', 1 - Math.sqrt(w.recoil[0][0] / 0.075)), bar('Mobility', (w.moveScale - 0.88) / 0.23), h('p', {}, `${w.category}, ${w.magazine} rounds, ${w.reserve} spare${w.silenced ? '. Silenced: stays off the radar' : ''}`));
}
/** the three being picked, oldest first. Only a full three is ever saved */
let picks: { of: Loadout; ids: StreakId[]; last: StreakId } | null = null;
/** Left: which loadout and its eight slots. Right: the choices for one slot. Both always fit, so nothing scrolls. */
function loadouts(changed: () => void): HTMLElement[] {
  const custom = profile.active < CUSTOM, L = active(), at: Slot | 'ready' = slot ?? 'primary', keep = () => { saveProfile(); changed(); }, pick = (i: number) => { profile.active = i; if (slot === 'ready') slot = 'primary'; keep(); }, open = (k: Slot | 'ready') => tap(() => { slot = k; picks = null; changed(); });
  if (picks?.of !== L || at !== 'streaks') picks = null; const chosen = picks?.ids ?? L.streaks, short = chosen.length < 3;
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Loadout' }, ...profile.loadouts.map((l, i) => h('button', { class: profile.active === i ? 'on' : '', 'aria-pressed': String(profile.active === i), 'aria-label': l.name, onclick: tap(() => pick(i)) }, String(i + 1))), h('button', { class: 'wide' + (custom ? '' : ' on') + (at === 'ready' ? ' open' : ''), onclick: open('ready') }, 'Ready-made'));
  const name: HTMLElement = custom ? h('input', { type: 'text', class: 'rename', maxLength: 16, value: L.name, 'aria-label': 'Loadout name', spellcheck: false, onchange: (e: Event) => { L.name = cleanName((e.target as HTMLInputElement).value, `Loadout ${profile.active + 1}`, 16); keep(); } }) : h('b', { class: 'rename' }, L.name);
  const pic = (svg: string) => { const i = h('i', { class: 'ico' }); i.innerHTML = svg; return i; }, icon = (id: GearId) => pic(gearIcon(id)), augment = (n: number) => AUGMENTS.find((x) => x.id === L.augments[n]);
  const tile = (k: Slot, label: string, value: string, extra: HTMLElement | null = null, cls = '') => h('button', { class: `tile ${cls}${at === k ? ' on' : ''}`, 'data-first': k === 'primary', 'aria-pressed': String(at === k), onclick: open(k) }, extra, h('div', {}, h('small', {}, label), h('span', { class: value === 'Empty' ? 'none' : '' }, value)));
  const dot = (k: 'primary' | 'secondary') => { const g = gunOf(L, k); return gunSlot(g.id, g.camo); };
  const tiles = h('div', { class: 'tiles' }, tile('primary', 'Primary', gunOf(L, 'primary').name, dot('primary'), 'half gunny'), tile('secondary', 'Secondary', gunOf(L, 'secondary').name, dot('secondary'), 'half gunny'), tile('gear', 'GEAR', gearOf(L.gear).name, icon(L.gear), 'half'), tile('equipment', 'Equipment', equipOf(L.equipment).name, null, 'half'), ...([0, 1, 2] as const).map((n) => tile(n, `Augment ${n + 1}`, augment(n)?.name ?? 'Empty')),
    h('button', { class: `tile runs3${at === 'streaks' ? ' on' : ''}`, 'aria-pressed': String(at === 'streaks'), 'aria-label': 'Killstreaks: ' + chosen.map((id) => streakOf(id).name).join(', '), onclick: open('streaks') }, h('small', {}, short ? 'Pick 3' : 'Killstreaks'), ...[0, 1, 2].map((i) => { const id = STREAKS.filter((s) => chosen.includes(s.id))[i]?.id; return h('div', { class: id ? '' : 'none' }, id ? pic(streakIcon(id)) : null, h('span', {}, id ? streakOf(id).name : 'Empty')); })));
  // one choice in the panel on the right. On a ready-made loadout they show, but can't be changed.
  const opt = (label: string, on: boolean, f: () => void, extra: HTMLElement | null = null, note = '') => h('button', { class: 'opt' + (on ? ' on' : ''), disabled: !custom && !on, 'aria-pressed': String(on), onclick: tap(() => { if (custom) f(); }) }, extra, h('span', {}, label), note ? h('small', {}, note) : null);
  const panel = (title: string, ...kids: (HTMLElement | null)[]) => h('div', { class: 'pick' }, h('h3', {}, title), ...kids, custom || at === 'ready' ? null : h('p', { class: 'help' }, 'Ready-made. Pick 1 to 5 to build your own.'));
  const gun = (k: 'primary' | 'secondary', all: Weapon[]) => { const w = gunOf(L, k), c = k === 'primary' ? 'camo1' : 'camo2'; return panel(w.name, all.length > 1 ? h('div', { class: 'opts three guns' }, ...all.map((g) => opt(g.name, g.id === w.id, () => { L[k] = g.id; L[c] = undefined; keep(); }, gunSlot(g.id, g.id === w.id ? w.camo : g.camo)))) : null, ...career.camos(w.id, w.camo, custom, (x) => { L[c] = x; keep(); }, changed, tap), gunFacts(w)); };
  let right: HTMLElement;
  if (at === 'ready') right = panel('Ready-made', h('div', { class: 'opts two' }, ...READY.map((l, i) => h('button', { class: 'opt tall' + (profile.active === CUSTOM + i ? ' on' : ''), onclick: tap(() => pick(CUSTOM + i)) }, icon(l.gear), h('span', {}, l.name), h('small', {}, `${gunOf(l, 'primary').name}, ${gearOf(l.gear).name}`)))));
  else if (at === 'primary') right = gun('primary', PRIMARIES); else if (at === 'secondary') right = gun('secondary', SECONDARIES);
  else if (at === 'gear') right = panel('GEAR', h('div', { class: 'opts four' }, ...GEARS.map((g) => opt(g.name, g.id === L.gear, () => { L.gear = g.id; keep(); }, icon(g.id)))), h('p', { class: 'say' }, gearOf(L.gear).about + ' One use per life.'));
  else if (at === 'equipment') right = panel('Equipment', h('div', { class: 'opts three' }, ...EQUIPMENT.map((e) => opt(e.name, e.id === L.equipment, () => { L.equipment = e.id; keep(); }))), h('p', { class: 'say' }, equipOf(L.equipment).about));
  // tapping one you have takes it out. A fourth pushes out the one you picked longest ago
  else if (at === 'streaks') {
    const flip = (id: StreakId) => { const ids = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen.slice(-2 - +short), id]; picks = { of: L, ids, last: id }; if (ids.length === 3) L.streaks = threeOf(ids); keep(); }, last = streakOf(picks?.last ?? chosen[0]);
    right = panel(short ? `Pick 3: ${chosen.length} of 3` : 'Killstreaks', h('div', { class: 'opts runs17' }, ...STREAKS.map((s) => { const b = opt(s.name, chosen.includes(s.id), () => flip(s.id), pic(streakIcon(s.id)), String(s.kills)); b.setAttribute('aria-label', `${s.name}, ${s.kills} kills`); b.classList.toggle('long', s.name.length > 7 && !s.name.includes(' ')); if (!custom) { b.disabled = false; b.onclick = tap(() => { picks = { of: L, ids: [...L.streaks], last: s.id }; changed(); }); } return b; })), h('p', { class: 'say' + (short ? ' short' : '') }, short ? h('b', {}, `Pick ${3 - chosen.length} more. `) : h('b', {}, `${last.name}, ${last.kills} kills. `), last.about)); right.classList.add('streaky');
  }
  // one already used in another slot trades places with this one; tapping the chosen one takes it out
  else { const n = at, cur = augment(n); right = panel(`Augment ${n + 1}`, h('div', { class: 'opts two' }, ...AUGMENTS.map((x) => { const i = L.augments.indexOf(x.id); return opt(x.name, i === n, () => { if (i === n) L.augments[n] = null; else { if (i >= 0) L.augments[i] = L.augments[n]; L.augments[n] = x.id; } keep(); }, null, i >= 0 && i !== n ? `In slot ${i + 1}` : x.group); })), h('p', { class: 'say' }, cur ? `${cur.about} Tap it again to take it off.` : 'Empty. Pick one.')); }
  return [h('div', { class: 'build' }, chips, name, tiles), right];
}
const subject = () => { if (screen === 'rank') { const t = career.trying(), w = withCamo(t.gun, t.camo); studio.show(w); return; } const k = screen === 'menu' && tab === 'loadouts' ? slot ?? 'primary' : null; studio.op = profile.operator; studio.carry(gunOf(active(), 'primary')); studio.show(k === 'primary' || k === 'secondary' ? gunOf(active(), k) : null); };

/* ---------- screens ---------- */
function frame(left: (HTMLElement | null)[], right: (HTMLElement | null)[], cls = '') {
  const tabs = h('nav', {}, ...TABS.map(([t, label]) => h('button', { class: screen === 'menu' && tab === t ? 'on' : '', 'aria-current': screen === 'menu' && tab === t ? 'page' : false, onclick: tap(() => { if (lobby && (screen === 'lobby' || screen === 'rank')) return leaveAsk(() => go('menu', t)); go('menu', t); }) }, label)));
  return h('div', { class: 'frame ' + cls }, h('header', {}, h('b', { class: 'logo' }, 'GEAR'), tabs, h('div', { class: 'who' }, h('button', { class: 'me', onclick: tap(() => nameSheet()), title: 'Change your name' }, profile.name), h('button', { class: 'cog', 'aria-label': 'Settings', onclick: tap(() => settingsSheet()) }, 'Settings'))), h('section', { class: 'left' }, ...left), h('div', { class: 'stage', onpointerdown: spin }), h('section', { class: 'right' }, ...right));
}
function spin(e: Event) { const s = e as PointerEvent, n = s.currentTarget as HTMLElement; let x = s.clientX; n.setPointerCapture(s.pointerId); const mv = (q: PointerEvent) => { studio.drag(q.clientX - x); x = q.clientX; }, up = () => { n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); }; n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); }

let newest = 1; const mapPreview = () => mapCard(MAPS[newest++ % MAPS.length].id, `One of ${MAPS.length} maps`);
const newsSheet = () => { modal('What’s New?', newsBody(), () => { if (screen === 'menu') draw(); }); root.querySelector('.sheet')!.scrollTop = 0; };
const reportSheet = () => { const { match: m } = game.state(), at = screen === 'paused' ? `${m.map.id}, ${Math.round(m.time)}s in` : `menu, last map ${S.map}`; modal('Report a bug', reportBody(tap, profile.name, `${at} | ${view.w}x${view.h} | graphics ${settings.graphics} | ${TOUCH ? 'touch' : 'keys'} | ${navigator.userAgent}`)); };
const extras = () => h('div', { class: 'extras' }, h('button', { class: unread() ? 'fresh' : '', onclick: tap(newsSheet) }, 'What’s New?'), h('button', { onclick: tap(reportSheet) }, 'Report a bug'));
function playTab() {
  back = () => go('title');
  return frame([h('div', { class: 'menu-list' }, item('Host a match', () => { openLobby(); online.host(S); }, 'Get a code for your friends', true), item('Join friends', () => online.joinSheet(), 'With their four-letter code'), item('Private match', () => openLobby(), 'Just you and bots')), extras(), online.countEl()], [mapPreview()]);
}
function statsTab() {
  back = () => go('menu', 'play'); const r = profile.record, pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : 'None yet'), big = (v: string, l: string) => h('div', { class: 'big' }, h('b', {}, v), h('span', {}, l)), line = (l: string, v: string | number) => h('div', { class: 'line' }, h('span', {}, l), h('b', {}, String(v)));
  return frame(career.card(host), [r.matches ? h('div', { class: 'bigs' }, big(r.deaths ? (r.kills / r.deaths).toFixed(2) : String(r.kills), 'Kills per death'), big(String(r.wins), r.wins === 1 ? 'Win' : 'Wins')) : h('p', { class: 'help' }, 'Finish a private match and your numbers show up here.'), h('div', { class: 'lines' }, line('Matches', r.matches), line('Wins', r.wins), line('Losses', r.losses), r.draws ? line('Draws', r.draws) : null, line('Win rate', pct(r.wins, r.matches)), line('Kills', r.kills), line('Deaths', r.deaths), line('Headshot kills', r.headshots), line('Accuracy', pct(r.hits, r.shots))), r.matches ? h('button', { class: 'quiet', onclick: tap(() => { const done = modal('Clear your record?', [h('p', {}, 'This can’t be undone.'), h('button', { class: 'go second', onclick: tap(() => { clearRecord(); done(); draw(); }) }, 'Clear it')]); }) }, 'Clear record') : null]);
}
function operatorTab() {
  back = () => go('menu', 'play'); const O = operatorOf(profile.operator);
  return frame([h('div', { class: 'list' }, ...OPERATORS.map((o) => h('button', { class: 'item' + (o === O ? ' on' : ''), 'aria-pressed': String(o === O), onclick: tap(() => { profile.operator = o.id; saveProfile(); room.update(online.card()); draw(); }) }, o.name, h('small', {}, o.role))))], [h('div', { class: 'detail bio' }, h('h2', {}, O.name), h('p', {}, O.about), h('p', { class: 'help' }, 'Looks only. Every operator plays the same. Drag to turn them round.'))]);
}
function loadoutTab() { back = () => go('menu', 'play'); const [a, b] = loadouts(draw); return frame([a], [b], 'building'); }

/* ---------- levels ---------- */
/** what this match is worth so far, read off the match's own sheet */
function summary(m: Match, me: Player): Summary { const t = m.sheet(me); return { points: t.points, minutesWithAHit: Math.min(t.seconds / 60, t.minutes.filter(Boolean).length), won: t.won }; }
const bank = (over = false): Gain | null => { const { match: m, me } = game.state(); return lobby && m.players.length > 1 && m.rules.mode !== 'practice' ? matchBank(summary(m, me), over, (room.status !== 'off' && room.setup ? room.setup : S).skill === 'easy') : null; };
let gain: Gain | null = null, bankT = 0, risen = false;
/** after a match: a new level is shown first */
const home = () => { const up = risen; risen = false; if (up) void cue('level'); go(up ? 'rank' : 'lobby'); };
const wear = (key: string) => { const [id, c] = key.split(':'); for (const l of profile.loadouts) { if (l.primary === id) l.camo1 = c as Camo; if (l.secondary === id) l.camo2 = c as Camo; } saveProfile(); };
const host: career.Host = { tap, modal, redraw: () => draw(), gun: wear, picks: () => { gain = null; career.begin(active().primary); go('rank'); } };
function rankPage() { const done = () => (lobby ? go('lobby') : go('menu', 'stats')); back = done; const [a, b] = career.page(host, gain, done); return frame(a, b, 'ranking'); }

/* ---------- the private match lobby. The host picks everything ---------- */
const MODES: Record<Mode, string> = { tdm: 'Team Deathmatch', ffa: 'Free-for-all' };
const S = settings.setup, keepSetup = () => { save(); if (room.hosting) { room.refresh(); return; } lobby?.arrange(S); };
const rulesLine = () => `First to ${S.limit[S.mode]}, ${S.minutes ? S.minutes + ' minutes' : 'no time limit'}`;
const crowdLine = () => (S.mode === 'ffa' ? `${S.rivals} ${S.rivals === 1 ? 'bot' : 'bots'}` : `${S.mates + 1}v${S.foes}`) + `, ${S.skill} bots`;
function openLobby() { lobby = new Lobby(profile.name); lobby.arrange(S); go('lobby'); }
function leaveAsk(then: () => void) { const done = modal('Leave the lobby?', [h('button', { class: 'go second', onclick: tap(() => { done(); lobby = null; room.leave(); then(); }) }, 'Leave')]); }
function lobbyScreen() {
  back = () => leaveAsk(() => go('menu', 'play')); listKey = ''; listEl = h('div', { class: 'players' }); if (online.guest()) { const G = room.setup ?? S; return frame([mapCard(G.map, MODES[G.mode]), h('div', { class: 'menu-list' }, item('Edit loadout', () => loadoutSheet(), active().name, true), G.mode === 'tdm' ? item('Switch sides', () => online.swap()) : null, item('Leave lobby', () => leaveAsk(() => go('menu', 'play'))))], [online.party(S), listEl], 'in-lobby'); }
  return frame([
    h('button', { class: 'map-card host', onclick: tap(() => matchSheet()) }, h('img', { src: PICS[S.map], alt: '' }), h('div', {}, h('b', {}, mapOf(S.map).name), h('span', {}, MODES[S.mode]))),
    h('div', { class: 'menu-list' }, item('Start match', () => startMatch(), '', true), item('Match setup', () => matchSheet(), rulesLine()), item('Edit loadout', () => loadoutSheet(), active().name), room.hosting && S.mode === 'tdm' ? item('Switch sides', () => online.swap()) : null, item('Leave lobby', () => leaveAsk(() => go('menu', 'play')))),
  ], [online.party(S), listEl], 'in-lobby');
}
const mark = () => { const e = h('em', { class: 'mark-rank' }); e.innerHTML = career.myBadge(); return e; };
function paintPlayers() {
  if (!listEl || !lobby) return; const L = lobby, key = JSON.stringify(L.members) + JSON.stringify(room.list) + profile.name + S.mode + online.crowd() + crowdLine(); if (key === listKey) return; listKey = key;
  const mine = L.me.team; listEl.replaceChildren(h('div', { class: 'top' }, h('span', {}, online.crowd() || crowdLine()), h('span', {}, 'Score')), ...L.sorted().map((m) => h('div', { class: 'p ' + (m === L.me ? 'self ' : '') + (m.team === mine ? 'mate' : 'foe') }, h('i'), m === L.me ? mark() : null, h('span', {}, m.name), h('small', {}, m.bot ? 'Bot' : online.how(m.id) || 'Host'), h('b', {}, String(m.score)))), ...Array.from({ length: Math.max(0, LOBBY.seats - L.members.length) }, () => h('div', { class: 'p open' }, h('i'), h('span', {}, 'Open slot'))));
}
const loadoutSheet = () => { const box = h('div', { class: 'two' }), paint = () => { box.replaceChildren(...loadouts(paint)); if (screen === 'lobby') subject(); }; paint(); modal('Loadouts', [box], () => { slot = null; if (screen === 'paused') game.kitNext(kit()); room.update(online.card()); draw(); }); };
/** map, mode and every rule on one sheet */
function matchSheet() {
  const box = h('div', { class: 'setup' }), num = <K extends 'mates' | 'foes' | 'rivals' | 'minutes'>(label: string, k: K, opts: [number, string][]) => seg(label, () => S[k], (v) => { S[k] = v; keepSetup(); }, opts), plain = (...n: number[]): [number, string][] => n.map((x) => [x, String(x)]);
  const paint = () => box.replaceChildren(mapPick(() => S.map, (id) => { S.map = id; keepSetup(); }), h('div', { class: 'rules' },
    seg('Mode', () => S.mode, (v) => { S.mode = v; keepSetup(); paint(); }, [['tdm', 'Teams'], ['ffa', 'Free-for-all']]),
    seg('Kills to win', () => S.limit[S.mode], (v) => { S.limit[S.mode] = v; keepSetup(); }, S.mode === 'ffa' ? plain(10, 15, 25, 40) : plain(25, 50, 75, 100)),
    ...(room.hosting ? [seg('Fill with bots', () => (S.mode === 'ffa' ? S.rivals : S.foes && Math.max(S.mates + 1, S.foes)), (v) => { if (S.mode === 'ffa') S.rivals = v; else { S.foes = v; S.mates = Math.max(0, v - 1); } keepSetup(); }, S.mode === 'ffa' ? [[0, 'None'], [3, 'To 4'], [5, 'To 6'], [7, 'To 8']] : [[0, 'None'], [2, '2v2'], [3, '3v3'], [4, '4v4']])] : S.mode === 'ffa' ? [num('Bots', 'rivals', plain(1, 3, 5, 7))] : [num('Your bots', 'mates', plain(0, 1, 2, 3)), num('Enemy bots', 'foes', plain(0, 1, 2, 3, 4))]),
    seg('Bot skill', () => S.skill, (v) => { S.skill = v; keepSetup(); }, [['easy', 'Easy, 75% points'], ['normal', 'Normal']]), num('Time limit', 'minutes', [[5, '5 min'], [10, '10 min'], [0, 'None']])));
  paint(); modal('Match setup', [box], draw);
}

/* ---------- into and out of a match ---------- */
const showLoading = (map: string) => { root.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('img', { src: PICS[map], alt: '' }), h('div', {}, h('h2', {}, mapOf(map).name), h('span', {}, 'Loading')))); root.className = 'on loading-on'; back = () => {}; };
function startMatch() {
  if (room.hosting) return room.go();
  const L = lobby!, map = S.map, rules: Rules = { ...(S.mode === 'ffa' ? FFA : TDM), limit: S.limit[S.mode], seconds: S.minutes ? S.minutes * 60 : Infinity }; L.arrange(S); L.members.forEach((m) => { m.score = m.kills = m.deaths = 0; });
  const begin = () => { screen = 'match'; root.replaceChildren(); root.className = ''; matchBegin(); game.hud.badge = career.myBadge(); game.begin({ map, rules, you: { name: profile.name, team: 0, kit: kit() }, others: L.members.slice(1), skill: S.skill, targets: false }); };
  // building a map takes a moment, so put its picture up first and let the screen draw it
  screen = 'loading'; showLoading(map);
  // nobody goes in until every soldier has arrived: one that hadn't would be invisible
  setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading') begin(); }); }, 120);
}
game.whenOver((m, me) => {
  const L = lobby; if (!L) return; if (room.status !== 'off') online.scores(L, m); else m.players.forEach((p, i) => { const q = L.members[i]; q.kills = p.kills; q.deaths = p.deaths; q.score = m.tally(p).points; });
  if (m.players.length > 1) addMatch({ won: m.winner === me.team, draw: m.winner < 0, kills: me.kills, deaths: me.deaths, headshots: me.headshots, shots: me.shotsFired, hits: me.shotsHit });
  gain = bank(true); void backUp(); if (gain && gain.to.level > gain.from.level) { career.begin(me.kit.guns[0].id); risen = true; }
  leaving = setTimeout(() => { if (room.status !== 'off') return room.again(); if (screen !== 'match') return; game.end(); home(); }, 7000);
});
game.whenRestored(() => studio.relight()); game.whenPaused(() => go('paused'));
function pauseScreen() {
  back = resume;
  return h('div', { class: 'pause' }, h('h2', {}, 'Paused'), h('div', { class: 'menu-list' }, item('Back to the match', resume, '', true), item('Change loadout', () => loadoutSheet(), 'Arrives with your next life'), item('Settings', () => settingsSheet()), item('Report a bug', () => reportSheet()), item('Leave match', () => { const done = modal('Leave this match?', [h('p', {}, room.hosting ? 'You are the host, so this ends it for everyone.' : 'It won’t count on your record. You keep the points you earned.'), h('button', { class: 'go second', onclick: tap(() => { done(); quit(); }) }, 'Leave')]); })));
}
const resume = () => { screen = 'match'; root.replaceChildren(); root.className = ''; game.resume(); };
const quit = () => { clearTimeout(leaving); if (game.state().match.phase === 'live') bank(); if (room.status !== 'off') { room.leave(); lobby = null; } game.end(); if (lobby) { lobby.members.forEach((m) => { m.score = 0; }); go('lobby'); } else go('menu', 'play'); };

function titleScreen() {
  const enter = tap(() => { if (screen !== 'title') return; go('menu', 'play'); if (!profile.named) nameSheet(); }); back = () => {};
  return h('button', { class: 'title', onclick: enter, 'data-first': true, 'aria-label': 'Start GEAR' }, h('b', {}, 'GEAR'), h('span', {}, TOUCH ? 'Tap to start' : 'Press any key'), online.countEl());
}

function draw() {
  const keep = (document.activeElement as HTMLElement | null)?.textContent; for (const n of [...root.children]) if (!n.classList.contains('modal')) n.remove(); listEl = null; root.className = 'on ' + screen;
  const page = screen === 'title' ? titleScreen() : screen === 'rank' ? rankPage() : screen === 'lobby' ? lobbyScreen() : screen === 'paused' ? pauseScreen() : screen === 'menu' ? { play: playTab, loadouts: loadoutTab, operator: operatorTab, stats: statsTab }[tab]() : null;
  if (page) root.prepend(page); if (screen === 'menu' || screen === 'lobby' || screen === 'rank') { subject(); place(); }
  // keep a keyboard or controller user where they were
  if (!TOUCH && page && !root.querySelector('.modal')) { const same = keep && [...page.querySelectorAll('button')].find((b) => b.textContent === keep); ((same as HTMLElement) || page.querySelector<HTMLElement>('[data-first]') || (page.matches('[data-first]') ? page : null))?.focus({ preventScroll: true }); } paintPlayers();
}
/** keep the operator in the gap between the panels */
function place() {
  const box = (q: string) => root.querySelector(q)?.getBoundingClientRect(), l = box('.left'), r = box('.right'), st = box('.stage'); if (!l || !r || !st) return;
  if (view.w < view.h && view.w <= 820) { studio.room = 0.92; studio.offsetX = 0; studio.offsetY = 1 - ((st.top + st.bottom) / view.h); studio.fit = Math.max(0.14, st.height / view.h); }
  else { const a = l.right, b = r.width > 40 && r.left > a ? r.left : view.w; studio.room = (b - a) / view.w; studio.offsetX = ((a + b) / 2 / view.w) * 2 - 1; studio.offsetY = -0.03; studio.fit = Math.min(0.81, ((b - a) / view.h) * 1.25); }
}

/* ---------- running it ---------- */
const nav = new PadNav({ back: () => { const m = root.querySelector('.modal'); if (m) m.dispatchEvent(new Event('close')); else back(); }, tab: (d) => { if (screen !== 'menu' || root.querySelector('.modal')) return; const i = TABS.findIndex(([t]) => t === tab); go('menu', TABS[(i + d + TABS.length) % TABS.length][0]); }, any: () => { if (screen !== 'title') return false; root.querySelector<HTMLElement>('.title')?.click(); return true; } });
addEventListener('keydown', (e) => {
  if (screen === 'match' || screen === 'loading' || (e.target as HTMLElement).matches?.('input[type=text],textarea') && e.key !== 'Escape') return;
  if (screen === 'title') { if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) { e.preventDefault(); root.querySelector<HTMLElement>('.title')?.click(); } return; }
  const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]; if (d) { if (e.target instanceof HTMLInputElement && d[0]) return; e.preventDefault(); document.documentElement.classList.add('keys'); move(...d); } else if (e.key === 'Escape' && !e.repeat) { const m = root.querySelector('.modal'); if (m) m.dispatchEvent(new Event('close')); else back(); }
});
addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'));
game.hud.onScoreTap = () => { game.input.tapBoard = !game.input.tapBoard; };

online.setup({ modal, item, tap, sides: () => S.mode, lobby: () => lobby, setLobby: (l) => { lobby = l; }, screen: () => screen, draw, go: (s) => go(s), home, menu: (why) => { risen = false; lobby = null; go('menu', 'play'); modal('Back at the menu', [h('p', {}, why)]); }, bank: () => { if (game.state().match.phase === 'live') bank(); }, begun: (ticket) => { risen = false; matchBegin(ticket); game.hud.badge = career.myBadge(); }, redraw: () => { if ((screen === 'lobby' || (screen === 'menu' && tab === 'play')) && !root.querySelector('.modal')) draw(); }, stopLeaving: () => clearTimeout(leaving), loading: (map, then) => { screen = 'loading'; showLoading(map); setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading') { screen = 'match'; root.replaceChildren(); root.className = ''; then(); } }); }, 120); } });
addEventListener('pagehide', () => { if (screen === 'match' || screen === 'paused') bank(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && (screen === 'match' || screen === 'paused')) bank(); });
whenChanged(() => { listKey = ''; if (screen === 'menu' && tab === 'stats' && !root.querySelector('.modal')) draw(); });
const wearing = () => profile.loadouts.flatMap((l) => [[l.primary, l.camo1], [l.secondary, l.camo2]] as const).filter(([id, c]) => c && c !== WEAPONS[id].camo).map(([id, c]) => `${id}:${c}`);
export function open() { void startProgress(profile.record, wearing()).then(catchUp); room.connect(); draw(); for (const src of Object.values(PICS)) new Image().src = src; }
export function resized() { if (screen === 'menu' || screen === 'lobby' || screen === 'rank') place(); }
export function step(dt: number) {
  nav.poll(dt, screen !== 'match'); music(screen !== 'match' && screen !== 'paused' && screen !== 'loading'); if (!called && screen !== 'title' && screen !== 'loading' && (menuT += dt) > 1.2) { called = true; game.soldiersHere(); /* start fetching everyone early */ } if (lobby && screen === 'lobby') paintPlayers();
  if (screen === 'match' && (bankT += dt) > 15) { bankT = 0; if (game.state().match.phase === 'live') bank(); } if (screen === 'match' || screen === 'paused') game.advance(dt); else if (screen === 'title') game.flyover((titleT += dt), dt); else if (screen !== 'loading') studio.render(dt);
}
/** tests only: show a match that was started directly */
export const asMatch = () => { screen = 'match'; root.replaceChildren(); root.className = ''; };
export const peek = () => ({ screen, tab, lobby, studio });
