import { afterEach, describe, expect, it } from 'vitest';
import { LOCKOUT, Match } from '../src/sim/match';
import { LOCK } from '../src/sim/tuning';
import { mapOf } from '../src/sim/maps';
import { front } from '../src/sim/sites';
import { idle, type Command, type Player } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';
import { Engine } from '../src/net/engine';
import { MODE_NAMES, rulesFor, SETUP } from '../src/sim/lobby';
import { shut, world, working } from './rooms_help';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** four people in one round, `lag` ticks apart each way, dropping some packets */
function four(lag = 5, loss = 0.03) {
  const R = rng(9), map = mapOf('baths'), m = new Match(map, R, LOCKOUT), host = new NetHost(m), kit = kitOf(), people = [0, 1, 2, 3].map((id) => ({ id, name: 'p' + id, team: id % 2, bot: false, kit })); for (const q of people) m.add(q.name, q.team, false, q.kit); let t = 0;
  const ends = people.map(({ id }) => { const up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, LOCKOUT, people, id, (a) => { if (R() >= loss) up.push([t + lag, a]); }), seen: string[] = []; host.join(m.get(id)!, (a) => { if (R() >= loss) down.push([t + lag, a]); }); return { p: m.get(id)!, c, up, down, seen }; });
  const step = (n: number, press: (i: number) => Partial<Command> = () => ({})) => { for (let k = 0; k < n; k++) { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { const got = []; while (e.down[0]?.[0] <= t) got.push(...e.c.receive(e.down.shift()![1])); got.push(...e.c.frame()); for (const v of got) if (v.type === 'lock') e.seen.push(v.what); e.c.press({ ...idle(e.c.me.yaw, e.c.me.pitch), ...press(i) }); }); } };
  return { m, L: m.lock!, ends, step, place: (p: Player, i: number) => { const f = front(m.lock!.sites[i]); Object.assign(p, { x: f.x, y: f.y, z: f.z, vx: 0, vz: 0 }); } };
}
describe('Lockout online', () => {
  it('everyone sees the same key, server, clock and score, and your own hold starts at once', () => {
    const g = four(), same = () => { for (const e of g.ends) { const L = e.c.match.lock!; expect([L.stage, L.site, L.round, L.attack, L.key.who, L.dead]).toEqual([g.L.stage, g.L.site, g.L.round, g.L.attack, g.L.key.who, g.L.dead]); expect(e.c.match.scores.slice(0, 2)).toEqual(g.m.scores); if (g.L.stage !== 'end') expect(Math.abs(L.clock - g.L.clock)).toBeLessThan(0.5); } };
    g.step(330); expect(g.L.stage).toBe('play'); same(); const by = g.L.key.who, e = g.ends[by]; g.place(e.p, 1); g.step(30); g.step(3, (i) => ({ use: i === by })); expect(e.p.using).toBe(0); expect(e.c.me.using).toBeGreaterThan(0.03);
    g.step(120, (i) => ({ use: i === by })); const mate = g.ends[(by + 2) % 4]; expect(mate.c.match.get(by)!.using).toBeGreaterThan(1.5); expect(mate.c.match.get(by)!.useAt).toBe(1); expect(Math.hypot(e.c.me.x - e.p.x, e.c.me.z - e.p.z)).toBeLessThan(0.05);
    g.step(220, (i) => ({ use: i === by })); expect(g.L.stage).toBe('locked'); same(); for (const q of g.ends) expect(q.seen).toContain('encrypted');
    const d = g.ends.find((q) => q.p.team !== g.L.attack)!, n = g.ends.indexOf(d); g.place(d.p, 1); g.step(30); g.step(Math.round(LOCK.decrypt * 60) + 25, (i) => ({ use: i === n })); g.step(20); expect(g.L.why).toBe('decrypted'); same(); expect(d.c.match.tally(d.c.me).medals.decrypt).toBe(1);
    g.step(LOCK.after * 60 + 20); expect(g.L.round).toBe(2); same(); expect(g.ends.every((q) => q.c.me.alive)).toBe(true);
  });
  it('the dead stay down on every screen until the round is over', () => { const g = four(); g.step(330); const q = g.ends[0].p; q.protection = 0; g.m.damage(q, g.m.players[1], 999, false, { x: 0, y: 0, z: 1 }, q, 4, 'Swat 22'); g.step(300); for (const e of g.ends) expect(e.c.match.get(0)!.alive).toBe(false); expect(g.ends[1].c.match.lock!.alive(0)).toBe(1); });
  it('someone who leaves is out of this round and drops the key; a bot has their place from the next', () => {
    const places = [0, 1, 2, 3].map((i) => ({ name: 'p' + i, team: i % 2, bot: false, op: '', kit: kitOf() })), E = new Engine('baths', LOCKOUT, places, 'normal'), L = E.match.lock!; for (const p of E.match.players) E.plug(p.id, () => {}); while (L.stage !== 'play') E.tick(); const by = L.key.who, p = E.match.get(by)!; E.unplug(by); E.tick(); expect(p.alive).toBe(false); expect(L.key.who).toBe(-1); for (let i = 0; i < 60; i++) E.tick(); expect(p.alive).toBe(false);
    // and a newcomer takes that place, but watches first
    const id = E.seat({ name: 'late', team: 0, bot: false, op: '', kit: kitOf() }, []); expect(id).toBe(by); expect(p.alive).toBe(false); L.next(); E.tick(); expect(p.alive).toBe(true);
  });
  it('a new host carries on with the same sides', () => { const places = [0, 1].map((i) => ({ name: 'p' + i, team: i, bot: false, op: '', kit: kitOf() })), A = new Engine('baths', LOCKOUT, places, 'normal'); A.match.scores = [2, 1]; A.match.lock!.round = 4; const B = new Engine('baths', LOCKOUT, places, 'normal', A.save([])); expect(B.match.lock!.round).toBe(4); expect(B.match.lock!.attack).toBe(A.match.lock!.attack); });
  it('the lobby offers it with rounds to win and no time limit', () => { const s = { ...structuredClone(SETUP), mode: 'lockout' as const }; expect(rulesFor(s)).toMatchObject({ mode: 'lockout', limit: 6, seconds: Infinity }); expect(MODE_NAMES.lockout).toBe('Lockout'); });
});
describe('Lockout in a room', () => {
  afterEach(shut);
  it('friends play it together, and one who drops out comes back into it', async () => {
    const w = await world({ seed: 3 }), h = w.person('Host'), a = w.person('Ann'), b = w.person('Ben'); await w.lobby(h, [a, b], { mode: 'lockout', map: 'baths' }); w.go(h); await w.run(9000);
    for (const p of [h, a, b]) { expect(p.room.status).toBe('playing'); expect(p.room.client!.match.lock).toBeTruthy(); } expect(new Set([h, a, b].map((p) => p.room.client!.match.lock!.attack)).size).toBe(1); void working;
    w.as(b, () => b.room.leave()); await w.run(3000); w.as(b, () => b.room.join(h.room.code, w.me('Ben'))); await w.run(9000); expect(b.room.status).toBe('playing'); expect(b.room.client!.match.lock!.round).toBe(h.room.client!.match.lock!.round);
  }, 60000);
});
