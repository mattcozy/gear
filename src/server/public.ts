// Matches with strangers: which rooms are open, who goes where, who takes over when a host is gone, and what the relay has carried this month.
// Strangers never connect to each other: their lines run through Cloudflare's TURN relay, so nobody learns anybody's address. That relay is free up to 1,000 GB a month, and this closes long before it.
import type { Mode } from '../sim/lobby';
import { CREDIT, FRIENDS, type Desk, type DeskEnv, type Socket, type Who } from './desk';

export const GB = 1e9;
/** Gigabytes in any 31 days in a row, so it doesn't matter which day the account's own month starts on */
export const MONTH = { free: 1000, warn: 500, stop: 700 } as const;
/** Bytes a second that the relay sends to one person, by what they get: a guest hears the host, a host hears each guest. Measured with eight people (tools/net/cost.ts): about 10,000 and 6,600.
    A report below `least` is not believed, and when there is none `worst` is counted */
export const RATE = { guest: { least: 5000, worst: 25000 }, host: { least: 3500, worst: 17000 } } as const;
/** for one address in ten minutes, and how many of its people may be in public matches at once */
export const LIMIT = { find: 60, open: 10, lend: 60, people: 16, span: 6e5 } as const;
/** seconds a relay pass lasts. Longer than anybody stays, short enough that a copied one is soon worthless */
const PASS = 7200, SILENT = 420;
/** a host that answered this lately is well, and one that has said nothing for this long after being asked is not. Milliseconds */
const WELL = 4000, ANSWER = 1200;
/** what a host says about its room, for the list */
export interface Pub { v: number; mode: Mode; /** nobody in it minds which mode comes next */ any?: boolean; map: string; live: boolean; /** when its match ends */ ends: number; /** people who could not get in */ bad: number }
export interface Where { c: string; colo: string; lat: number; lon: number }
export const nowhere: Where = { c: '', colo: '', lat: 0, lon: 0 };
type Ice = { urls: string | string[]; username?: string; credential?: string }[];
const DAY = 864e5, day = () => Math.floor(Date.now() / DAY), num = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

const MODES: Mode[] = ['tdm', 'ffa', 'lockout', 'ladder', 'upgrade'];
export const readMode = (v: unknown): Mode => (MODES.includes(v as Mode) ? (v as Mode) : 'tdm');
/** kilometres, near enough */
export function apart(a: Where, b: Where) { if (a.colo && a.colo === b.colo) return 0; if (!a.c || !b.c) return 3000; const r = Math.PI / 180, x = (b.lon - a.lon) * r, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(x / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
/** where a socket came from, as the Worker wrote it down */
export const readWhere = (s: string | null | undefined): Where => { const [c, colo, lat, lon] = (s ?? '').split('|'); return c ? { c, colo, lat: Number(lat) || 0, lon: Number(lon) || 0 } : nowhere; };

export class Public {
  private days: Record<number, number> = {}; private asks = new Map<string, { t: number; n: Record<string, number> }>(); private passes = new Map<Socket, { ice: Ice; until: number }>(); private broken = 0; private warned = false;
  constructor(private d: Desk, private env: DeskEnv) {}
  load(v: unknown) { if (v && typeof v === 'object') this.days = v as Record<number, number>; }
  /** tests on this computer send matches through the desk itself */
  get viaDesk() { return this.env.RELAY === 'desk'; }
  get used() { const t = day(); let n = 0; for (const [k, v] of Object.entries(this.days)) if (Number(k) > t - 31) n += v; return n; }
  /** 0 is switched off, and then nothing about it is shown. 1 is open. 2 is closed for now: the relay's share or the day's is used up */
  get state(): 0 | 1 | 2 { if (this.env.PUBLIC !== 'on' || (!this.viaDesk && !(this.env.TURN_KEY_ID && this.env.TURN_KEY_TOKEN))) return 0; return this.used >= MONTH.stop * GB || this.d.busy || Date.now() < this.broken ? 2 : 1; }

  /* ---------- finding ---------- */
  private limited(w: Who, what: 'find' | 'open' | 'lend') { if (!w.from) return false; const now = Date.now(); let a = this.asks.get(w.from); if (!a || now - a.t > LIMIT.span) { if (this.asks.size > 5000) this.asks.clear(); this.asks.set(w.from, (a = { t: now, n: {} })); } return (a.n[what] = (a.n[what] ?? 0) + 1) > LIMIT[what]; }
  /** Puts someone in the best open room, or gives them one of their own. It happens in one step, so two people asking at once can't both be told to open one, and a room can't be overfilled. */
  find(s: Socket, w: Who, m: any) {
    if (this.state !== 1) return this.d.say(s, { t: 'no', why: 'closed' }); if (w.room) { this.d.leave(s, w); w = this.d.who.get(s)!; }
    if (this.limited(w, 'find') || (w.from && [...this.d.who.values()].filter((q) => q.open && q.from === w.from).length >= LIMIT.people)) return this.d.say(s, { t: 'no', why: 'often' });
    // a party follows its leader into the room they found
    if (m.to) { const h = this.d.hostOf(String(m.to)), H = h && this.d.who.get(h); w = { ...w, fit: num(m.fit, 0, 9), key: String(m.key ?? '').slice(0, 40), v: num(m.v, 0, 1e6) }; if (!h || !H?.pub || H.pub.v !== w.v) return this.d.say(s, { t: 'no', why: 'gone' }); return void this.seat(s, w, h); }
    const size = this.d.party.size(w.id), v = num(m.v, 0, 1e6), any = m.mode === 'any', mode = any ? MODES[Math.floor(Math.random() * MODES.length)] : readMode(m.mode), not: string[] = Array.isArray(m.not) ? m.not.slice(-20).map(String) : [], now = Date.now(), key = String(m.key ?? '').slice(0, 40); w = { ...w, fit: num(m.fit, 0, 9), key, v, mode };
    // someone could not get in: after two of those, the room is taken off the list until its host says something new
    const failed = not.at(-1), dead = failed && m.failed ? this.d.hostOf(failed) : undefined; if (dead) { const h = this.d.who.get(dead)!; if (h.pub) this.d.keep(dead, { ...h, pub: { ...h.pub, bad: h.pub.bad + 1 } }); }
    let best: Socket | undefined, top = -Infinity; for (const [h, q] of this.d.who) { const p = q.pub; if (!p || !q.host || h === s || p.v !== v || !(any || p.mode === mode || /* between matches, and nobody there minds: the next one is this mode */ (p.any && !p.live)) || p.bad > 1 || not.includes(q.room) || (p.live && p.ends - now < 60000)) continue; const n = this.d.guests(q.room).length; /* room for the whole party */ if (n + size > FRIENDS) continue; const km = apart(w.where ?? nowhere, q.where ?? nowhere), good = n + 1 - km / 1000 - (km > 7000 ? 20 : 0) + (q.fit ?? 0) / 20; if (good > top) { top = good; best = h; } }
    if (best) return void this.seat(s, w, best); if (this.limited(w, 'open')) return this.d.say(s, { t: 'no', why: 'often' });
    const code = this.d.fresh(); this.d.keep(s, { ...w, room: code, host: true, open: true, relay: false, since: now, pub: { v, mode, map: '', live: false, ends: 0, bad: 0 } }); this.d.say(s, { t: 'open', code, id: w.id, mode }); this.d.party.pull(s);
  }
  /** a place in a public room, with a pass for the relay for both ends of the new line. `h` is its host */
  async seat(s: Socket, w: Who, h: Socket) {
    const H = this.d.who.get(h)!, now = Date.now(); if (w.room === H.room && !w.host && w.boss === H.key && now - (w.sat ?? 0) < 2500) return; /* already on their way to this one */ if (this.d.guests(H.room).filter(([g]) => g !== s).length >= FRIENDS) return this.d.say(s, { t: 'no', why: 'full' }); this.d.keep(s, { ...w, room: H.room, host: false, open: true, relay: false, mode: H.pub?.mode ?? w.mode, boss: H.key, lost: 0, sat: now, pub: undefined, since: w.open && w.since ? w.since : now });
    const [a, b] = this.viaDesk ? [null, null] : await Promise.all([this.lend(s), this.lend(h)]), me = this.d.who.get(s), it = this.d.who.get(h); if (!me || me.room !== H.room || me.host || !it?.host || it.room !== H.room) return;
    if (!this.viaDesk && (!a || !b)) { this.settle(s); this.d.keep(s, { ...this.d.who.get(s)!, room: '', open: false }); return this.d.say(s, { t: 'no', why: 'closed' }); }
    this.d.say(s, { t: 'door', open: true, code: H.room, by: it.id, id: me.id, ice: a, desk: this.viaDesk || undefined }); this.d.say(h, { t: 'knock', from: me.id, ice: b }); this.d.party.pull(s);
  }
  /** a pass for the relay, made for one person. The keys it is made with never leave the Worker */
  private async lend(s: Socket): Promise<Ice | null> {
    const now = Date.now(), had = this.passes.get(s); if (had && had.until - now > (PASS / 2) * 1000) return had.ice; const w = this.d.who.get(s); if (!w || this.limited(w, 'lend')) return null;
    try {
      const r = await fetch(`${this.env.TURN_API || 'https://rtc.live.cloudflare.com'}/v1/turn/keys/${this.env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${this.env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: PASS }), signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error(String(r.status));
      const all = ((await r.json()) as { iceServers: Ice }).iceServers.filter((i) => i.username), ice = all.map((i) => { const u = [i.urls].flat(), pick = [u.find((x) => /^turn:.*udp/.test(x)), u.find((x) => /^turns:.*:443.*tcp/.test(x)), u.find((x) => /^turn:.*:80.*tcp/.test(x))].filter((x): x is string => !!x); return { ...i, urls: pick.length ? pick : u.slice(0, 3) }; }); if (!ice.length) throw new Error('empty');
      this.passes.set(s, { ice, until: now + PASS * 1000 }); return ice;
    } catch (e) { console.error('relay passes failed', (e as Error).message); this.broken = now + 6e4; this.d.count(); return null; }
  }

  /* ---------- a host's own news, and a new host ---------- */
  news(s: Socket, w: Who, m: any) { if (!w.host || !w.pub) return; this.d.keep(s, { ...w, pub: { ...w.pub, mode: readMode(m.mode ?? w.pub.mode), any: m.any === true, map: String(m.map ?? '').slice(0, 20), live: !!m.live, ends: Date.now() + num(m.left, 0, 7200) * 1000, bad: 0 } }); }
  /** Someone can't hear their host any more. The host is asked first: while it still answers here it is never replaced, and whoever lost it is let in again. When it is gone from here too, or silent and most say so, somebody else takes over. */
  lost(s: Socket, w: Who, m: any) {
    if (w.host || !w.room || !w.open) return; const h = this.d.hostOf(w.room), H = h && this.d.who.get(h); if (h && H && H.id !== m.of) return void this.seat(s, w, h); const now = Date.now(); this.d.keep(s, { ...w, lost: now });
    const G = this.d.guests(w.room), n = G.filter(([, g]) => now - (g.lost ?? 0) < 8000).length; if (!h || !H) return this.elect(w.room); if (now - (H.well ?? 0) < WELL) return this.d.say(s, { t: 'stay' });
    // not a word from it since it was asked. They ask again every second and a half
    const asked = H.asked ?? 0; if (asked > (H.well ?? 0) && now - asked >= ANSWER && now - asked < 10000) { if (n * 2 > G.length) return this.elect(w.room); return this.d.say(s, { t: 'stay' }); }
    if (now - asked >= ANSWER) { this.d.keep(h, { ...H, asked: now }); this.d.say(h, { t: 'well' }); }
  }
  /** the host answers */
  well(s: Socket, w: Who) { if (w.host && w.pub) this.d.keep(s, { ...w, well: Date.now() });
  }
  /** One place decides, one step at a time, so there is never more than one host. Playing people first, then the best device, then whoever has been here longest. */
  elect(room: string) {
    const old = this.d.hostOf(room), was = old && this.d.who.get(old), G = this.d.guests(room).sort(([, a], [, b]) => +b.playing - +a.playing || (b.fit ?? 0) - (a.fit ?? 0) || (a.since ?? 0) - (b.since ?? 0)); if (old && was) { this.settle(old); this.d.keep(old, { ...this.d.who.get(old)!, room: '', host: false, open: false, pub: undefined }); this.d.say(old, { t: 'moved', code: room }); }
    // a guest who has just said they can't be the one who can hear nobody is still as good as any: the host was the trouble
    const [s, w] = G[0] ?? []; if (!s || !w) return; this.d.keep(s, { ...w, host: true, lost: 0, relay: false, pub: { v: w.v ?? 0, mode: w.mode ?? 'tdm', map: '', live: true, ends: Date.now() + 9e4, bad: 0, ...was?.pub } }); this.d.say(s, { t: 'boss', code: room, id: w.id });
    for (const [g, q] of G.slice(1)) void this.seat(g, q, s);
  }
  /** a guest whose own line to the desk came back while their match went on */
  back(s: Socket, w: Who, m: any) { const code = String(m.code ?? ''), h = this.d.hostOf(code), G = this.d.guests(code); if (this.state !== 1 || w.room || !(h ? this.d.who.get(h)!.pub : G[0]?.[1].open) || G.length >= FRIENDS) return; this.d.keep(s, { ...w, room: code, open: true, host: false, key: String(m.key ?? '').slice(0, 40), boss: h ? this.d.who.get(h)!.key : G[0][1].boss, v: num(m.v, 0, 1e6), mode: h ? this.d.who.get(h)!.pub!.mode : readMode(m.mode), fit: num(m.fit, 0, 9), since: Date.now() }); }

  /* ---------- what the relay has carried ---------- */
  private add(n: number) { const t = day(); this.days[t] = (this.days[t] ?? 0) + n; for (const k of Object.keys(this.days)) if (Number(k) <= t - 31) delete this.days[Number(k)]; void this.d.state.storage.put('relayed', this.days); const u = this.used; if (u >= MONTH.warn * GB && !this.warned) { this.warned = true; console.warn(`public play has used ${Math.round(u / GB)} GB of the relay's free ${MONTH.free} in 31 days. It closes at ${MONTH.stop}`); } if (u >= MONTH.stop * GB) this.shut(); }
  /** count what someone has been sent since last time. `n` is their own figure, if they gave one */
  settle(s: Socket, n?: number) {
    const w = this.d.who.get(s); if (!w?.open || !w.since) return; const now = Date.now(), secs = Math.max(0, (now - w.since) / 1000), lines = w.host ? this.d.guests(w.room).length : 1, r = RATE[w.host ? 'host' : 'guest']; w.since = now; this.d.keep(s, w); if (!lines && !n) return;
    this.add(Math.max(n && n > 0 && n < 1e10 ? n : 0, secs * lines * (n === undefined || secs > SILENT ? r.worst : r.least)));
  }
  /** the relay's share is gone: everyone in a public match is told, their lines close, and the button says so */
  private shutting = false;
  private shut() { if (this.shutting) return; this.shutting = true; for (const [s, w] of [...this.d.who]) if (w.open) { this.d.keep(s, { ...w, room: '', host: false, open: false, relay: false, pub: undefined }); this.d.say(s, { t: 'shut', why: 'closed' }); const p = this.passes.get(s), u = p?.ice[0]?.username; if (u) void fetch(`${this.env.TURN_API || 'https://rtc.live.cloudflare.com'}/v1/turn/keys/${this.env.TURN_KEY_ID}/credentials/${encodeURIComponent(u)}/revoke`, { method: 'POST', headers: { Authorization: `Bearer ${this.env.TURN_KEY_TOKEN}` } }).catch(() => {}); } this.passes.clear(); this.shutting = false; this.d.count(); }
  /** the desk itself is hanging up for today. Matches on the relay finish without it, so what they may still use is counted now */
  final() { let n = 0; for (const w of this.d.who.values()) if (w.open) n += w.host ? 0 : CREDIT * (RATE.guest.worst + RATE.host.worst); if (n) this.add(n); }
  gone(s: Socket) { this.passes.delete(s); }
}
