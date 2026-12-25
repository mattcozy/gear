// Playing with friends: the code and link, the join sheet, and who is here. All of it talks to `room` in src/net/room.ts.
import { h } from './dom';
import type { SheetLook } from './parts';
import * as game from '../client/game';
import { CODE, room } from '../net/room';
import { arrange } from '../net/people';
import { kit, profile } from '../client/profile';
import { operatorOf } from '../art/operators';
import { TOUCH } from '../client/input';
import { Lobby, type Setup } from '../sim/lobby';
import type { Match } from '../sim/match';

interface App { modal(title: string, body: (HTMLElement | null)[], close?: () => void, look?: SheetLook): () => void; item(label: string, f: (() => void) | null, note?: string): HTMLElement; tap(f: () => void): () => void; lobby(): Lobby | null; setLobby(l: Lobby | null): void; screen(): string; draw(): void; go(s: 'lobby'): void; /** the lobby, by way of the new level if there is one */ home(): void; /** out of online play altogether, and why */ menu(why: string): void; /** add what this match has earned so far */ bank(): void; begun(ticket: string): void; redraw(): void; stopLeaving(): void; loading(map: string, then: () => void): void }
let app: App; const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const card = () => ({ name: profile.name, op: profile.operator, kit: kit() });
/** in somebody else's lobby */
export const guest = () => room.status !== 'off' && !room.hosting;
export const line = () => (room.note ? room.note : room.status === 'opening' ? 'Getting your code' : room.status === 'joining' ? (room.returning ? 'Reconnecting' : 'Joining') : room.hosting && TOUCH ? 'Keep GEAR open on this phone' : room.status === 'lobby' && !room.hosting ? 'Waiting for the host' : '');
/** next to someone's name: who they came as, and anything worth knowing about their line */
export const how = (seat: number) => { const g = room.list.find((x) => x.seat === seat); return !g ? '' : g.link === 'lost' ? 'Dropped out' : g.host ? `${operatorOf(g.op).name}, host` : operatorOf(g.op).name; };
export const crowd = () => (room.status === 'off' || !room.list.length ? '' : `${room.list.length} ${room.list.length === 1 ? 'person' : 'people'}`);
export const swap = () => { const me = room.list.find((g) => g.seat === room.seat || (room.hosting && g.host)); if (me) room.side(1 - me.team); };

let count: HTMLElement | null = null; const said = () => (room.count ? `${room.count.online} playing now` : '');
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
  if (room.status === 'off') return h('div', { class: 'party' }, p, h('button', { class: 'plain', 'data-k': 'invite', onclick: app.tap(() => host(S)) }, room.note ? 'Try again' : 'Get a code for friends'));
  if (!room.code || room.status === 'joining') return h('div', { class: 'party' }, p);
  const b: HTMLElement = h('button', { class: 'plain', 'data-k': 'share', 'aria-live': 'polite', onclick: app.tap(() => void share(b)) }, SHARE);
  return h('div', { class: 'party' }, h('span', {}, 'Friends join with this code'), h('div', { class: 'code-row' }, h('b', { 'aria-label': 'Code ' + room.code.split('').join(' ') }, room.code), b), p);
}
export const host = (S: Setup) => room.host(card(), S);
/** letters to press as well as a box to type in, because an Xbox controller has no keyboard */
export function joinSheet() {
  const read = (v: string) => v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE), set = (v: string) => { i.value = read(v); if (i.value.length === CODE) { done(); room.join(i.value, card()); } };
  const i = h('input', { type: 'text', class: 'code-in', placeholder: '• • • •', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, inputMode: TOUCH ? 'none' : 'text', 'aria-label': 'Code', oninput: () => set(i.value) });
  const done = app.modal('Join a friend', [h('p', {}, 'Type the four letters on your friend’s screen. You join after the last one.'), i, h('div', { class: 'letters' }, ...[...LETTERS].map((l) => h('button', { onclick: app.tap(() => set(i.value + l)) }, l)), h('button', { class: 'del', onclick: app.tap(() => { i.value = i.value.slice(0, -1); }) }, 'Delete'))], () => { removeEventListener('keydown', typed, true); app.draw(); }, { done: 'Back', plain: true, cls: 'joining' }), typed = (e: KeyboardEvent) => { if (document.activeElement === i || e.ctrlKey || e.metaKey) return; if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); set(i.value + e.key); } else if (e.key === 'Backspace') set(i.value.slice(0, -1)); }; addEventListener('keydown', typed, true); if (!TOUCH) setTimeout(() => i.focus(), 30);
}
/** the player list, from who is really here plus the bots the host asked for */
function sync() {
  const L = app.lobby(); if (!L || room.status === 'off' || !room.setup || !room.list.length) return; const was = new Map(L.members.map((m) => [m.name, m])), all = arrange(room.list, room.setup); L.mine = room.hosting ? 0 : room.seat;
  L.members = all.map((a, i) => { const o = was.get(a.name); return { id: i < room.list.length ? room.list[i].seat : 100 + i, name: a.name, bot: a.bot, team: a.team, score: o?.score ?? 0, kills: o?.kills ?? 0, deaths: o?.deaths ?? 0 }; });
}
export function scores(L: Lobby, m: Match) { for (const p of m.players) { const q = L.members.find((x) => x.name === p.name); if (q) { q.kills = p.kills; q.deaths = p.deaths; q.score = m.tally(p).points; } } }

/** keep the screen from sleeping during an online match */
let lock: { release(): Promise<void> } | null = null; const awake = async (on: boolean) => { try { if (on && !lock) lock = await (navigator as any).wakeLock?.request('screen') ?? null; else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } };
let hid = 0; document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock = null; if (room.status === 'playing' || room.hosting) void awake(true); room.woke(performance.now() - hid); } else hid = performance.now(); });

export function setup(a: App) {
  app = a; let key = '', out = true, mine = false;
  room.onChange = () => {
    // somebody else's lobby is gone, or never opened: nothing to stay in, so back to the menu with the reason
    if (mine && room.status === 'off') { mine = false; if (room.note && app.screen() === 'lobby') { out = true; key = ''; return app.menu(room.note); } } if (room.status !== 'off') mine = guest();
    if (count) count.textContent = said(); void awake(room.status === 'playing' || room.hosting); if (room.status !== 'off' && !app.lobby()) app.setLobby(new Lobby(profile.name)); const off = room.status === 'off', L = app.lobby(); if (off && !out && L) { L.mine = 0; L.members = L.members.filter((m) => !m.bot).slice(0, 1); L.members[0].id = 0; L.members[0].name = profile.name; L.arrange(game.lastSetup()); } out = off; sync(); const now = [room.status, room.code, room.note, room.list.length, JSON.stringify(room.setup)].join(); if (now === key) return; const was = key; key = now;
    if (guest() && app.screen() === 'menu') return app.go('lobby'); if (was) app.redraw();
  };
  room.onStart = (b) => { app.stopLeaving(); game.end(); app.loading(b.map, () => { if (room.client !== b.client) return; app.begun(b.ticket); game.beginOnline(b); room.ready(); }); };
  room.onOver = () => game.finish();
  room.onEnd = (gone) => { app.stopLeaving(); app.bank(); game.end(); if (gone && room.status === 'off') { mine = false; app.menu(room.note); } else app.home(); };
}
