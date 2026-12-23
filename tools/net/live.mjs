// Two real browser tabs, one hosting. node tools/net/live.mjs OUT_DIR [seconds]
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), out = process.argv[2], secs = +(process.argv[3] ?? 25);
execSync('npx rolldown tools/net/live.ts --platform browser --format iife -o /tmp/gear-net/live.js'); writeFileSync('/tmp/gear-net/live.html', '<body style="margin:0;background:#12161b"><canvas width=1180 height=800></canvas><script src="live.js"></script>');
const b = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), c = await b.newContext({ viewport: { width: 1180, height: 800 } }), h = await c.newPage(), g = await c.newPage(); for (const p of [h, g]) p.on('pageerror', (e) => console.log('ERROR', e.message));
await h.goto('file:///tmp/gear-net/live.html?host'); await g.goto('file:///tmp/gear-net/live.html?guest');
const o = await h.evaluate(() => net.offer()), a = await g.evaluate((o) => net.answer(o), o); await h.evaluate((a) => net.accept(a), a); console.log('introduction bytes', JSON.stringify(o).length, JSON.stringify(a).length);
await h.waitForFunction(() => net.open(), null, { timeout: 15000 }); await g.waitForFunction(() => net.open()); await Promise.all([h, g].map((p) => p.evaluate(() => net.go()))); await h.waitForTimeout(secs * 1000);
await Promise.all([h.screenshot({ path: out + '/live-host.png' }), g.screenshot({ path: out + '/live-guest.png' })]); for (const p of [h, g]) console.log(JSON.stringify(await p.evaluate(() => net.report()))); await b.close();
