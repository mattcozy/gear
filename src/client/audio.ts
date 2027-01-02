// Plays the match's sounds and places them in the world. They are rendered by tools/sfx/sfx.py; the menu theme is in music.ts.
import strip from '../audio/sfx.json';
import stripUrl from '../audio/sfx.m4a?url';
import strip2 from '../audio/guns.json';
import strip2Url from '../audio/guns.m4a?url';
import strip3 from '../audio/strikes.json';
import strip3Url from '../audio/strikes.m4a?url';
import strip4 from '../audio/gear.json';
import strip4Url from '../audio/gear.m4a?url';
import strip5 from '../audio/strgr.json';
import strip5Url from '../audio/strgr.m4a?url';
import strip6 from '../audio/kit.json';
import strip6Url from '../audio/kit.m4a?url';
import tubes from '../audio/tube.json';
import tubesUrl from '../audio/tube.m4a?url';
import four from '../audio/four.json';
import fourUrl from '../audio/four.m4a?url';
import three from '../audio/three.json';
import threeUrl from '../audio/three.m4a?url';
import lock from '../audio/lock.json';
import ladder from '../audio/ladder.json';
import ladderUrl from '../audio/ladder.m4a?url';
import insane from '../audio/insane.json';
import insaneUrl from '../audio/insane.m4a?url';
import lockUrl from '../audio/lock.m4a?url';
import townTakes from '../audio/town.json';
import townUrl from '../audio/town.m4a?url';
import blows from '../audio/hits.json';
import blowsUrl from '../audio/hits.m4a?url';
import lobbyUrl from '../audio/cues/lobby.m4a?url';
import leaveUrl from '../audio/cues/leave.m4a?url';
import plates from '../audio/plate.json';
import platesUrl from '../audio/plate.m4a?url';
import { fetchTape, openTape } from './tape';
import type { Vec3 } from '../sim/solid';

const TAPES = { lobby: lobbyUrl, leave: leaveUrl }, held = new Map<string, AudioBuffer>(), asking = new Map<string, Promise<AudioBuffer | null>>();
/** one short rendered sound in your own ears, unpacked the first time it is asked for. Gain 0 only gets it ready; too late is not played */
function cueTape(name: keyof typeof TAPES, gain: number) {
  if (!ac) return; const c = ac, asked = performance.now(), play = (b: AudioBuffer | null) => { const o = near(undefined, 1, 0); if (!gain || !b || !o || performance.now() - asked > 1500) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g).connect(o.node); s.start(o.t); s.onended = () => g.disconnect(); };
  const b = held.get(name); if (b) return play(b); let q = asking.get(name); if (!q) { q = openTape(c, TAPES[name], name).then((x) => { held.set(name, x); return x; }).catch(() => { asking.delete(name); return null; }); asking.set(name, q); } void q.then(play);
}
let ac: AudioContext | null = null, master: GainNode, echo: GainNode, noiseBuf: AudioBuffer, volume = 0.8;
const ear = { x: 0, y: 0, z: 0, yaw: 0 };
export function setVolume(v: number) { volume = v; if (ac) master.gain.setTargetAtTime(v * 0.62, ac.currentTime, 0.02); }
export const context = () => (ac && ac.state === 'running' ? ac : null);
export function setEar(p: Vec3, yaw: number) { Object.assign(ear, p, { yaw }); }

/** browsers only allow sound after a tap or key press */
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume().catch(() => {}); return; }
  const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return;
  try { const s = (navigator as any).audioSession; if (s) s.type = 'playback'; } catch { /* older iOS */ }
  ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.009; comp.release.value = 0.12; // slow enough to let the front of a gunshot through whole
  const edge = ac.createWaveShaper(), bend = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6; bend[i] = Math.tanh(x) / Math.tanh(1.6); } edge.curve = bend; // what does go over the top turns to grit, not crackle
  master = ac.createGain(); master.gain.value = volume * 0.62; master.connect(comp).connect(edge).connect(ac.destination); void thread(ac);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // the yard's echo: slaps off the container stacks, then a wide outdoor tail
  const len = Math.floor(ac.sampleRate * 1.7), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ac.sampleRate, k = Math.exp(-t * 4.6) * (t < 0.045 ? 0 : 0.32); lp += ((Math.random() * 2 - 1) - lp) * (0.5 * Math.exp(-t * 1.6) + 0.06); x[i] = lp * k; } for (const [t, g] of [[0.071, 0.85], [0.118, 0.6], [0.19, 0.5], [0.31, 0.32], [0.47, 0.18]]) { const at = Math.floor((t + ch * 0.009) * ac.sampleRate); for (let i = 0; i < 260; i++) x[at + i] += (Math.random() * 2 - 1) * g * Math.exp(-i / 70); } }
  const conv = ac.createConvolver(); conv.buffer = ir; echo = ac.createGain(); echo.gain.value = 0.5; echo.connect(conv).connect(master);
  // quiet harbour air
  const air = ac.createBufferSource(); air.buffer = noiseBuf; air.loop = true; const af = ac.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 260; const ag = ac.createGain(); ag.gain.value = 0.02; air.connect(af).connect(ag).connect(master); air.start();
  void ac.resume().catch(() => {});
}

interface Out { node: AudioNode; wet: AudioNode; t: number; far: number }
/** where a sound comes out: straight to you, or placed in the world with distance and direction */
function place(at?: Vec3, reach = 45, wet = 0.25): Out | null {
  if (!ac || ac.state !== 'running') return null; const g = ac.createGain(), w = ac.createGain(); w.gain.value = wet; w.connect(echo);
  if (!at) { g.connect(master); g.connect(w); return { node: g, wet: w, t: ac.currentTime, far: 0 }; }
  const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, at.y - ear.y, dz), far = Math.min(1, d / reach); if (far >= 1) return null;
  const side = dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw), front = -dx * Math.sin(ear.yaw) - dz * Math.cos(ear.yaw);
  const pan = ac.createStereoPanner(); pan.pan.value = Math.max(-0.85, Math.min(0.85, d < 0.5 ? 0 : (side / d) * 0.9)); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = (15000 * (1 - far) ** 2 + 700) * (front < 0 ? 0.7 : 1);
  g.gain.value = (1 - far) ** 1.7; g.connect(lp).connect(pan).connect(master); g.connect(w); return { node: g, wet: w, t: ac.currentTime + d / 340, far };
}
/* ---------- the recordings. One strip, made by tools/sfx/sfx.py, cut up here ---------- */
type Take = [at: number, long: number];
const REELS = [strip, strip2, strip3, strip4, strip5, strip6, tubes, four, lock, blows, ladder, townTakes, plates, three, insane] as unknown as Record<string, Take[]>[], last: Record<string, number> = {};
const tapes: (AudioBuffer | null)[] = REELS.map(() => null), shifts = REELS.map(() => 0);
// fetched with the page, unpacked at the first tap
const URLS = [stripUrl, strip2Url, strip3Url, strip4Url, strip5Url, strip6Url, tubesUrl, fourUrl, lockUrl, blowsUrl, ladderUrl, townUrl, platesUrl, threeUrl, insaneUrl], NAMES = ['sfx', 'guns', 'strikes', 'gear', 'strgr', 'kit', 'tube', 'four', 'lock', 'hits', 'ladder', 'town', 'plate', 'three', 'insane'], /** Insanity's own are only fetched when a run begins */ LATE = NAMES.indexOf('insane'), reels: Promise<ArrayBuffer | null>[] = URLS.map((u, i) => (i === LATE ? Promise.resolve(null) : fetchTape(u, NAMES[i]).catch(() => null)));
const thread = (c: AudioContext) => Promise.all(URLS.map((_, i) => (i === LATE ? undefined : load(c, i)))); let asked = false, looping: { s: AudioBufferSourceNode; g: GainNode } | null = null;
async function load(c: AudioContext, k: number) {
  const b = await openTape(c, URLS[k], NAMES[k], await reels[k]).catch(() => null); if (!b) return;
  // some decoders add a sliver of silence at the front. There's a click at exactly 0.1 seconds: see where it landed
  const d = b.getChannelData(0), n = Math.floor(b.sampleRate * 0.35); let i = 0; while (i < n && Math.abs(d[i]) < 0.4) i++; shifts[k] = i < n ? i / b.sampleRate - 0.1 : 0; tapes[k] = b;
}
/** a low knock: a tone that falls as it dies */
function thump(o: Out | null, from: number, to: number, long: number, gain: number, when = 0) { if (!o || !ac) return; const s = ac.createOscillator(), g = ac.createGain(), t = o.t + when; s.frequency.setValueAtTime(from, t); s.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + long); s.connect(g).connect(o.node); s.start(t); s.stop(t + long + 0.02); }
/** air through a gap: noise round one pitch, `swell` of the way to its loudest */
function hush_(o: Out | null, pitch: number, q: number, long: number, gain: number, swell = 0.03, when = 0) { if (!o || !ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = o.t + when; s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = pitch; f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + long * swell + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + long); s.connect(f).connect(g).connect(o.node); s.start(t, Math.random() * 0.6); s.stop(t + long + 0.02); }
/** a pane let go: the crack of it, then pieces ringing as they land */
function shatter(o: Out | null, much: number) { hush_(o, 5200, 0.9, 0.11, 0.8 * much, 0.02); hush_(o, 3100, 1.4, 0.24, 0.26 * much, 0.04, 0.02); for (let i = 0; i < 5; i++) { const f = 2700 + Math.random() * 2900; thump(o, f, f * 0.96, 0.05 + Math.random() * 0.06, 0.07 * much, 0.05 + i * 0.045 + Math.random() * 0.05); } }
interface How { /** take the edge off: nothing above this many hertz */ soft?: number; when?: number; rate?: number; wander?: number; cut?: number }
/** Last Call's mower two streets off, Bella's oven, the neon over the back bar, and the box beside the turntable */
const TOWN = [{ name: 'tn_mower', at: { x: 24, y: 3, z: 38 }, reach: 85, gain: 0.2, every: 2.5 }, { name: 'tn_oven', at: { x: -17.8, y: 1.2, z: 6.8 }, reach: 11, gain: 0.4, every: 2.5 }, { name: 'tn_neon', at: { x: 17, y: 3, z: -6.5 }, reach: 8, gain: 0.16, every: 2.5 }, { name: 'tn_works', at: { x: -5.9, y: 1, z: -0.5 }, reach: 15, gain: 0.34, every: 3.5 }], townT = [0, 0.6, 1.1, 1.7]; let birdT = 1;
/** play one take, never the same one twice running, at a slightly different speed each time */
function hit(o: Out | null, name: string, gain = 1, { when = 0, rate = 1, wander = 0.04, cut = 0, soft = 0 }: How = {}) {
  const k = Math.max(0, REELS.findIndex((r) => r[name])), tape = tapes[k], shift = shifts[k]; if (!o || !tape || !ac) return; const all = REELS[k][name]; if (!all) return; let i = Math.floor(Math.random() * all.length); if (all.length > 1 && i === last[name]) i = (i + 1) % all.length; last[name] = i;
  const [at, long] = all[i], s = ac.createBufferSource(), g = ac.createGain(), t = o.t + when, r = rate * (1 + (Math.random() - 0.5) * 2 * wander), play = cut ? Math.min(cut, long / r) : long / r; s.buffer = tape; s.playbackRate.value = r; g.gain.setValueAtTime(gain, t); if (cut && cut < long / r) { g.gain.setValueAtTime(gain, t + play * 0.7); g.gain.linearRampToValueAtTime(0, t + play); }
  if (soft) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = soft; q.Q.value = 0.4; s.connect(q).connect(g).connect(o.node); } else s.connect(g).connect(o.node); s.start(t, Math.max(0, at + shift - 0.001), long + 0.002);
}
/** at a place in the world, or in your own ears */
const near = (at: Vec3 | undefined, reach: number, wet: number) => place(at, reach, wet);
const GUNS: Record<string, [name: string, reach: number, wet: number, gain: number]> = { amx27: ['rifle', 110, 0.3, 0.8], pistol: ['pistol', 90, 0.25, 0.8], ripper: ['ripper', 32, 0.04, 0.85], '769': ['shotgun', 115, 0.45, 1], snpr67: ['sniper', 150, 0.7, 1], bucker: ['thump', 70, 0.25, 0.95],
  m4: ['m4', 110, 0.3, 0.78], warmonger: ['warmonger', 118, 0.35, 0.9], kar98: ['kar98', 145, 0.65, 1], ruin: ['ruin', 118, 0.35, 0.82], mp60: ['mp60', 125, 0.4, 0.9], quad: ['quad', 115, 0.45, 1], fpsmc: ['fpsmc', 95, 0.22, 0.78], famas: ['famas', 112, 0.28, 0.78], an94: ['an94', 116, 0.33, 0.84], intermission: ['intermission', 170, 0.8, 1], strgr: ['strgr', 85, 0.2, 0.74],
  corkscrew: ['corkscrew', 98, 0.24, 0.64], landlord: ['landlord', 120, 0.48, 1], eviction: ['eviction', 130, 0.5, 0.95],
  tally: ['tally', 112, 0.3, 0.86], slowburn: ['slowburn', 122, 0.38, 0.8], opinion: ['opinion', 145, 0.6, 0.92], lastword: ['lastword', 105, 0.4, 0.95],
  hammer50: ['hammer50', 180, 0.8, 1], squeaker: ['squeaker', 96, 0.22, 0.66], arma22: ['arma22', 122, 0.45, 1] };
/** worked by hand after your own shot */
const WORKED: Record<string, [name: string, gain: number, when: number][]> = { landlord: [['ll_open', 0.6, 0.19], ['ll_shut', 0.65, 0.36]] };
const RIG_LOUD = 0.75;

/** the six newer GEAR: how far each sound carries, how much of the place answers, how loud, and how much it varies */
const DEVICES: Record<string, [reach: number, wet: number, gain: number, wander?: number]> = {
  sleeve_hit: [34, 0.1, 0.85, 0.07], sleeve_fold: [18, 0.05, 0.75], sleeve_break: [44, 0.2, 1], double_out: [20, 0.05, 0.7], double_loop: [17, 0.02, 0.34, 0.01], double_turn: [12, 0.02, 0.5], double_hit: [28, 0.06, 0.7, 0.08], double_down: [32, 0.1, 0.85], hood_off: [14, 0.02, 0.6], ear_step: [60, 0.02, 0.3, 0.06],
  foam_toss: [16, 0.02, 0.7], foam_grow: [36, 0.12, 0.95], foam_hit: [30, 0.06, 0.8, 0.09], foam_down: [40, 0.2, 1], arm_shot: [60, 0.16, 0.62, 0.05], arm_servo: [14, 0.02, 0.42, 0.12], arm_fold: [16, 0.03, 0.7], winch_fire: [52, 0.14, 0.95, 0.03], winch_stop: [36, 0.1, 0.9, 0.03], winch_free: [34, 0.08, 0.8, 0.03], winch_miss: [10, 0.02, 0.7, 0.03], smoke_pop: [48, 0.2, 0.9, 0.03],
  plate_down: [40, 0.14, 0.9, 0.03], plate_caught: [30, 0.08, 0.85, 0.06], plate_gone: [24, 0.06, 0.7], specs_pulse: [1, 0.05, 0.55, 0.03], specs_off: [8, 0.02, 0.6],
};

/** Lockout: how far each carries, how much of the place answers, how loud */
const LOCKS: Record<string, [reach: number, wet: number, gain: number]> = { key: [22, 0.08, 0.75], drop: [30, 0.12, 0.8], in: [34, 0.15, 0.85], work: [27, 0.1, 0.5], undo: [27, 0.1, 0.5], off: [26, 0.1, 0.7], lock: [90, 0.35, 0.9], beat: [44, 0.15, 0.6], slam: [130, 0.55, 1], open: [80, 0.3, 0.85], round: [1, 0.2, 0.6] };
export const sound = {
  /** without a place it is in your own ears. work and undo last a second: play them end to end */
  /** `k` runs from 0 at the bottom to 1 at the top: an octave of climb */
  /** Insanity: fetch its strip. Safe to call again */
  insaneReady() { if (asked || !ac) return; asked = true; const c = ac; reels[LATE] = fetchTape(insaneUrl, 'insane').catch(() => null); void load(c, LATE).then(() => { if (!tapes[LATE]) asked = false; }); },
  insane(name: 'tick' | 'chip' | 'step' | 'perk' | 'gear' | 'lost' | 'time' | 'power' | 'clock' | 'still' | 'surge' | 'over', k = 0) { const up = name === 'tick' || name === 'chip' || name === 'step'; hit(near(undefined, 1, name === 'over' || name === 'surge' ? 0.3 : 0.06), 'in_' + name, { tick: 0.34, chip: 0.3, clock: 0.5, step: 0.62 }[name as string] ?? 0.72, { wander: 0, rate: up ? 2 ** (k * 1.1 - 0.2) : 1 }); },
  /** who is coming, from where they are */
  warn(kind: 'infantry' | 'runner' | 'armored' | 'shield' | 'sapper' | 'elite', at: Vec3) { if (kind !== 'infantry') hit(near(at, kind === 'elite' ? 90 : 48, 0.3), 'in_' + kind, kind === 'elite' ? 0.95 : 0.7, { wander: 0.05 }); },
  /** overtime's loop, on or off */
  drive(on: boolean) {
    if (!on) { if (looping && ac) { looping.g.gain.setTargetAtTime(0, ac.currentTime, 0.15); looping.s.stop(ac.currentTime + 0.8); } looping = null; return; } const b = tapes[LATE], o = near(undefined, 1, 0); if (looping || !b || !ac || !o) return; const [at, long] = (insane as unknown as Record<string, Take[]>).in_drive[0], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = at + shifts[LATE]; s.loopEnd = at + shifts[LATE] + long; g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.linearRampToValueAtTime(0.42, ac.currentTime + 0.5); s.connect(g).connect(o.node); s.start(0, at + shifts[LATE]); looping = { s, g };
  },
  ladder(name: 'up' | 'down' | 'knife', k = 0) { hit(near(undefined, 1, name === 'knife' ? 0.25 : 0.05), 'ld_' + name, name === 'knife' ? 0.8 : 0.72, { wander: 0, rate: 2 ** (k - 0.25) }); },
  lock(name: string, at?: Vec3, gain = 1, rate = 1) { const [reach, wet, loud] = LOCKS[name]; hit(near(at, reach, wet), 'lk_' + name, loud * gain, { wander: name === 'work' || name === 'undo' ? 0 : 0.015, rate }); },
  device(name: string, at?: Vec3, gain = 1) { const d = DEVICES[name]; if (d) hit(near(at, d[0], d[1]), name, d[2] * gain, { wander: d[3] ?? 0.02 }); },
  /** through a silencer: the same gun with its crack taken off, a short cough of gas, and the weight of the action slamming home */
  hush(gun: string, at?: Vec3) {
    const o = near(at, 26, at ? 0.05 : 0.03); if (!o || !ac) return; const [name, , , gain] = GUNS[gun] ?? GUNS.amx27, t = o.t, big = gun === 'snpr67' || gun === 'kar98' || gun === 'quad' || gun === 'landlord' || gun === 'arma22' || gun === 'opinion' || gun === 'intermission' ? 1.3 : gun === 'pistol' || gun === 'fpsmc' || gun === 'strgr' || gun === 'squeaker' ? 0.8 : 1, lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(320, t + 0.09); g.gain.value = 0.42 * gain; lp.connect(g).connect(o.node); hit({ ...o, node: lp }, name, 1, { wander: 0.03, cut: 0.16 * big });
    const cough = ac.createBufferSource(), cf = ac.createBiquadFilter(), cg = ac.createGain(); cough.buffer = noiseBuf; cf.type = 'bandpass'; cf.frequency.value = 1900 / big; cf.Q.value = 0.8; cg.gain.setValueAtTime(0.3, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.07 * big); cough.connect(cf).connect(cg).connect(o.node); cough.start(t, Math.random()); cough.stop(t + 0.1);
    const thump = ac.createOscillator(), tg = ac.createGain(); thump.frequency.setValueAtTime(128 / big, t); thump.frequency.exponentialRampToValueAtTime(46, t + 0.07); tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(0.75, t + 0.004); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.12 * big); thump.connect(tg).connect(o.node); thump.start(t); thump.stop(t + 0.18);
    hit(o, 'hv_in', 0.3 * big, { rate: 1.45 / big, wander: 0.05, cut: 0.09, when: 0.012 }); if (!at && gun === 'snpr67') hit(o, 'bolt', 0.6, { when: 0.4, wander: 0.02 }); if (!at && gun === 'kar98') { hit(o, 'kar_open', 0.7, { when: 0.27, wander: 0.02 }); hit(o, 'kar_close', 0.7, { when: 0.66, wander: 0.02 }); } if (!at && gun === 'intermission') { hit(o, 'int_open', 0.8, { when: 0.24, rate: 1.25, wander: 0.02 }); hit(o, 'int_close', 0.8, { when: 0.5, rate: 1.25, wander: 0.02 }); } if (!at) for (const [k, l, when] of WORKED[gun] ?? []) hit(o, k, l, { when, wander: 0.02 });
  },
  /** attachments: a round drawn into the magazine, and the bipod's legs snapping down or folding away */
  feed(at?: Vec3) { hit(near(at, 10, 0.02), 'shellin', 0.4, { rate: 1.5, cut: 0.09 }); }, legs(down: boolean, at?: Vec3) { hit(near(at, 14, 0.03), down ? 'hv_in' : 'hv_out', 0.42, { rate: down ? 1.25 : 1.4, cut: 0.16 }); },
  /** the Liquid Lens taking up its squeeze: a soft, low swell, only in your own ears */
  bend() { const o = near(undefined, 1, 0); if (!o || !ac) return; const s = ac.createOscillator(), g = ac.createGain(), t = o.t; s.type = 'triangle'; s.frequency.setValueAtTime(70, t); s.frequency.linearRampToValueAtTime(122, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.12); g.gain.linearRampToValueAtTime(0.0001, t + 0.55); s.connect(g).connect(o.node); s.start(t); s.stop(t + 0.6); },
  shoot(gun: string, at?: Vec3, quiet = false) { if (quiet) { sound.hush(gun, at); return; } const [name, reach, wet, gain] = GUNS[gun] ?? GUNS.amx27, o = near(at, reach, at ? wet * 1.4 : wet); hit(o, name, gain * (at ? 0.9 : 1), { wander: 0.03 }); if (!at && gun === 'snpr67') hit(o, 'bolt', 0.6, { when: 0.4, wander: 0.02 }); if (!at && gun === 'kar98') { hit(o, 'kar_open', 0.7, { when: 0.27, wander: 0.02 }); hit(o, 'kar_close', 0.7, { when: 0.66, wander: 0.02 }); } if (!at && gun === 'intermission') { hit(o, 'int_open', 0.8, { when: 0.24, rate: 1.25, wander: 0.02 }); hit(o, 'int_close', 0.8, { when: 0.5, rate: 1.25, wander: 0.02 }); } if (!at) for (const [k, l, when] of WORKED[gun] ?? []) hit(o, k, l, { when, wander: 0.02 }); },
  /** the gunship, played end to end for as long as it is up there */
  rotor(at: Vec3) { hit(near(at, 75, 0.2), 'rotor', 0.75, { wander: 0.01 }); }, cannon(at: Vec3) { hit(near(at, 120, 0.4), 'cannon', 0.85, { wander: 0.03 }); },
  roar(at?: Vec3) { hit(near(at, 120, 0.3), 'roar', at ? 0.9 : 0.55, { wander: 0.03 }); }, inbound() { hit(near(undefined, 1, 0.2), 'inbound', 0.5); }, split(at?: Vec3) { hit(near(at, 120, 0.4), 'split', 0.8); },
  /** the machines and the call-ins. skitter lasts 0.6 s, gallop 0.5, hum, sizzle and laser 1: play them on that beat and they join up. Without a place they are in your own ears */
  tablet(at?: Vec3) { hit(near(at, 16, 0.03), 'tablet', 0.75, { wander: 0.01 }); }, toss_beacon(at?: Vec3) { hit(near(at, 18, 0.04), 'toss_beacon', 0.75, { wander: 0.01 }); }, canister(at?: Vec3) { hit(near(at, 22, 0.06), 'canister', 0.85, { wander: 0.01 }); }, stray_shot(at?: Vec3) { hit(near(at, 70, 0.2), 'stray_shot', 0.7, { wander: 0.04 }); }, turret(at?: Vec3) { hit(near(at, 95, 0.3), 'turret', 0.8, { wander: 0.03 }); }, robot_cannon(at?: Vec3) { hit(near(at, 120, 0.45), 'robot_cannon', 0.95, { wander: 0.03 }); }, skitter(at?: Vec3) { hit(near(at, 26, 0.05), 'skitter', 0.6, { wander: 0.02 }); }, gallop(at?: Vec3) { hit(near(at, 42, 0.12), 'gallop', 0.85, { wander: 0.04 }); }, clamp(at?: Vec3) { hit(near(at, 34, 0.1), 'clamp', 0.95, { wander: 0.05 }); }, zap(at?: Vec3) { hit(near(at, 36, 0.12), 'zap', 0.75, { wander: 0.08 }); }, hum(at?: Vec3) { hit(near(at, 26, 0.05), 'hum', 0.5, { wander: 0 }); }, rail(at?: Vec3) { hit(near(at, 150, 0.7), 'rail', 1, { wander: 0.02 }); }, slam(at?: Vec3) { hit(near(at, 130, 0.5), 'slam', 1.15, { wander: 0.02 }); }, sizzle(at?: Vec3) { hit(near(at, 30, 0.05), 'sizzle', 0.55, { wander: 0 }); }, powerdown(at?: Vec3) { hit(near(at, 45, 0.15), 'powerdown', 0.85, { wander: 0.01 }); }, powerup(at?: Vec3) { hit(near(at, 45, 0.15), 'powerup', 0.8, { wander: 0.01 }); }, spike(at?: Vec3) { hit(near(at, 50, 0.2), 'spike', 0.9, { wander: 0.07 }); }, laser(at?: Vec3) { hit(near(at, 48, 0.2), 'laser', 0.75, { wander: 0 }); }, rise(at?: Vec3) { hit(near(at, 1000, 0.4), 'rise', 0.95, { wander: 0 }); }, collapse(at?: Vec3) { hit(near(at, 1000, 0.6), 'collapse', 1.2, { wander: 0 }); }, crate(at?: Vec3) { hit(near(at, 40, 0.12), 'crate', 0.85, { wander: 0.03 }); },
  /** a killstreak is yours: the cue, then its answer. And later, quietly, that it is still waiting */
  ready() { const o = near(undefined, 1, 0.12); hit(o, 'earned', 1, { wander: 0 }); hit(o, 'earned', 0.55, { wander: 0, when: 0.34 }); }, waiting() { hit(near(undefined, 1, 0.05), 'earned', 0.22, { wander: 0 }); },
  /** Into a lobby, and somebody else coming in: a pull of air, a heavy latch and one cold ping. Rendered by tools/sfx/lobby.py. `warm` only gets it ready */
  lobby(warm = false, gain = 1.15) { cueTape('lobby', warm ? 0 : gain); },
  /** somebody leaving the lobby: the ping falls away and the latch lets go */
  left(gain = 0.8) { cueTape('leave', gain); },
  /* GEAR Cases: the seal letting go, each card going past the line, and what came out, brighter the rarer it is */
  caseOpen() { const o = near(undefined, 1, 0.1); hush_(o, 2600, 1.2, 0.5, 0.2, 0.02); thump(o, 110, 42, 0.3, 0.8, 0.42); hit(o, 'sweep', 0.35, { wander: 0, when: 0.4 }); },
  caseTick(k = 1) { const o = near(undefined, 1, 0); thump(o, 2300 + k * 300, 1500, 0.022, 0.08 + k * 0.05); },
  caseWon(tier: number) { const o = near(undefined, 1, 0.12); hit(o, 'earned', 0.75, { wander: 0, rate: 0.9 + tier * 0.08 }); if (tier >= 2) hit(o, 'earned', 0.5, { wander: 0, when: 0.28, rate: 1.1 + tier * 0.06 }); if (tier >= 4) thump(o, 70, 36, 0.6, 0.9, 0.05); },
  earned() { hit(near(undefined, 1, 0.1), 'earned', 0.7, { wander: 0 }); }, called(mine: boolean, kind: string) { hit(near(undefined, 1, 0.15), !mine ? 'alarm' : kind === 'signal' ? 'sweep' : 'earned', mine ? 0.75 : 0.55, { wander: 0 }); }, sweep() { hit(near(undefined, 1, 0.1), 'sweep', 0.22, { wander: 0 }); },
  boom(at: Vec3) { const o = near(at, 140, 0.5); hit(o, 'boom', 1.25, { rate: 1 - (o?.far ?? 0) * 0.2 }); },
  bang(at: Vec3) { hit(near(at, 100, 0.5), 'bang', 1.1); },
  /** a Digi-Charge: a hard crack with the hum of a magnet pulse under it */
  digi(at: Vec3) { const o = near(at, 110, 0.5); hit(o, 'bang', 0.75, { rate: 1.35 }); hit(o, 'pulse', 1.3, { rate: 1.2 }); hit(near(at, 60, 0.3), 'zap', 1.1); },
  /* Augments: small sounds made here, close to your own body */
  beat(quick: number) { const o = near(undefined, 1, 0); thump(o, 62, 34, 0.13, 0.75 * quick); thump(o, 54, 30, 0.12, 0.5 * quick, 0.17); }, pump() { const o = near(undefined, 1, 0.02); hush_(o, 1900, 3, 0.16, 0.16); },
  breath() { const o = near(undefined, 1, 0.04); hush_(o, 620, 1.1, 1.1, 0.07, 0.35); hush_(o, 420, 1, 1.3, 0.05, 0.3, 1.3); },
  slap(at?: Vec3) { const o = near(at, 26, 0.12); hush_(o, 1500, 0.8, 0.07, 1); thump(o, 190, 70, 0.09, 0.9); hush_(o, 3100, 9, 0.13, 0.16, 0.02, 0.03); },
  nape(pan: number) { const o = near(pan ? { x: ear.x + Math.cos(ear.yaw) * pan, y: ear.y, z: ear.z - Math.sin(ear.yaw) * pan } : undefined, 40, 0); thump(o, 1250, 1130, 0.05, 0.13); thump(o, 1250, 1130, 0.05, 0.1, 0.09); },
  radio() { const o = near(undefined, 1, 0.05); hush_(o, 1700, 2.2, 0.5, 0.2, 0.02); for (let i = 0; i < 4; i++) hush_(o, 900 + Math.random() * 500, 14, 0.09, 0.7, 0.01, 0.12 + i * 0.1); },
  /** ears after a flashbang */
  ring(seconds: number) { hit(near(undefined, 1, 0), 'ring', 0.9, { wander: 0, cut: Math.min(3.6, seconds) }); },
  bounce(at: Vec3, speed: number) { hit(near(at, 26, 0.08), 'bounce', Math.min(0.8, 0.12 + speed / 22)); },
  land_(kind: string, at: Vec3, speed: number) { const o = near(at, 34, 0.1); if (kind === 'glass') hit(o, 'glass', 0.9); else if (kind === 'tknife') hit(o, 'stickknife', 0.85); else hit(o, 'bounce', Math.min(0.85, 0.2 + speed / 24)); },
  burning(at: Vec3) { hit(near(at, 28, 0.04), 'burning', 0.9, { wander: 0.12 }); },
  beep(at: Vec3) { hit(near(at, 20, 0.03), 'arm', 0.9); },
  crunch(at?: Vec3) { hit(near(at, 28, 0.05), 'crunch', 0.8); },
  knife(at?: Vec3) { hit(near(at, 15, 0.02), 'knife', 0.8, { wander: 0.08 }); }, stab() { hit(near(undefined, 1, 0.02), 'stab', 0.95); },
  pin() { hit(near(undefined, 1, 0.02), 'pin', 0.8); }, toss(at?: Vec3) { hit(near(at, 16, 0.02), 'toss', 0.7, { wander: 0.08 }); },

  /** heard, never in the way: your own and your team's stay under everything, an enemy's is clearer but still a dull thud */
  step(run: boolean, metal: boolean, at?: Vec3, mate = false) { hit(near(at, run ? 24 : 12, 0.05), metal ? 'stepmetal' : 'step', (run ? 1 : 0.5) * (!at ? 0.17 : mate ? 0.13 : 0.4) * (metal ? 0.6 : 1), { wander: 0.13, rate: run ? 0.94 : 0.88, soft: !at || mate ? 1100 : 1700 }); },
  splash(run: boolean, at?: Vec3) { hit(near(at, run ? 28 : 16, 0.1), 'splash', run ? 0.75 : 0.42, { wander: 0.1 }); },
  jump(at?: Vec3) { hit(near(at, 14, 0.02), 'jump', 0.6, { wander: 0.08 }); }, land(hard: boolean, at?: Vec3) { hit(near(at, hard ? 30 : 20, 0.06), hard ? 'hardland' : 'land', hard ? 0.95 : 0.6, { wander: 0.06 }); },
  /** Last Call: what the town sounds like when nobody is shooting. Each one that holds is laid half over the last */
  town(dt: number) { TOWN.forEach((s, i) => { if ((townT[i] -= dt) > 0) return; townT[i] = s.every; hit(near(s.at, s.reach, 0.04), s.name, s.gain, { wander: 0 }); }); if ((birdT -= dt) <= 0) { birdT = 2.5 + Math.random() * 6; const a = Math.random() * 6.28; hit(near({ x: Math.cos(a) * 16, y: 9, z: Math.sin(a) * 20 }, 60, 0.2), 'tn_bird', 0.16 + Math.random() * 0.12, { wander: 0.08 }); } },
  slide(at?: Vec3) { hit(near(at, 24, 0.05), 'slide', 0.75, { wander: 0.06 }); }, mantle(at?: Vec3) { hit(near(at, 16, 0.04), 'mantle', 0.7); }, roll(at?: Vec3) { hit(near(at, 24, 0.05), 'roll', 0.85); }, winded() { hit(near(undefined, 1, 0), 'winded', 0.9); },

  /** the clicks land with the hands: `total` is how long the reload takes */
  reload(total: number, at?: Vec3, style = 'mag', cues?: [at: number, name: string, gain: number][]) {
    const o = near(at, 17, 0.04), g = at ? 0.6 : 0.85; if (!o) return; if (cues) { for (const [t, name, k] of cues) hit(o, name, g * k, { when: total * t }); return; }
    if (style === 'break' || style === 'drum') { hit(o, 'open', g, { when: total * 0.12 }); for (let i = 0, n = style === 'drum' ? 6 : 2; i < n; i++) hit(o, 'shellin', g * 0.85, { when: total * (style === 'drum' ? 0.24 + i * 0.077 : 0.44 + i * 0.07) }); hit(o, 'close', g, { when: total * 0.86 }); return; }
    hit(o, 'magout', g, { when: total * 0.15 }); hit(o, 'magin', g, { when: total * 0.6 - 0.045 }); hit(o, 'charge', g * (style === 'pistol' ? 0.8 : 1), { when: total * 0.8 });
  },
  /** one piece of a gun, in your own ears */
  gun(name: string) { hit(near(undefined, 1, 0.03), name, 0.62, { wander: 0.02 }); },
  swap() { hit(near(undefined, 1, 0.02), 'swap', 0.75); }, dry() { hit(near(undefined, 1, 0), 'dry', 0.8); }, aim() { hit(near(undefined, 1, 0), 'aim', 0.6); }, ammo() { hit(near(undefined, 1, 0.02), 'ammo', 0.75); },

  impact(at: Vec3, kind: string) {
    const o = near(at, 28, 0.12); if (kind === 'glass') return shatter(o, 1); if (kind === 'cloth') { thump(o, 170, 62, 0.07, 0.7); return hush_(o, 760, 0.8, 0.07, 0.6); } if (kind === 'leaf') return hush_(o, 3400, 0.8, 0.1, 0.55); if (kind === 'plaster') { hit(o, 'hitwood', 0.5, { wander: 0.12, rate: 0.85, soft: 1900 }); return hush_(o, 1300, 0.7, 0.1, 0.4); }
    hit(o, kind === 'ground' || kind === 'barrier' ? 'hitstone' : kind === 'crate' || kind === 'pallets' ? 'hitwood' : 'hitmetal', 0.62, { wander: 0.12 });
  },
  /** the far side giving way: lower and looser than the hit, then what it knocked out pattering down */
  exit(at: Vec3, kind: string) {
    const o = near(at, 30, 0.14); if (kind === 'glass') return shatter(o, 1.2); const soft = kind === 'cloth' || kind === 'leaf', name = kind === 'barrier' ? 'hitstone' : kind === 'metal' ? 'hitmetal' : 'hitwood'; thump(o, soft ? 130 : 210, soft ? 55 : 62, 0.11, soft ? 0.5 : 0.95); hush_(o, kind === 'metal' ? 2300 : kind === 'leaf' ? 2900 : 950, 0.7, 0.17, soft ? 0.45 : 0.6);
    if (soft) return; hit(o, name, 0.5, { wander: 0.1, rate: 0.74, soft: kind === 'plaster' ? 1800 : 0 }); for (let i = 0; i < 4; i++) hush_(o, (kind === 'metal' ? 4200 : 2100) * (0.7 + Math.random() * 0.7), 6, 0.035, 0.4 - i * 0.07, 0.03, 0.16 + i * 0.075 + Math.random() * 0.05);
  },
  /** the winch pulling for this many seconds: one turn of the loop after another, cut off when it stops */
  winch(at: Vec3 | undefined, long: number) { for (let t = 0; t < long; t += 1.04) hit(near(at, 40, 0.06), 'winch_haul', at ? 0.7 : 0.55, { when: 0.08 + t, wander: 0, cut: Math.min(1.06, long - t) }); },
  whiz() { hit(near(undefined, 1, 0.06), 'whiz', 0.9, { wander: 0.14 }); }, target(at: Vec3) { hit(near(at, 60, 0.3), 'target', 0.9); },
  /** your own hits, in your own ears: into a body, into the head, or stopped by a shield. And the one that puts them down */
  /** `past`: it came through something first, so it lands duller, with the knock of the wall in front of it */
  hit(head: boolean, block = false, past = false) { const o = near(undefined, 1, 0), name = block ? 'ht_block' : head ? 'ht_head' : 'ht_body', gain = block ? 0.5 : head ? 0.66 : 0.62; if (!past || block) return hit(o, name, gain, { wander: 0.05 }); thump(o, 380, 150, 0.035, 0.34); hit(o, name, gain * 1.15, { wander: 0.05, rate: 0.9, soft: head ? 3000 : 1900, when: 0.028 }); },
  /** two down with one round: one deep thud, then a deeper one */
  collateral() { const o = near(undefined, 1, 0.1); thump(o, 118, 44, 0.2, 1); hush_(o, 420, 0.8, 0.09, 0.5); thump(o, 92, 31, 0.46, 1.25, 0.15); hush_(o, 300, 0.8, 0.16, 0.6, 0.03, 0.15); hit(o, 'ht_kill', 0.6, { wander: 0, rate: 0.72, when: 0.15, soft: 1400 }); },
  kill(head = false) { hit(near(undefined, 1, 0.06), head ? 'ht_killhead' : 'ht_kill', 0.82, { wander: 0.02 }); },
  hurt() { hit(near(undefined, 1, 0), 'hurt', 0.95, { wander: 0.08 }); }, died() { hit(near(undefined, 1, 0.2), 'died', 1); },

  /** putting GEAR on: the recordings are timed to the animations */
  rig(id: string, at?: Vec3) { hit(near(at, 19, 0.04), 'rig_' + id, RIG_LOUD * (at ? 0.75 : 1), { wander: 0 }); },
  geared(id: string, at?: Vec3) { if (id === 'snapback') hit(near(at, 22, 0.08), 'anchor', 0.8); }, gearoff() { hit(near(undefined, 1, 0.03), 'gearoff', 0.8); },
  spring(at?: Vec3) { hit(near(at, 36, 0.12), 'spring', 0.95); }, boost(at?: Vec3) { hit(near(at, 46, 0.15), 'boost', 0.85); }, stick(at?: Vec3) { hit(near(at, 25, 0.06), 'grip', 0.85); }, unstick(at?: Vec3) { hit(near(at, 20, 0.05), 'ungrip', 0.7); },
  pulse(at?: Vec3) { hit(near(at, 90, 0.4), 'pulse', 1.15); }, thud(at?: Vec3) { hit(near(at, 36, 0.15), 'thud', 1); }, jolt(at?: Vec3) { hit(near(at, 34, 0.06), 'jolt', 0.55); }, reel(at?: Vec3) { hit(near(at, 42, 0.12), 'reel', 0.85); }, snapped(at?: Vec3) { hit(near(at, 36, 0.12), 'snapped', 0.95); },

  tick() { hit(near(undefined, 1, 0), 'tick', 0.8, { wander: 0 }); }, go() { hit(near(undefined, 1, 0.1), 'go', 0.95, { wander: 0 }); }, over(won: boolean) { hit(near(undefined, 1, 0.15), won ? 'won' : 'lost', 0.95, { wander: 0 }); },
  ui() { hit(near(undefined, 1, 0), 'ui', 0.8, { wander: 0.03 }); }, nope() { hit(near(undefined, 1, 0), 'nope', 0.8); },
};
export const taped = () => ({ ready: tapes.every((t, i) => !!t || i === LATE), seconds: tapes.reduce((n, t) => n + (t?.duration ?? 0), 0), shift: shifts[0], names: REELS.reduce((n, r) => n + Object.keys(r).length, 0) });
