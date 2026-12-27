// Sound files, unpacked. Every one comes twice: AAC for nearly everyone, Opus for the few that can't read it (the Xbox's browser).
import { lent } from './lent';
const SPARE = import.meta.glob('../audio/**/*.ogg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** the other copy of a file, by its name */
const other = (name: string) => Object.entries(SPARE).find(([k]) => k.endsWith('/' + name + '.ogg'))?.[1];
const get = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('sounds'))));
export const fetchTape = (url: string, name: string) => get((lent().ogg && other(name)) || url);
/** a console has little room, so its sounds are kept a little coarser */
const open = (ac: BaseAudioContext, raw: ArrayBuffer) => { const c = lent().small && window.OfflineAudioContext ? new OfflineAudioContext(1, 1, 32000) : ac; return new Promise<AudioBuffer>((ok, no) => { const p = c.decodeAudioData(raw, ok, no) as Promise<AudioBuffer> | undefined; p?.catch(no); }); };
export async function openTape(ac: BaseAudioContext, url: string, name: string, had?: ArrayBuffer | null): Promise<AudioBuffer> {
  try { return await open(ac, had ?? (await fetchTape(url, name))); } catch (e) { const o = other(name); if (!o || lent().ogg) throw e; const b = await open(ac, await get(o)); lent().ogg = true; return b; }
}
