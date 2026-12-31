// A repeatable stress run for one graphics setting: matches in a row on the given maps, eight soldiers each, everyone else in a machine-mind skin,
// with the game's own counts after each (shapes, pictures and shaders on the graphics card, page memory) and the time a frame takes.
// node tools/stress.mjs [setting: lite|0|1|2|3] [maps,by,comma] [matches]   needs the built game served (npx vite preview, PORT, default 4173)
// CHROME=/path/to/chrome picks the browser. Frame times from a software renderer only compare settings with each other: they say nothing about a real device.
import { createRequire } from 'node:module';
const req = createRequire(process.env.PW ?? '/opt/node22/lib/node_modules/'), { chromium } = req('playwright');
const [gfx = 'lite', mapList = 'dockyard,op55', count = '6'] = process.argv.slice(2), maps = mapList.split(','), N = +count;
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-zygote', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('ERROR', e.message); });
await p.addInitScript((g) => { localStorage.setItem('gear.settings.v2', JSON.stringify({ graphics: g })); localStorage.setItem('gear.profile.v1', JSON.stringify({ name: 'Cozy', named: true })); }, gfx);
await p.goto(`http://localhost:${process.env.PORT ?? 4173}/?debug`); await p.waitForFunction(() => window.__gear, null, { timeout: 120000 });
await p.evaluate(() => { __gear.stop(); __gear.appMatch(); __gear.soldiersHere(); }); await p.waitForFunction(() => __gear.soldiersHere(), null, { timeout: 120000 });
const rows = [];
for (let i = 0; i < N; i++) {
  const map = maps[i % maps.length], r = await p.evaluate(([map, i]) => {
    const G = __gear, ffa = i % 2; G.begin({ map, rules: { mode: ffa ? 'ffa' : 'tdm', limit: 50, seconds: 600, warmup: 0 }, you: { name: 'Cozy', team: 0, kit: G.state().me.kit }, others: Array.from({ length: 7 }, (_, k) => ({ name: 'b' + k, team: ffa ? k + 1 : k < 3 ? 0 : 1 })), skill: 'normal', targets: false }); G.appMatch();
    let k = 0; for (const g of G.ghosts.values()) g.skin = 6 + (k++ % 3);
    for (let f = 0; f < 30; f++) G.step(1 / 60); const t0 = performance.now(), times = []; for (let f = 0; f < 90; f++) { const a = performance.now(); G.step(1 / 60); times.push(performance.now() - a); }
    times.sort((x, y) => x - y); window.gc?.(); const m = G.memory(), heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
    return { map, shapes: m.geometries, pictures: m.textures, shaders: G.programs(), heapMB: heap, avgMs: +((performance.now() - t0) / 90).toFixed(1), worstMs: +times[Math.floor(times.length * 0.99)].toFixed(1), lite: G.Q.lite, level: G.Q.level };
  }, [map, i]);
  rows.push(r); console.log(i + 1, JSON.stringify(r));
}
const [a, z] = [rows[Math.min(2, rows.length - 1)], rows.at(-1)], grew = { shapes: z.shapes - a.shapes, pictures: z.pictures - a.pictures, heapMB: z.heapMB - a.heapMB };
const ok = grew.shapes < 25 && grew.pictures < 8 && grew.heapMB < 40; if (!ok) bad++;
console.log(ok ? 'ok  ' : 'FAIL', `setting ${gfx}: after the third match ${a.shapes} shapes, ${a.pictures} pictures, ${a.heapMB} MB; after the last ${z.shapes}, ${z.pictures}, ${z.heapMB} MB`);
await b.close(); process.exit(bad ? 1 : 0);
