// Every sound effect is made here in code. The one recording is the menu theme, in music.ts.
import type { Vec3 } from '../sim/solid';

let ac: AudioContext | null = null, master: GainNode, echo: GainNode, noiseBuf: AudioBuffer, volume = 0.8;
const ear = { x: 0, y: 0, z: 0, yaw: 0 };
export function setVolume(v: number) { volume = v; if (ac) master.gain.setTargetAtTime(v * 0.85, ac.currentTime, 0.02); }
export const context = () => (ac && ac.state === 'running' ? ac : null);
export function setEar(p: Vec3, yaw: number) { Object.assign(ear, p, { yaw }); }

/** browsers only allow sound after a tap or key press */
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume().catch(() => {}); return; }
  const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return;
  try { const s = (navigator as any).audioSession; if (s) s.type = 'playback'; } catch { /* older iOS */ }
  ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.14;
  master = ac.createGain(); master.gain.value = volume * 0.85; master.connect(comp).connect(ac.destination);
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
function noise(o: Out, when: number, dur: number, gain: number, type: BiquadFilterType, f0: number, f1: number, q = 0.7) {
  const s = ac!.createBufferSource(), f = ac!.createBiquadFilter(), g = ac!.createGain(), t = o.t + when; s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(f).connect(g).connect(o.node); s.start(t, Math.random() * 1.6, dur + 0.02);
}
function tone(o: Out, when: number, dur: number, gain: number, type: OscillatorType, f0: number, f1: number, attack = 0.001) {
  const s = ac!.createOscillator(), g = ac!.createGain(), t = o.t + when; s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(g).connect(o.node); s.start(t); s.stop(t + dur + 0.02);
}
const vary = (v: number, k = 0.06) => v * (1 + (Math.random() - 0.5) * 2 * k);
const clack = (o: Out, when: number, f: number, g: number) => { noise(o, when, 0.03, g, 'bandpass', vary(f), f * 0.7, 3); tone(o, when, 0.035, g * 0.35, 'square', vary(f * 0.42), f * 0.3); };

export const sound = {
  /** Sonic Ripper: a silenced chatter, all bolt and air */
  ripper(at?: Vec3) { const o = place(at, 30, 0.05); if (!o) return; const k = at ? 0.7 : 0.8; noise(o, 0, 0.045, 0.5 * k, 'bandpass', vary(1100), 380, 0.8); noise(o, 0.004, 0.018, 0.34 * k, 'bandpass', vary(5200), 3800, 3); tone(o, 0, 0.05, 0.34 * k, 'triangle', vary(210), 75); clack(o, 0.026, 3300, 0.12 * k); },
  /** 769: a slab of a boom with the pellets spitting on top */
  shotgun(at?: Vec3) { const o = place(at, 100, at ? 0.75 : 0.6); if (!o) return; const k = at ? 0.85 : 1; noise(o, 0, 0.03, 1.2 * k, 'highpass', vary(2300), 1100, 0.4); noise(o, 0.001, 0.26, 1.25 * k, 'lowpass', vary(1900), 170, 0.7); tone(o, 0, 0.24, 1.25 * k, 'triangle', vary(120), 34); tone(o, 0, 0.3, 0.8 * k, 'sine', 70, 28); },
  /** SN-PR67: a whip crack that hangs over the yard */
  sniper(at?: Vec3) { const o = place(at, 130, 1.1); if (!o) return; const k = at ? 0.9 : 1; noise(o, 0, 0.014, 1.5 * k, 'highpass', 5200, 3000, 0.3); noise(o, 0.002, 0.13, 1.15 * k, 'bandpass', vary(1300), 300, 0.6); noise(o, 0.01, 0.5, 0.45 * k, 'lowpass', 1500, 120); tone(o, 0, 0.2, 1.15 * k, 'triangle', vary(150), 38); if (!at) { clack(o, 0.42, 1700, 0.3); clack(o, 0.6, 1300, 0.26); clack(o, 0.78, 2100, 0.34); } },
  /** Virtual Bucker: a hollow thump, like a mortar in a pipe */
  thump(at?: Vec3) { const o = place(at, 60, 0.35); if (!o) return; const k = at ? 0.8 : 1; tone(o, 0, 0.19, 1.15 * k, 'sine', vary(230), 62); tone(o, 0, 0.09, 0.4 * k, 'triangle', 520, 170); noise(o, 0, 0.06, 0.6 * k, 'bandpass', 900, 380, 1.2); clack(o, 0.12, 1500, 0.2 * k); },
  boom(at: Vec3) { const o = place(at, 130, 1); if (!o) return; noise(o, 0, 0.05, 1.4, 'highpass', 1600, 700, 0.4); noise(o, 0, 0.75, 1.5, 'lowpass', 1300, 60, 0.6); tone(o, 0, 0.55, 1.6, 'sine', 95, 24); tone(o, 0, 0.18, 0.9, 'triangle', 190, 40); for (let i = 0; i < 6; i++) noise(o, 0.25 + Math.random() * 0.7, 0.04, 0.13, 'bandpass', 1500 + Math.random() * 2500, 1200, 3); },
  bounce(at: Vec3, speed: number) { const o = place(at, 24, 0.1); if (!o) return; const g = Math.min(0.4, speed / 40); tone(o, 0, 0.09, g, 'triangle', vary(640, 0.15), 420); noise(o, 0, 0.03, g, 'bandpass', 2200, 1200, 2); },
  knife(at?: Vec3) { const o = place(at, 14, 0.03); if (!o) return; noise(o, 0.03, 0.14, 0.34, 'bandpass', 1400, 5200, 1.6); noise(o, 0.1, 0.1, 0.12, 'highpass', 5200, 7400, 0.6); },
  stab() { const o = place(undefined, 1, 0.03); if (!o) return; noise(o, 0, 0.07, 0.8, 'lowpass', 1100, 170); tone(o, 0, 0.08, 0.5, 'sine', 160, 60); noise(o, 0.01, 0.05, 0.3, 'bandpass', 3600, 1800, 2); },
  pin() { const o = place(undefined, 1, 0.02); if (!o) return; tone(o, 0, 0.05, 0.12, 'triangle', 3400, 2900); clack(o, 0.03, 2600, 0.2); },
  toss(at?: Vec3) { const o = place(at, 16, 0.03); if (o) noise(o, 0, 0.13, 0.24, 'bandpass', 600, 1700, 1); },
  land_(kind: string, at: Vec3, speed: number) { const o = place(at, 30, 0.12); if (!o) return; const g = Math.min(0.5, 0.1 + speed / 40); if (kind === 'glass') { for (let i = 0; i < 9; i++) { tone(o, Math.random() * 0.16, 0.09, g * 0.35, 'triangle', 2800 + Math.random() * 4200, 2400); } noise(o, 0, 0.14, g, 'highpass', 4200, 6000, 0.6); } else if (kind === 'tknife') { noise(o, 0, 0.04, g, 'bandpass', 3200, 1700, 3); tone(o, 0, 0.18, g * 0.4, 'triangle', 1250, 1180); } else { tone(o, 0, 0.06, g * 0.6, 'triangle', vary(1500, 0.15), 1100); noise(o, 0, 0.03, g, 'bandpass', 1900, 900, 2); } },
  bang(at: Vec3) { const o = place(at, 90, 0.8); if (!o) return; noise(o, 0, 0.03, 1.6, 'highpass', 4200, 2200, 0.3); noise(o, 0, 0.16, 1.1, 'bandpass', 1900, 500, 0.6); tone(o, 0, 0.12, 0.8, 'triangle', 240, 60); },
  /** ears ringing after a flashbang */
  ring(seconds: number) { const o = place(undefined, 1, 0); if (!o) return; tone(o, 0.05, Math.min(4, seconds), 0.07, 'sine', 3950, 3900, 0.05); tone(o, 0.05, Math.min(4, seconds) * 0.8, 0.045, 'sine', 5230, 5200, 0.05); },
  burning(at: Vec3) { const o = place(at, 26, 0.05); if (o) { noise(o, 0, 0.3, 0.3, 'bandpass', 900 + Math.random() * 500, 700, 0.6); noise(o, Math.random() * 0.2, 0.03, 0.3, 'highpass', 3600, 2600, 0.6); } },
  beep(at: Vec3) { const o = place(at, 18, 0.03); if (o) { tone(o, 0, 0.06, 0.24, 'square', 1900, 1900); tone(o, 0.1, 0.06, 0.24, 'square', 2300, 2300); } },
  crunch(at?: Vec3) { const o = place(at, 26, 0.05); if (!o) return; for (let i = 0; i < 4; i++) noise(o, i * 0.025, 0.04, 0.32, 'bandpass', 2600 + Math.random() * 3000, 1900, 2); },
  splash(run: boolean, at?: Vec3) { const o = place(at, run ? 26 : 15, 0.12); if (!o) return; const g = run ? 0.32 : 0.19; noise(o, 0, 0.2, g, 'bandpass', 900, 420, 0.7); noise(o, 0.03, 0.16, g * 0.5, 'highpass', 2600, 3800, 0.6); },
  /** putting GEAR on: each machine has its own clicks, and they land with the animation */
  rig(id: string, at?: Vec3) {
    const o = place(at, 18, 0.04); if (!o) return; const g = at ? 0.7 : 1; noise(o, 0, 0.12, 0.12 * g, 'bandpass', 700, 1300, 0.8);
    if (id === 'boots') { clack(o, 0.47, 2300, 0.4 * g); for (let i = 0; i < 4; i++) { tone(o, 0.53 + i * 0.05, 0.05, 0.2 * g, 'triangle', 420 + i * 130, 520 + i * 140); clack(o, 0.54 + i * 0.05, 1500 + i * 260, 0.14 * g); } }
    else if (id === 'stim') { for (let i = 0; i < 6; i++) clack(o, 0.34 + i * 0.04, 2800 + i * 120, 0.16 * g); noise(o, 0.63, 0.09, 0.5 * g, 'highpass', 2600, 5200, 0.6); clack(o, 0.64, 1300, 0.4 * g); noise(o, 0.66, 0.4, 0.3 * g, 'bandpass', 420, 1500, 1.1); }
    else if (id === 'stick') { noise(o, 0.22, 0.14, 0.34 * g, 'highpass', 3200, 5600, 1.4); noise(o, 0.34, 0.26, 0.3 * g, 'bandpass', 900, 420, 0.7); noise(o, 0.7, 0.12, 0.22 * g, 'lowpass', 700, 200); }
    else if (id === 'knees') { for (const t of [0.375, 0.39]) { noise(o, t, 0.04, 0.6 * g, 'bandpass', 1700, 700, 0.9); tone(o, t, 0.08, 0.4 * g, 'sine', 210, 90); } tone(o, 0.42, 0.2, 0.12 * g, 'triangle', 900, 1500); }
    else if (id === 'magnet') { tone(o, 0.2, 0.65, 0.2 * g, 'sawtooth', 60, 210, 0.2); tone(o, 0.3, 0.6, 0.14 * g, 'sine', 380, 1150, 0.3); }
    else if (id === 'kickback') { noise(o, 0.31, 0.09, 0.4 * g, 'highpass', 2400, 4600, 1.2); clack(o, 0.4, 1700, 0.4 * g); noise(o, 0.5, 0.07, 0.34 * g, 'highpass', 2400, 4600, 1.2); clack(o, 0.56, 2100, 0.34 * g); }
    else { tone(o, 0.31, 0.12, 0.6 * g, 'sine', 180, 60); clack(o, 0.31, 1100, 0.5 * g); for (let i = 0; i < 5; i++) clack(o, 0.4 + i * 0.045, 2600 - i * 200, 0.13 * g); }
  },
  geared(id: string, at?: Vec3) { if (id === 'snapback') { const o = place(at, 20, 0.08); if (o) { clack(o, 0, 1200, 0.4); tone(o, 0.03, 0.12, 0.14, 'triangle', 700, 1050); } } },
  gearoff() { const o = place(undefined, 1, 0.04); if (o) { tone(o, 0, 0.28, 0.16, 'triangle', 720, 190); clack(o, 0.05, 1200, 0.18); } },
  spring(at?: Vec3) { const o = place(at, 34, 0.12); if (!o) return; clack(o, 0, 900, 0.45); tone(o, 0, 0.3, 0.34, 'triangle', 170, 620); noise(o, 0, 0.24, 0.3, 'bandpass', 500, 2100, 0.8); },
  boost(at?: Vec3) { const o = place(at, 45, 0.2); if (!o) return; noise(o, 0, 0.09, 0.7, 'highpass', 1400, 700, 0.5); noise(o, 0, 1.05, 0.62, 'bandpass', 620, 1500, 0.7); noise(o, 0.05, 1.0, 0.42, 'lowpass', 340, 160, 0.8); tone(o, 0, 0.95, 0.13, 'sawtooth', 92, 128); },
  roll(at?: Vec3) { const o = place(at, 22, 0.05); if (!o) return; noise(o, 0, 0.18, 0.34, 'bandpass', 520, 1500, 0.8); noise(o, 0.12, 0.09, 0.42, 'lowpass', 700, 170); noise(o, 0.24, 0.08, 0.3, 'bandpass', 1600, 700, 1); },
  stick(at?: Vec3) { const o = place(at, 24, 0.08); if (!o) return; noise(o, 0, 0.05, 0.5, 'lowpass', 1100, 260); tone(o, 0, 0.09, 0.32, 'sine', 240, 110); noise(o, 0.02, 0.1, 0.16, 'highpass', 3600, 2600, 1.6); },
  unstick(at?: Vec3) { const o = place(at, 20, 0.06); if (o) noise(o, 0, 0.13, 0.34, 'highpass', 1800, 5200, 1.4); },
  pulse(at?: Vec3) { const o = place(at, 80, 0.7); if (!o) return; tone(o, 0, 0.5, 1.1, 'sine', 210, 28); tone(o, 0, 0.26, 0.3, 'sawtooth', 520, 60); noise(o, 0, 0.35, 0.6, 'bandpass', 2600, 240, 0.7); },
  thud(at?: Vec3) { const o = place(at, 34, 0.2); if (!o) return; noise(o, 0, 0.13, 0.7, 'lowpass', 800, 90); tone(o, 0, 0.18, 0.6, 'sine', 120, 38); },
  jolt(at?: Vec3) { const o = place(at, 34, 0.08); if (!o) return; noise(o, 0.004, 0.1, 0.3, 'bandpass', 1500, 420, 0.8); },
  reel(at?: Vec3) { const o = place(at, 40, 0.16); if (!o) return; clack(o, 0, 1400, 0.5); tone(o, 0, 0.75, 0.2, 'sawtooth', 150, 620); noise(o, 0, 0.75, 0.42, 'bandpass', 900, 3200, 1.6); },
  snapped(at?: Vec3) { const o = place(at, 34, 0.16); if (!o) return; clack(o, 0, 900, 0.6); noise(o, 0, 0.09, 0.5, 'lowpass', 900, 150); tone(o, 0, 0.12, 0.4, 'sine', 160, 50); },
  ammo() { const o = place(undefined, 1, 0.02); if (!o) return; clack(o, 0, 1800, 0.26); clack(o, 0.08, 2500, 0.22); clack(o, 0.15, 2100, 0.18); },
  shoot(gun: string, at?: Vec3) { if (gun === 'ripper') this.ripper(at); else if (gun === '769') this.shotgun(at); else if (gun === 'snpr67') this.sniper(at); else if (gun === 'bucker') this.thump(at); else this.shot(gun, at); },
  /** AMX 27: a hard crack, a short chest thump, the bolt cycling, then the yard answering */
  shot(gun: string, at?: Vec3) {
    if (gun === 'pistol') { const o = place(at, 80, at ? 0.5 : 0.34); if (!o) return; const k = at ? 0.8 : 1; noise(o, 0, 0.018, 1 * k, 'highpass', vary(3800), 2400, 0.4); noise(o, 0.001, 0.06, 0.85 * k, 'bandpass', vary(2100), 700, 0.9); tone(o, 0, 0.07, 0.7 * k, 'triangle', vary(260), 80); if (!at) noise(o, 0.045, 0.018, 0.14, 'bandpass', vary(4800), 4000, 4); return; }
    const o = place(at, 95, at ? 0.55 : 0.4); if (!o) return; const k = at ? 0.8 : 1;
    noise(o, 0, 0.022, 1.15 * k, 'highpass', vary(3200), 1800, 0.4); noise(o, 0.001, 0.085, 0.95 * k, 'bandpass', vary(1500), 420, 0.8); noise(o, 0.004, 0.2, 0.36 * k, 'lowpass', 2300, 260);
    tone(o, 0, 0.095, 0.95 * k, 'triangle', vary(185), 52); tone(o, 0, 0.045, 0.32 * k, 'square', vary(420), 120);
    if (!at) { noise(o, 0.036, 0.022, 0.16, 'bandpass', vary(4300), 3600, 4); noise(o, 0.058, 0.02, 0.1, 'bandpass', vary(2900), 2500, 4); }
  },
  hit(head: boolean) { const o = place(undefined, 1, 0); if (!o) return; noise(o, 0, 0.02, 0.3, 'bandpass', head ? 5200 : 4400, 3800, 2); tone(o, 0, 0.04, 0.2, 'triangle', 1750, 1250); },
  kill() { const o = place(undefined, 1, 0.08); if (!o) return; tone(o, 0, 0.07, 0.34, 'triangle', 980, 720); tone(o, 0.055, 0.2, 0.3, 'triangle', 1480, 1390); noise(o, 0, 0.05, 0.42, 'bandpass', 3000, 1400, 1.2); tone(o, 0, 0.14, 0.5, 'sine', 170, 62); },
  /** torn, digital hurt sound to match the screen glitch */
  hurt() { const o = place(undefined, 1, 0); if (!o) return; for (let i = 0; i < 4; i++) tone(o, i * 0.018, 0.016, 0.13, 'square', 200 + Math.random() * 900, 120); tone(o, 0, 0.12, 0.6, 'sine', 130, 48); noise(o, 0, 0.07, 0.3, 'lowpass', 1800, 300); },
  died() { const o = place(undefined, 1, 0.3); if (!o) return; tone(o, 0, 0.6, 0.6, 'sine', 120, 32); for (let i = 0; i < 9; i++) tone(o, i * 0.035, 0.03, 0.1 * (1 - i / 10), 'square', 900 - i * 80 + Math.random() * 160, 90); },
  whiz() { const o = place(undefined, 1, 0.1); if (!o) return; noise(o, 0, 0.09, 0.26, 'bandpass', vary(4200, 0.2), 1300, 2.4); },
  impact(at: Vec3, kind: string) { const o = place(at, 26, 0.15); if (!o) return; if (kind === 'ground' || kind === 'barrier') noise(o, 0, 0.05, 0.3, 'bandpass', vary(1500, 0.2), 700, 1); else if (kind === 'crate' || kind === 'pallets') { noise(o, 0, 0.05, 0.4, 'bandpass', vary(900, 0.15), 420, 1.4); tone(o, 0, 0.05, 0.15, 'triangle', 260, 140); } else { tone(o, 0, 0.14, 0.1, 'triangle', vary(1900, 0.3), 1500); noise(o, 0, 0.035, 0.4, 'bandpass', vary(3000, 0.2), 1800, 2); } },
  target(at: Vec3) { const o = place(at, 60, 0.35); if (!o) return; tone(o, 0, 0.5, 0.32, 'triangle', vary(880, 0.02), 860); tone(o, 0, 0.28, 0.16, 'triangle', 2210, 2180); noise(o, 0, 0.03, 0.3, 'bandpass', 3400, 2400, 2); },
  step(run: boolean, metal: boolean, at?: Vec3) { const o = place(at, run ? 24 : 13, 0.06); if (!o) return; const g = (run ? 0.26 : 0.13) * (at ? 2.2 : 1); noise(o, 0, 0.055, g, 'lowpass', vary(metal ? 1500 : 850, 0.15), 200); if (metal) tone(o, 0, 0.09, g * 0.4, 'triangle', vary(310, 0.1), 180); else noise(o, 0.012, 0.04, g * 0.35, 'bandpass', vary(2600, 0.2), 1500, 1); },
  jump(at?: Vec3) { const o = place(at, 14, 0.03); if (o) noise(o, 0, 0.1, 0.13, 'bandpass', 500, 1100, 0.8); },
  land(hard: boolean, at?: Vec3) { const o = place(at, 22, 0.08); if (!o) return; noise(o, 0, 0.09, hard ? 0.55 : 0.28, 'lowpass', 900, 130); tone(o, 0, 0.1, hard ? 0.5 : 0.22, 'sine', 110, 45); },
  slide(at?: Vec3) { const o = place(at, 24, 0.06); if (!o) return; noise(o, 0, 0.5, 0.34, 'bandpass', 1500, 480, 0.6); noise(o, 0, 0.07, 0.3, 'lowpass', 600, 140); },
  mantle(at?: Vec3) { const o = place(at, 16, 0.05); if (!o) return; noise(o, 0, 0.1, 0.25, 'bandpass', 700, 380, 0.9); noise(o, 0.17, 0.09, 0.22, 'lowpass', 800, 160); },
  winded() { const o = place(undefined, 1, 0); if (!o) return; for (let i = 0; i < 3; i++) { noise(o, i * 0.62, 0.26, 0.055, 'bandpass', 900, 1500, 1.2); noise(o, i * 0.62 + 0.3, 0.3, 0.075, 'bandpass', 1300, 600, 1); } },
  reload(total: number, at?: Vec3, style = 'mag') {
    if (style === 'break' || style === 'drum') { const o = place(at, 16, 0.05); if (!o) return; const g = at ? 0.5 : 0.36; clack(o, total * 0.12, 1300, g * 1.2); for (let i = 0, n = style === 'drum' ? 6 : 2; i < n; i++) { clack(o, total * (style === 'drum' ? 0.26 + i * 0.077 : 0.46 + i * 0.07), 1700 + i * 60, g * 0.8); tone(o, total * (style === 'drum' ? 0.27 + i * 0.077 : 0.47 + i * 0.07), 0.05, g * 0.3, 'sine', 240, 130); } clack(o, total * 0.86, 1100, g * 1.5); tone(o, total * 0.86, 0.08, g * 0.6, 'sine', 150, 70); return; } const o = place(at, 16, 0.05); if (!o) return; const g = at ? 0.5 : 0.36; noise(o, total * 0.08, 0.1, g * 0.4, 'bandpass', 700, 1200, 0.8); clack(o, total * 0.16, 1900, g); clack(o, total * 0.6, 1500, g * 1.1); tone(o, total * 0.61, 0.06, g * 0.5, 'sine', 170, 90); clack(o, total * 0.8, 2300, g); clack(o, total * 0.88, 2700, g * 1.15); },
  swap() { const o = place(undefined, 1, 0.03); if (!o) return; noise(o, 0, 0.09, 0.12, 'bandpass', 800, 1500, 0.8); clack(o, 0.2, 2100, 0.2); },
  tick() { const o = place(undefined, 1, 0); if (o) tone(o, 0, 0.06, 0.16, 'triangle', 620, 600); },
  go() { const o = place(undefined, 1, 0.2); if (!o) return; tone(o, 0, 0.32, 0.26, 'triangle', 930, 920); tone(o, 0, 0.3, 0.4, 'sine', 120, 50); },
  over(won: boolean) { const o = place(undefined, 1, 0.35); if (!o) return; (won ? [294, 370, 440, 587] : [294, 277, 233, 196]).forEach((f, i) => { tone(o, i * 0.16, 0.7, 0.2, 'triangle', f, f); tone(o, i * 0.16, 0.5, 0.1, 'sine', f / 2, f / 2); }); tone(o, 0, 0.6, 0.55, 'sine', 95, 38); },
  dry() { const o = place(undefined, 1, 0); if (o) clack(o, 0, 3100, 0.24); },
  aim() { const o = place(undefined, 1, 0); if (o) noise(o, 0, 0.06, 0.05, 'bandpass', 1500, 2300, 1); },
  ui() { const o = place(undefined, 1, 0); if (o) tone(o, 0, 0.05, 0.12, 'triangle', 900, 700); },
  nope() { const o = place(undefined, 1, 0); if (o) { tone(o, 0, 0.05, 0.1, 'square', 220, 200); tone(o, 0.07, 0.06, 0.1, 'square', 180, 160); } },
};
