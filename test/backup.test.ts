import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIMB, blank, clean, makeCode, pack, total, type Save } from '../src/sim/levels';
import worker, { api, type Env } from '../src/server/worker';

const code = (n: number) => makeCode(Array.from({ length: 20 }, (_, i) => (i * 7 + n * 13) % 248))!, NOW = Date.UTC(2027, 0, 10), MIN = 60e3;
const at = (by: Record<string, number>, more: Partial<Save> = {}): Save => ({ ...blank(), by: Object.fromEntries(Object.entries(by).map(([k, p]) => [k, { p, g: {} }])), ...more });
/** the few D1 calls the worker makes, on a real SQLite database */
const database = () => { const db = new DatabaseSync(':memory:'); db.exec(readFileSync('src/server/schema.sql', 'utf8')); return { raw: db, prepare(q: string) { let v: any[] = []; const s = { bind: (...x: unknown[]) => { v = x; return s; }, first: async () => (db.prepare(q).get(...v) ?? null) as any, run: async () => ({ meta: { changes: Number(db.prepare(q).run(...v).changes) } }) }; return s; } }; };
let db: ReturnType<typeof database>, env: Env; beforeEach(() => { db = database(); env = { DB: db }; });
const ask = (method: string, path: string, c: string | null, body?: unknown, head: Record<string, string> = {}) => new Request('https://gear.test' + path, { method, headers: { ...(c ? { Authorization: 'Bearer ' + c } : {}), ...head }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
const put = (s: unknown, now = NOW, c = code(1)) => api(ask('PUT', '/api/save', c, s), env, now), back = async (c = code(1)) => { const r = await api(ask('POST', '/api/restore', c), env, NOW); return r.ok ? clean((await r.json()).save) : r.status; };

describe('the backup server', () => {
  it('keeps a save and gives it back, under a hash and nothing else', async () => { expect((await put(at({ dev1: 900 }))).status).toBe(200); expect(total((await back()) as Save)).toBe(900); expect(await back(code(2))).toBe(404); const row = JSON.stringify(db.raw.prepare('SELECT * FROM saves').all()); expect(row).not.toContain(code(1)); expect(row).not.toContain('gear.test'); });
  it('takes progress from before and after attachments, and stores neither loadouts nor attachments', async () => { const old = at({ phone: 900 }, { picks: ['m4:red'] }); await put(old); expect(await back()).toEqual(clean(old)); expect((await put({ ...at({ phone: 950 }, { picks: ['m4:red'] }), loadouts: [{ primary: 'm4', parts1: ['dot'] }] }, NOW + 2 * MIN)).status).toBe(200); const s = (await back()) as Save; expect(total(s)).toBe(950); expect(JSON.stringify(s)).not.toContain('parts1'); });
  it('adds two devices together', async () => { await put(at({ phone: 900 }, { picks: ['amx27:red'] })); const r = await put(at({ laptop: 500 }, { picks: ['769:gold'] }), NOW + 2 * MIN); const s = clean((await r.json()).save); expect(total(s)).toBe(1400); expect(s.picks).toEqual(['769:gold', 'amx27:red']); });
  it('never goes backwards', async () => { await put(at({ phone: 9000 })); await put(at({ phone: 10 }), NOW + 2 * MIN); expect(total((await back()) as Save)).toBe(9000); });
  it('holds back an edited level, and catches up with an honest one', async () => {
    await put(at({ phone: 1000 })); let s = clean((await (await put(at({ phone: 9e8 }, { prestige: 10 }), NOW + 2 * MIN)).json()).save); expect(total(s)).toBe(1000 + 10000 + 10000); expect(s.prestige).toBe(0);
    await put(at({ distant: 0 }), NOW, code(3)); const honest = at({ distant: 120000 }, { prestige: 2 }); s = clean((await (await put(honest, NOW + 15 * MIN, code(3))).json()).save); expect(total(s)).toBe(85000); s = clean((await (await put(honest, NOW + 30 * MIN, code(3))).json()).save); expect(total(s)).toBe(120000); expect(s.prestige).toBe(Math.min(2, Math.floor(120000 / CLIMB)));
  });
  it('refuses rubbish, giants, wrong codes and other sites', async () => {
    for (const b of ['{', '5', '{}', JSON.stringify({ ...blank(), v: 99 })]) expect((await put(b)).status).toBe(400); expect((await put('x'.repeat(9000))).status).toBe(413); expect((await put(blank(), NOW, 'ABCD')).status).toBe(400); expect((await api(ask('PUT', '/api/save', null, blank()), env)).status).toBe(400);
    expect((await api(ask('PUT', '/api/save', code(1), blank(), { Origin: 'https://evil.test' }), env)).status).toBe(403); expect((await api(ask('GET', '/api/save', code(1)), env)).status).toBe(405); expect(db.raw.prepare('SELECT count(*) n FROM saves').get()!.n).toBe(0);
  });
  it('slows down a flood', async () => { await put(at({ a: 1 }, {})); expect((await put(at({ a: 2 }), NOW + 5000)).status).toBe(429); env.RESTORES = { limit: async () => ({ success: false }) }; expect(await back()).toBe(429); env.SAVES = { limit: async () => ({ success: false }) }; expect((await put(blank(), NOW + 9 * MIN)).status).toBe(429); });
  it('takes a bug report, and turns away empty ones, floods and other sites', async () => {
    const r = (b: unknown, head = {}) => api(ask('POST', '/api/report', null, b, head), env, NOW); expect((await r({ text: ' Stuck behind the fridge ', who: 'Matt', info: 'office' })).status).toBe(200); expect(db.raw.prepare('SELECT at, text, info, who FROM reports').all()).toEqual([{ at: NOW, text: 'Stuck behind the fridge', info: 'office', who: 'Matt' }]);
    expect((await r({ text: 'no' })).status).toBe(400); expect((await r('{')).status).toBe(400); expect((await r({ text: 'x'.repeat(7000) })).status).toBe(413); expect((await r({ text: 'hello there' }, { Origin: 'https://evil.test' })).status).toBe(403); for (let i = 0; i < 205; i++) await r({ text: 'again and again' }); expect((await r({ text: 'one more' })).status).toBe(429); expect(db.raw.prepare('SELECT count(*) n FROM reports').get()!.n).toBe(200);
  });
  it('deletes on request', async () => { await put(at({ dev1: 5 })); expect((await api(ask('DELETE', '/api/save', code(1)), env)).status).toBe(204); expect(await back()).toBe(404); });
  it('answers "off" with no database or with the switch off, and says so when the database fails', async () => {
    for (const e of [{}, { ...env, BACKUP: 'off' }] as Env[]) { const r = await api(ask('PUT', '/api/save', code(1), blank()), e); expect(r.status).toBe(503); expect((await r.json()).error).toBe('off'); }
    const r = await api(ask('PUT', '/api/save', code(1), blank()), { DB: { prepare: () => { throw Error('daily limit'); } } }); expect(r.status).toBe(503); expect((await r.json()).error).not.toBe('off');
  });
  it('hands everything else to the game files', async () => { const r = await worker.fetch(ask('GET', '/', null), { ASSETS: { fetch: async () => new Response('game') } }); expect(await r.text()).toBe('game'); });
});

/* ---------- the browser's side, talking to the real server code ---------- */
describe('backing up from the game', () => {
  let disk: Map<string, string>, calls: string[], net: (r: Request) => Promise<Response>, clock = NOW;
  const phone = async () => { vi.resetModules(); const p = await import('../src/client/progress'), b = await import('../src/client/backup'); await p.start({ kills: 0, matches: 0 }); return { p, b, play: (points: number) => { p.matchBegin(); p.matchBank({ points, minutesWithAHit: 0, won: false }, true); } }; };
  beforeEach(() => {
    disk = new Map(); calls = []; clock = NOW; net = (r) => api(r, env, clock); vi.spyOn(Date, 'now').mockImplementation(() => clock); vi.stubGlobal('indexedDB', undefined); vi.stubGlobal('navigator', {});
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
    vi.stubGlobal('fetch', async (u: string, o: RequestInit) => { calls.push(`${o.method} ${u}`); return net(new Request('https://gear.test' + u, { method: o.method, headers: o.headers, body: o.body as string })); });
  });
  it('comes back from a wiped browser with the code', async () => {
    let g = await phone(); g.play(5000); await g.b.backUp(); const c = g.b.myCode(); expect(c).toMatch(/^(\w{4}-){3}\w{4}$/); expect(g.b.status()).toBe('Backed up just now'); expect(JSON.stringify(calls)).not.toContain(c.slice(0, 4));
    disk.clear(); g = await phone(); g.play(700); expect(await g.b.restore('ABCD-ABCD-ABCD-ABCD')).toBe('typo'); expect(await g.b.restore(code(9))).toBe('missing'); expect(await g.b.restore(c.toLowerCase())).toBe('done'); expect(total(g.p.progress())).toBe(5700); clock += 2 * MIN; await g.b.backUp(); expect(total((await back(c.replace(/-/g, ''))) as Save)).toBe(5700); expect(g.b.myCode()).toBe(c);
  });
  it('waits ten minutes between backups', async () => { const g = await phone(); g.play(100); await g.b.backUp(); await g.b.backUp(); expect(calls.length).toBe(1); clock += 11 * MIN; await g.b.backUp(); expect(calls.length).toBe(2); });
  it.each([['switched off', async () => new Response('{"error":"off"}', { status: 503, headers: { 'content-type': 'application/json' } }), 23 * 60], ['over its limit', async () => new Response('slow', { status: 429 }), 50], ['not there at all', async () => new Response('<h1>404', { status: 404, headers: { 'content-type': 'text/html' } }), 23 * 60], ['unreachable', async () => { throw Error('offline'); }, 9]])('plays on when the backup is %s, and leaves it alone for a while', async (_n, f, quiet) => {
    const g = await phone(); net = f as typeof net; g.play(900); await g.b.backUp(); expect(g.b.status()).toBe('Saved on this device only'); expect(g.b.myCode()).toBe(''); expect(total(g.p.progress())).toBe(900); clock += quiet * MIN; await g.b.backUp(true); expect(calls.length).toBe(1); clock += 65 * MIN; net = (r) => api(r, env, clock); await g.b.backUp(); expect(g.b.status()).toBe('Backed up just now');
  });
  it('forgets on request', async () => { const g = await phone(); g.play(100); await g.b.backUp(); expect(await g.b.forget()).toBe(true); expect(g.b.myCode()).toBe(''); expect(db.raw.prepare('SELECT count(*) n FROM saves').get()!.n).toBe(0); });
  it('a full save still fits', () => { const s = at(Object.fromEntries(Array.from({ length: 50 }, (_, i) => ['device' + String(i).padStart(10, '0'), 1e6 + i])), { picks: Array.from({ length: 60 }, (_, i) => `gun${i}:obsidian`) }); expect(pack(s).length).toBeLessThan(8192); });
});
