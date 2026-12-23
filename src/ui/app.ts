// Every screen outside the match: title, menu tabs, lobby, settings and pause.
// The look blends Matt's two sketches: operator in the middle and tabs on top, a plain list menu, and the player list with its countdown.
import { h, move, PadNav } from './dom';
import * as game from '../client/game';
import { Studio } from '../art/studio';
import { setQuality, MAXL } from '../art/materials.js';
import { view } from '../art/renderer';
import { OPERATORS, operatorOf } from '../art/operators';
import { MAPS, mapOf } from '../sim/maps';
import { AUGMENTS, EQUIPMENT, GEARS, equipOf, gearOf } from '../sim/kit';
import { LOBBY, Lobby } from '../sim/lobby';
import { PRACTICE, TDM, type Rules } from '../sim/match';
import { CAMOS, PRIMARIES, SECONDARIES, type Weapon } from '../sim/weapons';
import { CUSTOM, READY, active, addMatch, cleanName, clearRecord, gunOf, kit, profile, saveProfile } from '../client/profile';
import { save, settings, type Settings } from '../client/settings';
import { setVolume, sound, unlock } from '../client/audio';
import { music, setMusic } from '../client/music';
import { TOUCH } from '../client/input';

type Tab = 'play' | 'loadouts' | 'operator' | 'stats';
type Screen = 'title' | 'menu' | 'lobby' | 'match' | 'paused' | 'loading';
type Slot = 'primary' | 'secondary' | 'equipment' | 'gear' | 0 | 1 | 2;
const PICS: Record<string, string> = { dockyard: new URL('./maps/dockyard.jpg', import.meta.url).href, stack: new URL('./maps/stack.jpg', import.meta.url).href, baths: new URL('./maps/baths.jpg', import.meta.url).href, store: new URL('./maps/store.jpg', import.meta.url).href };
const TABS: [Tab, string][] = [['play', 'Play'], ['loadouts', 'Loadouts'], ['operator', 'Operator'], ['stats', 'Stats']];
const root = document.getElementById('ui')!, studio = new Studio();
let menuT = 0, called = false;
let screen: Screen = 'title', tab: Tab = 'play', lobby: Lobby | null = null, slot: Slot | null = null, titleT = 0, limit = TDM.limit, back: () => void = () => {}, lastMap = '', fixed = '', drill = 'dockyard', listEl: HTMLElement | null = null, listKey = '', leaving: ReturnType<typeof setTimeout> | undefined;

const tap = (f: () => void) => () => { unlock(); sound.ui(); f(); };
const go = (s: Screen, t: Tab = tab) => { screen = s; tab = t; slot = null; draw(); };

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
const settingsSheet = () => modal('Settings', [
  range('Field of view', 'fov', 60, 100, 1), range('Look speed', 'sens', 0.2, 3, 0.05), seg('Invert look', () => settings.invert, (v) => set('invert', v), [[false, 'Off'], [true, 'On']]), range('Volume', 'volume', 0, 1, 0.05), range('Menu music', 'music', 0, 1, 0.05),
  seg('Graphics', () => settings.graphics, (v) => set('graphics', v), [['auto', 'Auto'], ['0', 'Low'], ['1', 'Med'], ...(MAXL > 1 ? ([['2', 'High'], ['3', 'Ultra']] as [Settings['graphics'], string][]) : [])]), TOUCH ? seg('Auto-fire', () => settings.autoFire, (v) => set('autoFire', v), [[true, 'On'], [false, 'Off']]) : null,
  h('p', { class: 'help' }, TOUCH ? 'Left thumb moves, all the way up sprints. Right thumb looks. Tap the score to see the scoreboard.' : 'WASD move, Shift sprint, C slide or crouch, Space jump and climb, R reload, X or scroll swaps guns, V knife, G equipment, Q GEAR, right click aims, Tab scoreboard, Esc pause. Controllers use the Tactical layout: click the right stick to slide, B for the knife, RB for equipment, LB for GEAR.'),
]);
function nameSheet(then: () => void = () => {}) {
  const i = h('input', { type: 'text', maxLength: 14, value: profile.named ? profile.name : '', placeholder: 'Up to 14 letters', autocomplete: 'off', spellcheck: false, 'aria-label': 'Your name', onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === 'Enter') { e.preventDefault(); done(); } } });
  const done = modal('Your name', [i], () => { profile.name = cleanName(i.value, profile.name); profile.named = true; saveProfile(); if (lobby) lobby.me.name = profile.name; draw(); then(); }); setTimeout(() => i.focus(), 30);
}
const mapCard = (id: string, note = 'Team Deathmatch') => h('div', { class: 'map-card' }, h('img', { src: PICS[id], alt: '' }), h('div', {}, h('b', {}, mapOf(id).name), h('span', {}, note)));
/** a row of small pictures to pick from */
const mapPick = (get: () => string, set: (id: string) => void, any = '') => { const box = h('div', { class: 'map-pick', role: 'group', 'aria-label': 'Map' }), ids = [...(any ? [''] : []), ...MAPS.map((m) => m.id)], paint = () => [...box.children].forEach((c, i) => { const on = ids[i] === get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); for (const id of ids) box.append(h('button', { class: id ? '' : 'any', onclick: tap(() => { set(id); paint(); }) }, id ? h('img', { src: PICS[id], alt: '' }) : null, h('span', {}, id ? mapOf(id).name : any))); paint(); return box; };

/* ---------- loadouts: used by the tab, the lobby and the pause menu ---------- */
function gunFacts(w: Weapon) {
  const bar = (label: string, v: number) => h('div', { class: 'bar' }, h('span', {}, label), h('i', { style: `--v:${Math.round(Math.max(0.05, Math.min(1, v)) * 100)}%` }));
  const hit = w.blast ? w.blast.damage : w.damage * (w.pellets ?? 1); return h('div', { class: 'facts' }, bar('Damage', Math.sqrt(hit / 190)), bar('Fire rate', Math.sqrt(0.058 / w.interval)), bar('Range', w.blast ? 0.4 : w.range / 60), bar('Control', 1 - Math.sqrt(w.recoil[0][0] / 0.075)), bar('Mobility', (w.moveScale - 0.88) / 0.23), h('p', {}, `${w.category}, ${w.magazine} rounds, ${w.reserve} spare${w.silenced ? '. Silenced: stays off the radar' : ''}`));
}
function loadouts(changed: () => void) {
  const custom = profile.active < CUSTOM, L = active(), pick = (i: number) => { profile.active = i; slot = null; saveProfile(); changed(); };
  const list = h('div', { class: 'list' }, ...profile.loadouts.map((l, i) => h('button', { class: 'item' + (profile.active === i ? ' on' : ''), 'data-first': profile.active === i, onclick: tap(() => pick(i)) }, h('span', {}, l.name), h('small', {}, gunOf(l, 'primary').name))), h('h3', {}, 'Ready-made'), ...READY.map((l, i) => h('button', { class: 'item' + (profile.active === CUSTOM + i ? ' on' : ''), onclick: tap(() => pick(CUSTOM + i)) }, h('span', {}, l.name), h('small', {}, gunOf(l, 'primary').name))));
  const name: HTMLElement = custom ? h('input', { type: 'text', class: 'rename', maxLength: 16, value: L.name, 'aria-label': 'Loadout name', spellcheck: false, onchange: (e: Event) => { L.name = cleanName((e.target as HTMLInputElement).value, `Loadout ${profile.active + 1}`, 16); saveProfile(); changed(); } }) : h('b', { class: 'rename' }, L.name);
  const gun = (k: 'primary' | 'secondary', label: string, all: Weapon[]) => {
    const open = slot === k, w = gunOf(L, k), c = k === 'primary' ? 'camo1' : 'camo2', keep = () => { saveProfile(); changed(); };
    return [h('button', { class: 'slot-row' + (open ? ' on' : ''), 'aria-expanded': String(open), onclick: tap(() => { slot = open ? null : k; changed(); }) }, h('small', {}, label), h('span', {}, w.name)), open && h('div', { class: 'options' },
      custom ? [all.length > 1 && h('div', { class: 'choices' }, ...all.map((g) => h('button', { class: g.id === w.id ? 'on' : '', 'aria-pressed': String(g.id === w.id), onclick: tap(() => { L[k] = g.id; L[c] = undefined; keep(); }) }, g.name))), h('div', { class: 'camos', role: 'group', 'aria-label': 'Camo' }, ...CAMOS.map(([id, name]) => h('button', { class: `${id}${w.camo === id ? ' on' : ''}`, 'aria-pressed': String(w.camo === id), onclick: tap(() => { L[c] = id; keep(); }) }, name)))] : h('p', {}, 'Ready-made loadouts can’t be changed. Pick one of your own to edit.'), gunFacts(w))];
  };
  const about = (name: string, text: string, on: boolean, f: () => void) => h('button', { class: 'about' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: tap(f) }, h('b', {}, name), h('small', {}, text));
  const opener = (k: Slot, label: string, value: string, body: () => (HTMLElement | null)[]) => { const open = slot === k; return [h('button', { class: 'slot-row' + (open ? ' on' : ''), 'aria-expanded': String(open), onclick: tap(() => { slot = open ? null : k; changed(); }) }, h('small', {}, label), h('span', { class: value === 'Empty' ? 'none' : '' }, value)), open && h('div', { class: 'options' }, ...body())]; };
  const keep = () => { saveProfile(); changed(); }, locked = 'Ready-made loadouts can’t be changed. Pick one of your own to edit.';
  const equip = opener('equipment', 'Equipment', equipOf(L.equipment).name, () => (custom ? EQUIPMENT.map((e) => about(e.name, e.about, e.id === L.equipment, () => { L.equipment = e.id; keep(); })) : [h('p', {}, equipOf(L.equipment).about), h('p', {}, locked)]));
  const rig = opener('gear', 'GEAR', gearOf(L.gear).name, () => (custom ? [h('p', {}, 'One use per life.'), ...GEARS.map((g) => about(g.name, g.about, g.id === L.gear, () => { L.gear = g.id; keep(); }))] : [h('p', {}, gearOf(L.gear).about), h('p', {}, locked)]));
  // one already used in another slot trades places with this one; tapping the chosen one takes it out
  const aug = (n: 0 | 1 | 2) => { const cur = AUGMENTS.find((a) => a.id === L.augments[n]); return opener(n, `Augment ${n + 1}`, cur?.name ?? 'Empty', () => (custom ? (['Peripheral', 'Field Craft'] as const).flatMap((g) => [h('h4', {}, g), ...AUGMENTS.filter((a) => a.group === g).map((a) => { const at = L.augments.indexOf(a.id); return about(a.name + (at >= 0 && at !== n ? ` (in slot ${at + 1})` : ''), a.about, at === n, () => { if (at === n) L.augments[n] = null; else { if (at >= 0) L.augments[at] = L.augments[n]; L.augments[n] = a.id; } keep(); }); })]) : [cur ? h('p', {}, cur.about) : null, h('p', {}, locked)])); };
  return [list, h('div', { class: 'detail' }, name, ...gun('primary', 'Primary', PRIMARIES), ...gun('secondary', 'Secondary', SECONDARIES), ...equip, ...rig, ...aug(0), ...aug(1), ...aug(2))];
}
const subject = () => { studio.op = profile.operator; studio.carry(gunOf(active(), 'primary')); studio.show(slot === 'primary' || slot === 'secondary' ? gunOf(active(), slot) : null); };

/* ---------- screens ---------- */
function frame(left: (HTMLElement | null)[], right: (HTMLElement | null)[], cls = '') {
  const tabs = h('nav', {}, ...TABS.map(([t, label]) => h('button', { class: screen === 'menu' && tab === t ? 'on' : '', 'aria-current': screen === 'menu' && tab === t ? 'page' : false, onclick: tap(() => { if (lobby && screen === 'lobby') return leaveAsk(() => go('menu', t)); go('menu', t); }) }, label)));
  return h('div', { class: 'frame ' + cls }, h('header', {}, h('b', { class: 'logo' }, 'GEAR'), tabs, h('div', { class: 'who' }, h('button', { class: 'me', onclick: tap(() => nameSheet()), title: 'Change your name' }, profile.name), h('button', { class: 'cog', 'aria-label': 'Settings', onclick: tap(() => settingsSheet()) }, 'Settings'))), h('section', { class: 'left' }, ...left), h('div', { class: 'stage', onpointerdown: spin }), h('section', { class: 'right' }, ...right));
}
function spin(e: Event) { const s = e as PointerEvent, n = s.currentTarget as HTMLElement; let x = s.clientX; n.setPointerCapture(s.pointerId); const mv = (q: PointerEvent) => { studio.drag(q.clientX - x); x = q.clientX; }, up = () => { n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); }; n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); }

let newest = 1; const mapPreview = () => mapCard(MAPS[newest++ % MAPS.length].id, `One of ${MAPS.length} maps`);
function playTab() {
  back = () => go('title');
  return frame([h('div', { class: 'menu-list' }, item('Private match', () => openLobby(), '4v4 Team Deathmatch with bots', true), item('Public match', null, 'Coming with online play'), item('Practice', () => practiceSheet(), 'Any map, with targets or bots'))], [mapPreview()]);
}
function practiceSheet() {
  let bots = 0, targets = true; const done = modal('Practice', [mapPick(() => drill, (id) => { drill = id; }), seg('Targets', () => targets, (v) => { targets = v; }, [[true, 'On'], [false, 'Off']]), seg('Enemy bots', () => bots, (v) => { bots = v; }, [[0, 'None'], [1, '1'], [3, '3'], [5, '5']]), seg('Bot skill', () => settings.skill, (v) => set('skill', v), [['easy', 'Easy'], ['normal', 'Normal']]), h('button', { class: 'go second', onclick: tap(() => { done(); start(PRACTICE, bots, targets, drill); }) }, 'Drop in')]);
}
function statsTab() {
  back = () => go('menu', 'play'); const r = profile.record, pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : 'None yet'), big = (v: string, l: string) => h('div', { class: 'big' }, h('b', {}, v), h('span', {}, l)), line = (l: string, v: string | number) => h('div', { class: 'line' }, h('span', {}, l), h('b', {}, String(v)));
  return frame([h('h2', {}, `${profile.name}’s record`), r.matches ? h('div', { class: 'bigs' }, big(r.deaths ? (r.kills / r.deaths).toFixed(2) : String(r.kills), 'Kills per death'), big(String(r.wins), r.wins === 1 ? 'Win' : 'Wins')) : h('p', { class: 'help' }, 'Finish a private match and your numbers show up here.')], [h('div', { class: 'lines' }, line('Matches', r.matches), line('Wins', r.wins), line('Losses', r.losses), r.draws ? line('Draws', r.draws) : null, line('Win rate', pct(r.wins, r.matches)), line('Kills', r.kills), line('Deaths', r.deaths), line('Headshot kills', r.headshots), line('Accuracy', pct(r.hits, r.shots))), h('p', { class: 'help' }, 'Saved on this device. Practice doesn’t count.'), r.matches ? h('button', { class: 'quiet', onclick: tap(() => { const done = modal('Clear your record?', [h('p', {}, 'This can’t be undone.'), h('button', { class: 'go second', onclick: tap(() => { clearRecord(); done(); draw(); }) }, 'Clear it')]); }) }, 'Clear record') : null]);
}
function operatorTab() {
  back = () => go('menu', 'play'); const O = operatorOf(profile.operator);
  return frame([h('div', { class: 'list' }, ...OPERATORS.map((o) => h('button', { class: 'item' + (o === O ? ' on' : ''), 'aria-pressed': String(o === O), onclick: tap(() => { profile.operator = o.id; saveProfile(); draw(); }) }, o.name, h('small', {}, o.role))))], [h('div', { class: 'detail bio' }, h('h2', {}, O.name), h('p', {}, O.about), h('p', { class: 'help' }, 'Looks only. Every operator plays the same. Drag to turn them round.'))]);
}
function loadoutTab() { back = () => (slot ? ((slot = null), draw()) : go('menu', 'play')); const [a, b] = loadouts(draw); return frame([a], [b]); }

/* ---------- lobby ---------- */
function openLobby() { lobby = new Lobby(profile.name, MAPS.map((m) => ({ id: m.id, name: m.name }))); lobby.setBots(settings.bots); go('lobby'); }
function leaveAsk(then: () => void) { const done = modal('Leave the lobby?', [h('button', { class: 'go second', onclick: tap(() => { done(); lobby = null; then(); }) }, 'Leave')]); }
function lobbyScreen() {
  const L = lobby!; back = () => leaveAsk(() => go('menu', 'play')); listKey = ''; listEl = h('div', { class: 'players' });
  const votes = L.tally(), mapBox = fixed ? mapCard(fixed, 'Team Deathmatch') : h('div', { class: 'vote' }, h('h3', {}, 'Vote for the next map'), h('div', { class: 'votes' }, ...L.choices.map((id, i) => h('button', { class: L.choiceOf(0) === i ? 'on' : '', 'aria-pressed': String(L.choiceOf(0) === i), onclick: tap(() => { L.vote(0, i); draw(); }) }, h('img', { src: PICS[id], alt: '' }), h('span', {}, mapOf(id).name), h('small', {}, votes[i] === 1 ? '1 vote' : `${votes[i]} votes`)))));
  return frame([
    h('div', { class: 'menu-list' }, item(L.countdown === null ? 'Start match' : 'Start now', () => startMatch(), '', true), L.countdown !== null ? item(L.held ? 'Resume countdown' : 'Hold countdown', () => { L.held = !L.held; draw(); }) : null, item('Edit loadout', () => loadoutSheet(), active().name), item('Match settings', () => matchSheet()), item('Invite friends', null, 'Coming with online play'), item('Leave lobby', () => leaveAsk(() => go('menu', 'play')))), mapBox,
  ], [listEl], 'in-lobby');
}
function paintPlayers() {
  if (!listEl || !lobby) return; const L = lobby, head = L.countdown === null ? 'Waiting to start' : L.held ? 'Countdown held' : `Intermission: ${Math.ceil(L.countdown)}s`, key = head + JSON.stringify(L.members) + profile.name; if (key === listKey) return; listKey = key;
  const mine = L.me.team; listEl.replaceChildren(h('div', { class: 'top' }, h('span', {}, head), h('span', {}, 'Score')), ...L.sorted().map((m) => h('div', { class: 'p ' + (m === L.me ? 'self ' : '') + (m.team === mine ? 'mate' : 'foe') }, h('i'), h('span', {}, m.name), m.bot && h('small', {}, 'Bot'), h('b', {}, String(m.score)))), ...Array.from({ length: Math.max(0, LOBBY.seats - L.members.length) }, () => h('div', { class: 'p open' }, h('i'), h('span', {}, 'Open slot'))));
}
const loadoutSheet = () => { const box = h('div', { class: 'two' }), paint = () => { box.replaceChildren(...(loadouts(paint) as HTMLElement[])); if (screen === 'lobby') subject(); }; paint(); modal('Loadouts', [box], () => { slot = null; if (screen === 'paused') game.kitNext(kit()); draw(); }); };
const matchSheet = () => modal('Match settings', [seg('Bots', () => settings.bots, (v) => { set('bots', v); lobby?.setBots(v); }, [[1, '1'], [3, '3'], [5, '5'], [7, '7']]), seg('Bot skill', () => settings.skill, (v) => set('skill', v), [['easy', 'Easy'], ['normal', 'Normal']]), seg('Kills to win', () => limit, (v) => { limit = v; }, [[25, '25'], [50, '50'], [75, '75']]), h('h3', { class: 'flat' }, 'Map'), mapPick(() => fixed, (id) => { fixed = id; }, 'Vote')], draw);

/* ---------- into and out of a match ---------- */
function startMatch() { const L = lobby!; L.countdown = null; lastMap = fixed || L.pickMap(); L.members.forEach((m) => { m.score = m.kills = m.deaths = 0; }); start({ ...TDM, limit }, 0, false, lastMap); }
function start(rules: Rules, practiceBots: number, targets: boolean, map: string) {
  const L = rules.mode === 'tdm' ? lobby! : null, begin = () => {
    screen = 'match'; root.replaceChildren(); root.className = '';
    game.begin({ map, rules, you: { name: profile.name, team: L ? L.me.team : 0, kit: kit() }, others: L ? L.members.slice(1) : ['Marlowe', 'Okafor', 'Reyes', 'Lindqvist', 'Tanaka'].slice(0, practiceBots).map((name) => ({ name, team: 1 })), skill: settings.skill, targets });
  };
  if (game.mapNow() === map && game.soldiersHere()) return begin();
  // building a map takes a moment, so put its picture up first and let the screen draw it
  screen = 'loading'; root.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('img', { src: PICS[map], alt: '' }), h('div', {}, h('h2', {}, mapOf(map).name), h('span', {}, 'Loading')))); root.className = 'on loading-on'; back = () => {};
  // nobody goes in until every soldier has arrived: one that hadn't would be invisible
  setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading') begin(); }); }, 120);
}
game.whenOver((m, me) => {
  const L = lobby; if (!L) return; m.players.forEach((p, i) => { const q = L.members[i]; q.kills = p.kills; q.deaths = p.deaths; q.score = p.kills * 100; });
  addMatch({ won: m.winner === me.team, draw: m.winner < 0, kills: me.kills, deaths: me.deaths, headshots: me.headshots, shots: me.shotsFired, hits: me.shotsHit });
  leaving = setTimeout(() => { if (screen !== 'match') return; game.end(); L.intermission(lastMap); go('lobby'); }, 7000);
});
game.whenPaused(() => go('paused'));
function pauseScreen() {
  const tdm = game.state().match.rules.mode === 'tdm'; back = resume;
  return h('div', { class: 'pause' }, h('h2', {}, 'Paused'), h('div', { class: 'menu-list' }, item('Back to the match', resume, '', true), item('Change loadout', () => loadoutSheet(), 'Arrives with your next life'), item('Settings', () => settingsSheet()), item(tdm ? 'Leave match' : 'Leave practice', () => { if (!tdm) return quit(); const done = modal('Leave this match?', [h('p', {}, 'It won’t count on your record.'), h('button', { class: 'go second', onclick: tap(() => { done(); quit(); }) }, 'Leave')]); })));
}
const resume = () => { screen = 'match'; root.replaceChildren(); root.className = ''; game.resume(); };
const quit = () => { clearTimeout(leaving); game.end(); if (lobby) { lobby.members.forEach((m) => { m.score = 0; }); go('lobby'); } else go('menu', 'play'); };

function titleScreen() {
  const enter = tap(() => { if (screen !== 'title') return; if (profile.named) go('menu', 'play'); else { go('menu', 'play'); nameSheet(); } }); back = () => {};
  return h('button', { class: 'title', onclick: enter, 'data-first': true, 'aria-label': 'Start GEAR' }, h('b', {}, 'GEAR'), h('span', {}, TOUCH ? 'Tap to start' : 'Press any key'));
}

function draw() {
  const keep = (document.activeElement as HTMLElement | null)?.textContent; for (const n of [...root.children]) if (!n.classList.contains('modal')) n.remove(); listEl = null; root.className = 'on ' + screen;
  const page = screen === 'title' ? titleScreen() : screen === 'lobby' ? lobbyScreen() : screen === 'paused' ? pauseScreen() : screen === 'menu' ? { play: playTab, loadouts: loadoutTab, operator: operatorTab, stats: statsTab }[tab]() : null;
  if (page) root.prepend(page); if (screen === 'menu' || screen === 'lobby') { subject(); place(); }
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
  if (screen === 'match' || screen === 'loading' || (e.target as HTMLElement).matches?.('input[type=text]')) return;
  if (screen === 'title') { if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) { e.preventDefault(); root.querySelector<HTMLElement>('.title')?.click(); } return; }
  const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]; if (d) { if (e.target instanceof HTMLInputElement && d[0]) return; e.preventDefault(); document.documentElement.classList.add('keys'); move(...d); } else if (e.key === 'Escape' && !e.repeat) { const m = root.querySelector('.modal'); if (m) m.dispatchEvent(new Event('close')); else back(); }
});
addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'));
game.hud.onScoreTap = () => { game.input.tapBoard = !game.input.tapBoard; };

export function open() { draw(); for (const src of Object.values(PICS)) new Image().src = src; }
export function resized() { if (screen === 'menu' || screen === 'lobby') place(); }
export function step(dt: number) {
  nav.poll(dt, screen !== 'match'); music(screen !== 'match' && screen !== 'paused' && screen !== 'loading'); if (!called && screen !== 'title' && screen !== 'loading' && (menuT += dt) > 1.2) { called = true; game.soldiersHere(); /* start fetching everyone early */ } if (lobby && screen === 'lobby') { const n = lobby.countdown; if (lobby.tick(root.querySelector('.modal') ? 0 : dt)) { startMatch(); return; } if (n !== null && lobby.countdown !== null && Math.ceil(n) !== Math.ceil(lobby.countdown) && lobby.countdown < 3) sound.tick(); paintPlayers(); }
  if (screen === 'match' || screen === 'paused') game.advance(dt); else if (screen === 'title') game.flyover((titleT += dt), dt); else if (screen !== 'loading') studio.render(dt);
}
/** tests only: show a match that was started directly */
export const asMatch = () => { screen = 'match'; root.replaceChildren(); root.className = ''; };
export const peek = () => ({ screen, tab, lobby, studio });
