// The front desk: gives out room codes, introduces players to each other and counts who is online. It never runs a match.
// Everything it does counts against the account's free daily allowance, which another live game shares, so it stops itself long before that runs out.
interface Socket { send(d: string | ArrayBuffer | Uint8Array): void; close(code?: number, why?: string): void; serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }
interface State { acceptWebSocket(s: Socket): void; getWebSockets(): Socket[]; storage: { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void> }; blockConcurrencyWhile(f: () => Promise<void>): void }
export interface DeskEnv { DESK?: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }; ONLINE?: string; /** a lower daily limit than DAILY.all. It can never raise it */ DAILY?: string }
declare const WebSocketPair: { new (): { 0: Socket; 1: Socket } };

export const DAILY = { /** requests a day, of the account's 100,000 */ all: 20000, /** of those, how many may carry matches for players who can't connect directly */ relay: 16000, /** messages in that count as one request */ ratio: 20 } as const;
/** tells the game not to call back today */
export const CLOSED = 4503;
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', FRIENDS = 7, today = () => Math.floor(Date.now() / 864e5);
interface Who { id: number; /** room they are in, and whether it is theirs */ room: string; host: boolean; /** lets a host who dropped off claim the same room */ key: string; playing: boolean; /** their match goes through here */ relay: boolean }

export class Desk {
  private who = new Map<Socket, Who>(); private day = today(); private used = 0; private relayed = 0; private saved = 0; private told = 0; private soon = false; private pace = new Map<Socket, { t: number; n: number }>();
  private readonly most: number; private readonly mostRelay: number;
  constructor(private state: State, env: DeskEnv = {}) {
    this.most = Math.min(DAILY.all, Math.max(1, Number(env.DAILY) || DAILY.all)); this.mostRelay = this.most * DAILY.relay / DAILY.all;
    // after a nap the sockets are still here, and each remembers who it is
    for (const s of state.getWebSockets()) { const w = s.deserializeAttachment() as Who | null; if (w) this.who.set(s, w); }
    state.blockConcurrencyWhile(async () => { const u = await state.storage.get<{ day: number; used: number; relayed: number }>('use'); if (u?.day === this.day) { this.saved = u.used; this.used = u.used + 1; this.relayed = u.relayed; } });
  }
  /** Waking up costs one too, which covers the odd message that was not written down before a nap, so the count is never too low.
      Cost in requests: the page's visit to the Worker, this object's own, and a twentieth for each message */
  private spend(n: number, relay = false) { const d = today(); if (d !== this.day) { this.day = d; this.used = this.saved = this.relayed = 0; } this.used += n; if (relay) this.relayed += n; if (this.used - this.saved >= 1) { this.saved = this.used; void this.state.storage.put('use', { day: this.day, used: this.used, relayed: this.relayed }); } if (this.full) this.shut(); }
  /** the day's share is gone: hang up on everyone, because every message they send still costs. Matches on direct lines carry on without us */
  private shut() { for (const s of [...this.who.keys()]) { this.who.delete(s); try { s.close(CLOSED, 'full'); } catch { /* gone */ } } this.pace.clear(); }
  private get full() { return this.day === today() && this.used >= this.most; }
  private get relayFull() { return this.full || (this.day === today() && this.relayed >= this.mostRelay); }

  async fetch(_: Request): Promise<Response> {
    this.spend(1); if (this.full) return new Response('full', { status: 503 }); const pair = new WebSocketPair(), s = pair[1]; this.state.acceptWebSocket(s); let id: number; do id = 1 + Math.floor(Math.random() * 65534); while ([...this.who.values()].some((w) => w.id === id));
    this.keep(s, { id, room: '', host: false, key: '', playing: false, relay: false }); this.count(); return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  private keep(s: Socket, w: Who) { this.who.set(s, w); s.serializeAttachment(w); }
  private say(s: Socket | undefined, m: object) { try { s?.send(JSON.stringify(m)); } catch { /* gone */ } }
  private hostOf(room: string) { for (const [s, w] of this.who) if (w.host && w.room === room) return s; return undefined; }
  private guests(room: string) { return [...this.who].filter(([, w]) => w.room === room && !w.host); }
  private find(id: number) { for (const [s, w] of this.who) if (w.id === id) return s; return undefined; }
  /** tell everyone how many are here, at most once a second */
  private count() { if (this.soon) return; const go = () => { this.soon = false; this.told = Date.now(); const m = { t: 'count', online: this.who.size, playing: [...this.who.values()].filter((w) => w.playing).length }; for (const s of this.who.keys()) this.say(s, m); }; if (Date.now() - this.told > 1000) go(); else { this.soon = true; setTimeout(go, 1000); } }

  webSocketMessage(s: Socket, raw: string | ArrayBuffer) {
    const w = this.who.get(s); if (!w) return; const now = Date.now(), p = this.pace.get(s); if (!p || now - p.t > 5000) this.pace.set(s, { t: now, n: 1 }); else if (++p.n > 150) { s.close(1008, 'too fast'); return this.webSocketClose(s); }
    this.spend(1 / DAILY.ratio, typeof raw !== 'string'); if (this.full) return; if (typeof raw !== 'string') return this.carry(s, w, new Uint8Array(raw)); if (raw.length > 16000) return; let m: any; try { m = JSON.parse(raw); } catch { return; }
    if (m?.t === 'host') {
      const key = String(m.key ?? '').slice(0, 40), had = String(m.code ?? ''), owner = this.hostOf(had); if (key.length < 8) return; let code = '';
      // the same host coming back gets the same code, so a link that was sent stays good
      if (/^[A-Z]{4}$/.test(had) && (!owner || this.who.get(owner)!.key === key)) { code = had; if (owner && owner !== s) { const o = this.who.get(owner)!; this.keep(owner, { ...o, room: '', host: false }); } } else do code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (this.hostOf(code));
      this.keep(s, { ...w, room: code, host: true, key }); this.say(s, { t: 'room', code });
    } else if (m?.t === 'join') {
      const code = String(m.code ?? '').toUpperCase(), h = this.hostOf(code); if (!h || h === s) return this.say(s, { t: 'no', why: 'gone' }); if (this.guests(code).filter(([g]) => g !== s).length >= FRIENDS) return this.say(s, { t: 'no', why: 'full' });
      this.keep(s, { ...w, room: code, host: false, relay: false }); this.say(s, { t: 'door' }); this.say(h, { t: 'knock', from: w.id });
    } else if (m?.t === 'sig') { const to = w.host ? this.find(m.to) : this.hostOf(w.room), t = to && this.who.get(to); if (to && t && w.room && t.room === w.room) this.say(to, { t: 'sig', from: w.id, d: m.d });
    } else if (m?.t === 'relay') { if (w.host || !w.room) return; if (this.relayFull) return this.say(s, { t: 'no', why: 'relay' }); this.keep(s, { ...w, relay: true }); this.say(s, { t: 'relay' }); this.say(this.hostOf(w.room), { t: 'relay', from: w.id });
    } else if (m?.t === 'kick') { if (!w.host) return; const g = this.find(m.to), v = g && this.who.get(g); if (g && v?.room === w.room) this.leave(g, v, 'gone');
    } else if (m?.t === 'leave') this.leave(s, w); else if (m?.t === 'play') { if (w.playing !== !!m.on) { this.keep(s, { ...w, playing: !!m.on }); this.count(); } }
  }
  private leave(s: Socket, w: Who, why = '') { if (!w.room) return; if (w.host) { for (const [g, v] of this.guests(w.room)) { this.say(g, { t: 'shut' }); this.keep(g, { ...v, room: '', relay: false }); } } else this.say(this.hostOf(w.room), { t: 'left', from: w.id }); this.keep(s, { ...w, room: '', host: false, relay: false }); if (why) this.say(s, { t: 'shut' }); }

  /** a match on its way past. From a player: all of it to their host. From a host: one bundle, cut up here, so everyone they have shares its cost. */
  private carry(_: Socket, w: Who, a: Uint8Array) {
    if (!w.room || a.length > 32000) return; if (this.relayFull) { for (const [g, v] of this.guests(w.room)) if (v.relay) { this.say(g, { t: 'no', why: 'relay' }); this.keep(g, { ...v, relay: false }); } return; }
    if (!w.host) { if (!w.relay) return; const h = this.hostOf(w.room); if (!h) return; const b = new Uint8Array(a.length + 2); b[0] = w.id >> 8; b[1] = w.id & 255; b.set(a, 2); try { h.send(b); } catch { /* gone */ } return; }
    for (let i = 0; i + 4 <= a.length; ) { const id = (a[i] << 8) | a[i + 1], n = (a[i + 2] << 8) | a[i + 3]; i += 4; if (i + n > a.length) return; const g = this.find(id), v = g && this.who.get(g); if (g && v?.relay && v.room === w.room) try { g.send(a.slice(i, i + n)); } catch { /* gone */ } i += n; }
  }
  webSocketClose(s: Socket) {
    const w = this.who.get(s); if (!w) return; this.who.delete(s); this.pace.delete(s);
    // players connected directly don't need the desk any more, so a host who drops off it keeps the match going
    if (w.room && w.host) for (const [g, v] of this.guests(w.room)) if (v.relay) this.say(g, { t: 'hostgone' }); if (w.room && !w.host) this.say(this.hostOf(w.room), { t: 'left', from: w.id }); try { s.close(1000); } catch { /* already */ } this.count();
  }
  webSocketError(s: Socket) { this.webSocketClose(s); }
}

/** remembered by each copy of the Worker, so a full day doesn't cost a second request per visit */
let fullOn = 0;
/** answers /api/online. Null means it is not for the desk. */
export async function online(req: Request, env: DeskEnv): Promise<Response | null> {
  const url = new URL(req.url); if (url.pathname !== '/api/online') return null; const from = req.headers.get('Origin'), no = (n: number, why: string) => new Response(why, { status: n, headers: { 'Cache-Control': 'no-store' } });
  if (env.ONLINE === 'off' || !env.DESK) return no(503, 'off'); if (from && from !== url.origin) return no(403, 'not from here'); if (req.headers.get('Upgrade') !== 'websocket') return no(426, 'websocket only'); if (fullOn === today()) return no(503, 'full');
  const r = await env.DESK.get(env.DESK.idFromName('front')).fetch(req); if (r.status === 503) fullOn = today(); return r;
}
