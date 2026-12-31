// Parties: the panel on the Play tab, finding a friend by name, invites as they arrive, and following the leader into matches. The desk keeps the party (src/server/party.ts); this only shows it.
import { h } from './dom';
import { modal, tap, topSheet } from './parts';
import { room, type PartyNow } from '../net/room';
import { DEVICES } from '../net/device';
import { sound } from '../client/audio';

const on = (n: number) => { const d = DEVICES[n]; return d && d !== 'Other' ? d : ''; };
const status = (m: PartyNow['members'][number]) => (m.away ? 'Reconnecting' : m.playing ? 'In a match' : m.room ? 'In a lobby' : 'In the menu');
/** the people in your party, with what the leader may do to each, and a way to invite or leave. In the Play tab's right column */
export function partyPanel(redraw: () => void): HTMLElement {
  const P = room.party, lead = !!P && P.lead === P.me, note = room.partyNote ? h('p', { class: 'help', role: 'status' }, room.partyNote) : null;
  if (!P) return h('div', { class: 'panel partybox' }, h('h3', {}, 'Party', h('small', {}, 'Play together')), h('p', { class: 'help' }, 'Invite friends by their name. You go into matches together, on the same team.'), h('button', { class: 'plain', 'data-k': 'party', onclick: tap(() => inviteSheet(redraw)) }, 'Invite a friend'), note);
  const row = (m: PartyNow['members'][number]) => h('button', { class: 'member' + (m.id === P.lead ? ' lead' : '') + (m.away ? ' away' : ''), 'data-k': 'member ' + m.id, disabled: !lead || m.id === P.me, onclick: tap(() => memberSheet(m.id, redraw)), 'aria-label': `${m.name}${m.id === P.lead ? ', leader' : ''}, ${status(m)}` },
    h('i', { class: 'crown', 'aria-hidden': 'true' }, m.id === P.lead ? '\u2605' : ''), h('b', {}, m.id === P.me ? `${m.name} (you)` : m.name), h('small', {}, [status(m), on(m.on)].filter(Boolean).join(', ')));
  const leader = P.members.find((m) => m.id === P.lead);
  return h('div', { class: 'panel partybox' }, h('h3', {}, 'Party', h('small', {}, `${P.members.length} of 4`)), h('div', { class: 'members' }, ...P.members.map(row)),
    h('p', { class: 'help' }, lead ? 'You start the matches. Everyone here comes with you.' : `${leader?.name ?? 'The leader'} starts the matches. You go in together.`), note,
    h('div', { class: 'pals' }, lead && P.members.length < 4 ? h('button', { class: 'plain', 'data-k': 'party', onclick: tap(() => inviteSheet(redraw)) }, 'Invite') : null, h('button', { class: 'plain', 'data-k': 'leave party', onclick: tap(() => { room.leaveParty(); room.partyNote = ''; }) }, 'Leave party')));
}
/** the leader's choices for one person */
function memberSheet(id: number, redraw: () => void) {
  const m = room.party?.members.find((q) => q.id === id); if (!m) return;
  const done = modal(m.name, [h('p', { class: 'help' }, status(m)), h('div', { class: 'menu-list' },
    h('button', { class: 'plain', 'data-first': true, 'data-k': 'make leader', disabled: m.away, onclick: tap(() => { room.makeLeader(id); done(); }) }, 'Make leader'),
    h('button', { class: 'plain', 'data-k': 'remove', onclick: tap(() => { room.removeFromParty(id); done(); }) }, 'Remove from the party'))], redraw, { done: 'Back', plain: true });
}
/** find someone by the name they play under, and invite them. A controller types with the console's own keyboard */
let shown: (() => void) | null = null;
export function inviteSheet(redraw: () => void) {
  room.found = []; room.partyNote = ''; const box = h('div', { class: 'found' }), say = h('p', { class: 'help', role: 'status' }, 'Type the start of their name, then search.');
  const i = h('input', { type: 'text', maxLength: 16, placeholder: 'Their name', autocomplete: 'off', spellcheck: false, 'aria-label': 'Their name', enterKeyHint: 'search', 'data-first': true, onkeydown: (e: KeyboardEvent) => { if (!/^(Escape|ArrowUp|ArrowDown)$/.test(e.key)) e.stopPropagation(); if (e.key === 'Enter') go(); }, onkeyup: (e: Event) => e.stopPropagation(), onkeypress: (e: Event) => e.stopPropagation(), onpointerdown: (e: Event) => { e.stopPropagation(); setTimeout(() => i.focus(), 0); } }) as HTMLInputElement;
  const go = () => { const q = i.value.trim(); if (!q) return; say.textContent = 'Searching\u2026'; room.lookFor(q); };
  const paint = () => {
    const P = room.party, list = room.found.filter((f) => !P?.members.some((m) => m.id === f.id)); if (room.partyNote) say.textContent = room.partyNote; else if (say.textContent === 'Searching\u2026') say.textContent = list.length ? 'Pick who to invite.' : 'Nobody online by that name right now.';
    box.replaceChildren(...list.map((f) => h('button', { class: 'plain found-one', 'data-k': 'invite ' + f.id, disabled: f.playing, onclick: tap(() => room.invite(f.id)) }, h('b', {}, f.name), h('small', {}, f.playing ? 'In a match' : [on(f.on), 'Invite'].filter(Boolean).join(', ')))));
  };
  const done = modal('Invite a friend', [h('div', { class: 'search-row' }, i, h('button', { class: 'go', 'data-k': 'search', onclick: tap(go) }, 'Search')), say, box], () => { shown = null; redraw(); }, { done: 'Done', plain: true });
  shown = paint; void done; setTimeout(() => i.focus(), 30);
}
/** an invite that came in: answered in a sheet, never during a match */
const asked = new Set<number>();
export function invitations(free: () => boolean) {
  for (const v of room.invites) {
    if (asked.has(v.from) || !free() || topSheet()) continue; asked.add(v.from); sound.lobby(true);
    let answered = false; const yes = h('button', { class: 'plain', 'data-k': 'decline', onclick: tap(() => { answered = true; room.answer(v.from, false); done(); }) }, 'No thanks');
    const done = modal('Party invite', [h('p', {}, `${v.name} invited you to their party${v.size > 1 ? ` of ${v.size}` : ''}. You'd go into matches together.`)], () => { if (!answered) room.answer(v.from, true); asked.delete(v.from); }, { done: 'Join', also: yes, cls: 'ask', step: () => { if (!answered) { answered = true; room.answer(v.from, false); } return false; } });
    setTimeout(() => { if (!answered && room.invites.every((q) => q.from !== v.from)) { answered = true; done(); } }, Math.max(0, v.until - Date.now()));
  }
}
/** keep the panel and any open search up to date */
export function partyChanged(redraw: () => void) { shown?.(); redraw(); }
