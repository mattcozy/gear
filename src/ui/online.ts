// Playing with friends: the code and link, the join sheet, and who is here. All of it talks to `room` in src/net/room.ts.
import { h } from './dom';
import { invitations, partyChanged } from './friends';
import type { SheetLook } from './parts';
import * as game from '../client/game';
import { CODE, PEOPLE, Room, room, type Want } from '../net/room';
import { rank } from '../client/progress';
import { sound } from '../client/audio';
import { arrange } from '../net/people';
import { kit, profile, wearing } from '../client/profile';
import { operatorOf } from '../art/operators';
import { TOUCH } from '../client/input';
import { Lobby, MODE_NAMES, SETUP, type Mode, type Setup } from '../sim/lobby';
import { mapOf } from '../sim/maps';
import type { Match } from '../sim/match';

interface App { modal(title: string, body: (HTMLElement | null)[], close?: () => void, look?: SheetLook): () => void; item(label: string, f: (() => void) | null, note?: string): HTMLElement; /** offer a match against bots instead */ alone(title: string, why: string): void; tap(f: () => void): () => void; lobby(): Lobby | null; setLobby(l: Lobby | null): void; screen(): string; draw(): void; go(s: 'lobby'): void; /** the lobby, by way of the new level if there is one */ home(): void; /** out of online play altogether, and why */ menu(why: string): void; /** add what this match has earned so far */ bank(): void; begun(ticket: string): void; redraw(): void; stopLeaving(): void; loading(map: string, then: () => void): void }
let app: App; const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const card = () => { const r = rank(); return { name: profile.name, op: wearing(), kit: kit(), rank: r.prestige * 100 + r.level }; };
/** in somebody else's lobby */
export const guest = () => room.status !== 'off' && !room.hosting;
export const line = () => (room.moving ? 'The host left. Finding a new one' : room.finding ? 'Finding a match' : room.note ? room.note : room.status === 'opening' ? 'Getting your code' : room.status === 'joining' ? (room.returning ? 'Reconnecting' : 'Joining') : room.hosting && TOUCH ? 'Keep GEAR open on this phone' : room.status === 'lobby' && !room.hosting ? 'Waiting for the host' : '');
/** next to someone's name: who they came as, and anything worth knowing about their line */
export const how = (seat: number) => { const g = room.list.find((x) => x.seat === seat); return !g ? '' : g.link === 'lost' ? 'Dropped out' : g.host ? `${operatorOf(g.op).name}, host` : operatorOf(g.op).name; };
export const crowd = () => (room.status === 'off' || !room.list.length ? '' : `${room.list.length} ${room.list.length === 1 ? 'person' : 'people'}`);
export const swap = () => { const me = room.list.find((g) => g.seat === room.seat || (room.hosting && g.host)); if (me) room.side(1 - me.team); };

let count: HTMLElement | null = null; /** the true count of people with the game open. Too few to be worth saying, and nothing is said */ const said = () => (room.count && room.count.online >= COUNTS ? `${room.count.online} online now` : ''), COUNTS = 12;
/** Public matches. When they can't be reached, or the free relay's share is used up, the button says so and offers a private match. Nothing about them ever says bots, and nothing says that everybody is a person: Settings has the one line about that */
const open = () => room.count?.pub === 1;
export const publicNote = () => (open() || (!room.count && performance.now() < 12000) ? 'Straight into a match. Four modes, and every map.' : room.count?.pub ? 'Full for now. It opens again soon.' : 'Can\u2019t be reached right now.');
/** pressed before the line is up: give it a moment before saying nobody can be reached */
export const goPublic = (tries = 12): void => { if (!open() && !room.count && tries > 0) { const at = app.screen(); return void setTimeout(() => { if (app.screen() === at && !document.querySelector('.modal')) goPublic(tries - 1); }, 250); } if (!open()) room.connect(); if (open()) findSheet(); else app.alone(room.count?.pub ? 'Public matches are full' : 'Can\u2019t reach public matches', room.count?.pub ? 'They open again soon. You can start a private match until then.' : 'Check your connection and try again. You can start a private match until then.'); };
/** How long a search takes, the same for every kind of match: 1 in 10 is quick (1.5 to 4 seconds), 2 in 10 hang on the middle step (20 to 35 seconds) and the rest take 5 to 15. `?quick` skips it for the test runs */
const STEPS = ['Finding available matches', 'Matching you for the best ping', 'Getting your match ready'], QUICK = new URLSearchParams(location.search).has('quick'); if (QUICK) Room.first = 0;
let began = 0, takes = 0, slow = false;
const wait = () => { const k = Math.random(); slow = k >= 0.8; return k < 0.1 ? 1500 + Math.random() * 2500 : slow ? 20000 + Math.random() * 15000 : 5000 + Math.random() * 10000; };
export const searching = () => room.pub && !room.moving && (room.finding || room.status === 'joining');
/** when each step begins, as shares of the wait */
const MARKS = [0, 0.4, 0.78, 1], STUCK = [0, 0.15, 0.88, 1], marks = () => (slow ? STUCK : MARKS);
const found = (mode: Want, done: () => void) => () => {
  done(); sound.lobby(true); sound.left(0); began = performance.now(); const mine = began; takes = QUICK ? 0 : wait(); const M = marks(); room.find(mode, card(), takes);
  if (takes) [M[1] * takes, M[2] * takes, slow ? 15000 : takes + 5000].forEach((t) => setTimeout(() => { if (began === mine && searching() && app.screen() === 'lobby' && !document.querySelector('.modal')) app.draw(); }, t + 20));
};
function steps() {
  const past = performance.now() - began, M = marks(), at = Math.max(0, STEPS.findIndex((_, i) => past < M[i + 1] * takes || i === STEPS.length - 1));
  return h('div', { class: 'search', role: 'status' }, h('h2', {}, STEPS[at] + '\u2026'), h('p', {}, room.want === 'any' ? 'Any mode' : MODE_NAMES[room.want]), h('div', { class: 'seek', 'aria-hidden': 'true' }, ...STEPS.map((_, i) => { const e = h('i', { class: i < at ? 'done' : i === at ? 'now' : '' }), long = (M[i + 1] - M[i]) * takes; if (i === at) { e.style.animationDuration = long + 'ms'; e.style.animationDelay = -Math.min(long, past - M[i] * takes) + 'ms'; } return e; })), past > (slow ? 15000 : takes + 5000) ? h('p', {}, 'Taking a little longer than usual.') : null);
}
const PICKS: [Mode, string][] = [['tdm', `Four against four. First to ${SETUP.limit.tdm}.`], ['ffa', `Everyone for themselves. First to ${SETUP.limit.ffa}.`], ['lockout', `One life a round. First to ${SETUP.limit.lockout}.`], ['ladder', 'Every kill gives you the next gun.'], ['upgrade', `A new random loadout for everyone every 30 seconds. First to ${SETUP.limit.upgrade}.`]];
function findSheet() { const done: () => void = app.modal('Public match', [h('button', { class: 'way any', 'data-first': true, onclick: app.tap(found('any', () => done())) }, h('b', {}, 'Any mode'), h('span', {}, 'The quickest way in. New modes and maps to pick from after every match.')), h('div', { class: 'menu-list' }, ...PICKS.map(([m, note]) => app.item(MODE_NAMES[m], found(m, () => done()), note)))], () => app.draw(), { done: 'Back', plain: true, cls: 'finding' }); }
/** what stands in the lobby's left column during public play: the search, or the map that came up, the countdown and the vote to skip it */
export function between(pic: (map: string) => string): HTMLElement[] {
  if (searching()) return [steps()]; const V = room.vote; if (!V) return [h('div', { class: 'search', role: 'status' }, h('h2', {}, room.moving ? 'Finding a new host' : 'Next match soon'), h('p', {}, room.moving ? 'The host left. You stay in the same match.' : 'It starts by itself.'))];
  const open = !V.used && !V.mine;
  return [h('div', { class: 'vote' + (!V.wait && V.left <= 5 ? ' soon' : '') }, h('div', { class: 'vote-top' }, V.wait ? h('h2', { role: 'status', class: 'filling' }, 'Waiting for players ', h('b', {}, `${room.list.length + room.others.length}/${PEOPLE}`)) : h('h2', { role: 'timer' }, 'Match starts in ', h('b', {}, String(V.left))), h('small', {}, MODE_NAMES[V.mode])),
    h('div', { class: 'up' + (V.used ? ' new' : '') }, h('img', { src: pic(V.map), alt: '' }), h('div', {}, h('small', {}, V.used ? 'Map skipped. Up next' : 'Up next'), h('b', {}, mapOf(V.map).name))),
    h('div', { class: 'skip-row' }, h('button', { class: 'plain skip' + (V.mine ? ' on' : ''), 'data-k': 'skip', 'data-first': open, disabled: !open, 'aria-pressed': String(V.mine), onclick: app.tap(() => room.skip()) }, V.used ? 'Locked in' : V.mine ? 'Voted to skip' : 'Vote to skip'),
      V.used ? null : h('div', { class: 'skips', role: 'status', 'aria-label': `${V.skips} of ${V.need} votes to skip` }, ...Array.from({ length: V.need }, (_, i) => h('i', { class: i < V.skips ? 'in' : '' })), h('span', {}, `${V.skips}/${V.need}`))))];
}
/** the live count, kept up to date wherever it is shown */
export const countEl = () => (count = h('small', { class: 'online-count' }, said()));

/** a link that opens the game and joins this lobby */
const link = () => `${location.origin}${location.pathname}#${room.code}`;
/** a phone offers its own share sheet; anything else copies the link and says so */
async function share(b: HTMLElement) {
  const say = (t: string) => { b.textContent = t; setTimeout(() => { if (b.isConnected) b.textContent = SHARE; }, 2500); };
  if (TOUCH && navigator.share) { try { await navigator.share({ title: 'GEAR', text: `Join my GEAR match. The code is ${room.code}.`, url: link() }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link()); say('Copied'); } catch { say('Read them the code'); }
}
const SHARE = TOUCH && 'share' in navigator ? 'Share link' : 'Copy link';
/** the top of the lobby: the code once there is one, or the way to get one */
export function party(S: Setup) {
  const note = line(), p = note ? h('p', { class: room.note ? 'bad' : '', role: 'status' }, note) : null;
  if (room.status === 'off') return h('div', { class: 'party' }, p, h('span', {}, 'Playing with friends?'), h('div', { class: 'pals' }, h('button', { class: 'plain', 'data-k': 'invite', onclick: app.tap(() => host(S)) }, room.note ? 'Try again' : 'Invite friends'), h('button', { class: 'plain', 'data-k': 'join', onclick: app.tap(joinSheet) }, 'Join with a code')));
  if (!room.code || room.status === 'joining') return h('div', { class: 'party' }, p);
  const b: HTMLElement = h('button', { class: 'plain', 'data-k': 'share', 'aria-live': 'polite', onclick: app.tap(() => void share(b)) }, SHARE);
  return h('div', { class: 'party' }, h('span', {}, 'Friends join with this code'), h('div', { class: 'code-row' }, h('b', { 'aria-label': 'Code ' + room.code.split('').join(' ') }, room.code), b), p);
}
export const host = (S: Setup) => room.host(card(), S);
/** letters to press as well as a box to type in, because an Xbox controller has no keyboard */
export function joinSheet() {
  const read = (v: string) => v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE), set = (v: string) => { i.value = read(v); if (i.value.length === CODE) { done(); room.join(i.value, card()); } };
  const i = h('input', { type: 'text', class: 'code-in', placeholder: '• • • •', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, inputMode: TOUCH ? 'none' : 'text', 'aria-label': 'Code', oninput: () => set(i.value) });
  const done = app.modal('Join with a code', [h('p', {}, 'Type the four letters on your friend’s screen. You join after the last one.'), i, h('div', { class: 'letters' }, ...[...LETTERS].map((l) => h('button', { onclick: app.tap(() => set(i.value + l)) }, l)), h('button', { class: 'del', onclick: app.tap(() => { i.value = i.value.slice(0, -1); }) }, 'Delete'))], () => { removeEventListener('keydown', typed, true); app.draw(); }, { done: 'Back', plain: true, cls: 'joining' }), typed = (e: KeyboardEvent) => { if (document.activeElement === i || e.ctrlKey || e.metaKey) return; if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); set(i.value + e.key); } else if (e.key === 'Backspace') set(i.value.slice(0, -1)); }; addEventListener('keydown', typed, true); if (!TOUCH) setTimeout(() => i.focus(), 30);
}
/** the player list, from who is really here plus the bots the host asked for */
function sync() {
  const L = app.lobby(); if (!L || room.status === 'off' || !room.setup || !room.list.length) return; const was = new Map(L.members.map((m) => [m.name, m])), all = room.pub ? [...room.list.map((g) => ({ name: g.name, team: g.team, bot: false })), ...room.others.map((name) => ({ name, team: 0, bot: true }))] : arrange(room.list, room.setup); L.mine = room.hosting ? 0 : room.seat;
  L.members = all.map((a, i) => { const o = was.get(a.name); return { id: i < room.list.length ? room.list[i].seat : 100 + i, name: a.name, bot: a.bot, team: a.team, score: o?.score ?? 0, kills: o?.kills ?? 0, deaths: o?.deaths ?? 0 }; });
}
export function scores(L: Lobby, m: Match) { for (const p of m.players) { const q = L.members.find((x) => x.name === p.name); if (q) { q.kills = p.kills; q.deaths = p.deaths; q.score = m.ladder ? m.scores[p.team] * 100 - p.deaths : m.tally(p).points; } } }

/** keep the screen from sleeping during an online match */
let lock: { release(): Promise<void> } | null = null; const awake = async (on: boolean) => { try { if (on && !lock) lock = await (navigator as any).wakeLock?.request('screen') ?? null; else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } };
let hid = 0; document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock = null; if (room.status === 'playing' || room.hosting) void awake(true); room.woke(performance.now() - hid); } else hid = performance.now(); });

export function setup(a: App) {
  app = a; let key = '', out = true, mine = false, shown: number | undefined, was_ = room.status, heads = 0, rang = 0;
  room.onChange = () => {
    // somebody else's lobby is gone, or never opened: nothing to stay in, so back to the menu with the reason
    if (mine && room.status === 'off') { mine = false; if (room.note && app.screen() === 'lobby') { out = true; key = ''; return app.menu(room.note); } } if (room.status !== 'off') mine = guest() || room.pub;
    if (room.count?.pub !== shown) { shown = room.count?.pub; if (app.screen() === 'menu' && !document.querySelector('.modal')) app.redraw(); }
    if (count) count.textContent = said(); void awake(room.status === 'playing' || room.hosting); if (room.status !== 'off' && !app.lobby()) app.setLobby(new Lobby(profile.name)); if (room.status === 'lobby' && (was_ === 'joining' || was_ === 'opening')) sound.lobby(); { /* somebody coming into the pre-game lobby, or leaving it */ const n = room.list.length + room.others.length, on = room.pub && room.status === 'lobby' && was_ === 'lobby' && !!room.vote; if (on && heads && n !== heads && performance.now() - rang > 350) { if (n > heads) sound.lobby(false, 0.75); else sound.left(); rang = performance.now(); } heads = room.status === 'lobby' ? n : 0; } was_ = room.status; const off = room.status === 'off', L = app.lobby(); if (off && !out && L) { L.mine = 0; L.members = L.members.filter((m) => !m.bot).slice(0, 1); L.members[0].id = 0; L.members[0].name = profile.name; L.arrange(game.lastSetup()); } out = off; sync(); const now = [room.status, room.code, room.note, room.list.length, JSON.stringify(room.setup), room.finding, room.moving, room.others.join(), JSON.stringify(room.vote)].join(); if (now === key) return; const was = key; key = now;
    if (guest() && app.screen() === 'menu') return app.go('lobby'); if (was) app.redraw();
  };
  room.onStart = (b) => { app.stopLeaving(); game.end(); app.loading(b.map, () => { if (room.client !== b.client) return; app.begun(b.ticket); game.beginOnline(b); room.ready(); }); };
  room.onOver = () => game.finish();
  // parties: the panel stays current, invites are asked when nothing else is in the way, and the leader is followed
  room.onParty = () => { partyChanged(() => app.redraw()); invitations(() => (app.screen() === 'menu' || app.screen() === 'lobby') && !document.querySelector('.modal')); };
  room.onFollow = (code, pub) => {
    if (!code) { if (room.status !== 'off' && room.status !== 'playing') { room.leave(); if (app.screen() === 'lobby') app.menu('Your party leader went back to the menu.'); } return; }
    if (room.code === code && room.status !== 'off') return; if (app.screen() === 'match' || app.screen() === 'loading') return;
    if (pub) { app.go('lobby'); room.find('any', card(), 0, code); } else room.join(code, card());
  };
  room.onEnd = (gone) => { app.stopLeaving(); app.bank(); game.end(); if (gone && room.status === 'off') { mine = false; app.menu(room.note); } else app.home(); };
}
