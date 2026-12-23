// Checks a running backup server for real: node tools/backup/check.mjs http://127.0.0.1:8787
// Start one with a local database first: wrangler dev --local, after running src/server/schema.sql on it. Add "off" to check the off switch.
const [base, mode] = process.argv.slice(2), L = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let bad = 0;
const code = () => { const c = Array.from({ length: 15 }, () => L[Math.floor(Math.random() * 31)]); return c.join('') + L[c.reduce((n, x, i) => (n + L.indexOf(x) * (i + 1)) % 31, 0)]; };
const ask = async (method, path, c, body, head = {}) => { const r = await fetch(base + path, { method, headers: { ...(c ? { Authorization: 'Bearer ' + c } : {}), ...head }, body: body && JSON.stringify(body) }), t = await r.text(); return { status: r.status, body: t.startsWith('{') ? JSON.parse(t) : t }; };
const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what, ok ? '' : `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
const save = { v: 1, seq: 1, by: { checkdevice01: { p: 1234, g: { amx27: 5 } } }, prestige: 0, picks: ['amx27:red'], kept: [] }, c = code();
is('the game itself loads', (await ask('GET', '/')).status, 200);
if (mode === 'off') { is('saving is off', await ask('PUT', '/api/save', c, save), { status: 503, body: { error: 'off' } }); is('restoring is off', (await ask('POST', '/api/restore', c)).status, 503); }
else {
  is('an unknown code finds nothing', (await ask('POST', '/api/restore', c)).status, 404); const a = await ask('PUT', '/api/save', c, save); is('saving works', [a.status, a.body.save?.by], [200, save.by]);
  const b = await ask('POST', '/api/restore', c); is('restoring gives it back', b.body.save?.picks, ['amx27:red']); is('saving again at once is refused', (await ask('PUT', '/api/save', c, save)).status, 429); is('a typo is refused', (await ask('POST', '/api/restore', c.slice(1) + c[0])).status, 400);
  is('another site is refused', (await ask('PUT', '/api/save', c, save, { Origin: 'https://example.com' })).status, 403); is('deleting works', (await ask('DELETE', '/api/save', c)).status, 204); is('and it is gone', (await ask('POST', '/api/restore', c)).status, 404);
}
process.exit(bad ? 1 : 0);
