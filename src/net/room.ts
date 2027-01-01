// Playing with friends. This is the whole interface the screens need: host, join, leave, who is here, how it is going, and how many are online.
import { MAPS, mapOf } from '../sim/maps';
import { solo, type GameEvent, type Rules } from '../sim/match';
import type { MatchSheet } from '../sim/medals';
import { SETUP, rulesFor, type Mode, type Setup } from '../sim/lobby';
import { SITES } from '../sim/sites';
import type { Kit } from '../sim/kit';
import { NetClient } from './client';
import { Engine, bodiesOf, type Place, type Saved } from './engine';
import { decent } from './names';
import { deviceHere } from './device';
import { NET } from './wire';
import { callsign, looksOf, mindOf, newMind, rankOf, split, type Mind } from './crew';
import { HostClock } from './pace';
import { about, oops } from './oops';
import { arrange, plain, readKit, readName, sane, sideFor, type Facts, type Guest, type Seat } from './people';

export type Status = 'off' | 'opening' | 'joining' | 'lobby' | 'starting' | 'playing';
export interface Me { name: string; op: string; kit: Kit; /** prestige × 100 + level */ rank?: number; /** their party, so a host puts friends on one team */ pal?: string }
/** a party as the desk tells it: who leads, who you are, and everyone in it */
export interface PartyNow { id: string; lead: number; me: number; members: { id: number; name: string; on: number; playing: boolean; room: boolean; away: boolean }[] }
export interface PartyInvite { from: number; name: string; size: number; until: number }
export interface Found { id: number; name: string; on: number; playing: boolean; party: boolean }
export interface Began { map: string; rules: Rules; seats: Seat[]; client: NetClient; /** names this match and your place in it */ ticket: string }
/** a line to one other device. `fast` may lose things, `sure` may not */
interface Pipe { kind: 'direct' | 'desk'; fast(a: Uint8Array): void; sure(m: object): void; close(): void; /** when something last came in on it */ heard: number }
interface Peer { id: number; pc: RTCPeerConnection | null; /** straight to them, and through the desk. The first is better, the second always works */ direct: Pipe | null; desk: Pipe | null; /** whichever is good right now */ readonly pipe: Pipe | null; seat: number; key: string; me: Me; team: number; ready: boolean; body: number; heard: number; idle?: number; timer?: ReturnType<typeof setTimeout>; ping: number; /** things said that must arrive, until they say they have them. Then how many were said, how many heard, and an answer on its way */ out: { n: number; m: object; at: number; wait: number }[]; sent: number; got: number; owe?: boolean; /** heard before something that was said first */ early: Map<number, object>; /** they answer, so saying it again makes sense */ acks: boolean; /** the mode they came for */ want: Want }

/** what someone looks for: one mode, or whatever has people in it */
export type Want = Mode | 'any';
export const MODES: Mode[] = ['tdm', 'ffa', 'lockout', 'ladder', 'upgrade'];
const readWant = (v: unknown): Want => (MODES.includes(v as Mode) ? (v as Mode) : 'any'), shuffled = <X>(a: readonly X[]) => { const M = [...a]; for (let i = M.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [M[i], M[j]] = [M[j], M[i]]; } return M; };
/** before a public match: the map that came up and its mode, the votes to skip it and how many it takes, whether yours is one, whether the one skip is used, and seconds left */
export interface Vote { map: string; mode: Mode; skips: number; need: number; mine: boolean; used: boolean; left: number; /** still waiting for players: the countdown starts once everyone is in */ wait?: boolean }
/** prestige × 100 + level, from anybody */
export const readRank = (v: unknown) => { const n = Math.floor(Number(v)); return n > 0 && n <= 1030 && n % 100 >= 1 && n % 100 <= 30 ? n : 1; };
/** letters in a code */
export const CODE = 4;
export const PEOPLE = 8; const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }], enc = new TextEncoder(), dec = new TextDecoder();
/** milliseconds: to get any line at all, to wait for a silent host, to hold a silent player's place, and how quiet a direct line may go in a match and outside one before the desk takes over */
const WAIT = { line: 12000, host: 40000, /** how long to keep trying to get back in after that */ back: 60000, guest: 90000, quiet: 800, idle: 3500 } as const;
/** Public matches, in milliseconds: how long a silent host is given in a match and while one is loading, to reach a room before trying the next, and to find a new host before looking for another match. Then seconds between matches, and until an idle player is warned and removed */
/** how likely a computer player is to vote to skip, each second: on its own, and more for every skip already in */
const SKIP = { alone: 0.012, follow: 0.025 } as const;
const PUB = { /** the chance that a computer player is gone after a match */ go: 0.22, /** how long the last host's own place is kept */ keep: 15000, quiet: 2500, retry: 3500, load: 15000, line: 8000, move: 15000, save: 2000, bytes: 240000, lobby: 15, /** after a skip */ after: 10, warn: 60, out: 90, tries: 6 } as const;
/** this device, as somewhere to run a match: a PC on a steady line first, a phone last */
const fit = () => { const n = (globalThis.navigator ?? {}) as Navigator & { connection?: { type?: string; effectiveType?: string }; deviceMemory?: number }, touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, c = n.connection; return Math.max(0, (touch ? 1 : 5) + (n.hardwareConcurrency >= 8 ? 2 : n.hardwareConcurrency >= 4 ? 1 : 0) + ((n.deviceMemory ?? 4) >= 8 ? 1 : 0) - (c?.type === 'cellular' ? 1 : 0) - (c?.effectiveType && c.effectiveType !== '4g' ? 2 : 0)); };
/** what a key looks like to other people: enough to know it again, useless for pretending to be its owner */
const mark = (k: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of k) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** the only address in what two strangers send each other is the relay's */
const relayed = (d: RTCSessionDescription | null) => d && { type: d.type, sdp: d.sdp.split('\r\n').filter((l) => !l.startsWith('a=candidate') || / typ relay /.test(l)).map((l) => l.replace(/raddr \S+ rport \d+/, 'raddr 0.0.0.0 rport 9')).join('\r\n') };
const WHY: Record<string, string> = { gone: 'That code has no lobby. Check it, or ask for a new one.', full: 'That lobby is full.', old: 'You and the host have different versions. Reload the page.', relay: 'Your network blocks direct connections, and today’s free backup line is used up. Try Wi-Fi.', off: 'Online play isn’t available right now. You can still start a private match.', line: 'Could not reach the host. Try again, or try another network.', left: 'The host left, so the match is over. You keep the points you earned.', kicked: 'The host closed the lobby.', closed: 'Public matches are used up for now, and open again soon. You can still start a private match.', often: 'That was a lot of tries. Wait a few minutes, then look again.', none: 'No match would let you in. Try again.', idle: 'You were away, so you were taken out of the match. You keep the points you earned.' };

export class Room {
  status: Status = 'off'; code = ''; hosting = false; /** the last thing worth telling the player, in plain words */ note = '';
  /** everyone in the lobby, host first */
  list: Guest[] = []; /** your own seat in it */ seat = 0; setup: Setup | null = null;
  /** people with the game open, and how many of those are in a match. Null until known */
  count: { online: number; playing: number; /** public matches: 1 open, 2 closed for now. Missing when they are switched off */ pub?: number } | null = null;
  /** in a public match, or looking for one */ pub = false; /** what you asked for */ want: Want = 'any'; /** still looking */ finding = false; /** the host is gone and somebody else is taking over */ moving = false; /** seconds until you are removed for doing nothing. 0 when all is well */ idle = 0; /** between public matches */ vote: Vote | null = null;
  /** public: who else will be in the next match */ others: string[] = []; /** public: everybody's rank by name, prestige × 100 + level */ ranks: Record<string, number> = {};
  /** seconds since the host was last heard, once it is long enough to say so */
  waiting = 0;
  /** anything above changed */ onChange: () => void = () => {};
  /** a match is starting: build the map, then call ready() */ onStart: (b: Began) => void = () => {};
  /** someone came, went or changed looks during the match */ onSeats: (s: Seat[]) => void = () => {};
  /** the match is over; `sheet` is your part of it */ onOver: (sheet: MatchSheet | null) => void = () => {};
  /** back to the lobby. `gone` means there is no lobby left to go back to */ onEnd: (gone: boolean) => void = () => {};

  private ws: WebSocket | null = null; private queue: string[] = []; private tries = 0; private met = false; private me: Me | null = null; private peers = new Map<number, Peer>(); private engine: Engine | null = null; client: NetClient | null = null; private body = 0; private clockStop: () => void = () => {}; private bundle: { id: number; a: Uint8Array }[] = []; private held = new Map<string, number>(); private lastFacts = 0; private playing = false; private nextSeat = 1; private sheet: MatchSheet | null = null; private tickets = new Map<string, string>();
  private ice: RTCIceServer[] | null = null; private useDesk = false; private boss = 0; private tried: string[] = []; private movedAt = 0; private asked = 0; private saved: Saved | null = null; private seats: Seat[] = []; private savedAt = 0; private ticketMine = ''; private began = 0; private rx = 0; private sentRx = 0; private rxAt = 0; private counted = new WeakMap<RTCPeerConnection, number>(); private ending = false; private near = false; private silent = 0; private next_: ReturnType<typeof setTimeout> | undefined; private skips = new Set<string>(); /** how many computer players are in yet, while a new lobby fills */ private shown = 99; private filling: ReturnType<typeof setTimeout> | undefined; private churned = false; private joining_: ReturnType<typeof setTimeout> | undefined; /** the map of the last match */ private last = '';
  private crew: Mind[] = []; /** every name anybody here has had, in lower case */ private called = new Set<string>(); private readonly key: string; private readonly mapReady = new Set<number>();
  constructor() { let k = ''; try { k = sessionStorage.getItem('gear.key') ?? ''; if (!k) sessionStorage.setItem('gear.key', (k = crypto.randomUUID())); } catch { k = k || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); } this.key = k; }

  /* ---------- the front desk ---------- */
  /** say hello to the desk, so the live count works. Safe to call again */
  connect(asked = false) {
    if (this.ws || (!asked && this.tries >= 99) || !/^https?:$/.test(location.protocol)) return; let ws: WebSocket, opened = false; try { ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/online?on=' + deviceHere()); } catch { return; } this.ws = ws; ws.binaryType = 'arraybuffer';
    ws.onopen = () => { opened = this.met = true; if (this.named) this.tell(this.hi()); if (this.pub && this.status !== 'off' && !this.finding) { if (this.hosting) this.tell({ t: 'host', key: this.key, code: this.code, pub: this.news() }); else this.tell({ t: 'back', code: this.code, ...this.who() }); } else if (this.hosting && !this.pub) this.tell({ t: 'host', key: this.key, code: this.code }); if (this.playing) this.tell({ t: 'play', on: true }); for (const q of this.queue.splice(0)) ws.send(q); };
    ws.onmessage = (e) => { this.tries = 0; if (typeof e.data === 'string') this.desk(JSON.parse(e.data)); else this.parcel(new Uint8Array(e.data)); };
    ws.onclose = (e) => { if (this.ws !== ws) return; if (e.code === 4503 || (!opened && !this.met)) this.tries = 99; this.ws = null; this.count = null; this.queue.length = 0; if (this.pub && e.code === 4503) this.ending = true; if (this.pub && this.finding) return this.fail(e.code === 4503 ? 'closed' : 'off'); if (this.trying && e.code !== 4503) { setTimeout(() => { if (this.ws) return; if (!this.trying) { if (this.returning && this.status === 'joining') this.fail('left'); return; } this.connect(true); this.tell({ t: 'join', code: this.code }); }, 3000); return this.onChange(); } if (this.status === 'opening' || (this.status === 'joining' && !this.peers.get(0)?.pipe)) this.fail('off'); else for (const p of [...this.peers.values()]) { p.desk = null; if (!this.hosting && !p.direct) this.lost(); } this.onChange();
      // never call back a desk that is off or full for today. Otherwise come back slowly, and give up after a few tries: every knock costs a little of the free allowance. Someone with a lobby open keeps knocking once a minute, or their code would be dead while it is still on their screen
      if (this.tries++ < 6 || (this.status !== 'off' && this.tries < 90)) setTimeout(() => { if (!document.hidden || this.hosting) this.connect(); }, Math.min(60000, 750 * 2 ** this.tries)); };
  }
  /* ---------- parties: the desk keeps them, this side shows them and follows the leader ---------- */
  party: PartyNow | null = null; invites: PartyInvite[] = []; found: Found[] = []; /** what happened last, in words: 'Kim declined', 'That invite ran out' */ partyNote = ''; private named = ''; private goto = '';
  /** told when anything about the party changes */ onParty: () => void = () => {};
  /** the leader went somewhere: follow them. An empty code means back to the menu */ onFollow: (code: string, pub: boolean) => void = () => {};
  private hi() { let id = ''; try { id = sessionStorage.getItem('gear.party') ?? ''; } catch { /* private window */ } return { t: 'me', name: this.named, key: this.key, party: id }; }
  /** the name you play under, so friends can find you. Safe to call again */
  hello(name: string) { const n = name.trim().slice(0, 16); if (n === this.named && this.ws) return; this.named = n; this.connect(); if (n) this.tell(this.hi()); }
  lookFor(q: string) { this.tell({ t: 'look', q: q.slice(0, 16) }); }
  invite(id: number) { this.tell({ t: 'invite', to: id }); }
  answer(from: number, yes: boolean) { this.invites = this.invites.filter((i) => i.from !== from); this.tell({ t: 'answer', from, yes }); this.onParty(); }
  leaveParty() { this.tell({ t: 'pleave' }); }
  removeFromParty(id: number) { this.tell({ t: 'pkick', to: id }); }
  makeLeader(id: number) { this.tell({ t: 'plead', to: id }); }
  /** in a party, and not the one who leads it: matches are started for you */
  get following() { return !!this.party && this.party.lead !== this.party.me && this.party.members.filter((m) => !m.away).length > 1; }
  private partyHear(m: any): boolean {
    const say = (t: string) => { this.partyNote = t; this.onParty(); };
    if (m.t === 'party') { this.party = m.party ?? null; try { if (this.party) sessionStorage.setItem('gear.party', this.party.id); else sessionStorage.removeItem('gear.party'); } catch { /* private window */ } if (m.why === 'removed') this.partyNote = 'You were removed from the party.'; this.onParty(); }
    else if (m.t === 'found') { this.found = Array.isArray(m.list) ? m.list.slice(0, 8) : []; this.onParty(); }
    else if (m.t === 'invite') { const until = Date.now() + (Number(m.life) || 45000); this.invites = [...this.invites.filter((i) => i.from !== m.from), { from: Number(m.from), name: readName(m.name), size: Number(m.size) || 1, until }]; setTimeout(() => { const n = this.invites.length; this.invites = this.invites.filter((i) => i.until > Date.now()); if (this.invites.length !== n) this.onParty(); }, until - Date.now() + 100); this.onParty(); }
    else if (m.t === 'invited') say(`Invite sent to ${readName(m.name)}.`);
    else if (m.t === 'pno') say(({ declined: `${readName(m.name)} said no.`, playing: `${readName(m.name)} is in a match right now.`, full: 'That party is full.', expired: 'That invite ran out.', gone: 'They aren\u2019t online any more.', lead: 'Only the party leader can do that.', already: 'They\u2019re already in your party.', often: 'Too many invites at once. Wait a moment.', name: 'Pick a name first.' } as Record<string, string>)[String(m.why)] ?? 'That didn\u2019t work.');
    else if (m.t === 'follow') this.onFollow(String(m.code ?? ''), !!m.pub);
    else return false; return true;
  }
  private tell(m: object) { const s = JSON.stringify(m); if (this.ws?.readyState === 1) this.ws.send(s); else this.queue.push(s); }
  private desk(m: any) {
    if (this.partyHear(m)) return;
    if (m.t === 'count') { this.count = { online: m.online, playing: m.playing, pub: m.pub }; this.onChange(); }
    else if (m.t === 'room') { this.code = m.code; if (this.status === 'opening') this.status = 'lobby'; this.refresh(); }
    else if (m.t === 'open') { this.code = m.code; this.finding = false; this.hosting = true; this.hostTeam = 0; this.nextSeat = 1; { const mode = this.want === 'any' ? (MODES.includes(m.mode) ? m.mode : 'tdm') : this.want; this.setup = this.rules_(this.pick(1, mode)[0], mode); } this.status = 'lobby'; if (Room.first > 0) { this.between(true); this.refresh(); } else this.go(); }
    else if (m.t === 'door' && m.open) { if (this.hosting || this.status === 'off') return; if (!this.pub) { this.pub = true; this.beat(); } this.ice = m.ice; this.useDesk = !!m.desk; this.outside = false; this.boss = m.by; this.code = m.code; if (this.status !== 'joining' && !this.moving) this.adrift(true); /* give this line time to open before saying it is no good either */ if (this.moving) this.asked = performance.now() + PUB.retry; this.hang(); this.call(); }
    else if (m.t === 'stay') this.tell({ t: 'join', code: this.code, ...this.who() }); else if (m.t === 'well') { if (this.hosting) this.tell({ t: 'well' }); } else if (m.t === 'boss') this.promote(m.code); else if (m.t === 'moved') this.demote();
    else if (m.t === 'shut' && m.why === 'closed') this.fail('closed'); else if (m.t === 'shut' && this.pub && !this.hosting && !this.finding) { this.outside = true; this.adrift(); }
    else if (m.t === 'no' && this.pub) { if (!this.hosting) this.fail(m.why); }
    else if (m.t === 'no') { if (m.why === 'gone' && this.trying) return void setTimeout(() => { if (this.trying) this.tell({ t: 'join', code: this.code }); else if (this.returning && this.status === 'joining') this.fail('left'); }, 3000); if (m.why !== 'relay') return this.fail(m.why); this.noRelay = true; const p = this.peers.get(0); if (p) { p.desk = null; if (!p.direct && this.status !== 'joining') this.fail('relay'); } } else if (m.t === 'door') this.call(); else if (m.t === 'knock' && this.hosting) { if (m.ice) this.ice = m.ice; this.open(m.from); } else if (m.t === 'sig') void this.signal(m.from, m.d);
    else if (m.t === 'relay') { const p = this.peers.get(this.hosting ? m.from : 0); if (p && !p.desk) this.pipe(p, this.viaDesk(p)); }
    else if (this.pub && m.t === 'left') { const p = this.peers.get(m.from); setTimeout(() => { if (p && performance.now() - p.heard > 1500) this.drop(p); }, 2000); } else if (this.pub && m.t === 'hostgone') { const p = this.peers.get(0); if (p) setTimeout(() => { if (this.peers.get(0) === p && performance.now() - p.heard > 900) this.adrift(); }, 900); }
    else if (m.t === 'left') { const p = this.peers.get(m.from); if (p) { p.desk = null; if (!p.direct) this.drop(p); } } else if (m.t === 'hostgone' || m.t === 'shut') { const p = this.peers.get(0); if (!this.hosting && p) { p.desk = null; if (!p.direct) this.lost(); } }
  }

  /* ---------- lines to other players ---------- */
  private peer(id: number): Peer { const busy = () => this.status === 'playing', p: Peer = { id, pc: null, direct: null, desk: null, get pipe() { return this.direct && (!this.desk || performance.now() - this.direct.heard < (busy() ? WAIT.quiet : WAIT.idle)) ? this.direct : this.desk; }, seat: -1, key: '', me: { name: 'Recruit', op: '', kit: readKit(null) }, team: 0, ready: false, body: -1, heard: performance.now(), ping: 0, out: [], sent: 0, got: 0, early: new Map(), acks: false, want: 'any' }; this.peers.set(id, p); return p; }
  private line(p: Peer) {
    const pc = (p.pc = new RTCPeerConnection(this.pub ? { iceServers: this.ice ?? [], iceTransportPolicy: 'relay' } : { iceServers: STUN })), chans: Record<string, RTCDataChannel> = {}, take = (c: RTCDataChannel) => {
      chans[c.label] = c; c.binaryType = 'arraybuffer'; c.onopen = () => { if (chans.fast?.readyState === 'open' && chans.sure?.readyState === 'open' && !p.direct) this.pipe(p, { kind: 'direct', heard: performance.now(), fast: (a) => { if (chans.fast.readyState === 'open' && chans.fast.bufferedAmount < 20000) chans.fast.send(a as Uint8Array<ArrayBuffer>); }, sure: (m) => { if (chans.sure.readyState === 'open') chans.sure.send(JSON.stringify(m)); }, close: () => pc.close() }); };
      c.onmessage = (e) => { if (p.direct) p.direct.heard = performance.now(); if (typeof e.data === 'string') this.heard(p, e.data, 'direct'); else this.packet(p, new Uint8Array(e.data)); }; c.onclose = () => this.undirect(p);
    }; pc.ondatachannel = (e) => take(e.channel); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.undirect(p); }; return { pc, take };
  }
  /** the direct line died. The desk line carries on; without one, that was the only way to them */
  private undirect(p: Peer) { if (!p.direct || this.peers.get(p.id) !== p) return; p.direct = null; p.pc?.close(); p.pc = null; if (!p.desk) this.drop(p); else this.refresh(); }
  private gathered(pc: RTCPeerConnection) { if (this.pub) return new Promise<void>((r) => { let t = setTimeout(r, 4000); pc.addEventListener('icecandidate', (e) => { clearTimeout(t); t = setTimeout(r, e.candidate ? 250 : 0); }); }); return new Promise<void>((r) => { const t = setTimeout(r, 1500); if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  /** A guest rings the host. The desk line works at once and on every device, so everyone starts on it; the direct line takes over if and when it opens */
  private call() {
    const p = this.peer(0); if (this.pub) { this.after(p, () => { if (p.pipe || this.peers.get(0) !== p) return; if (this.moving) this.missing(); else this.fail('line'); }, this.moving ? 4000 : PUB.line); if (this.useDesk) return this.tell({ t: 'relay' }); if (typeof RTCPeerConnection === 'undefined') return this.fail('off'); } else this.tell({ t: 'relay' }); if (!this.pub) this.after(p, () => { if (p.pipe || this.peers.get(0) !== p) return; if (this.trying) this.lost(); else this.fail(this.noRelay ? 'relay' : 'line'); }, WAIT.line); if (typeof RTCPeerConnection === 'undefined' || (Room.forceDesk && !this.pub)) return;
    try { const { pc, take } = this.line(p); take(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); take(pc.createDataChannel('sure')); void pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => this.gathered(pc)).then(() => this.tell({ t: 'sig', d: this.pub ? relayed(pc.localDescription) : pc.localDescription })).catch(() => {}); } catch { /* this browser has no direct line */ }
  }
  /** Later, counting only time this device was awake. A page that stood still while it loaded wakes to its own timers first, and the answer it gave up on is next in the queue */
  private after(p: Peer, f: () => void, ms: number) { let left = ms, last = performance.now(); const go = () => { const now = performance.now(); left -= Math.min(600, now - last); last = now; if (left > 0) p.timer = setTimeout(go, Math.min(500, left)); else f(); }; p.timer = setTimeout(go, Math.min(500, ms)); }
  private noRelay = false;
  private open(id: number) { const old = this.peers.get(id); if (old) { old.desk = null; this.drop(old, true); } const p = this.peer(id); p.timer = setTimeout(() => { if (!p.pipe) this.drop(p); }, 20000); }
  private async signal(from: number, d: RTCSessionDescriptionInit) {
    const p = this.peers.get(this.hosting ? from : 0); if (!p || p.direct) return; try { if (this.hosting) { if (typeof RTCPeerConnection === 'undefined') return; const { pc } = this.line(p); await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); this.tell({ t: 'sig', to: from, d: this.pub ? relayed(pc.localDescription) : pc.localDescription }); } else await p.pc?.setRemoteDescription(d); } catch { /* then the desk line it is */ }
  }
  /** first byte says which kind of thing it is: 1 sure, 0 fast */
  private viaDesk(p: Peer): Pipe {
    const put = (k: number, a: Uint8Array) => { const b = new Uint8Array(a.length + 1); b[0] = k; b.set(a, 1); if (this.hosting) { this.bundle.push({ id: p.id, a: b }); if (k) queueMicrotask(() => this.flush()); } else if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(b); };
    return { kind: 'desk', heard: performance.now(), fast: (a) => put(0, a), sure: (m) => put(1, enc.encode(JSON.stringify(m))), close: () => { if (this.hosting) this.tell({ t: 'kick', to: p.id }); } };
  }
  private flush() { if (!this.bundle.length) return; const all = this.bundle.splice(0); if (this.ws?.readyState !== 1 || this.ws.bufferedAmount > 200000) return; /* the desk throws away anything over 32,000 bytes */ while (all.length) { let size = 0, n = 0; while (n < all.length && (n === 0 || size + 4 + all[n].a.length < 30000)) size += 4 + all[n++].a.length; const out = new Uint8Array(size); let i = 0; for (const { id, a } of all.splice(0, n)) { out.set([id >> 8, id & 255, a.length >> 8, a.length & 255], i); out.set(a, i + 4); i += 4 + a.length; } this.ws.send(out); } }
  private parcel(a: Uint8Array) { if (this.pub) this.rx += a.length; const p = this.peers.get(this.hosting ? (a[0] << 8) | a[1] : 0), b = this.hosting ? a.subarray(2) : a; if (!p?.desk) return; p.desk.heard = performance.now(); if (b[0] === 1) this.heard(p, dec.decode(b.subarray(1)), 'desk'); else this.packet(p, b.slice(1)); }
  private pipe(p: Peer, pipe: Pipe) { clearTimeout(p.timer); const first = !p.pipe; p[pipe.kind] = pipe; p.heard = performance.now(); if (first && !this.hosting) this.post(p, { t: 'hello', v: NET.version, key: this.key, want: this.pub ? this.want : undefined, ticket: this.pub && this.client ? this.ticketMine : undefined, ...this.card() }); else if (this.hosting && !first) this.refresh(); }
  /** Say something that has to arrive. A direct line can die without a word and take the last thing said with it, so it is said again, on whichever line works, until they answer. Counts, copies and scores that come round again anyway are said once */
  private post(p: Peer | undefined, m: { t: string } & Record<string, unknown>) { if (!p) return; if (['facts', 'save', 'idle'].includes(m.t) || (this.hosting && m.t === 'vote')) return p.pipe?.sure(m); const n = ++p.sent; p.out.push({ n, m, at: performance.now(), wait: 2000 }); p.pipe?.sure({ ...m, n_: n }); }
  private again_(p: Peer, now: number) { const o = p.out[0]; if (!o || !p.acks || !p.pipe || now - o.at < o.wait) return; const wait = Math.min(8000, o.wait * 2); for (const x of p.out.slice(0, 40)) { x.at = now; x.wait = wait; p.pipe.sure({ ...x.m, n_: x.n }); } }
  /** What to act on now that this has come. Two lines can overtake each other, so something heard too soon waits for what was said before it. Goodbyes don't wait: nothing after them matters, and they may be the last thing the line carries */
  private next(p: Peer, m: any): any[] {
    const n = m.n_; if (typeof n !== 'number') return [m]; if (!p.owe) { p.owe = true; setTimeout(() => { p.owe = false; p.pipe?.sure({ t: 'ack', n: p.got }); }, 150); } if (n <= p.got) return []; if (['hello', 'bye', 'leave', 'no', 'hand'].includes(m.t)) { p.got = n; for (const k of p.early.keys()) if (k <= n) p.early.delete(k); return [m]; }
    if (p.early.size < 200) p.early.set(n, m); const out: any[] = []; for (let e; (e = p.early.get(p.got + 1)); ) { p.early.delete(++p.got); out.push(e); } return out;
  }
  private card() { const m = this.me!; return { name: m.name, op: m.op, kit: plain(m.kit), rank: m.rank, pal: this.party?.id }; }

  /* ---------- what they say to each other ---------- */
  private packet(p: Peer, a: Uint8Array) { p.heard = performance.now(); if (this.hosting) { if (p.body >= 0) this.engine?.receive(p.body, a); } else this.take(a); }
  private instant: GameEvent[] = [];
  private take(a: Uint8Array) { if (this.client) this.instant.push(...this.client.receive(a)); }
  /** events that should be seen and heard right away. The match on screen collects them every tick */
  collect() { return this.instant.splice(0); }

  private heard(p: Peer, text: string, kind: Pipe['kind']) {
    p.heard = performance.now(); if (text.length > 60000) return; let m: any; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return p[kind]?.sure({ t: 'pong', at: m.at }); if (m.t === 'pong') { p.ping = performance.now() - m.at; return; } if (m.t === 'ack') { p.acks = true; p.out = p.out.filter((x) => x.n > m.n); return; } for (const x of this.next(p, m)) { if (this.hosting) this.fromGuest(p, x); else this.fromHost(x); }
  }
  private fromHost(m: any) {
    if (m.t === 'no') this.fail(m.why); else if (this.pub && m.t === 'save') this.saved = m.s; else if (this.pub && m.t === 'hand') this.adrift(true); else if (m.t === 'idle') { this.idle = Number(m.left) || 0; this.onChange(); } else if (m.t === 'vote' && typeof m.map === 'string') { const same = this.vote?.map === m.map; this.vote = { map: m.map, mode: MODES.includes(m.mode) ? m.mode : 'tdm', skips: Number(m.skips) || 0, need: Number(m.need) || 1, mine: same && this.vote!.mine, used: !!m.used, left: Number(m.left) || 0, wait: !!m.wait }; this.onChange(); }
    else if (this.pub && this.moving && this.status === 'playing' && m.t === 'start' && this.client && this.client.match.map.id === m.map && this.body === m.body) this.carryOn(m.seats);
    else if (m.t === 'room') { this.tried.length = 0; this.finding = false; if (this.pub) for (const g of m.list) g.name = decent(readName(g.name)); if (this.moving && this.status === 'lobby') this.moving = false; this.list = m.list; this.others = this.pub && Array.isArray(m.others) ? m.others.slice(0, PEOPLE).map((n: unknown) => decent(readName(n))) : []; this.ranks = {}; if (this.pub && m.ranks && typeof m.ranks === 'object') for (const [k, v] of Object.entries(m.ranks).slice(0, PEOPLE)) this.ranks[decent(readName(k))] = readRank(v); this.seat = m.seat; this.setup = m.setup; this.code = m.code; if (this.status === 'joining') this.status = 'lobby'; this.returning = false; this.note = ''; this.onChange(); }
    else if (m.t === 'start') this.start(m.map, m.rules, m.seats, m.body, String(m.ticket ?? '').slice(0, 40)); else if (m.t === 'seats') { this.people(m.seats); } else if (m.t === 'kit') this.client?.kit(m.id, m.n, readKit(m.kit, true)); else if (m.t === 'facts') { if (this.client && Array.isArray(m.all)) { this.sheet = this.fair_(m.sheet) ?? this.sheet; this.client.facts(m.all); } }
    else if (m.t === 'over') this.finish(m.all, this.fair_(m.sheet), m.scores); else if (m.t === 'lobby') { this.moving = false; this.toLobby(); } else if (m.t === 'bye') { if (this.pub) { this.tell({ t: 'leave' }); this.pub = this.finding = this.moving = false; this.idle = 0; this.vote = null; } this.close(); this.note = WHY[m.why] ?? WHY.left; this.status = 'off'; this.stopClient(); this.onEnd(true); this.onChange(); }
  }
  private fromGuest(p: Peer, m: any) {
    if (m.t === 'hello') {
      if (m.v !== NET.version) { this.post(p, { t: 'no', why: 'old' }); return void setTimeout(() => this.drop(p), 500); } p.key = String(m.key ?? '').slice(0, 40); this.card_(p, m);
      // the same person on a new line: the old one is dead
      for (const q of [...this.peers.values()]) if (q !== p && q.key === p.key && q.key) { p.team = q.team; p.seat = q.seat; this.drop(q, true); }
      if (this.pub && !this.suits(p, readWant(m.want), p.seat >= 0 || !!m.ticket || this.held.has(mark(p.key)))) { this.post(p, { t: 'no', why: 'full' }); return void setTimeout(() => this.drop(p), 500); }
      if (p.seat < 0) { if ([...this.peers.values()].filter((q) => q.seat >= 0).length >= PEOPLE - 1) { this.post(p, { t: 'no', why: 'full' }); return void setTimeout(() => this.drop(p), 500); } p.seat = this.nextSeat++; const others = [...this.peers.values()].filter((q) => q !== p && q.seat >= 0), teams = [this.hostTeam, ...others.map((q) => q.team)], mate = p.me.pal ? (this.party?.id === p.me.pal ? this.hostTeam : others.find((q) => q.me.pal === p.me.pal)?.team) : undefined; /* with their party, while that side has room */ p.team = mate !== undefined && teams.filter((t) => t === mate).length < PEOPLE / 2 ? mate : sideFor(teams); }
      if (this.pub && m.ticket && this.held.has(mark(p.key))) this.tickets.set(p.key, String(m.ticket).slice(0, 40));
      this.refresh(); if (this.engine && !this.engine.over) this.dropIn(p); else if (this.pub && m.ticket) this.post(p, { t: 'lobby' }); if (this.pub) this.tally();
    } else if (p.seat < 0) return; else if (m.t === 'me') { this.card_(p, m); if (p.body >= 0) this.engine?.kitNext(p.body, p.me.kit); this.refresh(); }
    else if (m.t === 'side') { p.team = m.team === 1 ? 1 : 0; this.refresh(); } else if (m.t === 'ready' && (p.body < 0 || !this.engine)) this.post(p, { t: 'lobby' }); else if (m.t === 'ready') { p.ready = true; this.mapReady.add(p.id); this.engine?.plug(p.body, (a) => p.pipe?.fast(a), () => (p.pipe?.kind === 'desk' ? NET.slow : NET.every)); this.refresh(); } else if (m.t === 'leave') { this.held.delete(mark(p.key)); /* they hung up themselves. Hanging up on them too would cut off the line they may already be coming back on */ p.desk = null; this.drop(p); } else if (m.t === 'skip') { if (this.vote && m.map === this.vote.map) { this.skips.add('p' + p.id); this.tally(); } }
  }
  private card_(p: Peer, m: any) { p.me = { name: this.only(this.pub ? decent(readName(m.name)) : readName(m.name), p), op: String(m.op ?? '').slice(0, 20), kit: readKit(m.kit), rank: readRank(m.rank), pal: typeof m.pal === 'string' ? m.pal.slice(0, 12) : undefined }; if (this.pub) this.claim(p.me.name); }
  private all(m: { t: string } & Record<string, unknown>) { for (const p of this.peers.values()) if (p.seat >= 0) this.post(p, m); }

  /* ---------- hosting ---------- */
  hostTeam = 0;
  host(me: Me, setup: Setup) { this.leave(); this.me = me; this.setup = setup; this.hosting = true; this.status = 'opening'; this.note = ''; this.hostTeam = 0; this.nextSeat = 1; this.connect(true); if (!this.ws) return this.fail('off'); if (this.ws.readyState === 1) this.tell({ t: 'host', key: this.key, code: '' }); this.beat(); this.refresh(); }
  /** tell everyone who is here and what the host picked. Call it after changing the setup */
  refresh() {
    if (this.hosting && this.me) { if (this.pub) { const B = this.bots; this.others = B.map((m) => m.name); this.ranks = { [this.me.name]: readRank(this.me.rank) }; for (const p of this.peers.values()) if (p.seat >= 0) this.ranks[p.me.name] = readRank(p.me.rank); for (const m of B) this.ranks[m.name] = rankOf(m); } const host: Guest = { seat: 0, name: this.me.name, op: this.me.op, team: this.hostTeam, host: true, link: 'host', ready: true }; this.list = [host, ...[...this.peers.values()].filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat).map((p): Guest => ({ seat: p.seat, name: p.me.name, op: p.me.op, team: p.team, host: false, link: p.pipe?.kind ?? 'lost', ready: p.ready }))]; for (const p of this.peers.values()) if (p.seat >= 0) this.post(p, { t: 'room', seat: p.seat, list: this.list, setup: this.setup, code: this.code, others: this.pub ? this.others : undefined, ranks: this.pub ? this.ranks : undefined }); }
    this.onChange();
  }
  /** the host starts the match for everyone in the lobby */
  go() {
    if (!this.hosting || !this.setup || !this.me) return; this.stopEngine(); if (this.pub) this.deal(); const S = this.setup; this.last = S.map; this.shown = 99; clearTimeout(this.filling); const rules = rulesFor(S, Math.floor(Math.random() * 2 ** 31)), here = [...this.peers.values()].filter((p) => p.seat >= 0 && p.pipe).sort((a, b) => a.seat - b.seat), people = [{ me: { ...this.me, pal: this.party?.id }, team: this.hostTeam }, ...here]; this.held.clear(); this.tickets.clear(); this.mapReady.clear();
    const E = (this.engine = new Engine(S.map, rules, this.pub ? this.line_(people) : arrange(people.map((p) => ({ name: p.me.name, team: p.team })), S).map((a, i) => ({ ...a, op: people[i]?.me.op ?? '', kit: people[i]?.me.kit ?? null })), S.skill));
    this.wire(E);
    here.forEach((p, i) => { p.body = i + 1; p.ready = false; this.held.set(mark(p.key), i + 1); this.ticket(p.key, true); }); const seats = E.seats(); for (const p of here) this.post(p, { t: 'start', map: S.map, rules: wireRules(rules), seats, body: p.body, ticket: this.ticket(p.key) }); this.start(S.map, rules, seats, 0, this.ticket(this.key, true)); if (this.pub) this.tell({ t: 'state', ...this.news() });
  }
  /** the computer players in so far */
  private get bots() { return this.crew.slice(0, Math.min(this.room_, this.shown)); }
  /** places left for computer players */
  private get room_() { return PEOPLE - 1 - [...this.peers.values()].filter((p) => p.seat >= 0).length; }
  /** Public: who else is in the next match. Most stay from one to the next, and some go */
  private recruit(change: boolean) { if (change) this.crew = this.crew.filter(() => Math.random() > PUB.go); while (this.crew.length > this.room_) this.crew.splice(Math.floor(Math.random() * this.crew.length), 1); while (this.crew.length < this.room_) this.crew.push(newMind(this.called)); }
  /** everybody in it, with computer players shared out so the sides are about as good as each other */
  private line_(people: { me: Me; team: number }[]): Place[] {
    this.recruit(false); const ffa = solo(this.setup!.mode), n = [0, 1].map((t) => people.filter((p) => p.team === t).length) as [number, number], open = n.map((v) => Math.max(0, PEOPLE / 2 - v)) as [number, number], sides = ffa ? [] : split(this.crew, open, n); let k = people.length;
    return [...people.map((p, i) => ({ name: p.me.name, team: ffa ? i : p.team, bot: false, op: p.me.op, kit: p.me.kit, pal: p.me.pal })), ...(ffa ? shuffled(this.crew).map((mind) => ({ mind, team: k++ })) : sides.flatMap((l, team) => l.map((mind) => ({ mind, team })))).map(({ mind, team }) => ({ name: mind.name, team, bot: true, op: looksOf(mind), kit: mind.kit, mind }))];
  }
  /** somebody real has this name now */
  private claim(name: string) { const k = name.toLowerCase(); this.called.add(k); const i = this.crew.findIndex((m) => m.name.toLowerCase() === k); const next = () => { const n = callsign(this.called); this.called.add(n.toLowerCase()); return n; }; if (i >= 0) this.crew[i] = { ...this.crew[i], name: next() }; this.engine?.rename(name, next); }
  private wire(E: Engine) {
    if (this.pub) E.fresh = () => newMind(this.called);
    E.onSeats = () => { const seats = E.seats(); this.all({ t: 'seats', seats }); this.people(seats); }; E.onKit = (id, n, k) => { this.all({ t: 'kit', id, n, kit: plain(k) }); this.client?.kit(id, n, k); };
    E.onOver = () => { const all = E.facts(), scores = E.match.scores; for (const p of this.peers.values()) if (p.body >= 0) this.post(p, { t: 'over', all, scores, sheet: E.sheet(p.body) }); this.finish(all, E.sheet(this.body), scores); };
  }
  /** someone arrives while a match is running */
  private dropIn(p: Peer) {
    const E = this.engine!, was = this.held.get(mark(p.key)), taken = [...this.peers.values()].some((q) => q !== p && q.body === was); if (was !== undefined && !taken && E.match.get(was)?.bot) { p.body = was; E.back(was, p.me.kit, this.pub ? p.me : undefined); } else { this.ticket(p.key, true); p.body = E.seat({ name: p.me.name, team: p.team, bot: false, op: p.me.op, kit: p.me.kit, pal: p.me.pal }, [...this.held.values()]); }
    if (p.body < 0) return; for (const [k, b] of this.held) if (b === p.body && k !== mark(p.key)) this.held.delete(k); this.held.set(mark(p.key), p.body); p.ready = false; if (this.pub && !solo(E.rules.mode)) p.team = E.match.get(p.body)!.team; E.onSeats(); this.post(p, { t: 'start', map: E.map, rules: wireRules(E.rules), seats: E.seats(), body: p.body, ticket: this.ticket(p.key) }); this.post(p, { t: 'facts', all: E.facts(), sheet: E.sheet(p.body) });
  }
  private ticket(key: string, fresh = false) { if (fresh || !this.tickets.has(key)) this.tickets.set(key, crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)); return this.tickets.get(key)!; }
  /** the scoreboard, and to each player their own points and medals so far, so leaving early or losing the host costs nothing */
  private settle() { const E = this.engine; if (!E || E.over) return; this.lastFacts = performance.now(); const all = E.facts(); for (const p of this.peers.values()) if (p.body >= 0) this.post(p, { t: 'facts', all, sheet: E.sheet(p.body) }); this.sheet = E.sheet(this.body); this.client?.facts(all); if (this.pub && !this.near && Math.max(...E.match.scores) >= (E.match.lock ? E.rules.limit - 1 : E.rules.limit * 0.88)) { this.near = true; this.tell({ t: 'state', ...this.news(), left: 0 }); } }
  /** what the next host needs, should this device go away */
  private keep() { const E = this.engine; if (!E || E.over) return; this.savedAt = performance.now(); this.all({ t: 'save', s: E.save([...this.held, [mark(this.key), this.body]]) }); }
  private drop(p: Peer, quiet = false) { clearTimeout(p.timer); if (this.peers.get(p.id) !== p) return; this.peers.delete(p.id); if (!this.hosting) return this.lost(); p.desk?.close(); p.pc?.close(); p.direct = p.desk = null; if (p.body >= 0) { this.engine?.unplug(p.body); if (this.pub && !quiet) this.engine?.vacate(p.body, !this.held.has(mark(p.key))); } if (!quiet) this.refresh(); }
  /** the match runs on a worker's clock: a page's own timers slow down when it is not in front */
  private run() {
    let w: Worker | null = null; try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),4)'], { type: 'text/javascript' }))); } catch { /* plain timer */ }
    const E = this.engine!; const post = new MessageChannel(); let then = () => {}; post.port1.onmessage = () => { if (this.engine === E && this.running) then(); }; const clock = new HostClock(() => { try { E.tick(); } catch (e) { oops('The match on the host', e); } }, (f) => { then = () => { this.mine(performance.now()); f(); this.flush(); }; post.port2.postMessage(0); }); const go = () => { const now = performance.now(); clock.run(now); this.mine(now); this.flush(); if (this.pub && now - this.savedAt > PUB.save) this.keep(); if (now - this.lastFacts > 5000) this.settle(); }; const t = w ? 0 : setInterval(go, 8); if (w) w.onmessage = go; this.running = true; this.clockStop = () => { this.running = false; w?.terminate(); clearInterval(t); post.port1.close(); };
  }
  /** The host plays through the same door as everyone else, with about the same delay as their friends, so hosting is no advantage */
  private toHost: { at: number; a: Uint8Array }[] = []; private toMe: { at: number; a: Uint8Array }[] = [];
  private get fair() { const P = [...this.peers.values()].filter((p) => p.body >= 0 && p.pipe).map((p) => p.ping).sort((a, b) => a - b); return P.length ? Math.min(100, P[P.length >> 1]) / 2 : 0; }
  private mine(now: number) { while (this.toHost[0]?.at <= now) this.engine?.receive(this.body, this.toHost.shift()!.a); while (this.toMe[0]?.at <= now) this.take(this.toMe.shift()!.a); }

  /* ---------- the match on this device ---------- */
  private start(map: string, rules: Rules, seats: Seat[], body: number, ticket: string) {
    if (!MAPS.some((m) => m.id === map)) return; if (rules.mode === 'lockout' && !SITES[map]) return; rules = { mode: rules.mode === 'ffa' || rules.mode === 'lockout' || rules.mode === 'ladder' || rules.mode === 'upgrade' ? rules.mode : 'tdm', limit: rules.limit, seconds: rules.seconds ?? Infinity, warmup: rules.warmup, ...(rules.mode === 'upgrade' ? { seed: Number(rules.seed) >>> 0 } : {}) }; this.stopClient(); this.body = body; this.sheet = null; this.seats = seats; this.ticketMine = ticket; this.began = performance.now(); this.moving = false; this.vote = null; this.idle = 0; clearTimeout(this.next_); this.instant = []; this.toHost = []; this.toMe = []; this.status = 'starting'; const send = (a: Uint8Array) => { if (this.hosting) this.toHost.push({ at: performance.now() + this.fair, a }); else this.peers.get(0)?.pipe?.fast(a); }, every = () => (this.hosting || this.peers.get(0)?.pipe?.kind !== 'desk' ? NET.every : NET.slow);
    this.client = new NetClient(mapOf(map), rules, seats.map((s) => ({ ...s, kit: readKit(s.kit, true) })), body, send, { now: () => performance.now() * 0.06, every }); this.client.match.sheet = () => this.sheet ?? { seconds: 0, points: 0, kills: 0, medals: {}, minutes: [], won: false, draw: false }; this.onStart({ map, rules, seats, client: this.client, ticket }); this.onChange();
  }
  private people(seats: Seat[]) { if (this.pub) for (const s of seats) s.name = decent(readName(s.name)); this.seats = seats; this.client?.people(seats.map((s) => ({ ...s, kit: readKit(s.kit, true) }))); this.onSeats(seats); }
  /** the map is built and the soldiers are here */
  ready() {
    if (this.status !== 'starting') return; this.status = 'playing'; this.play(true); if (!this.hosting) return void this.post(this.peers.get(0), { t: 'ready' });
    const E = this.engine!, from = performance.now(), begin = () => { if (this.engine !== E) return; const wait = [...this.peers.values()].filter((p) => p.body >= 0 && !p.ready).length; if (wait && performance.now() - from < 12000) return void setTimeout(begin, 100); E.plug(this.body, (a) => this.toMe.push({ at: performance.now() + this.fair, a })); this.run(); }; begin(); this.onChange();
  }
  /** Buttons are being pressed and the match takes no notice, or no picture comes. Whatever the reason, sit down again: it costs nothing, and the other way is a player nobody can see or hit */
  private heed() {
    const c = this.client; if (!c || this.status !== 'playing' || this.moving || c.ignored < 3) return; const E = this.engine; c.again(); if (this.hosting) { if (E && !E.over && this.running) { oops('The host was not heard by their own match', this.state()); E.plug(this.body, (a) => this.toMe.push({ at: performance.now() + this.fair, a })); } return; }
    if (!c.fresh) oops('A player was not heard by the host', this.state()); this.post(this.peers.get(0), { t: 'ready' });
  }
  private running = false;
  /** for reports: what this device is in the match, and over which line */
  state() { const h = this.peers.get(0), c = this.client; return `${this.pub ? 'public' : 'friends'} ${this.hosting ? 'host' : 'guest'} ${this.status}${this.moving ? ' moving' : ''} ${this.hosting ? [...this.peers.values()].map((p) => `${p.pipe?.kind ?? 'lost'}${p.ready ? '' : ' loading'}`).join('+') || 'alone' : `${h?.pipe?.kind ?? 'lost'} ping ${Math.round(h?.ping ?? 0)}`} v${NET.version}${c ? ` body ${this.body} ignored ${c.ignored.toFixed(1)}` : ''}`; }
  private play(on: boolean) { this.playing = on; this.tell({ t: 'play', on }); }
  private finish(all: Facts, sheet: MatchSheet | null, scores: number[]) { const c = this.client; if (!c || this.status === 'lobby') return; this.sheet = sheet; c.facts(all); c.match.scores = scores; c.match.phase = 'over'; this.onOver(sheet); }
  /** a new loadout, name or operator */
  update(me: Me) { this.me = this.pub ? { ...me, name: decent(me.name) } : me; if (this.hosting) { if (this.engine && !this.engine.over) this.engine.kitNext(this.body, me.kit); this.refresh(); } else this.post(this.peers.get(0), { t: 'me', ...this.card() }); }
  side(team: number) { if (this.hosting) { this.hostTeam = team; this.refresh(); } else this.post(this.peers.get(0), { t: 'side', team }); }
  /** the host takes everyone back to the lobby */
  again() { if (!this.hosting) return; this.settle(); this.all({ t: 'lobby' }); this.toLobby(); }
  private toLobby() { if (this.status !== 'playing' && this.status !== 'starting') return; if (this.pub && this.engine) this.crew = this.engine.crew(); this.stopEngine(); this.stopClient(); for (const p of this.peers.values()) { p.body = -1; p.ready = false; } this.status = 'lobby'; this.idle = 0; if (this.pub && this.ending) { this.pub = false; return this.fail('closed'); } if (this.pub && this.hosting) this.between(); this.onEnd(false); this.refresh(); }
  private stopClient() { this.client = null; if (this.playing) this.play(false); } private stopEngine() { this.flush(); this.clockStop(); this.clockStop = () => {}; this.engine = null; }

  /* ---------- joining and leaving ---------- */
  /** A public match: straight into one that is running, or one of your own that others drop into */
  /** `wait`: milliseconds the search takes before it is sent. The place is not taken until then */
  private queueing: ReturnType<typeof setTimeout> | undefined;
  /** `to`: the room your party leader found, and no other */
  find(want: Want, me: Me, wait = 0, to = '') { this.leave(); this.goto = to; this.pub = true; this.want = want; this.setup = null; this.crew = []; this.others = []; this.called = new Set([me.name.toLowerCase()]); this.me = { ...me, name: decent(me.name) }; this.tried = []; if (wait <= 0) return this.look(); this.finding = true; this.status = 'joining'; this.connect(true); if (!this.ws) return this.fail('off'); this.onChange(); this.queueing = setTimeout(() => { if (this.pub && this.finding) this.look(); }, wait); }
  private look(failed = false) { this.finding = true; this.outside = false; this.status = 'joining'; this.hosting = false; this.note = ''; this.connect(true); if (!this.ws) return this.fail('off'); this.tell({ t: 'find', ...this.who(), not: this.tried, failed, ...(this.goto && !failed ? { to: this.goto } : {}) }); this.beat(); this.onChange(); }
  private who() { return { v: NET.version, mode: this.want, key: this.key, fit: fit() }; }
  /** that room was no good: the next one, without the player doing anything */
  private onward() { const was = this.status, C = this.code; if (C) this.tried.push(C); this.close(); this.stopEngine(); this.stopClient(); this.moving = false; this.saved = null; this.code = ''; this.list = []; this.look(true); if (was === 'playing' || was === 'starting') this.onEnd(true); }

  /* ---------- a match whose host is gone ---------- */
  /** hang up on the host, but keep the match on screen */
  private hang() { const p = this.peers.get(0); this.peers.clear(); if (p) { clearTimeout(p.timer); p.direct = p.desk = null; p.pc?.close(); } }
  private adrift(told = false) { if (this.hosting || this.moving || this.status === 'off' || this.finding) return; this.moving = true; this.silent = 0; this.movedAt = performance.now(); this.asked = told ? this.movedAt : 0; this.hang(); this.missing(); this.onChange(); }
  /** tell the desk, and again every second and a half until somebody has the match */
  private missing() { const now = performance.now(); if (now - this.movedAt > PUB.move) return this.fail('left'); if (now - this.asked < 1500) return; this.asked = now; this.connect(true); this.tell(this.outside ? { t: 'join', code: this.code, ...this.who() } : { t: 'lost', of: this.boss }); }
  /** the host gave up on this device while it stood still. The match is still there, so ask to be let in again */ private outside = false;
  /** the match goes on, on someone else's device: same body, same score, a new spawn */
  private carryOn(seats: Seat[]) { this.moving = false; this.client!.moved(seats.map((s) => ({ ...s, kit: readKit(s.kit, true) }))); this.people(seats); this.post(this.peers.get(0), { t: 'ready' }); this.onChange(); }
  /** this device runs it now, from the last copy and what is on its own screen */
  private promote(code: string) {
    if (this.hosting || this.status === 'off') return; const c = this.client, S = this.saved, playing = this.status === 'playing', now = performance.now(); this.hang(); this.moving = this.finding = false; this.hosting = true; this.code = code; this.crew = (c ? this.seats.filter((s) => s.bot) : this.others.map((name) => ({ name, id: -1 }))).map((s) => mindOf(S?.minds?.find(([i]) => i === s.id)?.[1] ?? Math.floor(Math.random() * 2 ** 31), s.name)); for (const n of [this.me?.name ?? '', ...this.list.map((g) => g.name), ...this.others, ...this.seats.map((s) => s.name)]) this.called.add(n.toLowerCase()); this.nextSeat = 1; this.near = false; this.hostTeam = c && !solo(c.match.rules.mode) ? c.me.team : 0; if (!this.setup) { const mode = this.want === 'any' ? 'tdm' : this.want; this.setup = this.rules_(this.pick(1, mode)[0], mode); } this.waiting = 0; this.tickets.clear(); if (this.ticketMine) this.tickets.set(this.key, this.ticketMine); this.beat();
    if (c && c.match.phase !== 'over' && this.seats.length) {
      const m = c.match, was = new Map(S?.all.map((a) => [a[0], a])), all = m.players.map((p) => { const a = was.get(p.id), t = m.tally(p), M = { ...a?.[10] }; for (const [k, v] of Object.entries(t.medals)) (M as Record<string, number>)[k] = Math.max((M as Record<string, number>)[k] ?? 0, v ?? 0); return [p.id, Math.max(p.kills, a?.[1] ?? 0), Math.max(p.deaths, a?.[2] ?? 0), Math.max(p.headshots, a?.[3] ?? 0), Math.max(p.shotsFired, a?.[4] ?? 0), Math.max(p.shotsHit, a?.[5] ?? 0), Math.max(t.points, a?.[6] ?? 0), p === c.me ? p.earned : a?.[7] ?? [0, 0, 0], p === c.me ? p.bonus : a?.[8] ?? 0, 0, M, a?.[11] ?? [], ...(m.ladder ? [c.fresh ? a?.[12] ?? 0 : m.ladder.step(p)] : [])] as Saved['all'][number]; });
      const sum = (a: number[]) => a.reduce((n, v) => n + v, 0), from: Saved = { time: (S?.time ?? 0) + (S ? 1 : Math.min(600, (now - this.began) / 1000)), clock: m.phase === 'warmup' ? m.rules.seconds : c.fresh ? (S ? (S.clock < 0 ? Infinity : S.clock) : m.rules.seconds) : m.clock, scores: S && sum(S.scores) > sum(m.scores) ? S.scores : m.scores, skill: S?.skill ?? this.setup.skill, held: [], all, minds: S?.minds };
      // one life a round, so the round goes on from what is on this screen: who is still up and where, the key, the server and its clock
      if (m.lock) { const hp = new Map(S?.bodies?.map((b) => [b[0], b])); if (!c.fresh) { from.lock = m.lock.state(); from.bodies = bodiesOf(m.players).map((b) => { const s = hp.get(b[0]); return b[0] === c.me.id || !s ? b : [...b.slice(0, 7), ...s.slice(7)] as typeof b; }); } else if (S?.lock) { from.lock = S.lock; from.bodies = S.bodies; } }
      const seats = [...this.seats].sort((a, b) => a.id - b.id), E = (this.engine = new Engine(m.map.id, m.rules, seats.map((s) => ({ name: s.name, team: s.team, bot: s.bot, op: s.op, kit: readKit(s.kit, true) })), from.skill, from)); this.held = new Map(S?.held.map(([k, b]) => [k, b])); this.held.delete(mark(this.key));
      for (const s of seats) if (!s.bot && s.id !== this.body) E.expect(s.id); this.wire(E); 
      setTimeout(() => { if (this.engine === E && !E.over) for (const s of seats) if (!s.bot && s.id !== this.body) E.vacate(s.id, false); }, PUB.keep); if (playing) { this.toHost = []; this.toMe = []; const now_ = E.seats(); c.moved(now_.map((s) => ({ ...s, kit: readKit(s.kit, true) }))); this.people(now_); E.plug(this.body, (a) => this.toMe.push({ at: performance.now() + this.fair, a })); this.run(); }
    } else if (c) { this.stopEngine(); setTimeout(() => { if (this.hosting && this.client === c) this.again(); }, 3000); } else this.between();
    this.tell({ t: 'host', key: this.key, code, pub: this.news() }); this.refresh();
  }
  /** somebody else runs it now. This device had gone quiet for too long, so it comes back as a guest, in its own body */
  private demote() { if (!this.hosting) return; clearTimeout(this.next_); this.stopEngine(); const P = [...this.peers.values()]; this.peers.clear(); for (const p of P) { clearTimeout(p.timer); p.direct = p.desk = null; p.pc?.close(); } this.hosting = false; this.vote = null; this.moving = true; this.movedAt = this.asked = performance.now(); this.boss = 0; this.beat(); this.tell({ t: 'join', code: this.code, ...this.who() }); this.onChange(); }

  /* ---------- running a public room ---------- */
  private news() { const E = this.engine, live = !!E && !E.over; return { ...this.who(), mode: this.setup?.mode ?? 'tdm', any: this.free, map: this.setup?.map ?? '', live, left: live ? (/* the clock there is the round's */ E.match.lock ? 7200 : E.match.phase === 'warmup' ? E.rules.seconds : E.match.clock) : 0 }; }
  private rules_(map: string, mode: Mode): Setup { return { ...structuredClone(SETUP), map, mode, mates: 3, foes: 4, rivals: 7, skill: 'normal', minutes: 10 }; }
  /** maps this mode can use, and not the last one played or the one on offer */
  private pick(n: number, mode: Mode) { return shuffled(MAPS.map((m) => m.id).filter((id) => id !== this.last && id !== this.vote?.map && (mode !== 'lockout' || SITES[id]))).slice(0, n); }
  /** nobody here asked for one mode, so each vote brings new ones */
  private get free() { return this.want === 'any' && [...this.peers.values()].every((p) => p.want === 'any'); }
  /** Somebody who came for one mode gets it: this room plays it, or will from the next match on because nobody here minds. Whoever was here before stays, whatever is on */
  private suits(p: Peer, want: Want, back: boolean) {
    const S = this.setup; if (S && !back && want !== 'any' && want !== S.mode) { if (this.engine || !this.free) return false; this.setup = this.rules_(S.map, want); }
    p.want = want; const V = this.vote; if (V && want !== 'any' && want === this.setup?.mode && V.mode !== want) { this.offer(); V.left = Math.max(V.left, 6); this.tell({ t: 'state', ...this.news() }); } return true;
  }
  /** One map comes up, with another mode too when nobody here minds. `keep`: the one already set, for the first match */
  private offer(keep = false) { const V = this.vote; if (!V) return; const S = this.setup!, mode = !keep && this.free ? shuffled(MODES)[0] : S.mode, map = keep ? S.map : (this.pick(1, mode)[0] ?? S.map); this.setup = this.rules_(map, mode); V.map = map; V.mode = mode; V.mine = false; V.skips = 0; this.skips.clear(); }
  /** two people with one name would be hard to tell apart */
  private only(name: string, p: Peer) { const used = new Set([this.me?.name, ...[...this.peers.values()].filter((q) => q !== p && q.seat >= 0 && q.key !== p.key).map((q) => q.me.name)]); let out = name; for (let n = 2; used.has(out); n++) out = `${name.slice(0, 11)} ${n}`; return out; }
  /** even sides for the next match: best, worst, worst, best */
  private deal() { this.near = false; if (solo(this.setup!.mode)) return; const P = [...this.peers.values()].filter((p) => p.seat >= 0), up = Math.random() < 0.5 ? 1 : 0; [null, ...P.sort(() => Math.random() - 0.5)].forEach((p, i) => { const team = (((i + 1) >> 1) + up) & 1; if (p) p.team = team; else this.hostTeam = team; }); }
  /** The lobby before a public match: one map comes up and a countdown runs. Anybody here can vote to skip it, the computer players too, and more of them do once others have. More than half skips it, once */
  private between(first = false) { this.recruit(!first); this.vote = { map: '', mode: 'tdm', skips: 0, need: 1, mine: false, used: false, left: first ? Room.first : PUB.lobby }; this.offer(first); this.tell({ t: 'state', ...this.news() }); clearTimeout(this.next_); this.fill(first); this.vote.wait = this.shown < this.room_; this.churned = false; const go = () => { const V = this.vote; if (!this.hosting || this.status !== 'lobby' || !V) return; V.wait = this.shown < this.room_; if (V.wait) { this.tally(); this.next_ = setTimeout(go, 1000); return; } if (!this.churned && V.left >= 8 && V.left <= 13 && Math.random() < Room.churn) this.churn(); if (--V.left > 0) { this.lean(); this.tally(); this.next_ = setTimeout(go, 1000); return; } this.go(); }; this.next_ = setTimeout(go, 1000); this.tally(); }
  /** A new lobby fills up the way a real one does: you may find it empty, half full or one short, and the rest come in one by one */
  private fill(first: boolean) { clearTimeout(this.filling); this.shown = first ? Math.floor(Math.random() * (this.room_ + 1)) : 99; const next = () => { if (!this.hosting || this.status !== 'lobby' || this.shown >= this.room_) return; this.shown++; this.refresh(); this.tally(); if (this.shown < this.room_) this.filling = setTimeout(next, 400 + Math.random() * 2000); }; if (this.shown < this.room_) this.filling = setTimeout(next, 700 + Math.random() * 1600); }
  /** Now and then one or two get bored and leave before the match, and others are found to take their places a moment later */
  private churn() { this.churned = true; const B = this.bots; for (let n = Math.random() < 0.6 ? 1 : 2; n > 0 && B.length; n--) { const m = B.splice(Math.floor(Math.random() * B.length), 1)[0]; this.crew = this.crew.filter((x) => x !== m); this.skips.delete('b' + m.name); } this.refresh(); this.tally(); const back = () => { if (!this.hosting || this.status !== 'lobby' || this.crew.length >= this.room_) return; this.crew.push(newMind(this.called)); this.refresh(); this.tally(); if (this.crew.length < this.room_) this.joining_ = setTimeout(back, 600 + Math.random() * 1800); }; clearTimeout(this.joining_); this.joining_ = setTimeout(back, 1200 + Math.random() * 2300); }
  /** computer players make up their minds, a second at a time, and not in the first or last two seconds */
  private lean() { const V = this.vote; if (!V || V.used || V.left < 2 || V.left > PUB.lobby - 2) return; for (const m of this.bots) if (!this.skips.has('b' + m.name) && Math.random() < SKIP.alone + SKIP.follow * this.skips.size) this.skips.add('b' + m.name); }
  /** count the skips of whoever is still here, and move on to another map once there are enough */
  private tally() { const V = this.vote; if (!V || !this.hosting) return; const here = new Set(['h', ...[...this.peers.values()].filter((p) => p.seat >= 0).map((p) => 'p' + p.id), ...this.bots.map((m) => 'b' + m.name)]); V.need = Math.floor(here.size / 2) + 1; V.skips = [...this.skips].filter((k) => here.has(k)).length; V.mine = this.skips.has('h'); if (!V.used && V.skips >= V.need) { V.used = true; this.offer(); V.left = PUB.after; this.refresh(); this.tell({ t: 'state', ...this.news() }); } this.showVote(); }
  private showVote() { const V = this.vote; if (!V || !this.hosting) return; this.all({ t: 'vote', map: V.map, mode: V.mode, skips: V.skips, need: V.need, used: V.used, left: V.left, wait: !!V.wait }); this.onChange(); }
  /** vote to skip the map that came up */
  skip() { const V = this.vote; if (!V || V.mine || V.used) return; V.mine = true; if (this.hosting) { this.skips.add('h'); this.tally(); } else { this.post(this.peers.get(0), { t: 'skip', map: V.map }); this.onChange(); } }
  private fair_(s: MatchSheet | null | undefined) { return this.pub ? sane(s, (performance.now() - this.began) / 1000 + 600, this.client?.match.rules.limit ?? SETUP.limit.tdm, this.setup?.mode) : s ?? null; }
  /** people who stopped playing: a warning, then their place goes to someone else */
  private idlers() {
    const E = this.engine; if (!E || E.over || E.match.phase !== 'live') return; const of = (b: number) => { const p = E.match.get(b), t = p ? E.host.idle(p) : 0; return t < PUB.warn ? 0 : Math.max(1, Math.ceil(PUB.out - t)); }, gone = (b: number) => { const p = E.match.get(b); return !!p && E.host.idle(p) >= PUB.out; };
    for (const p of [...this.peers.values()]) { if (p.body < 0 || !p.ready) continue; if (gone(p.body)) { this.post(p, { t: 'facts', all: E.facts(), sheet: E.sheet(p.body) }); this.post(p, { t: 'bye', why: 'idle' }); this.held.delete(mark(p.key)); setTimeout(() => this.drop(p), 300); continue; } const left = of(p.body); if (left || p.idle) this.post(p, { t: 'idle', left }); p.idle = left; }
    if (gone(this.body)) { this.settle(); this.handOff(); this.pub = false; return this.fail('idle'); } const left = of(this.body); if (left !== this.idle) { this.idle = left; this.onChange(); }
  }
  /** What the relay has sent this device, near enough: what the browser counts, plus wrapping it doesn't. The desk adds everyone's up */
  private async weigh() { for (const p of this.peers.values()) { const pc = p.pc; if (!pc) continue; try { let n = 0; (await pc.getStats()).forEach((s: any) => { if (s.type === 'candidate-pair') n += (s.bytesReceived ?? 0) + (s.packetsReceived ?? 0) * 60; }); const was = this.counted.get(pc) ?? 0; if (n > was) { this.rx += n - was; this.counted.set(pc, n); } } catch { /* closed */ } } }
  private report() { this.rxAt = performance.now(); const n = Math.round(this.rx - this.sentRx); this.sentRx = this.rx; if (n > 0) this.tell({ t: 'bytes', n }); }
  /** a public host goes, and says so: a last copy for whoever is next */
  private handOff() { this.keep(); this.all({ t: 'hand' }); this.flush(); this.report(); this.tell({ t: 'leave' }); }

  join(code: string, me: Me) { code = code.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== CODE) { this.note = 'A code has four letters.'; return this.onChange(); } this.leave(); this.me = me; this.code = code; this.status = 'joining'; this.note = ''; this.noRelay = false; this.connect(true); if (!this.ws) return this.fail('off'); this.tell({ t: 'join', code }); this.beat(); this.onChange(); }
  leave() { clearTimeout(this.queueing); if (this.pub && this.status !== 'off') { if (this.hosting) this.handOff(); else { this.post(this.peers.get(0), { t: 'leave' }); this.report(); this.tell({ t: 'leave' }); } } else if (this.hosting) { this.settle(); this.all({ t: 'bye' }); this.flush(); } else this.post(this.peers.get(0), { t: 'leave' }); if (this.status !== 'off' && !this.pub) this.tell({ t: 'leave' }); clearTimeout(this.next_); this.pub = this.finding = this.moving = this.ending = false; this.idle = 0; this.vote = null; this.saved = null; this.stopEngine(); this.stopClient(); this.close(); this.status = 'off'; this.code = ''; this.list = []; this.waiting = 0; this.note = ''; this.onChange(); }
  /** hang up, after a moment for the last words to get out */
  private close() { clearInterval(this.pulse); const P = [...this.peers.values()]; this.peers.clear(); for (const p of P) { clearTimeout(p.timer); p.direct = p.desk = null; setTimeout(() => p.pc?.close(), 300); } this.hosting = false; }
  private fail(why: string) {
    clearTimeout(this.queueing); if (this.pub && ['gone', 'full', 'line', 'old', 'left', 'relay'].includes(why)) { if (this.tried.length < PUB.tries) return this.onward(); why = 'none'; } if (this.pub && this.status !== 'off') this.tell({ t: 'leave' }); clearTimeout(this.next_); this.pub = this.finding = this.moving = this.ending = false; this.idle = 0; this.vote = null; this.saved = null;
    const was = this.status; if ((why === 'gone' || why === 'line') && this.returning) why = 'left'; this.returning = false; this.close(); this.stopEngine(); this.stopClient(); this.status = 'off'; this.code = ''; this.list = []; this.note = WHY[why] ?? WHY.line; if (was === 'playing' || was === 'starting') this.onEnd(true); this.onChange(); }
  /** the line to the host broke. Try once to get back in; the host keeps your body for you */
  private lost() { if (this.hosting || this.status === 'off') return; if (this.pub) return this.status === 'joining' ? this.fail('line') : this.adrift(); const { code, me, status } = this; if (!me || (status === 'joining' && !this.trying)) return this.fail('line'); this.close(); this.stopClient(); if (status === 'playing' || status === 'starting') this.onEnd(true); this.status = 'joining'; this.lostAt = this.returning ? this.lostAt : performance.now(); this.returning = true; this.code = code; this.connect(true); this.tell({ t: 'join', code }); this.beat(); this.onChange(); }
  /** on the way back in after a break */ returning = false; private get trying() { return this.returning && this.status === 'joining' && performance.now() - this.lostAt < WAIT.back; }
  /** this device was away for a while. Phones quietly drop a sleeping page's line, so a host takes a fresh one under the same code */
  woke(ms: number) { if (this.hosting && this.ws && ms > 8000) { const old = this.ws; this.ws = null; old.close(); this.tries = 0; } this.connect(this.hosting || this.pub); }
  private lostAt = 0; private pulse: ReturnType<typeof setInterval> | undefined;
  private beat() {
    clearInterval(this.pulse); let last = performance.now(), beats = 0; this.rxAt = last; this.pulse = setInterval(() => {
      const now = performance.now(), slept = now - last > 4000, boss = this.pub && !this.hosting ? this.peers.get(0) : undefined; /* silence only counts while this device itself was awake to hear it */ if (boss) { if (boss.heard > last) this.silent = 0; else this.silent += Math.min(now - last, 450); } last = now; const away = slept ? now - WAIT.host + 6000 : 0;
      for (const p of [...this.peers.values()]) {
        // it was this device that went quiet, not them: a closed guide, a call, a locked phone. Give them a moment to be heard again
        if (slept) p.heard = this.hosting ? now : away;
        if (p.direct && now - p.direct.heard > 700) p.direct.sure({ t: 'ping', at: now }); if (p.desk && p.pipe === p.desk && now - p.heard > 5000) p.desk.sure({ t: 'ping', at: now });
        this.again_(p, now);
        if (this.hosting && now - p.heard > (this.pub ? 20000 : WAIT.guest)) this.drop(p);
      }
      this.heed();
      if (this.pub) { if (++beats % 3 === 0) { if (this.hosting) this.idlers(); if (beats % 30 === 0) void this.weigh(); if (now - this.rxAt > PUB.bytes) this.report(); } if (this.hosting || !this.pub) return; if (this.moving) return this.missing(); if (boss?.pipe && this.status !== 'joining' && this.silent > (this.status === 'starting' || (this.status === 'playing' && this.client?.fresh) ? PUB.load : this.status === 'lobby' ? 4000 : PUB.quiet)) this.adrift(); return; }
      if (this.hosting) return; const h = this.peers.get(0); if (!h?.pipe) return; const quiet = now - h.heard, was = this.waiting; this.waiting = this.status === 'playing' && quiet > 2500 ? Math.round(quiet / 1000) : 0; if (quiet > WAIT.host) { this.waiting = 0; this.lost(); } else if (was !== this.waiting) this.onChange();
    }, this.pub ? 330 : 1000);
  }
  /** tests: skip the direct line */
  static forceDesk = false; /** seconds of lobby before the first public match. 0 goes straight in */ static first: number = PUB.lobby; /** the chance each second, early in a lobby's countdown, that one or two computer players leave: about a third of lobbies */ static churn = 0.07;
}
/** "no time limit" doesn't survive JSON */
const wireRules = (r: Rules) => ({ ...r, seconds: Number.isFinite(r.seconds) ? r.seconds : null });
export const room = new Room(); about.now = () => room.state(); export const forceDesk = () => { Room.forceDesk = true; };
// closing the tab says goodbye, so friends are not left waiting for a host who has gone
addEventListener('pagehide', () => { if (room.hosting) room.leave(); });
