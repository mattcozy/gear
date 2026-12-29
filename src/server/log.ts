// How many people were on, over time. For the owner's page (/players) only: it opens with a key, and this file holds only the key's fingerprint.
import type { State } from './desk';
const OWNER = 'e19dd37550923230a06dbd95e4d35004bb4e00fe5dad1a54426b8fd706b70094', DAY = 864e5, /** steps in a day */ STEP = 1e4, MOST = 4000;
/** the time of day in tens of seconds, people with the game open, how many of those are in a match, and how many are on each kind of device (in the order of DEVICES; missing before that was counted) */
export type Mark = [number, number, number, number[]?];
export async function owner(key: string) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))); return [...d].map((b) => b.toString(16).padStart(2, '0')).join('') === OWNER; }

/** one short list a day, written only when the number changes, so a quiet day costs nothing */
export class Log {
  private day = -1; private marks: Mark[] = []; private last = ''; private ready: Promise<void> | null = null;
  constructor(private readonly store: State['storage']) {}
  load() { return (this.ready ??= (async () => { this.day = Math.floor(Date.now() / DAY); this.marks = (await this.store.get<Mark[]>('on' + this.day)) ?? []; const m = this.marks.at(-1); this.last = m ? `${m[1]},${m[2]},${m[3] ?? ''}` : ''; })()); }
  async note(online: number, playing: number, on: number[] = [], now = Date.now()) {
    await this.load(); const day = Math.floor(now / DAY), key = `${online},${playing},${on}`; if (day === this.day && key === this.last) return; if (day !== this.day) { this.day = day; this.marks = []; } this.last = key;
    const at = Math.floor((now % DAY) / STEP), m = this.marks.at(-1); if (m?.[0] === at) { m[1] = online; m[2] = playing; m[3] = on; } else if (this.marks.length < MOST) this.marks.push([at, online, playing, on]); await this.store.put('on' + this.day, this.marks);
  }
  /** every change in the last days, oldest first: [time in seconds, online, playing, on each device] */
  async read(days: number, now = Date.now()) { await this.load(); const to = Math.floor(now / DAY), all = await Promise.all(Array.from({ length: days }, (_, i) => to - days + 1 + i).map(async (d) => ((d === this.day ? this.marks : await this.store.get<Mark[]>('on' + d)) ?? []).map(([t, o, p, on]) => [d * 86400 + t * 10, o, p, on ?? []]))); return all.flat(); }
}
