// What Bargain Morty's looks like: a discount store and charging forecourt at two in the morning, raining, lights on, still open, nobody in it.
// The building in store_shell.ts, the shop floor in store_shop.ts, the back rooms in store_back.ts, everything outdoors in store_lot.ts, the street in store_city.ts, shared pieces in store_bits.ts.
import * as T from 'three';
import { Batch, Q, uvBox } from './materials.js';
import * as I from './kit_in';
import { CANOPY, DOORS, FRONT, GLASS, HALL, HX, HZ, MID, SHELVES, STORE_GAPS, STORE_SOLIDS, WASH, X0, X1, BACK } from '../sim/map_store';
import { HP, K, all, clock, fine, gloss, rain, rng, wet, type Seen } from './store_bits';
import { city, skyPicture } from './store_city';
import { BACKROOMS, backRooms } from './store_back';
import { SHOP, shop } from './store_shop';
import { lot, washTunnel } from './store_lot';
import { DARK, PANEL, building, panels } from './store_shell';
import { skyDome } from './mujin_sky';

const DRAWN = new Set(['ceiling', 'edge', 'washnet', 'washroof', 'mglass', 'mwallin', 'mwallout', 'mlint', 'mpier', 'msill', 'mhead', 'mjag', 'washwall', 'mtruck', 'mcondense', 'mgenset', 'mpallets', 'mdump', 'mlocker', 'mvend', 'mice', 'mrecycle', 'mtrolley', 'mshelter', 'mshelterroof', 'misland', 'mcharger', 'mpump', 'mbin', 'mpost', 'mcanopy', 'mcar', 'mbattery', 'madwall', 'mtotem', 'mtrolleyrow', 'mstand', 'mgascage', 'mkrail', 'mbooth', 'mbollard', 'mbrush', 'mpay', 'mvac', ...SHOP, ...BACKROOMS]);
/** the shop front as the wet ground sees it: windows, the red band, the name */
function frontPicture(): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!, r = rng(3), U = (x: number) => ((x + 18) / 36) * 1024, V = (y: number) => 256 - (y / 9) * 256, box = (x0: number, x1: number, y0: number, y1: number, f: string) => { g.fillStyle = f; g.fillRect(U(x0), V(y1), U(x1) - U(x0), V(y0) - V(y1)); }; g.fillStyle = '#0b1019'; g.fillRect(0, 0, 1024, 256); box(X0 - 0.3, X1 + 0.3, 0, 4.4, '#22262b');
  for (const [a, e] of [...GLASS, [DOORS.x0, DOORS.x1], [9.2, 11.2]]) { box(a, e, 0.3, 3.1, '#f4d9a8'); for (let x = a; x < e; x += 0.34) { box(x, x + 0.3, 0.4, 0.6 + r() * 1.3, ['#c98d4e', '#a8553a', '#d9bd86', '#8f7d5c'][Math.floor(r() * 4)]); } for (let x = a; x < e; x += 1.25) box(x - 0.04, x + 0.04, 0.3, 3.1, '#3a3630'); } box(X0 - 0.3, X1 + 0.3, 3.1, 3.4, '#ffdca0'); box(-5.9, 3.5, 3.65, 5.35, '#b23a22'); g.fillStyle = '#fff1cf'; g.font = "800 34px 'Saira Condensed'"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BARGAIN MORTY’S', U(-1.2), V(4.5)); box(-17.9, X0 - 0.4, 3.3, 3.9, '#a83826'); box(-17.6, X0 - 0.4, 0.2, 3.2, '#3d6a80'); box(13.9, 16.9, 0.2, 2.4, '#caa878');
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
const sheet = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number) => { const o = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-HP), m); o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); o.renderOrder = -1; return o; };
/** open to the sky here? */
const outdoors = (x: number, z: number) => !(x > X0 - 0.4 && x < X1 + 1.2 && z > BACK - 0.4 && z < FRONT + 1.8) && !(x < WASH.x1 && z > WASH.z0 && z < WASH.z1) && !(Math.abs(x - CANOPY.x) < CANOPY.w / 2 && Math.abs(z - CANOPY.z) < CANOPY.d / 2) && !(x > 13.9 && x < 16.9 && z > 2.8 && z < 7.8);
function weather(s: T.Scene) {
  const r = rng(15), out: number[][] = [], n = fine() ? 3600 : 800; while (out.length < n) { const x = (r() - 0.5) * (HX * 2 + 14), z = (r() - 0.5) * (HZ * 2 + 18); if (!outdoors(x, z)) continue; const front = Math.max(0, 1 - Math.abs(z - 9.5) / 4) * (Math.abs(x) < 13 ? 1 : 0), edge = Math.max(0, 1 - Math.abs(Math.max(Math.abs(x - CANOPY.x) - CANOPY.w / 2, Math.abs(z - CANOPY.z) - CANOPY.d / 2)) / 2.5), warm = Math.min(1, front + edge); out.push([x, z, 11, 0, 0.2 + warm * 0.3, warm]); }
  for (const g of STORE_GAPS) for (let i = 0; i < (fine() ? 190 : 70); i++) out.push([g.x + (r() - 0.5) * (g.w - 0.5), g.z + (r() - 0.5) * (g.d - 0.5), 9, 0, 0.42, 0.75]);
  // it runs off the canopy, the awning and the broken frames in lines
  for (let i = 0; i < (fine() ? 90 : 30); i++) { out.push([CANOPY.x + (r() - 0.5) * CANOPY.w, CANOPY.z + (i % 2 ? 1 : -1) * (CANOPY.d / 2 + 0.06), CANOPY.b, 0, 0.55, 0.9]); out.push([X0 + r() * 23.6, FRONT + 1.78, 3.2, 0, 0.55, 0.95]); } for (const g of STORE_GAPS) for (let i = 0; i < 26; i++) out.push([g.x + (r() < 0.5 ? -1 : 1) * (g.w / 2 - 0.08), g.z + (r() - 0.5) * g.d, HALL, 0, 0.6, 0.85]); s.add(rain(out));
}
export function store(s: T.Scene) {
  const b = new Batch(), far = new Batch(), low = !fine(), sky = skyPicture(); s.background = new T.Color('#141c2a'); s.fog = new T.FogExp2('#26303f', 0.0075); s.add(skyDome(sky));
  building(b); shop(b); backRooms(b); lot(b); const cyc = ['#ff5a30', '#ffd27a', '#4ac4ff'].map((c) => new T.MeshBasicMaterial({ color: c })), bars = washTunnel(b, cyc); city(far, b);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of STORE_SOLIDS) if (!DRAWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false); for (const g of bars) g.build(s, false);
  const dead = new T.MeshBasicMaterial({ color: '#fff4e2' }), f = new Batch(); for (const p of panels()) if (p.on === 2) f.add(dead, uvBox(PANEL.w, 0.02, PANEL.d), p.x, HALL - 0.045, p.z); f.build(s, false);
  const block = (k: number, ...kinds: string[]): Seen[] => all(...kinds).filter((q) => !q.r).map((q) => [q.x - q.w / 2, q.z - q.d / 2, q.x + q.w / 2, q.z + q.d / 2, q.h, k]);
  // the wet, outside and under the broken rooflights, and the shop's shine
  const water = wet(sky, frontPicture(), [CANOPY.x - CANOPY.w / 2, CANOPY.z - CANOPY.d / 2, CANOPY.x + CANOPY.w / 2, CANOPY.z + CANOPY.d / 2, CANOPY.b], [[X0 - 0.3, BACK, X1 + 0.3, FRONT, 4.4, 0], ...block(0, 'mbattery', 'mtruck'), ...(low ? [] : [...block(3, 'madwall', 'mvend'), ...block(0, 'mgascage', 'mcharger', 'mpump', 'mgenset', 'mrecycle')])]); s.add(sheet(water, -HX, HX, 8.45, HZ, 0.022), sheet(water, X1 + 0.32, HX, -HZ, 8.45, 0.022), sheet(water, -HX, X1 + 0.32, -HZ, BACK - 0.15, 0.022), sheet(water, -HX, X0 - 0.32, BACK - 0.15, WASH.z0, 0.022), sheet(water, -HX, X0 - 0.32, WASH.z1, 8.45, 0.022));
  const P = PANEL, floor = gloss([...block(1, 'mcool', 'mfreeze'), ...block(2, 'mshelf'), ...(low ? [] : block(2, 'mfruit', 'mself', 'mtill', 'mtower', 'mbakery'))], `vec2 g=vec2((p.x-(${P.x0.toFixed(2)}))/${P.dx.toFixed(2)},(p.z-(${P.z0.toFixed(2)}))/${P.dz.toFixed(2)}),i=floor(g+.5),q=abs(g-i)*vec2(${P.dx.toFixed(2)},${P.dz.toFixed(2)});float on=step(-.5,i.x)*step(i.x,${P.nx - 1}.5)*step(-.5,i.y)*step(i.y,${P.nz - 1}.5),k=mod(i.x*7.+i.y*5.,13.);on*=min(1.,${DARK});on*=step(.5,abs(k-4.));${STORE_GAPS.map((h) => `on*=1.-step(abs(p.x-(${h.x.toFixed(2)})),${(h.w / 2 + 0.3).toFixed(2)})*step(abs(p.z-(${h.z.toFixed(2)})),${(h.d / 2 + 0.2).toFixed(2)});`).join('')}float e=.05+soft*.2;c+=vec3(1.5,1.38,1.2)*on*smoothstep(${(P.w / 2).toFixed(3)}+e,${(P.w / 2).toFixed(3)}-e,q.x)*smoothstep(${(P.d / 2).toFixed(3)}+e,${(P.d / 2).toFixed(3)}-e,q.y);`); s.add(sheet(floor, X0 + 0.02, X1 - 0.02, MID + 0.16, FRONT - 0.2, 0.016)); void SHELVES;
  weather(s);
  s.add(new T.HemisphereLight('#93a9cf', '#6d5c48', low ? 2.8 : 2)); const l = new T.DirectionalLight('#9db8ea', Q.shadow ? 2.3 : 1.1); l.position.set(-26, 46, 30); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 5, far: 110 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  const L: [string, number, number, number, number, number][] = [['#ffe6c0', 25, 14, -1.6, 3.2, 1.6], ['#ffe9cc', 30, 20, -1, 3.1, 13.4], ['#ffe6c0', 24, 15, 7, 3.2, -0.6], ['#dfeeff', 34, 14, 5.6, 3.1, -11], ['#ffcf94', 70, 19, -4, 4.4, -17.4], ['#ffcf94', 56, 17, 14.6, 4, -2], ['#bfe4f4', 34, 12, -15, 3, 1.4], ['#9fd0ff', 7, 8, -9.95, 1.7, -2.6]]; for (const [c, k, d, x, y, z] of low ? L.slice(0, 3) : L) { const p = new T.PointLight(c, k, d, 1.35); p.position.set(x, y, z); s.add(p); }
  void I; let t = 0; return { moving: [] as T.Object3D[], tick(dt: number) { t += dt; clock.value = t % 3600; const k = [0, 1, 2].map((i) => Math.max(0.12, Math.sin(t * 0.55 - i * 2.1)) * 2.4); cyc.forEach((m, i) => m.color.set(['#ff5a30', '#ffd27a', '#4ac4ff'][i]).multiplyScalar(k[i])); const j = Math.sin(t * 31) * Math.sin(t * 7.3) * Math.sin(t * 1.9); dead.color.set('#fff4e2').multiplyScalar(j > 0.16 ? 1.5 : j > -0.2 ? 0.5 : 0.12); } };
}
