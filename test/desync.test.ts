import { describe, expect, it } from 'vitest';
import { WAYS, watch } from '../tools/net/desync';
import { Eyes, HostClock, Pace } from '../src/net/pace';
import { makePlayer } from '../src/sim/player';
import { kitOf } from '../src/sim/kit';
import { TICK } from '../src/sim/tuning';

const way = (s: string) => WAYS.find((w) => w.name.includes(s))!, body = () => makePlayer(0, 'a', 0, false, kitOf());
describe('what online play looks like', () => {
  it('a host whose page stalls never leaves a guest late, pulled back or seeing people leap', () => {
    const { guest, host } = watch(way('host stalls'), 4); expect(guest['pulls/min >5cm']).toBeLessThan(2); expect(guest['trigger to result ms p50/p95'][0]).toBeLessThan(180); expect(guest['trigger to result ms p50/p95'][1]).toBeLessThan(400);
    expect(guest['leap cm p50/p95'][1]).toBeLessThan(110); expect(guest['behind host cm p50/p95'][1]).toBeLessThan(150); expect(host['leap cm p50/p95'][1]).toBeLessThan(110);
  }, 60000);
  it('lost packets don’t freeze people or make them leap', () => { const { guest } = watch(way('3% lost'), 4); expect(guest['enemy frozen %']).toBeLessThan(0.8); expect(guest['enemy jumps/min']).toBeLessThan(3); expect(guest['pulls/min >5cm']).toBeLessThan(2); }, 60000);
  it('a hit you are shown at once is a hit, unless they were already down', () => { let seen = 0, bad = 0; for (const n of ['40 ms', '90 ms, 20', 'host 25']) for (const deal of [5, 6]) /* two deals of guns and GEAR: one alone swings from 0 to 4% by luck */ for (const g of watch(way(n), 4, deal).raw) { seen += g.s.sawHit; bad += g.s.noCount; } expect(seen).toBeGreaterThan(200); expect(bad / seen).toBeLessThan(0.04); }, 60000);
});
describe('your own screen', () => {
  const walk = (e: Eyes, p: ReturnType<typeof body>) => { e.remember(p); p.x += 0.08; };
  it('a correction is never seen as a jump, whichever moment it comes', () => { for (const f of [0, 0.3, 0.9]) { const e = new Eyes(), p = body(); e.reset(p); walk(e, p); const was = e.at(p, f); p.x -= 0.4; p.z += 0.2; e.shift({ x: -0.4, y: 0, z: 0.2 }); const now = e.at(p, f); expect(now.x).toBeCloseTo(was.x, 6); expect(now.z).toBeCloseTo(was.z, 6); let last = now.x; for (let i = 0; i < 60; i++) { e.remember(p); e.ease(TICK); const x = e.at(p, f).x; expect(Math.abs(x - last)).toBeLessThan(0.09); last = x; } expect(last).toBeCloseTo(p.x, 2); } });
  it('a stair lifts you smoothly and never dips first', () => { for (const dy of [0.25, -0.25]) { const e = new Eyes(), p = body(); e.reset(p); const y0 = p.y; e.remember(p); p.y += dy; e.stair(dy); let last = 0; for (let i = 0; i < 40; i++) { const up = ((e.at(p, (i % 5) / 5).y - y0) / dy); expect(up).toBeGreaterThanOrEqual(last - 1e-9); expect(up - last).toBeLessThan(0.25); last = up; e.ease(1 / 144); } } });
  it('a slow screen plays at full speed', () => { for (const fps of [10, 20, 30, 50, 90, 120, 144]) { const c = new Pace(); let n = 0; for (let i = 0; i < fps * 4; i++) { c.add(1 / fps); while (c.due()) n++; } expect(Math.abs(n - 240)).toBeLessThan(3); } });
  it('after standing still the host hears what was pressed before it catches up, once', () => { let n = 0; const wait: (() => void)[] = [], c = new HostClock(() => n++, (f) => wait.push(f)); for (let t = 0; t <= 100; t += 4) c.run(t); expect(wait.length).toBe(0); const was = n; c.run(400); c.run(404); expect(n).toBe(was); expect(wait.length).toBe(1); wait[0](); expect(n - was).toBeGreaterThan(17); c.run(2000); wait[1](); expect(n - was).toBeLessThan(50); });
});
