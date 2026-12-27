import { describe, expect, it } from 'vitest';
import { LOCKOUT, Match, type GameEvent } from '../src/sim/match';
import { LOCK, TICK } from '../src/sim/tuning';
import { MAPS, mapOf } from '../src/sim/maps';
import { CABINET, SITES, front, withServers } from '../src/sim/sites';
import { swapsBy, type LockEvent } from '../src/sim/lockout';
import { idle, type Command, type Player } from '../src/sim/player';
import { Nav, navOf } from '../src/sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../src/sim/bot';
import { BOT_GEAR, kitOf } from '../src/sim/kit';
import { PISTOL, PRIMARIES } from '../src/sim/weapons';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PLAIN = kitOf(undefined, 'frag');
function setup(limit: number = LOCK.rounds, map = 'baths', each = 2, seed = 5) {
  const m = new Match(mapOf(map), rng(seed), { ...LOCKOUT, limit }), L = m.lock!, log: GameEvent[] = []; for (let i = 0; i < each * 2; i++) m.add('p' + i, i % 2, false, PLAIN);
  const step = (n: number, c: Record<number, Partial<Command>> = {}) => { for (let i = 0; i < n; i++) { m.step(new Map(m.players.map((p) => [p.id, { ...idle(p.yaw, p.pitch), ...c[p.id] }]))); log.push(...m.events); m.events = []; } };
  const sec = (s: number, c: Record<number, Partial<Command>> = {}) => step(Math.round(s / TICK), c), side = (attack: boolean) => m.players.filter((p) => (p.team === L.attack) === attack), stand = (p: Player, i: number) => { const f = front(L.sites[i]); Object.assign(p, { x: f.x, y: f.y, z: f.z, vx: 0, vz: 0 }); };
  const kill = (q: Player, by = m.players.find((p) => p.team !== q.team)!) => { q.protection = 0; m.damage(q, by, 999, false, { x: 0, y: 0, z: 1 }, { x: q.x, y: q.y + 1, z: q.z }, 5, 'Swat 22'); }, said = (what: string) => log.filter((e): e is LockEvent => e.type === 'lock' && e.what === what);
  const live = () => { while (L.stage !== 'play') step(1); }, holder = () => m.get(L.key.who)!; return { m, L, log, step, sec, side, stand, kill, said, live, holder };
}
/** carry the key to a server and encrypt it */
function encrypted(o = {}) { const g = setup(...(Object.values(o) as [])); g.live(); g.stand(g.holder(), 0); g.sec(LOCK.encrypt + 0.1, { [g.holder().id]: { use: true } }); expect(g.L.stage).toBe('locked'); return g; }

describe('Lockout: a round', () => {
  it('holds everyone in place for five seconds, then lets them go', () => {
    const g = setup(), p = g.m.players[0], x = p.x, z = p.z; g.sec(4.8, { 0: { forward: 1, fire: true } }); expect([p.x, p.z]).toEqual([x, z]); expect(p.ammo).toBe(p.weapon.magazine); g.kill(p); expect(p.alive).toBe(true);
    g.sec(1, { 0: { forward: 1 } }); expect(g.L.stage).toBe('play'); expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(1); expect(g.said('go')).toHaveLength(1);
  });
  it('a loadout picked while held arrives at once, and one picked later waits for the next round', () => {
    const g = setup(), p = g.m.players[0], other = kitOf([PRIMARIES[1], PISTOL], 'flash'), third = kitOf([PRIMARIES[2], PISTOL], 'smoke'); p.nextKit = other; g.step(2); expect(p.kit).toBe(other); g.live(); p.nextKit = third; g.sec(1); expect(p.kit).toBe(other); for (const q of g.side(false)) g.kill(q); g.sec(LOCK.after + 0.1); expect(p.kit).toBe(third);
  });
  it('one attacker starts with the key, and both sides start at their own end', () => {
    const g = setup(); g.step(1); expect(g.holder().team).toBe(g.L.attack); const from = SITES.baths.from; for (const p of g.m.players) expect(Math.sign(p.x)).toBe((p.team === g.L.attack ? from : 1 - from) ? 1 : -1);
  });
  it('nobody comes back until the next round, and then everything is refilled', () => {
    const g = setup(); g.live(); const [a] = g.side(true); a.gear = a.power = 0; g.kill(a); g.sec(8); expect(a.alive).toBe(false); g.kill(g.side(true)[1]); expect(g.m.scores[1 - g.L.attack]).toBe(0); g.step(1); g.sec(LOCK.after + 0.1); expect(a.alive).toBe(true); expect([a.gear, a.power]).toEqual([1, 1]); expect(g.L.round).toBe(2);
  });
  it('kills never move the score, and kills towards a killstreak carry on until you die', () => {
    const g = setup(); g.live(); const [d1, d2] = g.side(false), a = g.side(true)[0]; g.kill(d1, a); expect(g.m.scores).toEqual([0, 0]); g.kill(d2, a); g.step(1); expect(Math.max(...g.m.scores)).toBe(1); g.sec(LOCK.after + 0.1); expect(a.streak).toBe(2); g.live(); g.kill(a); expect(a.streak).toBe(0);
  });
  it('what was left lying about is gone next round', () => {
    const g = setup(); g.live(); g.kill(g.side(false)[0]); expect(g.m.drops.length).toBe(1); g.kill(g.side(false)[1]); g.sec(LOCK.after + 0.2); expect(g.m.drops).toHaveLength(0); expect(g.m.things).toHaveLength(0);
  });
});

describe('Lockout: how it is won', () => {
  it('attackers win when the lockout runs out, and the server dies', () => { const g = encrypted(), A = g.L.attack; g.sec(LOCK.lockout + 0.1); expect([g.L.won, g.L.why, g.L.dead]).toEqual([A, 'locked', true]); expect(g.m.scores[A]).toBe(1); });
  it('attackers win when every defender is down', () => { const g = setup(), A = g.L.attack; g.live(); g.side(false).forEach((p) => g.kill(p)); g.step(1); expect([g.L.won, g.L.why]).toEqual([A, 'defenders']); });
  it('defenders win when it is decrypted', () => {
    const g = encrypted(), d = g.side(false)[0]; g.stand(d, 0); g.sec(LOCK.decrypt - 0.1, { [d.id]: { use: true } }); expect(g.L.stage).toBe('locked'); g.sec(0.2, { [d.id]: { use: true } }); expect([g.L.won, g.L.why, g.L.dead]).toEqual([d.team, 'decrypted', false]); expect(g.m.tally(d).medals.decrypt).toBe(1);
  });
  it('defenders win when time runs out with nothing encrypted', () => { const g = setup(), D = 1 - g.L.attack; g.live(); g.sec(LOCK.round + 0.1); expect([g.L.won, g.L.why]).toEqual([D, 'time']); });
  it('defenders win when every attacker is down before anything is encrypted', () => { const g = setup(), D = 1 - g.L.attack; g.live(); g.side(true).forEach((p) => g.kill(p)); g.step(1); expect([g.L.won, g.L.why]).toEqual([D, 'attackers']); });
  it('with every attacker down after it is encrypted, the round goes on until lockout or decrypt', () => { const g = encrypted(), A = g.L.attack; g.side(true).forEach((p) => g.kill(p)); g.sec(2); expect(g.L.stage).toBe('locked'); g.sec(LOCK.lockout); expect([g.L.won, g.L.why]).toEqual([A, 'locked']); });
  it('the last one alive is told, and gets a medal for winning', () => { const g = setup(); g.live(); const [a, b] = g.side(true); g.kill(b); g.step(1); expect(g.said('last').map((e) => e.who)).toEqual([a.id]); g.side(false).forEach((p) => g.kill(p, a)); g.step(1); expect(g.m.tally(a).medals.last).toBe(1); });
  it('nobody is hurt once a round is over', () => { const g = setup(); g.live(); g.side(false).forEach((p) => g.kill(p)); g.step(1); const a = g.side(true)[0]; g.m.damage(a, g.side(false)[0], 50, false, { x: 0, y: 0, z: 1 }, a, 5, 'Frag'); expect(a.health).toBe(100); });
  it('the match ends at the last round it takes', () => { const g = setup(2); const A = 0; for (let n = 0; n < 2; n++) { g.live(); g.m.players.filter((p) => p.team !== A).forEach((p) => g.kill(p)); g.sec(LOCK.after + 0.1); } expect(g.m.phase).toBe('over'); expect(g.m.winner).toBe(A); expect(g.m.sheet(g.m.players[0]).won).toBe(true); });
});

describe('Lockout: hands on a server', () => {
  it('letting go starts again from nothing', () => { const g = setup(); g.live(); const p = g.holder(), hold = { [p.id]: { use: true } }; g.stand(p, 1); g.sec(LOCK.encrypt - 0.2, hold); g.step(1); expect(p.using).toBe(0); expect(g.said('stop')).toHaveLength(1); g.sec(LOCK.encrypt - 0.2, hold); expect(g.L.stage).toBe('play'); g.sec(0.3, hold); expect(g.L.site).toBe(1); });
  it('being moved off it or dying cancels', () => { const g = setup(); g.live(); const p = g.holder(), hold = { [p.id]: { use: true } }; g.stand(p, 0); g.sec(2, hold); p.x += 4; g.step(1, hold); expect(p.using).toBe(0); g.stand(p, 0); g.sec(2, hold); g.kill(p); g.step(1, hold); expect(p.using).toBe(0); expect(g.said('stop')).toHaveLength(2); });
  it('you cannot shoot, walk or throw while doing it, and can again a moment after', () => {
    const g = setup(); g.live(); const p = g.holder(); g.stand(p, 0); const x = p.x, z = p.z; g.sec(1, { [p.id]: { use: true, fire: true, forward: 1, equip: true, gear: true } }); expect([p.ammo, p.gear, p.power]).toEqual([p.weapon.magazine, 1, 1]); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.05); g.step(1); g.sec(LOCK.up + 0.1, { [p.id]: { fire: true } }); expect(p.ammo).toBeLessThan(p.weapon.magazine);
  });
  it('held before you get there, it starts as soon as you do', () => { const g = setup(); g.live(); const p = g.holder(); g.stand(p, 0); p.x += 2.4; p.yaw = Math.PI / 2; g.sec(1.2, { [p.id]: { use: true, forward: 1 } }); expect(p.using).toBeGreaterThan(0.2); });
  it('only the one with the key can encrypt, and only defenders can decrypt', () => { const g = setup(); g.live(); const other = g.side(true).find((p) => p !== g.holder())!, d = g.side(false)[0]; for (const p of [other, d]) { g.stand(p, 0); g.sec(0.5, { [p.id]: { use: true } }); expect(p.using).toBe(0); } const e = encrypted(), a = e.side(true)[0]; e.stand(a, 0); e.sec(0.5, { [a.id]: { use: true } }); expect(a.using).toBe(0); });
  it('can be reached from the front on every map, and not through a wall', () => { for (const map of MAPS) { const g = setup(6, map.id); g.live(); const p = g.holder(); for (const i of [0, 1]) { g.stand(p, i); expect(g.L.offer(p), map.id).toBe(i); const s = g.L.sites[i], b = front(s, -1.5); if (g.m.space.blocked(b.x, s.y, b.z, 1.7)) continue; Object.assign(p, { x: b.x, z: b.z }); const wall = g.m.space.ray({ x: b.x, y: s.y + 1.6, z: b.z }, { x: (s.x - b.x) / 1.5, y: 0, z: (s.z - b.z) / 1.5 }, 1.5).solid; if (wall && wall.kind !== 'server') expect(g.L.offer(p), map.id).toBe(-1); } } });
});

describe('Lockout: the key', () => {
  it('drops where its carrier dies, and any attacker picks it up by walking over it', () => {
    const g = setup(); g.live(); const p = g.holder(), mate = g.side(true).find((q) => q !== p)!, d = g.side(false)[0], at = { x: p.x, z: p.z }; g.kill(p); g.step(1); expect(g.L.key.who).toBe(-1); expect(Math.hypot(g.L.key.x - at.x, g.L.key.z - at.z)).toBeLessThan(0.01); expect(g.said('drop')).toHaveLength(1);
    Object.assign(d, at); g.step(2); expect(g.L.key.who).toBe(-1); Object.assign(d, { x: at.x + 5 }); Object.assign(mate, at); g.step(1); expect(g.L.key.who).toBe(mate.id); expect(g.said('key')).toHaveLength(1);
  });
  it('drops when its carrier leaves, and never goes over an edge', () => { const g = setup(6, 'rise'); g.live(); const p = g.holder(); g.sec(0.2); const at = { x: p.x, z: p.z }; let x = -30, z = -30; while (g.m.space.floor(x, 0, z) > -6.5) { x += 1; if (x > 30) { x = -30; z += 1; } } Object.assign(p, { x, z, y: -5.9, grounded: false }); g.sec(0.6); expect(p.alive).toBe(false); expect(g.L.key.y).toBeGreaterThan(-3); expect(Math.hypot(g.L.key.x - at.x, g.L.key.z - at.z)).toBeLessThan(0.5); const h = setup(); h.live(); h.m.remove(h.holder()); h.step(1); expect(h.L.key.who).toBe(-1); });
});

describe('Lockout: sides', () => {
  it('swap every three rounds, and before the deciding one', () => { const at = (limit: number) => Array.from({ length: limit * 2 - 1 }, (_, i) => swapsBy(i + 1, limit) & 1).join(''); expect(at(6)).toBe('00011100010'); expect(at(4)).toBe('0001110'); expect(at(8)).toBe('000111000111' + '001'); });
  it('really do swap in a match', () => { const g = setup(), seen: number[] = []; for (let n = 0; n < 4; n++) { g.live(); seen.push(g.L.attack); g.m.players.filter((p) => p.team === n % 2).forEach((p) => g.kill(p)); g.sec(LOCK.after + 0.1); } expect(seen[0]).toBe(seen[2]); expect(seen[3]).toBe(1 - seen[0]); });
  it('someone who arrives in the middle of a round watches until the next', () => { const g = setup(); g.live(); const p = g.m.add('late', 0, false); expect(p.alive).toBe(false); g.sec(3); expect(p.alive).toBe(false); g.side(false).forEach((q) => g.kill(q)); g.sec(LOCK.after + 0.1); expect(p.alive).toBe(true); });
});

describe('Lockout: the servers', () => {
  it('stand in every map, 15 m apart, three ways in, and closer to the defenders', () => {
    for (const map of MAPS) {
      const { at: [a, b], from } = SITES[map.id], m = withServers(map), space = new Match(map, rng(1), LOCKOUT).space, nav = navOf(m, space, m.spawns.slice(0, 1)); expect(Math.hypot(a.x - b.x, a.z - b.z), map.id).toBeGreaterThan(15);
      const long = (p: { x: number; y: number; z: number }[]) => p.reduce((n, q, i) => (i ? n + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0), far = (end: number, s: typeof a) => { const h = map.spawns.slice(end * map.home, (end + 1) * map.home).map((q) => long(nav.path(q, front(s)))); return h.reduce((x, y) => x + y, 0) / h.length; };
      for (const s of [a, b]) { const A = far(from, s), D = far(1 - from, s); expect(D, map.id).toBeGreaterThan(8); expect(A - D, map.id).toBeGreaterThan(18); expect(ways(nav, s), map.id + s.x).toBeGreaterThanOrEqual(3); expect(new Match(map).space.blocked(s.x, s.y, s.z, CABINET.h, 0.2, 0.3), map.id).toBe(false); }
    }
  }, 60000);
  it('are not there in other modes', () => { expect(new Match(mapOf('baths')).map.solids.some((s) => s.kind === 'server')).toBe(false); expect(withServers(mapOf('baths')).solids.filter((s) => s.kind === 'server')).toHaveLength(2); });
});
/** separate ways to step inside six metres of a server */
function ways(nav: Nav, s: { x: number; y: number; z: number; yaw: number }) {
  const d = new Map<number, number>([[nav.nearest(front(s)), 0]]), list = [...d.keys()]; for (let i = 0; i < list.length; i++) { const n = nav.nodes[list[i]], v = d.get(list[i])!; if (v > 7) continue; for (const j of n.out) { const w = v + Math.hypot(nav.nodes[j].x - n.x, nav.nodes[j].z - n.z); if (w < (d.get(j) ?? 99) - 1e-6) { d.set(j, w); list.push(j); } } }
  const ring = new Set([...d].filter(([, v]) => v >= 5.5 && v <= 6.5).map(([i]) => i)), seen = new Set<number>(); let n = 0; for (const i of ring) { if (seen.has(i)) continue; const q = [i]; seen.add(i); let size = 0; while (q.length) { size++; for (const j of nav.nodes[q.pop()!].out) if (ring.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } } if (size > 2) n++; } return n;
}

/** a whole match of bots, and who won what */
export function bots(id: string, rounds: number, easy = false, seed = 7) {
  const r = rng(id.length * 977 + seed), m = new Match(mapOf(id), r, { ...LOCKOUT, limit: 999 }), nav = navOf(m.map, m.space, m.map.spawns.slice(0, 1)), any = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const all = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, outfit(kitOf([PRIMARIES[Math.floor(r() * 4)], PISTOL], any(['frag', 'flash', 'smoke'] as const), [], any(BOT_GEAR)), easy ? 'easy' : 'normal', r)), m, nav, easy ? EASY : NORMAL, r)), why: Record<string, number> = {}; let attack = 0, ended = 0, sum = 0;
  for (let t = 0; ended < rounds && t < rounds * 60 * 175; t++) { m.step(new Map(all.map((b) => [b.me.id, b.command()]))); for (const e of m.events) if (e.type === 'lock' && e.what === 'end') { ended++; why[e.why] = (why[e.why] ?? 0) + 1; if (e.won === m.lock!.attack) attack++; } m.events = []; if (t % 60 === 0) for (const p of m.players) sum = (sum * 31 + Math.round(p.x * 1000) + p.ammo) % 1e9; }
  return { ended, attack, why, sum };
}
describe('Lockout: bots', () => {
  it.each(MAPS.map((m) => m.id))('finish 20 rounds on %s, and both sides win some', (id) => { const r = bots(id, 20); expect(r.ended).toBe(20); expect(r.attack).toBeGreaterThan(3); expect(r.attack).toBeLessThan(17); expect((r.why.locked ?? 0) + (r.why.defenders ?? 0) + (r.why.decrypted ?? 0)).toBeGreaterThan(5); }, 60000);
  it('do on Easy too', () => { const r = bots('office', 12, true); expect(r.ended).toBe(12); }, 60000);
  it('play the same match from the same start', () => { expect(bots('baths', 3)).toEqual(bots('baths', 3)); }, 60000);
});
