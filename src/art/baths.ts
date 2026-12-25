// What The Baths look like: a city bathhouse, refitted a few years ago, on a bright cold morning. The heating is on, the towels are fresh and nobody has come.
// Walls, floors and ceilings in baths_shell.ts, the pool hall and its light in baths_pool.ts, the other rooms in baths_rooms.ts, the street in baths_city.ts.
import * as T from 'three';
import { Batch, Q, uvBox } from './materials.js';
import { K } from './kit_out';
import { BATHS_SOLIDS, TUB } from '../sim/map_baths';
import { SUN, clock, ripple } from './baths_bits';
import { city, sky } from './baths_city';
import { air, poolHall, steam } from './baths_pool';
import { ROOMS, rooms } from './baths_rooms';
import { shell } from './baths_shell';

/** solids nobody has drawn show as plain blocks, so nothing solid is ever invisible */
const DRAWN = new Set(['bwall', 'blint', 'endpost', 'bwin', 'bhigh', 'blouvre', 'pwin', 'bentry', 'ledge', 'broke', 'fall', 'clere', 'pier', 'slat', 'guard', 'scrubber', 'lounger', 'boxbench', 'towelcart', 'plunge', 'loungestack', ...ROOMS]);
export function baths(s: T.Scene) {
  const b = new Batch(), far = new Batch(), low = !Q.shadow; s.background = new T.Color('#cfd0c8'); s.fog = new T.FogExp2('#cdd0ca', 0.0055); s.add(sky());
  shell(b); const head = poolHall(b, s); rooms(b, s); city(far); s.add(head); air(s);
  for (const q of BATHS_SOLIDS) if (!DRAWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false);
  const puffs: number[][] = []; for (let i = 0; i < (Q.level > 0 ? 34 : 16); i++) { const u = (i * 0.618) % 1, v = (i * 0.377) % 1, x = -5.6 + u * 11.2, z = -4.4 + v * 7.8; puffs.push([x, 0, z, 0.45 + v * 0.35, 0.85 + u * 0.5, 0.085, x + z * 0.3 < 1 ? 0.8 : 0.1]); } for (let i = 0; i < (Q.level > 0 ? 14 : 6); i++) puffs.push([TUB.x + Math.sin(i * 2.4) * 0.8, TUB.h - 0.1, TUB.z + Math.cos(i * 2.4) * 0.8, 0.9 + (i % 3) * 0.4, 0.75, 0.11, 0.35]); for (let i = 0; i < 5; i++) puffs.push([-9.4 - i * 1.57, 0.2, -12.2, 1.5, 0.7, 0.07, 0.1]); s.add(steam(puffs));
  s.add(new T.HemisphereLight('#e2ebee', '#c2b6a4', low ? 2.6 : 1.8)); const l = new T.DirectionalLight('#ffd6a0', low ? 1.2 : 4.5); l.position.copy(SUN).multiplyScalar(1.6); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -32, right: 32, top: 22, bottom: -22, near: 5, far: 150 }); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.035; }
  for (const [c, k, d, x, y, z] of [['#ff9a4a', 26, 9, 12.2, 2.3, -11.4], ['#ffe0b4', 16, 12, -24.4, 2.9, -0.4], ['#9fe6d8', 13, 10, 17.4, 2.6, -0.5], ['#8fdcff', 15, 9, 0, 2.6, 9.6]] as [string, number, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.5); p.position.set(x, y, z); s.add(p); }
  let t = 0; return { moving: [head] as T.Object3D[], ripple, tick(dt: number) { t += dt; clock.value = t % 3600; head.rotation.y = Math.sin(t * 0.31) * 0.95 + Math.sin(t * 0.13) * 0.25; head.rotation.x = 0.1; } };
}
