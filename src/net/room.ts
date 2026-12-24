// Playing with friends. This is the whole interface the screens need: host, join, leave, who is here, how it is going, and how many are online.
import { MAPS, mapOf } from '../sim/maps';
import { FFA, TDM, type GameEvent, type Rules } from '../sim/match';
import type { MatchSheet } from '../sim/medals';
import type { Setup } from '../sim/lobby';
import type { Kit } from '../sim/kit';
import { TICK } from '../sim/tuning';
import { NetClient } from './client';
import { Engine } from './engine';
import { NET } from './wire';
import { arrange, plain, readKit, readName, sideFor, type Facts, type Guest, type Seat } from './people';

export type Status = 'off' | 'opening' | 'joining' | 'lobby' | 'starting' | 'playing';
export interface Me { name: string; op: string; kit: Kit }
export interface Began { map: string; rules: Rules; seats: Seat[]; client: NetClient; /** names this match and your place in it */ ticket: string }
/** a line to one other device. `fast` may lose things, `sure` may not */
interface Pipe { kind: 'direct' | 'desk'; fast(a: Uint8Array): void; sure(m: object): void; close(): void; /** when something last came in on it */ heard: number }
interface Peer { id: number; pc: RTCPeerConnection | null; /** straight to them, and through the desk. The first is better, the second always works */ direct: Pipe | null; desk: Pipe | null; /** whichever is good right now */ readonly pipe: Pipe | null; seat: number; key: string; me: Me; team: number; ready: boolean; body: number; heard: number; timer?: ReturnType<typeof setTimeout>; ping: number }

/** letters in a code */
export const CODE = 4;
const PEOPLE = 8, STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }], enc = new TextEncoder(), dec = new TextDecoder();
/** milliseconds: to get any line at all, to wait for a silent host, to hold a silent player's place, and how quiet a direct line may go in a match and outside one before the desk takes over */
const WAIT = { line: 12000, host: 40000, /** how long to keep trying to get back in after that */ back: 60000, guest: 90000, quiet: 800, idle: 3500 } as const;
const WHY: Record<string, string> = { gone: 'That code has no lobby. Check it, or ask for a new one.', full: 'That lobby is full.', old: 'You and the host have different versions. Reload the page.', relay: 'Your network blocks direct connections, and today’s free backup line is used up. Try Wi-Fi.', off: 'Online play isn’t available right now. You can still play against bots.', line: 'Could not reach the host. Try again, or try another network.', left: 'The host left, so the match is over. You keep the points you earned.', kicked: 'The host closed the lobby.' };

export class Room {
  status: Status = 'off'; code = ''; hosting = false; /** the last thing worth telling the player, in plain words */ note = '';
  /** everyone in the lobby, host first */
  list: Guest[] = []; /** your own seat in it */ seat = 0; setup: Setup | null = null;
  /** people with the game open, and how many of those are in a match. Null until known */
  count: { online: number; playing: number } | null = null;
  /** seconds since the host was last heard, once it is long enough to say so */
  waiting = 0;
  /** anything above changed */ onChange: () => void = () => {};
  /** a match is starting: build the map, then call ready() */ onStart: (b: Began) => void = () => {};
  /** someone came, went or changed looks during the match */ onSeats: (s: Seat[]) => void = () => {};
  /** the match is over; `sheet` is your part of it */ onOver: (sheet: MatchSheet | null) => void = () => {};
  /** back to the lobby. `gone` means there is no lobby left to go back to */ onEnd: (gone: boolean) => void = () => {};

  private ws: WebSocket | null = null; private queue: string[] = []; private tries = 0; private met = false; private me: Me | null = null; private peers = new Map<number, Peer>(); private engine: Engine | null = null; client: NetClient | null = null; private body = 0; private clockStop: () => void = () => {}; private bundle: { id: number; a: Uint8Array }[] = []; private held = new Map<string, number>(); private lastFacts = 0; private playing = false; private nextSeat = 1; private sheet: MatchSheet | null = null; private tickets = new Map<string, string>();
  private readonly key: string; private readonly mapReady = new Set<number>();
  constructor() { let k = ''; try { k = sessionStorage.getItem('gear.key') ?? ''; if (!k) sessionStorage.setItem('gear.key', (k = crypto.randomUUID())); } catch { k = k || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); } this.key = k; }

  /* ---------- the front desk ---------- */
  /** say hello to the desk, so the live count works. Safe to call again */
  connect(asked = false) {
    if (this.ws || (!asked && this.tries >= 99) || !/^https?:$/.test(location.protocol)) return; let ws: WebSocket, opened = false; try { ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/online'); } catch { return; } this.ws = ws; ws.binaryType = 'arraybuffer';
    ws.onopen = () => { opened = this.met = true; if (this.hosting) this.tell({ t: 'host', key: this.key, code: this.code }); if (this.playing) this.tell({ t: 'play', on: true }); for (const q of this.queue.splice(0)) ws.send(q); };
    ws.onmessage = (e) => { this.tries = 0; if (typeof e.data === 'string') this.desk(JSON.parse(e.data)); else this.parcel(new Uint8Array(e.data)); };
    ws.onclose = (e) => { if (this.ws !== ws) return; if (e.code === 4503 || (!opened && !this.met)) this.tries = 99; this.ws = null; this.count = null; this.queue.length = 0; if (this.trying && e.code !== 4503) { setTimeout(() => { if (!this.trying || this.ws) return; this.connect(true); this.tell({ t: 'join', code: this.code }); }, 3000); return this.onChange(); } if (this.status === 'opening' || (this.status === 'joining' && !this.peers.get(0)?.pipe)) this.fail('off'); else for (const p of [...this.peers.values()]) { p.desk = null; if (!this.hosting && !p.direct) this.lost(); } this.onChange();
      // never call back a desk that is off or full for today. Otherwise come back slowly, and give up after a few tries: every knock costs a little of the free allowance
      if (this.tries++ < 6) setTimeout(() => { if (!document.hidden || this.hosting) this.connect(); }, 750 * 2 ** this.tries); };
  }
  private tell(m: object) { const s = JSON.stringify(m); if (this.ws?.readyState === 1) this.ws.send(s); else this.queue.push(s); }
  private desk(m: any) {
    if (m.t === 'count') { this.count = { online: m.online, playing: m.playing }; this.onChange(); }
    else if (m.t === 'room') { this.code = m.code; if (this.status === 'opening') this.status = 'lobby'; this.refresh(); }
    else if (m.t === 'no') { if (m.why === 'gone' && this.trying) return void setTimeout(() => { if (this.trying) this.tell({ t: 'join', code: this.code }); }, 3000); if (m.why !== 'relay') return this.fail(m.why); this.noRelay = true; const p = this.peers.get(0); if (p) { p.desk = null; if (!p.direct && this.status !== 'joining') this.fail('relay'); } } else if (m.t === 'door') this.call(); else if (m.t === 'knock' && this.hosting) this.open(m.from); else if (m.t === 'sig') void this.signal(m.from, m.d);
    else if (m.t === 'relay') { const p = this.peers.get(this.hosting ? m.from : 0); if (p && !p.desk) this.pipe(p, this.viaDesk(p)); }
    else if (m.t === 'left') { const p = this.peers.get(m.from); if (p) { p.desk = null; if (!p.direct) this.drop(p); } } else if (m.t === 'hostgone' || m.t === 'shut') { const p = this.peers.get(0); if (!this.hosting && p) { p.desk = null; if (!p.direct) this.lost(); } }
  }

  /* ---------- lines to other players ---------- */
  private peer(id: number): Peer { const busy = () => this.status === 'playing', p: Peer = { id, pc: null, direct: null, desk: null, get pipe() { return this.direct && (!this.desk || performance.now() - this.direct.heard < (busy() ? WAIT.quiet : WAIT.idle)) ? this.direct : this.desk; }, seat: -1, key: '', me: { name: 'Recruit', op: '', kit: readKit(null) }, team: 0, ready: false, body: -1, heard: performance.now(), ping: 0 }; this.peers.set(id, p); return p; }
  private line(p: Peer) {
    const pc = (p.pc = new RTCPeerConnection({ iceServers: STUN })), chans: Record<string, RTCDataChannel> = {}, take = (c: RTCDataChannel) => {
      chans[c.label] = c; c.binaryType = 'arraybuffer'; c.onopen = () => { if (chans.fast?.readyState === 'open' && chans.sure?.readyState === 'open' && !p.direct) this.pipe(p, { kind: 'direct', heard: performance.now(), fast: (a) => { if (chans.fast.readyState === 'open' && chans.fast.bufferedAmount < 20000) chans.fast.send(a as Uint8Array<ArrayBuffer>); }, sure: (m) => { if (chans.sure.readyState === 'open') chans.sure.send(JSON.stringify(m)); }, close: () => pc.close() }); };
      c.onmessage = (e) => { if (p.direct) p.direct.heard = performance.now(); if (typeof e.data === 'string') this.heard(p, e.data, 'direct'); else this.packet(p, new Uint8Array(e.data)); }; c.onclose = () => this.undirect(p);
    }; pc.ondatachannel = (e) => take(e.channel); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.undirect(p); }; return { pc, take };
  }
  /** the direct line died. The desk line carries on; without one, that was the only way to them */
  private undirect(p: Peer) { if (!p.direct || this.peers.get(p.id) !== p) return; p.direct = null; p.pc?.close(); p.pc = null; if (!p.desk) this.drop(p); else this.refresh(); }
  private gathered(pc: RTCPeerConnection) { return new Promise<void>((r) => { const t = setTimeout(r, 1500); if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  /** A guest rings the host. The desk line works at once and on every device, so everyone starts on it; the direct line takes over if and when it opens */
  private call() {
    const p = this.peer(0); this.tell({ t: 'relay' }); p.timer = setTimeout(() => { if (p.pipe || this.peers.get(0) !== p) return; if (this.trying) this.lost(); else this.fail(this.noRelay ? 'relay' : 'line'); }, WAIT.line); if (typeof RTCPeerConnection === 'undefined' || Room.forceDesk) return;
    try { const { pc, take } = this.line(p); take(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); take(pc.createDataChannel('sure')); void pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => this.gathered(pc)).then(() => this.tell({ t: 'sig', d: pc.localDescription })).catch(() => {}); } catch { /* this browser has no direct line */ }
  }
  private noRelay = false;
  private open(id: number) { const old = this.peers.get(id); if (old) { old.desk = null; this.drop(old, true); } const p = this.peer(id); p.timer = setTimeout(() => { if (!p.pipe) this.drop(p); }, 20000); }
  private async signal(from: number, d: RTCSessionDescriptionInit) {
    const p = this.peers.get(this.hosting ? from : 0); if (!p || p.direct) return; try { if (this.hosting) { if (typeof RTCPeerConnection === 'undefined') return; const { pc } = this.line(p); await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); this.tell({ t: 'sig', to: from, d: pc.localDescription }); } else await p.pc?.setRemoteDescription(d); } catch { /* then the desk line it is */ }
  }
  /** first byte says which kind of thing it is: 1 sure, 0 fast */
  private viaDesk(p: Peer): Pipe {
    const put = (k: number, a: Uint8Array) => { const b = new Uint8Array(a.length + 1); b[0] = k; b.set(a, 1); if (this.hosting) { this.bundle.push({ id: p.id, a: b }); if (k) queueMicrotask(() => this.flush()); } else if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(b); };
    return { kind: 'desk', heard: performance.now(), fast: (a) => put(0, a), sure: (m) => put(1, enc.encode(JSON.stringify(m))), close: () => { if (this.hosting) this.tell({ t: 'kick', to: p.id }); } };
  }
  private flush() { if (!this.bundle.length) return; const all = this.bundle.splice(0); if (this.ws?.readyState !== 1 || this.ws.bufferedAmount > 200000) return; const out = new Uint8Array(all.reduce((n, b) => n + 4 + b.a.length, 0)); let i = 0; for (const { id, a } of all) { out.set([id >> 8, id & 255, a.length >> 8, a.length & 255], i); out.set(a, i + 4); i += 4 + a.length; } this.ws.send(out); }
  private parcel(a: Uint8Array) { const p = this.peers.get(this.hosting ? (a[0] << 8) | a[1] : 0), b = this.hosting ? a.subarray(2) : a; if (!p?.desk) return; p.desk.heard = performance.now(); if (b[0] === 1) this.heard(p, dec.decode(b.subarray(1)), 'desk'); else this.packet(p, b.slice(1)); }
  private pipe(p: Peer, pipe: Pipe) { clearTimeout(p.timer); const first = !p.pipe; p[pipe.kind] = pipe; p.heard = performance.now(); if (first && !this.hosting) pipe.sure({ t: 'hello', v: NET.version, key: this.key, ...this.card() }); else if (this.hosting && !first) this.refresh(); }
  private card() { const m = this.me!; return { name: m.name, op: m.op, kit: plain(m.kit) }; }

  /* ---------- what they say to each other ---------- */
  private packet(p: Peer, a: Uint8Array) { p.heard = performance.now(); if (this.hosting) { if (p.body >= 0) this.engine?.receive(p.body, a); } else this.take(a); }
  private instant: GameEvent[] = [];
  private take(a: Uint8Array) { if (this.client) this.instant.push(...this.client.receive(a)); }
  /** events that should be seen and heard right away. The match on screen collects them every tick */
  collect() { return this.instant.splice(0); }

  private heard(p: Peer, text: string, kind: Pipe['kind']) {
    p.heard = performance.now(); if (text.length > 60000) return; let m: any; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return p[kind]?.sure({ t: 'pong', at: m.at }); if (m.t === 'pong') { p.ping = performance.now() - m.at; return; }
    if (this.hosting) return this.fromGuest(p, m);
    if (m.t === 'no') this.fail(m.why); else if (m.t === 'room') { this.list = m.list; this.seat = m.seat; this.setup = m.setup; this.code = m.code; if (this.status === 'joining') this.status = 'lobby'; this.returning = false; this.note = ''; this.onChange(); }
    else if (m.t === 'start') this.start(m.map, m.rules, m.seats, m.body, String(m.ticket ?? '').slice(0, 40), () => (p.pipe?.kind === 'desk' ? NET.slow : NET.every)); else if (m.t === 'seats') { this.people(m.seats); } else if (m.t === 'kit') this.client?.kit(m.id, m.n, readKit(m.kit)); else if (m.t === 'facts') { if (this.client && Array.isArray(m.all)) { this.sheet = m.sheet ?? this.sheet; this.client.facts(m.all); } }
    else if (m.t === 'over') this.finish(m.all, m.sheet, m.scores); else if (m.t === 'lobby') this.toLobby(); else if (m.t === 'bye') { this.close(); this.note = WHY[m.why] ?? WHY.left; this.status = 'off'; this.stopClient(); this.onEnd(true); this.onChange(); }
  }
  private fromGuest(p: Peer, m: any) {
    if (m.t === 'hello') {
      if (m.v !== NET.version) { p.pipe?.sure({ t: 'no', why: 'old' }); return void setTimeout(() => this.drop(p), 500); } p.key = String(m.key ?? '').slice(0, 40); this.card_(p, m);
      // the same person on a new line: the old one is dead
      for (const q of [...this.peers.values()]) if (q !== p && q.key === p.key && q.key) { p.team = q.team; p.seat = q.seat; this.drop(q, true); }
      if (p.seat < 0) { if ([...this.peers.values()].filter((q) => q.seat >= 0).length >= PEOPLE - 1) { p.pipe?.sure({ t: 'no', why: 'full' }); return void setTimeout(() => this.drop(p), 500); } p.seat = this.nextSeat++; p.team = sideFor([this.hostTeam, ...[...this.peers.values()].filter((q) => q !== p && q.seat >= 0).map((q) => q.team)]); }
      this.refresh(); if (this.engine && !this.engine.over) this.dropIn(p);
    } else if (p.seat < 0) return; else if (m.t === 'me') { this.card_(p, m); if (p.body >= 0) this.engine?.kitNext(p.body, p.me.kit); this.refresh(); }
    else if (m.t === 'side') { p.team = m.team === 1 ? 1 : 0; this.refresh(); } else if (m.t === 'ready' && p.body >= 0) { p.ready = true; this.mapReady.add(p.id); this.engine?.plug(p.body, (a) => p.pipe?.fast(a), () => (p.pipe?.kind === 'desk' ? NET.slow : NET.every)); this.refresh(); } else if (m.t === 'leave') { this.held.delete(p.key); this.drop(p); }
  }
  private card_(p: Peer, m: any) { p.me = { name: readName(m.name), op: String(m.op ?? '').slice(0, 20), kit: readKit(m.kit) }; }
  private all(m: object) { for (const p of this.peers.values()) if (p.seat >= 0) p.pipe?.sure(m); }

  /* ---------- hosting ---------- */
  hostTeam = 0;
  host(me: Me, setup: Setup) { this.leave(); this.me = me; this.setup = setup; this.hosting = true; this.status = 'opening'; this.note = ''; this.hostTeam = 0; this.nextSeat = 1; this.connect(true); if (!this.ws) return this.fail('off'); if (this.ws.readyState === 1) this.tell({ t: 'host', key: this.key, code: '' }); this.beat(); this.refresh(); }
  /** tell everyone who is here and what the host picked. Call it after changing the setup */
  refresh() {
    if (this.hosting && this.me) { const host: Guest = { seat: 0, name: this.me.name, op: this.me.op, team: this.hostTeam, host: true, link: 'host', ready: true }; this.list = [host, ...[...this.peers.values()].filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat).map((p): Guest => ({ seat: p.seat, name: p.me.name, op: p.me.op, team: p.team, host: false, link: p.pipe?.kind ?? 'lost', ready: p.ready }))]; for (const p of this.peers.values()) if (p.seat >= 0) p.pipe?.sure({ t: 'room', seat: p.seat, list: this.list, setup: this.setup, code: this.code }); }
    this.onChange();
  }
  /** the host starts the match for everyone in the lobby */
  go() {
    if (!this.hosting || !this.setup || !this.me) return; this.stopEngine(); const S = this.setup, rules: Rules = { ...(S.mode === 'ffa' ? FFA : TDM), limit: S.limit[S.mode], seconds: S.minutes ? S.minutes * 60 : Infinity }, here = [...this.peers.values()].filter((p) => p.seat >= 0 && p.pipe).sort((a, b) => a.seat - b.seat), people = [{ me: this.me, team: this.hostTeam }, ...here]; this.held.clear(); this.tickets.clear(); this.mapReady.clear();
    const E = (this.engine = new Engine(S.map, rules, arrange(people.map((p) => ({ name: p.me.name, team: p.team })), S).map((a, i) => ({ ...a, op: people[i]?.me.op ?? '', kit: people[i]?.me.kit ?? null })), S.skill));
    E.onSeats = () => { const seats = E.seats(); this.all({ t: 'seats', seats }); this.people(seats); }; E.onKit = (id, n, k) => { this.all({ t: 'kit', id, n, kit: plain(k) }); this.client?.kit(id, n, k); };
    E.onOver = () => { const all = E.facts(), scores = E.match.scores; for (const p of this.peers.values()) if (p.body >= 0) p.pipe?.sure({ t: 'over', all, scores, sheet: E.sheet(p.body) }); this.finish(all, E.sheet(this.body), scores); };
    here.forEach((p, i) => { p.body = i + 1; p.ready = false; this.held.set(p.key, i + 1); this.ticket(p.key, true); }); const seats = E.seats(); for (const p of here) p.pipe?.sure({ t: 'start', map: S.map, rules: wireRules(rules), seats, body: p.body, ticket: this.ticket(p.key) }); this.start(S.map, rules, seats, 0, this.ticket(this.key, true), () => NET.every);
  }
  /** someone arrives while a match is running */
  private dropIn(p: Peer) {
    const E = this.engine!, was = this.held.get(p.key), taken = [...this.peers.values()].some((q) => q !== p && q.body === was); if (was !== undefined && !taken && E.match.get(was)?.bot) { p.body = was; E.back(was, p.me.kit); } else { this.ticket(p.key, true); p.body = E.seat({ name: p.me.name, team: p.team, bot: false, op: p.me.op, kit: p.me.kit }, [...this.held.values()]); }
    if (p.body < 0) return; for (const [k, b] of this.held) if (b === p.body && k !== p.key) this.held.delete(k); this.held.set(p.key, p.body); p.ready = false; E.onSeats(); p.pipe?.sure({ t: 'start', map: E.map, rules: wireRules(E.rules), seats: E.seats(), body: p.body, ticket: this.ticket(p.key) }); p.pipe?.sure({ t: 'facts', all: E.facts(), sheet: E.sheet(p.body) });
  }
  private ticket(key: string, fresh = false) { if (fresh || !this.tickets.has(key)) this.tickets.set(key, crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)); return this.tickets.get(key)!; }
  /** the scoreboard, and to each player their own points and medals so far, so leaving early or losing the host costs nothing */
  private settle() { const E = this.engine; if (!E || E.over) return; this.lastFacts = performance.now(); const all = E.facts(); for (const p of this.peers.values()) if (p.body >= 0) p.pipe?.sure({ t: 'facts', all, sheet: E.sheet(p.body) }); this.sheet = E.sheet(this.body); this.client?.facts(all); }
  private drop(p: Peer, quiet = false) { clearTimeout(p.timer); if (this.peers.get(p.id) !== p) return; this.peers.delete(p.id); if (!this.hosting) return this.lost(); p.desk?.close(); p.pc?.close(); p.direct = p.desk = null; if (p.body >= 0) this.engine?.unplug(p.body); if (!quiet) this.refresh(); }
  /** the match runs on a worker's clock: a page's own timers slow down when it is not in front */
  private run() {
    let w: Worker | null = null; try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),4)'], { type: 'text/javascript' }))); } catch { /* plain timer */ }
    const E = this.engine!; let last = performance.now(), owed = 0; const go = () => { const now = performance.now(); owed = Math.min(owed + now - last, 250); last = now; for (; owed >= TICK * 1000; owed -= TICK * 1000) E.tick(); this.mine(now); this.flush(); if (now - this.lastFacts > 5000) this.settle(); }; const t = w ? 0 : setInterval(go, 8); if (w) w.onmessage = go; this.clockStop = () => { w?.terminate(); clearInterval(t); };
  }
  /** The host plays through the same door as everyone else, with about the same delay as their friends, so hosting is no advantage */
  private toHost: { at: number; a: Uint8Array }[] = []; private toMe: { at: number; a: Uint8Array }[] = [];
  private get fair() { const P = [...this.peers.values()].filter((p) => p.body >= 0 && p.pipe).map((p) => p.ping).sort((a, b) => a - b); return P.length ? Math.min(100, P[P.length >> 1]) / 2 : 0; }
  private mine(now: number) { while (this.toHost[0]?.at <= now) this.engine?.receive(this.body, this.toHost.shift()!.a); while (this.toMe[0]?.at <= now) this.take(this.toMe.shift()!.a); }

  /* ---------- the match on this device ---------- */
  private start(map: string, rules: Rules, seats: Seat[], body: number, ticket: string, every: () => number) {
    if (!MAPS.some((m) => m.id === map)) return; rules = { mode: rules.mode === 'ffa' ? 'ffa' : 'tdm', limit: rules.limit, seconds: rules.seconds ?? Infinity, warmup: rules.warmup }; this.stopClient(); this.body = body; this.sheet = null; this.instant = []; this.toHost = []; this.toMe = []; this.status = 'starting'; const send = this.hosting ? (a: Uint8Array) => this.toHost.push({ at: performance.now() + this.fair, a }) : (a: Uint8Array) => this.peers.get(0)?.pipe?.fast(a);
    this.client = new NetClient(mapOf(map), rules, seats.map((s) => ({ ...s, kit: readKit(s.kit) })), body, send, { now: () => performance.now() * 0.06, every }); this.client.match.sheet = () => this.sheet ?? { seconds: 0, points: 0, kills: 0, medals: {}, minutes: [], won: false, draw: false }; this.onStart({ map, rules, seats, client: this.client, ticket }); this.onChange();
  }
  private people(seats: Seat[]) { this.client?.people(seats.map((s) => ({ ...s, kit: readKit(s.kit) }))); this.onSeats(seats); }
  /** the map is built and the soldiers are here */
  ready() {
    if (this.status !== 'starting') return; this.status = 'playing'; this.play(true); if (!this.hosting) return void this.peers.get(0)?.pipe?.sure({ t: 'ready' });
    const E = this.engine!, from = performance.now(), begin = () => { if (this.engine !== E) return; const wait = [...this.peers.values()].filter((p) => p.body >= 0 && !p.ready).length; if (wait && performance.now() - from < 12000) return void setTimeout(begin, 100); E.plug(this.body, (a) => this.toMe.push({ at: performance.now() + this.fair, a })); this.run(); }; begin(); this.onChange();
  }
  private play(on: boolean) { this.playing = on; this.tell({ t: 'play', on }); }
  private finish(all: Facts, sheet: MatchSheet | null, scores: number[]) { const c = this.client; if (!c || this.status === 'lobby') return; this.sheet = sheet; c.facts(all); c.match.scores = scores; c.match.phase = 'over'; this.onOver(sheet); }
  /** a new loadout, name or operator */
  update(me: Me) { this.me = me; if (this.hosting) { if (this.engine && !this.engine.over) this.engine.kitNext(this.body, me.kit); this.refresh(); } else this.peers.get(0)?.pipe?.sure({ t: 'me', ...this.card() }); }
  side(team: number) { if (this.hosting) { this.hostTeam = team; this.refresh(); } else this.peers.get(0)?.pipe?.sure({ t: 'side', team }); }
  /** the host takes everyone back to the lobby */
  again() { if (!this.hosting) return; this.settle(); this.all({ t: 'lobby' }); this.toLobby(); }
  private toLobby() { if (this.status !== 'playing' && this.status !== 'starting') return; this.stopEngine(); this.stopClient(); for (const p of this.peers.values()) { p.body = -1; p.ready = false; } this.status = 'lobby'; this.onEnd(false); this.refresh(); }
  private stopClient() { this.client = null; if (this.playing) this.play(false); } private stopEngine() { this.flush(); this.clockStop(); this.clockStop = () => {}; this.engine = null; }

  /* ---------- joining and leaving ---------- */
  join(code: string, me: Me) { code = code.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== CODE) { this.note = 'A code has four letters.'; return this.onChange(); } this.leave(); this.me = me; this.code = code; this.status = 'joining'; this.note = ''; this.noRelay = false; this.connect(true); if (!this.ws) return this.fail('off'); this.tell({ t: 'join', code }); this.beat(); this.onChange(); }
  leave() { if (this.hosting) { this.settle(); this.all({ t: 'bye' }); this.flush(); } else this.peers.get(0)?.pipe?.sure({ t: 'leave' }); if (this.status !== 'off') this.tell({ t: 'leave' }); this.stopEngine(); this.stopClient(); this.close(); this.status = 'off'; this.code = ''; this.list = []; this.waiting = 0; this.note = ''; this.onChange(); }
  /** hang up, after a moment for the last words to get out */
  private close() { clearInterval(this.pulse); const P = [...this.peers.values()]; this.peers.clear(); for (const p of P) { clearTimeout(p.timer); p.direct = p.desk = null; setTimeout(() => p.pc?.close(), 300); } this.hosting = false; }
  private fail(why: string) { const was = this.status; if ((why === 'gone' || why === 'line') && this.returning) why = 'left'; this.returning = false; this.close(); this.stopEngine(); this.stopClient(); this.status = 'off'; this.code = ''; this.list = []; this.note = WHY[why] ?? WHY.line; if (was === 'playing' || was === 'starting') this.onEnd(true); this.onChange(); }
  /** the line to the host broke. Try once to get back in; the host keeps your body for you */
  private lost() { if (this.hosting || this.status === 'off') return; const { code, me, status } = this; if (!me || (status === 'joining' && !this.trying)) return this.fail('line'); this.close(); this.stopClient(); if (status === 'playing' || status === 'starting') this.onEnd(true); this.status = 'joining'; this.lostAt = this.returning ? this.lostAt : performance.now(); this.returning = true; this.code = code; this.connect(true); this.tell({ t: 'join', code }); this.beat(); this.onChange(); }
  /** on the way back in after a break */ returning = false; private get trying() { return this.returning && this.status === 'joining' && performance.now() - this.lostAt < WAIT.back; }
  /** this device was away for a while. Phones quietly drop a sleeping page's line, so a host takes a fresh one under the same code */
  woke(ms: number) { if (this.hosting && this.ws && ms > 8000) { const old = this.ws; this.ws = null; old.close(); this.tries = 0; } this.connect(this.hosting); }
  private lostAt = 0; private pulse: ReturnType<typeof setInterval> | undefined;
  private beat() {
    clearInterval(this.pulse); let last = performance.now(); this.pulse = setInterval(() => {
      const now = performance.now(), slept = now - last > 4000; last = now; const away = slept ? now - WAIT.host + 6000 : 0;
      for (const p of [...this.peers.values()]) {
        // it was this device that went quiet, not them: a closed guide, a call, a locked phone. Give them a moment to be heard again
        if (slept) p.heard = this.hosting ? now : away;
        if (p.direct && now - p.direct.heard > 700) p.direct.sure({ t: 'ping', at: now }); if (p.desk && p.pipe === p.desk && now - p.heard > 5000) p.desk.sure({ t: 'ping', at: now });
        if (this.hosting && now - p.heard > WAIT.guest) this.drop(p);
      }
      if (this.hosting) return; const h = this.peers.get(0); if (!h?.pipe) return; const quiet = now - h.heard, was = this.waiting; this.waiting = this.status === 'playing' && quiet > 2500 ? Math.round(quiet / 1000) : 0; if (quiet > WAIT.host) { this.waiting = 0; this.lost(); } else if (was !== this.waiting) this.onChange();
    }, 1000);
  }
  /** tests: skip the direct line */
  static forceDesk = false;
}
/** "no time limit" doesn't survive JSON */
const wireRules = (r: Rules) => ({ ...r, seconds: Number.isFinite(r.seconds) ? r.seconds : null });
export const room = new Room(); export const forceDesk = () => { Room.forceDesk = true; };
// closing the tab says goodbye, so friends are not left waiting for a host who has gone
addEventListener('pagehide', () => { if (room.hosting) room.leave(); });
