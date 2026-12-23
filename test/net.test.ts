import { describe, expect, it } from 'vitest';
import { Match, TDM } from '../src/sim/match';
import { MAPS } from '../src/sim/maps';
import { idle, type Command } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { MOVE } from '../src/sim/tuning';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';
import { NET, getInput, getSnap, putInput, rounded } from '../src/net/wire';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, RULES = { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 };
/** two people in one match, `lag` ticks apart each way, dropping some packets */
function pair(lag = 6, loss = 0.02, seed = 4) {
  const R = rng(seed), map = MAPS[0], m = new Match(map, R, RULES), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: kitOf() })); for (const q of people) m.add(q.name, q.team, false, q.kit); let t = 0;
  const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, RULES, people, id, (a) => { if (R() >= loss) up.push([t + lag, a]); }); host.join(p, (a) => { if (R() >= loss) down.push([t + lag, a]); }); return { p, c, up, down }; });
  const step = (press: (i: number) => Partial<Command>) => { t++; for (const e of ends) while (e.up[0]?.[0] <= t) host.receive(e.p, e.up.shift()![1]); host.step(new Map()); ends.forEach((e, i) => { while (e.down[0]?.[0] <= t) e.c.receive(e.down.shift()![1]); e.c.frame(); e.c.press({ ...idle(e.c.me.yaw, e.c.me.pitch), ...press(i) }); }); };
  return { m, host, ends, step };
}

describe('online', () => {
  it('buttons survive the trip', () => {
    const c = { ...idle(2.5, -0.4), forward: 1, right: -0.5, fire: true, gear: true }, i = getInput(putInput({ seq: 9, heard: 4, fix: 2, view: 3.5, at: { x: 1.234, y: 0, z: -20 }, sum: 7, commands: [c, c] }))!;
    expect(i.commands[1]).toEqual(rounded(c)); expect(i.view).toBe(3.5); expect(i.at.x).toBeCloseTo(1.234, 3); expect(i.commands[0].yaw).toBeCloseTo(2.5, 3);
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
