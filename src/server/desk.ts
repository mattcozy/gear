// The front desk: gives out room codes, introduces players to each other and counts who is online. It never runs a match.
// Everything it does counts against the account's free daily allowance, which another live game shares, so it stops itself long before that runs out.
import type { Mode } from '../sim/lobby';
import { DEVICES, readDevice } from '../net/device';
import { Log, owner } from './log';
import { Public, readMode, readWhere, type Pub, type Where } from './public';
import { Parties } from './party';
export interface Socket { send(d: string | ArrayBuffer | Uint8Array): void; close(code?: number, why?: string): void; serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }
export interface State { acceptWebSocket(s: Socket): void; getWebSockets(): Socket[]; storage: { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void> }; blockConcurrencyWhile(f: () => Promise<void>): void }
export interface DeskEnv { DESK?: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }; ONLINE?: string; /** a lower daily limit than DAILY.all. It can never raise it */ DAILY?: string;
  /** Matches with strangers: 'on', and nothing else, shows them. They also need the relay's two keys, kept as secrets */ PUBLIC?: string; TURN_KEY_ID?: string; TURN_KEY_TOKEN?: string; /** tests only: a pretend relay, or none */ TURN_API?: string; RELAY?: string }
declare const WebSocketPair: { new (): { 0: Socket; 1: Socket } };

export const DAILY = { /** requests a day, of the account's 100,000 */ all: 20000, /** of those, how many may carry matches for players who can't connect directly */ relay: 16000, /** messages in that count as one request */ ratio: 20, /** the share at which public matches stop, so friends can still play */ open: 0.75 } as const;
/** tells the game not to call back today */
export const CLOSED = 4503;
export const FRIENDS = 7, /** seconds a match may go on after the desk has closed for the day */ CREDIT = 660; const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', today = () => Math.floor(Date.now() / 864e5);
export interface Who { id: number; /** room they are in, and whether it is theirs */ room: string; host: boolean; /** lets a host who dropped off claim the same room */ key: string; playing: boolean; /** their match goes through here */ relay: boolean;
  /** in a public room, and the room itself if it is theirs */ /** a public host: when it was last asked if it is there, and when it last said so */ asked?: number; well?: number; open?: boolean; pub?: Pub; /** their address, scrambled, and roughly where that is */ from?: string; where?: Where; /** how good a host they would make, 0 to 9 */ fit?: number; v?: number; mode?: Mode; /** their host's key */ boss?: string; /** when they last could not hear their host */ lost?: number; /** when they were last sent to a host */ sat?: number; /** what the relay sent them is counted up to here */ since?: number; /** the kind of device they are on */ on?: number; /** the name they play under, for parties, and the key that gets their party place back after a refresh */ name?: string; pkey?: string }

export class Desk {
  readonly who = new Map<Socket, Who>(); private readonly pub: Public; readonly party: Parties; private readonly log: Log; private day = today(); private used = 0; private relayed = 0; private saved = 0; private told = 0; private soon = false; private pace = new Map<Socket, { t: number; n: number }>();
  private readonly most: number; private readonly mostRelay: number;
  constructor(readonly state: State, env: DeskEnv = {}) {
    this.pub = new Public(this, env); this.party = new Parties(this); this.log = new Log(state.storage); this.most = Math.min(DAILY.all, Math.max(1, Number(env.DAILY) || DAILY.all)); this.mostRelay = this.most * DAILY.relay / DAILY.all;
    // after a nap the sockets are still here, and each remembers who it is
    for (const s of state.getWebSockets()) { const w = s.deserializeAttachment() as Who | null; if (w) this.who.set(s, w); }
    state.blockConcurrencyWhile(async () => { const u = await state.storage.get<{ day: number; used: number; relayed: number }>('use'); if (u?.day === this.day) { this.saved = u.used; this.used = u.used + 1; this.relayed = u.relayed; } this.pub.load(await state.storage.get('relayed')); });
  }
  /** Waking up costs one too, which covers the odd message that was not written down before a nap, so the count is never too low.
      Cost in requests: the page's visit to the Worker, this object's own, and a twentieth for each message */
  private spend(n: number, relay = false) { const d = today(); if (d !== this.day) { this.day = d; this.used = this.saved = this.relayed = 0; } this.used += n; if (relay) this.relayed += n; if (this.used - this.saved >= 1) { this.saved = this.used; void this.state.storage.put('use', { day: this.day, used: this.used, relayed: this.relayed }); } if (this.full) this.shut(); }
  /** the day's share is gone: hang up on everyone, because every message they send still costs. Matches on direct lines carry on without us */
  private shut() { this.pub.final(); for (const s of [...this.who.keys()]) { this.who.delete(s); try { s.close(CLOSED, 'full'); } catch { /* gone */ } } this.pace.clear(); this.note(); }
  get busy() { return this.day === today() && this.used >= this.most * DAILY.open; }
  private get full() { return this.day === today() && this.used >= this.most; }
  private get relayFull() { return this.full || (this.day === today() && this.relayed >= this.mostRelay); }

  async fetch(req: Request): Promise<Response> {
    this.spend(1); if (req.url && new URL(req.url).searchParams.has('status')) return Response.json(this.status()); const past = req.url && new URL(req.url).searchParams.get('history'); if (past) return Response.json(await this.history(Math.max(1, Math.min(31, Number(past) || 1)))); if (this.full) return new Response('full', { status: 503 }); const pair = new WebSocketPair(), s = pair[1]; this.state.acceptWebSocket(s); let id: number; do id = 1 + Math.floor(Math.random() * 65534); while ([...this.who.values()].some((w) => w.id === id));
    this.keep(s, { id, room: '', host: false, key: '', playing: false, relay: false, from: req.headers?.get('x-from') ?? '', where: readWhere(req.headers?.get('x-where')), on: readDevice(req.url ? new URL(req.url).searchParams.get('on') : null) }); this.count(); return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  private devices() { const n = DEVICES.map(() => 0); for (const w of this.who.values()) n[w.on ?? 6]++; return n; }
  private note() { void this.log.note(this.who.size, [...this.who.values()].filter((w) => w.playing).length, this.devices()); }
  private async history(days: number) { this.note(); const { online, playing } = this.status(); return { now: Math.floor(Date.now() / 1000), online, playing, on: this.devices(), names: DEVICES, marks: await this.log.read(days) }; }
  private status() { const W = [...this.who.values()]; return { online: W.length, playing: W.filter((w) => w.playing).length, 'public': ['off', 'open', 'closed'][this.pub.state], publicRooms: W.filter((w) => w.pub).length, publicPeople: W.filter((w) => w.open).length, relayGB: Math.round(this.pub.used / 1e8) / 10, requestsToday: Math.round(this.used), requestsMost: this.most }; }
  /** a code nobody is using */
  fresh() { let code = ''; do code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (this.hostOf(code)); return code; }
  keep(s: Socket, w: Who) { this.who.set(s, w); s.serializeAttachment(w); }
  say(s: Socket | undefined, m: object) { try { s?.send(JSON.stringify(m)); } catch { /* gone */ } }
  hostOf(room: string) { for (const [s, w] of this.who) if (w.host && w.room === room) return s; return undefined; }
  guests(room: string) { return [...this.who].filter(([, w]) => w.room === room && !w.host); }
  find(id: number) { for (const [s, w] of this.who) if (w.id === id) return s; return undefined; }
  /** tell everyone how many are here, at most once a second */
  count() { this.note(); if (this.soon) return; const go = () => { this.soon = false; this.told = Date.now(); const m = { t: 'count', online: this.who.size, playing: [...this.who.values()].filter((w) => w.playing).length, ...(this.pub.state ? { pub: this.pub.state } : {}) }; for (const s of this.who.keys()) this.say(s, m); }; if (Date.now() - this.told > 1000) go(); else { this.soon = true; setTimeout(go, 1000); } }

  webSocketMessage(s: Socket, raw: string | ArrayBuffer) {
    const w = this.who.get(s); if (!w) return; const now = Date.now(), p = this.pace.get(s); if (!p || now - p.t > 5000) this.pace.set(s, { t: now, n: 1 }); else if (++p.n > 150) { s.close(1008, 'too fast'); return this.webSocketClose(s); }
    this.spend(1 / DAILY.ratio, typeof raw !== 'string'); if (this.full) return; if (typeof raw !== 'string') return this.carry(s, w, new Uint8Array(raw)); if (raw.length > 16000) return; let m: any; try { m = JSON.parse(raw); } catch { return; }
    if (this.party.hear(s, w, m)) return;
    if (m?.t === 'host') {
      const key = String(m.key ?? '').slice(0, 40), had = String(m.code ?? ''), owner = this.hostOf(had); if (key.length < 8) return; let code = '';
      // a public host who was replaced while away comes back as a guest. So does anyone who only claims to be the host
      const mine = owner ? this.who.get(owner)! : null, left = this.guests(had).find(([, g]) => g.open); if (mine ? mine.pub && mine.key !== key : left && left[1].boss !== key) return this.say(s, { t: 'moved', code: had });
      if (m.pub) { if (!/^[A-Z]{4}$/.test(had) || this.pub.state !== 1) return this.say(s, { t: 'shut', why: 'closed' }); if (owner && owner !== s) this.keep(owner, { ...mine!, room: '', host: false, open: false, pub: undefined }); const p = m.pub, v = Number(p.v) || 0, mode = readMode(p.mode); this.keep(s, { ...w, room: had, host: true, key, open: true, v, mode, fit: Math.max(0, Math.min(9, Number(p.fit) || 0)), since: mine?.since ?? Date.now(), pub: { v, mode, map: '', live: false, ends: 0, bad: 0 } }); this.pub.news(s, this.who.get(s)!, p); return this.say(s, { t: 'room', code: had }); }
      // the same host coming back gets the same code, so a link that was sent stays good
      if (/^[A-Z]{4}$/.test(had) && (!owner || this.who.get(owner)!.key === key)) { code = had; if (owner && owner !== s) { const o = this.who.get(owner)!; this.keep(owner, { ...o, room: '', host: false }); } } else code = this.fresh();
      this.keep(s, { ...w, room: code, host: true, key }); this.say(s, { t: 'room', code }); this.party.pull(s);
    } else if (m?.t === 'join') {
      const code = String(m.code ?? '').toUpperCase(), h = this.hostOf(code); /* asked to come back just as they were made the host */ if (w.pub) return; if (!h || h === s) return this.say(s, { t: 'no', why: 'gone' }); if (this.who.get(h)!.pub) return this.pub.state === 1 ? void this.pub.seat(s, { ...w, key: String(m.key ?? w.key).slice(0, 40), v: Number(m.v) || w.v, mode: this.who.get(h)!.pub!.mode, fit: Math.max(0, Math.min(9, Number(m.fit) || w.fit || 0)) }, h) : this.say(s, { t: 'no', why: 'closed' }); if (this.guests(code).filter(([g]) => g !== s).length >= FRIENDS) return this.say(s, { t: 'no', why: 'full' });
      this.keep(s, { ...w, room: code, host: false, relay: false }); this.say(s, { t: 'door' }); this.say(h, { t: 'knock', from: w.id }); this.party.pull(s);
    } else if (m?.t === 'sig') { const to = w.host ? this.find(m.to) : this.hostOf(w.room), t = to && this.who.get(to); if (to && t && w.room && t.room === w.room) this.say(to, { t: 'sig', from: w.id, d: m.d });
    } else if (m?.t === 'relay') { if (w.host || !w.room || (w.open && !this.pub.viaDesk)) return; if (this.relayFull) return this.say(s, { t: 'no', why: 'relay' }); this.keep(s, { ...w, relay: true }); this.say(s, { t: 'relay' }); this.say(this.hostOf(w.room), { t: 'relay', from: w.id });
    } else if (m?.t === 'kick') { if (!w.host) return; const g = this.find(m.to), v = g && this.who.get(g); if (g && v?.room === w.room) this.leave(g, v, 'gone');
    } else if (m?.t === 'find') this.pub.find(s, w, m); else if (m?.t === 'state') this.pub.news(s, w, m); else if (m?.t === 'lost') this.pub.lost(s, w, m); else if (m?.t === 'well') this.pub.well(s, w); else if (m?.t === 'back') this.pub.back(s, w, m); else if (m?.t === 'bytes') this.pub.settle(s, Number(m.n) || 0);
    else if (m?.t === 'leave') { const room = w.room; this.leave(s, w); this.party.home(s, room); } else if (m?.t === 'play') { if (w.playing !== !!m.on) { this.keep(s, { ...w, playing: !!m.on }); this.count(); this.party.changed(w.id); } }
  }
  leave(s: Socket, w: Who, why = '') { if (!w.room) return; if (w.open) { this.pub.settle(s); w = this.who.get(s)!; }
    // a public host who leaves hands the room on
    if (w.pub) { const room = w.room; this.keep(s, { ...w, room: '', host: false, open: false, relay: false, pub: undefined }); return this.pub.elect(room); }
    if (w.host) { for (const [g, v] of this.guests(w.room)) { this.say(g, { t: 'shut' }); this.keep(g, { ...v, room: '', relay: false }); } } else this.say(this.hostOf(w.room), { t: 'left', from: w.id }); this.keep(s, { ...w, room: '', host: false, relay: false, open: false }); if (why) this.say(s, { t: 'shut' }); }

  /** a match on its way past. From a player: all of it to their host. From a host: one bundle, cut up here, so everyone they have shares its cost. */
  private carry(_: Socket, w: Who, a: Uint8Array) {
    if (!w.room || a.length > 32000) return; if (this.relayFull) { for (const [g, v] of this.guests(w.room)) if (v.relay) { this.say(g, { t: 'no', why: 'relay' }); this.keep(g, { ...v, relay: false }); } return; }
    if (!w.host) { if (!w.relay) return; const h = this.hostOf(w.room); if (!h) return; const b = new Uint8Array(a.length + 2); b[0] = w.id >> 8; b[1] = w.id & 255; b.set(a, 2); try { h.send(b); } catch { /* gone */ } return; }
    for (let i = 0; i + 4 <= a.length; ) { const id = (a[i] << 8) | a[i + 1], n = (a[i + 2] << 8) | a[i + 3]; i += 4; if (i + n > a.length) return; const g = this.find(id), v = g && this.who.get(g); if (g && v?.relay && v.room === w.room) try { g.send(a.slice(i, i + n)); } catch { /* gone */ } i += n; }
  }
  webSocketClose(s: Socket) {
    if (!this.who.has(s)) return; this.pub.settle(s); const w = this.who.get(s); if (!w) return; this.who.delete(s); this.pace.delete(s); this.pub.gone(s); this.party.gone(w);
    // players connected directly don't need the desk any more, so a host who drops off it keeps the match going
    if (w.room && w.host) for (const [g, v] of this.guests(w.room)) if (v.relay || v.open) this.say(g, { t: 'hostgone' }); if (w.room && !w.host) this.say(this.hostOf(w.room), { t: 'left', from: w.id }); try { s.close(1000); } catch { /* already */ } this.count();
  }
  webSocketError(s: Socket) { this.webSocketClose(s); }
}

/** remembered by each copy of the Worker, so a full day doesn't cost a second request per visit */
let fullOn = 0;
/** answers /api/online. Null means it is not for the desk. */
export async function online(req: Request, env: DeskEnv): Promise<Response | null> {
  const url = new URL(req.url); if (url.pathname !== '/api/online') return null; const from = req.headers.get('Origin'), no = (n: number, why: string) => new Response(why, { status: n, headers: { 'Cache-Control': 'no-store' } });
  if (env.ONLINE === 'off' || !env.DESK) return no(503, 'off'); if (from && from !== url.origin) return no(403, 'not from here'); if (url.searchParams.has('status')) return status(req, env.DESK); if (url.searchParams.has('history')) return (await owner(req.headers.get('x-key') ?? '')) ? env.DESK.get(env.DESK.idFromName('front')).fetch(req) : no(403, 'no'); if (req.headers.get('Upgrade') !== 'websocket') return no(426, 'websocket only'); if (fullOn === today()) return no(503, 'full');
  const r = await env.DESK.get(env.DESK.idFromName('front')).fetch(await from_(req)); if (r.status === 503) fullOn = today(); return r;
}
/** What the desk needs to know about where someone is: a scrambled address for its limits, new every day, and a rough place. The address itself is not kept */
async function from_(req: Request) {
  const ip = req.headers.get('CF-Connecting-IP') ?? '', net = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip, cf = (req as unknown as { cf?: { continent?: string; colo?: string; latitude?: string; longitude?: string } }).cf, h = new Headers(req.headers), five = (v?: string) => Math.round((Number(v) || 0) / 5) * 5;
  h.set('x-from', net ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(today() + 'gear' + net)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('') : ''); h.set('x-where', cf?.continent ? `${cf.continent}|${cf.colo ?? ''}|${five(cf.latitude)}|${five(cf.longitude)}` : ''); return new Request(req, { headers: h });
}
/** the numbers for whoever runs the game: /api/online?status. Asked at most once a minute, however often it is opened */
let told: { at: number; text: string } | null = null;
async function status(req: Request, desk: NonNullable<DeskEnv['DESK']>) { if (!told || Date.now() - told.at > 6e4) told = { at: Date.now(), text: await (await desk.get(desk.idFromName('front')).fetch(req)).text() }; return new Response(told.text, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
