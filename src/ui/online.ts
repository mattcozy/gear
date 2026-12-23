// Plain screens for playing with friends: invite, join, and who is connected. All of it talks to `room` in src/net/room.ts and can be redrawn freely.
import { h } from './dom';
import * as game from '../client/game';
import { invited, room } from '../net/room';
import { arrange } from '../net/people';
import { kit, profile } from '../client/profile';
import { TOUCH } from '../client/input';
import { Lobby, type Setup } from '../sim/lobby';
import type { Match } from '../sim/match';

interface App { modal(title: string, body: (HTMLElement | null)[], close?: () => void): () => void; item(label: string, f: (() => void) | null, note?: string): HTMLElement; tap(f: () => void): () => void; sides(): string; lobby(): Lobby | null; setLobby(l: Lobby | null): void; screen(): string; draw(): void; go(s: 'lobby'): void; redraw(): void; stopLeaving(): void; loading(map: string, then: () => void): void }
let app: App, inviting: (() => void) | null = null;
export const card = () => ({ name: profile.name, op: profile.operator, kit: kit() });
/** in somebody else's lobby */
export const guest = () => room.status !== 'off' && !room.hosting;
export const line = () => (room.note ? room.note : room.status === 'opening' ? 'Getting a code' : room.status === 'joining' ? 'Joining' : room.hosting ? `Code ${room.code}` : room.status === 'lobby' ? 'Waiting for the host to start' : 'Send a code or a link');
/** next to someone's name: how they are connected */
export const how = (seat: number) => { const g = room.list.find((x) => x.seat === seat); return !g ? '' : g.link === 'desk' ? 'Slow line' : g.link === 'lost' ? 'Dropped' : 'Online'; };
export const crowd = () => (room.status === 'off' ? '' : `${room.list.length} ${room.list.length === 1 ? 'person' : 'people'}`);
export const swap = () => { const me = room.list.find((g) => g.seat === room.seat || (room.hosting && g.host)); if (me) room.side(1 - me.team); };

let count: HTMLElement | null = null; const said = () => (room.count ? `${room.count.online} online now` : '');
/** the live count, kept up to date wherever it is shown */
export const countEl = () => (count = h('span', { class: 'online-count' }, said()));

export function inviteSheet(S: Setup) {
  const show = () => {
    const box = h('div', { class: 'invite' }), paint = () => { const l = room.link; box.replaceChildren(...(room.code ? [h('h3', {}, room.code), h('p', {}, l), h('button', { class: 'go second', onclick: app.tap(() => { const bad = () => { note.textContent = 'Copy the link above.'; }; if (navigator.share && TOUCH) navigator.share({ title: 'GEAR', text: 'Play GEAR with me', url: l }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(l).then(() => { note.textContent = 'Link copied.'; }, bad); else bad(); }) }, TOUCH ? 'Send link' : 'Copy link'), note] : [h('p', {}, line())])); }, note = h('p', { class: 'help' }, 'Friends open the link on a phone, PC or Xbox.'); paint(); inviting = paint; app.modal('Invite friends', [box], () => { inviting = null; app.draw(); });
  };
  if (room.hosting) return show(); const begin = () => { room.host(card(), S); show(); };
  if (!TOUCH) return begin(); const done = app.modal('Hosting on a phone', [h('p', {}, 'The match runs on this phone. Keep GEAR open and the screen on, or it stops for everyone. A PC makes a better host.'), h('button', { class: 'go second', onclick: app.tap(() => { done(); begin(); }) }, 'Host anyway')]);
}
export function joinSheet() {
  const i = h('input', { type: 'text', maxLength: 5, placeholder: 'Five letters', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Code', value: invited, onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === 'Enter') { e.preventDefault(); done(); } } }); const done = app.modal('Join friends', [i], () => { if (i.value.trim()) room.join(i.value, card()); }); setTimeout(() => i.focus(), 30);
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
    if (count) count.textContent = said(); inviting?.(); void awake(room.status === 'playing' || room.hosting); if (room.status !== 'off' && !app.lobby()) app.setLobby(new Lobby(profile.name)); const off = room.status === 'off', L = app.lobby(); if (off && !out && L) { L.mine = 0; L.members = L.members.filter((m) => !m.bot).slice(0, 1); L.members[0].id = 0; L.members[0].name = profile.name; L.arrange(game.lastSetup()); } out = off; sync(); const now = [room.status, room.code, room.note, room.list.length, JSON.stringify(room.setup)].join(); if (now === key) return; const was = key; key = now;
    if (guest() && app.screen() === 'menu') return app.go('lobby'); if (was) app.redraw();
  };
  room.onStart = (b) => { app.stopLeaving(); game.end(); app.loading(b.map, () => { if (room.client !== b.client) return; game.beginOnline(b); room.ready(); }); };
  room.onOver = () => game.finish();
  room.onEnd = (gone) => { app.stopLeaving(); game.end(); if (gone && room.status === 'off') { const l = new Lobby(profile.name); l.arrange(game.lastSetup()); app.setLobby(l); } app.go('lobby'); };
}
