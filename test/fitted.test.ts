import { beforeAll, describe, expect, it } from 'vitest';
import { join } from '../src/client/progress';
import { PART_KILLS, blank as blankSave, partAt } from '../src/sim/levels';
import { Bot, NORMAL, outfit } from '../src/sim/bot';
import { DOCKYARD } from '../src/sim/dockyard';
import type { GameMap } from '../src/sim/dockyard';
import { BOT_PARTS, PX, kitOf } from '../src/sim/kit';
import { Match, TDM } from '../src/sim/match';
import { Nav } from '../src/sim/nav';
import { PACKED, PARTS, SLOTS, cleanParts, packParts, partsFor, unpackParts, withParts, type PartId } from '../src/sim/parts';
import { aimFovOf, idle, type Command, type Player } from '../src/sim/player';
import { getSnap, putSnap } from '../src/net/wire';
import { Space } from '../src/sim/solid';
import { TICK } from '../src/sim/tuning';
import { BUCKER, PISTOL, PRIMARIES, SECONDARIES, WEAPONS, withCamo, type Weapon } from '../src/sim/weapons';
import { READY, gunOf, kit, profile, readProfile, saveProfile } from '../src/client/profile';

const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, RULES = { ...TDM, warmup: 0, limit: 1e6, seconds: 1e6 };
/** a bare field with, if asked, one wall across it that far in front of you */
const field = (wall?: number): GameMap => ({ ...DOCKYARD, halfX: 80, halfZ: 80, ground: undefined, targets: [], spawns: [{ x: 0, y: 0, z: 0, yaw: 0 }], solids: wall === undefined ? [] : [{ x: 0, y: 5, z: -wall - 0.5, w: 60, h: 10, d: 1, kind: 'crate' }] }) as unknown as GameMap;
const alone = (gun: Weapon, wall?: number, second: Weapon = PISTOL) => { const m = new Match(field(wall), rng(3), RULES), p = m.add('a', 0, false, kitOf([gun, second])); Object.assign(p, { x: 0, y: 0, z: 0, protection: 0 }); m.events = []; return { m, p }; };
const go = (m: Match, p: Player, seconds: number, c: Partial<Command> = {}, each: (i: number) => void = () => {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) { m.step(new Map([[p.id, { ...idle(0, 0), ...c }]])); if (c.crouch) c = { ...c, crouch: false }; each(i); } };
const fit = (id: string, ...parts: PartId[]) => withParts(WEAPONS[id], parts);

describe('Liquid Lens', () => {
  const wide = (f: number) => Math.tan((f * Math.PI) / 360);
  it('zooms in over 0.7 seconds of holding your aim, to 2.2 times', () => {
    const { m, p } = alone(fit('m4', 'lens')); go(m, p, p.weapon.aimTime - 0.05, { aim: true }); expect(p.zoom).toBe(0); expect(aimFovOf(p)).toBeCloseTo(p.weapon.aimFov); go(m, p, 0.4, { aim: true }); expect(p.zoom).toBeGreaterThan(0.3); expect(p.zoom).toBeLessThan(0.7);
    go(m, p, 0.5, { aim: true }); expect(p.zoom).toBe(1); expect(wide(p.weapon.aimFov) / wide(aimFovOf(p))).toBeCloseTo(2.2, 5);
  });
  it('lets go as soon as you lower it, and when you are hit hard but not by a scratch', () => {
    const { m, p } = alone(fit('m4', 'lens')), foe = m.add('b', 1, false); foe.x = 40; const hurt = (n: number) => { p.protection = 0; p.health = 100; m.damage(p, foe, n, false, { x: 0, y: 0, z: 1 }, p, 5, 'M4'); };
    go(m, p, 1.5, { aim: true }); go(m, p, TICK); expect(p.zoom).toBeLessThan(1); go(m, p, 0.2); expect(p.zoom).toBe(0);
    go(m, p, 1.5, { aim: true }); hurt(PX.lens.hard - 1); go(m, p, 0.1, { aim: true }); expect(p.zoom).toBe(1); hurt(PX.lens.hard); go(m, p, 0.1, { aim: true }); expect(p.zoom).toBeLessThan(0.6); go(m, p, 1, { aim: true }); expect(p.zoom).toBe(1);
  });
  it('spans either side of a sniper\'s own scope, and leaves other guns alone', () => {
    const { m, p } = alone(fit('snpr67', 'lens')), own = WEAPONS.snpr67.aimFov; expect(aimFovOf(p)).toBeGreaterThan(own); go(m, p, 2, { aim: true }); expect(aimFovOf(p)).toBeLessThan(own); expect(p.weapon.scope).toBe(true);
    const q = alone(WEAPONS.snpr67); go(q.m, q.p, 2, { aim: true }); expect(aimFovOf(q.p)).toBe(own); expect(q.p.zoom).toBe(0);
  });
});

describe('Magnetic Feed', () => {
  it('waits 1.5 seconds, then moves one spare round every 0.45', () => {
    const { m, p } = alone(fit('m4', 'feed')); p.ammo = 10; const at: number[] = []; let was = p.ammo; go(m, p, 3, {}, (i) => { if (p.ammo > was) { at.push((i + 1) * TICK); expect(p.fed).toBe(0); was = p.ammo; } });
    expect(at[0]).toBeCloseTo(1.5, 1); expect(at).toHaveLength(4); expect((at[3] - at[0]) / 3).toBeCloseTo(0.45, 1); expect(p.ammo + p.spare[0]).toBe(100);
  });
  it('starts its wait again when you fire or reload, and stops at a full gun or an empty pocket', () => {
    const { m, p } = alone(fit('m4', 'feed')); p.ammo = 10; go(m, p, 1.3); go(m, p, TICK, { fire: true }); expect(p.ammo).toBe(9); go(m, p, 1.4); expect(p.ammo).toBe(9); go(m, p, 0.2); expect(p.ammo).toBe(10);
    go(m, p, TICK, { reload: true }); expect(p.reload).toBeGreaterThan(0); go(m, p, 1.5); expect(p.ammo).toBe(10); go(m, p, 2); expect(p.ammo).toBe(30); const s = p.spare[0]; go(m, p, 3); expect([p.ammo, p.spare[0]]).toEqual([30, s]); p.ammo = 5; p.spare[0] = 2; go(m, p, 4); expect([p.ammo, p.spare[0]]).toEqual([7, 0]);
  });
  it('fills the gun on your back too, and only guns that have it', () => {
    const { m, p } = alone(fit('m4', 'feed')); p.ammo = 10; go(m, p, TICK, { swap: true }); expect(p.weapon.id).toBe('pistol'); p.ammo = 3; go(m, p, 3); expect(p.mags[0]).toBeGreaterThan(12); expect(p.ammo).toBe(3); const n = p.mags[0]; go(m, p, TICK, { swap: true }); expect(p.ammo).toBeGreaterThanOrEqual(n);
  });
});

describe('Servo Bipod', () => {
  const climb = (g: Weapon, c: Partial<Command>) => { const { m, p } = alone(g); go(m, p, 0.6, c); go(m, p, TICK, { ...c, crouch: false, fire: true }); return { up: p.kickUp, p, m }; };
  it('takes the kick down to 0.45 once you have crouched and kept still', () => { const a = climb(WEAPONS.ruin, { crouch: true }), b = climb(fit('ruin', 'bipod'), { crouch: true }); expect(b.p.bipod).toBe(1); expect(b.up / a.up).toBeCloseTo(0.45, 5); });
  it('needs 0.35 seconds, and does nothing standing or moving', () => {
    const { m, p } = alone(fit('ruin', 'bipod')); go(m, p, 0.3, { crouch: true }); expect(p.bipod).toBeGreaterThan(0.5); expect(p.bipod).toBeLessThan(1); go(m, p, 0.1); expect(p.bipod).toBe(1); go(m, p, 0.15, { forward: 1 }); expect(p.bipod).toBe(0);
    const bare = climb(WEAPONS.ruin, {}).up; expect(climb(fit('ruin', 'bipod'), {}).up).toBeCloseTo(bare, 8);
  });
});

describe('Airburst Fuse', () => {
  const shot = (wall: number | undefined, look: Partial<Command>, gun = fit('bucker', 'airburst')) => { const { m, p } = alone(gun, wall); let boom: { x: number; y: number; z: number } | null = null, at = -1, bounces = 0; go(m, p, 0.5, look); go(m, p, 3, {}, () => {}); m.events = []; Object.assign(p, { ammo: 6, protection: 1e9 }); go(m, p, TICK, { ...look, fire: true }); for (let i = 0; i < 200; i++) { for (const e of m.events) { if (e.type === 'boom' && !boom) { boom = e.at; at = i; } if (e.type === 'bounce') bounces++; } m.events = []; m.step(new Map([[p.id, { ...idle(0, 0), ...look }]])); } return { boom: boom!, at, bounces, left: m.rounds.length }; };
  it('goes off where the crosshair was, at any distance', () => { for (const wall of [8, 14, 24]) { const { boom, bounces } = shot(wall, { pitch: 0.05 }); expect(-boom.z).toBeGreaterThan(wall - 0.6); expect(-boom.z).toBeLessThan(wall + 0.1); expect(Math.abs(boom.y - (1.6 + wall * Math.tan(0.05)))).toBeLessThan(0.5); expect(bounces).toBe(0); } });
  it('goes off in the air, beside someone who has moved on', () => {
    const { m, p } = alone(fit('bucker', 'airburst')), foe = m.add('b', 1, false); Object.assign(foe, { x: 0, y: 0, z: -15, protection: 0 }); const eye = Math.atan2(1.2 - 1.6, 15); go(m, p, 0.2, { pitch: eye }); go(m, p, TICK, { pitch: eye, fire: true }); expect(m.rounds[0].air).toBeTruthy(); expect(m.rounds[0].fuse).toBeLessThan(1.2); foe.x = 30; let boom: any = null; for (let i = 0; i < 120 && !boom; i++) { m.events = []; m.step(new Map()); boom = m.events.find((e) => e.type === 'boom'); }
    expect(Math.hypot(boom.at.x, boom.at.z + 15)).toBeLessThan(1.2); expect(boom.at.y).toBeGreaterThan(0.7);
  });
  it('never goes off within 4 metres of the gun on contact: it drops, and waits out the plain fuse', () => { const { boom, at, bounces } = shot(2, {}); expect(-boom.z).toBeLessThan(2.1); expect(at * TICK).toBeGreaterThan(1.4); expect(bounces).toBe(1); });
  it('has a plain fuse for the sky, and always ends', () => { const { boom, at, left } = shot(undefined, { pitch: 1 }); expect(boom).toBeTruthy(); expect(at * TICK).toBeCloseTo(1.5, 1); expect(left).toBe(0); });
  it('leaves the plain launcher bouncing', () => { expect(shot(8, { pitch: 0.05 }, BUCKER).bounces).toBeGreaterThan(0); });
});

describe('fitted guns in a match', () => {
  it('a silencer keeps you off the radar', () => { for (const [g, on] of [[WEAPONS.m4, true], [fit('m4', 'silencer'), false], [WEAPONS.ripper, false]] as const) { const { m, p } = alone(g); const t = p.pinged; go(m, p, 0.1, { fire: false }); go(m, p, TICK, { fire: true }); expect(p.ammo).toBeLessThan(g.magazine); expect(p.pinged !== t, g.id).toBe(on); } });
  it('spares always fill an extended mag, and dropped ammo tops up to the same', () => {
    for (const w of [...PRIMARIES, ...SECONDARIES]) { const g = withParts(w, ['mag']); expect(g.reserve).toBeGreaterThanOrEqual(g.parts ? g.magazine : 0); expect(g.reserve).toBeGreaterThanOrEqual(w.reserve); }
    const { m, p } = alone(fit('m4', 'mag')); expect(p.ammo).toBe(44); p.spare = [0, 0]; for (let i = 0; i < 5; i++) { m.drops.push({ id: 90 + i, x: 0, y: 0, z: 0, weapon: 'm4', camo: 'red', parts: [], age: 0 }); go(m, p, TICK); } expect(p.spare[0]).toBe(90);
  });
  it('kills score for the gun, and what falls carries its attachments', () => { const g = withParts(withCamo(WEAPONS.m4, 'gold'), ['dot', 'mag']), { m, p } = alone(g), foe = m.add('b', 1, false, kitOf([g, PISTOL])); foe.protection = 0; m.damage(foe, p, 200, false, { x: 0, y: 0, z: 1 }, foe, 5, p.weapon.name); expect(p.kills).toBe(1); expect(m.drops[0]).toMatchObject({ weapon: 'm4', camo: 'gold', parts: ['dot', 'mag'] }); });
  it('a new camo keeps the attachments, and never leaks onto the bare gun', () => { const g = withCamo(fit('m4', 'mag'), 'red'); expect(g.parts).toEqual(['mag']); expect(withCamo(WEAPONS.m4, 'red').parts).toBeUndefined(); expect(withCamo(WEAPONS.m4, 'red').magazine).toBe(30); });
  it('every mix fits in two bytes and comes back the same', () => { for (const w of [...PRIMARIES, ...SECONDARIES]) { const all = SLOTS.map(([s]) => [null, ...partsFor(w).filter((p) => p.slot === s)]); for (const a of all[0]) for (const b of all[1]) for (const c of all[2]) for (const d of all[3]) { const ids = cleanParts(w, [a, b, c, d].map((p) => p?.id)), n = packParts(ids); expect(n).toBeLessThan(PACKED); expect(cleanParts(w, unpackParts(n))).toEqual(ids); } } for (const x of [null, 'x', -1, 1.5, NaN, 1e9]) expect(Array.isArray(unpackParts(x))).toBe(true); });
});

describe('the four newer ones', () => {
  const climb = (g: Weapon, c: Partial<Command>) => { const { m, p } = alone(g); go(m, p, 0.6, c); go(m, p, TICK, { ...c, fire: true }); return { up: p.kickUp }; };
  it('each is a trade: better at one thing, worse at another', () => {
    const m = WEAPONS.m4, h = fit('m4', 'holo'), b = fit('m4', 'brake'), q = fit('m4', 'quick'), g = fit('m4', 'grip'); expect(h.aimFov).toBeLessThan(m.aimFov); expect(h.aimTime).toBeGreaterThan(fit('m4', 'dot').aimTime);
    expect(climb(b, {}).up).toBeLessThan(climb(m, {}).up * 0.85); expect(b.silenced).toBe(false); expect(q.reload / m.reload).toBeCloseTo(0.76); expect(q.reloadEmpty! / m.reloadEmpty!).toBeCloseTo(0.76); expect(q.magazine).toBeLessThan(m.magazine); expect(g.aimTime).toBeLessThan(m.aimTime); expect(g.hipSpread).toBeGreaterThan(m.hipSpread);
  });
  it('an angled grip has you ready sooner after a sprint', () => { const wait = (w: Weapon) => { const { m, p } = alone(w); go(m, p, 0.6, { forward: 1, sprint: true }); expect(p.sprinting).toBe(true); let n = 0; do { go(m, p, TICK, {}); n++; } while (p.sprintOut > 0 && n < 90); return n; }; expect(wait(fit('m4', 'grip'))).toBeLessThan(wait(WEAPONS.m4)); });
  it('what falls keeps every attachment on the way to a friend', () => { const w = WEAPONS.m4, ids = cleanParts(w, ['holo', 'brake', 'grip']), who = packParts(ids); expect(who).toBeGreaterThan(255); expect(unpackParts(who)).toEqual(ids);
    const item = { id: 7, kind: 'ammo', who, x: 1, y: 0, z: -4, a: 1, b: 2 }, frag = { ...item, id: 8, kind: 'frag', who: 3 }, got = getSnap(putSnap({ tick: 1, seq: 1, health: 1, blind: 0, slowed: 0, drag: 0, streak: 0, earned: 0, bonus: 0, clock: 1, phase: 1, scores: [0], poses: [], out: { mine: false, own: [0, 0], doubles: [], foams: [] }, moving: [], still: [item, frag], events: [] }, null) as never)!; expect(got.still).toEqual([item, frag]); });
  it('everyone keeps what they had earned: the older ones come first, at the same kills as before', () => { const old = ['dot', 'lens', 'silencer', 'barrel', 'choke', 'mag', 'gyro', 'feed', 'laser', 'bipod', 'airburst', 'dual'], was = [5, 12, 20, 32, 48, 70, 100]; for (const w of [...PRIMARIES, ...SECONDARIES]) { const all = partsFor(w), n = all.filter((p) => old.includes(p.id)).length; all.forEach((p, i) => { expect(old.includes(p.id)).toBe(i < n); expect(partAt(w.id, p.id)).toBe(i < n ? was[i] : PART_KILLS[i]); }); expect(all.length).toBeLessThanOrEqual(PART_KILLS.length); } });
});

describe('bots and attachments', () => {
  it('bring some now and then, never what they can\'t use', () => { for (const S of ['easy', 'normal'] as const) { const r = rng(9); let n = 0; for (let i = 0; i < 600; i++) { const w = PRIMARIES[i % PRIMARIES.length], g = outfit(kitOf([w, PISTOL]), S, r).guns[0]; if (g.parts) n++; for (const p of g.parts ?? []) expect(BOT_PARTS[S].knows).toContain(p); expect(!!g.scope).toBe(!!w.scope); } expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(330); } });
  it('the same match comes out the same every time, down to the attachments', () => {
    const nav = new Nav(new Space(DOCKYARD.solids), DOCKYARD.spawns.slice(0, 1)), play = () => { const r = rng(21), m = new Match(DOCKYARD, r, RULES), bots = Array.from({ length: 8 }, (_, i) => new Bot(m.add('b' + i, i % 2, true, outfit(kitOf([PRIMARIES[i], PISTOL]), 'normal', m.random)), m, nav, NORMAL, r)); for (let i = 0; i < 60 * 15; i++) { m.step(new Map(bots.map((b) => [b.me.id, b.command()]))); m.events = []; } return JSON.stringify([m.scores, m.players.map((p) => [p.x, p.z, p.ammo, p.spare, p.kills, p.weapon.parts])]); };
    const a = play(); expect(play()).toBe(a); expect(a).toMatch(/dot|mag|gyro|feed|laser|barrel|silencer|choke|holo|brake|quick|grip/);
  }, 30000);
});

describe('saved loadouts', () => {
  // attachments are earned with kills: this player has plenty
  beforeAll(() => join({ ...blankSave(), by: { 'dev-0001': { p: 0, g: Object.fromEntries([...PRIMARIES, ...SECONDARIES].map((w) => [w.id, 500])) } } }));
  const old = { name: 'Matt', loadouts: [{ name: 'One', primary: 'm4', secondary: 'pistol', camo1: 'gold', equipment: 'mine', augments: ['carbon', null, null], gear: 'stim', streaks: ['signal', 'care', 'hound'] }], active: 0, record: { kills: 7 } };
  it('an old save loads untouched, with nothing attached', () => { const p = readProfile(structuredClone(old)), { streaks, ...rest } = old.loadouts[0]; expect(p.loadouts[0]).toMatchObject({ ...rest, parts1: [], parts2: [] }); expect(p.loadouts[0]).not.toHaveProperty('streaks'); expect(streaks).toHaveLength(3); /* killstreaks left loadouts: everyone starts again from the usual three */ expect(p.streaks).toEqual(['signal', 'hellfall', 'overwatch']); expect(readProfile({ streaks: ['rats', 'hound', 'gunner'] }).streaks).toEqual(['signal', 'rats', 'hound']); expect(p.record.kills).toBe(7); expect(gunOf(p.loadouts[0], 'primary')).toBe(withCamo(WEAPONS.m4, 'gold')); });
  it('attachments are saved for each gun and cleaned on the way in', () => { const s: any = structuredClone(old); Object.assign(s.loadouts[0], { parts1: ['mag', 'dot', 'lens', 'choke', 7], parts2: ['laser'] }); const l = readProfile(s).loadouts[0]; expect(l.parts1).toEqual(['dot', 'mag']); const g = gunOf(l, 'primary'); expect(g).toMatchObject({ camo: 'gold', parts: ['dot', 'mag'], magazine: 44 }); expect(kit(l).guns[1].parts).toEqual(['laser']); expect(readProfile(JSON.parse(JSON.stringify({ loadouts: [l] }))).loadouts[0]).toEqual(l); expect(gunOf(l, 'primary')).toBe(g); });
  it('another gun drops what doesn\'t fit it', () => { const l = profile.loadouts[0]; Object.assign(l, { primary: 'm4', parts1: ['dot', 'silencer', 'feed'] }); saveProfile(); expect(l.parts1).toHaveLength(3); l.primary = 'ripper'; expect(gunOf(l, 'primary').parts).toEqual(['dot', 'feed']); saveProfile(); expect(l.parts1).toEqual(['dot', 'feed']); });
  it('the ready-made ones only carry what fits', () => { for (const l of READY) { expect(l.parts1.length).toBeGreaterThan(1); expect(cleanParts(WEAPONS[l.primary], l.parts1)).toHaveLength(l.parts1.length); expect(cleanParts(WEAPONS[l.secondary], l.parts2)).toHaveLength(l.parts2.length); } expect(PARTS).toHaveLength(16); });
});
