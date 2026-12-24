// GEAR's own Worker. It hands out the game's files and, once a database is attached, keeps the free backups.
// Without a database, or with BACKUP set to "off", every backup call answers "off" and the game carries on without it.
import { CLIMB, clean, merge, readCode, total, VERSION, type Save } from '../sim/levels';

interface Statement { bind(...v: unknown[]): Statement; first<T>(): Promise<T | null>; run(): Promise<{ meta: { changes?: number } }> }
interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Env { DB?: { prepare(q: string): Statement }; SAVES?: Limiter; RESTORES?: Limiter; BACKUP?: string; ASSETS?: { fetch(r: Request): Promise<Response> } }

/** the day the first build went out. A first save has no history, so this is all it can be checked against */
const LAUNCH = Date.UTC(2026, 11, 22), MOST_BYTES = 8192, PER_MINUTE = 5000, SPARE = 10000, EVERY = 55e3;
const say = (status: number, body?: object, more: Record<string, string> = {}) => new Response(body ? JSON.stringify(body) : null, { status, headers: { 'Cache-Control': 'no-store', ...(body ? { 'Content-Type': 'application/json' } : {}), ...more } });
const no = (status: number, why: string, wait = 0) => say(status, { error: why }, wait ? { 'Retry-After': String(wait) } : {});
const digest = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Never believe more points than a very good player could have earned since last time. What is over waits: the device keeps its own total and the rest is accepted later. */
export function believe(was: Save, next: Save, minutes: number): Save {
  let room = SPARE + Math.max(0, minutes) * PER_MINUTE; const by = { ...next.by };
  for (const [k, e] of Object.entries(by)) { const had = was.by[k]?.p ?? 0, up = Math.min(e.p - had, Math.floor(room)); room -= up; by[k] = { ...e, p: had + up }; }
  const s = { ...next, by }; return { ...s, prestige: Math.min(s.prestige, Math.floor(total(s) / CLIMB)) };
}

interface Row { body: string; first_at: number; saved_at: number }
const read = (row: Row) => { try { return clean(JSON.parse(row.body)); } catch { return clean({}); } };
const find = (db: NonNullable<Env['DB']>, id: string) => db.prepare('SELECT body, first_at, saved_at FROM saves WHERE code_hash = ?').bind(id).first<Row>();

async function store(req: Request, db: NonNullable<Env['DB']>, id: string, now: number) {
  const text = await req.text(); if (text.length > MOST_BYTES) return no(413, 'too big'); let raw: any; try { raw = JSON.parse(text); } catch { return no(400, 'not a save'); } if (typeof raw?.v !== 'number' || raw.v > VERSION || typeof raw.by !== 'object') return no(400, 'not a save'); const sent = clean(raw);
  // two devices can save at the same moment, so only write over the row we read
  for (let go = 0; go < 3; go++) {
    const row = await find(db, id); if (row && now - row.saved_at < EVERY) return no(429, 'too soon', 60);
    const was = row ? read(row) : clean({}), all = merge(was, sent); if (Object.keys(all.by).length > 50) return no(400, 'too many devices');
    const next = believe(was, all, (now - (row ? row.saved_at : LAUNCH)) / 60e3), body = JSON.stringify(next), sum = total(next);
    const done = row ? await db.prepare('UPDATE saves SET body = ?, total = ?, saved_at = ? WHERE code_hash = ? AND saved_at = ?').bind(body, sum, now, id, row.saved_at).run() : await db.prepare('INSERT INTO saves (code_hash, body, total, first_at, saved_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(id, body, sum, now, now).run();
    if (done.meta.changes) return say(200, { save: next });
  }
  return no(429, 'busy', 60);
}

/** a bug report from the menu. Plain words in, nothing ever read back out here; at most 200 a day are kept */
async function report(req: Request, env: Env, now: number) {
  try {
    if (env.RESTORES && !(await env.RESTORES.limit({ key: 'r' + (req.headers.get('CF-Connecting-IP') ?? 'none') })).success) return no(429, 'slow down', 60);
    const raw = await req.text(); if (raw.length > 6000) return no(413, 'too big'); let m: any; try { m = JSON.parse(raw); } catch { return no(400, 'not a report'); }
    const word = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : ''), text = word(m?.text, 1000); if (text.length < 5) return no(400, 'too short');
    const done = await env.DB!.prepare('INSERT INTO reports (at, text, info, who) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM reports WHERE at > ?) < 200').bind(now, text, word(m.info, 400), word(m.who, 14), now - 864e5).run();
    return done.meta.changes ? say(200, { ok: true }) : no(429, 'full for today', 3600);
  } catch { return no(503, 'database unavailable', 3600); }
}

export async function api(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const url = new URL(req.url), from = req.headers.get('Origin'); if (from && from !== url.origin) return no(403, 'not from here'); if (!env.DB) return no(503, 'off');
  if (req.method === 'POST' && url.pathname === '/api/report') return report(req, env, now);
  if (env.BACKUP === 'off') return no(503, 'off'); const code = readCode(req.headers.get('Authorization')?.replace(/^Bearer /, '')); if (!code) return no(400, 'no code'); const id = await digest(code), is = (m: string, p: string) => req.method === m && url.pathname === p;
  try {
    if (is('POST', '/api/restore')) { if (env.RESTORES && !(await env.RESTORES.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'none' })).success) return no(429, 'slow down', 60); const row = await find(env.DB, id); return row ? say(200, { save: read(row) }) : no(404, 'no such code'); }
    if (env.SAVES && !(await env.SAVES.limit({ key: id })).success) return no(429, 'slow down', 60);
    if (is('PUT', '/api/save')) return await store(req, env.DB, id, now);
    if (is('DELETE', '/api/save')) { await env.DB.prepare('DELETE FROM saves WHERE code_hash = ?').bind(id).run(); return say(204); }
    return no(405, 'not here');
  } catch { return no(503, 'database unavailable', 3600); }
}
export default { async fetch(req: Request, env: Env): Promise<Response> { return new URL(req.url).pathname.startsWith('/api/') ? api(req, env) : env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 }); } };
