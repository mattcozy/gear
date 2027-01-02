// Simple bots. They press the same buttons you do, see only what is in front of them, and need time to react and aim.
import { TICK } from './tuning';
import { clamp, wrap, type Vec3 } from './solid';
import { eyeOf, idle, slideTime, type Command, type Player } from './player';
import { ROUND_FALL, type Match } from './match';
import type { Nav } from './nav';
import { AUGMENTS, BOT_AUGS, BOT_PARTS, PX, GX, PLACES, equipOf, type Kit } from './kit';
import { partsFor, withParts, type PartId } from './parts';
import { wearing } from './gear';
import { onPlate, standing } from './gear3';
import { BLADE, KNIFE } from './weapons';
import { LockPlan, views, type Task } from './bot_lock';

export interface Skill {
  /** seconds to notice someone straight ahead and up close, and how many times longer it takes at the edge of sight, and for every 10 m past the first 10 */
  react: [number, number]; aside: number; afar: number;
  /** how far to each side they notice anything, in radians */
  view: number; turn: number;
  /** how far off the first shots go, how fast that shrinks while they keep you in sight, and what is always left of it */
  error: number; settle: number; steady: number;
  /** how much worse for each metre a second you cross in front of them, and for every 10 m past the first 10 */
  cross: number; range: number;
  /** how much of their own recoil they pull back down */
  hold: number;
  burst: [number, number]; rest: [number, number]; /** seconds between slide jumps on a clear run, or none */ chain: [number, number] | null;
}
/** how somebody likes to play, whatever their aim */
export interface Habit { /** how often a stretch is walked, not run; how often they stop and hold where they end up, and for how long */ jog: number; camp: number; stay: [number, number]; /** in a fight, towards them or away */ push: number; /** jumps and ducks between two steps of a fight */ hop: number; duck: number; /** seconds before they get going after a respawn */ wait: [number, number] }
export const EASY: Skill = { react: [0.5, 0.85], aside: 0.8, afar: 0.25, view: 0.85, turn: 5.2, error: 0.1, settle: 1, steady: 0.34, cross: 0.16, range: 0.2, hold: 0.3, burst: [3, 6], rest: [0.35, 0.65], chain: null };
export const NORMAL: Skill = { react: [0.36, 0.62], aside: 0.7, afar: 0.2, view: 0.95, turn: 6.6, error: 0.075, settle: 1.3, steady: 0.3, cross: 0.125, range: 0.12, hold: 0.45, burst: [4, 7], rest: [0.25, 0.5], chain: [2.5, 7] };
/** this many bots shoot at one person at a time. The rest keep moving, unless they are the one being shot at or it is happening in their face */
const CROWD = 2, FACE = 7;
/** nearer than this they don't fire a launcher: it would take them along */
const BOT_BLAST = 5.5;
/** who each bot is shooting at, in each match */
const onto = new WeakMap<Match, Map<number, number>>();
/** Attachments for a bot's guns, now and then. Pass the match's own chance, so the same match always arms them the same.
    Never the lens or the bipod, which they would only pay for, nor the airburst fuse; and they keep the scope on a sniper, because it is how they know to wait for the shot. */
export const outfit = (k: Kit, skill: 'easy' | 'normal', random: () => number): Kit => ({ ...k, guns: k.guns.map((w) => {
  const S = BOT_PARTS[skill], got: PartId[] = []; for (const chance of S.chance) { const all = partsFor(w).filter((p) => S.knows.includes(p.id) && !(w.scope && p.id === 'dot') && !got.some((g) => partsFor(w).find((q) => q.id === g)!.slot === p.slot)); if (random() >= chance || !all.length) break; got.push(all[Math.floor(random() * all.length)].id); }
  return withParts(w, got);
}), augments: k.augments.length ? k.augments : PLACES.flatMap(([g]) => { const all = AUGMENTS.filter((a) => a.group === g && BOT_AUGS[skill].includes(a.id)); return all.length ? [all[Math.floor(random() * all.length)].id] : []; }) });

export class Bot {
  private path: Vec3[] = []; private goal: Vec3 | null = null; private think = 0; private stuck = 0; private last = { x: 0, z: 0 };
  private foe: Player | null = null; private seen = 0; private react = 0; private lastSeen: Vec3 | null = null;
  private errYaw = 0; private errPitch = 0; private burst = 0; private rest = 0; private strafe = 1; private strafeT = 0; private wasAlive = false; private wait = 0; private lob: { yaw: number; pitch: number; t: number; hold: number } | null = null; private lobWait = 6; private gearWait = 9; private dodge = 0; private chainWait = 5; private slides = 0; private rising = true; private chaining = false;
  private marks: Map<number, number>;
  /** how many may shoot at one person at once. Insanity lets more and more */
  crowd = CROWD; /** enough of them are shooting already */ waiting = false;
  /** nobody in sight and nowhere to go */ get idle() { return !this.foe && !this.path.length; } get target() { return this.foe; }
  /** somewhere to go and look, unless there is somebody to fight */
  send(to: Vec3) { if (!this.foe) { this.lastSeen = { x: to.x, y: to.y, z: to.z }; this.path = []; } }
  /** Body Doubles: how long each has been looked at from close by. One it has seen through, it ignores */
  private doubt = new Map<number, number>(); private built = 0; private stepped = 0;
  private slow = 0; private holding = 0; private jogs = false; private low = 0; private stepT = -1;
  /** Lockout: what to do about the servers and the key */
  private plan: LockPlan; private task: Task | null = null; private gaze: number[] = []; private gazeT = 0; private gazed: Vec3 | null = null; private look_ = 0; private went: Vec3 | null = null;
  constructor(readonly me: Player, private match: Match, private nav: Nav, public skill: Skill, private random: () => number = Math.random, /** without one they all play alike */ private habit: Habit | null = null) { if (!onto.has(match)) onto.set(match, new Map()); this.marks = onto.get(match)!; this.plan = new LockPlan(me, match, nav, random); }
  private between([a, b]: [number, number]) { return a + (b - a) * this.random(); }

  command(): Command { const c = this.choose(); if (this.match.plates.length && this.me.alive) this.plates(c); if (this.match.map.fall !== undefined && this.me.alive) this.mind(c); return c; }
  /** Mag Plate: caught on one, walk off the nearest edge unless there is someone to shoot. Walking up to one, go round it */
  private plates(c: Command) {
    const p = this.me, foes = this.match.plates.filter((P) => P.team !== p.team), s = Math.sin(c.yaw), k = Math.cos(c.yaw); if (!foes.length) return;
    const go = (x: number, z: number) => { const l = Math.hypot(x, z) || 1; x /= l; z /= l; c.forward = -(s * x + k * z); c.right = k * x - s * z; c.sprint = c.crouch = false; };
    const on = foes.find((P) => standing(P, p)); if (on) { c.sprint = c.crouch = false; if (this.foe) return; const dx = p.x - on.x, dz = p.z - on.z, C = Math.cos(on.yaw), S = Math.sin(on.yaw), a = dx * C - dz * S, b = dx * S + dz * C; if (Math.abs(a) > Math.abs(b)) go(Math.sign(a) * C, -Math.sign(a) * S); else go(Math.sign(b) * S, Math.sign(b) * C); return; }
    if (this.foe) return; const dx = -s * c.forward + k * c.right, dz = -k * c.forward - s * c.right, l = Math.hypot(dx, dz); if (l < 0.1) return;
    const ahead = foes.find((P) => Math.abs(P.y - p.y) < 1 && [0.8, 1.6].some((d) => onPlate(P, p.x + (dx / l) * d, p.z + (dz / l) * d, 0.3))); if (!ahead) return;
    // sideways, away from its middle, and a little on
    let x = -dz / l, z = dx / l; if (x * (ahead.x - p.x) + z * (ahead.z - p.z) > 0) { x = -x; z = -z; } go(x + (dx / l) * 0.15, z + (dz / l) * 0.15);
  }
  /** where there is a drop: never step, slide or jump towards it */
  private mind(c: Command) {
    const p = this.me, s = Math.sin(c.yaw), k = Math.cos(c.yaw), over = (dx: number, dz: number) => { const l = Math.hypot(dx, dz); return l > 0.01 && [0.45, 0.9, 1.4].some((d) => this.match.space.floor(p.x + (dx / l) * d, p.y, p.z + (dz / l) * d) < this.match.map.fall!); }, dx = -s * c.forward + k * c.right, dz = -k * c.forward - s * c.right;
    if (over(dx, dz)) { if (!over(-s * c.forward, -k * c.forward)) c.right = 0; else { c.forward = c.right = 0; } this.strafe *= -1; c.sprint = c.jump = c.crouch = false; }
    // carried towards it: push back
    if (over(p.vx, p.vz) && Math.hypot(p.vx, p.vz) > 0.5) { const l = Math.hypot(p.vx, p.vz), bx = -p.vx / l, bz = -p.vz / l; c.forward = -s * bx - k * bz; c.right = k * bx - s * bz; c.sprint = c.jump = c.crouch = false; }
  }
  private choose(): Command {
    const p = this.me, c = idle(p.yaw, p.pitch), S = this.skill;
    if (!p.alive) { this.wasAlive = false; this.marks.delete(p.id); return c; }
    if (!this.wasAlive) { this.wasAlive = true; this.path = []; this.goal = null; this.foe = null; this.lastSeen = null; this.stuck = 0; this.lob = null; this.lobWait = 2 + this.random() * 12; this.gearWait = 4 + this.random() * 9; this.chaining = false; if (S.chain) this.chainWait = this.between(S.chain); if (this.habit) { this.slow = this.between(this.habit.wait); this.holding = 0; } }

    if ((this.think -= TICK) <= 0) { this.think = 0.12 + this.random() * 0.05; this.look(); }
    let wantYaw = p.yaw, wantPitch = 0, turn = S.turn * 0.7; this.lobWait -= TICK;
    // blinded: stumble about and spray
    if (p.blind > 0.5) { c.right = this.strafe; c.forward = -0.4; c.fire = p.weapon.auto && this.random() < 0.3; this.foe = null; c.yaw = p.yaw + (this.random() - 0.5) * 0.12; return c; }
    if (this.lob) { const L = this.lob; L.t += TICK; const near = Math.abs(wrap(L.yaw - p.yaw)) < 0.06 && Math.abs(L.pitch - p.pitch) < 0.06; c.equip = L.t < 0.25 || !near || L.t < L.hold; if (!c.equip || L.t > 1.6) this.lob = null; c.yaw = p.yaw + clamp(wrap(L.yaw - p.yaw), -9 * TICK, 9 * TICK); c.pitch = p.pitch + clamp(L.pitch - p.pitch, -6 * TICK, 6 * TICK); return c; }
    if (p.shove > 0) { this.path = []; this.goal = null; }
    // on a ladder there is nothing to do but finish it
    if (p.climb) { while (this.path.length > 1 && Math.abs(this.path[0].y - p.y) < 1.2 && Math.abs(this.path[1].y - this.path[0].y) > 2) this.path.shift(); if (this.path.length) this.rising = this.path[0].y > p.y; c.forward = 1; c.yaw = p.yaw + clamp(wrap(p.climbYaw - p.yaw), -5 * TICK, 5 * TICK); c.pitch = p.pitch + clamp((this.rising ? 0.25 : -0.75) - p.pitch, -5 * TICK, 5 * TICK); this.stuck = 0; return c; }
    if (this.match.lock) { this.task = this.plan.next(!!this.foe); if (this.task?.use && this.match.lock.offer(p) >= 0) { const s = this.match.lock.sites[this.match.lock.offer(p)]; c.use = true; c.yaw = p.yaw + clamp(wrap(Math.atan2(-(s.x - p.x), -(s.z - p.z)) - p.yaw), -4 * TICK, 4 * TICK); c.pitch = p.pitch * 0.9; this.path = []; return c; } if (this.match.lock.calm) { if (this.match.lock.stage === 'ready') return c; } }
    const H = this.habit; if (H && this.slow > 0 && !this.foe) { this.slow -= TICK; return c; }
    this.gearWait -= TICK; this.dodge -= TICK; const f = this.foe, G = p.kit.gear;
    // GEAR: put it on in a quiet moment, except the magnet, which is for getting someone out of your face
    if (p.power > 0 && p.active <= 0 && p.rig < 0 && p.grounded && this.gearWait < 0 && (G === 'magnet' ? !!f && p.health < 60 && Math.hypot(f.x - p.x, f.z - p.z) < 9 : G === 'stim' || G === 'knees' || G === 'double' || G === 'hood' ? !f && this.path.length > 8 : G === 'ear' ? !f && this.path.length > 3 : G === 'arm' ? (f ? Math.hypot(f.x - p.x, f.z - p.z) < GX.arm.range - 4 : this.path.length > 14) : G === 'sleeve' ? !!f && Math.hypot(f.x - p.x, f.z - p.z) < 16 && this.seen < 0.8 : G === 'foam' ? !!f && p.health < 60 && Math.hypot(f.x - p.x, f.z - p.z) > 9 : G === 'plate' ? !!f && this.seen > this.react && Math.hypot(f.x - p.x, f.z - p.z) > 2.5 && Math.hypot(f.x - p.x, f.z - p.z) < 7.5 && Math.abs(wrap(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - p.yaw)) < 0.3 : G === 'specs' ? !f && this.path.length > 3 : false)) c.gear = true;
    if (p.felt && p.felt.time > this.stepped) { this.stepped = p.felt.time + 0.8; if (!f) { this.lastSeen = { x: p.felt.x, y: p.felt.y, z: p.felt.z }; this.path = []; } }
    // a wall went up or came down: think again
    if (this.built !== this.match.space.version) { this.built = this.match.space.version; if (this.path.length) { this.lastSeen ??= this.path[this.path.length - 1]; this.path = []; } }
    if (f) {
      this.chaining = false; this.seen += TICK; const eye = eyeOf(p), dx = f.x - p.x, dz = f.z - p.z, flat = Math.hypot(dx, dz), /* a shield leaves the legs bare: go for those once the first burst has bounced off */ chest = f.guard > 0 && this.seen > 1 && !f.crouching ? f.y + 0.24 : f.y + f.height * 0.68;
      // the aim error shrinks the longer they track you, and grows again when you move across them
      const across = Math.abs((f.vx * dz - f.vz * dx) / (flat || 1)), shrink = Math.exp(-this.seen * S.settle), size = S.error * (p.weapon.scope ? 0.95 : 1) * (S.steady + shrink) * (1 + across * S.cross) * (1 + Math.max(0, flat - 10) * 0.1 * S.range) * (this.match.strikes.dark(p.team) ? 2.8 : 1);
      wantYaw = Math.atan2(-dx, -dz) + this.errYaw * size; wantPitch = Math.atan2(chest - eye.y, flat) + this.errPitch * size * 0.6 - p.punchUp * S.hold; turn = S.turn;
      const off = Math.abs(wrap(wantYaw - p.yaw)), w = p.weapon, slow = w.scope ? 0.45 : 0, close = !!w.pellets;
      if (p.ammo === 0 && p.spare[p.slot] === 0 && p.swap <= 0 && p.carry.some((_, i) => i !== p.slot && (p.mags[i] > 0 || p.spare[i] > 0))) c.swap = true;
      const bare = w === BLADE || (p.ammo === 0 && p.spare[p.slot] === 0 && !!this.match.ladder), v = w.blast;
      if (v) { // lob it at their feet, where they will be
        const t = flat / v.speed, x = dx + f.vx * t, z = dz + f.vz * t, far = Math.hypot(x, z) || 1, g = v.rocket ? 0 : ROUND_FALL, k = v.speed * v.speed, y = f.y + 0.2 - eye.y, root = k * k - g * (g * far * far + 2 * y * k); wantYaw = Math.atan2(-x, -z) + this.errYaw * size; wantPitch = (g && root > 0 ? Math.atan((k - Math.sqrt(root)) / (g * far)) - 0.035 : Math.atan2(y, far)) + this.errPitch * size * 0.3;
      }
      // knife anyone who gets right in their face
      if (bare) c.melee = flat < KNIFE.lunge && p.knife <= 0 && this.seen > this.react * 0.5; else if (flat < 1.7 && p.knife <= 0 && this.seen > this.react + 0.15) c.melee = this.random() < 0.06;
      const wait = (this.waiting = this.crowded(f, flat)); if (wait) this.marks.delete(p.id); else this.marks.set(p.id, f.id);
      if (this.seen > this.react + slow && !wait && !bare && !(v && flat < BOT_BLAST)) {
        c.aim = flat > (close ? 9 : 7);
        if (this.rest > 0) this.rest -= TICK;
        else if (w.auto) { if (off < 0.12) { c.fire = true; if ((this.burst -= TICK / w.interval) <= 0) this.pause(); } }
        else if (off < (w.scope ? 0.05 : 0.1) && (!w.scope || p.aim > 0.97) && (!close || flat < 13) && (!v || flat < 32) && p.fireWait <= 0 && !p.triggerHeld && (this.wait -= TICK) <= 0) { c.fire = true; this.wait = 0.1 + this.random() * 0.14; this.pause(w.scope ? 0.2 : close ? 0.05 : 0.02); }
      } else if (w.scope) c.aim = true;
      // bullets go through walls now, so the trigger comes up the moment they are out of sight, not at the next look
      if (c.fire && !this.match.sees(eye, { x: f.x, y: f.y + f.height * 0.68, z: f.z }) && !this.match.sees(eye, { x: f.x, y: f.y + f.height - 0.15, z: f.z })) c.fire = false;
      if ((this.strafeT -= TICK) <= 0) { this.strafeT = this.stepT = 0.45 + this.random() * 0.8; this.strafe = this.random() < 0.2 ? 0 : -Math.sign(this.strafe || (this.random() < 0.5 ? 1 : -1)); }
      c.right = this.strafe * 0.85; c.forward = p.weapon.pellets ? (flat > 5 ? 1 : 0) : p.weapon.scope ? (flat < 14 ? -0.7 : 0) : p.weapon.range < 16 ? (flat > 9 ? 1 : 0) : flat > 16 ? 0.7 : flat < 5 ? -0.6 : 0; if (p.weapon.scope && this.seen < this.react + 0.8) c.right = 0;
      if (H) { this.holding = 0; if (!p.weapon.scope && flat > 6) c.forward = clamp(c.forward + H.push, -1, 1); if (this.strafeT === this.stepT) { if (this.random() < H.hop && p.grounded) c.jump = true; else if (this.random() < H.duck) this.low = 0.5 + this.random() * 0.8; } if ((this.low -= TICK) > 0) c.crouch = true; }
      if (v) c.forward = flat < 4 ? 1 : flat < BOT_BLAST + 2 ? -1 : flat > 20 ? 0.8 : 0;
      // all that is left is the blade: get in there, weaving on the way
      if (bare && p.knife <= 0) { c.aim = false; c.forward = 1; c.right = flat > 4 ? this.strafe * 0.45 : 0; c.sprint = flat > 5 && this.seen > this.react * 0.5; if (c.sprint) c.right = this.strafe * 0.3; }
      if (wearing(p, 'magnet')) { c.fire = off < 0.1 && !p.triggerHeld; c.aim = false; } if (p.health < 65 && this.match.markOf(p) && this.dodge < 0) { c.crouch = true; this.dodge = 2; }
      this.path = []; this.hide(f);
    } else {
      this.seen = 0; this.marks.delete(p.id);
      if (p.ammo < p.weapon.magazine * 0.51) c.reload = true; if (p.slot !== 0 && p.swap <= 0 && (p.mags[0] > 0 || p.spare[0] > 0)) c.swap = true;
      if (H && !this.path.length) { this.jogs = this.random() < H.jog; if (this.holding <= 0 && !this.task && this.goal && !this.lastSeen && this.random() < H.camp) { this.holding = this.between(H.stay); this.went = { x: p.x, y: p.y, z: p.z }; } this.goal = null; }
      const held = this.holding > 0 && !this.task; if (held) { this.holding -= TICK; wantYaw = this.watch(); turn = S.turn * 0.4; }
      const next = held ? null : this.steer(); if (next && Math.abs(next.y - p.y) > 2) { this.rising = next.y > p.y; wantPitch = this.rising ? 0 : -0.8; } if (!next && this.task?.watch) { wantYaw = this.watch(); turn = this.skill.turn * 0.4; }
      if (next) {
        const a = Math.atan2(-(next.x - p.x), -(next.z - p.z)), rel = wrap(a - p.yaw); wantYaw = a;
        c.forward = Math.cos(rel); c.right = -Math.sin(rel);
        c.sprint = !this.jogs && Math.abs(rel) < 0.5 && this.path.length > 6 && p.stamina > 0.3;
        if (wearing(p, 'stim') && p.slide <= 0 && p.grounded && Math.abs(rel) < 0.3 && this.path.length > 9 && this.dodge < 0) { c.crouch = true; this.dodge = 1.2 + this.random(); }
        // someone's foam across the only way: shoot it down
        if (this.match.space.extra.length && Math.abs(rel) < 0.3) { const e = eyeOf(p), h = this.match.space.ray(e, { x: -Math.sin(p.yaw), y: 0, z: -Math.cos(p.yaw) }, 5); if (h.solid?.kind === 'foam') { c.sprint = false; c.fire = p.weapon.auto || !p.triggerHeld; if (h.t < 1.2) c.forward = 0; this.stuck = 0; } }
        this.chain(c, rel);
        // pushing against something for a while: hop, then give up on this route
        if (Math.hypot(p.x - this.last.x, p.z - this.last.z) < 0.012) this.stuck += TICK; else this.stuck = Math.max(0, this.stuck - TICK * 2);
        if (this.stuck > 0.4) c.jump = true;
        // still no good: edge round it, one way and then the other
        if (this.stuck > 0.6) c.right = Math.floor(this.match.time / 2.5) % 2 ? 1 : -1;
        if (this.stuck > 1) { this.path = []; this.goal = null; this.stuck = 0; }
      }
    }
    this.last = { x: p.x, z: p.z };
    c.yaw = p.yaw + clamp(wrap(wantYaw - p.yaw), -turn * TICK, turn * TICK); c.pitch = p.pitch + clamp(wantPitch - p.pitch, -turn * 0.6 * TICK, turn * 0.6 * TICK);
    return c;
  }

  /** on a long clear run, slide, jump out of it and sometimes land in another. Only for getting about, never in a fight. */
  private chain(c: Command, rel: number) {
    const p = this.me, S = this.skill; if (!S.chain) return; this.chainWait -= TICK;
    const clear = (far: number) => { const n = this.path[Math.min(this.path.length - 1, 8)]; return Math.abs(wrap(Math.atan2(-(n.x - p.x), -(n.z - p.z)) - p.yaw)) < 0.35 && this.nav.straight(p, { x: p.x - Math.sin(p.yaw) * far, y: p.y, z: p.z - Math.cos(p.yaw) * far }, this.match.space); };
    if (!this.chaining) {
      if (this.chainWait > 0 || !c.sprint || !p.sprinting || !p.grounded || p.active > 0 || p.slideCooldown > 0 || p.stamina < 0.35 || Math.abs(rel) > 0.25) return;
      this.chainWait = 0.15; if (!clear(6)) return; this.chainWait = this.between(S.chain); this.slides = this.random() < 0.4 ? 1 : 0; this.chaining = true; c.crouch = true; return;
    }
    if (p.slide > 0) c.jump = slideTime(p) - p.slide > 0.15;
    else if (!p.grounded) { if (this.slides > 0 && p.vy < 0 && !p.slideAsked) { this.slides--; if (p.y < 1.2 && c.sprint && clear(6)) c.crouch = true; } }
    else if (!p.slideAsked) this.chaining = false;
  }

  private crowded(f: Player, flat: number) { const p = this.me; if (flat < FACE || p.sinceHurt < 1.5) return false; let n = 0; for (const [id, on] of this.marks) if (on === f.id && id !== p.id && this.match.get(id)?.team === p.team) n++; return n >= this.crowd; }

  /** they just ducked out of sight: put something where they went */
  private tryLob(at: Vec3) {
    const p = this.me, e = equipOf(p.kit.equipment), d = Math.hypot(at.x - p.x, at.z - p.z); if (this.lobWait > 0 || p.gear <= 0 || d < 7 || d > 19 || !['frag', 'flash', 'thermite', 'smoke', 'digi'].includes(e.id) || Math.abs(at.y - p.y) > 2) return;
    this.lobWait = 9; let best = 0, miss = Infinity; for (let a = -0.1; a < 0.9; a += 0.05) { const vx = Math.cos(a) * e.throw, vy = Math.sin(a) * e.throw + e.lift, t = (vy + Math.sqrt(vy * vy + 2 * e.gravity * 1.6)) / e.gravity, m = Math.abs(vx * t - d * (e.id === 'smoke' ? 0.45 : 0.85)); if (m < miss) { miss = m; best = a; } }
    this.lob = { yaw: Math.atan2(-(at.x - p.x), -(at.z - p.z)), pitch: best, t: 0, hold: e.id === 'frag' ? 0.9 : 0.3 };
  }
  /** hurt and in the open: put a cloud between us */
  private hide(f: Player) { if (this.me.kit.equipment === 'smoke' && this.me.health < 65 && this.seen > 0.6 && this.lobWait <= 0) this.tryLob(f); }
  private pause(rest?: number) { const S = this.skill; this.burst = this.between(S.burst); this.rest = rest ?? this.between(S.rest); this.errYaw = this.random() * 2 - 1; this.errPitch = this.random() * 2 - 1; }

  private look() {
    const p = this.me, eye = eyeOf(p); let best: Player | null = null, bd = Infinity; const fakes = this.match.doubles.length ? this.match.tech.bodies(p.team).filter((d) => (this.doubt.get(d.id) ?? 0) < GX.double.doubt) : [];
    for (const d of fakes) if (d.body === this.foe && Math.hypot(d.body.x - p.x, d.body.z - p.z) < GX.double.near) this.doubt.set(d.id, (this.doubt.get(d.id) ?? 0) + 0.145);
    for (const q of fakes.length ? [...this.match.players, ...fakes.map((d) => d.body)] : this.match.players) {
      if (q === p || !q.alive || q.team === p.team || q.protection > 0.2) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z), off = Math.abs(wrap(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw));
      const sees = (off < this.skill.view || q === this.foe || (d < 4 && off < 1.6)) && (q.veil >= 1 || d < GX.hood.sight * q.veil);
      if (sees && d < bd && (this.match.sees(eye, { x: q.x, y: q.y + q.height * 0.68, z: q.z }) || this.match.sees(eye, { x: q.x, y: q.y + q.height - 0.15, z: q.z }))) { best = q; bd = d; }
      // gunfire nearby gives away roughly where you are
      else if (!best && d < PX.loud[q.weapon.parts?.includes('brake') ? 1 : 0] && this.match.time - q.pinged < 0.3 && this.random() < 0.25) { const at = q.decoy ?? q, blur = d * 0.12; this.lastSeen = { x: at.x + (this.random() * 2 - 1) * blur, y: at.y, z: at.z + (this.random() * 2 - 1) * blur }; this.path = []; }
    }
    // an implant spoke up: turn that way and go and see
    const told = this.match.implants.hints.get(p.id); if (told && !best && this.match.time - told.time < 0.4 && this.random() < 0.6) { this.lastSeen = { x: told.x, y: told.y, z: told.z }; this.path = []; }
    if (best && best !== this.foe) { this.seen = 0; const S = this.skill, side = Math.abs(wrap(Math.atan2(-(best.x - p.x), -(best.z - p.z)) - p.yaw)); this.react = this.between(S.react) * (2 - best.veil) * (1 + Math.min(1, side / S.view) * S.aside) * (1 + Math.max(0, bd - 10) * 0.1 * S.afar); this.burst = this.between(this.skill.burst); this.rest = 0; this.errYaw = this.random() < 0.5 ? -1 : 1; this.errPitch = this.random() * 2 - 1; }
    if (best) this.lastSeen = { x: best.x, y: best.y, z: best.z }; else if (this.foe && this.foe.alive && this.lastSeen && this.random() < 0.5) this.tryLob(this.lastSeen);
    this.foe = best;
  }

  /** standing guard: look down one open way for a while, then another */
  private watch(): number {
    const p = this.me; if (this.gazed !== this.went) { this.gazed = this.went; this.gaze = views(this.match, p); this.gazeT = 0; }
    if (this.lastSeen) { this.look_ = Math.atan2(-(this.lastSeen.x - p.x), -(this.lastSeen.z - p.z)); this.gazeT = 1.5; this.lastSeen = null; } if ((this.gazeT -= TICK) <= 0) { this.gazeT = 1.2 + this.random() * 2.2; this.look_ = this.gaze[Math.floor(this.random() * this.gaze.length)] ?? p.yaw; } return this.look_;
  }
  private steer(): Vec3 | null {
    const p = this.me, T = this.task;
    if (T) {
      // a sound close by is worth a look, unless this can't wait. A guard turns towards it and stays put
      if (Math.hypot(T.go.x - p.x, T.go.z - p.z) <= T.near && Math.abs(T.go.y - p.y) < 1.2) { this.path = []; this.went = T.go; return null; }
      if (T.firm || T.watch) { if (T.firm) this.lastSeen = null; if (!this.path.length || !this.went || Math.hypot(this.went.x - T.go.x, this.went.z - T.go.z) > 0.8) { this.went = { ...T.go }; this.path = this.nav.path(p, T.go, this.match.space); if (!T.watch) this.path.push({ ...T.go }); } }
    }
    if (!this.path.length) {
      const spots = this.nav.nodes;
      const low = p.spare.every((n, i) => n < p.carry[i].magazine), near = low ? [...this.match.drops].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] : undefined;
      this.goal = near ?? this.lastSeen ?? spots[Math.floor(this.random() * spots.length)]; this.lastSeen = null;
      this.path = this.nav.path(p, this.goal, this.match.space);
    }
    while (this.path.length && Math.hypot(this.path[0].x - p.x, this.path[0].z - p.z) < 0.4 && Math.abs(this.path[0].y - p.y) < 1.2) this.path.shift();
    // cut corners where the straight line is clear
    if (this.path.length > 1) { const k = Math.min(this.path.length - 1, 5); if (this.nav.straight(p, this.path[k], this.match.space)) this.path.splice(0, k); }
    return this.path[0] ?? null;
  }
}
