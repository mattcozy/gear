// One player's side of an online match. You move at once on your own device; everyone else is drawn a moment in the past, where their packets say they were.
import { Match, type GameEvent, type MatchFacts, type Rules, type Thing } from '../sim/match';
import type { GameMap } from '../sim/maps';
import { wrap } from '../sim/solid';
import { eyeOf, has, jolt, makePlayer, stepParts, type Command, type Player } from '../sim/player';
import { WEAPONS } from '../sim/weapons';
import { GX, AUG, PX, gearOf, type EquipId, type Kit } from '../sim/kit';
import { bodyOf, standFoams } from '../sim/gear2';
import { settled } from '../sim/augments';
import { STAGES, WHYS, type Lockout } from '../sim/lockout';
import { MOVE } from '../sim/tuning';
import { PILOTED, STRIKE_KINDS, type Strike } from '../sim/streaks';
import { cleanParts, unpackParts } from '../sim/parts';
import { GUNS, LOOK, NET, PAINTS, PHASES, gearIn, getSnap, putInput, rounded, sumOf, type Item, type LockNow, type Out, type Pose, type Screen } from './wire';

/** someone in the match. `n` counts their loadouts */
export interface Person { id: number; name: string; team: number; bot: boolean; kit: Kit; n?: number }
const F = Object.fromEntries(LOOK.map((k, i) => [k, 1 << i])) as Record<(typeof LOOK)[number], number>;
/** the only things your own device may announce by itself. Harm, scores and explosions come from the host */
const OWN = new Set<GameEvent['type']>(['move', 'shot', 'toss', 'round', 'pulse']);
const STRIKES = new Set<string>(STRIKE_KINDS);
interface Shot { tick: number; poses: Map<number, Pose>; moving: Map<number, Item>; doubles: Map<number, Screen> }

const nearest = (L: Lockout, p: Player) => { const [a, b] = L.sites.map((s) => Math.hypot(s.x - p.x, s.z - p.z)); return a <= b ? 0 : 1; };

export class NetClient {
  readonly match: Match; readonly me: Player;
  private seq = 0; private waiting: { seq: number; c: Command }[] = []; private snaps: Shot[] = []; private late: number[] = []; private delay = -1; private heard = 0; private ran = 0; private fix = 0; private had = new Set<number>(); private ticks = 0;
  private kits = new Map<string, Kit>(); private worn = new Map<number, number>(); private queue: { tick: number; e: GameEvent }[] = []; private seen = new Map<number, { first: number; stuck: number }>(); private still: Item[] = [];
  /** the host's tick on your screen */
  view = 0;
  /** what is left of the last correction, blended away over a tenth of a second */
  slip = { x: 0, y: 0, z: 0 };
  /** true while there is nothing newer to draw */
  starved = false; onFix: (jump: number, life: boolean) => void = () => {};
  /** `now` is this device's clock in ticks. Without one, every frame() is one tick. `every` is how many ticks each of your packets covers */
  constructor(map: GameMap, rules: Rules, people: Person[], me: number, private send: (a: Uint8Array) => void, readonly options: { now?: () => number; every?: () => number } = {}) {
    this.match = new Match(map, Math.random, rules); this.match.echo = true; this.people(people); this.me = this.match.get(me)!;
  }
  private get every() { return this.options.every?.() ?? NET.every; }
  private get now() { return this.options.now?.() ?? this.ticks; }

  /** who is in the match. Call it again whenever someone comes, goes or takes over from a bot */
  people(list: Person[]) {
    const m = this.match; for (const p of [...m.players]) if (!list.some((q) => q.id === p.id)) m.remove(p);
    for (const q of list) { let p = m.get(q.id); if (!p) { while (m.scores.length <= q.team) m.scores.push(0); p = makePlayer(q.id, q.name, q.team, q.bot, q.kit); m.players.push(p); this.worn.set(q.id, q.n ?? 1); } p.name = q.name; p.bot = q.bot; p.team = q.team; this.kit(q.id, q.n ?? 1, q.kit); }
  }
  /** Another device runs the match from now on. Forget where the old one was in it; keep the players, their numbers and the map */
  moved(list: Person[]) { const m = this.match; Object.assign(this, { waiting: [], snaps: [], late: [], delay: -1, heard: 0, ran: 0, fix: 0, had: new Set(), queue: [], seen: new Map(), still: [], view: 0, slip: { x: 0, y: 0, z: 0 }, starved: false, kits: new Map(), worn: new Map() }); m.things = []; m.rounds = []; m.drops = []; m.cans = []; m.doubles = []; m.foams = []; m.strikes.list = []; this.me.alive = false; this.me.respawn = 0; this.me.steer = 0; this.people(list); }
  /** nothing has been heard from this host yet */
  get fresh() { return this.heard === 0; }
  /** Alive and pressing buttons, but the host has run none of them, or has sent no picture, for this many seconds. More than a few means this seat needs plugging in again */
  get ignored() { return this.match.phase === 'over' ? 0 : (this.seq - this.ranAt) / 60; } private ranAt = 0; private ranWas = -1;
  /** give a new seat time to answer */ again() { this.ranAt = this.seq; }
  /** a loadout that someone will wear from now on */
  kit(id: number, n: number, k: Kit) { this.kits.set(id + ':' + n, k); }
  private wear(p: Player, n: number) { if (this.worn.get(p.id) === n) return true; const k = this.kits.get(p.id + ':' + n); if (!k) return false; this.worn.set(p.id, n); p.kit = k; p.carry = k.guns; p.mags = k.guns.map((w) => w.magazine); p.rested = k.guns.map(() => 0); p.weapon = k.guns[p.slot] ?? k.guns[0]; return true; }

  /** start a tick: move everyone else to where they are drawn now. `behind` is how many ticks late this one is being run. Returns what you should see and hear. */
  frame(behind = 0): GameEvent[] { this.ticks++; this.look(this.now - behind); const out = this.queue.filter((q) => q.tick <= this.view + 0.5).map((q) => q.e); if (out.length) this.queue = this.queue.filter((q) => q.tick > this.view + 0.5); out.forEach((e) => { this.note(e); if (e.type === 'shot') this.aimed(e); }); return out; }
  /** where a shot came from and which way each surface faces are left out of the packet: your own copy of the map knows */
  private aimed(e: Extract<GameEvent, { type: 'shot' }>) { const p = this.match.get(e.who), from = (e.from = p ? eyeOf(p) : { ...(e.impacts[0]?.to ?? { x: 0, y: 0, z: 0 }) }); e.impacts.forEach((i, n) => { if (i.hit !== 'world' || n > 3) return; const x = i.to.x - from.x, y = i.to.y - from.y, z = i.to.z - from.z, l = Math.hypot(x, y, z); if (l < 0.01) return; const r = this.match.space.ray(from, { x: x / l, y: y / l, z: z / l }, l + 0.5); if (r.t < l + 0.5) i.normal = r.normal; else i.normal = { x: -x / l, y: -y / l, z: -z / l }; }); }
  /** press the buttons for one tick. Returns what you should hear and see at once. */
  press(raw: Command): GameEvent[] {
    const c = rounded(raw), m = this.match, me = this.me; this.seq++; if (this.ran !== this.ranWas) { this.ranWas = this.ran; this.ranAt = this.seq; } this.waiting.push({ seq: this.seq, c }); if (this.waiting.length > 120) this.waiting.shift();
    m.time = this.view / 60; const things = m.things, rounds = m.rounds; if (!me.alive) me.respawn -= 1 / 60; if (m.phase !== 'over') m.drive(me, c); m.things = things.filter((t) => t.id < 1e6); m.rounds = rounds; const mine = m.events.filter((e) => OWN.has(e.type)); m.events = []; for (const k of ['x', 'y', 'z'] as const) this.slip[k] *= 0.75;
    if (this.seq % this.every === 0) this.send(putInput({ seq: this.seq, heard: this.heard, fix: this.fix, view: this.view, at: me, sum: sumOf(me), /* a line that loses nothing only needs what the host hasn't run yet */ commands: (this.every === NET.every ? this.waiting.slice(-NET.every - NET.repeat) : this.waiting.filter((w) => w.seq > this.ran).slice(-16)).map((w) => w.c) }));
    return mine;
  }

  /** a packet from the host. Returns what you should know at once; the rest comes out of frame() when it reaches your screen. */
  receive(a: Uint8Array): GameEvent[] {
    const s = getSnap(a); if (!s) return []; const news: GameEvent[] = [], id = this.me.id;
    for (const [n, age, e] of s.events) if (!this.had.has(n)) { this.had.add(n); if (e.type === 'phase' && e.phase === 'over') continue; if (e.type === 'hit' || e.type === 'hurt' || e.type === 'nape' || (e.type === 'kill' && e.who === id)) { this.note(e); news.push(e); } else this.queue.push({ tick: s.tick - age, e }); } if (this.had.size > 4000) this.had = new Set([...this.had].slice(-2000)); if (this.queue.length > 400) this.queue.splice(0, this.queue.length - 400);
    this.late.push(this.now - s.tick); if (this.late.length > 60) this.late.shift(); const at = this.snaps.findIndex((x) => x.tick >= s.tick), shot: Shot = { tick: s.tick, poses: new Map(s.poses.map((p) => [p.id, p])), moving: new Map(s.moving.map((i) => [i.id, i])), doubles: new Map(s.out.doubles.map((d) => [d.id, d])) }; if (at < 0) this.snaps.push(shot); else if (this.snaps[at].tick !== s.tick) this.snaps.splice(at, 0, shot); if (this.snaps.length > 40) this.snaps.shift(); if (s.tick <= this.heard) return news;
    this.heard = s.tick; this.ran = s.seq; const m = this.match, me = this.me; if (m.phase !== 'over') m.phase = PHASES[Math.min(1, s.phase)]; m.clock = s.clock >= 6553 ? Infinity : s.clock; m.scores = s.scores; if (s.lock && m.lock) this.locked(m.lock, s.lock); if (s.still) { this.still = s.still; for (const i of s.still) if (i.kind === 'smoke') { const t = this.seen.get(i.id), stuck = s.tick - i.b * 3; if (t) t.stuck = stuck; else this.seen.set(i.id, { first: stuck, stuck }); } } m.foams = s.out.foams; standFoams(m.space, m.foams, m.tech.held); this.own(me, s.out); if (me.alive) { if (s.health < me.health) me.sinceHurt = 0; jolt(me, me.health - s.health); me.health = s.health; me.slowed = s.slowed; me.blind = s.blind; } me.streak = s.streak; me.earned = [0, 2, 4].map((k) => (s.earned >> k) & 3); me.bonus = s.bonus;
    if (s.fix && s.fix.id !== this.fix && this.wear(me, s.fix.kit)) { const was = me.alive; this.putRight(s.fix.id, s.fix.put, s.seq); if (me.alive && !was) news.push({ type: 'spawn', who: id }); }
    return news;
  }
  /** your own GEAR, where only the host knows: how much a sleeve has taken, where the arm points, and a double or a wall that is gone early */
  private own(me: Player, o: Out) {
    const g = me.kit.gear; if (!me.alive || me.active <= 0) return; if (g === 'sleeve' && me.guard > 0 && o.own[0] > 0) { const left = (o.own[0] / 127) * GX.sleeve.health; if (left < me.guard) me.shown = GX.hood.time; me.guard = left; } else if (g === 'arm') gearIn(me, o.own, true);
    else if ((g === 'double' || g === 'foam') && !o.mine && me.active < gearOf(g).time - 1.2) me.active = 0;
  }
  /** Lockout, as the host has it. Your own hold on a server is run here too, so its ring never waits for the line */
  private locked(L: Lockout, s: LockNow) {
    const me = this.me; Object.assign(L, { stage: STAGES[s.stage], first: s.first, round: s.round, site: s.site, dead: s.dead, won: s.won, why: s.why ? WHYS[s.why - 1] : '', key: s.key, clock: this.match.clock });
    for (const q of this.match.players) if (q !== me) { q.using = s.using.find(([id]) => id === q.id)?.[1] ?? 0; q.useAt = q.using > 0 ? (q.team === L.attack ? nearest(L, q) : L.site) : -1; }
  }
  /** keep the scoreboard going between the host's own counts */
  private bites = new Map<number, { x: number; y: number; z: number }>(); private note(e: GameEvent) { if (e.type === 'hook') this.bites.set(e.who, e.at); else if (e.type === 'decoy') { const p = this.match.get(e.who); if (p) p.decoy = e.at; } else if (e.type === 'pickup' && e.what === 'radio') this.me.radio = AUG.blackbox.time; else if (e.type === 'shot') { const p = this.match.get(e.who); if (p) p.calm = 0; } if (e.type === 'medal') { const p = this.match.get(e.who), t = p && this.match.tally(p); if (t) { t.points += e.points; t.medals[e.medal] = (t.medals[e.medal] ?? 0) + 1; } } if (e.type !== 'kill') return; const m = this.match, who = m.get(e.who), by = m.get(e.by); if (!who || !by) return; who.deaths++; if (who !== by) { by.kills++; const t = m.tally(by); t.points += e.points; for (const k of e.medals) t.medals[k] = (t.medals[k] ?? 0) + 1; } }
  /** the host's own count of everyone's numbers */
  facts(all: [id: number, f: MatchFacts][]) { for (const [id, f] of all) { const p = this.match.get(id); if (!p) continue; const { points, ...rest } = f; Object.assign(p, rest); this.match.tally(p).points = points; } }

  /** take the host's word for where you were, then press every button since then again */
  private putRight(id: number, put: (p: Player) => void, seq: number) {
    const p = this.me, was = { x: p.x, y: p.y, z: p.z }, alive = p.alive; this.fix = id; put(p); const facing = p.yaw, m = this.match, { events, things, rounds } = m; m.things = []; m.rounds = []; for (const w of this.waiting) if (w.seq > seq) m.drive(p, w.c); Object.assign(m, { events, things, rounds }); const jump = Math.hypot(was.x - p.x, was.y - p.y, was.z - p.z), life = alive !== p.alive; /* a new life looks where the spawn looks, not where you last did */ if (life && p.alive) p.yaw = facing;
    if (life) this.slip = { x: 0, y: 0, z: 0 }; else if (jump < 3) { this.slip.x += was.x - p.x; this.slip.y += was.y - p.y; this.slip.z += was.z - p.z; } this.onFix(jump, life);
  }

  /** put everyone else where they were at the moment on your screen */
  private look(now: number) {
    if (!this.snaps.length) return; const had = this.view, L = [...this.late].sort((a, b) => a - b), gap = this.snaps.length > 2 ? Math.min(12, Math.max(NET.every, (this.snaps[this.snaps.length - 1].tick - this.snaps[0].tick) / (this.snaps.length - 1))) : NET.every, want = L[Math.floor((L.length - 1) * 0.97)] + Math.round(gap);
    // glide to a new delay instead of jumping, a little faster when running dry. After a long hitch, just go there
    if (this.delay === -1 ? this.late.length > 4 : Math.abs(want - this.delay) > 15) { this.delay = want; if (now - want < this.view - 15) this.view = now - want; } else if (this.delay !== -1) this.delay += Math.max(-0.03, Math.min(0.12, want - this.delay)); this.view = Math.max(this.view, now - (this.delay === -1 ? want : this.delay));
    let i = this.snaps.length - 1; while (i > 0 && this.snaps[i].tick > this.view) i--; const a = this.snaps[i], b = this.snaps[i + 1]; this.starved = !b && this.view > a.tick + 0.01; if (this.starved) this.view = Math.min(this.view, a.tick + 6);
    const m = this.match, along = b ? Math.max(0, Math.min(1, (this.view - a.tick) / (b.tick - a.tick))) : 0;
    for (const q of m.players) {
      if (q === this.me) continue; const A = a.poses.get(q.id), B = b?.poses.get(q.id); if (!A) { q.alive = false; continue; } const same = B && B.life === A.life && A.flags & F.alive, k = same ? along : 0, T = same ? B : A, dt = same ? (b.tick - a.tick) / 60 : 1;
      this.wear(q, A.kit); q.vx = (T.x - A.x) / dt; q.vy = (T.y - A.y) / dt; q.vz = (T.z - A.z) / dt; q.x = A.x + (T.x - A.x) * k; q.y = A.y + (T.y - A.y) * k; q.z = A.z + (T.z - A.z) * k; q.yaw = A.yaw + wrap(T.yaw - A.yaw) * k; q.pitch = A.pitch + (T.pitch - A.pitch) * k; q.height = A.height + (T.height - A.height) * k; this.dress(q, A.flags); /* Hibernate shows in how they lie, so nobody has to send it */ q.calm = has(q, 'hibernate') && settled(q) ? q.calm + Math.max(0, this.view - had) / 60 : 0; gearIn(q, A.gear, q.active > 0); /* only the cable is drawn from it: where they are comes in their packets */ if (q.kit.gear === 'winch') { const hook = this.bites.get(q.id); q.reel = q.active > 0 && A.gear[0] && hook ? { path: [], at: [0], gone: 0, speed: 0, hook } : null; }
    }
    const seen = (i: Item) => { let s = this.seen.get(i.id); if (!s) this.seen.set(i.id, (s = { first: this.view, stuck: -1 })); return s; }, thing = (i: Item, stuck: number): Thing => ({ id: i.id, kind: i.kind as EquipId, who: i.who, x: i.x, y: i.y, z: i.z, vx: 0, vy: 0, vz: 0, age: (this.view - seen(i).first) / 60, stuck, yaw: ((i.a << 24) >> 24) / 127 * Math.PI, pitch: ((i.b << 24) >> 24) / 127 * Math.PI, tick: 0 });
    const flying = [...a.moving.values()].map((A) => { const B = b?.moving.get(A.id); return B ? { ...A, x: A.x + (B.x - A.x) * along, y: A.y + (B.y - A.y) * along, z: A.z + (B.z - A.z) * along } : A; });
    m.rounds = flying.filter((i) => i.kind === 'round' || i.kind === 'rocket').map((i) => ({ id: i.id, who: i.who, ...(i.kind === 'rocket' ? { rocket: 'eviction' } : {}), x: i.x, y: i.y, z: i.z, vx: 0, vy: 0, vz: 0, age: (this.view - seen(i).first) / 60, bounces: 0, fuse: PX.airburst.fuse, air: null }));
    m.cans = flying.filter((i) => i.kind === 'foamcan').map((i) => ({ id: i.id, who: i.who, x: i.x, y: i.y, z: i.z, vx: 0, vy: 0, vz: 0, yaw: ((i.a << 24) >> 24) / 127 * Math.PI, age: (this.view - seen(i).first) / 60 })); this.screens(a.doubles, b?.doubles, along, b ? (b.tick - a.tick) / 60 : 1);
    m.strikes.list = flying.filter((i) => STRIKES.has(i.kind)).map((i) => ({ id: i.id, kind: i.kind as Strike['kind'], who: i.who, x: i.x, y: i.y, z: i.z, yaw: ((i.a << 24) >> 24) / 127 * Math.PI, pitch: ((i.b << 24) >> 24) / 127 * Math.PI, age: (this.view - seen(i).first) / 60, health: 1, wait: 0, left: 0, foe: -1 })); this.me.steer = m.strikes.list.find((s) => PILOTED.has(s.kind) && s.who === this.me.id)?.id ?? 0;
    m.things = [...flying.filter((i) => i.kind !== 'round' && i.kind !== 'rocket' && i.kind !== 'foamcan' && !STRIKES.has(i.kind)).map((i) => thing(i, -1)), ...this.still.filter((i) => i.kind !== 'ammo' && !a.moving.has(i.id)).map((i) => { const s = seen(i); if (s.stuck < 0) s.stuck = this.view; return thing(i, Math.max(0, (this.view - s.stuck) / 60)); })];
    m.drops = this.still.filter((i) => i.kind === 'ammo').map((i) => ({ parts: cleanParts(WEAPONS[GUNS[i.a] ?? GUNS[0]], unpackParts(i.who)), id: i.id, x: i.x, y: i.y, z: i.z, weapon: GUNS[i.a] ?? GUNS[0], camo: PAINTS[i.b] ?? WEAPONS[GUNS[i.a] ?? GUNS[0]].camo, age: (this.view - seen(i).first) / 60 })); if (this.seen.size > 400) this.seen = new Map([...this.seen].slice(-200));
  }
  /** other people's Body Doubles, and your own */
  private screens(A: Map<number, Screen>, B: Map<number, Screen> | undefined, k: number, dt: number) {
    const m = this.match, was = m.doubles; m.doubles = []; for (const s of A.values()) {
      const by = m.get(s.who), to = B?.get(s.id) ?? s; if (!by) continue; const d = was.find((q) => q.id === s.id) ?? { id: s.id, who: s.who, body: bodyOf(by), health: 1, age: 0, heading: s.yaw, wait: 1, side: 0, bent: 0 }, b = d.body; d.health = s.health; d.age = s.age + (to.age - s.age) * k;
      Object.assign(b, { vx: (to.x - s.x) / dt, vy: (to.y - s.y) / dt, vz: (to.z - s.z) / dt, x: s.x + (to.x - s.x) * k, y: s.y + (to.y - s.y) * k, z: s.z + (to.z - s.z) * k, yaw: s.yaw + wrap(to.yaw - s.yaw) * k }); b.sprinting = Math.hypot(b.vx, b.vz) > MOVE.walk + 0.3; m.doubles.push(d);
    }
    for (const d of was) if (!m.doubles.includes(d)) d.body.alive = false;
  }
  /** what a body needs to be drawn with, worked out from a few flags */
  private dress(q: Player, f: number) {
    const on = (k: keyof typeof F) => !!(f & F[k]), sp = Math.hypot(q.vx, q.vz) || 1, step = 1 / 60, was = q.reload > 0, rolled = q.roll > 0; q.alive = on('alive'); q.grounded = on('grounded'); q.crouching = on('crouching'); q.sprinting = on('sprinting'); q.protection = on('safe') ? 0.5 : 0; q.aim = on('aiming') ? 1 : 0; q.knife = on('knifing') ? 0.3 : 0; q.ready = on('holding') ? 0.5 : -1; q.slot = on('second') ? 1 : 0; q.weapon = q.carry[q.slot] ?? q.carry[0];
    q.slide = on('sliding') ? 0.3 : 0; if (q.slide > 0 || on('rolling')) { q.slideX = q.vx / sp; q.slideZ = q.vz / sp; } q.rig = on('rigging') ? Math.max(0, q.rig) + step : -1; q.active = on('geared') ? Math.max(0.1, (q.active || gearOf(q.kit.gear).time) - step) : 0; if (q.active <= 0) { q.anchor = null; q.reel = null; }
    if (!on('reloading')) q.reload = 0; else if (!was) q.reload = q.reloadAll = q.weapon.reload; else q.reload = Math.max(0.02, q.reload - step); if (!on('rolling')) q.roll = 0; else if (!rolled) q.roll = q.rollAll = 0.45; else q.roll = Math.max(0.02, q.roll - step);
    stepParts(q, q.aim >= 1, step); q.shove = on('thrown') ? 0.2 : 0; if (q.shove > 0) { q.shoveX = q.vx / sp; q.shoveZ = q.vz / sp; }
    if (!on('clinging')) q.cling = null; else if (!q.cling) { const S = this.match.space, r = MOVE.radius; q.cling = { x: 0, y: -1, z: 0 }; for (let n = 0; n < 16; n++) { const x = Math.cos((n * Math.PI) / 8), z = Math.sin((n * Math.PI) / 8); if (S.blocked(q.x - x * 0.12, q.y, q.z - z * 0.12, q.height, 0.16, r - 0.03)) { q.cling = { x, y: 0, z }; break; } } }
  }
}
