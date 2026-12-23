// The theme that plays behind the menus. It is rendered from tools/music/theme.py: an original piece, written and played in code.
import url from '../audio/theme.m4a?url';
import { context } from './audio';

const LENGTH = (32 * 4 * 60) / 84, PAD = 0.5; // 32 bars at 84 bpm, with half a second of overlap at each end of the file
let want = false, level = 0.6, master = 0.8, tune: AudioBuffer | null = null, asking = false, playing: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
const loud = () => level * master * 0.85;

function start() {
  const ac = context(); if (!want || playing || !ac || loud() <= 0) return;
  if (!tune) { if (asking) return; asking = true; fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('music')))).then((b) => new Promise<AudioBuffer>((ok, no) => { void ac.decodeAudioData(b, ok, no); })).then((b) => { tune = b; asking = false; start(); }, () => { asking = false; }); return; }
  const src = ac.createBufferSource(), gain = ac.createGain(); src.buffer = tune; src.loop = true; src.loopStart = PAD / 2; src.loopEnd = PAD / 2 + LENGTH; gain.gain.setValueAtTime(0.0001, ac.currentTime); gain.gain.linearRampToValueAtTime(loud(), ac.currentTime + 2.2); src.connect(gain).connect(ac.destination); src.start(0, PAD); playing = { src, gain };
}
function stop(fade: number) { const ac = context(), p = playing; if (!ac || !p) return; playing = null; const t = ac.currentTime; p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, fade / 4); p.src.stop(t + fade * 1.5); p.src.onended = () => p.gain.disconnect(); }

/** say every frame whether the menus are up; it sorts out the rest */
export function music(on: boolean) { if (on !== want) { want = on; if (!on) stop(1.6); } if (want && !playing) start(); }
export function setMusic(music: number, all: number) { level = music; master = all; const ac = context(); if (loud() <= 0) stop(0.2); else if (playing && ac) { playing.gain.gain.cancelScheduledValues(ac.currentTime); playing.gain.gain.setTargetAtTime(loud(), ac.currentTime, 0.05); } }
export const hearing = () => ({ want, playing: !!playing, loaded: !!tune, seconds: tune?.duration ?? 0 });

// nothing should play from a pocket
document.addEventListener('visibilitychange', () => { const ac = context(); if (!ac) return; if (document.hidden) void ac.suspend().catch(() => {}); else void ac.resume().catch(() => {}); });
