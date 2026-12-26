// Something broke that a player could never explain to us. Say it once, and carry on playing.
const told = new Set<string>(); let last = 0;
/** where the player is and how their line is doing, filled in by the room */
export const about = { now: () => '' };
export function oops(where: string, e: unknown) {
  const m = String((e as Error)?.message ?? e).slice(0, 200), key = where + m; if (told.has(key) || told.size > 5) return; told.add(key); console.error(where, e); if (typeof fetch !== 'function' || typeof location === 'undefined' || !/^https:$/.test(location.protocol)) return;
  const at = String((e as Error)?.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim().replace(/https?:\/\/[^/]+/g, '')).join(' < '), wait = Math.max(0, last + 7000 - Date.now()); last = Date.now() + wait;
  setTimeout(() => { void fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `${where}: ${m}`, who: 'automatic', info: `${about.now()} | ${at} | ${navigator.userAgent}`.slice(0, 480) }) }).catch(() => {}); }, wait);
}
