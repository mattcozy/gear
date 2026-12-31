import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Desk } from '../src/server/desk';
import { PARTY } from '../src/server/party';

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

const named = async (f: Awaited<ReturnType<typeof front>>, name: string) => { const s = await f.come(); f.say(s, { t: 'me', name, key: 'key-' + name + '-00000' }); return s; };
const id = (f: Awaited<ReturnType<typeof front>>, s: S_) => f.D.who.get(s as never)!.id;
const group = async (f: Awaited<ReturnType<typeof front>>, names: string[]) => { const S = []; for (const n of names) S.push(await named(f, n)); for (const s of S.slice(1)) { f.say(S[0], { t: 'invite', to: id(f, s) }); f.say(s, { t: 'answer', from: id(f, S[0]), yes: true }); } return S; };

describe('parties', () => {
  it('find a friend by name, invite them, and both see the same party with one leader', async () => {
    const f = await front(), a = await named(f, 'Cozy'), b = await named(f, 'Kim'), c = await named(f, 'Kimberly');
    f.say(a, { t: 'look', q: 'kim' }); expect(f.last(a, 'found').list.map((x: any) => x.name).sort()).toEqual(['Kim', 'Kimberly']);
    f.say(a, { t: 'invite', to: id(f, b) }); expect(f.last(b, 'invite')).toMatchObject({ from: id(f, a), name: 'Cozy' }); expect(f.last(a, 'invited').name).toBe('Kim');
    f.say(b, { t: 'answer', from: id(f, a), yes: true }); const pa = f.last(a, 'party').party, pb = f.last(b, 'party').party;
    expect(pa.id).toBe(pb.id); expect(pa.lead).toBe(id(f, a)); expect(pb.members.map((m: any) => m.name)).toEqual(['Cozy', 'Kim']); expect(f.last(c, 'party')).toBeUndefined();
  });
  it('a no, a stale invite, a full party and a stranger trying to lead are all turned away', async () => {
    const f = await front(), [a, b] = await group(f, ['A1', 'B1']), c = await named(f, 'C1');
    f.say(c, { t: 'answer', from: id(f, a), yes: true }); expect(f.last(c, 'pno').why).toBe('expired');
    f.say(a, { t: 'invite', to: id(f, c) }); f.say(c, { t: 'answer', from: id(f, a), yes: false }); expect(f.last(a, 'pno').why).toBe('declined');
    f.say(b, { t: 'invite', to: id(f, c) }); expect(f.last(b, 'pno').why).toBe('lead'); f.say(b, { t: 'pkick', to: id(f, a) }); expect(f.last(b, 'pno').why).toBe('lead');
    const d = await named(f, 'D1'), e = await named(f, 'E1'), g = await named(f, 'G1'); for (const x of [c, d]) { f.say(a, { t: 'invite', to: id(f, x) }); f.say(x, { t: 'answer', from: id(f, a), yes: true }); }
    expect(f.last(a, 'party').party.members).toHaveLength(PARTY.most); f.say(a, { t: 'invite', to: id(f, e) }); expect(f.last(a, 'pno').why).toBe('full'); void g;
    f.say(a, { t: 'invite', to: id(f, a) }); expect(f.last(a, 'pno').why).toBe('gone');
  });
  it('the same invite twice is one invite, and nobody can flood someone with them', async () => {
    const f = await front(), a = await named(f, 'Spam'), others = []; for (let i = 0; i < 6; i++) others.push(await named(f, 'P' + i));
    f.say(a, { t: 'invite', to: id(f, others[0]) }); f.say(a, { t: 'invite', to: id(f, others[0]) }); expect(others[0].got.filter((m) => m.t === 'invite')).toHaveLength(2); /* shown again, still one waiting */
    for (const o of others.slice(1)) f.say(a, { t: 'invite', to: id(f, o) }); expect(others.slice(1).filter((o) => o.got.some((m) => m.t === 'invite')).length).toBe(PARTY.waiting - 1); expect(f.last(a, 'pno').why).toBe('often');
    vi.advanceTimersByTime(PARTY.life + 10); f.say(others[0], { t: 'answer', from: id(f, a), yes: true }); expect(f.last(others[0], 'pno').why).toBe('expired');
  });
  it('the leader can hand over or remove someone, and leaving ends a party of two', async () => {
    const f = await front(), [a, b, c] = await group(f, ['L', 'M', 'N']);
    f.say(a, { t: 'plead', to: id(f, b) }); expect(f.last(c, 'party').party.lead).toBe(id(f, b)); f.say(b, { t: 'pkick', to: id(f, a) }); expect(f.last(a, 'party')).toMatchObject({ party: null, why: 'removed' }); expect(f.last(b, 'party').party.members).toHaveLength(2);
    f.say(c, { t: 'pleave' }); expect(f.last(b, 'party').party).toBeNull();
  });
  it('a dropped line keeps its place for a while, and a refresh with the same key gets it back, leadership too', async () => {
    const f = await front(), [a, b] = await group(f, ['Host', 'Pal']), party = f.last(a, 'party').party.id;
    f.D.webSocketClose(a as never); expect(f.last(b, 'party').party.lead).toBe(id(f, b)); expect(f.last(b, 'party').party.members.find((m: any) => m.name === 'Host').away).toBe(true);
    const a2 = await f.come(); f.say(a2, { t: 'me', name: 'Host', key: 'key-Host-00000', party }); expect(f.last(a2, 'party').party.members.map((m: any) => m.away)).toEqual([false, false]);
    f.D.webSocketClose(a2 as never); vi.advanceTimersByTime(PARTY.grace + 1000); expect(f.last(b, 'party').party).toBeNull();
  });
  it('the leader is followed into rooms, public ones with space for everyone, and back to the menu', async () => {
    const f = await front(), [a, b, c] = await group(f, ['Lead', 'Two', 'Three']);
    f.say(a, { t: 'host', key: 'key-host-000000' }); const code = f.last(a, 'room').code; expect(f.last(b, 'follow')).toMatchObject({ code, pub: false }); expect(f.last(c, 'follow').code).toBe(code);
    f.say(b, { t: 'join', code }); f.say(a, { t: 'leave' }); expect(f.last(b, 'shut')).toBeDefined(); /* a host leaving closes the room for everyone */
    // a public room with only two places left is passed over for one that fits all three
    const x = await f.come(), X = await f.find(x); for (let i = 0; i < 5; i++) await f.find(await f.come()); const R = await f.find(a); expect(R.t).toBe('open'); expect(R.code).not.toBe(X.code);
    const F = f.last(b, 'follow'); expect(F).toMatchObject({ code: R.code, pub: true }); const B = await f.find(b, { to: F.code }); expect(B.t).toBe('door'); expect(B.code).toBe(R.code);
  });
});
