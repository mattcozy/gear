// What The Stack looks like: a new training campus at hard midday. Shared pieces in stack_bits.ts, the tower in stack_tower.ts,
// the shoot-house, tent, street front, pavilion and run-through modules in stack_rooms.ts, ground, planting, fence, hills and city in stack_yard.ts.
import * as T from 'three';
import { Batch, Q } from './materials.js';
import { STACK, TOWER } from '../sim/map_stack';
import { K, uvBox } from './stack_bits';
import { scanner, tower } from './stack_tower';
import { ROOMS, hoist, rooms } from './stack_rooms';
import { SUN, beyond, ground, sky } from './stack_yard';

const DRAWN = new Set(['edge', 'air', 'tmod', 'tcore', 'tcase', 'tcol', 'tdeck', 'tramp', 'tstair', 'trail', 'tglass', 'tsill', 'tpost', 'tdesk', 'troof', ...ROOMS]);
export function stack(s: T.Scene) {
  const b = new Batch(), far = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#c4cdd0'); s.fog = new T.FogExp2('#c3cace', 0.0036); s.add(sky());
  ground(b); tower(b); rooms(b); beyond(far);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of STACK.solids) if (!DRAWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - (q.b ?? 0), q.d, 0.4), q.x, (q.h + (q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false);
  const head = new T.Group(), g = new Batch(); scanner(g); g.build(head); head.position.set(2.4, TOWER.top - 0.3 + 3.95, -0.4 - 2.7); s.add(head); const lift = new T.Group(), h = new Batch(); hoist(h); h.build(lift); s.add(lift);
  s.add(new T.HemisphereLight('#cfe0ee', '#b8a98c', low ? 2.7 : 1.75)); const l = new T.DirectionalLight('#fff1d8', low ? 2.2 : 4.7); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 5, far: 120 }); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.035; }
  for (const [c, k, d, x, y, z] of [['#fff0d8', 12, 9, 0, 2.4, -1.6], ['#dff0ff', 16, 12, 18, 3.2, -12.2], ['#ffe9c8', 9, 9, 0, L1Y, 0.4]] as [string, number, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.5); p.position.set(x, y, z); s.add(p); }
  let t = 0; return { moving: [head, lift] as T.Object3D[], tick(dt: number) { t += dt; head.rotation.y = t * 0.7; lift.position.x = Math.sin(t * 0.11) * 3.6; } };
}
const L1Y = 5.2;
