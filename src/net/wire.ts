// What travels between players, packed small. Every reader checks lengths, so a broken or hostile packet can only be ignored.
import { WEAPONS } from '../sim/weapons';
import { GEARS, GX, EQUIPMENT } from '../sim/kit';
import type { Foam } from '../sim/gear2';
import { MEDALS } from '../sim/medals';
import { SURFACES, type Look } from '../sim/pierce';
import { CAMOS, DROPS, FINISHES, MARKS, PATTERNS, RARES, type Camo } from '../sim/weapons';
import { STREAKS, STRIKE_KINDS } from '../sim/streaks';
import type { GameEvent, Impact } from '../sim/match';
import type { Command, Player } from '../sim/player';
import type { Vec3 } from '../sim/solid';
import { LYING, SPENT, STAGES, WHYS, type Lockout } from '../sim/lockout';

export const NET = { /** goes up when old and new copies of the game can't talk */ version: 38, /** ticks between packets, both ways: 30 a second */ every: 2, /** and through the front desk, which counts them: 10 a second */ slow: 6, /** ticks of silence before a bot looks after your body */ quiet: 150, /** most commands in one packet, counting those said before that the host hasn't run yet */ repeat: 14, /** furthest back a shot is judged, in ticks */ rewind: 24, /** most ticks a late player may catch up on */ credit: 15, /** packets taken from one player at once, after either page stood still */ burst: 40, /** ticks to carry others on when nothing newer has come */ guess: 6 } as const;

export class Writer {
  private b = new DataView(new ArrayBuffer(4096)); n = 0;
  u8(v: number) { this.b.setUint8(this.n, v); this.n += 1; } u16(v: number) { this.b.setUint16(this.n, v); this.n += 2; } u32(v: number) { this.b.setUint32(this.n, v); this.n += 4; }
  i8(v: number) { this.b.setInt8(this.n, Math.max(-127, Math.min(127, Math.round(v)))); this.n += 1; } i16(v: number) { this.b.setInt16(this.n, Math.max(-32767, Math.min(32767, Math.round(v)))); this.n += 2; } f32(v: number) { this.b.setFloat32(this.n, v); this.n += 4; }
  /** a place on the map, to two millimetres: up to 65 m from the middle */
  at(v: Vec3) { this.i16(v.x * 500); this.i16(v.y * 500); this.i16(v.z * 500); } angle(v: number) { this.u16(Math.round((v / (Math.PI * 2)) * 65536) & 65535); }
  done() { return new Uint8Array(this.b.buffer.slice(0, this.n)); }
}
export class Reader {
  private b: DataView; n = 0;
  constructor(a: Uint8Array) { this.b = new DataView(a.buffer, a.byteOffset, a.byteLength); }
  get left() { return this.b.byteLength - this.n; }
  u8() { return this.b.getUint8(this.n++); } u16() { const v = this.b.getUint16(this.n); this.n += 2; return v; } u32() { const v = this.b.getUint32(this.n); this.n += 4; return v; }
  i8() { return this.b.getInt8(this.n++); } i16() { const v = this.b.getInt16(this.n); this.n += 2; return v; } f32() { const v = this.b.getFloat32(this.n); this.n += 4; return v; }
  at(): Vec3 { return { x: this.i16() / 500, y: this.i16() / 500, z: this.i16() / 500 }; } angle() { const v = (this.u16() / 65536) * Math.PI * 2; return v > Math.PI ? v - Math.PI * 2 : v; }
}

/* ---------- buttons, player to host ---------- */
const BUTTONS = ['jump', 'crouch', 'sprint', 'aim', 'fire', 'reload', 'swap', 'melee', 'equip', 'gear', 'assisted', 'use'] as const;
/** what the other end will read. Your own device moves you by this copy, so both ends agree to the last digit. */
export function rounded(c: Command): Command { const w = new Writer(); putCommand(w, c); return getCommand(new Reader(w.done())); }
function putCommand(w: Writer, c: Command) { w.i8(c.forward * 127); w.i8(c.right * 127); w.angle(c.yaw); w.i16(c.pitch * 20000); w.u16(BUTTONS.reduce((n, k, i) => n | (c[k] ? 1 << i : 0), (((c.streak ?? 0) & 7) << 12) | (c.knife ? 1 << 15 : 0))); }
function getCommand(r: Reader): Command { const c = { forward: Math.max(-1, r.i8() / 127), right: Math.max(-1, r.i8() / 127), yaw: r.angle(), pitch: r.i16() / 20000 } as Command, b = r.u16(); BUTTONS.forEach((k, i) => { c[k] = !!(b & (1 << i)); }); if ((b >> 12) & 7) c.streak = (b >> 12) & 7; if (b & (1 << 15)) c.knife = true; return c; }

export interface Input { /** number of the newest command */ seq: number; /** newest snapshot heard */ heard: number; /** last correction taken */ fix: number; /** the tick on their screen, in 1/32 */ view: number; /** where they think they are, and a check on the rest */ at: Vec3; sum: number; commands: Command[] }
export function putInput(i: Input): Uint8Array { const w = new Writer(); w.u8(1); w.u32(i.seq); w.u32(i.heard); w.u8(i.fix); w.u32(Math.max(0, Math.round(i.view * 32))); w.at(i.at); w.u8(i.sum); w.u8(i.commands.length); for (const c of i.commands) putCommand(w, c); return w.done(); }
export function getInput(a: Uint8Array): Input | null {
  if (a.length < 23 || a[0] !== 1) return null; const r = new Reader(a); r.u8(); const i: Input = { seq: r.u32(), heard: r.u32(), fix: r.u8(), view: r.u32() / 32, at: r.at(), sum: r.u8(), commands: [] }, n = r.u8(); if (n > 16 || r.left !== n * 8) return null; for (let k = 0; k < n; k++) i.commands.push(getCommand(r)); return i;
}
/** things a player keeps count of that position does not show */
export const sumOf = (p: Player) => (p.ammo * 7 + p.slot * 131 + (p.gear | 0) * 17 + (p.power | 0) * 29 + p.hooks * 37 + (p.spare[0] | 0) * 3 + (p.spare[1] | 0) * 5 + (p.crouching ? 61 : 0) + (p.alive ? 97 : 0) + (p.guard > 0 ? 43 : 0) + p.climb * 53 + p.mark * 11) & 255;

/* ---------- one player's whole state, only sent when their screen has to be put right ---------- */
const NUMBERS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'airTime', 'jumpWait', 'sprintOut', 'stamina', 'staminaWait', 'slide', 'slideCooldown', 'slideX', 'slideZ', 'height', 'eye', 'aim', 'swap', 'ready', 'tossed', 'rig', 'active', 'roll', 'rollAll', 'rollFar', 'rollPush', 'rollBend', 'mark', 'stay', 'stayX', 'stayZ', 'clingWait', 'clingPull', 'shove', 'shoveX', 'shoveZ', 'shoveY', 'thrust', 'blind', 'slowed', 'drag', 'reloadAll', 'knife', 'reload', 'fireWait', 'sinceShot', 'bloom', 'kickUp', 'kickRight', 'punchUp', 'punchRight', 'health', 'sinceHurt', 'respawn', 'protection', 'slideRest', 'slidePace', 'fireTap', 'zoom', 'jolt', 'bipod', 'fed', 'guard', 'veil', 'shown', 'armYaw', 'armPitch', 'armWait', 'rush', 'calm', 'radio', 'using', 'useAt', 'climbYaw', 'climbWait'] as const;
const EARLY = ['swap', 'reload', 'melee', 'equip', 'gear'] as const;
const FLAGS = ['grounded', 'jumpHeld', 'crouching', 'sprinting', 'winded', 'equipHeld', 'knifeDone', 'triggerHeld', 'alive', 'slideAsked', 'hop', 'fireHeld', 'tapAssisted', 'blade', 'altReady', 'altHeld'] as const;
const SMALL = ['slot', 'gear', 'power', 'ammo', 'shots', 'home', 'pull', 'owed', 'hooks', 'climb', 'alt', 'altLeft'] as const;
function putState(w: Writer, p: Player) {
  for (const k of NUMBERS) w.f32(p[k]); for (const k of EARLY) w.f32(p.early[k]); w.u16(FLAGS.reduce((n, k, i) => n | (p[k] ? 1 << i : 0), 0)); for (const k of SMALL) w.u8(Math.max(0, Math.min(255, p[k]))); w.u8(p.mags.length); for (const n of p.mags) w.u8(n); for (const n of p.spare) w.u16(n); p.mags.forEach((_, i) => w.f32(p.rested[i] ?? 0));
  w.u8((p.mantle ? 1 : 0) | (p.cling ? 2 : 0) | (p.anchor ? 4 : 0) | (p.reel ? 8 : 0) | (p.reel?.hook ? 16 : 0) | (p.reel?.low ? 32 : 0)); if (p.mantle) { w.f32(p.mantle.t); w.at(p.mantle.from); w.at(p.mantle.to); } if (p.cling) { w.f32(p.cling.x); w.f32(p.cling.y); w.f32(p.cling.z); }
  if (p.anchor) { w.at(p.anchor); const T = p.trail.slice(-250); w.u8(T.length); for (const v of T) w.at(v); } if (p.reel) { const n = Math.min(250, p.reel.path.length); w.f32(p.reel.gone); w.f32(p.reel.speed); w.u8(n); for (let i = 0; i < n; i++) w.at(p.reel.path[i]); if (p.reel.hook) w.at(p.reel.hook); }
}
function getState(r: Reader): (p: Player) => void {
  const S: Record<string, unknown> = {}; for (const k of NUMBERS) S[k] = r.f32(); const early = {} as Player['early']; for (const k of EARLY) early[k] = r.f32(); const f = r.u16(); FLAGS.forEach((k, i) => { S[k] = !!(f & (1 << i)); }); for (const k of SMALL) S[k] = r.u8(); const n = r.u8(), mags = Array.from({ length: n }, () => r.u8()), spare = Array.from({ length: n }, () => r.u16()), rested = Array.from({ length: n }, () => r.f32()), has = r.u8();
  S.mantle = has & 1 ? { t: r.f32(), from: r.at(), to: r.at() } : null; S.cling = has & 2 ? { x: r.f32(), y: r.f32(), z: r.f32() } : null; S.anchor = null; S.trail = []; S.reel = null; if (has & 4) { S.anchor = r.at(); const m = r.u8(); S.trail = Array.from({ length: m }, () => r.at()); }
  if (has & 8) { const gone = r.f32(), speed = r.f32(), m = r.u8(), path = Array.from({ length: m }, () => r.at()), at = [0]; for (let i = 1; i < m; i++) at.push(at[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z)); S.reel = { gone, speed, path, at, ...(has & 16 ? { hook: r.at(), low: !!(has & 32) } : {}) }; }
  return (p) => { Object.assign(p, S, { mags, spare, rested, early }); p.weapon = p.carry[p.slot] ?? p.carry[0]; };
}

/* ---------- what happened ---------- */
type Kind = /** 0 to 1 */ 'p' | 'n' | 'x' | 'v' | 'd' | 'h' | 'b' | 's' | 'I' | 'M';
/** Insanity never leaves this device */
type Sent = Exclude<GameEvent['type'], 'insanity'>;
const SHAPES: Record<Sent, [string, Kind][]> = {
  shield: [['who', 'n'], ['at', 'v'], ['left', 'p']], double: [['who', 'n'], ['what', 's'], ['by', 'n'], ['from', 'v'], ['to', 'v']], tremor: [['who', 'n'], ['at', 'v'], ['power', 'p']], foam: [['who', 'n'], ['what', 's'], ['at', 'v']], arm: [['who', 'n'], ['foe', 'n'], ['from', 'v'], ['to', 'v']], plate: [['who', 'n'], ['what', 's'], ['at', 'v']], seen: [['who', 'n'], ['foe', 'n'], ['at', 'v'], ['tall', 'p']],
  decoy: [['who', 'n'], ['at', 'v']], nape: [['who', 'n'], ['side', 'n']], swat: [['who', 'n'], ['at', 'v']],
  move: [['who', 'n'], ['what', 's'], ['speed', 'h']], shot: [['who', 'n'], ['impacts', 'I']], round: [['who', 'n'], ['from', 'v']], bounce: [['at', 'v'], ['speed', 'h']], boom: [['at', 'v']], zap: [['at', 'v']], pickup: [['who', 'n'], ['what', 's']], toss: [['who', 'n'], ['kind', 's']], land: [['kind', 's'], ['at', 'v'], ['speed', 'h']], flash: [['at', 'v']], crunch: [['who', 'n'], ['at', 'v']], smoke: [['at', 'v']], hook: [['who', 'n'], ['at', 'v']], beep: [['at', 'v']],
  pulse: [['who', 'n'], ['hit', 'n'], ['from', 'v'], ['dir', 'd'], ['far', 'h']], hurt: [['who', 'n'], ['by', 'n'], ['amount', 'n'], ['from', 'v']], hit: [['by', 'n'], ['head', 'b'], ['kill', 'b'], ['target', 'b'], ['distance', 'h'], ['how', 'n']], kill: [['who', 'n'], ['by', 'n'], ['head', 'b'], ['weapon', 's'], ['dir', 'd'], ['at', 'v'], ['distance', 'h'], ['points', 'x'], ['medals', 'M']], spawn: [['who', 'n']], target: [['index', 'n'], ['up', 'b']], phase: [['phase', 's']], streak: [['who', 'n'], ['kind', 's'], ['what', 's']], strafe: [['who', 'n'], ['kind', 's'], ['from', 'v'], ['to', 'v']],
  lock: [['what', 's'], ['who', 'n'], ['site', 'n'], ['at', 'v'], ['won', 'n'], ['why', 's']], medal: [['who', 'n'], ['medal', 's'], ['points', 'x']], ladder: [['what', 's'], ['who', 'n'], ['step', 'n']], upgrade: [['what', 's'], ['stage', 'n']],
};
const TYPES = Object.keys(SHAPES) as Sent[];
/** every word that can be in an event, so each one costs a single byte */
export const WORDS = [...new Set(['', 'ground', /* what a bullet can hit that isn't metal */ 'foam', 'shield', 'double', 'crate', 'barrier', 'pallets', 'round', 'warmup', 'live', 'over', 'ammo', 'knife', 'Frag', 'Virtual Bucker', 'Knife', 'Throwing knife', 'Thermite', 'Landmine', 'Broken glass', 'jump', 'land', 'hardland', 'slide', 'mantle', 'winded', 'reload', 'reloaded', 'dry', 'swap', 'ready', 'rig', 'geared', 'gearoff', 'roll', 'stick', 'unstick', 'snap', 'snapped', 'boost', 'thud', ...EQUIPMENT.map((e) => e.id), ...Object.values(WEAPONS).map((w) => w.name), 'leap', ...GEARS.map((g) => g.name), ...STRIKE_KINDS, ...STREAKS.map((s) => s.name), 'call', 'down', 'Fell', 'folded', 'smashed', 'turned', 'foamcan', 'out', 'turn', 'hit', 'toss', 'bounce', 'grow', 'kit', 'radio', 'pump', 'softland', 'rocket', 'hook', 'hooked', 'unhook', 'nohook', 'go', 'key', 'given', 'drop', 'start', 'stop', 'encrypted', 'end', 'last', ...WHYS, 'encrypt', 'decrypt', 'up', 'won', 'ladder', 'rung', 'caught', 'gone', 'magplate', 'Digi-Charge', 'warn'])], WORD = new Map(WORDS.map((w, i) => [w, i]));
const MADE: readonly Look[] = SURFACES;
const HITS: Impact['hit'][] = ['world', 'player', 'target', 'sky'];
/** worth repeating until they say they have it. The rest is for show and is sent twice. */
export const matters = (e: GameEvent) => e.type === 'hurt' || e.type === 'hit' || e.type === 'kill' || e.type === 'spawn' || e.type === 'phase' || e.type === 'pulse' || e.type === 'streak' || e.type === 'decoy' || e.type === 'nape' || e.type === 'swat' || e.type === 'pickup' || e.type === 'hook' || e.type === 'lock' || e.type === 'medal' || e.type === 'ladder' || e.type === 'upgrade';
/** sound and hit marks that belong to one player only, or that they already played for themselves */
export const concerns = (e: GameEvent, id: number) => (e.type === 'tremor' || e.type === 'seen' ? e.who === id : e.type === 'ladder' ? e.what === 'knife' || e.what === 'won' || e.who === id : e.type === 'streak' ? e.what !== 'ready' || e.who === id : e.type === 'hurt' ? e.who === id || e.by === id : e.type === 'hit' ? e.by === id : e.type === 'nape' || e.type === 'pickup' ? e.who === id : e.type === 'move' && e.what === 'softland' ? false : e.type === 'decoy' || e.type === 'hook' || e.type === 'move' || e.type === 'shot' || e.type === 'toss' || e.type === 'round' || e.type === 'pulse' || e.type === 'spawn' ? e.who !== id : true);
function putEvent(w: Writer, e: GameEvent) {
  w.u8(TYPES.indexOf(e.type as Sent)); const E = e as unknown as Record<string, never>;
  for (const [k, t] of SHAPES[e.type as Sent]) { const v: any = E[k] ?? 0; if (t === 'n') w.u8(Math.max(0, Math.min(255, v < 0 ? 255 : Math.round(v)))); else if (t === 'p') w.u8(Math.max(0, Math.min(255, Math.round(v * 255)))); else if (t === 'x') w.u16(v); else if (t === 'v') w.at(v); else if (t === 'd') { w.i8(v.x * 60); w.i8(v.y * 60); w.i8(v.z * 60); } else if (t === 'h') w.u8(Math.max(0, Math.min(255, v * 4))); else if (t === 'b') w.u8(v ? 1 : 0); else if (t === 's') w.u8(WORD.get(v) ?? 0); else if (t === 'M') { w.u8(v.length); for (const m of v) w.u8(MEDALS.findIndex((x) => x.id === m)); } else { w.u8(v.length); for (const i of v as Impact[]) { w.at(i.to); w.u8((i.hit === 'shield' || i.hit === 'double' ? 3 : HITS.indexOf(i.hit)) | (i.out ? 4 : 0) | (MADE.indexOf(i.kind as Look) + 1) << 3); } } }
}
function getEvent(r: Reader): GameEvent {
  const type = TYPES[r.u8()], e: Record<string, unknown> = { type }; for (const [k, t] of SHAPES[type]) { let v: unknown; if (t === 'n') { v = r.u8(); if (v === 255) v = -1; } else if (t === 'p') v = r.u8() / 255; else if (t === 'x') v = r.u16(); else if (t === 'v') v = r.at(); else if (t === 'd') v = { x: r.i8() / 60, y: r.i8() / 60, z: r.i8() / 60 }; else if (t === 'h') v = r.u8() / 4; else if (t === 'b') v = !!r.u8(); else if (t === 's') v = WORDS[r.u8()]; else if (t === 'M') v = Array.from({ length: r.u8() }, () => MEDALS[r.u8()]?.id); else v = Array.from({ length: r.u8() }, () => { const to = r.at(), h = r.u8(), kind: string = MADE[(h >> 3) - 1] ?? '', hit = HITS[h & 3]; return { to, normal: { x: 0, y: 1, z: 0 }, hit: hit === 'sky' && (kind === 'shield' || kind === 'double') ? kind : hit, kind, ...(h & 4 ? { out: true } : {}) }; }); e[k] = v; } return e as unknown as GameEvent;
}

/* ---------- the picture of the match, host to player ---------- */
export interface Pose extends Vec3 { id: number; yaw: number; pitch: number; height: number; flags: number; /** which of their loadouts this is, counting up */ kit: number; /** goes up at every spawn, so nobody is drawn sliding from where they died */ life: number; /** what their GEAR is doing: see gearOut */ gear: [number, number] }
/** two small numbers for GEAR that is running: how much of a sleeve is left, how well a hood shows, where an arm points */
export const gearOut = (p: Player): [number, number] => (p.kit.gear === 'sleeve' ? [Math.ceil((p.guard / GX.sleeve.health) * 127), 0] : p.kit.gear === 'hood' ? [Math.round(p.veil * 127), 0] : p.kit.gear === 'arm' ? [Math.round((p.armYaw / Math.PI) * 127), Math.round((p.armPitch / Math.PI) * 127)] : p.kit.gear === 'knees' ? [p.roll > 0 ? Math.round(p.rollAll * 100) : 0, p.roll > 0 ? Math.round((1 - p.roll / p.rollAll) * 100) : 0] : p.kit.gear === 'winch' ? [p.reel ? 1 : 0, p.hooks] : [0, 0]);
export function gearIn(p: Player, [a, b]: [number, number], on: boolean) { const g = p.kit.gear; p.guard = on && g === 'sleeve' ? (a / 127) * GX.sleeve.health : 0; p.veil = on && g === 'hood' ? a / 127 : 1; if (g === 'arm') { p.armYaw = (a / 127) * Math.PI; p.armPitch = (b / 127) * Math.PI; } if (g === 'winch') p.hooks = on ? b : 0; if (g === 'knees' && on && a > 0 && p.roll > 0) { p.rollAll = a / 100; const r = p.rollAll * (1 - b / 100); /* the count runs by itself between packets */ if (Math.abs(p.roll - r) > 0.06) p.roll = Math.max(0.02, r); } }
/** GEAR standing about in the world */
export interface Screen extends Vec3 { id: number; who: number; yaw: number; health: number; age: number }
export interface Out { /** is your own GEAR still running, and its two numbers */ mine: boolean; own: [number, number]; doubles: Screen[]; foams: Foam[] }
function putOut(w: Writer, o: Out) {
  w.u8((o.mine ? 128 : 0) | Math.min(127, o.doubles.length)); w.u8(o.foams.length); w.i8(o.own[0]); w.i8(o.own[1]);
  for (const d of o.doubles) { w.u16(d.id); w.u8(d.who); w.at(d); w.angle(d.yaw); w.u8(Math.ceil(d.health * 255)); w.u8(Math.min(255, d.age * 10)); }
  for (const f of o.foams) { w.u16(f.id); w.u8(f.who); w.at(f); w.i8((f.yaw / Math.PI) * 127); w.u8(Math.round(f.left * 50)); w.u8(Math.round(f.right * 50)); w.u8(Math.round(f.high * 50)); w.u8(Math.ceil(f.health * 255)); w.u8(Math.min(255, f.age * 10)); w.u8(f.up.length); w.u8(f.up.reduce((n, v, i) => n | (v ? 1 << i : 0), 0)); }
}
function getOut(r: Reader): Out {
  const h = r.u8(), n = r.u8(), own: [number, number] = [r.i8(), r.i8()], doubles = Array.from({ length: h & 127 }, () => ({ id: r.u16(), who: r.u8(), ...r.at(), yaw: r.angle(), health: r.u8() / 255, age: r.u8() / 10 }));
  return { mine: h > 127, own, doubles, foams: Array.from({ length: n }, () => { const f = { id: r.u16(), who: r.u8(), ...r.at(), yaw: (r.i8() / 127) * Math.PI, left: r.u8() / 50, right: r.u8() / 50, high: r.u8() / 50, health: r.u8() / 255, age: r.u8() / 10 }, m = r.u8(), up = r.u8(); return { ...f, up: Array.from({ length: m }, (_, i) => !!(up & (1 << i))) }; }) };
}
/** Lockout as it stands. The clock travels with every picture anyway */
export interface LockNow { stage: number; first: number; round: number; site: number; dead: boolean; won: number; why: number; key: Vec3 & { who: number }; using: [who: number, seconds: number][] }
export const lockNow = (L: Lockout, players: Player[]): LockNow => ({ stage: STAGES.indexOf(L.stage), first: L.first, round: L.round, site: L.site, dead: L.dead, won: L.won, why: L.why ? WHYS.indexOf(L.why) + 1 : 0, key: L.key, using: players.filter((p) => p.using > 0).map((p) => [p.id, p.using]) });
function putLock(w: Writer, s: LockNow) { w.u8(s.stage | s.first << 2 | (s.dead ? 8 : 0) | (s.won + 1) << 4); w.u8(s.round); w.u8(s.site + 1 | s.why << 2); w.u8(s.key.who < 0 ? 256 + s.key.who : s.key.who); w.at(s.key); w.u8(s.using.length); for (const [id, t] of s.using) { w.u8(id); w.u8(t * 30); } }
function getLock(r: Reader): LockNow { const a = r.u8(), round = r.u8(), b = r.u8(), who = r.u8(); return { stage: a & 3, first: a >> 2 & 1, dead: !!(a & 8), won: (a >> 4 & 3) - 1, round, site: (b & 3) - 1, why: b >> 2 & 7, key: { who: who === 255 ? LYING : who === 254 ? SPENT : who, ...r.at() }, using: Array.from({ length: r.u8() }, () => [r.u8(), r.u8() / 30] as [number, number]) }; }
export const LOOK = ['alive', 'grounded', 'crouching', 'sprinting', 'sliding', 'rolling', 'aiming', 'reloading', 'knifing', 'geared', 'rigging', 'holding', 'clinging', 'safe', 'second', 'thrown', 'blade'] as const;
const GEARED = 1 << LOOK.indexOf('geared');
export const look = (p: Player) => [p.alive, p.grounded, p.crouching, p.sprinting, p.slide > 0, p.roll > 0, p.aim > 0.5, p.reload > 0, p.knife > 0, p.active > 0, p.rig >= 0, p.ready >= 0, !!p.cling || p.climb > 0, p.protection > 0, p.slot > 0, p.shove > 0, p.blade].reduce((n, v, i) => n | (v ? 1 << i : 0), 0);
export interface Item extends Vec3 { id: number; /** a piece of equipment, 'round' or 'ammo' */ kind: string; /** whose. For ammo, what is attached to the gun (see packParts) */ who: number; /** which way it points. For ammo, which gun and camo */ a: number; b: number }
export type Happened = [n: number, age: number, e: GameEvent];
export const GUNS = Object.keys(WEAPONS), PAINTS: Camo[] = [...CAMOS.map(([c]) => c), ...PATTERNS.flatMap(([p]) => FINISHES.map(([f]) => (p + f) as Camo)), /* new ones go last: a place in this list is what gets sent */ ...MARKS.map(([c]) => c), ...RARES.map(([c]) => c), ...DROPS.map(([c]) => c)];
export interface Snap { tick: number; /** newest command of yours it includes */ seq: number; health: number; /** seconds of blindness and of walking on glass left */ blind: number; slowed: number; /** Mag Plate: seconds of feet held down left */ drag: number; /** your killstreak: kills so far, and what you have earned, two bits each */ streak: number; earned: number; bonus: number; clock: number; phase: number; scores: number[]; lock?: LockNow | null; /** Gun Ladder: the team that won, or -1 */ won?: number | null; poses: Pose[]; out: Out; moving: Item[]; /** what lies still, sent now and then */ still: Item[] | null; /** number, age in ticks and what it was */ events: Happened[]; fix: null | { id: number; /** the loadout it belongs to */ kit: number; put: (p: Player) => void } }
/** these fly higher than a millimetre count can reach, so they are sent at a quarter of the size */
const HIGH = new Set<string>(STRIKE_KINDS);
const items = (w: Writer, list: Item[]) => { w.u8(Math.min(255, list.length)); for (const i of list.slice(0, 255)) { w.u16(i.id & 65535); w.u8(WORD.get(i.kind) ?? 0); if (i.kind === 'ammo') w.u16(i.who); else w.u8(i.who); w.at(HIGH.has(i.kind) ? { x: i.x / 4, y: i.y / 4, z: i.z / 4 } : i); w.u8(i.a & 255); w.u8(i.b & 255); } }, unitems = (r: Reader): Item[] => Array.from({ length: r.u8() }, () => { const id = r.u16(), kind = WORDS[r.u8()], i = { id, kind, who: kind === 'ammo' ? r.u16() : r.u8(), ...r.at(), a: r.u8(), b: r.u8() }; if (HIGH.has(i.kind)) { i.x *= 4; i.y *= 4; i.z *= 4; } return i; });
export function putSnap(s: Omit<Snap, 'fix'>, fix: null | { id: number; kit: number; p: Player }, /** filled with the numbers of events that did not fit */ left: number[] = []): Uint8Array {
  const w = new Writer(); w.u8(2); w.u32(s.tick); w.u32(s.seq); w.u8(Math.ceil(Math.max(0, s.health))); w.u8(Math.min(255, s.blind * 50)); w.u8(Math.min(255, s.slowed * 100)); w.u8(Math.min(255, s.drag * 100)); w.u8(Math.min(255, s.streak)); w.u8(s.earned & 63); w.u8(s.bonus); w.u16(Math.min(65535, Math.max(0, s.clock * 10))); w.u8(s.phase | (s.still ? 4 : 0) | (fix ? 8 : 0) | (s.lock ? 16 : 0) | (s.won != null ? 32 : 0)); w.u8(s.scores.length); for (const n of s.scores) w.u8(n); if (s.lock) putLock(w, s.lock); if (s.won != null) w.u8(s.won & 255);
  w.u8(s.poses.length); for (const p of s.poses) { w.u8(p.id | (p.life & 7) << 5); w.u16(p.flags & 0xffff); w.u8(p.flags >>> 16); w.at(p); w.angle(p.yaw); w.i8(p.pitch * 80); w.u8(p.height * 100); w.u8(p.kit); if (p.flags & GEARED) { w.i8(p.gear[0]); w.i8(p.gear[1]); } } putOut(w, s.out); items(w, s.moving); if (s.still) items(w, s.still); if (fix) { w.u8(fix.id); w.u8(fix.kit); putState(w, fix.p); }
  // the most important first; anything that will not fit in one packet waits for the next
  const fit: Happened[] = []; const probe = new Writer(); for (const e of [...s.events].sort((a, b) => +matters(b[2]) - +matters(a[2]))) { const had = probe.n; probe.u16(0); probe.u8(0); putEvent(probe, e[2]); if (probe.n + w.n > 1150) { probe.n = had; break; } fit.push(e); }
  if (fit.length < s.events.length) { const in_ = new Set(fit.map((e) => e[0])); for (const e of s.events) if (!in_.has(e[0])) left.push(e[0]); } fit.sort((a, b) => a[0] - b[0]); w.u8(fit.length); for (const [n, age, e] of fit) { w.u16(n & 65535); w.u8(Math.min(255, age)); putEvent(w, e); } return w.done();
}
export function getSnap(a: Uint8Array): Snap | null {
  try {
    const r = new Reader(a); if (r.u8() !== 2) return null; const tick = r.u32(), seq = r.u32(), health = r.u8(), blind = r.u8() / 50, slowed = r.u8() / 100, drag = r.u8() / 100, streak = r.u8(), earned = r.u8(), bonus = r.u8(), clock = r.u16() / 10, f = r.u8(), scores = Array.from({ length: r.u8() }, () => r.u8()), lock = f & 16 ? getLock(r) : null, crown = f & 32 ? r.u8() : null, won = crown === 255 ? -1 : crown, poses = Array.from({ length: r.u8() }, () => { const h = r.u8(), flags = r.u16() | (r.u8() << 16), at = r.at(); return { id: h & 31, life: h >> 5, flags, ...at, yaw: r.angle(), pitch: r.i8() / 80, height: r.u8() / 100, kit: r.u8(), gear: (flags & GEARED ? [r.i8(), r.i8()] : [0, 0]) as [number, number] }; }), out = getOut(r), moving = unitems(r), still = f & 4 ? unitems(r) : null, fix = f & 8 ? { id: r.u8(), kit: r.u8(), put: getState(r) } : null, events: Happened[] = Array.from({ length: r.u8() }, () => [r.u16(), r.u8(), getEvent(r)]);
    return { tick, seq, health, blind, slowed, drag, streak, earned, bonus, clock, phase: f & 3, scores, lock, won, poses, out, moving, still, events, fix };
  } catch { return null; }
}
export const PHASES = ['warmup', 'live', 'over'] as const;
