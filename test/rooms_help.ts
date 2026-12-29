// Whole lobbies with nobody drawing anything: real rooms, the real front desk, and a pretend network between devices that load slowly, fall asleep and lose their lines.
import { vi } from 'vitest';
import { CLOSED, Desk } from '../src/server/desk';
import type { Room } from '../src/net/room';
import { kitOf } from '../src/sim/kit';
import { SETUP, type Setup } from '../src/sim/lobby';
import { idle, type Command } from '../src/sim/player';

export interface Net { /** milliseconds one way */ lag: number; /** share of fast packets that vanish */ loss: number; /** can it have a line straight to a friend? */ direct: boolean; /** milliseconds the page stands still while a map is built */ load: number }
export interface Person { name: string; room: Room; net: Net; asleep: boolean; later: (() => void)[]; /** its own timers, which a browser may run before anything that came in meanwhile */ due: (() => void)[]; cut: boolean; /** direct lines carry nothing, and nobody has noticed yet */ numb: boolean; notes: string[]; screen: string; overs: number; press: (t: number) => Partial<Command>; pcs: Set<PC>; ws: Set<WS> }
let cur: Person | null = null, nextPc = 1; const pcs = new Map<number, PC>();
/** run something as this device. Asleep, it waits until the device is back */
const as = (p: Person | null, f: () => void) => { if (p?.asleep) return void p.later.push(f); const was = cur; cur = p; try { f(); } finally { cur = was; } };
let real = { out: setTimeout, every: setInterval };
const wire = (from: Person, to: Person, f: () => void) => real.out(() => as(to, f), from.net.lag + to.net.lag);

class Chan { readyState = 'connecting'; bufferedAmount = 0; binaryType = ''; other!: Chan; held: (string | Uint8Array)[] = []; onopen: () => void = () => {}; onmessage: (e: { data: unknown }) => void = () => {}; onclose: () => void = () => {}; constructor(readonly label: string, readonly pc: PC) {}
  send(a: string | Uint8Array) { if (this.readyState !== 'open') throw new Error('closed'); const me = this.pc.who, you = this.other.pc.who, d = typeof a === 'string' ? a : new Uint8Array(a).buffer; if (me.numb || you.numb || me.cut || you.cut) { if (this.label === 'sure') this.held.push(a); return; } if (this.label === 'fast' && Math.random() < me.net.loss + you.net.loss) return; wire(me, you, () => { if (this.other.readyState === 'open') this.other.onmessage({ data: d }); }); } }
class PC { id = nextPc++; who = cur!; localDescription: { type: string; sdp: string } | null = null; iceGatheringState = 'complete'; connectionState = 'new'; chans: Chan[] = []; other: PC | null = null; ondatachannel: (e: { channel: Chan }) => void = () => {}; onconnectionstatechange: () => void = () => {};
  constructor() { pcs.set(this.id, this); this.who.pcs.add(this); } addEventListener() {} async getStats() { return []; }
  createDataChannel(l: string) { const c = new Chan(l, this); this.chans.push(c); return c; } async createOffer() { return { type: 'offer', sdp: String(this.id) }; } async createAnswer() { return { type: 'answer', sdp: String(this.id) }; } async setLocalDescription(d: { type: string; sdp: string }) { this.localDescription = d; }
  async setRemoteDescription(d: { type: string; sdp: string }) { this.other = pcs.get(Number(d.sdp))!; if (d.type !== 'answer') return; const o = this.other; if (!this.who.net.direct || !o.who.net.direct) return; wire(this.who, o.who, () => { for (const c of this.chans) { const m = new Chan(c.label, o); m.other = c; c.other = m; m.readyState = 'open'; o.chans.push(m); o.ondatachannel({ channel: m }); m.onopen(); } wire(o.who, this.who, () => { for (const c of this.chans) if (c.readyState === 'connecting') { c.readyState = 'open'; c.onopen(); } }); }); }
  close() { if (this.connectionState === 'closed') return; this.connectionState = 'closed'; this.who.pcs.delete(this); for (const c of this.chans) c.readyState = 'closed'; const o = this.other; if (o && !this.who.cut && !this.who.numb) wire(this.who, o.who, () => { for (const c of o.chans) if (c.readyState === 'open') { c.readyState = 'closed'; c.onclose(); } }); }
}
class WS { readyState = 0; bufferedAmount = 0; binaryType = ''; who = cur!; end: End | null = null; onopen: () => void = () => {}; onmessage: (e: { data: unknown }) => void = () => {}; onclose: (e: { code: number }) => void = () => {};
  constructor() { this.who.ws.add(this); real.out(() => { if (this.who.cut) return this.down(1006); const e = (this.end = new End(this)); wait.push(e); void desk.fetch({ headers: new Headers() } as Request).then(() => as(this.who, () => { this.readyState = 1; this.onopen(); })); }, this.who.net.lag * 2); }
  send(d: string | Uint8Array) { if (this.readyState !== 1) return; const a = typeof d === 'string' ? d : new Uint8Array(d).buffer; real.out(() => { if (!this.who.cut && this.end?.on) desk.webSocketMessage(this.end as never, a as never); }, this.who.net.lag); }
  close() { const e = this.end; this.down(1000); if (e?.on) { e.on = false; if (!this.who.cut) real.out(() => desk.webSocketClose(e as never), this.who.net.lag); } }
  down(code: number) { if (this.readyState === 3) return; this.readyState = 3; this.who.ws.delete(this); as(this.who, () => this.onclose({ code })); }
}
/** the desk's end of a socket */
class End { on = true; box: unknown = null; constructor(readonly ws: WS) {} send(d: string | Uint8Array) { const a = typeof d === 'string' ? d : new Uint8Array(d).buffer; if (this.on && !this.ws.who.cut) real.out(() => as(this.ws.who, () => { if (this.ws.readyState === 1) this.ws.onmessage({ data: a }); }), this.ws.who.net.lag); } close(c = 1000) { if (!this.on) return; this.on = false; real.out(() => this.ws.down(c), 5); } serializeAttachment(v: unknown) { this.box = structuredClone(v); } deserializeAttachment() { return this.box; } }
let desk: Desk, wait: End[] = [], ends: End[] = [], seed = 1, crowd: Person[] = [];

export const GOOD: Net = { lag: 20, loss: 0, direct: true, load: 1500 };
export async function world(o: { seed?: number; public?: boolean; pregame?: number } = {}) {
  seed = o.seed ?? 1; crowd = []; wait = []; ends = []; pcs.clear(); cur = null; vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] }); vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647); real = { out: setTimeout, every: setInterval };
  const out = ((f: () => void, ms?: number) => { const p = cur; return real.out(() => { if (p?.asleep) p.due.push(f); else as(p, f); }, ms); }) as never, every = ((f: () => void, ms?: number) => { const p = cur; return real.every(() => { if (!p?.asleep) as(p, f); }, ms); }) as never;
  vi.stubGlobal('setTimeout', out); vi.stubGlobal('setInterval', every); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('location', { protocol: 'http:', origin: 'http://test' }); vi.stubGlobal('document', { hidden: false }); vi.stubGlobal('WebSocket', WS); vi.stubGlobal('RTCPeerConnection', PC);
  vi.stubGlobal('WebSocketPair', class { 0 = {}; 1 = wait.shift(); }); vi.stubGlobal('Response', class { constructor(_: unknown, readonly init?: { status: number }) {} get status() { return this.init?.status ?? 200; } });
  desk = new Desk({ acceptWebSocket: (s: End) => void ends.push(s), getWebSockets: () => [], storage: { get: async () => undefined, put: async () => {} }, blockConcurrencyWhile: (f: () => Promise<void>) => void f() } as never, o.public ? { PUBLIC: 'on', RELAY: 'desk' } : {});
  const { Room } = await import('../src/net/room'); /* straight into the first public match, unless a test wants the lobby before it */ Room.first = o.pregame ?? 0; Room.churn = 0; const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const person = (name: string, net: Partial<Net> = {}): Person => {
    const p: Person = { name, room: null!, net: { ...GOOD, ...net }, asleep: false, later: [], due: [], cut: false, numb: false, notes: [], screen: 'menu', overs: 0, press: (t) => ({ forward: 1, yaw: Math.sin(t / 90) * 3, right: Math.sin(t / 40) }), pcs: new Set(), ws: new Set() }, r = (p.room = new Room()); (r as unknown as { key: string }).key = name + '-key-123456'; crowd.push(p); let stop: ReturnType<typeof setInterval> | undefined, t = 0;
    r.onStart = (b) => { p.screen = 'loading'; clearInterval(stop); let last = performance.now(); setTimeout(() => { nap(p, p.net.load, false); setTimeout(() => { if (r.client !== b.client) return; p.screen = 'match'; last = performance.now(); r.ready(); stop = setInterval(() => { if (r.client !== b.client) return clearInterval(stop); const now = performance.now(); last = Math.max(last, now - 250); for (; now - last >= 1000 / 60; last += 1000 / 60) { r.collect(); b.client.frame(); b.client.press({ ...idle(), ...p.press(t++) }); } }, 16); }, 1); }, 120); };
    r.onEnd = (gone) => { p.screen = gone && r.status === 'off' ? 'menu' : 'lobby'; if (r.note) p.notes.push(r.note); }; r.onOver = () => { p.overs++; if (r.hosting) setTimeout(() => r.again(), 7000); }; r.onChange = () => { if (r.note && p.notes.at(-1) !== r.note) p.notes.push(r.note); if (r.status === 'off') p.screen = 'menu'; else if (p.screen === 'menu') p.screen = 'lobby'; }; return p;
  };
  const me = (name: string) => ({ name, op: 'wren', kit: kitOf() }), S: Setup = { ...structuredClone(SETUP), map: 'store', mates: 0, foes: 0, rivals: 0 };
  /** a host and their friends, all in the lobby */
  const lobby = async (host: Person, guests: Person[], setup: Partial<Setup> = {}) => { as(host, () => host.room.host(me(host.name), { ...S, ...setup })); await run(600); for (const g of guests) { as(g, () => g.room.join(host.room.code, me(g.name))); } await run(3000); };
  const go = (h: Person) => as(h, () => h.room.go());
  return { person, lobby, run, go, me, desk, as, S };
}
/** the page stops dead for a while, as when a map is built or a phone is put away. A line to the desk doesn't outlive a long one */
export function nap(p: Person, ms: number, away = true) { if (p.asleep) return; p.asleep = true; if (away && ms > 25000) real.out(() => { if (p.asleep) for (const w of [...p.ws]) { const e = w.end; if (e?.on) { e.on = false; desk.webSocketClose(e as never); } w.readyState = 3; p.ws.delete(w); p.later.push(() => w.onclose({ code: 1006 })); } }, 20000); real.out(() => { p.asleep = false; const L = [...p.due.splice(0), ...p.later.splice(0)]; for (const f of L) as(p, f); if (away) as(p, () => p.room.woke(ms)); }, ms); }
/** no network at all for a while */
export function outage(p: Person, ms: number) { p.cut = true; real.out(() => { for (const w of [...p.ws]) { const e = w.end; if (e?.on) { e.on = false; desk.webSocketClose(e as never); } w.down(1006); } }, Math.min(ms - 1, 9000)); real.out(() => { p.cut = false; back(p); }, ms); if (ms > 15000) real.out(() => lose(p), 15000); }
/** the direct line goes dead without a word. It fails for good after a quarter of a minute */
export function numb(p: Person, ms = 1e9) { p.numb = true; real.out(() => { if (p.numb) { lose(p); p.numb = false; } }, Math.min(ms, 15000)); }
/** a direct line that stops for a moment and then delivers what it held, late and behind what went through the desk meanwhile */
export function stutter(p: Person, ms: number) { p.numb = true; real.out(() => { p.numb = false; back(p); }, ms); }
const back = (p: Person) => { for (const pc of p.pcs) for (const c of [...pc.chans, ...(pc.other?.chans ?? [])]) if (c.readyState === 'open') for (const a of c.held.splice(0)) c.send(a); };
const lose = (p: Person) => { for (const pc of [...p.pcs]) for (const q of [pc, pc.other]) if (q) { for (const c of q.chans) c.readyState = 'closed'; as(q.who, () => { q.connectionState = 'failed'; q.onconnectionstatechange(); }); } };
/** what each person can see: how many of the others are alive and moving on their screen, and whether the host's match moves them */
export async function working(w: { run(ms: number): Promise<unknown> }, host: Person, people: Person[], secs = 6) {
  const E = () => (host.room as unknown as { engine: { match: { players: { id: number; x: number; z: number; name: string; bot: boolean; alive: boolean }[] } } | null }).engine, all = [host, ...people], path = new Map<string, number>(), at = new Map<string, [number, number]>(), step = (k: string, x: number, z: number) => { const a = at.get(k); if (a) path.set(k, (path.get(k) ?? 0) + Math.min(1, Math.hypot(x - a[0], z - a[1]))); at.set(k, [x, z]); };
  for (let i = 0; i < secs * 5; i++) { await w.run(200); for (const q of E()?.match.players ?? []) step('host:' + q.name, q.x, q.z); for (const p of all) for (const q of p.room.client?.match.players ?? []) if (q.alive) step(p.name + ':' + q.name, q.x, q.z); }
  const bad: string[] = []; for (const p of all) { if (p.room.status !== 'playing') bad.push(`${p.name} is ${p.room.status} (${p.room.note})`); if (E()?.match.players.find((q) => q.name === p.name)?.bot !== false) bad.push(`${p.name} is a bot`); if ((path.get('host:' + p.name) ?? 0) < 1) bad.push(`${p.name} stands still on the host`); for (const q of all) if (q !== p && (path.get(p.name + ':' + q.name) ?? 0) < 1) bad.push(`${p.name} can't see ${q.name} move`); } return bad;
}
export const shut = () => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); }; void CLOSED;
