// Pictures of Gun Ladder on every screen, and a check that nothing new is built once the match runs. node tools/ladder.mjs OUT_DIR [port]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright'), out = process.argv[2], URL_ = `http://localhost:${process.argv[3] ?? 4496}/?debug`;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, width, height, touch, graphics] of [['pc', 1600, 900, false, '1'], ['console', 1280, 639, false, 'lite'], ['side', 844, 390, true, 'lite'], ['up', 390, 844, true, 'lite']].filter(([n]) => !process.argv[4] || process.argv[4].split(',').includes(n))) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.setDefaultTimeout(150000); p.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  await c.addInitScript((g) => { localStorage.setItem('gear.profile.v1', JSON.stringify({ name: 'Matt', named: true })); localStorage.setItem('gear.settings.v2', JSON.stringify({ graphics: g, raised: true, setup: { map: 'store', mode: 'ladder', rivals: 7, skill: 'normal' } })); }, graphics);
  await p.goto(URL_); await p.waitForSelector('.title'); await p.click('.title'); await p.click('.way.private'); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${name}-lobby.png` });
  if (name === 'pc' || name === 'up') { await p.click('[data-k=map]'); await p.waitForTimeout(700); if (name === 'up') await p.click('.modal button:text-is("Rules")').catch(() => {}); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${name}-setup.png` }); await p.locator('.modal .sheet-foot button').last().click(); }
  await p.click('text=Start match'); await p.waitForFunction(() => __gear.state().match.ladder && __gear.state().match.phase === 'live');
  const at = () => p.evaluate(() => ({ programs: __gear.programs(), gun: __gear.state().me.weapon.name, ammo: __gear.state().me.ammo })), start = await at(), step = (n, lead) => p.evaluate(([n, lead]) => { const { match: m, me } = __gear.state(); m.damage = () => {}; if (!me.alive) m.respawn(me); m.players.filter((q) => q !== me).forEach((q, i) => m.ladder.put(q, i ? Math.max(0, lead - 2 - i) : lead)); m.ladder.put(me, n - 1); m.ladder.move(me, 1); }, [n, lead]);
  await step(6, 9); await p.waitForTimeout(1600); await p.screenshot({ path: `${out}/${name}-step7.png` });
  for (let n = 1; n < 17; n++) { await step(n, 9); await p.waitForTimeout(260); }
  await step(17, 14); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}-knife.png` }); await p.waitForTimeout(3200); if (!(await at()).gun.includes('Knife')) await step(17, 14); await p.screenshot({ path: `${out}/${name}-hold.png` });
  if (!touch) { await p.keyboard.down('Tab'); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}-board.png` }); await p.keyboard.up('Tab'); } else { await p.locator('.ld').dispatchEvent('pointerdown'); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}-board.png` }); }
  console.log(name, 'shaders before and after all 18 steps', start.programs, (await at()).programs, JSON.stringify(await at())); await c.close();
}
await b.close();
