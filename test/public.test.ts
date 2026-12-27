import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Desk, DAILY } from '../src/server/desk';
import { GB, LIMIT, MONTH, RATE, apart, readWhere } from '../src/server/public';
import { rude, decent } from '../src/net/names';
import { sane } from '../src/net/people';
import { Engine } from '../src/net/engine';
import { TDM } from '../src/sim/match';

interface S_ { got: any[]; box: unknown; closed: number; send(d: unknown): void; close(c?: number): void; serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }
const ENV = { PUBLIC: 'on', TURN_KEY_ID: 'k', TURN_KEY_TOKEN: 't' };
async function front(env: Record<string, string> = ENV, saved: Record<string, unknown> = {}) {
  const socks: S_[] = [], sock = (): S_ => ({ got: [], box: null, closed: 0, send(d) { this.got.push(typeof d === 'string' ? JSON.parse(d) : d); }, close(c) { this.closed = c ?? 1; }, serializeAttachment(v) { this.box = structuredClone(v); }, deserializeAttachment() { return this.box; } });
  const store = new Map<string, unknown>(Object.entries(saved)), state = { acceptWebSocket: (s: S_) => void socks.push(s), getWebSockets: () => socks, storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, structuredClone(v)) }, blockConcurrencyWhile: (f: () => Promise<void>) => void f() };
  vi.stubGlobal('WebSocketPair', class { 0 = {}; 1 = sock(); }); vi.stubGlobal('Response', class { status: number; constructor(_: unknown, o?: { status: number }) { this.status = o?.status ?? 200; } });
  const D = new Desk(state as never, env); for (let i = 0; i < 9; i++) await Promise.resolve(); const say = (s: S_, m: object) => D.webSocketMessage(s as never, JSON.stringify(m)), last = (s: S_, t: string) => s.got.filter((m) => m.t === t).at(-1);
  const come = async (where = '', from = '') => { await D.fetch({ headers: new Headers({ 'x-where': where, 'x-from': from }) } as Request); return socks.at(-1)!; }, tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  const find = async (s: S_, more: object = {}) => { say(s, { t: 'find', v: 18, mode: 'tdm', key: 'key-' + socks.indexOf(s) + '-0000', fit: 5, ...more }); await tick(); return last(s, 'door') ?? last(s, 'open') ?? last(s, 'no'); };
  return { D, say, last, come, find, tick, store, socks };
}
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] }); vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ iceServers: [{ urls: ['stun:x'] }, { urls: ['turn:r:3478?transport=udp', 'turn:r:3478?transport=tcp', 'turns:r:443?transport=tcp', 'turn:r:80?transport=tcp'], username: 'u', credential: 'c' }] }) }))); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('public matches', () => {
  it('are off, and say nothing about themselves, until the switch and both keys are there', async () => {
    for (const env of [{}, { PUBLIC: 'on' }, { ...ENV, PUBLIC: 'yes' }, { TURN_KEY_ID: 'k', TURN_KEY_TOKEN: 't' }]) { const f = await front(env as Record<string, string>), s = await f.come(); expect(f.last(s, 'count').pub).toBeUndefined(); expect((await f.find(s)).why).toBe('closed'); f.say(s, { t: 'host', key: 'aaaaaaaaaa', code: 'BCDF', pub: { v: 18 } }); expect(f.last(s, 'room')).toBeUndefined(); } expect(fetch).not.toHaveBeenCalled();
  });
  it('two at once share a room, rooms never overfill, and passes are short and only for the relay', async () => {
    const f = await front(), P = []; for (let i = 0; i < 9; i++) P.push(await f.come()); expect(f.last(P[0], 'count').pub).toBe(1); const R = await Promise.all(P.map((p) => f.find(p))); expect(R[0].t).toBe('open'); expect(R.slice(1, 8).every((r) => r.t === 'door' && r.code === R[0].code)).toBe(true); expect(R[8].t).toBe('open'); expect(R[8].code).not.toBe(R[0].code);
    expect(R[1].ice[0].urls).toHaveLength(3); expect(JSON.stringify(R[1])).not.toContain('stun'); expect(JSON.parse((fetch as any).mock.calls[0][1].body).ttl).toBeLessThanOrEqual(7200); expect(P[0].got.filter((m) => m.t === 'knock')).toHaveLength(7); f.say(P[1], { t: 'relay' }); expect(f.last(P[1], 'relay')).toBeUndefined();
  });
  it('picks the same version and mode, near before far, full before empty, and never the last minute', async () => {
    const f = await front(), ny = 'NA|EWR|40|-75', la = 'NA|LAX|35|-120', syd = 'OC|SYD|-35|150', a = await f.come(ny), A = await f.find(a); f.say(a, { t: 'state', live: true, left: 300, map: 'rise' }); const b = await f.come(ny), old = await f.find(b, { v: 17 }); expect(old.t).toBe('open'); const c = await f.come(ny); expect((await f.find(c, { mode: 'ffa' })).t).toBe('open');
    const s = await f.come(syd), S = await f.find(s); expect(S.code).toBe(A.code); f.say(s, { t: 'leave' }); f.say(a, { t: 'state', live: true, left: 50 }); const S2 = await f.find(await f.come(syd)); expect(S2.t).toBe('open'); f.say(a, { t: 'state', live: true, left: 300 }); expect((await f.find(await f.come(la))).code).toBe(A.code); expect(apart(readWhere(ny), readWhere(la))).toBeGreaterThan(3000); expect(apart(readWhere(ny), readWhere(ny))).toBe(0);
  });
  it('a room nobody can get into is passed over, then dropped', async () => {
    const f = await front(), a = await f.come(), A = await f.find(a), b = await f.come(); expect((await f.find(b)).code).toBe(A.code); b.got.length = 0; const B = await f.find(b, { not: [A.code], failed: true }); expect(B.t).toBe('open'); const c = await f.come(); await f.find(c, { not: [A.code], failed: true }); const d = await f.come(); expect((await f.find(d)).code).toBe(B.code);
  });
  it('one host at a time: leaving, vanishing, going quiet, and an old host coming back', async () => {
    const f = await front(), P: S_[] = []; for (const fit of [9, 2, 8, 5]) { const s = await f.come(); P.push(s); await f.find(s, { fit }); } const hosts = () => [...f.D.who.values()].filter((w) => w.host), code = f.last(P[0], 'open').code, id = (s: S_) => f.D.who.get(s as never)!.id;
    f.say(P[0], { t: 'leave' }); await f.tick(); expect(hosts()).toHaveLength(1); expect(f.last(P[2], 'boss').code).toBe(code); expect(f.last(P[1], 'door').by).toBe(id(P[2])); expect(f.last(P[3], 'door').by).toBe(id(P[2])); vi.advanceTimersByTime(5000);
    // one voice of two is only their own line. Two are enough
    f.say(P[1], { t: 'lost', of: id(P[2]) }); expect(f.last(P[2], 'well')).toBeDefined(); expect(f.last(P[1], 'stay')).toBeUndefined(); vi.advanceTimersByTime(1500); f.say(P[1], { t: 'lost', of: id(P[2]) }); expect(f.last(P[1], 'stay')).toBeDefined(); expect(f.last(P[2], 'moved')).toBeUndefined(); f.say(P[3], { t: 'lost', of: id(P[2]) }); await f.tick(); expect(f.last(P[2], 'moved')).toBeDefined(); expect(f.last(P[3], 'boss')).toBeDefined(); expect(hosts()).toHaveLength(1);
    // they asked to come back to it before they heard
    f.say(P[3], { t: 'join', code }); expect(f.last(P[3], 'no')).toBeUndefined(); expect(hosts()[0].id).toBe(id(P[3]));
    // word about the host before this one changes nothing
    f.say(P[1], { t: 'lost', of: id(P[2]) }); f.say(P[1], { t: 'lost', of: id(P[2]) }); expect(hosts()[0].id).toBe(id(P[3])); f.say(P[2], { t: 'host', key: 'key-2-0000', code, pub: { v: 18 } }); expect(hosts()).toHaveLength(1); vi.advanceTimersByTime(5000);
    f.D.webSocketClose(P[3] as never); expect(f.last(P[1], 'hostgone')).toBeDefined(); const thief = await f.come(); f.say(thief, { t: 'host', key: 'thief-thief-1', code, pub: { v: 18 } }); expect(f.last(thief, 'moved')).toBeDefined(); expect(hosts()).toHaveLength(0); f.say(P[1], { t: 'lost', of: 1 }); await f.tick(); expect(hosts()).toHaveLength(1); expect(f.last(P[1], 'boss')).toBeDefined();
  });
  it('a host that still answers is never replaced, however many say they lost it', async () => {
    const f = await front(), P: S_[] = []; for (const fit of [9, 2, 8]) { const s = await f.come(); P.push(s); await f.find(s, { fit }); } const [h, a, b] = P, id = f.D.who.get(h as never)!.id, lost = (s: S_) => f.say(s, { t: 'lost', of: id });
    for (let k = 0; k < 4; k++) { const asked = h.got.filter((m) => m.t === 'well').length; lost(a); lost(b); if (h.got.filter((m) => m.t === 'well').length > asked) f.say(h, { t: 'well' }); vi.advanceTimersByTime(1500); } expect(f.last(h, 'moved')).toBeUndefined(); expect(f.last(a, 'stay')).toBeDefined(); expect([a, b].some((s) => f.last(s, 'boss'))).toBe(false); f.say(a, { t: 'join', code: f.last(h, 'open').code }); await f.tick(); expect(f.last(a, 'door').by).toBe(id);
    // it stops answering: now their word counts
    vi.advanceTimersByTime(6000); lost(a); lost(b); expect(f.last(h, 'moved')).toBeUndefined(); vi.advanceTimersByTime(1500); lost(a); lost(b); await f.tick(); expect(f.last(h, 'moved')).toBeDefined(); expect([...f.D.who.values()].filter((w) => w.host)).toHaveLength(1);
    // a guest can't answer for the host
    const n = f.last(b, 'boss') ? a : b; f.say(n, { t: 'well' }); expect(f.D.who.get(n as never)!.well).toBeUndefined();
  });
  it('closes long before the free relay runs out, and counts the worst when nobody says', async () => {
    const day = Math.floor(Date.now() / 864e5), f = await front(ENV, { relayed: { [day - 40]: 900 * GB, [day - 20]: (MONTH.stop - 1) * GB } }), a = await f.come(), b = await f.come(); await f.find(a); await f.find(b); f.say(b, { t: 'bytes', n: 5e8 }); expect(f.last(b, 'shut')).toBeUndefined();
    vi.advanceTimersByTime(3600e3); f.say(b, { t: 'bytes', n: 1000 }); const said = Object.values(f.store.get('relayed') as object).reduce((x, y) => x + y, 0) - (MONTH.stop - 1) * GB - 5e8; expect(said).toBeGreaterThan(3500 * RATE.guest.worst); f.say(b, { t: 'bytes', n: 4.9e8 }); expect(f.last(b, 'shut').why).toBe('closed'); expect(f.last(a, 'shut').why).toBe('closed'); vi.advanceTimersByTime(1500); expect(f.last(a, 'count').pub).toBe(2); expect((await f.find(await f.come())).why).toBe('closed');
    const g = await front(ENV, { relayed: { [day - 31]: 699 * GB } }); expect(f.last(a, 'count').pub).toBe(2); expect(g.last(await g.come(), 'count').pub).toBe(1);
  });
  it('leaves friends a quarter of the day, and one address can only ask so often', async () => {
    const day = Math.floor(Date.now() / 864e5), f = await front(ENV, { use: { day, used: DAILY.all * DAILY.open, relayed: 0 } }), a = await f.come(); expect(f.last(a, 'count').pub).toBe(2); f.say(a, { t: 'host', key: 'aaaaaaaaaa', code: '' }); expect(f.last(a, 'room').code).toMatch(/^[A-Z]{4}$/);
    const g = await front(), x = await g.come('', 'home'); let n = 0; while ((await g.find(x)).why !== 'often' && n < 99) { n++; x.got.length = 0; } expect(n).toBeLessThanOrEqual(LIMIT.open); expect((await g.find(await g.come('', 'other'))).why).toBeUndefined();
  });
});

describe('strangers', () => {
  it('rude names go, normal ones stay', () => {
    const u = (s: string) => atob(s); for (const n of ['bmlnZ2Vy', 'TjFnZzNy', 'bi5pLmcuZy5lLnI=', 'bmlpaWdnZ2Vy', 'RnVja1lvdQ==', 'ZnVjayB5b3U=', 'c2gxdGhlYWQ=', 'ZjRnZzB0', 'YSBmYWc=', 'ZiBhIGc=', 'eFhIaXRsZXJYeA==', 'Q1VOVA==', 'azFrZQ==', 'cHU1NXk=', 'YjF0Y2g=', 'YW5hbA==', 'S1lT', 'ZmFnMjM=']) expect(rude(u(n)), u(n)).toBe(true);
    for (const n of ['Cassie', 'Titus', 'Dickson', 'Hancock', 'Cockburn', 'Scunthorpe', 'Nigel', 'Niger', 'Assad', 'Hassan', 'Peacock', 'Matsushita', 'Analise', 'Essex', 'Sussex', 'Hoebeke', 'Grape', 'Draper', 'Sanchez', 'Ana', 'Matt', 'Shane', 'Mitchell', 'Ritchie', 'Kikelomo', 'Fuchs', 'Buck', 'Tucker', 'Bigfoot', 'Hello', 'Booker', 'Raccoon', 'Tycoon', 'Pakistan', 'Snigger', 'Jason 88x', 'Иван', '小林', 'José', 'D. Vaughn', 'xX_Sniper_Xx', 'Cummings', 'Document', 'Therapist', 'Kiki', 'Recruit', 'Cozy', 'Danny', 'Fagan', 'Sluter', 'Dykstra', 'Homer']) expect(rude(n), n).toBe(false); expect(decent('Cozy')).toBe('Cozy');
  });
  it('a stranger’s sheet can’t pay out nonsense', () => { const s = sane({ seconds: 1e9, points: 1e12, kills: 9999, medals: { high: 1e9, nope: 5 } as never, minutes: Array(5000).fill(true), won: true, draw: false }, 600, 50)!; expect(s.kills).toBeLessThanOrEqual(50); expect(s.points).toBeLessThanOrEqual(20500); expect(s.medals.high).toBeLessThanOrEqual(50); expect('nope' in s.medals).toBe(false); expect(s.minutes.length).toBeLessThanOrEqual(11); expect(sane({ seconds: 300, points: 2150, kills: 14, medals: { high: 3 }, minutes: [true, false, true, true, true], won: true, draw: false }, 310, 50)).toMatchObject({ points: 2150, kills: 14, medals: { high: 3 } }); expect(sane(null, 1, 1)).toBeNull(); });
  it('a match saved on one device goes on on another', () => {
    const places = Array.from({ length: 8 }, (_, i) => ({ name: 'p' + i, team: i % 2, bot: i > 3, op: '', kit: null })), A = new Engine('dockyard', TDM, places, 'normal'); for (let i = 0; i < 1800; i++) A.tick(); Object.assign(A.match.get(2)!, { kills: 9, deaths: 4, bonus: 2, earned: [1, 0, 2] }); A.match.tally({ id: 2 }).points = 1234; A.match.scores = [21, 17]; const S = JSON.parse(JSON.stringify(A.save([['x', 2]]))), B = new Engine('dockyard', TDM, places, S.skill, S); expect(JSON.stringify(S).length).toBeLessThan(1600);
    expect(B.match.scores).toEqual([21, 17]); expect(B.match.clock).toBeCloseTo(A.match.clock, 0); expect(B.match.phase).toBe('live'); expect(B.match.get(2)).toMatchObject({ kills: 9, deaths: 4, bonus: 2, earned: [1, 0, 2], alive: true }); expect(B.sheet(2)).toMatchObject({ points: 1234, kills: 9 }); expect(Math.abs(B.sheet(2)!.seconds - A.sheet(2)!.seconds)).toBeLessThan(1); B.expect(2); expect(B.match.get(2)!.bot).toBe(true); for (let i = 0; i < 600; i++) B.tick(); B.back(2, B.match.get(2)!.kit); expect(B.match.get(2)).toMatchObject({ kills: 9, deaths: 4, bot: false }); expect(B.match.scores[0]).toBeGreaterThanOrEqual(21);
  }, 30000);
});
