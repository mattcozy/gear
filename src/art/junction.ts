// What Junction looks like: the end of a quiet suburb while the hills burn, where a driverless train stopped itself and the houses locked everyone out. Sky and light here;
// the ground and the desert in junction_land.ts, the crossing in junction_train.ts, shared surfaces and signs in junction_bits.ts.
import * as T from 'three';
import { Batch, Q, uvBox } from './materials.js';
import { K } from './kit_out';
import { skyDome } from './mujin_sky';
import { JUNCTION } from '../sim/maps';
import { SUN, ground } from './junction_land';
import { fireSky, wildfire } from './junction_fire';
import { TRAINED, train } from './junction_train';
import { HOMED, homes } from './junction_homes';
import { BARRED, eateries } from './junction_bar';
import { STREETED, street } from './junction_street';

const KNOWN = new Set(['edge', 'lintel', 'post', ...TRAINED, ...HOMED, ...BARRED, ...STREETED]);
export function junction(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#8a5232'); s.fog = new T.FogExp2('#8f5a38', 0.0085); s.add(skyDome(fireSky()));
  ground(b); train(b); homes(b); eateries(b); street(b);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of JUNCTION.solids) if (!KNOWN.has(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s);
  s.add(new T.HemisphereLight('#e0b493', '#8a5a3a', low ? 2.35 : 1.95)); const l = new T.DirectionalLight('#ff9e5c', Q.shadow ? 3.1 : 2); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -40, right: 40, top: 32, bottom: -32, near: 5, far: 150 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  // four lamps that matter: the bar, the pizzeria, and one in each home
  for (const [c, k, d, x, y, z] of [['#ffb573', 14, 11, -10.4, 2.3, -9], ['#ffc890', 12, 11, 10.4, 2.3, 9], ['#ffe0b0', 9, 9, -22.4, 2.3, -10.3], ['#ffe0b0', 9, 9, 22.4, 2.3, 10.3]].slice(0, low ? 2 : 4) as [string, number, number, number, number, number][]) { const p = new T.PointLight(c, k, d, 1.5); p.position.set(x, y, z); s.add(p); }
  return wildfire(s);
}
