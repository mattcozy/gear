// Parties: friends who group up before a match and go into matches together. The front desk keeps them, so there is one truth about who is in which party and who leads it.
// Nothing here runs a match or carries one: a party only decides where its people go. Messages are few and small, inside the desk's daily allowance.
import type { Desk, Socket, Who } from './desk';

/** most in a party (a team's worth), how long an invite stays good, how long someone who dropped off keeps their place, invites a person may have waiting, invites a minute, names a search returns */
export const PARTY = { most: 4, life: 45000, grace: 30000, waiting: 3, minute: 12, found: 8 } as const;
interface Member { id: number; key: string; away: number; /** kept for while they are away */ name: string; on: number }
interface Party { id: string; lead: number; members: Member[] }
interface Invite { from: number; to: number; at: number }
/** a name as players type it: letters, numbers, spaces, a few marks, at most 16 */
export const cleanName = (v: unknown) => String(v ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);

export class Parties {
  private all = new Map<string, Party>(); private invites: Invite[] = []; private pace = new Map<number, { t: number; n: number }>();
  constructor(private d: Desk) {}
  private who(id: number): [Socket, Who] | null { const s = this.d.find(id), w = s && this.d.who.get(s); return s && w ? [s, w] : null; }
  of(id: number) { for (const p of this.all.values()) if (p.members.some((m) => m.id === id)) return p; return undefined; }
  /** the people of `id`'s party who are here, `id` included: 1 for someone on their own */
  size(id: number) { const p = this.of(id); return p ? p.members.filter((m) => !m.away).length : 1; }
  /** is `id` in a party they don't lead? Such a player doesn't start matches */
  follower(id: number) { const p = this.of(id); return !!p && p.lead !== id && p.members.filter((m) => !m.away).length > 1; }
  private tidy() {
    const now = Date.now(); this.invites = this.invites.filter((i) => now - i.at < PARTY.life);
    for (const p of [...this.all.values()]) { const before = p.members.length; p.members = p.members.filter((m) => !m.away || now - m.away < PARTY.grace); if (p.members.length !== before) this.settle(p); }
  }
  /** after a change: a party of one ends, a leader who isn't here hands over, and everyone in it hears how it stands */
  private settle(p: Party) {
    const here = p.members.filter((m) => !m.away); if (!here.length || p.members.length < 2) { for (const m of here) this.tell(m.id, { t: 'party', party: null }); this.all.delete(p.id); return; }
    if (!here.some((m) => m.id === p.lead)) p.lead = here[0].id; this.show(p);
  }
  private show(p: Party) {
    const members = p.members.map((m) => { const x = this.who(m.id); if (x) { m.name = x[1].name ?? m.name; m.on = x[1].on ?? m.on; } return { id: m.id, name: m.name, on: m.on, playing: !!x?.[1].playing, room: !!x?.[1].room, away: !!m.away }; });
    for (const m of p.members) if (!m.away) this.tell(m.id, { t: 'party', party: { id: p.id, lead: p.lead, me: m.id, members } });
  }
  private tell(id: number, m: object) { const x = this.who(id); if (x) this.d.say(x[0], m); }
  private often(id: number) { const now = Date.now(), p = this.pace.get(id); if (!p || now - p.t > 60000) { this.pace.set(id, { t: now, n: 1 }); return false; } return ++p.n > PARTY.minute; }
  private leaveParty(id: number, why = '') { const p = this.of(id); if (!p) return; p.members = p.members.filter((m) => m.id !== id); this.tell(id, { t: 'party', party: null, why }); this.settle(p); }

  /** a message from a player. True when it was about parties */
  hear(s: Socket, w: Who, m: any): boolean {
    const no = (why: string, more: object = {}) => this.d.say(s, { t: 'pno', why, ...more });
    this.tidy();
    switch (m?.t) {
      case 'me': {
        const name = cleanName(m.name), key = String(m.key ?? '').slice(0, 40); this.d.keep(s, { ...w, name, pkey: key.length >= 8 ? key : w.pkey });
        // back after a refresh or a dropped line: the place that was kept for them
        const back = String(m.party ?? ''), p = this.all.get(back), mine = p?.members.find((q) => q.away && q.key === key && key.length >= 8);
        if (p && mine && !this.of(w.id)) { if (p.lead === mine.id) p.lead = w.id; mine.id = w.id; mine.away = 0; this.settle(p); } else { const q = this.of(w.id); if (q) this.show(q); }
        return true;
      }
      case 'look': {
        const q = cleanName(m.q).toLowerCase(); if (!q) return true; const found: object[] = [];
        for (const [, v] of this.d.who) { if (v.id === w.id || !v.name || !v.name.toLowerCase().startsWith(q)) continue; found.push({ id: v.id, name: v.name, on: v.on ?? 6, playing: v.playing, party: !!this.of(v.id) && this.of(v.id) === this.of(w.id) }); if (found.length >= PARTY.found) break; }
        this.d.say(s, { t: 'found', q, list: found }); return true;
      }
      case 'invite': {
        const to = Number(m.to), x = this.who(to); if (!x || to === w.id || !x[1].name) return no('gone'), true; if (!w.name) return no('name'), true;
        const p = this.of(w.id); if (p && p.lead !== w.id) return no('lead'), true; if (p?.members.some((q) => q.id === to)) return no('already'), true; if (p && p.members.length >= PARTY.most) return no('full'), true;
        if (x[1].playing) return no('playing', { name: x[1].name }), true; const had = this.invites.find((i) => i.from === w.id && i.to === to);
        if (had) { had.at = Date.now(); } else { if (this.often(w.id) || this.invites.filter((i) => i.from === w.id).length >= PARTY.waiting) return no('often'), true; this.invites.push({ from: w.id, to, at: Date.now() }); }
        this.d.say(x[0], { t: 'invite', from: w.id, name: w.name, size: p ? p.members.length : 1, life: PARTY.life }); this.d.say(s, { t: 'invited', to, name: x[1].name }); return true;
      }
      case 'answer': {
        const from = Number(m.from), i = this.invites.find((q) => q.from === from && q.to === w.id); this.invites = this.invites.filter((q) => q !== i); if (!i) return no('expired'), true; const x = this.who(from);
        if (!x) return no('gone'), true; if (!m.yes) return this.tell(from, { t: 'pno', why: 'declined', name: w.name ?? '' }), true;
        let p = this.of(from); if (p && p.lead !== from) return no('gone'), true;
        if (!p) { p = { id: Math.random().toString(36).slice(2, 10), lead: from, members: [{ id: from, key: x[1].pkey ?? '', away: 0, name: x[1].name ?? '', on: x[1].on ?? 6 }] }; this.all.set(p.id, p); }
        if (p.members.length >= PARTY.most) return no('full'), true; if (this.of(w.id)) this.leaveParty(w.id); p.members.push({ id: w.id, key: w.pkey ?? '', away: 0, name: w.name ?? '', on: w.on ?? 6 }); this.settle(p);
        // already in a room: the newcomer comes along
        if (x[1].room && !w.playing) this.d.say(s, { t: 'follow', code: x[1].room, pub: !!(x[1].open || x[1].pub) }); return true;
      }
      case 'pleave': this.leaveParty(w.id); return true;
      case 'pkick': { const p = this.of(w.id), to = Number(m.to); if (!p || p.lead !== w.id || to === w.id || !p.members.some((q) => q.id === to)) return no('lead'), true; this.leaveParty(to, 'removed'); return true; }
      case 'plead': { const p = this.of(w.id), to = Number(m.to); if (!p || p.lead !== w.id || !p.members.some((q) => q.id === to && !q.away)) return no('lead'), true; p.lead = to; this.show(p); return true; }
    }
    return false;
  }
  /** the leader has a room: everyone else in the party who is free goes there too */
  pull(s: Socket) {
    const w = this.d.who.get(s), p = w && this.of(w.id); if (!w || !p || p.lead !== w.id || !w.room) return; const pub = !!(w.open || w.pub);
    for (const m of p.members) { if (m.id === w.id || m.away) continue; const x = this.who(m.id); if (x && !x[1].playing && x[1].room !== w.room) this.d.say(x[0], { t: 'follow', code: w.room, pub, mode: w.mode }); }
    this.show(p);
  }
  /** the leader left their room for the menu: the party comes back with them */
  home(s: Socket, room: string) {
    const w = this.d.who.get(s), p = w && this.of(w.id); if (!w || !p || p.lead !== w.id || !room) return;
    for (const m of p.members) { if (m.id === w.id || m.away) continue; const x = this.who(m.id); if (x && x[1].room === room) this.d.say(x[0], { t: 'follow', code: '' }); }
  }
  /** a line to the desk closed: their place is kept a while, in case they come straight back */
  gone(w: Who) { const p = this.of(w.id); this.invites = this.invites.filter((i) => i.from !== w.id && i.to !== w.id); if (!p) return; const m = p.members.find((q) => q.id === w.id)!; m.away = Date.now(); this.settle(p); setTimeout(() => this.tidy(), PARTY.grace + 500); }
  /** someone's state changed (in a room, playing): their party sees it */
  changed(id: number) { const p = this.of(id); if (p) this.show(p); }
}
