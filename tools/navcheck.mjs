// Controller check: opens every menu screen and sheet it can reach, and lists any button a controller could not get to by moving from the first one.
// node tools/navcheck.mjs   needs the built game served (npx vite preview, PORT, default 4173). CHROME=/path/to/chrome picks the browser
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW ?? '/opt/node22/lib/node_modules/')('playwright');
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-zygote'] });
const sizes = (process.env.SIZES ?? '1280x720,1920x1080,844x390,390x844').split(',');
let bad = 0;
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => { bad++; console.log('ERROR', e.message); });
  await p.addInitScript(() => { localStorage.setItem('gear.settings.v2', JSON.stringify({ graphics: 'lite' })); localStorage.setItem('gear.profile.v1', JSON.stringify({ name: 'Cozy', named: true })); });
  await p.goto(`http://localhost:${process.env.PORT ?? 4173}/?debug`); await p.waitForFunction(() => window.__gear, null, { timeout: 120000 }); await p.waitForTimeout(3000); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  const close = () => p.evaluate(() => { for (const m of [...document.querySelectorAll('.modal')].reverse()) m.dispatchEvent(new Event('close')); });
  const click = (k) => p.evaluate((k) => { const e = document.querySelector(`[data-k="${k}"]`); e?.click(); return !!e; }, k);
  const check = async (name) => { await p.waitForTimeout(500); const s = await p.evaluate(() => __gear.stranded()); if (s.length) bad++; console.log(s.length ? 'FAIL' : 'ok  ', size, name, s.length ? 'cannot reach: ' + s.join(' | ') : ''); };
  await close(); await p.waitForTimeout(400);
  for (const t of ['play', 'loadouts', 'streaks', 'operator', 'cases', 'stats']) { await click('nav ' + t); await check('tab ' + t);
    if (t === 'cases') for (const k of ['camo', 'name', 'melee', 'scene']) { await click('tab ' + k); await check('cases ' + k); }
    if (t === 'operator' && (await click('melee'))) { await check('melee sheet'); await close(); } }
  const sheets = await p.evaluate(() => [...document.querySelectorAll('header button, nav ~ * button')].map((e) => e.getAttribute('data-k')).filter(Boolean));
  for (const k of ['cog', 'me', 'private', 'party']) { if (!sheets.includes(k) && !(await p.evaluate((k) => !!document.querySelector(`[data-k="${k}"]`), k))) continue; await click(k); await check('sheet ' + k);
    if (k === 'settings') for (const pg of ['Sound', 'Graphics', 'Button list', 'Button guide', 'Controls']) { const ok = await p.evaluate((t) => { const e = [...document.querySelectorAll('.modal [role=tab], .modal .tabs button')].find((x) => x.textContent.trim() === t); e?.click(); return !!e; }, pg); if (ok) await check('settings ' + pg); }
    await close(); await p.waitForTimeout(300); }
  await p.close();
}
await b.close(); console.log(bad ? `${bad} problems` : 'every button can be reached'); process.exit(bad ? 1 : 0);
