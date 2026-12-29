// Sound files, unpacked. Every one comes twice: AAC for nearly everyone, Opus for the few that can't read it (the Xbox's browser).
import { lent } from './lent';
const SPARE = import.meta.glob('../audio/**/*.ogg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** the other copy of a file, by its name */
const other = (name: string) => Object.entries(SPARE).find(([k]) => k.endsWith('/' + name + '.ogg'))?.[1];
const get = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('sounds'))));
export const fetchTape = (url: string, name: string) => get((lent().ogg && other(name)) || url);
/** a console has little room, so its sounds are kept a little coarser */
const open = (ac: BaseAudioContext, raw: ArrayBuffer) => { const c = lent().small && window.OfflineAudioContext ? new OfflineAudioContext(1, 1, 22050) : ac; return new Promise<AudioBuffer>((ok, no) => { const p = c.decodeAudioData(raw, ok, no) as Promise<AudioBuffer> | undefined; p?.catch(no); }); };
/** and in one channel: half the room */
function thin(ac: BaseAudioContext, b: AudioBuffer) { if (!lent().small || b.numberOfChannels < 2) return b; const o = ac.createBuffer(1, b.length, b.sampleRate), L = b.getChannelData(0), R = b.getChannelData(1), m = o.getChannelData(0); for (let i = 0; i < m.length; i++) m[i] = (L[i] + R[i]) / 2; return o; }
export async function openTape(ac: BaseAudioContext, url: string, name: string, had?: ArrayBuffer | null): Promise<AudioBuffer> {
  try { return thin(ac, await open(ac, had ?? (await fetchTape(url, name)))); } catch (e) { const o = other(name); if (!o || lent().ogg) throw e; const b = await open(ac, await get(o)); lent().ogg = true; return b; }
}
