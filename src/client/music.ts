// The theme that plays behind the menus, and the short pieces around a match: how it opens, its last half minute, how it ends, and a new level.
// Nothing plays in between. The short ones come from tools/music/cues.py. The theme itself: It is rendered from tools/music/theme.py: an original piece, written and played in code.
import url from '../audio/theme.m4a?url';
import open1 from '../audio/cues/open1.m4a?url';
import open2 from '../audio/cues/open2.m4a?url';
import open3 from '../audio/cues/open3.m4a?url';
import last from '../audio/cues/last.m4a?url';
import won from '../audio/cues/won.m4a?url';
import lost from '../audio/cues/lost.m4a?url';
import level_ from '../audio/cues/level.m4a?url';
import prestige from '../audio/cues/prestige.m4a?url';
import { context } from './audio';

const LENGTH = (32 * 4 * 60) / 84, PAD = 0.5; // 32 bars at 84 bpm, with half a second of overlap at each end of the file
let want = false, level = 0.6, master = 0.8, tune: AudioBuffer | null = null, asking = false, playing: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
const loud = () => level * master * 0.85;

function start() {
  const ac = context(); if (!want || playing || !ac || loud() <= 0 || (now && ac.currentTime < now.ends)) return;
  if (!tune) { if (asking) return; asking = true; fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('music')))).then((b) => new Promise<AudioBuffer>((ok, no) => { void ac.decodeAudioData(b, ok, no); })).then((b) => { tune = b; asking = false; start(); }, () => { asking = false; }); return; }
  const src = ac.createBufferSource(), gain = ac.createGain(); src.buffer = tune; src.loop = true; src.loopStart = PAD / 2; src.loopEnd = PAD / 2 + LENGTH; gain.gain.setValueAtTime(0.0001, ac.currentTime); gain.gain.linearRampToValueAtTime(loud(), ac.currentTime + 2.2); src.connect(gain).connect(ac.destination); src.start(0, PAD); playing = { src, gain };
}
function stop(fade: number) { const ac = context(), p = playing; if (!ac || !p) return; playing = null; const t = ac.currentTime; p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, fade / 4); p.src.stop(t + fade * 1.5); p.src.onended = () => p.gain.disconnect(); }

/* ---------- around a match ---------- */
const CUES = { open1, open2, open3, last, won, lost, level: level_, prestige }; export type Cue = keyof typeof CUES;
/** only what this match still needs is kept unpacked: a phone has little room */
const cans = new Map<Cue, AudioBuffer | null>(); let now: { id: Cue; src: AudioBufferSourceNode; gain: GainNode; ends: number } | null = null, opener = 0;
function unpack(id: Cue): Promise<AudioBuffer | null> { const ac = context(), had = cans.get(id); if (had) return Promise.resolve(had); if (!ac) return Promise.resolve(null); return fetch(CUES[id]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('music')))).then((b) => new Promise<AudioBuffer>((ok, no) => { void ac.decodeAudioData(b, ok, no); })).then((b) => { cans.set(id, b); return b; }).catch(() => null); }
export function hush(fade = 1.2) { const ac = context(), p = now; now = null; if (!ac || !p) return; const t = ac.currentTime; p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, fade / 4); p.src.stop(t + fade * 1.5); }
/** play one, `from` seconds in. It takes over from whatever was playing */
export async function cue(id: Cue, from = 0) {
  const asked = performance.now(), b = await unpack(id), ac = context(), late = (performance.now() - asked) / 1000; if (!b || !ac || level * master <= 0) return; const at = from + (id.startsWith('open') || id === 'last' ? late : 0); if (at > b.duration - 1 || late > 6) return; hush(0.8); if (playing) stop(0.8);
  const src = ac.createBufferSource(), gain = ac.createGain(), t = ac.currentTime; src.buffer = b; gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(level * master * 1.1, t + (at > 0 ? 0.25 : 0.02)); src.connect(gain).connect(ac.destination); src.start(0, at); const mine = { id, src, gain, ends: t + b.duration - at }; now = mine; src.onended = () => { gain.disconnect(); if (now === mine) now = null; }; if (id !== 'last') cans.delete(id);
}
/** a match is about to begin, and the countdown ends in `left` seconds: the big hit lands on it */
export function opening(left: number) { cans.clear(); void cue((['open1', 'open2', 'open3'] as const)[opener++ % 3], Math.max(0, 3 - left)); for (const id of ['last', 'won', 'lost'] as const) setTimeout(() => void unpack(id), 4000); }
/** say every frame whether the menus are up; it sorts out the rest */
export function music(on: boolean) { if (on !== want) { want = on; if (!on) stop(1.6); } if (want && !playing) start(); }
export function setMusic(music: number, all: number) { level = music; master = all; const ac = context(); if (loud() <= 0) stop(0.2); else if (playing && ac) { playing.gain.gain.cancelScheduledValues(ac.currentTime); playing.gain.gain.setTargetAtTime(loud(), ac.currentTime, 0.05); } if (now && ac) { now.gain.gain.cancelScheduledValues(ac.currentTime); now.gain.gain.setTargetAtTime(level * master * 1.1, ac.currentTime, 0.05); } }
export const hearing = () => ({ want, playing: !!playing, loaded: !!tune, seconds: tune?.duration ?? 0 });

// nothing should play from a pocket
document.addEventListener('visibilitychange', () => { const ac = context(); if (!ac) return; if (document.hidden) void ac.suspend().catch(() => {}); else void ac.resume().catch(() => {}); });
