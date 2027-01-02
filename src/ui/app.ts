// Every screen outside the match: title, menu tabs, lobby, settings and pause.
// The look blends Matt's two sketches: operator in the middle and tabs on top, a plain list menu, and the player list with its countdown.
import { solo } from '../sim/match';
import { STEPS } from '../sim/ladder';
import { falls, forgive, lent } from '../client/lent';
import { h, move, PadNav } from './dom';
import { ask, closeSheets, focused, item, main, modal, narrow, refocus, repaint, row, seg, svg, tabs, tap, topSheet } from './parts';
import { at, editor, landing, mini, pins, shut, stepOut, streakPage } from './loadouts';
import * as game from '../client/game';
import { Studio } from '../art/studio';
import { setQuality, MAXL } from '../art/materials.js';
import { view } from '../art/renderer';
import { OPERATORS, operatorOf } from '../art/operators';
import { MAPS, mapOf } from '../sim/maps';
import { LIMITS, LOBBY, Lobby, rulesFor, type Member, type Mode, type Setup } from '../sim/lobby';
import { INSANITY_RULES, type Match } from '../sim/match';
import { RUN_VERSION, type RunResult } from '../sim/insanity';
import { INSANE_MAPS } from '../sim/insanity_spots';
import { addRun, runs } from '../client/runs';
import { short } from '../client/insanityview';
import type { Player } from '../sim/player';
import type { Summary } from '../sim/levels';
import { matchBank, matchBegin, start as startProgress, whenChanged, type Gain } from '../client/progress';
import { backUp, catchUp } from '../client/backup';
import * as career from './career';
import { gunsAhead } from '../art/gunpic';
import { actionIcon, equipIcon, gearIcon, partIcon, streakIcon } from './icons';
import { partOf, type PartId } from '../sim/parts';
import { PRIMARIES, SECONDARIES, WEAPONS, camoName, withCamo, type Camo } from '../sim/weapons';
import { active, addMatch, addTime, cleanName, clearRecord, fittedNow, gunOf, kit, profile, saveProfile, sceneOn, skinOn, tintOn } from '../client/profile';
import { save, settings, type Settings } from '../client/settings';
import { setVolume, sound } from '../client/audio';
import { cue, music, setMusic } from '../client/music';
import { TOUCH } from '../client/input';
import { room } from '../net/room';
import { plain } from '../net/people';
import * as online from './online';
import { newsBody, reportBody, unread } from './news';
import { casesTab, dressing, nameColours, onSale, saleBanner, whenWorn } from './cases';
import { PICS } from './pics';
import { worn } from '../sim/cases';
import { dailyMatch, caseReady } from '../client/progress';
import { dailyChip, greet } from './daily';
import type { Challenge } from '../sim/daily';
import { paintName } from '../client/tint';
import { invitations, partyPanel } from './friends';

type Tab = 'play' | 'loadouts' | 'streaks' | 'operator' | 'cases' | 'stats';
type Screen = 'title' | 'menu' | 'lobby' | 'match' | 'paused' | 'loading' | 'rank' | 'results' | 'insanity' | 'ranout';

const TABS: [Tab, string][] = [['play', 'Play'], ['loadouts', 'Loadouts'], ['streaks', 'Streaks'], ['operator', 'Operator'], ['cases', 'Cases'], ['stats', 'Stats']];
const root = document.getElementById('ui')!, studio = new Studio();
let menuT = 0, called = false;
let screen: Screen = 'title', tab: Tab = 'play', lobby: Lobby | null = null, invite = '', titleT = 0, back: () => void = () => {}, listEl: HTMLElement | null = null, listKey = '', leaving: ReturnType<typeof setTimeout> | undefined;

const go = (s: Screen, t: Tab = tab) => { screen = s; tab = t; shut(); at.left = ''; draw(); if (s === 'menu' && !topSheet() && !safeMode()) greet(() => { if (screen === 'menu') draw(); }); };

/* ---------- pieces ---------- */
function range(label: string, k: 'fov' | 'sens' | 'volume' | 'music', min: number, max: number, step: number, note = '') {
  const o = h('output'), text = () => { o.textContent = k === 'volume' || k === 'music' ? Math.round(settings[k] * 100) + '%' : k === 'sens' ? settings.sens.toFixed(2) : String(settings[k]); }, i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label, oninput: () => { set(k, +i.value); text(); } }); i.value = String(settings[k]); text(); return row(label, h('div', { class: 'v' }, i, o), note);
}
function set<K extends keyof Settings>(k: K, v: Settings[K]) { settings[k] = v; save(); if (k === 'volume') setVolume(settings.volume); if (k === 'volume' || k === 'music') setMusic(settings.music, settings.volume); if (k === 'graphics') { const g = settings.graphics; if (g !== 'auto') forgive(); setQuality(g === 'auto' || g === 'lite' ? g : +g); } }
/** the graphics settings, lightest first. Phones stop at Medium */
const GFX = (): [Settings['graphics'], string][] => [['auto', 'Auto'], ['lite', 'Ultra-Light'], ['0', 'Low'], ['1', 'Medium'], ...(MAXL > 1 ? ([['2', 'High'], ['3', 'Ultra']] as [Settings['graphics'], string][]) : [])];
const gfxName = (g: Settings['graphics']) => GFX().find(([k]) => k === g)?.[1] ?? 'Auto';
/** a console player may pick any setting, after being told what it risks. Everyone else just gets it */
function pickGraphics(v: Settings['graphics'], after: () => void) {
  if (lent().small && v !== 'lite' && v !== 'auto' && v !== settings.graphics) return ask('Higher graphics on Xbox', `${gfxName(v)} asks a lot more of the console than Ultra-Light, the setting made for Xbox. The game may stutter or slow down, and Edge may close it. You can come back here and switch any time.`, `Use ${gfxName(v)} anyway`, 'Keep it as it is', () => { set('graphics', v); after(); });
  set('graphics', v); after();
}
/** after a crash on a setting someone picked: offer the safe one, once. True when it asked */
let offered = false;
function safeMode() {
  const g = settings.graphics, start = !!lent().crashed; if (offered || g === 'lite' || g === 'auto' || !(start || falls() > 0)) return false; offered = true; let keep = false;
  const k = h('button', { class: 'plain', 'data-k': 'keep graphics', onclick: tap(() => { keep = true; forgive(); done(); }) }, start ? `Try ${gfxName(g)} next time` : `Keep ${gfxName(g)}`);
  const done = modal('GEAR closed unexpectedly', [h('p', {}, `Last time ${start ? 'it stopped while starting up' : 'the graphics gave out'} on ${gfxName(g)}. Ultra-Light is the steadiest setting${lent().small ? ' on Xbox' : ''}${start ? ', and this visit is using it' : ''}.`)], () => { if (!keep) set('graphics', 'lite'); if (screen === 'menu') draw(); }, { done: 'Switch to Ultra-Light', also: k, cls: 'ask' });
  return true;
}
/** the only place that says which button does what. The match itself shows pictures and nothing else */
const TOUCHES: [string, string, string][] = [[actionIcon('fire'), 'Fire', 'Auto-fire also shoots when you hold your aim on someone'], [actionIcon('aim'), 'Aim', 'Tap on, tap off'], [actionIcon('jump'), 'Jump and climb', 'On a wall it lets you drop'], [actionIcon('slide'), 'Crouch', 'Slide, if you are sprinting'], [equipIcon('frag'), 'Equipment', 'Hold, then let go to throw'], [gearIcon('boots'), 'GEAR', 'Once per life'], [streakIcon('overwatch'), 'Killstreaks', 'Under the map. Tap one when it lights up. One from a crate sits beside them'], [actionIcon('knife'), 'Knife', 'Shows up when an enemy is close'], ['', 'Rounds left', 'Tap to reload'], ['', 'Gun name', 'Tap to swap guns. Hold for the knife in hand'], ['', 'Score', 'Tap for the scoreboard'], ['', 'Left thumb', 'Move. All the way up sprints'], ['', 'Right thumb', 'Look, also from any button']];
/** the same guide for the one-button set */
const ONE: [string, string, string][] = [[actionIcon('fire'), 'Fire', 'Tap to shoot from the hip. Hold to aim and keep shooting. With a scope, hold to look and let go to shoot'], [actionIcon('jump'), 'Action', 'Jump. Standing still, hold it to crouch'], [actionIcon('climb'), 'Action, at a ledge', 'Climb'], [actionIcon('slide'), 'Action, while running', 'Slide'], [actionIcon('knife'), 'Action, near an enemy', 'Knife'], ...TOUCHES.filter(([, a]) => !['Fire', 'Aim', 'Jump and climb', 'Crouch', 'Knife', 'Left thumb', 'Right thumb'].includes(a)), ['', 'Left thumb', 'Move. A normal push runs, a gentle one walks'], ['', 'Right thumb', 'Look, also from any button. A quick swipe turns further']];
const KEYS: [string, string, string][] = [['Move', 'W A S D', 'Left stick'], ['Look', 'Mouse', 'Right stick'], ['Fire', 'Left click', 'RT'], ['Aim', 'Right click', 'LT'], ['Sprint', 'Shift', 'Click left stick'], ['Jump and climb', 'Space', 'A'], ['Slide or crouch', 'C', 'Click right stick'], ['Reload', 'R', 'X'], ['Swap guns', 'X or wheel', 'Tap Y'], ['Quick knife', 'V', 'B'], ['Knife in hand, or away', 'B', 'Hold Y'], ['Inspect your weapon', 'I', 'D-pad down'], ['Equipment', 'G', 'RB'], ['GEAR', 'Q', 'LB'], ['Killstreaks', '3, 4, 5. From a crate: 6. Singularity: 7', 'D-pad right: biggest, left: first'], ['Cancel a placement', 'Esc or right click', 'B'], ['Scoreboard', 'Tab', 'View or D-pad up'], ['Pause', 'Esc', 'Menu']];
const buttons = () => h('div', { class: 'controls' }, ...(TOUCH ? (settings.thumbs === 'one' ? ONE : TOUCHES).map(([i, a, b]) => h('div', { class: 'ctl' }, svg(i), h('b', {}, a), h('span', {}, b))) : [h('div', { class: 'ctl key head' }, h('span', {}, ''), h('span', {}, 'Keyboard'), h('span', {}, 'Controller')), ...KEYS.map(([a, b, c]) => h('div', { class: 'ctl key' }, h('b', {}, a), h('span', {}, b), h('span', {}, c)))]));
type Page = 'aim' | 'sound' | 'graphics' | 'buttons'; let page: Page = 'aim';
function settingsSheet() {
  const box = h('div', { class: 'settings' }), onOff: [boolean, string][] = [[true, 'On'], [false, 'Off']], paint = () => repaint(box, tabs<Page>([['aim', 'Controls'], ['sound', 'Sound'], ['graphics', 'Graphics'], ['buttons', TOUCH ? 'Button guide' : 'Button list']], page, (v) => { page = v; paint(); }), h('div', { class: 'rows' }, ...(page === 'aim' ? [
    range('Look speed', 'sens', 0.2, 3, 0.05, 'Higher turns you faster.'), TOUCH ? seg('Thumb buttons', () => settings.thumbs, (v) => { set('thumbs', v); paint(); }, [['all', 'All'], ['one', 'One action button']], settings.thumbs === 'one' ? 'One button climbs, slides, knifes or jumps, and shows which. Hold fire to aim.' : 'Every action has its own button.') : null, TOUCH ? seg('Auto-fire', () => settings.autoFire, (v) => set('autoFire', v), onOff, 'Shoots by itself while your aim is on an enemy.') : null, seg('Invert look', () => settings.invert, (v) => set('invert', v), onOff, 'On: pulling down looks up.'), range('Field of view', 'fov', 60, 100, 1, 'Higher shows more to each side. Everything looks a little smaller.')]
    : page === 'sound' ? [range('Volume', 'volume', 0, 1, 0.05, 'Everything in the game.'), range('Music', 'music', 0, 1, 0.05, 'Menus, and the start and end of a match.')]
    : page === 'graphics' ? [seg('Quality', () => settings.graphics, (v) => pickGraphics(v, paint), GFX(), lent().small ? 'Ultra-Light is made for Xbox, and Auto picks it. Anything higher may stutter or make Edge close the game.' : 'Auto picks what runs smoothly here. Ultra-Light is the lightest of all. If a match stutters, try a lower one.')] : [buttons()])), page === 'buttons' ? null : h('p', { class: 'help' }, 'Changes are saved straight away.'), h('div', { class: 'about' }, h('h3', {}, 'About'), h('p', { class: 'help' }, 'Public matches always start full. Computer players take any place nobody has claimed.')));
  paint(); modal('Settings', [box], () => {}, { cls: 'tall' });
}
function nameSheet(then: () => void = () => {}) {
  const i = h('input', { type: 'text', maxLength: 14, value: profile.named ? profile.name : '', placeholder: 'Up to 14 letters', autocomplete: 'off', spellcheck: false, 'aria-label': 'Your name', onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === 'Enter') { e.preventDefault(); done(); } } });
  const done = modal(profile.named ? 'Your name' : 'What should we call you?', [i, h('p', { class: 'help' }, 'Other players see this. Change it any time by pressing your name at the top.'), h('h3', { class: 'tint-head' }, 'Name color', h('small', {}, 'From GEAR Cases')), nameColours(draw), profile.named ? null : h('button', { class: 'plain', onclick: tap(() => { done(); career.backup(host, true); }) }, 'Played before? Enter your backup code')], () => { profile.name = cleanName(i.value, profile.name); profile.named = true; saveProfile(); if (lobby) lobby.me.name = profile.name; room.update(online.card()); draw(); then(); }, { done: profile.named ? 'Save' : 'Continue' }); setTimeout(() => i.focus(), 30);
}
/** the match about to be played: where, and by which rules. With `change` the whole card opens Match setup */
const mapCard = (id: string, note: string, change?: () => void) => h(change ? 'button' : 'div', { class: 'map-card', 'data-k': 'map', onclick: change && tap(change) }, h('img', { src: PICS[id], alt: '' }), h('div', {}, h('b', {}, mapOf(id).name), h('span', {}, note)), change && h('em', {}, 'Change'));
/** a row of small pictures to pick from */
/** each map in one line */
const ABOUT: Record<string, string> = {
  dockyard: 'A container port that loads itself.', stack: 'A server tower that never stopped growing.', baths: 'Old city baths, drained and rewired.', store: 'A discount store with the lights still on.', office: 'An office that kept working after everyone left.',
  mayday: 'A crashed plane on a closed city street.', rise: 'Two hospital buildings and the street between them.', mujin: 'A station quarter run without people.', junction: 'The next town up the line. The change already reached it.', lastcall: 'Harlow, the last normal town. It is next.', op55: 'Fab 55, a chip plant on the coast, raided five years ago.',
};
const mapPick = (get: () => string, set: (id: string) => void) => { const about = h('p', { class: 'map-about', 'aria-live': 'polite' }), box = h('div', { class: 'map-pick', role: 'group', 'aria-label': 'Map' }), paint = () => [...box.children].forEach((c, i) => { const on = MAPS[i].id === get(); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); if (on) about.textContent = ABOUT[MAPS[i].id] ?? ''; }); for (const m of MAPS) box.append(h('button', { onclick: tap(() => { set(m.id); paint(); }) }, h('img', { src: PICS[m.id], alt: '' }), h('span', {}, m.name))); paint(); return [box, about]; };

const subject = () => { if (screen === 'rank') { const t = career.trying(), w = withCamo(t.gun, t.camo); studio.show(w); return; } const k = screen === 'menu' && tab === 'loadouts' && !narrow() ? at.slot : null; studio.op = profile.operator; studio.skin = skinOn(); studio.backdrop(sceneOn() ? PICS[sceneOn()] : ''); studio.carry(gunOf(active(), 'primary')); studio.show(k === 'primary' || k === 'secondary' ? career.wishing(gunOf(active(), k)) : null); };

/* ---------- screens ---------- */
type Kids = (HTMLElement | null)[];
interface Look { cls?: string; /** a tab has none. Any other screen says what it is, and how to get out */ title?: string; out?: string; left: Kids; right?: Kids; /** the yellow button, always in the same place */ foot?: Kids }
function frame(o: Look) {
  const menu = h('nav', {}, ...TABS.map(([t, label]) => h('button', { class: (tab === t ? 'on' : '') + (t === 'cases' && caseReady() ? ' ready' : ''), 'data-k': 'nav ' + t, 'aria-current': tab === t ? 'page' : false, onclick: tap(() => go('menu', t)) }, label, t === 'cases' && onSale() ? h('i', { class: 'off', 'aria-label': 'Sale on' }, 'Sale') : null))), r = career.climb();
  const me = h('button', { class: 'me', 'data-k': 'me', title: 'Change your name and its color', 'aria-label': `${profile.name}, level ${r.level}. Change your name and its color`, onclick: tap(() => nameSheet()) }, svg(career.myBadge(), 'mark-rank'), h('div', {}, paintName(h('b', {}, profile.name), tintOn()), h('i', { class: 'thin', style: `--v:${r.share}%` })));
  return h('div', { class: 'frame ' + (o.cls ?? '') }, h('header', {}, ...(o.title ? [h('button', { class: 'back', 'data-k': 'out', onclick: tap(() => back()) }, o.out ?? 'Back'), h('h1', {}, o.title)] : [h('b', { class: 'logo' }, 'GEAR'), menu]), h('div', { class: 'who' }, me, h('button', { class: 'cog', 'data-k': 'cog', onclick: tap(settingsSheet) }, 'Settings'))),
    h('div', { class: 'stage', onpointerdown: spin }), h('div', { class: 'body' }, h('section', { class: 'left' }, ...o.left), h('section', { class: 'right' }, ...(o.right ?? []))), o.foot?.length ? h('div', { class: 'foot' }, ...o.foot) : null);
}
function spin(e: Event) { const s = e as PointerEvent, n = s.currentTarget as HTMLElement; let x = s.clientX; n.setPointerCapture(s.pointerId); const mv = (q: PointerEvent) => { studio.drag(q.clientX - x); x = q.clientX; }, up = () => { n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); }; n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); }

const newsSheet = () => { modal('What’s New?', newsBody(), () => { if (screen === 'menu') draw(); }, { cls: 'tall' }); };
const reportSheet = () => { const { match: m } = game.state(), at = screen === 'paused' ? `${m.map.id}, ${Math.round(m.time)}s in` : `menu, last map ${S.map}`; modal('Report a bug', reportBody(tap, profile.name, `${at} | ${view.w}x${view.h} | graphics ${settings.graphics} | ${TOUCH ? 'touch' : 'keys'} | ${room.state()} | ${navigator.userAgent}`), () => {}, { done: 'Close', plain: true }); };
const extras = () => h('div', { class: 'extras' }, h('button', { class: unread() ? 'fresh' : '', onclick: tap(newsSheet) }, 'What’s New?'), h('button', { onclick: tap(reportSheet) }, 'Report a bug'));
/** the same private match again */
const playNow = () => { lobby = new Lobby(profile.name); lobby.arrange(S); last = null; startMatch(); };
/** two ways to play, called the same thing everywhere */
/** in a party someone else leads: they start the matches */
const led = () => { const P = room.party, L = P?.members.find((m) => m.id === P.lead); ask('Your party leader starts matches', `${L?.name ?? 'The leader'} picks the match, and you go in together. Leave the party to play on your own.`, 'Leave party', 'OK', () => room.leaveParty()); };
/** the leader opening a private match opens it to their party straight away */
const openPublic = () => (room.following ? led() : online.goPublic()), openPrivate = () => { if (room.following) return led(); last = null; openLobby(); if (room.party && room.party.members.filter((m) => !m.away).length > 1 && room.status === 'off') online.host(S); };
const playFoot = () => [h('button', { class: 'plain', 'data-k': 'private', onclick: tap(openPrivate) }, 'Private match'), main('Public match', openPublic)];
const join = (code: string) => { last = null; room.join(code, online.card()); };
function playTab() {
  back = () => go('title');
  const way = (k: string, label: string, note: string, f: () => void, first = false, tag = '') => h('button', { class: 'way ' + k, 'data-k': k, 'data-first': first, onclick: tap(f) }, h('b', {}, label, tag ? h('i', { class: 'beta' }, tag) : null), h('span', {}, note));
  return frame({ cls: 'home', left: [h('div', { class: 'ways' }, way('public', 'Public match', online.publicNote(), openPublic, true), way('private', 'Private match', 'Your map and rules. Play bots, or invite friends.', openPrivate), way('insane', 'Insanity', insaneNote(), openInsane, false, 'Beta'))], right: [saleBanner(() => go('menu', 'cases')), partyPanel(() => { if (screen === 'menu' && tab === 'play' && !topSheet()) draw(); }), dailyChip(() => go('menu', 'cases')), extras(), online.countEl()] });
}
/* ---------- Insanity: one player, three maps, and the best they ever did on each ---------- */
const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`, whole = (n: number) => n.toLocaleString('en-US');
const INSANE_KEY = 'gear.insanity.map'; let insaneMap: string = INSANE_MAPS[0]; try { const k = localStorage.getItem(INSANE_KEY); if ((INSANE_MAPS as readonly string[]).includes(k ?? '')) insaneMap = k!; } catch { /* private window */ }
const insaneNote = () => { const b = Math.max(...INSANE_MAPS.map((k) => runs(k).score)); return b ? `Alone against everything. Best ${short(b)}` : 'Alone against everything. Keep the combo alive.'; };
const openInsane = () => { if (room.following) return led(); go('insanity'); sound.lobby(); };
/** the run that just ended, and what it beat */
let ran: { result: RunResult; beat: ReturnType<typeof addRun>; was: number; tokens: number } | null = null, insane = false;
function insaneScreen() {
  back = () => go('menu', 'play'); const b = runs(insaneMap), big = (v: string, l: string) => h('div', { class: 'big' }, h('b', {}, v), h('span', {}, l));
  return frame({ cls: 'insanity', title: 'Insanity', left: [h('div', { class: 'map-pick trio-maps', role: 'group', 'aria-label': 'Map' }, ...INSANE_MAPS.map((k) => h('button', { class: k === insaneMap ? 'on' : '', 'aria-pressed': String(k === insaneMap), 'data-k': 'on ' + k, onclick: tap(() => { insaneMap = k; try { localStorage.setItem(INSANE_KEY, k); } catch { /* private window */ } draw(); }) }, h('img', { src: PICS[k], alt: '' }), h('span', {}, mapOf(k).name)))), h('p', { class: 'insane-how' }, 'They never stop coming. Kill with style to add time and set off Overdrive.'), b.runs ? h('div', { class: 'bigs' }, big(whole(b.score), 'Best score'), big(String(b.combo), 'Best combo'), big(clockOf(b.seconds), 'Longest run'), big(whole(b.kills), 'Most kills')) : h('div', { class: 'panel' }, h('p', {}, 'You start with a pistol and two minutes. Grab what you find, add time, and don’t stop moving.'))], foot: [main('Start', startInsane)] });
}
function startInsane() {
  const map = insaneMap; insane = true; lobby = null; last = null; ran = null; risen = false; screen = 'loading'; showLoading(map, 'Insanity');
  const begin = () => { screen = 'match'; root.replaceChildren(); root.className = ''; matchBegin(); game.hud.badge = career.myBadge(); game.begin({ map, rules: { ...INSANITY_RULES, crowd: game.crowdFor() }, you: { name: profile.name, team: 0, kit: kit() }, others: [], skill: 'normal', targets: false }); };
  const mine = ++loads; setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading' && loads === mine) begin(); }); }, 120);
}
/** a run is over. It keeps its own record: no win, no loss, no K/D, no daily challenges */
function insaneOver(m: Match, me: Player) {
  const result = m.insanity!.result, was = runs(result.map).score; if (result.version !== RUN_VERSION) return; gain = bank(true); ran = { result, was, beat: addRun(result), tokens: gain?.tokens ?? 0 }; void backUp(); if (gain && gain.to.level > gain.from.level) { career.begin(active().primary); risen = true; } void me;
  leaving = setTimeout(() => { if (screen !== 'match') return; game.end(); closeSheets('.ask'); const up = risen; risen = false; if (up) void cue('level'); go(up ? 'rank' : 'ranout'); }, 2600);
}
function ranoutScreen() {
  const R = ran!, r = R.result, B = runs(r.map), home = () => { ran = null; insane = false; go('menu', 'play'); }; back = home; const one = (v: string, l: string, best: string, hit: boolean) => h('div', { class: 'big' + (hit ? ' new' : '') }, h('b', {}, v), h('span', {}, l), h('small', {}, hit ? 'New best' : `Best ${best}`));
  return frame({ cls: 'results ranout', title: 'Insanity', out: 'Home', left: [h('div', { class: 'panel' + (R.beat.score ? ' new' : '') }, h('p', {}, mapOf(r.map).name), h('h2', { style: `--len:${whole(r.score).length}` }, whole(r.score)), h('p', {}, R.beat.score ? (R.was ? `New best. It was ${whole(R.was)}` : 'Your first score to beat') : `Best ${whole(B.score)}`)), h('div', { class: 'bigs' }, one(String(r.combo), 'Highest combo', String(B.combo), R.beat.combo), one(whole(r.kills), 'Kills', whole(B.kills), R.beat.kills), one(clockOf(r.seconds), 'Survived', clockOf(B.seconds), R.beat.seconds)), R.tokens ? h('p', { class: 'token-line' }, h('i', { class: 'coin', 'aria-hidden': 'true' }), `+${whole(R.tokens)} Crypto Tokens`) : null, career.bar()], foot: [h('button', { class: 'plain', 'data-k': 'home', onclick: tap(home) }, 'Home'), main('Play again', startInsane)] });
}
/** its own card in Stats */
const insaneCards = () => INSANE_MAPS.map((insaneMap) => { const b = runs(insaneMap), line = (l: string, v: string) => h('div', { class: 'line' }, h('span', {}, l), h('b', {}, v)); return b.runs ? h('div', { class: 'lines insane-card' }, h('h3', {}, `Insanity, ${mapOf(insaneMap).name}`), line('Best score', whole(b.score)), line('Best combo', String(b.combo)), line('Longest run', clockOf(b.seconds)), line('Most kills in a run', whole(b.kills)), line('Runs', whole(b.runs)), line('Kills in all', whole(b.all))) : null; });
/** every ten seconds of a match counts, whatever the mode, while you are there to see it */
setInterval(() => { if (screen === 'match' && !document.hidden) addTime(10); }, 1e4);
const hours = (s: number) => (s >= 3600 ? `${whole(Math.floor(s / 3600))}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}m`);
function statsTab() {
  back = () => go('menu', 'play'); const r = profile.record, pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : '0%'), big = (v: string, l: string) => h('div', { class: 'big' }, h('b', {}, v), h('span', {}, l)), line = (l: string, v: string | number) => h('div', { class: 'line' }, h('span', {}, l), h('b', {}, String(v)));
  return frame({ cls: 'stats', left: career.card(host), foot: playFoot(), right: r.matches ? [h('div', { class: 'bigs' }, big(r.deaths ? (r.kills / r.deaths).toFixed(2) : String(r.kills), 'Kills per death'), big(pct(r.wins, r.matches), 'Matches won'), big(String(r.kills), 'Kills'), big(pct(r.hits, r.shots), 'Accuracy')), h('div', { class: 'lines' }, line(r.before ? 'Time played since January 2' : 'Time played', hours(r.played)), line('Matches', r.matches), line('Wins', r.wins), line('Losses', r.losses), r.draws ? line('Draws', r.draws) : null, line('Deaths', r.deaths), line('Headshot kills', r.headshots)), ...insaneCards(), h('button', { class: 'plain', onclick: tap(() => ask('Clear your record?', 'Your wins, kills and accuracy go back to zero. This can’t be undone. Your level, camos and time played stay.', 'Clear it', 'Keep it', () => { clearRecord(); draw(); })) }, 'Clear record')] : [h('div', { class: 'panel' }, h('h2', {}, 'No matches yet'), h('p', {}, 'Finish one and your kills, wins and accuracy show up here.')), r.played ? h('div', { class: 'lines' }, line('Time played', hours(r.played))) : null, ...insaneCards()] });
}
function operatorTab() {
  back = () => go('menu', 'play'); const O = operatorOf(profile.operator);
  return frame({ cls: 'operators', left: [h('div', { class: 'opts pair' }, ...OPERATORS.map((o) => h('button', { class: 'opt' + (o === O ? ' on' : ''), 'data-first': o === O, 'data-k': o.id, 'aria-pressed': String(o === O), onclick: tap(() => { profile.operator = o.id; saveProfile(); room.update(online.card()); draw(); }) }, h('span', {}, o.name), h('small', {}, o.role))))], right: [h('p', { class: 'op-about' }, h('b', {}, `${O.name}, ${O.role}. `), O.about), ...dressing(O.id, draw)], foot: playFoot() });
}
function casesPage() { back = () => go('menu', 'play'); const c = casesTab(draw); return frame({ cls: 'cases', left: c.left, right: c.right, foot: playFoot() }); }
function streakTab() { back = () => go('menu', 'play'); const p = streakPage(draw); return frame({ cls: 'streaking', left: p.left, right: p.right, foot: playFoot() }); }
function loadoutTab() { back = () => { if (stepOut()) draw(); else go('menu', 'play'); }; const e = editor(draw), f = frame({ cls: 'building' + (at.slot ? ' editing' : ''), left: [e.list], right: [e.pane], foot: playFoot() }); if (at.slot === 'augments' && !narrow()) f.querySelector('.stage')!.append(pins(draw)); return f; }

/* ---------- levels ---------- */
/** what this match is worth so far, read off the match's own sheet */
function summary(m: Match, me: Player): Summary { const t = m.sheet(me); return { points: t.points, minutesWithAHit: Math.min(t.seconds / 60, t.minutes.filter(Boolean).length), won: t.won, gunKills: m.insanity ? {} : game.gunKills }; }
const bank = (over = false): Gain | null => { const { match: m, me } = game.state(); return (lobby || m.insanity) && m.players.length > 1 && m.rules.mode !== 'practice' ? tell(matchBank(summary(m, me), over, !m.insanity && (room.status !== 'off' && room.setup ? room.setup : S).skill === 'easy')) : null; };
const partName = (k: string) => { const [g, p] = k.split(':'); return `${partOf(p)?.name ?? `${camoName(p as Camo)} camo`} for ${g === '*' ? 'every gun' : `the ${WEAPONS[g].name}`}`; };
/** something new for a gun, said once, while you are still playing */
const tell = (g: Gain) => { if (g.fresh.length && game.state().match.phase === 'live') game.unlocked(partName(g.fresh[0])); return g; };
let gain: Gain | null = null, bankT = 0, risen = false;
/** how the last match went. Shown on its own after bots, and at the top of the lobby with friends */
let last: { word: string; score: string; kills: number; deaths: number; points: number; parts: string[]; tokens?: number; /** daily challenges this match finished, and every token they and the login bonus paid */ daily?: { paid: number; done: Challenge[] } | null } | null = null;
const rest = (): Screen => (ran ? 'ranout' : last && room.status === 'off' ? 'results' : 'lobby');
/** after a match: a new level is shown first */
const home = () => { /* "leave this match?" means nothing once it is over */ closeSheets('.ask'); const up = risen; risen = false; if (up) void cue('level'); go(up ? 'rank' : rest()); };
const wear = (key: string) => { const [id, c] = key.split(':'); for (const l of profile.loadouts) { if (l.primary === id) l.camo1 = c as Camo; if (l.secondary === id) l.camo2 = c as Camo; } saveProfile(); };
const host: career.Host = { tap, modal, redraw: () => draw(), gun: wear, picks: () => { gain = null; career.begin(active().primary); go('rank'); } };
function rankPage() { const done = () => (lobby || ran ? go(rest()) : go('menu', 'stats')); back = done; const [a, b] = career.page(host, gain, done); return frame({ cls: 'ranking', title: gain ? 'New level' : 'Pick a camo', left: a, right: b }); }
/** daily challenges the last match finished */
const dailyDone = (d?: { paid: number; done: Challenge[] } | null) => (d?.done.length ? h('div', { class: 'panel daily-done' }, h('h3', {}, d.done.length === 1 ? 'Daily challenge done' : 'Daily challenges done'), ...d.done.map((c) => h('p', {}, h('span', {}, c.text), h('b', {}, `+${c.pay}`)))) : null);
function resultsScreen() {
  const R = last!, home = () => { lobby = null; last = null; go('menu', 'play'); }, n = (v: number, l: string) => h('div', { class: 'big' }, h('b', {}, v.toLocaleString('en-US')), h('span', {}, l)); back = home;
  return frame({ cls: 'results', title: 'Match over', out: 'Home', left: [h('div', { class: 'panel won-' + R.word.toLowerCase() }, h('h2', {}, R.word), h('p', {}, R.score)), h('div', { class: 'bigs' }, n(R.kills, 'Kills'), n(R.deaths, 'Deaths'), n(R.points, 'Points')), R.tokens ? h('button', { class: 'tokens-won', 'data-k': 'cases', onclick: tap(() => { lobby = null; last = null; go('menu', 'cases'); }) }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', {}, `+${R.tokens.toLocaleString('en-US')} Crypto Tokens`), h('small', {}, caseReady() ? 'A GEAR Case is ready to open' : 'See GEAR Cases')) : null, dailyDone(R.daily), R.parts.length ? h('div', { class: 'panel earned' }, h('h3', {}, 'Earned this match'), ...R.parts.slice(0, R.parts.length > 4 ? 3 : 4).map((k) => { const c = k.split(':')[1]; return h('p', {}, partOf(c) ? svg(partIcon(c as PartId)) : career.chip(c as Camo), h('span', {}, partName(k))); }), R.parts.length > 4 ? h('p', {}, h('span', {}, `And ${R.parts.length - 3} more`)) : null) : null, career.bar(), mapCard(S.map, rulesLine(S), matchSheet)], right: [h('div', { class: 'teams' }, ...sides(lobby!, true))], foot: [h('button', { class: 'plain', 'data-k': 'home', onclick: tap(home) }, 'Home'), main('Play again', playNow)] });
}

/* ---------- the private match lobby. The host picks everything ---------- */
const MODES: Record<Mode, string> = { tdm: 'Teams', ffa: 'Everyone for themselves', lockout: 'Lockout', ladder: 'Gun Ladder', upgrade: 'Upgrade' };
const S = settings.setup, keepSetup = () => { save(); if (room.hosting) { room.refresh(); return; } lobby?.arrange(S); };
const rulesLine = (s: Setup) => s.mode === 'ladder' ? 'Gun Ladder, first to the top' : `${MODES[s.mode]}, first to ${s.limit[s.mode]}`;
function openLobby() { lobby = new Lobby(profile.name); lobby.arrange(S); go('lobby'); sound.lobby(); }
function leaveLobby() { const out = () => { lobby = null; last = null; room.leave(); go('menu', 'play'); }; if (room.status === 'off' || room.pub) out(); else ask('Leave the lobby?', room.hosting ? 'You are the host, so this closes it for everyone.' : 'You can come back with the same code.', 'Leave', 'Stay', out); }
/** the loadout button, with what is on the gun */
const carrying = (b: HTMLElement) => { const m = mini(active(), 'primary'); if (m) b.append(m); return b; };
/** public play: the search, then the pause between matches. Leaving is one press, and the next match starts by itself */
function publicScreen() {
  back = leaveLobby; listKey = ''; const away = online.searching(); listEl = away || !room.list.length ? null : h('div', { class: 'teams' });
  return frame({ cls: away ? 'home' : 'in-lobby in-public', title: 'Public match', out: away ? 'Cancel' : 'Leave', left: [last && !away ? h('p', { class: 'last' }, h('b', {}, last.word), ` ${last.score}. You got ${last.kills} ${last.kills === 1 ? 'kill' : 'kills'}.`) : null, last && !away ? dailyDone(last.daily) : null, ...online.between((id) => PICS[id]), h('div', { class: 'menu-list' }, carrying(item('Loadout', () => loadoutSheet(), `${active().name}: ${gunOf(active(), 'primary').name}`)))], right: listEl ? [listEl] : [] });
}
function lobbyScreen() {
  if (room.pub) return publicScreen(); back = leaveLobby; listKey = ''; listEl = h('div', { class: 'teams' }); const guest = online.guest(), G = guest ? room.setup ?? S : S, boss = room.list.find((g) => g.host)?.name ?? 'the host';
  return frame({ cls: 'in-lobby', title: 'Private match', out: 'Leave', left: [last ? h('p', { class: 'last' }, h('b', {}, last.word), ` ${last.score}. You got ${last.kills} ${last.kills === 1 ? 'kill' : 'kills'}.`) : null, last ? dailyDone(last.daily) : null, mapCard(G.map, rulesLine(G), guest ? undefined : matchSheet), h('div', { class: 'menu-list' }, G.mode === 'ladder' ? null : carrying(item('Loadout', () => loadoutSheet(), `${active().name}: ${gunOf(active(), 'primary').name}`)), room.status !== 'off' && !solo(G.mode) ? item('Switch sides', () => online.swap(), 'Move to the other team.') : null)],
    right: [online.party(S), listEl], foot: [guest ? h('p', { class: 'waiting', role: 'status' }, room.list.length ? `Waiting for ${boss} to start` : online.line() || 'Joining') : main('Start match', startMatch, room.list.length > 1 ? 'Everyone here goes in together.' : 'Bots fill the empty places.')] });
}
/** who is on each side. People stand out from bots, and empty places say so */
function sides(L: Lobby, scores = false) {
  const mine = L.me.team, ffa = solo(S.mode) && !online.guest() || (online.guest() && !!room.setup && solo(room.setup.mode)), all = scores ? L.sorted() : L.members;
  const line = (m: Member) => h('div', { class: 'p' + (m === L.me ? ' self' : '') + (m.bot ? ' bot' : '') }, m === L.me ? svg(career.myBadge(), 'mark-rank') : null, paintName(h('span', {}, m.name), m === L.me ? tintOn() : m.bot ? '' : worn(room.list.find((g) => g.seat === m.id)?.op).name), h('small', {}, m === L.me ? 'You' : m.bot ? 'Bot' : online.how(m.id)), scores ? h('b', {}, `${m.kills} / ${m.deaths}`) : null);
  const side = (title: string, cls: string, who: Member[], places: number) => h('section', { class: cls }, h('h3', {}, title, scores ? h('small', {}, 'K / D') : null), ...who.map(line), ...Array.from({ length: Math.max(0, places - who.length) }, () => h('div', { class: 'p open' }, h('span', {}, 'Open'))));
  if (ffa) return [side(scores ? 'Final table' : `${all.length} players`, 'solo', all, room.status === 'off' ? 0 : LOBBY.seats)];
  const a = all.filter((m) => m.team === mine), b = all.filter((m) => m.team !== mine), n = room.status === 'off' ? 0 : 4; return [side('Your team', 'mate', a, n), side('Enemy team', 'foe', b, n)];
}
/** who is in the next public match, with nothing to tell one from another but you */
const together = (L: Lobby) => h('section', { class: 'solo ranked' }, h('h3', {}, 'Next match', h('small', {}, `${L.members.length} players`)), ...[L.me, ...L.members.filter((m) => m !== L.me).sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))].map((m) => { const r = m === L.me ? career.myRank() : room.ranks[m.name]; return h('div', { class: 'p' + (m === L.me ? ' self' : '') }, r ? career.plate(r) : null, paintName(h('span', {}, m.name), m === L.me ? tintOn() : ''), m === L.me ? h('small', {}, 'You') : null); }));
function paintPlayers() { if (!listEl || !lobby) return; const key = JSON.stringify(lobby.members) + JSON.stringify(room.list) + profile.name + S.mode; if (key === listKey) return; listKey = key; listEl.replaceChildren(...(room.pub ? [together(lobby)] : sides(lobby))); }
const loadoutSheet = () => {
  let worn = ''; shut(); if (!narrow()) at.slot = 'primary'; const box = h('div', { class: 'two' }), paint = () => { const was = box.contains(document.activeElement) ? landing(focused()) : null, e = editor(paint); box.replaceChildren(e.list, ...(e.pane ? [e.pane] : [])); box.classList.toggle('editing', !!at.slot); /* friends may start the match with this still open, so the host hears about every change as it is made */ if (room.status !== 'off') { const k = JSON.stringify(plain(kit())); if (k !== worn) { if (worn) room.update(online.card()); worn = k; } } if (was !== null) refocus(e.pane && was === 'slot ' + at.slot ? e.pane : box, was); if (screen === 'lobby') subject(); }; paint();
  modal('Loadout', [box], () => { shut(); if (screen === 'paused') game.kitNext(kit()); room.update(online.card()); draw(); }, { cls: 'wide', step: () => { if (!at.extra && !narrow()) return false; if (!stepOut()) return false; paint(); return true; } });
};
/** map, mode and every rule on one sheet. A phone shows the maps and the rules one at a time */
function matchSheet() {
  let side: 'map' | 'rules' = 'map'; const box = h('div', { class: 'setup' }), num = <K extends 'mates' | 'foes' | 'rivals' | 'minutes'>(label: string, k: K, opts: [number, string][], note = '') => seg(label, () => S[k], (v) => { S[k] = v; keepSetup(); }, opts, note), plain = (...n: number[]): [number, string][] => n.map((x) => [x, String(x)]);
  const paint = () => { box.dataset.side = side; repaint(box, tabs<'map' | 'rules'>([['map', 'Map'], ['rules', 'Rules']], side, (v) => { side = v; paint(); }), ...mapPick(() => S.map, (id) => { S.map = id; keepSetup(); }), h('div', { class: 'rules' },
    seg('Mode', () => S.mode, (v) => { S.mode = v; keepSetup(); paint(); }, [['tdm', 'Teams'], ['ffa', 'Free-for-all'], ['lockout', 'Lockout'], ['ladder', 'Gun Ladder'], ['upgrade', 'Upgrade']], S.mode === 'ladder' ? 'Every kill gives you the next gun. The last one is a knife.' : S.mode === 'upgrade' ? `Everyone for themselves. Every 30 seconds everyone gets the same random gun, GEAR, equipment and Augments. Every kill gives your GEAR back. First to ${LIMITS.upgrade[0]}.` : S.mode === 'ffa' ? 'Everyone for themselves.' : S.mode === 'lockout' ? 'One life a round. Encrypt, or protect.' : 'Your side against theirs.'),
    S.mode === 'ladder' || S.mode === 'upgrade' ? null : seg(S.mode === 'lockout' ? 'Rounds to win' : 'Kills to win', () => S.limit[S.mode], (v) => { S.limit[S.mode] = v; keepSetup(); }, plain(...LIMITS[S.mode])),
    ...(room.hosting ? [seg('Fill with bots', () => (solo(S.mode) ? S.rivals : S.foes && Math.max(S.mates + 1, S.foes)), (v) => { if (solo(S.mode)) S.rivals = v; else { S.foes = v; S.mates = Math.max(0, v - 1); } keepSetup(); }, solo(S.mode) ? [[0, 'None'], [3, 'To 4'], [5, 'To 6'], [7, 'To 8']] : [[0, 'None'], [2, '2v2'], [3, '3v3'], [4, '4v4']], 'Bots take the places your friends don’t.')] : solo(S.mode) ? [num('Bots', 'rivals', plain(1, 3, 5, 7))] : [num('Bots with you', 'mates', plain(0, 1, 2, 3)), num('Bots against you', 'foes', plain(0, 1, 2, 3, 4))]),
    seg('Bot skill', () => S.skill, (v) => { S.skill = v; keepSetup(); }, [['easy', 'Easy'], ['normal', 'Normal']], 'Easy bots earn 75% of the points.'), ...(S.mode === 'lockout' || S.mode === 'ladder' ? [] : [num('Time limit', 'minutes', [[5, '5 min'], [10, '10 min'], [0, 'None']])]))); };
  paint(); modal('Match setup', [box], draw, { cls: 'wide setting-up' });
}

/* ---------- into and out of a match ---------- */
/** counts loading screens. A second start while the first is still loading takes its place */
let loads = 0;
const showLoading = (map: string, what?: string) => { closeSheets(); root.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('img', { src: PICS[map], alt: '' }), h('div', {}, h('h2', {}, mapOf(map).name), h('span', {}, what ?? rulesLine(room.setup && room.status !== 'off' ? room.setup : S)), h('em', {}, 'Loading')))); root.className = 'on loading-on'; back = () => {}; };
function startMatch() {
  if (room.hosting) return room.go();
  const L = lobby!, map = S.map, rules = rulesFor(S, Math.floor(Math.random() * 2 ** 31)); L.arrange(S); L.members.forEach((m) => { m.score = m.kills = m.deaths = 0; });
  const begin = () => { screen = 'match'; root.replaceChildren(); root.className = ''; matchBegin(); game.hud.badge = career.myBadge(); game.begin({ map, rules, you: { name: profile.name, team: 0, kit: kit() }, others: L.members.slice(1), skill: S.skill, targets: false }); };
  // building a map takes a moment, so put its picture up first and let the screen draw it
  screen = 'loading'; showLoading(map);
  // nobody goes in until every soldier has arrived: one that hadn't would be invisible
  const mine = ++loads; setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading' && loads === mine) begin(); }); }, 120);
}
game.whenOver((m, me) => {
  if (m.insanity) return insaneOver(m, me); const L = lobby; if (!L) return; if (room.status !== 'off') online.scores(L, m); else m.players.forEach((p, i) => { const q = L.members[i]; q.kills = p.kills; q.deaths = p.deaths; q.score = m.ladder ? m.scores[p.team] * 100 - p.deaths : m.tally(p).points; });
  if (m.players.length > 1) addMatch({ won: m.winner === me.team, draw: m.winner < 0, kills: me.kills, deaths: me.deaths, headshots: me.headshots, shots: me.shotsFired, hits: me.shotsHit });
  const points = m.tally(me).points, top = m.scores[me.team], others = Math.max(0, ...m.scores.filter((_, i) => i !== me.team)); last = { word: m.winner === me.team ? 'Victory' : m.winner < 0 ? 'Draw' : 'Defeat', score: m.ladder ? `Step ${Math.min(STEPS.length, top + 1)} of ${STEPS.length}` : m.players.length > 1 ? `${top} to ${others}` : `${top}`, kills: me.kills, deaths: me.deaths, points, parts: [] };
  gain = bank(true); last.parts = gain?.parts ?? []; last.tokens = gain?.tokens ?? 0; if (gain) last.daily = dailyMatch({ kills: me.kills, headshots: me.headshots, won: m.winner === me.team, points, guns: game.gunKills }); void backUp(); if (gain && gain.to.level > gain.from.level) { career.begin(me.kit.guns[0].id); risen = true; }
  leaving = setTimeout(() => { if (room.status !== 'off') return room.again(); if (screen !== 'match') return; game.end(); home(); }, 7000);
});
game.whenRestored(() => studio.relight()); game.whenPaused(() => go('paused'));
function pauseScreen() {
  back = resume; const { match: m } = game.state();
  return h('div', { class: 'pause' }, h('h2', {}, 'Paused'), h('p', {}, mapOf(m.map.id).name + (room.status === 'off' ? '' : '. The match goes on without you.')), h('div', { class: 'menu-list' }, m.ladder || m.insanity ? null : carrying(item('Loadout', () => loadoutSheet(), m.lock ? 'Changes arrive at the start of the next round.' : 'Changes arrive with your next life.')), item('Settings', settingsSheet), item('Report a bug', reportSheet), item('Leave match', () => ask('Leave this match?', room.hosting && !room.pub ? 'You are the host, so this ends it for everyone.' : m.insanity ? 'This run’s score won’t be kept. You keep the points you earned.' : 'It won’t count on your record. You keep the points you earned.', 'Leave', 'Keep playing', quit))), h('div', { class: 'foot' }, main('Resume', resume)));
}
const resume = () => { screen = 'match'; root.replaceChildren(); root.className = ''; game.resume(); };
const quit = () => { clearTimeout(leaving); if (game.state().match.phase === 'live') bank(); if (room.status !== 'off') room.leave(); lobby = null; last = null; const back_ = insane; insane = false; ran = null; game.end(); go(back_ ? 'insanity' : 'menu', back_ ? tab : 'play'); };

function titleScreen() {
  const enter = tap(() => { if (screen !== 'title') return; go('menu', 'play'); const code = invite; invite = ''; const then = () => { if (code) join(code); }; if (!profile.named) nameSheet(then); else then(); }); back = () => {};
  return h('button', { class: 'title', onclick: enter, 'data-first': true, 'aria-label': 'Start GEAR' }, h('b', {}, 'GEAR'), h('span', {}, TOUCH ? 'Tap to start' : 'Press any key'), online.countEl());
}

/** the screen last drawn. A new one slides in; drawing the same one again keeps still, and stays scrolled where it was */
let drawn = '', side = '';
const SCROLLS = '.left, .right, .pane, .pane-pick';
function draw() {
  room.hello(profile.name); if ((screen === 'menu' || screen === 'lobby') && !topSheet()) setTimeout(() => invitations(() => (screen === 'menu' || screen === 'lobby') && !topSheet()), 0);
  const now = screen + tab, part = screen === 'menu' && tab === 'loadouts' ? [at.slot, at.paint, at.kind, at.place].join() : '', fresh = now !== drawn, turned = !fresh && part !== side, places = fresh || turned ? [] : [...root.querySelectorAll('.frame :is(' + SCROLLS + ')')].map((e) => e.scrollTop); drawn = now; side = part;
  const was = landing(focused()); for (const n of [...root.children]) if (!n.classList.contains('modal')) n.remove(); listEl = null; root.className = 'on ' + screen + (root.classList.contains('lit') ? ' lit' : '') + (fresh ? ' fresh-in' : turned ? ' fresh-side' : '');
  const page = screen === 'title' ? titleScreen() : screen === 'rank' ? rankPage() : screen === 'results' ? resultsScreen() : screen === 'insanity' ? insaneScreen() : screen === 'ranout' ? ranoutScreen() : screen === 'lobby' ? lobbyScreen() : screen === 'paused' ? pauseScreen() : screen === 'menu' ? { play: playTab, loadouts: loadoutTab, streaks: streakTab, operator: operatorTab, cases: casesPage, stats: statsTab }[tab]() : null;
  if (page) root.prepend(page); if (standing()) { subject(); place(); gunsAhead([...(['primary', 'secondary'] as const).map((k) => gunOf(active(), k)), ...PRIMARIES, ...SECONDARIES], standing); }
  // keep a keyboard or controller user where they were. Opening a slot puts them on the choice they already have
  if (page && !topSheet()) { const pane = page.querySelector<HTMLElement>('.pane'); refocus(pane && was === 'slot ' + at.slot ? pane : page, was); }
  if (places.some(Boolean)) root.querySelectorAll('.frame :is(' + SCROLLS + ')').forEach((e, i) => { if (places[i]) e.scrollTop = places[i]; }); paintPlayers();
}
/** a screen with the operator or a gun on it */
const standing = () => screen === 'menu' || screen === 'lobby' || screen === 'rank' || screen === 'results' || screen === 'insanity' || screen === 'ranout';
/** keep the operator in the gap the panels leave */
function place() {
  const st = root.querySelector('.stage')?.getBoundingClientRect(); if (!st || !st.width) return;
  studio.room = st.width / view.w; studio.offsetX = ((st.left + st.right) / 2 / view.w) * 2 - 1;
  if (view.w < view.h && view.w <= 820) { studio.room = 0.92; studio.offsetY = 1 - (st.top + st.bottom) / view.h; studio.fit = Math.max(0.14, st.height / view.h); }
  else { studio.offsetY = -0.03; studio.fit = Math.min(0.81, (st.width / view.h) * 1.1); }
  const p = root.querySelector<HTMLElement>('.pins'); if (p) { const tall = studio.fit * view.h; p.style.cssText = `width:${tall}px;height:${tall}px;top:${view.h * 0.515 - tall / 2 - st.top}px`; }
}

/* ---------- running it ---------- */
const goBack = () => { const m = topSheet(); if (m) m.dispatchEvent(new Event('close')); else back(); };
/** LB and RB: the tabs of whatever is on top */
const turn = (box: ParentNode, d: number) => { const of = (q: string) => [...box.querySelectorAll<HTMLElement>(q)].filter((b) => b.offsetParent), near = of('.turns button'), all = near.length ? near : of('.tabs button'); const to = all[(all.findIndex((b) => b.classList.contains('on')) + d + all.length) % all.length]; to?.focus({ preventScroll: true }); to?.click(); };
const nav = new PadNav({ back: goBack, tab: (d) => { const m = topSheet(); if (m) return turn(m, d); if (screen !== 'menu') return; if (at.slot && root.querySelector('.turns')) return turn(root, d); const i = TABS.findIndex(([t]) => t === tab); go('menu', TABS[(i + d + TABS.length) % TABS.length][0]); }, any: () => { if (screen !== 'title') return false; root.querySelector<HTMLElement>('.title')?.click(); return true; } });
addEventListener('keydown', (e) => {
  if (screen === 'match' || screen === 'loading' || (e.target as HTMLElement).matches?.('input[type=text],textarea') && !(e.key === 'Escape' || (/^Arrow(Up|Down)$/.test(e.key) && (e.target as HTMLElement).tagName === 'INPUT'))) return;
  if (screen === 'title') { if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) { e.preventDefault(); root.querySelector<HTMLElement>('.title')?.click(); } return; }
  const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]; if (d) { if (e.target instanceof HTMLInputElement && d[0]) return; e.preventDefault(); document.documentElement.classList.add('keys'); move(...d); } else if (/^[qe]$/i.test(e.key) && !e.repeat && (topSheet() ?? root).querySelector('.turns')) turn(topSheet() ?? root, /q/i.test(e.key) ? -1 : 1); else if (e.key === 'Escape' && !e.repeat) goBack();
});
addEventListener('pointerdown', () => document.documentElement.classList.remove('keys', 'pad')); addEventListener('keydown', (e) => { if (!e.key.startsWith('Arrow')) document.documentElement.classList.remove('pad'); });
/** a soft light under the mouse in the menus */
let lit = 0; addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || lit || !root.classList.contains('on')) return; lit = requestAnimationFrame(() => { lit = 0; root.style.setProperty('--mx', e.clientX + 'px'); root.style.setProperty('--my', e.clientY + 'px'); root.classList.add('lit'); }); });
game.hud.onScoreTap = () => { game.input.tapBoard = !game.input.tapBoard; };

online.setup({ modal, item, tap, alone: (title, why) => ask(title, why, 'Private match', 'Back', playNow), lobby: () => lobby, setLobby: (l) => { lobby = l; }, screen: () => screen, draw, go: (s) => go(s), home, menu: (why) => { risen = false; lobby = null; last = null; go('menu', 'play'); modal('Back at the menu', [h('p', {}, why)], () => {}, { done: 'OK', cls: 'ask' }); }, bank: () => { if (game.state().match.phase === 'live') bank(); }, begun: (ticket) => { risen = false; matchBegin(ticket); game.hud.badge = career.myBadge(); }, redraw: () => { if ((screen === 'lobby' || (screen === 'menu' && tab === 'play')) && !topSheet()) draw(); }, stopLeaving: () => clearTimeout(leaving), loading: (map, then) => { screen = 'loading'; showLoading(map); const mine = ++loads; setTimeout(() => { void game.soldiers().then(() => { if (screen === 'loading' && loads === mine) { screen = 'match'; root.replaceChildren(); root.className = ''; then(); } }); }, 120); } });
addEventListener('pagehide', () => { if (screen === 'match' || screen === 'paused') bank(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && (screen === 'match' || screen === 'paused')) bank(); });
addEventListener('sale-over', () => { if (screen === 'menu' && !topSheet()) draw(); });
whenChanged(() => { listKey = ''; if (screen === 'menu' && (tab === 'stats' || tab === 'cases') && !topSheet()) draw(); });
whenWorn(() => { room.update(online.card()); if (standing()) subject(); });
const wearing = () => profile.loadouts.flatMap((l) => [[l.primary, l.camo1], [l.secondary, l.camo2]] as const).filter(([id, c]) => c && c !== WEAPONS[id].camo).map(([id, c]) => `${id}:${c}`);
export function open() { void startProgress(profile.record, wearing(), fittedNow()).then(catchUp); room.connect(); invite = /^#([A-Za-z]{4})$/.exec(location.hash)?.[1].toUpperCase() ?? ''; if (invite) history.replaceState(null, '', location.pathname + location.search); draw(); for (const src of Object.values(PICS)) new Image().src = src; }
export function resized() { if (standing()) { subject(); place(); } }
export function step(dt: number) {
  nav.poll(dt, screen !== 'match'); music(screen !== 'match' && screen !== 'paused' && screen !== 'loading'); if (!called && screen !== 'title' && screen !== 'loading' && (menuT += dt) > 1.2) { called = true; game.soldiersHere(); /* start fetching everyone early */ } if (lobby && screen === 'lobby') paintPlayers();
  if (screen === 'match' && (bankT += dt) > 10) { bankT = 0; if (game.state().match.phase === 'live') bank(); } if (screen === 'match' || screen === 'paused') game.advance(dt); else if (screen === 'title') game.flyover((titleT += dt), dt); else if (screen !== 'loading') studio.render(dt);
}
/** tests only: show a match that was started directly */
export const asMatch = () => { screen = 'match'; root.replaceChildren(); root.className = ''; };
export const peek = () => ({ screen, tab, lobby, studio });
