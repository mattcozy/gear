import { describe, expect, it } from 'vitest';
import { kitOf, type AugmentId, type GearId } from '../src/sim/kit';
import { eyeOf, idle, type Player } from '../src/sim/player';
import { FFA, GUN_LADDER, Match, TDM, type GameEvent, type Rules } from '../src/sim/match';
import { AMX27, PISTOL, RIPPER, SNPR67, WEAPONS, type Weapon } from '../src/sim/weapons';
import { HARD, PIERCE, fleshOf, keepOf, known, lookOf, passThrough, powerOf, stuffOf, type Stuff } from '../src/sim/pierce';
import { NetClient } from '../src/net/client';
import { getSnap, putSnap, type Snap } from '../src/net/wire';
import { Space, type Solid } from '../src/sim/solid';
import { MAPS } from '../src/sim/maps';
import { rng } from './aug_help';

const AR = AMX27, SNIPER = SNPR67, LMG = WEAPONS.ruin, SHOTGUN = WEAPONS['769'], FIFTY: Weapon = { ...SNIPER, id: 'hammer50', damage: 130 };
const flat = (solids: Solid[] = []) => ({ id: 'flat', name: 'Flat', halfX: 40, halfZ: 40, solids, spawns: [{ x: 30, y: 0, z: 30, yaw: 0 }], targets: [], side: 'x' as const, home: 1 });
/** a shooter in the middle looking down -z, and people standing in line in front of them */
function range(gun: Weapon, at: number[], solids: Solid[] = [], { augs = [] as AugmentId[], rules = {} as Partial<Rules>, teams = [] as number[], gear = 'boots' as GearId, aimY = 1.1, seed = 3 } = {}) {
  const m = new Match(flat(solids), rng(seed), { ...TDM, ...rules, warmup: 0 }), p = m.add('a', 0, false, kitOf([gun, PISTOL], 'frag', augs)), all: GameEvent[] = [];
  const foes = at.map((z, i) => { const q = m.add('f' + i, teams[i] ?? 1 + (rules.mode && rules.mode !== 'tdm' ? i : 0), false, kitOf(undefined, 'frag', [], gear)); return q; }), put = () => { Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0, protection: 0, aim: 1 }); foes.forEach((q, i) => Object.assign(q, { x: 0, y: 0, z: at[i], yaw: Math.PI, pitch: 0, protection: 0 })); };
  put(); const e = eyeOf(p); p.pitch = Math.atan2(aimY - e.y, Math.abs(at[0] ?? -10)); const level = () => { p.pitch = 0; p.y = aimY - (e.y - p.y); };
  const fire = () => { m.events = []; (m as unknown as { shoot(p: Player, a: boolean): void }).shoot(p, false); const got = m.events; all.push(...got); m.events = []; return got; }, of = <T extends GameEvent['type']>(t: T) => all.filter((x) => x.type === t) as Extract<GameEvent, { type: T }>[];
  return { m, p, foes, fire, of, put, level };
}
const wall = (d: number, kind: string, z = -5, more: Partial<Solid> = {}): Solid => ({ x: 0, z, w: 6, d, h: 3, kind, ...more });
/** health taken off somebody ten metres off behind these */
const lost = (gun: Weapon, solids: Solid[], augs: AugmentId[] = []) => { const s = range(gun, [-10], solids, { augs }); s.foes[0].health = 1000; s.fire(); return 1000 - s.foes[0].health; };
const KIND: Record<Exclude<Stuff, 'never'>, string> = { glass: 'glass', mesh: 'cage', cloth: 'curtain', leaf: 'hedge', plaster: 'iwall', wood: 'crate', timber: 'tree', sheet: 'locker', brick: 'mwall', concrete: 'jersey', heavy: 'agv' };

describe('bullets through things', () => {
  it('guns: sidearms and SMGs least, then pellets, rifles, machine guns, snipers, and the fifty most of all', () => {
    const order = [PISTOL, SHOTGUN, AR, LMG, SNIPER, FIFTY].map((w) => powerOf(w)); expect([...order].sort((a, b) => a - b)).toEqual(order); expect(powerOf(RIPPER)).toBe(powerOf(PISTOL)); expect(powerOf({ ...AR, pierce: 9 })).toBe(9); for (const w of Object.values(WEAPONS)) expect(powerOf(w) > 0).toBe(!w.blast);
  });
  it('each kind of thing: a hand’s width of it, the harder the less comes out', () => {
    const got = (Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => [HARD[k], lost(SNIPER, [wall(0.15, KIND[k])])] as const).sort((a, b) => a[0] - b[0]); for (let i = 1; i < got.length; i++) { if (got[i][0] > got[i - 1][0]) expect(got[i][1]).toBeLessThan(got[i - 1][1]); } expect(got[0][1]).toBeLessThan(100); expect(got[got.length - 1][1]).toBeGreaterThan(10);
    // what each gun makes of an ordinary wall of each
    const t = (gun: Weapon, d: number, kind: string) => lost(gun, [wall(d, kind)]) > 0; expect(t(PISTOL, 0.15, 'iwall')).toBe(true); expect(t(RIPPER, 0.05, 'glass')).toBe(true); expect(t(RIPPER, 0.3, 'mwall')).toBe(false); expect(t(AR, 0.3, 'iwall')).toBe(true); expect(t(AR, 0.3, 'mwall')).toBe(false); expect(t(LMG, 0.3, 'mwall')).toBe(true); expect(t(LMG, 0.3, 'jersey')).toBe(false); expect(t(SNIPER, 0.3, 'jersey')).toBe(true); expect(t(SNIPER, 0.45, 'jersey')).toBe(false); expect(t(FIFTY, 0.45, 'jersey')).toBe(true); expect(t(FIFTY, 0.7, 'jersey')).toBe(false); expect(t(SHOTGUN, 0.1, 'locker')).toBe(true);
  });
  it('costs more the deeper it is, and nothing is free', () => { const d = [0.02, 0.1, 0.2, 0.3, 0.4].map((t) => lost(AR, [wall(t, 'crate')])), open = lost(AR, []); expect(d[0]).toBeLessThan(open * 0.95); for (let i = 1; i < d.length; i++) expect(d[i]).toBeLessThan(d[i - 1]); expect(keepOf(0, 1, false)).toBeLessThan(1); expect(keepOf(0.99, 1, false)).toBe(0); });
  it('never further than the limit, however soft it is, and never through a full container', () => { expect(lost(FIFTY, [wall(1.2, 'curtain')])).toBeGreaterThan(0); expect(lost(FIFTY, [wall(PIERCE.deep + 0.1, 'curtain')], ['loads'])).toBe(0); expect(lost(FIFTY, [wall(2.44, 'box')], ['loads'])).toBe(0); });
  it('two walls in a row, three for a sniper, and one for pellets', () => {
    const thin = (n: number) => Array.from({ length: n }, (_, i) => wall(0.03, 'curtain', -2 - i)); expect(lost(AR, thin(2))).toBeGreaterThan(0); expect(lost(AR, thin(3))).toBe(0); expect(lost(SNIPER, thin(3))).toBeGreaterThan(0); expect(lost(SNIPER, thin(4))).toBe(0); expect(lost(SHOTGUN, thin(1))).toBeGreaterThan(0); expect(lost(SHOTGUN, thin(2))).toBe(0);
  });
  it('a wall with something standing against it costs both', () => { const both = lost(SNIPER, [wall(0.2, 'iwall', -5), wall(0.4, 'locker', -5.3)]), one = lost(SNIPER, [wall(0.2, 'iwall', -5)]); expect(both).toBeGreaterThan(0); expect(both).toBeLessThan(one * 0.85); expect(lost(SNIPER, [wall(0.2, 'iwall', -5), wall(0.4, 'ceiling', -5.3)])).toBe(0); });
  it('never through floors, roofs, the ground or the edge of the map', () => {
    for (const kind of ['deck', 'ceiling', 'slab', 'foam', 'stair']) expect(lost(FIFTY, [wall(0.1, kind)], ['loads'])).toBe(0);
    expect(lost(FIFTY, [wall(0.1, 'iwall', -5, { w: 80 })], ['loads'])).toBe(0);
    // straight up through something flat, whatever it says it is made of
    const sp = new Space([{ x: 0, z: 0, w: 1.2, d: 1.2, b: 2, h: 2.1, kind: 'crate' }]), o = { x: 0, y: 1, z: 0 }, d = { x: 0, y: 1, z: 0 }; expect(passThrough(sp, flat(), sp.ray(o, d), o, d, 9)).toBe(null);
    const down = range(FIFTY, [], [], { augs: ['loads'] }); down.p.pitch = -1; expect(down.fire().find((e) => e.type === 'shot')).toMatchObject({ impacts: [{ hit: 'world', kind: 'ground' }] });
  });
  it('Piercing Rounds beat a plain bullet with every gun and every wall they both get through', () => { let n = 0; for (const gun of [PISTOL, RIPPER, SHOTGUN, AR, LMG, SNIPER]) for (const kind of Object.values(KIND)) for (const d of [0.05, 0.2, 0.4]) { const a = lost(gun, [wall(d, kind)]), b = lost(gun, [wall(d, kind)], ['loads']); expect(b).toBeGreaterThanOrEqual(a); if (b > 0) { expect(b).toBeGreaterThan(a); n++; } } expect(n).toBeGreaterThan(60); });
  it('every kind on every map is in the table, and every wall has a look', () => { for (const m of MAPS) for (const s of m.solids) if (!s.soft) { expect(known(s.kind, m.id), m.id + ':' + s.kind).toBe(true); expect(lookOf(s, m.id)).toBeTruthy(); expect(HARD[stuffOf(s, m.id)]).toBeGreaterThan(0); } expect(stuffOf({ kind: 'new', w: 0.1, d: 3 })).toBe('sheet'); expect(stuffOf({ kind: 'new', w: 1, d: 1 })).toBe('heavy'); });
  it('no map lets one gun shoot from its first spawns into the other side’s', () => {
    for (const m of MAPS) { const sp = new Space(m.solids, m.ground), a = m.spawns.slice(0, m.home), b = m.spawns.slice(m.home, m.home * 2); for (const p of a) for (const q of b) { const o = { x: p.x, y: p.y + 1.6, z: p.z }, v = { x: q.x - p.x, y: q.y + 1.1 - o.y, z: q.z - p.z }, l = Math.hypot(v.x, v.y, v.z), d = { x: v.x / l, y: v.y / l, z: v.z / l }; let at = o, gone = 0, power = powerOf(AR), n = 0; for (;;) { const h = sp.ray(at, d, l - gone); if (h.t >= l - gone - 1e-3) break; const out = n++ < PIERCE.walls ? passThrough(sp, m, h, at, d, power) : null; if (!out || !keepOf(out.cost, power, false)) { n = -1; break; } power -= out.cost; gone += out.t; at = out.at; } expect(n, `${m.id} ${p.x},${p.z} to ${q.x},${q.z}`).toBe(-1); } }
  });
});

describe('bullets through people', () => {
  it('a sniper hits everyone in line: the second as hard as the first, a little less from the third on', () => {
    const s = range(SNIPER, [-8, -10, -12, -14]); s.level(); for (const q of s.foes) q.health = 1000; s.fire(); const [a, b, c, d] = s.foes.map((q) => 1000 - q.health); expect(a).toBeGreaterThanOrEqual(100); expect(b).toBeCloseTo(a, 5); expect(c).toBeCloseTo(a * 0.85, 5); expect(d).toBeLessThan(c); expect(s.p.shotsHit).toBe(1);
  });
  it('two kills: both counted, paid and in the feed, with one Collateral', () => {
    const s = range(SNIPER, [-8, -10]); s.level(); s.fire(); const k = s.of('kill'); expect(k.map((e) => e.who)).toEqual(s.foes.map((q) => q.id)); expect(s.p).toMatchObject({ kills: 2, streak: 2, shotsHit: 1 }); expect(s.m.scores[0]).toBe(2); expect(k[0].medals).not.toContain('collateral'); expect(k[1].medals).toContain('collateral'); expect(k.flatMap((e) => e.medals)).not.toContain('through'); expect(s.of('hit').map((e) => e.how)).toEqual([0, 2]);
  });
  it('three kills: still one Collateral', () => { const s = range({ ...SNIPER, damage: 200 }, [-8, -10, -12]); s.level(); s.fire(); expect(s.p.kills).toBe(3); expect(s.m.sheet(s.p).medals).toMatchObject({ collateral: 1, room: 1 }); });
  it('each of them has their own head or body', () => { const s = range({ ...SNIPER, damage: 200 }, [-8, -10]); s.level(); s.foes[1].crouching = true; s.foes[1].height = 1.25; s.fire(); expect(s.of('hit').map((e) => e.head)).toEqual([false, true]); expect(s.p.headshots).toBe(1); });
  it('through a wall into two people, and through one into a wall and another', () => {
    const a = range(SNIPER, [-8, -10], [wall(0.15, 'iwall')]); a.level(); for (const q of a.foes) q.health = 40; a.fire(); const k = a.of('kill'); expect(k).toHaveLength(2); expect(k[0].medals).toContain('through'); expect(k[1].medals).toEqual(expect.arrayContaining(['through', 'collateral'])); expect(a.of('hit').map((e) => e.how)).toEqual([1, 3]);
    const b = range(SNIPER, [-3, -10], [wall(0.15, 'iwall')]); b.level(); for (const q of b.foes) q.health = 40; b.fire(); expect(b.of('kill').map((e) => e.medals.includes('through'))).toEqual([false, true]);
  });
  it('strong rifles and machine guns go through one, much weaker. The rest stop', () => {
    const hit = (g: Weapon) => { const s = range(g, [-4, -5, -6]); s.level(); for (const q of s.foes) q.health = 1000; s.fire(); return s.foes.map((q) => 1000 - q.health); }; for (const g of [AR, LMG]) { const [a, b, c] = hit(g); expect(b).toBeGreaterThan(0); expect(b).toBeLessThan(a * 0.5); expect(c).toBe(0); } for (const g of [RIPPER, PISTOL, WEAPONS.m4, { ...SHOTGUN, hipSpread: 0, aimSpread: 0 }]) expect(hit(g)[1]).toBe(0); expect(fleshOf(SNIPER, 2)).toBe(0.85);
  });
  it('teammates in the way are never hit and never stop it', () => { const s = range(SNIPER, [-4, -8], [], { teams: [0, 1] }); s.level(); s.fire(); expect(s.foes[0].health).toBe(100); expect(s.foes[1].alive).toBe(false); });
  it('a Riot Sleeve stops it, and so do foam, a screen and spawn protection keeps its owner whole', () => {
    const s = range(SNIPER, [-6, -8]); s.level(); s.foes[0].guard = 400; s.fire(); expect(s.foes.map((q) => q.health)).toEqual([100, 100]); expect(s.foes[0].guard).toBeLessThan(400);
    const f = range(SNIPER, [-8], [], { augs: ['loads'] }); f.level(); f.m.space.put({ x: 0, z: -4, w: 3, d: 0.6, h: 2.1, kind: 'foam' }); f.fire(); expect(f.foes[0].health).toBe(100);
    const d = range(SNIPER, [-9]); d.level(); const body = { ...d.foes[0], x: 0, z: -5 }; d.m.doubles.push({ body, health: 1, who: d.foes[0].id, id: 9 } as never); d.fire(); expect(d.foes[0].health).toBe(100);
    const k = range(SNIPER, [-6, -8]); k.level(); k.foes[0].protection = 1; k.fire(); expect(k.foes[0].health).toBe(100); expect(k.foes[1].alive).toBe(false); expect(k.of('kill')[0].medals).not.toContain('collateral');
  });
  it('a shell that kills two is no Collateral: each pellet is its own bullet', () => { const s = range({ ...SHOTGUN, hipSpread: 0.09, aimSpread: 0.09 }, [-4, -4]); s.level(); s.foes[1].x = 0.5; for (const q of s.foes) q.health = 1; s.fire(); expect(s.p.kills).toBe(2); expect(s.of('kill').flatMap((e) => e.medals)).not.toContain('collateral'); });
  it('Gun Ladder, and everyone for themselves', () => {
    const l = range(AR, [-5, -6], [], { rules: GUN_LADDER }); for (const q of [l.p, ...l.foes]) l.m.ladder!.put(q, 0); l.m.ladder!.put(l.p, 13); l.put(); l.level(); expect(l.p.weapon.category).toBe('Sniper'); l.fire(); expect(l.p.kills).toBe(2); expect(l.m.ladder!.step(l.p)).toBe(15);
    const f = range(SNIPER, [-5, -6], [], { rules: { ...FFA, limit: 2 } }); f.level(); f.fire(); expect(f.m.scores[0]).toBe(2); f.m.step(new Map([[f.p.id, idle(0, 0)]])); expect(f.m.phase).toBe('over'); expect(f.m.winner).toBe(0);
  });
});

describe('what everyone else is sent', () => {
  it('a shot keeps its far sides and what it was made of, and never grows past its limit', () => {
    const s = range({ ...SHOTGUN, pellets: 10 }, [-12], [wall(0.1, 'locker', -3, { w: 30 })]), { impacts, ...rest } = s.fire().find((e) => e.type === 'shot') as Extract<GameEvent, { type: 'shot' }>; expect(impacts.length).toBeGreaterThan(10); expect(impacts.length).toBeLessThanOrEqual(10 + PIERCE.marks);
    const three = range(SNIPER, [-7, -9, -11], [wall(0.1, 'iwall', -2), wall(0.1, 'glass', -3), wall(0.1, 'hedge', -4)]); three.level(); const shot = three.fire().find((e) => e.type === 'shot') as Extract<GameEvent, { type: 'shot' }>; expect(shot.impacts.length).toBeLessThanOrEqual(1 + PIERCE.marks); expect(shot.impacts.filter((i) => i.out).length).toBe(3);
    const snap = { tick: 1, seq: 1, health: 100, blind: 0, slowed: 0, drag: 0, streak: 0, earned: 0, bonus: 0, clock: 1, phase: 1, scores: [0, 0], poses: [], out: { mine: false, own: [0, 0], doubles: [], foams: [] }, moving: [], still: null, events: [[1, 0, shot], [2, 0, { type: 'hit', by: 0, head: true, kill: true, target: false, distance: 8, how: 3 }], [3, 0, { type: 'kill', who: 1, by: 0, head: false, weapon: 'AMX 27', dir: { x: 0, y: 0, z: -1 }, at: { x: 0, y: 1, z: 0 }, distance: 8, points: 250, medals: ['collateral', 'through'] }]] } as unknown as Snap;
    const back = getSnap(putSnap(snap, null))!, e = back.events[0][2] as typeof shot; expect(e.impacts.map((i) => [i.hit, i.kind, !!i.out])).toEqual(shot.impacts.map((i) => [i.hit, i.kind, !!i.out])); expect(back.events[1][2]).toMatchObject({ how: 3 }); expect(back.events[2][2]).toMatchObject({ medals: ['collateral', 'through'] }); expect(rest.type).toBe('shot');
  });
  it('a guest who hits two in line is shown both, once each', () => {
    const people = [0, 1, 2].map((id) => ({ id, name: 'p' + id, team: +(id > 0), bot: false, kit: kitOf([SNIPER, PISTOL]) })), c = new NetClient(flat(), { ...TDM, warmup: 0 }, people, 0, () => {}), at = (q: Player, z: number) => Object.assign(q, { x: 0, y: 0, z, alive: true, height: 1.78 }); at(c.me, 0); at(c.match.get(1)!, -9); at(c.match.get(2)!, -6);
    const from = { x: 0, y: 1.1, z: 0 }, mark = (z: number) => ({ to: { x: 0, y: 1.1, z }, normal: { x: 0, y: 1, z: 0 }, hit: 'player' as const, kind: '' }), e = { type: 'shot' as const, who: 0, from, impacts: [mark(-5.7), mark(-8.7)] }; c.me.aim = 1; Object.assign(c.me, { vx: 0, vz: 0, bloom: 0 });
    const inner = c as unknown as { honest(e: unknown): void; shown: Map<number, number> }; inner.honest(e); expect([...inner.shown]).toEqual([[2, 1], [1, 1]]);
  });
  it('the same match twice is the same to the last bit', () => { const go = () => { const s = range(SHOTGUN, [-6, -8], [wall(0.1, 'iwall', -3)], { seed: 11 }); for (let i = 0; i < 12; i++) s.fire(); return JSON.stringify([s.of('shot'), s.foes.map((q) => q.health)]); }; expect(go()).toBe(go()); });
});
