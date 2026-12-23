// Playing with friends: the code and link, the join sheet, and who is here. All of it talks to `room` in src/net/room.ts.
import { h } from './dom';
import * as game from '../client/game';
import { room } from '../net/room';
import { arrange } from '../net/people';
import { kit, profile } from '../client/profile';
import { operatorOf } from '../art/operators';
import { TOUCH } from '../client/input';
import { Lobby, type Setup } from '../sim/lobby';
import type { Match } from '../sim/match';

interface App { modal(title: string, body: (HTMLElement | null)[], close?: () => void): () => void; item(label: string, f: (() => void) | null, note?: string): HTMLElement; tap(f: () => void): () => void; sides(): string; lobby(): Lobby | null; setLobby(l: Lobby | null): void; screen(): string; draw(): void; go(s: 'lobby'): void; /** the lobby, by way of the new level if there is one */ home(): void; /** add what this match has earned so far */ bank(): void; begun(ticket: string): void; redraw(): void; stopLeaving(): void; loading(map: string, then: () => void): void }
let app: App; const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const card = () => ({ name: profile.name, op: profile.operator, kit: kit() });
/** in somebody else's lobby */
export const guest = () => room.status !== 'off' && !room.hosting;
export const line = () => (room.note ? room.note : room.status === 'opening' ? 'Getting your code' : room.status === 'joining' ? 'Joining' : room.status === 'lobby' && !room.hosting ? 'The host starts the match' : '');
/** next to someone's name: who they came as, and anything worth knowing about their line */
export const how = (seat: number) => { const g = room.list.find((x) => x.seat === seat); return !g ? '' : g.link === 'lost' ? 'Dropped out' : g.host ? `${operatorOf(g.op).name}, host` : operatorOf(g.op).name; };
export const crowd = () => (room.status === 'off' || !room.list.length ? '' : `${room.list.length} ${room.list.length === 1 ? 'person' : 'people'}`);
export const swap = () => { const me = room.list.find((g) => g.seat === room.seat || (room.hosting && g.host)); if (me) room.side(1 - me.team); };

let count: HTMLElement | null = null; const said = () => (room.count ? `${room.count.online} playing now` : '');
/** the live count, kept up to date wherever it is shown */
export const countEl = () => (count = h('small', { class: 'online-count' }, said()));

/** put the link where friends are: the phone's own share sheet, or the clipboard. Where neither works (a controller on Xbox), show it */
function send(b: HTMLElement) {
  const l = room.link, show = () => { app.modal('Your link', [h('p', { class: 'link' }, l), h('p', { class: 'help' }, `Or tell friends to pick Join friends and enter ${room.code}.`)]); }, ok = () => { const was = b.textContent; b.textContent = 'Link copied'; setTimeout(() => { b.textContent = was; }, 2000); };
  if (navigator.share && TOUCH) navigator.share({ title: 'GEAR', text: 'Play GEAR with me', url: l }).catch((e) => { if (e?.name !== 'AbortError') show(); }); else if (navigator.clipboard) navigator.clipboard.writeText(l).then(ok, show); else show();
}
/** the top of the lobby: the code and the link once there is one, or the way to get one */
export function party(S: Setup) {
  const note = line(), head = room.code && room.status !== 'joining' ? [h('div', { class: 'code-row' }, h('b', { 'aria-label': 'Code ' + room.code.split('').join(' ') }, room.code), h('button', { class: 'go second', onclick: app.tap(() => send(document.querySelector<HTMLElement>('.party .go')!)) }, TOUCH && 'share' in navigator ? 'Send link' : 'Copy link'))] : room.status === 'off' ? [h('button', { class: 'go second', onclick: app.tap(() => host(S)) }, 'Invite friends')] : [];
  return h('div', { class: 'party' }, ...head, note ? h('p', { class: room.note ? 'bad' : '', role: 'status' }, note) : null, countEl());
}
export function host(S: Setup) {
  const begin = () => { room.host(card(), S); }; if (!TOUCH) return begin();
  const done = app.modal('Hosting on a phone', [h('p', {}, 'The match runs on this phone. Keep GEAR open and the screen on, or it stops for everyone. A PC makes a better host.'), h('button', { class: 'go second', onclick: app.tap(() => { done(); begin(); }) }, 'Host anyway')]);
}
/** letters to press as well as a box to type in, because an Xbox controller has no keyboard */
export function joinSheet() {
  const read = (v: string) => (/join=([a-z]+)/i.exec(v)?.[1] ?? v).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), set = (v: string) => { i.value = read(v); if (i.value.length === 5) { done(); room.join(i.value, card()); } };
  const i = h('input', { type: 'text', class: 'code-in', placeholder: 'Five letters', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, inputMode: TOUCH ? 'none' : 'text', 'aria-label': 'Code or link', oninput: () => set(i.value) });
  const done = app.modal('Join friends', [i, h('div', { class: 'letters' }, ...[...LETTERS].map((l) => h('button', { onclick: app.tap(() => set(i.value + l)) }, l)), h('button', { class: 'wide', onclick: app.tap(() => { i.value = i.value.slice(0, -1); }) }, 'Delete'))], app.draw); if (!TOUCH) setTimeout(() => i.focus(), 30);
}
/** the player list, from who is really here plus the bots the host asked for */
function sync() {
  const L = app.lobby(); if (!L || room.status === 'off' || !room.setup || !room.list.length) return; const was = new Map(L.members.map((m) => [m.name, m])), all = arrange(room.list, room.setup); L.mine = room.hosting ? 0 : room.seat;
  L.members = all.map((a, i) => { const o = was.get(a.name); return { id: i < room.list.length ? room.list[i].seat : 100 + i, name: a.name, bot: a.bot, team: a.team, score: o?.score ?? 0, kills: o?.kills ?? 0, deaths: o?.deaths ?? 0 }; });
}
export function scores(L: Lobby, m: Match) { for (const p of m.players) { const q = L.members.find((x) => x.name === p.name); if (q) { q.kills = p.kills; q.deaths = p.deaths; q.score = m.tally(p).points; } } }

/** keep the screen from sleeping during an online match */
let lock: { release(): Promise<void> } | null = null; const awake = async (on: boolean) => { try { if (on && !lock) lock = await (navigator as any).wakeLock?.request('screen') ?? null; else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock = null; if (room.status === 'playing' || room.hosting) void awake(true); room.connect(); } });

export function setup(a: App) {
  app = a; let key = '', out = true;
  room.onChange = () => {
    if (count) count.textContent = said(); void awake(room.status === 'playing' || room.hosting); if (room.status !== 'off' && !app.lobby()) app.setLobby(new Lobby(profile.name)); const off = room.status === 'off', L = app.lobby(); if (off && !out && L) { L.mine = 0; L.members = L.members.filter((m) => !m.bot).slice(0, 1); L.members[0].id = 0; L.members[0].name = profile.name; L.arrange(game.lastSetup()); } out = off; sync(); const now = [room.status, room.code, room.note, room.list.length, JSON.stringify(room.setup)].join(); if (now === key) return; const was = key; key = now;
    if (guest() && app.screen() === 'menu') return app.go('lobby'); if (was) app.redraw();
  };
  room.onStart = (b) => { app.stopLeaving(); game.end(); app.loading(b.map, () => { if (room.client !== b.client) return; app.begun(b.ticket); game.beginOnline(b); room.ready(); }); };
  room.onOver = () => game.finish();
  room.onEnd = (gone) => { app.stopLeaving(); app.bank(); game.end(); if (gone && room.status === 'off') { const l = new Lobby(profile.name); l.arrange(game.lastSetup()); app.setLobby(l); } app.home(); };
}
