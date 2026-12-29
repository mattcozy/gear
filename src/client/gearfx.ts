// What the six newer GEAR look and sound like in the match: other people's shields, doubles, hoods and arms, foam walls, and the steps a Ground Ear feels.
import * as T from 'three';
import { canister, Double, Foam, hookModel, hoodShape, lie, Ripples, Shield, showpieces, ThirdArm, Winch } from '../art/devices';
import { doubleKey, doublePicture, paintDouble } from '../art/doubles';
import { Ghosts, MagPlate, showpieces3 } from '../art/devices3';
import { Veiled } from '../art/gearview2';
import type { Effects } from '../art/effects';
import type { Crowd, Figure } from '../art/figures';
import type { OperatorId } from '../art/operators';
import type { ViewModel } from '../art/viewmodel';
import type { Match, GameEvent } from '../sim/match';
import { gearOf, GX } from '../sim/kit';
import { cable } from '../art/gearview';
import type { Player } from '../sim/player';
import { wrap } from '../sim/solid';
import { sound } from './audio';

export interface Body { fig: Figure; gun: T.Group; gun2: T.Group | null; op: OperatorId }
interface Scene { match: Match; me: Player; body: (id: number) => Body | undefined; op: (id: number) => OperatorId; colour: (p: Player) => number; cam: T.PerspectiveCamera; hands: ViewModel; clock: number; calm: number; shake: (n: number) => void }
interface Kept { shield?: Shield; open: number; arm?: ThirdArm; armKey?: string; up: number; hood?: Veiled; cowl?: T.Mesh; winch?: Winch; seen: number; was: number; servo: number }
const UP = new T.Vector3(0, 1, 0), v = new T.Vector3(), w = new T.Vector3(), local = (o: { x: number; z: number; yaw: number }, p: { x: number; z: number }) => { const dx = p.x - o.x, dz = p.z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; };
const gunOf = (p: Player) => p.kit.guns[0].id + p.kit.guns[0].camo;

export class GearFx {
  private folk = new Map<number, Kept>(); private doubles = new Map<number, { o: Double; x: number; y: number; z: number; yaw: number; snd: number; own: number; seen: number }>(); private dying: { o: Double | Foam; root: T.Group }[] = []; private foams = new Map<number, { o: Foam; age: number; h: number }>(); private cans = new Map<number, T.Group>(); private ripples = new Ripples(); private servo = 0; private plates = new Map<number, MagPlate>(); private ghosts = new Ghosts();
  constructor(private stage: T.Object3D, private fx: Effects, private crowd: Crowd) { stage.add(this.ripples.mesh, this.ghosts.mesh); }
  private of(id: number): Kept { let k = this.folk.get(id); if (!k) this.folk.set(id, (k = { open: 0, up: 0, seen: 1, was: 0, servo: 0 })); return k; }
  private armOf(p: Player, k: Kept) { const g = p.kit.guns.find((q) => q.category === 'Pistol'), key = (g?.id ?? '') + (g?.camo ?? 'obsidian') + (g?.parts?.join() ?? ''); if (!k.arm || k.armKey !== key) { k.arm?.root.removeFromParent(); k.arm = new ThirdArm(g?.camo ?? 'obsidian', g?.parts ?? [], undefined, g?.id); k.armKey = key; k.arm.root.visible = false; this.stage.add(k.arm.root); } return k.arm; }
  private shieldOf(k: Kept) { if (!k.shield) { k.shield = new Shield(); k.shield.root.visible = false; k.shield.root.traverse((o) => { const m = o as T.Mesh; o.castShadow = m.isMesh && !(m.material as T.Material).transparent; }); this.stage.add(k.shield.root); } return k.shield; }
  private hoodOf(k: Kept) { if (!k.hood) { k.hood = new Veiled(); k.cowl = new T.Mesh(hoodShape(), k.hood.mat); k.cowl.visible = false; k.cowl.castShadow = true; this.stage.add(k.cowl); } return k.hood; }
  private winchOf(k: Kept) { if (!k.winch) { k.winch = new Winch(); k.winch.root.visible = false; this.stage.add(k.winch.root); } return k.winch; }
  /** before a match, behind the loading picture: paint the doubles, make a machine for everyone who carries one, and hand back one of everything for the hidden frame */
  private sample: Double | null = null; private pieces: T.Object3D[] | null = null;
  rehearse(s: Scene, world: T.Scene, gun: (p: Player) => T.Group): T.Object3D[] {
    for (const p of s.match.players) { const g = p.kit.gear, k = g === 'sleeve' || g === 'arm' || g === 'hood' || g === 'winch' ? this.of(p.id) : null; if (g === 'double') paintDouble(doubleKey(s.op(p.id), s.colour(p), gunOf(p)), this.crowd, s.op(p.id), s.colour(p), gun(p), p, world); if (!k || p === s.me) continue; if (g === 'sleeve') this.shieldOf(k); else if (g === 'arm') this.armOf(p, k); else if (g === 'winch') this.winchOf(k); else this.hoodOf(k); }
    const out = [...(this.pieces ??= [...showpieces(), ...showpieces3()])]; if (s.match.players.some((p) => p.kit.gear === 'double')) { if (!this.sample) { this.sample = new Double(doublePicture('')); this.sample.set(1, 1, 0.01); } out.push(this.sample.root); } return out;
  }
  event(e: GameEvent, s: Scene) {
    const { match, me, hands } = s;
    if (e.type === 'move') {
      const p = match.get(e.who); if (!p) return; const at_ = p === me ? undefined : p, g = p.kit.gear;
      if (e.what === 'geared') { if (g === 'ear') { this.fx.ring(p, '#9a9488', 0.9); if (p === me) s.shake(0.9); } }
      else if (e.what === 'folded' && g === 'sleeve') sound.device('sleeve_fold', at_); else if (e.what === 'smashed') { (p === me ? hands.gear.worn.shield : this.folk.get(p.id)?.shield)?.shatter(); sound.device('sleeve_break', at_); const f = this.front(p, 0.6); this.fx.spray(p === me ? this.front(p, 1.6) : f, p === me ? 16 : 34, '#c9d3d0', 3.4, 0.7, { x: 0, y: 0.6, z: 0 }); this.fx.smoke(f, 0.3, 1.1, 0.5, '#a9adaa', 0.35, 0.2); if (p === me) s.shake(1.6); }
      else if (e.what === 'gearoff') { if (g === 'arm') sound.device('arm_fold', at_); else if (g === 'hood') sound.device('hood_off', at_); else if (g === 'specs' && p === me) sound.device('specs_off'); }
      else if (e.what === 'hook') { const h = p.reel?.hook; if (p === me && h) this.bite(h, p, true, s); } else if (e.what === 'hooked') { sound.device('winch_stop', at_); this.fx.ring({ x: p.x, y: p.y + 0.3, z: p.z }, '#9a9488', 0.6); if (p === me) { s.shake(0.7); hands.land(false); } } else if (e.what === 'unhook') { sound.device('winch_free', at_); if (p === me) s.shake(0.4); } else if (e.what === 'nohook') { if (p === me) sound.device('winch_miss'); }
    } else if (e.type === 'hook') { const p = match.get(e.who); if (p && p !== me) this.bite(e.at, p, false, s);
    } else if (e.type === 'shield') {
      const p = match.get(e.who); if (!p) return; const l = local(p, e.at), a = Math.atan2(l.x, -l.z), y = e.at.y - (p.y + p.eye), S = p === me ? hands.gear.worn.shield : this.folk.get(p.id)?.shield; if (p === me) { let b = Math.max(-0.62, Math.min(0.62, a + 0.36 + (Math.random() - 0.5) * 0.3)), h = y + (Math.random() - 0.5) * 0.12; /* never a star right where you aim */ if (Math.abs(b - 0.4) < 0.15 && Math.abs(h) < 0.11) { h = h < 0 ? -0.13 : 0.14; b -= 0.12; } S?.hit(b, h); s.shake(0.45); } else S?.hit(a, y); sound.device('sleeve_hit', p === me ? undefined : e.at); this.fx.spray(e.at, 7, '#cfd8d5', 2.2, 0.3, { x: -Math.sin(p.yaw) * 0.6, y: 0.4, z: -Math.cos(p.yaw) * 0.6 });
    } else if (e.type === 'double') {
      const mine = e.who === me.id; if (e.what === 'out') sound.device('double_out', mine ? undefined : e.from, mine ? 0.8 : 1); else if (e.what === 'turn') { if (mine) sound.device('double_turn'); }
      else if (e.what === 'shot') { const p = match.get(e.who); if (p) sound.shoot(p.weapon.id, e.from); this.fx.smoke(e.from, 0.12, 0.3, 0.05, '#ffd9a0', 1, 0); }
      else { const d = [...this.doubles.values()].find((q) => q.own === e.who); if (e.what === 'hit') { d?.o.hit(); sound.device('double_hit', e.to); this.fx.spray(e.to, 5, '#b9c6c8', 1.6, 0.35, { x: 0, y: 0.3, z: 0 }); } else if (d) { d.o.tear(); sound.device('double_down', d); this.fx.spray({ x: d.x, y: d.y + 1.5, z: d.z }, 14, '#b9c6c8', 1.8, 0.6, { x: 0, y: 0.4, z: 0 }); } }
    } else if (e.type === 'plate') {
      const blue = '#56c8ff'; if (e.what === 'down') { sound.device('plate_down', e.at); this.fx.ring(e.at, blue, 1.4); if (e.who === me.id) s.shake(0.6); }
      else if (e.what === 'caught') { sound.device('plate_caught', e.at); this.fx.ring(e.at, blue, 0.6); let best: MagPlate | null = null, b = 4; for (const P of match.plates) { const d = Math.hypot(P.x - e.at.x, P.z - e.at.z); if (d < b) { b = d; best = this.plates.get(P.id) ?? null; } } best?.catch(); if (match.get(e.who) !== me && Math.hypot(me.x - e.at.x, me.z - e.at.z) < 0.6) s.shake(0.9); }
      else sound.device('plate_gone', e.at);
    } else if (e.type === 'seen') { if (e.who === me.id) { if (e.foe < 0) { sound.device('specs_pulse'); this.fx.ring({ x: me.x, y: me.y, z: me.z }, '#56c8ff', 2.4); } else this.ghosts.add(e.at, e.tall, me); } }
    else if (e.type === 'tremor') { if (e.who === me.id) { this.ripples.add(e.at, e.power); sound.device('ear_step', e.at, 0.35 + e.power * 0.65); } }
    else if (e.type === 'foam') {
      const o = e.who === me.id; if (e.what === 'toss') sound.device('foam_toss', o ? undefined : e.at); else if (e.what === 'bounce') sound.bounce(e.at, 7); else if (e.what === 'grow') { sound.device('foam_grow', e.at); for (let i = 0; i < 6; i++) this.fx.smoke({ x: e.at.x + (Math.random() - 0.5) * 1.6, y: e.at.y + 0.3 + Math.random(), z: e.at.z + (Math.random() - 0.5) * 1.6 }, 0.3, 1.1, 0.7, '#d9d1b8', 0.3, 0.5); }
      else if (e.what === 'hit') { const near = this.wallAt(match, e.at); if (near) { const l = local(near.f, e.at); near.g.o.chip({ x: l.x, y: e.at.y - near.f.y, z: l.z }); } sound.device('foam_hit', e.at); this.fx.impact(e.at, near ? this.face(near.f, e.at) : { x: 0, y: 1, z: 0 }, 'foam'); }
      else { sound.device('foam_down', e.at); this.fx.ring(e.at, '#cfc3a0', 1.6); for (let i = 0; i < 5; i++) this.fx.smoke({ x: e.at.x + (Math.random() - 0.5) * 2.4, y: e.at.y + 0.3 + Math.random() * 1.2, z: e.at.z + (Math.random() - 0.5) * 2.4 }, 0.5, 1.8, 0.9, '#cbbf9c', 0.45, 0.3); }
    } else if (e.type === 'arm') {
      const p = match.get(e.who); if (!p) return; const A = p === me ? hands.gear.worn.arm : this.folk.get(p.id)?.arm; A?.shot(); if (A) { A.root.updateWorldMatrix(true, false); v.copy(A.muzzle).applyMatrix4(A.root.matrixWorld); } else v.set(e.from.x, e.from.y, e.from.z); const m = { x: v.x, y: v.y, z: v.z };
      sound.device('arm_shot', p === me ? undefined : p); this.fx.smoke(m, 0.05, p === me ? 0.12 : 0.24, 0.05, '#ffd9a0', 1, 0); this.fx.tracer(m, e.to); this.fx.shell({ x: m.x, y: m.y, z: m.z }, p.yaw, p.y); if (e.foe < 0) this.fx.impact(e.to, { x: -Math.sin(p.armYaw) * -1, y: 0, z: -Math.cos(p.armYaw) * -1 }, 'ground');
    }
  }
  /** out it goes. The sparks wait for it to get there */
  private bite(h: { x: number; y: number; z: number }, p: Player, mine: boolean, s: Scene) { const far = Math.hypot(h.x - p.x, h.y - p.y - p.eye, h.z - p.z), at_ = mine ? undefined : p; sound.device('winch_fire', at_); sound.winch(at_, far / GX.winch.speed + 0.35); if (mine) s.shake(0.8); this.sparks.push({ h: { ...h }, n: { x: (p.x - h.x) / (far || 1), y: (p.y + p.eye - h.y) / (far || 1), z: (p.z - h.z) / (far || 1) }, t: far / 190 }); }
  private sparks: { h: { x: number; y: number; z: number }; n: { x: number; y: number; z: number }; t: number }[] = [];
  private front(p: Player, d: number) { return { x: p.x - Math.sin(p.yaw) * d, y: p.y + p.eye - 0.25, z: p.z - Math.cos(p.yaw) * d }; }
  private wallAt(m: Match, at_: { x: number; y: number; z: number }) { let best: { f: Match['foams'][number]; g: { o: Foam } } | null = null, b = 3; for (const f of m.foams) { const g = this.foams.get(f.id), d = Math.hypot(f.x - at_.x, f.z - at_.z); if (g && d < b) { b = d; best = { f, g }; } } return best; }
  private face(f: { x: number; z: number; yaw: number }, p: { x: number; z: number }) { const s = local(f, p).z > 0 ? 1 : -1; return { x: Math.sin(f.yaw) * s, y: 0, z: Math.cos(f.yaw) * s }; }
  /** how much of somebody is cloth showing what is behind them, 0 to 1. For the crowd */
  hide(p: Player) { return p.kit.gear === 'hood' && p.active > 0 ? 1 - (this.folk.get(p.id)?.seen ?? 1) : 0; }
  /** how far your eyes drop when you slam a palm down */
  kneel(me: Player) { if (me.rig < 0 || me.kit.gear !== 'ear') return 0; const u = me.rig / gearOf('ear').rig, q = (a: number, b: number) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); }; return q(0.1, 0.42) * (1 - q(0.72, 1)); }
  /** somebody on screen, after they have been posed */
  person(p: Player, b: Body, x: number, y: number, z: number, yaw: number, dt: number, s: Scene) {
    const g = p.kit.gear, u = p.rig >= 0 ? p.rig / gearOf(g).rig : -1, k = g === 'sleeve' || g === 'arm' || g === 'hood' || g === 'winch' ? this.of(p.id) : this.folk.get(p.id); if (!k) return; k.was = s.clock;
    if (g === 'sleeve') { const live = u >= 0 || p.guard > 0; if (live || k.open > 0.02 || k.shield?.broken) { const S = this.shieldOf(k); if (u >= 0 && u < 0.15) S.fresh(); k.open += Math.max(-dt * 3.4, Math.min(dt * 3.2, (live && (u < 0 || u > 0.42) ? 1 : 0) - k.open)); S.set(k.open, 1 - Math.max(0, p.guard) / GX.sleeve.health, dt); S.root.visible = !S.done && (live || k.open > 0.02 || S.broken); const h = b.fig.joints[0].y - 0.02; S.root.position.set(x + Math.sin(yaw) * -0.02, h, z + Math.cos(yaw) * -0.02); S.root.rotation.set(-S.jolt * 0.05 + p.pitch * 0.25, yaw + 0.1, 0, 'YXZ'); } else if (k.shield) k.shield.root.visible = false; } else if (k.shield) k.shield.root.visible = false;
    if (g === 'arm') {
      const live = p.active > 0 || u > 0.36; k.up += Math.max(-dt * 2.6, Math.min(dt * 1.9, (live ? 1 : 0) - k.up)); const A = this.armOf(p, k); A.root.visible = k.up > 0.02; if (A.root.visible) { const j = b.fig.joints, sx = Math.sin(yaw), cx = Math.cos(yaw); v.copy(j[4]).lerp(j[1], 0.4); A.root.position.set(v.x + sx * 0.17, v.y + 0.03, v.z + cx * 0.17); A.root.rotation.set(0, yaw, 0); const turn = p.active > 0 ? wrap(p.armYaw - yaw) : 0; A.set(k.up, w.set(0.14, 0.3, -0.26), Math.max(-1, Math.min(1, turn)), p.active > 0 ? p.armPitch : 0, dt, s.clock); this.whirr(p, k, dt, p); }
    } else if (k.arm) k.arm.root.visible = false;
    if (g === 'winch' && (p.active > 0 || u > 0.3)) { const W = this.winchOf(k), j = b.fig.joints, e = j[5], h = j[7]; W.root.visible = true; v.copy(h).sub(e); W.root.position.copy(e).addScaledVector(v, 0.5); lie(W.root.quaternion, v, w.set(-Math.cos(yaw) * 0.5, 1, Math.sin(yaw) * 0.5)); W.set(p.reel ? -58 : u > 0.5 ? 26 : 0, !p.reel, dt); } else if (k.winch) k.winch.root.visible = false;
    if (g === 'hood' && (p.active > 0 || k.seen < 0.98 || u > 0.4)) {
      const H = this.hoodOf(k), to = p.active > 0 ? p.veil : 1; k.seen += (to - k.seen) * Math.min(1, dt * 7); H.mat.seen.value = k.seen; H.mat.drift.value = s.calm < 1 ? 0 : s.clock * (2 + Math.hypot(p.vx, p.vz) * 3); const c = k.cowl!, j = b.fig.joints; c.visible = p.active > 0 || u > 0.4; c.position.copy(j[0]); c.rotation.set(p.pitch * 0.4 - (u >= 0 ? (1 - Math.min(1, (u - 0.4) / 0.3)) * 1.1 : 0), yaw, 0, 'YXZ'); if (p.active > 0) { H.on(b.gun); if (b.gun2) H.on(b.gun2); } else H.off();
    } else if (k.hood) { if (k.hood.worn) k.hood.off(); k.cowl!.visible = false; k.seen = 1; }
  }
  private whirr(p: Player, k: { servo: number }, dt: number, at_?: Player) { k.servo -= dt; if (p.active > 0 && p.armFoe >= 0 && k.servo <= 0 && Math.abs(wrap(p.armYaw - (this.last.get(p.id) ?? p.armYaw))) > 0.12) { k.servo = 0.3; sound.device('arm_servo', at_); this.last.set(p.id, p.armYaw); } else if (!this.last.has(p.id)) this.last.set(p.id, p.armYaw); }
  private last = new Map<number, number>();
  /** once a frame, after everyone has been drawn */
  update(dt: number, s: Scene) {
    const { match, me, clock } = s; for (const [id, k] of this.folk) if (k.was !== clock) { for (const o of [k.shield?.broken ? null : k.shield?.root, k.arm?.root, k.winch?.root, k.cowl]) if (o) o.visible = false; if (k.shield?.broken) { k.shield.set(1, 1, dt); if (k.shield.done) k.shield.root.visible = false; } else k.open = 0; k.up = 0; if (k.hood?.worn) k.hood.off(); k.seen = 1; if (!match.get(id)) this.drop(id, k); }
    if (me.kit.gear === 'arm' && me.active > 0 && me.alive) { const m = { servo: this.servo }; this.whirr(me, m, dt); this.servo = m.servo; }
    for (const d of match.doubles) {
      let q = this.doubles.get(d.id); const b = d.body, p = match.get(d.who); if (!q) { const key = p ? doubleKey(s.op(p.id), s.colour(p), gunOf(p)) : ''; q = { o: new Double(doublePicture(key)), x: b.x, y: b.y, z: b.z, yaw: b.yaw, snd: 0, own: d.who, seen: 0 }; this.stage.add(q.o.root); this.doubles.set(d.id, q); }
      const e = Math.min(1, dt * 16); q.x += (b.x - q.x) * e; q.y += (b.y - q.y) * e; q.z += (b.z - q.z) * e; q.yaw += wrap(b.yaw - q.yaw) * Math.min(1, dt * 9); q.seen = clock; q.o.root.position.set(q.x, q.y, q.z); q.o.root.rotation.y = q.yaw; q.o.set(Math.min(1, d.age / 0.35), Math.hypot(b.vx, b.vz), dt, s.calm); if (dt > 0 && (q.snd -= dt) <= 0) { q.snd = 1; sound.device('double_loop', q); }
    }
    for (const [id, q] of this.doubles) if (q.seen !== clock) { if (dt > 0) q.o.tear(); this.dying.push({ o: q.o, root: q.o.root }); this.doubles.delete(id); }
    for (const c of match.cans) { let o = this.cans.get(c.id); if (!o) { o = canister(); this.stage.add(o); this.cans.set(c.id, o); } o.position.set(c.x, c.y, c.z); o.rotation.set(c.age * 11, c.yaw, 0.4, 'YXZ'); } for (const [id, o] of this.cans) if (!match.cans.some((c) => c.id === id)) { o.removeFromParent(); this.cans.delete(id); }
    for (const f of match.foams) { let q = this.foams.get(f.id); if (!q) { const o = new Foam(f.left + f.right, f.high, GX.foam.thick), m = (f.right - f.left) / 2; o.root.position.set(f.x + Math.cos(f.yaw) * m, f.y, f.z - Math.sin(f.yaw) * m); o.root.rotation.y = f.yaw; this.stage.add(o.root); this.foams.set(f.id, (q = { o, age: 0, h: 1 })); } q.age = Math.max(q.age + dt, f.age); q.o.grow(Math.min(1, q.age / (GX.foam.grow * 1.1)), f.up); q.o.harm(1 - f.health); }
    for (const [id, q] of this.foams) if (!match.foams.some((f) => f.id === id)) { q.o.crumble(); this.dying.push({ o: q.o, root: q.o.root }); this.foams.delete(id); }
    for (let i = this.dying.length - 1; i >= 0; i--) { const d = this.dying[i]; if (d.o instanceof Double) d.o.set(1, 0, dt, s.calm); else d.o.update(dt); if (d.o.done) { d.root.removeFromParent(); d.o.dispose(); this.dying.splice(i, 1); } }
    for (const P of match.plates) { let o = this.plates.get(P.id); if (!o) { o = new MagPlate(); this.stage.add(o.root); this.plates.set(P.id, o); } o.root.position.set(P.x, P.y, P.z); o.root.rotation.y = P.yaw; o.set(P.age, clock, dt); }
    for (const [id, o] of this.plates) if (!match.plates.some((P) => P.id === id)) { o.root.removeFromParent(); o.dispose(); this.plates.delete(id); }
    this.haul(dt, s); this.ripples.update(dt, s.cam.position, s.calm); this.ghosts.update(dt);
  }
  /** Winch Gloves: the hook goes out, bites, and the cable stays tight until it lets go and whips home */
  private lines = new Map<number, { cable: T.Mesh; hook: T.Group; out: number; to: T.Vector3; seen: number }>();
  private haul(dt: number, s: Scene) {
    this.sparks = this.sparks.filter((q) => { if ((q.t -= dt) > 0) return true; this.fx.spray(q.h, 14, '#ffc27a', 3.6, 0.35, q.n); this.fx.smoke(q.h, 0.08, 0.6, 0.5, '#8f8c84', 0.5, 0.3, q.n); return false; });
    for (const p of s.match.players) {
      const h = p.alive ? p.reel?.hook : undefined; let l = this.lines.get(p.id); if (!h && !l) continue; if (!l) { l = { cable: new T.Mesh(cable().geometry, cable().material), hook: hookModel(), out: 0, to: new T.Vector3(), seen: 0 }; l.cable.frustumCulled = false; this.stage.add(l.cable, l.hook); this.lines.set(p.id, l); }
      if (h) { if (l.to.distanceToSquared(w.set(h.x, h.y, h.z)) > 0.01) { l.to.copy(w); l.out = 0; } } const mine = p === s.me, W = mine ? s.hands.gear.worn.winch : this.folk.get(p.id)?.winch; if (W && W.root.visible) { W.root.updateWorldMatrix(true, false); v.copy(W.mouth).applyMatrix4(W.root.matrixWorld); } else v.set(p.x, p.y + 1.2, p.z); const all = Math.max(0.05, v.distanceTo(l.to));
      l.out = h ? Math.min(1, l.out + (dt * 190) / all) : l.out - dt * 5; if (l.out <= 0 || !p.alive) { l.cable.removeFromParent(); l.hook.removeFromParent(); this.lines.delete(p.id); continue; }
      w.copy(l.to).sub(v); const long = all * l.out; w.divideScalar(all); l.hook.position.copy(v).addScaledVector(w, long - 0.02); lie(l.hook.quaternion, w, UP); const scale = mine ? 1.5 : 1.9; l.hook.scale.setScalar(scale); const n = Math.max(0.01, long - 0.07 * scale); l.cable.position.copy(v).addScaledVector(w, n / 2); l.cable.quaternion.copy(l.hook.quaternion); l.cable.scale.set(0.42, 0.42, n);
    }
    for (const [id, l] of this.lines) if (!s.match.get(id)) { l.cable.removeFromParent(); l.hook.removeFromParent(); this.lines.delete(id); }
  }
  private drop(id: number, k: Kept) { for (const o of [k.shield?.root, k.arm?.root, k.winch?.root, k.cowl]) o?.removeFromParent(); this.folk.delete(id); }
  clear() { for (const l of this.lines.values()) { l.cable.removeFromParent(); l.hook.removeFromParent(); } this.lines.clear(); for (const [id, k] of [...this.folk]) { k.hood?.off(); this.drop(id, k); } for (const q of this.doubles.values()) { q.o.root.removeFromParent(); q.o.dispose(); } this.doubles.clear(); for (const o of this.cans.values()) o.removeFromParent(); this.cans.clear(); for (const q of this.foams.values()) { q.o.root.removeFromParent(); q.o.dispose(); } this.foams.clear(); for (const d of this.dying.splice(0)) { d.root.removeFromParent(); d.o.dispose(); } this.ripples.clear(); this.ghosts.clear(); for (const o of this.plates.values()) { o.root.removeFromParent(); o.dispose(); } this.plates.clear(); this.last.clear(); }
}
