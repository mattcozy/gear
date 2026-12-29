import { BLIP_TIME, canRemember, RadarMemory } from '../src/client/radar';
import { plain, readKit } from '../src/net/people';
import { readProfile } from '../src/client/profile';
import { bodyOf } from '../src/sim/gear2';
import { describe, expect, it } from 'vitest';
import { AUG, AUGMENTS, EQUIPMENT, PLACES, kitOf, type AugmentId, type EquipId } from '../src/sim/kit';
import { cold, machines, traceOf } from '../src/sim/augments';
import { eyeOf, idle, type Command, type Player } from '../src/sim/player';
import { Match, TDM, type GameEvent } from '../src/sim/match';
import { TICK } from '../src/sim/tuning';
import { AMX27, PISTOL, WEAPONS } from '../src/sim/weapons';
import { rng, strike } from './aug_help';
import { concerns, getSnap, putSnap, type Snap } from '../src/net/wire';
import { outfit } from '../src/sim/bot';
import type { Solid } from '../src/sim/solid';

const flat = (solids: Solid[] = []) => ({ id: 'flat', name: 'Flat', halfX: 40, halfZ: 40, solids, spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], targets: [], side: 'x' as const, home: 1 });
/** two people on bare ground: a at the middle looking north (-z), b wherever */
function duel(a: AugmentId[], b: AugmentId[] = [], solids: Solid[] = [], { at = [0, 0, -10], equip = 'frag' as EquipId, gun = AMX27, seed = 3 } = {}) {
  const m = new Match(flat(solids), rng(seed), { ...TDM, warmup: 0 }), p = m.add('a', 0, false, kitOf([gun, PISTOL], equip, a)), q = m.add('b', 1, false, kitOf([gun, PISTOL], equip, b)); Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, protection: 0 }); Object.assign(q, { x: at[0], y: at[1], z: at[2], yaw: Math.PI, pitch: 0, protection: 0 });
  const all: GameEvent[] = [], go = (seconds: number, ca: Partial<Command> = {}, cb: Partial<Command> = {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { m.step(new Map([[p.id, { ...idle(p.yaw, p.pitch), ...ca }], [q.id, { ...idle(q.yaw, q.pitch), ...cb }]])); all.push(...m.events); m.events = []; ca = { ...ca, crouch: false }; cb = { ...cb, crouch: false }; } };
  go(0.05); return { m, p, q, go, all, of: <T extends GameEvent['type']>(t: T) => all.filter((e) => e.type === t) as Extract<GameEvent, { type: T }>[] };
}
const face = (p: Player, x: number, y: number, z: number) => { const e = eyeOf(p); p.yaw = Math.atan2(-(x - e.x), -(z - e.z)); p.pitch = Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)); };

describe('Body', () => {
  it('Soft Landing: nobody hears you land, and a climb takes half the time', () => {
    const climb = (a: AugmentId[]) => { const d = duel(a, [], [{ x: 0, z: -7, w: 4, d: 12, h: 1.4, kind: 'crate' }], { at: [20, 0, 20] }); let n = 0; for (let i = 0; i < 120; i++) { d.go(TICK, { forward: 1, jump: i > 9 }); if (d.p.mantle) n++; } expect(d.p.y).toBeGreaterThan(1.3); return n; };
    const usual = climb([]), quick = climb(['tendons']); expect(quick).toBeLessThan(usual * 0.62);
    const drop = (a: AugmentId[]) => { const d = duel(a); Object.assign(d.p, { y: 6, grounded: false, vy: 0 }); d.go(1.5, { forward: 1 }); return d; }, loud = drop([]), quiet = drop(['tendons']), what = (d: typeof loud) => d.of('move').filter((e) => e.who === 0).map((e) => e.what);
    expect(what(loud)).toContain('hardland'); expect(what(quiet)).not.toContain('hardland'); expect(what(quiet)).not.toContain('land'); expect(quiet.p.health).toBe(100); expect(concerns({ type: 'move', who: 0, what: 'softland', speed: 0 }, 1)).toBe(false);
  });
  it('Soft Landing: a drop you cannot live through still kills', () => { const m = new Match({ ...flat(), ground: () => -30, fall: -12 }, rng(1), { ...TDM, warmup: 0 }), p = m.add('a', 0, false, kitOf(undefined, 'frag', ['tendons'])); Object.assign(p, { y: 0, grounded: false }); for (let i = 0; i < 200 && p.alive; i++) m.step(new Map()); expect(p.deaths).toBe(1); });
  it('Adrenaline: faster and healing sooner the first time only, then again next life', () => {
    const d = duel(['adrenal']), hurt = (n: number) => d.m.damage(d.p, d.q, n, false, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 10, 'AMX-27'); hurt(40); d.go(0.1); expect(d.p.rush).toBe(0); hurt(30); d.go(0.5, { forward: 1 }); expect(d.p.rush).toBeGreaterThan(3); expect(Math.hypot(d.p.vx, d.p.vz)).toBeCloseTo(4.5 * AMX27.moveScale * AUG.adrenal.speed, 0);
    expect(d.of('move').filter((e) => e.what === 'pump')).toHaveLength(1); d.go(2.2); expect(d.p.health).toBeGreaterThan(35); d.go(5); expect(d.p.rush).toBe(-1); expect(d.p.health).toBe(100); hurt(70); d.go(0.2); expect(d.p.rush).toBe(-1); hurt(70); expect(d.p.alive).toBe(false); d.go(2.5); expect(d.p.alive).toBe(true); expect(d.p.rush).toBe(0);
  });
  it('Blast Padding: blasts and fire are softer, a direct round and a knife still kill', () => {
    const boom = (a: AugmentId[], direct: boolean) => { const d = duel([], a); d.m.explode({ x: 0, y: 1, z: -9.4 }, d.p, undefined, direct ? d.q : undefined); return d.q.health; }; expect(boom([], false)).toBe(0); expect(boom(['mesh'], false)).toBeGreaterThan(3); expect(boom(['mesh'], true)).toBe(0);
    const burn = (a: AugmentId[]) => { const d = duel([], a); d.m.things.push({ id: 9, kind: 'thermite', who: d.p.id, x: 0, y: 0.05, z: -10, vx: 0, vy: 0, vz: 0, age: 0, stuck: 0, yaw: 0, pitch: 0, tick: 0 }); d.go(1); return 100 - d.q.health; }; expect(burn(['mesh'])).toBeCloseTo(burn([]) / 2, 0);
    const wear = (a: AugmentId[]) => { const d = duel(a); d.p.blind = d.p.slowed = 2; let n = 0; while (d.p.blind > 0 || d.p.slowed > 0) { d.go(TICK); n++; } return n; }; expect(wear(['mesh'])).toBeLessThanOrEqual(wear([]) / 2 + 1);
    const k = duel([], ['mesh'], [], { equip: 'tknife', at: [0, 0, -3] }); k.p.pitch = -0.02; k.go(0.3, { equip: true }); k.go(0.5); expect(k.q.alive).toBe(false);
  });
  it('Blast Padding: a burn that would finish you still does', () => { const d = duel([], ['mesh']); d.q.health = 3; d.m.things.push({ id: 9, kind: 'thermite', who: d.p.id, x: 0, y: 0.05, z: -10, vx: 0, vy: 0, vz: 0, age: 0, stuck: 0, yaw: 0, pitch: 0, tick: 0 }); d.go(1); expect(d.q.alive).toBe(false); });
  it('Cold Suit: machines lose you after a second and a half, and you heal sooner and faster', () => {
    const seen = (a: AugmentId[]) => { const d = duel([], a); strike(d.m, d.p, 'turncoat', 0, -2); d.go(1.9, {}, { crouch: true }); const s = d.m.strikes.list[0]; expect(cold(d.q)).toBe(a.length > 0); d.q.health = 1000; s.age = 9; d.go(4); return { hit: d.q.health < 1000, d }; }; expect(seen([]).hit).toBe(true); expect(seen(['hibernate']).hit).toBe(false);
    const d = duel(['hibernate']); d.p.health = 20; d.p.sinceHurt = 0; d.go(3.2, { crouch: true }); expect(d.p.health).toBeGreaterThan(90); d.go(0.1, { fire: true }); expect(cold(d.p)).toBe(false); d.go(2); expect(cold(d.p)).toBe(true); d.go(0.2, { forward: 1 }); expect(cold(d.p)).toBe(false);
  });
});

describe('Hands', () => {
  it('Quick Draw: the gun is up sooner after a sprint and a throw', () => {
    const wait = (a: AugmentId[]) => { const d = duel(a, [], [], { at: [30, 0, 30] }); d.go(0.5, { forward: 1, sprint: true }); let n = 0; while (!d.p.shotsFired && n < 60) { d.go(TICK, { fire: true }); n++; } return n; }, thrown = (a: AugmentId[]) => { const d = duel(a, [], [], { at: [30, 0, 30], equip: 'flash' }); d.go(0.3, { equip: true }); let n = 0; while (!d.p.shotsFired && n < 90) { d.go(TICK, { fire: true }); n++; } return n; };
    expect(wait(['draw'])).toBeLessThan(wait([])); expect(thrown(['draw'])).toBeLessThan(thrown([]) * 0.55);
  });
  const wall = (d: number, more: Partial<Solid> = {}): Solid[] => [{ x: 0, z: -5, w: 6, d, h: 3, kind: 'crate', ...more }];
  const shoot = (a: AugmentId[], solids: Solid[], gun = AMX27) => { const d = duel(a, [], solids, { gun }); face(d.p, 0, 1, -10); d.p.aim = 1; d.go(0.05, { fire: true, aim: true }); return { lost: 100 - d.q.health, d }; };
  it('Piercing Rounds: through something thin at half strength, with a mark on both sides', () => {
    expect(shoot([], wall(0.3)).lost).toBe(0); const { lost, d } = shoot(['loads'], wall(0.3)); expect(lost).toBeGreaterThan(5); expect(lost).toBeCloseTo(shoot([], []).lost / 2, 0); const marks = d.of('shot')[0].impacts; expect(marks[0].hit).toBe('world'); expect(marks.some((i) => i.hit === 'world' && i.to.z < -5.1 && i.normal.z < -0.9)).toBe(true); expect(marks.some((i) => i.hit === 'player')).toBe(true);
  });
  it('Piercing Rounds: never through thick walls, two walls, the edge or a floor', () => {
    expect(shoot(['loads'], wall(0.7)).lost).toBe(0); expect(shoot(['loads'], [...wall(0.2), { x: 0, z: -7, w: 6, d: 0.2, h: 3, kind: 'crate' }]).lost).toBe(0); expect(shoot(['loads'], [...wall(0.4), ...wall(0.4, { z: -5.3 })]).lost).toBe(0); expect(shoot(['loads'], wall(0.3, { w: 80 })).lost).toBe(0);
    const d = duel(['loads'], [], [{ x: 0, z: -6, w: 12, d: 8, b: 2.4, h: 2.7, kind: 'slab' }], { at: [0, 2.7, -4] }); face(d.p, 0, 3.6, -4); d.go(0.05, { fire: true }); expect(d.q.health).toBe(100);
  });
  it('Piercing Rounds: only a few pellets of a shotgun, and no launcher', () => { const { d } = shoot(['loads'], wall(0.3), WEAPONS['769']); expect(d.of('shot')[0].impacts.length).toBeLessThanOrEqual(WEAPONS['769'].pellets! + 6); expect(d.of('shot')[0].impacts.length).toBeGreaterThan(WEAPONS['769'].pellets!); });
  it('Grenade Deflector: bats one grenade back, then needs ten seconds', () => {
    const throwAt = (d: ReturnType<typeof duel>, age = 0, kind: EquipId = 'frag') => d.m.things.push({ id: 90, kind, who: d.q.id, x: 0, y: 1.6, z: -5, vx: 0, vy: 1, vz: 14, age, stuck: -1, yaw: 0, pitch: 0, tick: 0 });
    const d = duel(['reflex']); throwAt(d, 2.2); d.go(0.3); expect(d.of('swat')).toHaveLength(1); const t = d.m.things[0]; expect(t.who).toBe(d.p.id); expect(t.vz).toBeLessThan(0); expect(2.6 - t.age).toBeGreaterThan(0.3); d.go(1.2); expect(d.q.health).toBeLessThan(100); expect(d.p.health).toBe(100);
    d.m.things.length = 0; d.p.health = 100; throwAt(d); d.go(0.5); expect(d.of('swat')).toHaveLength(1); d.m.things.length = 0; d.go(10); throwAt(d); d.go(0.5); expect(d.of('swat')).toHaveLength(2);
    for (const kind of ['tknife', 'mine'] as EquipId[]) { const n = duel(['reflex']); throwAt(n, 0, kind); n.go(0.4); expect(n.of('swat')).toHaveLength(0); } const back = duel(['reflex']); back.p.yaw = Math.PI; throwAt(back); back.go(0.4); expect(back.of('swat')).toHaveLength(0);
  });
  it('Resupply: every second kill gives equipment back, never past your most, and dropped guns are the same for everyone', () => {
    const d = duel(['salvage'], [], [], { at: [30, 0, 30] }), kill = () => d.m.implants.died(d.q, d.p); d.p.gear = 0; kill(); expect(d.p.gear).toBe(0); kill(); expect(d.p.gear).toBe(1); d.go(TICK); expect(d.of('pickup').some((e) => e.what === 'kit')).toBe(true); for (let i = 0; i < 9; i++) kill(); expect(d.p.gear).toBe(1); d.p.gear = 0; kill(); expect(d.p.gear).toBe(1);
    const n = duel([], [], [], { at: [30, 0, 30] }); for (let i = 0; i < 4; i++) { n.p.gear = 0; n.m.implants.died(n.q, n.p); } expect(n.p.gear).toBe(0);
    for (const e of [d, n]) { e.p.spare[0] = 0; e.m.drops.push({ id: 50, x: 0, y: 0, z: 0, weapon: 'kar98', camo: 'issue', parts: [], age: 0 }); e.go(TICK); expect(e.p.spare[0]).toBe(AMX27.magazine); }
  });
});

describe('Head', () => {
  it('Trace: a near miss leaves the way back, a wide one does not, and it stays put', () => { const { p } = duel(['trace']), from = { x: 0, y: 1.6, z: -20 }, shot = (x: number) => [{ to: { x, y: 1.5, z: 20 }, normal: { x: 0, y: 1, z: 0 }, hit: 'world' as const, kind: 'ground' }]; const at = traceOf(p, from, shot(1))!; expect(Math.abs(at.z)).toBeLessThan(1); expect(at.x).toBeCloseTo(0.5, 1); expect(traceOf(p, from, shot(6))).toBeNull(); expect(traceOf(p, from, [{ ...shot(0)[0], to: { x: 0, y: 1.5, z: -8 } }])).toBeNull(); });
  it('Radar Decoy: one false place a burst, 9 to 15 m off, standing room only, and the same for everyone', () => {
    const d = duel(['echo'], [], [{ x: 12, z: 0, w: 10, d: 60, h: 3, kind: 'wall' }], { at: [0, 0, -30] }); d.go(0.6, { fire: true }); const [e, ...more] = d.of('decoy'); expect(more).toHaveLength(0); const far = Math.hypot(e.at.x, e.at.z); expect(far).toBeGreaterThan(8.9); expect(far).toBeLessThan(15.1); expect(d.m.space.blocked(e.at.x, e.at.y, e.at.z, 1.8)).toBe(false); expect(d.p.decoy).toEqual(e.at); d.go(1.5); d.go(0.1, { fire: true }); expect(d.of('decoy')).toHaveLength(2);
    const same = duel(['echo'], [], [{ x: 12, z: 0, w: 10, d: 60, h: 3, kind: 'wall' }], { at: [0, 0, -30] }); same.go(0.6, { fire: true }); expect(same.of('decoy')[0].at).toEqual(e.at);
  });
  it('Rear Sensor: tells the side of someone aiming from outside your view, and only then', () => {
    const feel = (x: number, z: number, aim = true, solids: Solid[] = []) => { const d = duel(['nape'], [], solids, { at: [x, 0, z] }); face(d.q, 0, 1.1, 0); if (!aim) d.q.yaw += 0.5; d.go(0.15); expect(d.of('nape')).toHaveLength(0); d.go(0.3); return d.of('nape').map((e) => e.side); };
    expect(feel(-15, 0)).toEqual([0]); expect(feel(15, 0)).toEqual([1]); expect(feel(0, 15)).toEqual([2]); expect(feel(0, -15)).toEqual([]); expect(feel(0, 15, false)).toEqual([]); expect(feel(0, 15, true, [{ x: 0, z: 6, w: 6, d: 1, h: 3, kind: 'wall' }])).toEqual([]); const e: GameEvent = { type: 'nape', who: 0, side: 1 }; expect(concerns(e, 0)).toBe(true); expect(concerns(e, 1)).toBe(false);
  });
  it('Radio Tap: once a body, and only your own kills', () => {
    const d = duel(['blackbox']); d.m.damage(d.q, d.p, 200, false, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: -10 }, 10, 'AMX-27'); d.go(0.5); expect(d.p.radio).toBe(0); d.p.z = -9.2; d.go(TICK * 2); expect(d.p.radio).toBeGreaterThan(2.9); d.go(3.2); expect(d.p.radio).toBe(0); expect(d.of('pickup').filter((e) => e.what === 'radio')).toHaveLength(1);
    const o = duel([], ['blackbox']); o.m.damage(o.q, o.p, 200, false, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: -10 }, 10, 'AMX-27'); o.p.z = -10; o.go(0.2); expect(o.p.radio).toBe(0);
  });
  it('Tech Scanner: sees through a Body Double, at the place it has walked to', () => { const d = duel(['machine']); const body = bodyOf(d.q); Object.assign(body, { x: 2, y: 0, z: -11 }); d.m.doubles.push({ id: 9, who: d.q.id, body, health: 1, age: 0, heading: 0, wait: 9, side: 0, bent: 0 }); const all = machines(d.m, d.p); expect(all).toHaveLength(1); expect(all[0]).toMatchObject({ x: 2, z: -11 }); });
  it('Tech Scanner: their machines within 30 m, never yours and never people', () => { const d = duel(['machine']), put = (who: number, z: number) => d.m.things.push({ id: 60 + d.m.things.length, kind: 'mine', who, x: 0, y: 0.05, z, vx: 0, vy: 0, vz: 0, age: 0, stuck: 2, yaw: 0, pitch: 0, tick: 0 }); put(1, -20); put(1, -34); put(0, -5); strike(d.m, d.q, 'gridlock', 3, -9); const all = machines(d.m, d.p); expect(all).toHaveLength(2); expect(machines(d.m, d.q)).toHaveLength(0); });
});

describe('Bots and online', () => {
  it('bots carry one of each, and the same match arms them the same', () => { const arm = (seed: number, s: 'easy' | 'normal') => { const r = rng(seed); return Array.from({ length: 8 }, () => outfit(kitOf(), s, r).augments); }; expect(arm(5, 'normal')).toEqual(arm(5, 'normal')); expect(arm(5, 'normal')).not.toEqual(arm(6, 'normal')); for (const a of [...arm(7, 'easy'), ...arm(8, 'normal')]) { expect(a).toHaveLength(3); expect(kitOf(undefined, 'frag', a).augments).toEqual(a); } });
  it('the new events survive the trip', () => { const events: Snap['events'] = [[1, 0, { type: 'decoy', who: 2, at: { x: 1, y: 0, z: -4 } }], [2, 0, { type: 'nape', who: 1, side: 2 }], [3, 0, { type: 'swat', who: 3, at: { x: 1, y: 1.5, z: 2 } }], [4, 0, { type: 'pickup', who: 1, what: 'radio' }], [5, 0, { type: 'move', who: 1, what: 'pump', speed: 2 }]]; const s = getSnap(putSnap({ tick: 1, seq: 1, health: 100, blind: 0, slowed: 0, streak: 0, earned: 0, bonus: 0, clock: 9, phase: 1, scores: [0, 0], poses: [], out: { mine: false, own: [0, 0], doubles: [], foams: [] }, moving: [], still: null, events }, null))!; expect(s.events.map((e) => e[2])).toEqual(events.map((e) => e[2])); });
});

describe('the three passive implants', () => {
  it('keeps normal crouch pace without Servo Legs and matches standing walk with it', () => {
    const pace = (augs: AugmentId[], crouch: boolean, sprint = false) => {
      const d = duel(augs); d.go(0.8, { forward: 1, crouch, sprint });
      expect(d.p.crouching).toBe(crouch); expect(d.p.sprinting).toBe(sprint); return Math.abs(d.p.vz);
    };
    expect(pace([], true)).toBeCloseTo(2.6); expect(pace(['servo'], true)).toBeCloseTo(pace([], false));
    expect(pace(['servo'], false, true)).toBeCloseTo(pace([], false, true));
  });
  it.each(EQUIPMENT.map(e => e.id))('predicts %s against a wall and floor, without touching live simulation', equip => {
    const wall: Solid = { kind: 'wall', x: 0, z: -4, w: 9, d: 0.5, h: 5 };
    const d = duel(['smartfuse'], [], [wall], { equip, at: [18, 0, 0] });
    d.go(equip === 'frag' ? 1.7 : 0.4, { equip: true }); expect(d.p.ready).toBeGreaterThan(0.12);
    const path = d.m.throwPath(d.p), end = path[path.length - 1]; expect(d.m.things).toHaveLength(0);
    expect(d.m.throwPath(d.p)).toEqual(path); expect(d.m.events).toHaveLength(0);
    for (let tick = 1; tick < 600; tick++) {
      d.go(TICK); const t = d.m.things[0], event = d.of(equip === 'frag' ? 'boom' : equip === 'flash' ? 'flash' : 'smoke')[0];
      const actual = event?.at ?? (t?.stuck >= 0 ? t : null);
      if (actual) { for (const axis of ['x','y','z'] as const) expect(end[axis]).toBeCloseTo(actual[axis], 5); return; }
      if (tick % 3 === 0) for (const axis of ['x','y','z'] as const) expect(path[tick / 3][axis]).toBeCloseTo(t[axis], 5);
    }
    throw new Error('Equipment never reached the predicted endpoint');
  });
  it('remembers only a copy of a displayed report and expires four seconds after the live dot', () => {
    const memory = new RadarMemory(), d = duel(['memory'], ['echo']); d.go(0.1, {}, { fire: true });
    const fake = d.q.decoy!; expect(fake).toBeTruthy(); memory.seen(d.q.id, fake.x, fake.z, 0);
    d.q.x += 8; const samples: number[][] = [];
    const draw = (now: number) => memory.draw(now, (b, alpha) => samples.push([b.x,b.z,alpha]));
    draw(1); expect(samples).toEqual([]); draw(BLIP_TIME); draw(BLIP_TIME + 3);
    expect(samples).toEqual([[fake.x, fake.z, 0.75], [fake.x, fake.z, expect.closeTo(0.1875)]]);
    draw(BLIP_TIME + 4); expect(memory.contacts.size).toBe(0);
  });
  it('blocks memory during enemy Blackout, piloting, death and after removing the implant', () => {
    const d = duel(['memory']); expect(canRemember(d.m, d.p)).toBe(true);
    strike(d.m, d.q, 'blackout', 0, 0); expect(canRemember(d.m, d.p)).toBe(false);
    d.m.strikes.list = []; d.p.steer = 2; expect(canRemember(d.m, d.p)).toBe(false);
    d.p.steer = 0; d.p.alive = false; expect(canRemember(d.m, d.p)).toBe(false);
    d.p.nextKit = kitOf(); d.m.respawn(d.p); expect(canRemember(d.m, d.p)).toBe(false);
  });
  it('fits seven choices per slot and carries the new loadout through a save, network kit and respawn', () => {
    for (const [group] of PLACES) expect(AUGMENTS.filter(a => a.group === group)).toHaveLength(7);
    const ids: AugmentId[] = ['servo','smartfuse','memory'];
    const saved = readProfile(JSON.parse(JSON.stringify({loadouts: [{augments: ids}]}))).loadouts[0];
    expect(saved.augments).toEqual(ids); const d = duel([]); d.p.nextKit = readKit(plain(kitOf(undefined,'flash',ids)));
    d.m.respawn(d.p); expect(d.p.kit.augments).toEqual(ids);
  });
});
