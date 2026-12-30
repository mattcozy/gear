import { afterEach, describe, expect, it } from 'vitest';
import { shut, working, world, outage, type Person } from './rooms_help';
import { sane } from '../src/net/people';
import { SITES } from '../src/sim/sites';
import type { Want } from '../src/net/room';
import type { Match } from '../src/sim/match';

afterEach(shut);
const eng = (p: Person) => (p.room as unknown as { engine: { match: Match; over: boolean } }).engine;
async function open(want: Want, ...others: Want[]) {
  const w = await world({ public: true, seed: 5 }), P = ['Matt', 'Danny', 'Priya', 'Lou'].slice(0, others.length + 1).map((n) => w.person(n)), look = async (p: Person, m: Want) => { w.as(p, () => p.room.find(m, w.me(p.name))); await w.run(5000); };
  await look(P[0], want); for (let i = 0; i < others.length; i++) await look(P[i + 1], others[i]); return { w, P, look };
}
const host = (P: Person[]) => P.find((p) => p.room.hosting && p.room.status !== 'off')!;
const body = (p: Person) => (p.room as unknown as { body: number }).body;

describe('every mode in public', () => {
  it('any mode finds whoever is there, and somebody who chose a mode gets it', async () => {
    const { P } = await open('lockout', 'any', 'lockout', 'ffa'); expect(new Set(P.slice(0, 3).map((p) => p.room.code)).size).toBe(1); expect(P[2].room.client!.match.rules.mode).toBe('lockout'); expect(P[3].room.code).not.toBe(P[0].room.code); expect(P[3].room.client!.match.rules.mode).toBe('ffa'); expect(P[3].room.note).toBe('');
  }, 60000);
  it('between matches one map comes up to skip or keep; somebody who chose a mode gets it', async () => {
    const { w, P, look } = await open('any', 'any'), h = host(P), lou = w.person('Lou'); expect(P[1].room.code).toBe(h.room.code); w.as(h, () => h.room.again()); await w.run(1500); const V = P[1].room.vote!; expect(V.map).toBeTruthy(); expect(V.need).toBe(5); expect(V.used).toBe(false);
    w.as(P[1], () => P[1].room.skip()); await w.run(500); expect(P[1].room.vote!.mine).toBe(true); expect(h.room.vote!.skips).toBeGreaterThanOrEqual(1);
    // somebody who wants Lockout comes in between two matches, and nobody there minds
    await look(lou, 'lockout'); expect(lou.room.code).toBe(h.room.code); for (const p of [h, P[1], lou]) { const v = p.room.vote!; expect(v.mode).toBe('lockout'); expect(SITES[v.map]).toBeTruthy(); } await w.run(20000); for (const p of [h, P[1], lou]) expect(p.room.client!.match.rules.mode).toBe('lockout');
    // and a Free-for-all player is not let into it
    const x = w.person('Xan'); await look(x, 'ffa'); expect(x.room.code).not.toBe(h.room.code); w.as(h, () => h.room.again()); await w.run(1500); expect(lou.room.vote!.mode).toBe('lockout');
  }, 90000);
  it('the first public match waits in a lobby: one map, everybody\u2019s rank, and a skip vote the bots join', async () => {
    const w = await world({ public: true, seed: 7, pregame: 15 }), m = w.person('Matt'), d = w.person('Danny'); w.as(m, () => m.room.find('tdm', { ...w.me('Matt'), rank: 527 })); await w.run(3000);
    expect(m.room.status).toBe('lobby'); expect(m.room.client).toBeNull(); const V = m.room.vote!; expect(V.mode).toBe('tdm'); expect(m.room.ranks.Matt).toBe(527); const seen = [m.room.others.length];
    w.as(d, () => d.room.find('tdm', w.me('Danny'))); await w.run(2000); expect(d.room.code).toBe(m.room.code); expect(d.room.status).toBe('lobby'); expect(d.room.vote!.map).toBe(V.map); expect(d.room.ranks.Matt).toBe(527); expect(d.room.ranks.Danny).toBe(1);
    // the others come in one by one, and the countdown waits for them
    for (let i = 0; i < 40 && m.room.vote!.wait; i++) { expect(m.room.vote!.left).toBe(15); seen.push(m.room.others.length); await w.run(500); } expect(m.room.vote!.wait).toBe(false); expect(m.room.others).toHaveLength(6); expect(Object.keys(m.room.ranks)).toHaveLength(8); expect(m.room.vote!.need).toBe(5); expect(Math.max(...seen)).toBe(Math.max(...seen.slice(-1)));
    for (const n of m.room.others) { const r = m.room.ranks[n]; expect(r % 100).toBeGreaterThanOrEqual(1); expect(r % 100).toBeLessThanOrEqual(30); expect(Math.floor(r / 100)).toBeLessThanOrEqual(10); }
    // two people skip, and computer players follow
    const first = m.room.vote!.map, skips = (m.room as unknown as { skips: Set<string> }).skips; w.as(m, () => m.room.skip()); w.as(d, () => d.room.skip()); await w.run(4000); const V2 = m.room.vote!; if (!V2.used) { expect([...skips].some((k) => k[0] === 'b')).toBe(true); for (const n of m.room.others) skips.add('b' + n); w.as(m, () => (m.room as unknown as { tally(): void }).tally()); await w.run(300); }
    for (const p of [m, d]) { const v = p.room.vote!; expect(v.used).toBe(true); expect(v.map).not.toBe(first); expect(v.mine).toBe(false); expect(v.left).toBeLessThanOrEqual(10); expect(v.left).toBeGreaterThan(5); } w.as(d, () => d.room.skip()); await w.run(300); expect(d.room.vote!.mine).toBe(false);
    const next = m.room.vote!.map; await w.run(14000); for (const p of [m, d]) { expect(p.room.status).toBe('playing'); expect(p.room.client!.match.map.id).toBe(next); }
  }, 60000);
  for (const how of ['leaves', 'vanishes']) it(`Lockout: the host ${how} mid-round and the round goes on`, async () => {
    const { w, P } = await open('lockout', 'any', 'any'), h = P[0], E = eng(h), L = E.match.lock!, rest = P.slice(1); while (L.stage !== 'play') await w.run(500); await w.run(3000);
    // two rounds each way already, one of the bots is down, and a server is running
    E.match.scores = [2, 1]; L.round = 4; const down = E.match.players.find((p) => p.bot && p.alive)!; E.match.damage(down, E.match.players.find((p) => p.team !== down.team)!, 999, false, { x: 0, y: 0, z: 1 }, down, 4, 'Swat 22'); L.stage = 'locked'; L.site = 1; L.key = { who: -2, x: L.sites[1].x, y: L.sites[1].y, z: L.sites[1].z }; L.clock = 40; await w.run(2500);
    if (L.stage !== 'locked') throw Error('the round ended first'); const was = { attack: L.attack, first: L.first, scores: [...E.match.scores], clock: L.clock, up: E.match.players.filter((p) => p.alive).map((p) => p.id), at: new Map(E.match.players.map((p) => [p.id, [p.x, p.z]])) };
    if (how === 'leaves') w.as(h, () => h.room.leave()); else { outage(h, 1e8); h.asleep = true; } for (let i = 0; i < 100 && !rest.some((p) => p.room.hosting); i++) await w.run(100);
    const n = host(rest), M = eng(n).match, K = M.lock!; expect(n).toBeTruthy(); expect([K.attack, K.first, K.round, K.stage, K.site, K.key.who]).toEqual([was.attack, was.first, 4, 'locked', 1, -2]); expect(M.scores.slice(0, 2)).toEqual(was.scores); expect(was.clock - K.clock).toBeLessThan(4); expect(was.clock - K.clock).toBeGreaterThan(-0.5);
    expect(M.get(down.id)!.alive).toBe(false); expect(M.players.filter((p) => p.alive && !was.up.includes(p.id))).toEqual([]); for (const p of M.players) if (p.alive) expect(Math.hypot(p.x - was.at.get(p.id)![0], p.z - was.at.get(p.id)![1])).toBeLessThan(30);
    await w.run(4000); for (const p of rest) { expect(p.room.status + p.room.moving).toBe('playingfalse'); expect(p.room.client!.match.scores.slice(0, 2).reduce((a, b) => a + b)).toBeGreaterThanOrEqual(3); expect(M.get(body(p))!.bot).toBe(false); }
    M.scores = [5, 1]; K.stage = 'locked'; K.clock = 0.01; await w.run(1000); expect(M.scores[0] + M.scores[1]).toBe(7); await w.run(6000); if (M.phase !== 'over') { await w.run(6000); expect(await working(w, n, rest.filter((p) => p !== n))).toEqual([]); }
  }, 90000);
  it('Gun Ladder: a new host keeps every step, and a latecomer starts one under the last', async () => {
    const { w, P, look } = await open('ladder', 'any', 'any'), h = P[0], E = eng(h), D = E.match.ladder!, rest = P.slice(1); await w.run(3000); E.match.players.forEach((p, i) => D.put(p, 4 + i)); await w.run(2500); const was = new Map(E.match.players.map((p) => [p.id, D.step(p)]));
    w.as(h, () => h.room.leave()); for (let i = 0; i < 100 && !rest.some((p) => p.room.hosting); i++) await w.run(100); const n = host(rest), M = eng(n).match; for (const [id, s] of was) expect(Math.abs(M.ladder!.step(M.get(id)!) - s)).toBeLessThanOrEqual(1);
    await w.run(3000); const low = Math.min(...M.players.map((p) => M.ladder!.step(p))); expect(low).toBeGreaterThan(1); const lou = w.person('Lou'); await look(lou, 'ladder'); expect(lou.room.code).toBe(n.room.code); expect(M.players).toHaveLength(8); expect(await working(w, n, [...rest.filter((p) => p !== n), lou])).toEqual([]);
  }, 90000);
  it('Lockout: joining halfway means watching, and being out of a round is not being away', async () => {
    const { w, P, look } = await open('lockout'), h = P[0], E = eng(h), L = E.match.lock!; while (L.stage !== 'play') await w.run(500); const lou = w.person('Lou'); lou.press = () => ({}); const r = L.round; await look(lou, 'lockout'); const p = E.match.get(body(lou))!; if (L.round === r && !L.calm) expect(p.alive).toBe(false); expect(E.match.players).toHaveLength(8);
    // out for more than a minute and a half: still here
    for (let i = 0; i < 100; i++) { p.alive = false; if (L.stage === 'play') L.clock = 60; await w.run(1000); } expect(lou.room.status).not.toBe('off'); expect(lou.room.idle).toBe(0);
    // up and doing nothing for as long: gone
    for (let i = 0; i < 110 && lou.room.status !== 'off'; i++) { /* the round has to go on: nobody is out of it */ for (const q of E.match.players) { q.alive = true; q.health = 100; } L.stage = 'play'; L.clock = 60; L.key.who = -1; await w.run(1000); } expect(lou.room.status).toBe('off');
  }, 120000);
});
it('points a stranger’s device reports are believed up to what each mode can pay', () => {
  const s = (o: object) => ({ seconds: 900, points: 1e6, kills: 999, medals: { encrypt: 99, high: 99, ladder: 9 }, minutes: [], won: true, draw: false, ...o });
  const lock = sane(s({}), 900, 6, 'lockout')!; expect(lock.kills).toBe(44); expect(lock.medals).toEqual({ encrypt: 11, high: 44 }); const ladder = sane(s({ kills: 40, points: 6000 }), 600, 18, 'ladder')!; expect([ladder.kills, ladder.points, ladder.medals.ladder]).toEqual([40, 6000, 1]); expect(sane(s({}), 900, 75, 'tdm')!.kills).toBe(75);
});
it('a new public lobby can be found empty, part full or one short', async () => {
  const counts = new Set<number>();
  for (const seed of [3, 11, 19, 27, 35, 43]) { const w = await world({ public: true, seed, pregame: 15 }), m = w.person('Matt'); w.as(m, () => m.room.find('tdm', w.me('Matt'))); await w.run(400); counts.add(m.room.others.length); w.as(m, () => m.room.leave()); await w.run(500); shut(); }
  expect(counts.size).toBeGreaterThan(2);
}, 60000);
it('a computer player or two can leave the lobby before the match, and others take their places', async () => {
  const w = await world({ public: true, seed: 9, pregame: 15 }), m = w.person('Matt'); w.as(m, () => m.room.find('tdm', w.me('Matt'))); for (let i = 0; i < 40 && (!m.room.vote || m.room.vote.wait); i++) await w.run(500);
  const was = [...m.room.others]; expect(was).toHaveLength(7); w.as(m, () => (m.room as unknown as { churn(): void }).churn()); await w.run(50); const fewer = m.room.others.length; expect(fewer).toBeLessThan(7); expect(fewer).toBeGreaterThanOrEqual(5);
  await w.run(8000); expect(m.room.others).toHaveLength(7); expect(m.room.others.filter((n) => !was.includes(n)).length).toBe(7 - fewer); expect(Object.keys(m.room.ranks)).toHaveLength(8);
  await w.run(15000); expect(m.room.status).toBe('playing'); expect((m.room as unknown as { engine: { match: { players: unknown[] } } }).engine.match.players).toHaveLength(8);
}, 60000);
