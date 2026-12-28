// Teflon Knees: one spot, the same every time, and a roll that ends exactly on it with the gun ready.
import { describe, expect, it } from 'vitest';
import { TICK, MOVE } from '../src/sim/tuning';
import { idle, type Command } from '../src/sim/player';
import { GX, gearOf, kitOf } from '../src/sim/kit';
import { AMX27, PISTOL } from '../src/sim/weapons';
import { MAPS } from '../src/sim/maps';
import type { GameMap } from '../src/sim/dockyard';
import { wrap, type Solid } from '../src/sim/solid';
import { Match, PRACTICE, TDM } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { coversOf, wayTo } from '../src/sim/cover';
import { NetHost } from '../src/net/host';
import { NetClient } from '../src/net/client';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, K = GX.knees, rules = { ...PRACTICE, mode: 'tdm' as const, limit: 999, seconds: 9999 };
const flat = (solids: Solid[] = []): GameMap => ({ id: 't', name: 't', halfX: 60, halfZ: 60, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x', home: 1 }), KIT = () => kitOf([AMX27, PISTOL], 'frag', [], 'knees');
const make = (map: GameMap) => { const m = new Match(map, rng(7), rules), a = m.add('a', 0, false, KIT()), log: string[] = []; Object.assign(a, { protection: 0, active: 15, triggerHeld: false, fireHeld: false }); return { m, a, log }; }; type S = ReturnType<typeof make>;
const step = (s: S, c: Partial<Command> = {}) => { s.a.active = Math.max(s.a.active, 5); s.m.step(new Map([[s.a.id, { ...idle(s.a.yaw, 0), ...c }]])); for (const e of s.m.events) s.log.push(e.type === 'move' ? e.what : e.type); s.m.events = []; };
const put = (s: S, x: number, y: number, z: number, yaw: number) => { s.m.respawn(s.a); Object.assign(s.a, { x, y, z, yaw, active: 15, power: 0, protection: 0, triggerHeld: false, fireHeld: false, jumpHeld: false }); s.log.length = 0; step(s); step(s); };
const inSight = (s: S, c: { x: number; y: number; z: number; yaw: number }) => [-0.4, 0, 0.4].some((o) => s.m.space.clear({ x: s.a.x, y: s.a.y + MOVE.eye, z: s.a.z }, { x: c.x + Math.cos(c.yaw) * o, y: c.y + 0.4, z: c.z - Math.sin(c.yaw) * o }));
const LOW: Solid = { x: 0, z: -6, w: 3, d: 0.6, h: 1.2, kind: 'barrier' }, TALL: Solid = { x: 0, z: -6, w: 3, d: 0.6, h: 3, kind: 'wall' };

describe('Teflon Knees', () => {
  it('low cover: rolls to the mark, crouched, stopped, and standing up gives a shot', () => {
    const s = make(flat([LOW])); put(s, 0.4, 0, 0, 0); const at = { ...s.m.markOf(s.a)! }; expect(at.low).toBe(true); step(s, { crouch: true }); expect(s.log).toContain('roll'); let n = 1; while (s.a.roll > 0 && n++ < 90) step(s); expect(n * TICK).toBeLessThan(0.75);
    expect(s.a.x).toBe(at.x); expect(s.a.z).toBe(at.z); expect(s.a.crouching).toBe(true); expect(s.a.vx).toBe(0); expect(s.m.markOf(s.a)).toBeNull(); expect(s.m.space.ray({ x: s.a.x, y: MOVE.crouchHeight - 0.3, z: s.a.z }, { x: 0, y: 0, z: -1 }).t).toBeLessThan(1);
    step(s, { crouch: true }); expect(s.a.crouching).toBe(false); expect(s.log.filter((e) => e === 'roll')).toHaveLength(1); expect(s.m.space.ray({ x: s.a.x, y: MOVE.eye, z: s.a.z }, { x: 0, y: 0, z: -1 }).t).toBeGreaterThan(20);
  });
  it('tall cover: at the end of the wall, on your feet, one step from a shot', () => {
    const s = make(flat([TALL])); put(s, 0.3, 0, 0, 0); const at = s.m.markOf(s.a)!; expect(at.low).toBe(false); expect(Math.abs(at.x)).toBeCloseTo(1.5 - K.inset, 2); step(s, { crouch: true }); while (s.a.roll > 0) step(s); expect(s.a.crouching).toBe(false); expect(s.a.height).toBe(MOVE.height);
    const side = Math.sign(at.x); for (let i = 0; i < 20; i++) step(s, { right: side }); expect(s.m.space.ray({ x: s.a.x, y: MOVE.eye, z: s.a.z }, { x: 0, y: 0, z: -1 }).t).toBeGreaterThan(20);
  });
  it('enemies make no difference to the spot', () => {
    const s = make(flat([LOW, { ...TALL, x: 6 }, { ...TALL, x: -5, z: -4 }])); put(s, 0.4, 0, 0, 0); const at = s.a.mark, b = s.m.add('b', 1, false); for (const [x, z] of [[0, -12], [-8, -8], [5, 6], [0, 3]]) { Object.assign(b, { x, z }); s.a.mark = 0; step(s); expect(s.a.mark).toBe(at); }
  });
  it('nothing in reach: no mark, and slide is the slide everyone has', () => {
    const run = (gear: 'knees' | 'boots') => { const m = new Match(flat([]), rng(7), rules), a = m.add('a', 0, false, kitOf([AMX27, PISTOL], 'frag', [], gear)); a.active = 15; const path: number[] = []; for (let i = 0; i < 120; i++) { m.step(new Map([[a.id, { ...idle(), forward: 1, sprint: true, crouch: i === 40 }]])); path.push(a.x, a.z, a.eye, a.height); } expect(a.mark).toBe(0); expect(m.events.some((e) => e.type === 'move' && e.what === 'slide')).toBe(true); return path; }; expect(run('knees')).toEqual(run('boots'));
  });
  it('the view is yours all the way, the trigger works as you land, and a tap made on the way is kept', () => {
    const s = make(flat([LOW])); put(s, 0.4, 0, 0, 0); step(s, { crouch: true }); let yaw = 0; while (s.a.roll > 0) { yaw += 0.01; step(s, { yaw, fire: true }); expect(s.a.yaw).toBeCloseTo(yaw, 6); } const shot = s.a.shotsFired; step(s, { yaw, fire: true }); step(s, { yaw, fire: true }); expect(Math.max(shot, s.a.shotsFired)).toBeGreaterThan(0);
    const t = make(flat([LOW])); put(t, 0.4, 0, 0, 0); step(t, { crouch: true }); step(t, { fire: true }); while (t.a.roll > 0) step(t); step(t); expect(t.a.shotsFired).toBe(1);
    const a = make(flat([LOW])); put(a, 0.4, 0, 0, 0); step(a, { crouch: true }); while (a.a.roll > 0) step(a, { aim: true }); expect(a.a.aim).toBeGreaterThan(0);
  });
  it('sets off at the speed you had, never jumps, and eases to a stop, even with the run held', () => {
    const s = make(flat([{ ...LOW, z: -11 }])); put(s, 0, 0, 0, 0); for (let i = 0; i < 25; i++) step(s, { forward: 1, sprint: true }); const RUN = { forward: 1, sprint: true }; let v = Math.hypot(s.a.vx, s.a.vz); step(s, { ...RUN, crouch: true }); const eye: number[] = []; let last = 0;
    while (s.a.roll > 0) { step(s, RUN); const w = Math.hypot(s.a.vx, s.a.vz); expect(Math.abs(w - v)).toBeLessThan(2.2); if (s.a.roll > 0) last = w; v = w; eye.push(s.a.eye); } expect(last).toBeLessThan(2); expect(Math.min(...eye)).toBeLessThan(0.9); for (let i = 1; i < eye.length; i++) expect(Math.abs(eye[i] - eye[i - 1])).toBeLessThan(0.2);
    const x = s.a.x, z = s.a.z; for (let i = 0; i < 30; i++) step(s, RUN); expect(Math.hypot(s.a.x - x, s.a.z - z)).toBe(0); expect(s.a.crouching).toBe(true); step(s, { right: 1 }); step(s, { right: 1 }); expect(s.a.x).toBeGreaterThan(x);
  });
  it('a wall of foam put up on the way stops you short of it, and never inside it', () => {
    const s = make(flat([LOW])); put(s, 0.4, 0, 0, 0); step(s, { crouch: true }); for (let i = 0; i < 4; i++) step(s); s.m.space.put({ x: 0, z: -3.5, w: 6, d: 0.5, h: 2, kind: 'foam' }); while (s.a.roll > 0) step(s); expect(s.a.z).toBeGreaterThan(-3.3); expect(s.m.space.blocked(s.a.x, s.a.y, s.a.z, s.a.height)).toBe(false); step(s); expect(s.a.roll).toBe(0);
  });
  it('time running out half way does not leave you short', () => { const s = make(flat([LOW])); put(s, 0.4, 0, 0, 0); const at = s.m.markOf(s.a)!; s.a.active = 0.2; for (let i = 0; i < 70; i++) { s.m.step(new Map([[s.a.id, { ...idle(), crouch: i === 0 }]])); } expect(s.a.z).toBe(at.z); expect(s.a.active).toBe(0); expect(s.a.mark).toBe(0); });

  const report: string[] = [];
  it.each(MAPS.map((m) => [m.id, m] as const))('%s: from 200 places, looking 8 ways', (id, map) => {
    const s = make(map), R = rng(11), space = s.m.space, nav = new Nav(space, map.spawns.slice(0, 1)), all = coversOf(map); let n = 0, got = 0, open = 0, openGot = 0, walks = 0, changed = 0, lost = 0, worst = 0, slowest = 0;
    for (const c of all) expect(space.blocked(c.x, c.y, c.z, c.low ? MOVE.crouchHeight : MOVE.height), `${id} ${c.x} ${c.z}`).toBe(false);
    for (let k = 0; k < 200; k++) {
      const q = nav.nodes[Math.floor(R() * nav.nodes.length)], y = space.floor(q.x, q.y, q.z); for (let i = 0; i < 8; i++) {
        const yaw = wrap((i * Math.PI) / 4); put(s, q.x, y, q.z, yaw); const mark = s.a.mark, at = s.m.markOf(s.a); if (at) expect(inSight(s, at)).toBe(true); const far = space.ray({ x: q.x, y: y + 0.9, z: q.z }, { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }).t > 3; n++; if (far) open++; if (!at) continue; got++; if (far) openGot++;
        // same input, same spot
        s.a.mark = 0; step(s); expect(s.a.mark).toBe(mark);
        const x0 = s.a.x, z0 = s.a.z;
        // a metre's walk in any direction, swaying ten degrees. It may only change when the way is shut, it goes out of sight behind something, or you end up next to it
        const dir = (k + i) % 4; walks++; for (let t = 0; t < 40 && Math.hypot(s.a.x - x0, s.a.z - z0) < 1; t++) { step(s, { yaw: yaw + Math.sin(t / 5) * 0.175, forward: dir === 0 ? 1 : dir === 1 ? -1 : 0, right: dir === 2 ? 1 : dir === 3 ? -1 : 0 }); if (s.a.mark !== mark) { if (s.a.grounded && Math.abs(s.a.y - y) < 0.1 && wayTo(space, s.a, all[mark - 1]) !== null && inSight(s, all[mark - 1])) changed++; else lost++; break; } }
        // the roll
        put(s, q.x, y, q.z, yaw); expect(s.a.mark).toBe(mark); step(s, { yaw, crouch: true }); expect(s.a.roll).toBeGreaterThan(0); let t = 0; while (s.a.roll > 0 && t++ < 120) { step(s, { yaw }); if (space.blocked(s.a.x, s.a.y, s.a.z, s.a.height, MOVE.step, MOVE.radius - 0.02)) throw new Error(`${id}: inside something at ${s.a.x} ${s.a.y} ${s.a.z} h ${s.a.height} left ${s.a.roll}, from ${q.x} ${y} ${q.z} to ${JSON.stringify(at)}: ${JSON.stringify(space.solids.filter((b) => s.a.y < b.h - MOVE.step && s.a.y + s.a.height > b.bottom && Math.hypot(b.x - s.a.x, b.z - s.a.z) < 1.5))}`); }
        worst = Math.max(worst, Math.hypot(s.a.x - at.x, s.a.y - at.y, s.a.z - at.z)); expect(s.a.crouching).toBe(at.low); const shots = s.a.shotsFired; let w = 0; while (s.a.shotsFired === shots && w++ < 30) step(s, { yaw, fire: true }); slowest = Math.max(slowest, w * TICK); expect(Math.hypot(s.a.x - at.x, s.a.z - at.z)).toBeLessThan(0.01);
      }
    }
    report.push(`${id.padEnd(9)} spots ${all.length}, offered ${((100 * got) / n).toFixed(0)}%, ${((100 * openGot) / open).toFixed(0)}% when not facing a wall within 3 m; changed on a walk ${changed} of ${walks} (way shut or out of sight: ${lost}); worst landing ${worst.toFixed(4)} m; first shot ${slowest.toFixed(3)} s`); console.log(report[report.length - 1]);
    expect(worst).toBeLessThan(0.15); expect(slowest).toBeLessThanOrEqual(0.1); expect(changed / walks).toBeLessThan(0.005); expect(openGot / open).toBeGreaterThan(0.55);
  });
});

describe('Teflon Knees online', () => {
  it('host and guest agree on the spot and on where you end up, 120 ms apart', () => {
    let rolls = 0, fixes = 0, same = 0, all = 0; for (const map of MAPS) {
      const R = rng(21), RULES = { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 }, m = new Match(map, R, RULES), host = new NetHost(m), people = [0, 1].map((id) => ({ id, name: 'p' + id, team: id, bot: false, kit: KIT() })), lag = 7; for (const q of people) m.add(q.name, q.team, false, q.kit); let t = 0;
      const ends = people.map(({ id }) => { const p = m.get(id)!, up: [number, Uint8Array][] = [], down: [number, Uint8Array][] = [], c = new NetClient(map, RULES, people, id, (a) => { if (R() > 0.02) up.push([t + lag, a]); }); host.join(p, (a) => { if (R() > 0.02) down.push([t + lag, a]); }); return { p, c, up, down }; }), [e, foe] = ends;
      const tick = (c: Partial<Command>) => { t++; for (const s of ends) while (s.up[0]?.[0] <= t) host.receive(s.p, s.up.shift()![1]); host.step(new Map()); ends.forEach((s, i) => { while (s.down[0]?.[0] <= t) s.c.receive(s.down.shift()![1]); s.c.frame(); s.c.press({ ...idle(s.c.me.yaw, s.c.me.pitch), ...(i ? { forward: 1, yaw: t / 40 } : c) }); }); };
      for (let i = 0; i < 60; i++) tick({}); tick({ gear: true }); for (let i = 0; i < 90; i++) tick({}); expect(e.c.me.active).toBeGreaterThan(10); const was = host.stats(e.p)!.fixes; let saw = 0;
      const home = { yaw: e.c.me.yaw }; for (let k = 0; k < 6; k++) {
        for (let i = 0; i < 45 && !e.c.match.markOf(e.c.me); i++) tick({ yaw: home.yaw += 0.08, forward: 1 }); const to = e.c.match.markOf(e.c.me); if (!to) continue; const at = { ...to }; tick({ yaw: home.yaw, crouch: true }); expect(e.c.me.roll).toBeGreaterThan(0); rolls++;
        for (let i = 0; i < 90; i++) { tick({ yaw: home.yaw }); const q = foe.c.match.get(e.p.id)!; if (q.roll > 0) saw++; } all++; if (Math.hypot(e.c.me.x - at.x, e.c.me.z - at.z) < 0.01 && Math.hypot(e.p.x - at.x, e.p.z - at.z) < 0.01) same++; expect(e.p.mark).toBe(e.c.me.mark); home.yaw += 2;
      }
      fixes += host.stats(e.p)!.fixes - was; if (all) expect(saw).toBeGreaterThan(10);
    }
    console.log(`online: ${rolls} rolls, both ends on the mark ${same}, put right ${fixes} times`); expect(rolls).toBeGreaterThan(30); expect(same).toBe(all); expect(fixes).toBeLessThan(rolls * 0.1);
  });
  it('the words say what it does', () => { expect(gearOf('knees').about).toMatch(/marks/); });
});
