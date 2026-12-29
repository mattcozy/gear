import { describe, expect, it, vi } from 'vitest';
import { SETUP } from '../src/sim/lobby';
import { withParts } from '../src/sim/parts';
import { PISTOL, RIPPER, WEAPONS, withCamo } from '../src/sim/weapons';
import { Engine } from '../src/net/engine';
import { arrange, plain, readKit, readName } from '../src/net/people';
import { DAILY, Desk } from '../src/server/desk';
import { Match, TDM } from '../src/sim/match';
import { MAPS } from '../src/sim/maps';
import { idle, type Command } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { STREAKS, streakOf } from '../src/sim/streaks';
import { MOVE } from '../src/sim/tuning';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';
import { NET, getInput, getSnap, putInput, putSnap, rounded } from '../src/net/wire';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, RULES = { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 };
/** two people in one match, `lag` ticks apart each way, dropping some packets */
function pair(lag = 6, loss = 0.02, seed = 4, kits = () => kitOf()) {
  const R = rng(seed), map = MAPS[0], m = new Match(map, R, RULES), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: kits() })); for (const q of people) m.add(q.name, q.team, false, q.kit); let t = 0;
  const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, RULES, people, id, (a) => { if (R() >= loss) up.push([t + lag, a]); }); host.join(p, (a) => { if (R() >= loss) down.push([t + lag, a]); }); return { p, c, up, down }; });
  const step = (press: (i: number) => Partial<Command>) => { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { while (e.down[0]?.[0] <= t) e.c.receive(e.down.shift()![1]); e.c.frame(); e.c.press({ ...idle(e.c.me.yaw, e.c.me.pitch), ...press(i) }); }); };
  return { m, host, ends, step };
}

describe('online', () => {
  it('shows friends the camo you earned, not just the first five', () => { const k = readKit({ guns: [['m4', 'fracture-lit'], ['pistol', 'nonsense']] }); expect(k.guns[0].camo).toBe('fracture-lit'); expect(k.guns[1].camo).toBe('obsidian'); });
  it('uses the host’s Cold Suit state for remote radar contacts', () => {
    const g = pair(3, 0, 4, () => kitOf(undefined, 'frag', ['hibernate', 'memory'])), [a, b] = g.ends;
    for (let t = 0; t < 150; t++) g.step(i => ({ crouch: i === 0 && t === 20 }));
    expect(a.p.calm).toBeGreaterThan(1.5); expect(b.c.match.get(a.p.id)!.calm).toBe(1.5);
    for (let t = 0; t < 45; t++) g.step(i => ({ forward: i === 0 ? 1 : 0 }));
    expect(a.p.calm).toBe(0); expect(b.c.match.get(a.p.id)!.calm).toBe(0);
  });
  it('buttons survive the trip', () => {
    const c = { ...idle(2.5, -0.4), forward: 1, right: -0.5, fire: true, gear: true }, i = getInput(putInput({ seq: 9, heard: 4, fix: 2, view: 3.5, at: { x: 1.234, y: 0, z: -20 }, sum: 7, commands: [c, c] }))!;
    expect(i.commands[1]).toEqual(rounded(c)); expect(i.view).toBe(3.5); expect(i.at.x).toBeCloseTo(1.234, 2); expect(i.commands[0].yaw).toBeCloseTo(2.5, 3);
  });
  it('Augments work for guests: the pump runs on both ends, and the radio, the sensor and the false place arrive', () => {
    const g = pair(6, 0.05, 4, () => kitOf(undefined, 'frag', ['adrenal', 'echo'])), [e, foe] = g.ends; for (let t = 0; t < 90; t++) g.step(() => ({})); e.p.protection = 0; g.m.damage(e.p, foe.p, 70, false, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 9, 'AMX-27'); const was = g.host.stats(e.p)!.fixes;
    let ran = 0; for (let t = 0; t < 120; t++) { g.step((i) => (i === 0 ? { right: 1, fire: t > 40 && t < 80 } : {})); if (e.c.me.rush > 0) ran++; } expect(ran).toBeGreaterThan(90); expect(g.host.stats(e.p)!.fixes - was).toBeLessThan(6); expect(Math.hypot(e.p.x - e.c.me.x, e.p.z - e.c.me.z)).toBeLessThan(1);
    expect(e.p.decoy).toBeTruthy(); const seen = foe.c.match.get(e.p.id)!.decoy!; expect(Math.hypot(seen.x - e.p.decoy!.x, seen.z - e.p.decoy!.z)).toBeLessThan(0.01);
    const got: string[] = []; g.m.events.push({ type: 'nape', who: e.p.id, side: 1 }); e.p.radio = 3; g.m.events.push({ type: 'pickup', who: e.p.id, what: 'radio' }); const note = e.c.receive.bind(e.c); e.c.receive = (a) => { const n = note(a); got.push(...n.map((q) => q.type)); return n; }; for (let t = 0; t < 40; t++) g.step(() => ({})); expect(got).toContain('nape'); expect(e.c.me.radio).toBeGreaterThan(1.5);
  });
  it('a guest earns, calls and steers killstreaks over a bad line', () => {
    const g = pair(6, 0.05), [e, foe] = g.ends; for (let t = 0; t < 60; t++) g.step(() => ({}));
    e.p.earned = [1, 1, 1]; for (let t = 0; t < 30; t++) g.step(() => ({})); expect(e.c.me.earned).toEqual([1, 1, 1]);
    const seen = new Set<string>(), other = new Set<string>(), call = (n: number) => { for (let t = 0; t < 40; t++) { g.step((i) => (i === 0 && t === 0 ? { streak: n } : {})); for (const s of e.c.match.strikes.list) seen.add(s.kind); for (const s of foe.c.match.strikes.list) other.add(s.kind); } };
    call(3); call(1); call(2); expect(e.p.earned).toEqual([0, 0, 0]); expect(e.c.me.earned).toEqual([0, 0, 0]);
    for (const s of [seen, other]) for (const k of ['overwatch', 'signal', 'hellfall']) expect([...s]).toContain(k);
    expect(e.c.me.steer).toBeGreaterThan(0); const spot = [e.p.x, e.p.z]; for (let t = 0; t < 420; t++) g.step((i) => (i === 0 ? { forward: e.c.me.steer ? 1 : 0 } : {}));
    expect(e.p.steer).toBe(0); expect(e.c.me.steer).toBe(0); expect(e.c.match.strikes.list.some((s) => s.kind === 'hellfall')).toBe(false); expect(Math.hypot(e.p.x - spot[0], e.p.z - spot[1])).toBeLessThan(1.5);
  });
  it('a guest can place, drive, aim and cancel the newer killstreaks, and sees everyone else\'s', () => {
    const g = pair(6, 0.05), [e, foe] = g.ends, seen = new Set<string>(); for (let t = 0; t < 60; t++) g.step(() => ({}));
    for (const id of STREAKS.map((s) => s.id).filter((k) => k !== 'singularity' && k !== 'blackout')) {
      Object.assign(e.p, { bonus: STREAKS.findIndex((s) => s.id === id) + 1, health: 100, protection: 0 }); for (let t = 0; t < 25; t++) g.step(() => ({})); expect(e.c.me.bonus, id).toBeGreaterThan(0);
      for (let k = 0; k < 6 && e.p.bonus; k++) for (let t = 0; t < 30; t++) g.step((i) => (i === 0 ? { yaw: k, pitch: -0.5, streak: t === 0 ? 4 : 0 } : {})); expect(e.p.bonus, id).toBe(0); for (const s of foe.c.match.strikes.list) seen.add(s.kind);
      if (streakOf(id).pilot) { expect(e.c.me.steer, id).toBeGreaterThan(0); for (let t = 0; t < 40; t++) g.step((i) => (i === 0 ? { yaw: 1, pitch: -0.6, fire: t % 10 === 0 } : {})); expect(e.c.me.steer, id).toBe(e.p.steer); for (let t = 0; t < 40; t++) g.step((i) => (i === 0 && t === 0 ? { streak: 1 } : {})); expect(e.p.steer, id).toBe(0); expect(e.c.me.steer, id).toBe(0); }
      g.m.strikes.list = []; if (!e.p.alive) for (let t = 0; t < 300; t++) g.step(() => ({}));
    }
    expect(seen.size).toBeGreaterThan(13);
  });
  it('attachments travel with a kit, small, and a guest can only claim what fits', () => {
    const g = withParts(withCamo(WEAPONS.m4, 'gold'), ['lens', 'silencer', 'feed']), k = kitOf([g, withParts(PISTOL, ['laser'])]), sent = JSON.parse(JSON.stringify(plain(k))); expect(sent.guns[0]).toHaveLength(3); expect(readKit(sent).guns[0]).toBe(g); expect(readKit(sent).guns[1].parts).toEqual(['laser']);
    expect(readKit({ guns: [['ripper', 'red', sent.guns[0][2]]] }).guns[0].parts).toEqual(['feed']); for (const n of [undefined, 'dot', ['dot', 'mag'], -4, 1e12, NaN, 255]) { const w = readKit({ guns: [['m4', 'red', n]] }).guns[0]; expect((w.parts ?? []).length).toBeLessThanOrEqual(3); expect(w.magazine).toBeLessThan(45); }
    expect(NET.version).toBe(30);
  });
  it('whoever you shoot down falls in the same moment as the marker, and stays down', () => {
    const g = pair(6, 0, 4), [e, foe] = g.ends; for (let t = 0; t < 90; t++) g.step(() => ({})); const news: string[] = [], was = e.c.receive.bind(e.c); let at = -1, t = 0; e.c.receive = (a) => { const n = was(a); for (const v of n) if (v.type === 'hit' || v.type === 'kill') { news.push(v.type); at = t; } return n; };
    foe.p.protection = 0; g.m.damage(foe.p, e.p, 500, false, { x: 0, y: 0, z: 1 }, foe.p, 5, e.p.weapon.name); for (; t < 100; t++) { g.step(() => ({})); if (at >= 0) expect(e.c.match.get(foe.p.id)!.alive).toBe(false); } expect(news).toEqual(['hit', 'kill']); expect(at).toBeLessThan(12);
    for (; t < 200; t++) g.step(() => ({})); expect(e.c.match.get(foe.p.id)!.alive).toBe(true);
  });
  it('fitted guns stay in step over a bad line: the feed, the legs, the lens and what is dropped', () => {
    const g = pair(6, 0.05, 4, () => kitOf([withParts(WEAPONS.ruin, ['lens', 'mag', 'bipod']), withParts(WEAPONS.pistol, ['mag', 'laser'])])), [e, foe] = g.ends, jumps: number[] = []; for (let t = 0; t < 60; t++) g.step(() => ({})); e.c.onFix = (j) => jumps.push(j); const fixes = g.host.stats(e.p)!.fixes;
    for (let t = 0; t < 200; t++) g.step((i) => (i === 0 ? { crouch: t === 0, aim: true, fire: t > 150 && t < 170 } : {})); for (const p of [e.p, e.c.me]) { expect(p.zoom).toBe(1); expect(p.bipod).toBe(1); } const seen = foe.c.match.get(e.p.id)!; expect(seen.zoom).toBe(1); expect(seen.bipod).toBe(1); expect(seen.weapon.parts).toEqual(['lens', 'mag', 'bipod']); expect(g.host.stats(e.p)!.fixes).toBe(fixes); expect(jumps).toEqual([]);
    foe.p.protection = 0; g.m.damage(foe.p, e.p, 500, false, { x: 0, y: 0, z: 1 }, foe.p, 5, 'Ruin'); for (let t = 0; t < 60; t++) g.step(() => ({})); expect(e.c.match.drops[0]).toMatchObject({ weapon: 'ruin', parts: ['lens', 'mag', 'bipod'] });
  });
  it('the Magnetic Feed counts the same on both ends, through a swap', () => {
    const g = pair(6, 0.05, 4, () => kitOf([withParts(WEAPONS.m4, ['feed']), PISTOL])), [e] = g.ends; for (let t = 0; t < 60; t++) g.step(() => ({})); const fixes = g.host.stats(e.p)!.fixes;
    for (let t = 0; t < 700; t++) g.step((i) => (i === 0 ? { fire: t < 60, swap: t === 250 || t === 500 } : {})); for (let t = 0; t < 20; t++) g.step(() => ({})); expect(e.p.shotsFired).toBeGreaterThan(5); expect(e.p.ammo + e.p.spare[0]).toBe(120 - e.p.shotsFired); expect(e.p.ammo).toBeGreaterThan(30 - e.p.shotsFired); expect([e.c.me.ammo, e.c.me.spare[0]]).toEqual([e.p.ammo, e.p.spare[0]]); expect(g.host.stats(e.p)!.fixes).toBe(fixes);
  });
  it('ignores junk', () => {
    const R = rng(2), { host, ends } = pair(); for (let n = 0; n < 4000; n++) { const a = Uint8Array.from({ length: Math.floor(R() * 300) }, () => Math.floor(R() * 256)); a[0] = 1 + (n & 1); getInput(a); getSnap(a); host.receive(ends[0].p, a); ends[0].c.receive(a.slice(0, 5)); }
    expect(Number.isFinite(ends[0].p.x)).toBe(true);
  });
  it('moves you at once and never has to pull you back for ordinary running, jumping and shooting', () => {
    const g = pair(), jumps: number[] = []; for (const e of g.ends) e.c.onFix = (j, life) => { if (!life) jumps.push(j); };
    for (let t = 0; t < 1500; t++) g.step((i) => ({ forward: 1, sprint: t % 200 < 120, jump: t % 70 === 0, crouch: t % 200 === 100, yaw: Math.sin(t / 90 + i) * 3, fire: t % 50 < 10, reload: t % 300 === 299 }));
    expect(jumps.filter((j) => j > 0.05)).toHaveLength(0); for (const e of g.ends) { expect(e.c.me.alive).toBe(true); expect(e.p.shotsFired).toBeGreaterThan(20); }
  });
  it('a hurried clock wins no speed', () => {
    const { m, host, ends } = pair(0, 0), p = ends[0].p, c = rounded({ ...idle(p.yaw, 0), forward: 1 }); m.respawn(p); let seq = 0, went = 0;
    for (let t = 0; t < 600; t++) { for (let k = 0; k < 2; k++) { seq += 2; host.receive(p, putInput({ seq, heard: 0, fix: 0, view: host.tick, at: p, sum: 0, commands: [c, c] })); } const x = p.x, z = p.z; host.step(new Map()); went += Math.hypot(p.x - x, p.z - z); }
    expect(went).toBeLessThan(((600 + NET.credit) / 60) * MOVE.walk + 0.1);
  });
});

describe('playing with friends', () => {
  const S = structuredClone(SETUP), who = (n: number) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, team: i % 2 }));
  it('people push out bots, and never more than eight play', () => {
    for (let n = 1; n <= 8; n++) for (const mode of ['tdm', 'ffa'] as const) { const all = arrange(who(n), { ...S, mode }); expect(all).toHaveLength(8); expect(all.filter((p) => !p.bot)).toHaveLength(n); expect(new Set(all.map((p) => p.name)).size).toBe(8); if (mode === 'tdm') expect(all.filter((p) => p.team === 0)).toHaveLength(4); }
    expect(arrange(who(2), { ...S, mates: 0, foes: 0 })).toHaveLength(2);
  });
  it('a loadout from another device is checked', () => {
    for (const junk of [null, 5, { guns: 'x', augments: [1, 'carbon', 'carbon'], gear: '__proto__', equipment: {} }, { guns: [['pistol', 'pink']] }]) { const k = readKit(junk); expect(k.guns).toHaveLength(2); expect(k.guns[0].id).not.toBe('pistol'); expect(k.augments.length).toBeLessThan(2); }
    expect(readName('<img src=x>  Bob')).toBe('img srcx Bob'); expect(readKit(plain(kitOf([withCamo(RIPPER, 'gold'), PISTOL], 'mine', ['evasion'], 'magnet')))).toEqual(kitOf([withCamo(RIPPER, 'gold'), PISTOL], 'mine', ['evasion'], 'magnet'));
  });
  it('a newcomer takes a bot’s place, and a dropped player’s place is given away last', () => {
    const E = new Engine('store', RULES, arrange(who(2), S).map((p) => ({ ...p, op: '', kit: null })), 'easy'), n = { name: 'New', team: 0, bot: false, op: 'wren', kit: kitOf() }; E.plug(0, () => {}); E.plug(1, () => {}); E.unplug(1); const taken: number[] = []; for (let i = 0; i < 7; i++) { const id = E.seat(n, [1]); taken.push(id); E.plug(id, () => {}); }
    expect(new Set(taken).size).toBe(7); expect(taken[6]).toBe(1); expect(E.seat(n, [])).toBe(-1); for (let i = 0; i < 120; i++) E.tick();
  });
  it('a correction carries everything that moves you, so a new movement field cannot be forgotten', () => {
    const { p } = pair(0, 0).ends[0], q = structuredClone(p) as unknown as Record<string, any>, o = p as unknown as Record<string, any>, skip = new Set(['id', 'team', 'bot', 'name', 'kills', 'deaths', 'headshots', 'shotsFired', 'shotsHit', 'pinged', /* only the host aims a Third Arm */ 'armFoe', /* sent with every picture instead */ 'streak', 'bonus', 'steer']); let n = 1;
    for (const k of Object.keys(o)) if (!skip.has(k)) { if (typeof o[k] === 'number' && !['slot', 'gear', 'power', 'ammo', 'shots', 'home', 'pull', 'owed', 'hooks', 'climb'].includes(k)) o[k] = n++ / 4; else if (typeof o[k] === 'boolean') o[k] = n++ % 2 > 0; } p.early.melee = 0.25;
    getSnap(putSnap({ tick: 1, seq: 1, health: 1, blind: 0, slowed: 0, streak: 0, earned: 0, bonus: 0, clock: 1, phase: 1, scores: [0], poses: [], out: { mine: false, own: [0, 0], doubles: [], foams: [] }, moving: [], still: null, events: [] }, { id: 1, kit: 1, p }))!.fix!.put(q as never);
    for (const k of Object.keys(o)) if (!skip.has(k) && ['number', 'boolean'].includes(typeof o[k])) expect([k, q[k]]).toEqual([k, o[k]]); expect(q.early).toEqual(p.early);
  });
  it('the front desk stops itself, and only passes on what belongs to a room', async () => {
    type S_ = { got: any[]; keep: unknown; send(d: any): void; close(): void; serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }; const socks: S_[] = [], sock = (): S_ => ({ got: [], keep: null, send(d) { this.got.push(typeof d === 'string' ? JSON.parse(d) : [...new Uint8Array(d)]); }, close() {}, serializeAttachment(v) { this.keep = v; }, deserializeAttachment() { return this.keep; } }); const store = new Map<string, unknown>();
    vi.stubGlobal('WebSocketPair', class { 0 = sock(); 1 = sock(); }); vi.stubGlobal('Response', class { status: number; constructor(_: unknown, o: { status: number }) { this.status = o.status; } });
    const state = { acceptWebSocket: (s: S_) => { socks.push(s); }, getWebSockets: () => socks, storage: { get: async (k: string) => store.get(k) as never, put: async (k: string, v: unknown) => { store.set(k, v); } }, blockConcurrencyWhile: (f: () => Promise<void>) => { void f(); } };
    let D = new Desk(state as never); const R = {} as Request; for (let i = 0; i < 3; i++) await D.fetch(R); const [h, g, x] = socks, last = (s: S_, t: string) => s.got.filter((m) => m.t === t).at(-1), say = (s: S_, m: object | ArrayBuffer) => D.webSocketMessage(s as never, m instanceof ArrayBuffer ? m : JSON.stringify(m));
    say(h, { t: 'host', key: 'abcdefgh' }); const code = last(h, 'room').code; say(g, { t: 'join', code }); say(x, { t: 'join', code: 'ZZZZ' }); expect(last(x, 'no').why).toBe('gone'); const id = last(h, 'knock').from;
    say(g, new Uint8Array([0, 7]).buffer); expect(h.got.some(Array.isArray)).toBe(false); say(g, { t: 'relay' });
    // it may be put to sleep at any moment and has to remember everyone
    D = new Desk(state as never); await Promise.resolve(); say(g, new Uint8Array([0, 7]).buffer); expect(h.got.at(-1).slice(2)).toEqual([0, 7]); say(h, new Uint8Array([id >> 8, id & 255, 0, 1, 5]).buffer); expect(g.got.at(-1)).toEqual([5]); say(x, { t: 'sig', to: id, d: 1 }); expect(last(g, 'sig')).toBeUndefined();
    let n = 0; while ((await D.fetch(R)).status === 101 && n < 30000) { n++; D.webSocketClose(socks.pop() as never); } expect(n).toBeLessThan(DAILY.all); expect(n).toBeGreaterThan(DAILY.all - 200); expect((await new Promise<Desk>((r) => { const d = new Desk(state as never); setTimeout(() => r(d), 0); }).then((d) => d.fetch(R))).status).toBe(503); vi.unstubAllGlobals();
  });
});
