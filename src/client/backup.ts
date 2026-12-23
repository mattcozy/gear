// The free backup: your progress kept on GEAR's own server under a recovery code. No sign-up, no name, nothing about you.
// The game never waits for it. If it is missing, switched off or over its limit, everything still works on this device.
import { clean, makeCode, readCode, showCode, type Save } from '../sim/levels';
import { join, progress } from './progress';

const KEY = 'gear.backup.v1', GAP = 10 * 60e3, HOUR = 3600e3;
interface State { code: string; /** last time it worked */ at: number; /** don't try again before this */ wait: number; /** the server said backups are switched off */ off: boolean; dirty: boolean }
const fresh = (): State => ({ code: '', at: 0, wait: 0, off: false, dirty: false });
const load = (): State => { const s = fresh(); try { const r = JSON.parse(localStorage.getItem(KEY) ?? '{}'); s.code = readCode(r.code) ?? ''; for (const k of ['at', 'wait'] as const) if (Number.isFinite(r[k])) s[k] = Math.min(r[k], Date.now() + 24 * HOUR); s.off = r.off === true; s.dirty = r.dirty === true; } catch { /* start fresh */ } return s; };
let st = load(), busy = false, listeners: (() => void)[] = [];
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode */ } listeners.forEach((f) => f()); };
export const whenBackup = (f: () => void) => { listeners.push(f); };

export type Answer = { ok: true; save: Save | null } | { ok: false; why: 'off' | 'busy' | 'missing' | 'offline' | 'bad' };
async function call(method: string, path: string, code: string, body?: Save): Promise<Answer> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(path, { method, signal: stop.signal, cache: 'no-store', headers: { Authorization: `Bearer ${code}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    if (r.status === 204) return { ok: true, save: null }; const json = /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : null;
    if (r.ok && json?.save) return { ok: true, save: clean(json.save) }; if (r.status === 429) return { ok: false, why: 'busy' }; if (r.status === 404 && json) return { ok: false, why: 'missing' }; if (r.status === 503 && json?.error !== 'off') return { ok: false, why: 'busy' }; if (r.status === 503 || r.status === 404 || r.status === 405 || r.ok) return { ok: false, why: 'off' }; return { ok: false, why: r.status < 500 ? 'bad' : 'offline' };
  } catch { return { ok: false, why: 'offline' }; } finally { clearTimeout(t); }
}
const WAIT = { off: 24 * HOUR, busy: HOUR, missing: GAP, offline: GAP, bad: HOUR };
/** After a match, a pick or a prestige. Quietly does nothing if it is too soon. `now` skips the ten-minute gap, never the back-off after an error */
export async function backUp(now = false) {
  st.dirty = true; const t = Date.now(); if (busy || t < st.wait || (!now && t - st.at < GAP)) { keep(); return; }
  if (!st.code) { let c: string | null = null; while (!c) c = makeCode(crypto.getRandomValues(new Uint8Array(24))); st.code = c; keep(); }
  busy = true; const sent = progress().seq, r = await call('PUT', '/api/save', st.code, progress()); busy = false;
  if (r.ok) { st = { ...st, at: Date.now(), wait: 0, off: false, dirty: progress().seq !== sent }; if (r.save && more(r.save)) join(r.save); } else st = { ...st, wait: Date.now() + WAIT[r.why], off: r.why === 'off' }; keep();
}
/** does the server know of something this device doesn't? */
const more = (s: Save) => { const p = progress(); return s.prestige > p.prestige || Object.entries(s.by).some(([k, e]) => e.p > (p.by[k]?.p ?? 0)) || s.picks.some((x) => !p.picks.includes(x)) || s.kept.some((x) => !p.kept.includes(x)); };
/** a code typed in by hand: bring that progress here and add it to what this device already has */
export async function restore(typed: string): Promise<'done' | 'typo' | 'missing' | 'off' | 'busy' | 'offline'> {
  const code = readCode(typed); if (!code) return 'typo'; const r = await call('POST', '/api/restore', code); if (!r.ok) return r.why === 'bad' ? 'missing' : r.why;
  if (r.save) join(r.save); st = { ...fresh(), code, at: Date.now() - GAP, dirty: true }; keep(); return 'done';
}
export async function forget(): Promise<boolean> { if (!st.code) return true; const r = await call('DELETE', '/api/save', st.code); if (r.ok) { st = fresh(); st.wait = Date.now() + HOUR; keep(); } return r.ok; }
/** the code, once a backup under it exists */
export const myCode = () => (st.code && st.at ? showCode(st.code) : '');
export function status(): string {
  if (!st.at) return 'Saved on this device only'; const m = Math.floor((Date.now() - st.at) / 60e3), ago = m < 1 ? 'just now' : m < 60 ? `${m} ${m === 1 ? 'minute' : 'minutes'} ago` : m < 1440 ? `${Math.floor(m / 60)} ${m < 120 ? 'hour' : 'hours'} ago` : `${Math.floor(m / 1440)} ${m < 2880 ? 'day' : 'days'} ago`; return `Backed up ${ago}`;
}
/** anything waiting from last time goes when the page opens */
export const catchUp = () => { if (st.dirty) void backUp(); };
