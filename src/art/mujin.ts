// What Mujin Auto-Rail looks like: a metro that runs itself, at dusk, just after rain. Sky, light and the bare ground here; the slanted station and tunnels in mujin_station.ts,
// concourse and hall in mujin_hall.ts, the park in mujin_park.ts, the plaza and the city in mujin_plaza.ts, shared pieces in mujin_bits.ts.
import * as T from 'three';
import { Batch, Q, rng, uvBox } from './materials.js';
import { K } from './kit_out';
import { MUJIN } from '../sim/maps';
import { MID, out } from '../sim/map_mujin';
import { INNER, halls } from './mujin_hall';
import { DRAWN, express, passing, station } from './mujin_station';

const [AX, AZ] = out(0, -3), [BX, BZ] = out(0, 7.4), LAMPS: [string, number, number, number, number, number][] = [['#fff0dc', 15, 15, BX, 2.9, BZ], ['#fff0dc', 15, 13, AX, 2.9, AZ], ['#ffe9cf', 17, 15, MID, 3, 11.8], ['#ffe2b8', 20, 17, MID, 5.2, 24], ['#8fdcff', 7, 7, -0.6, 2.4, 13.2]];
const SUN = new T.Vector3(-70, 24, 22);
export function mujin(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#7d7f92'); s.fog = new T.FogExp2('#8d8494', 0.006);
  station(b); halls(b, rng(33));
  for (const q of MUJIN.solids) if (!DRAWN(q) && !INNER(q) && !['ceiling', 'edge', 'apron', 'above', 'ground', 'pond', 'bank', 'cardeck'].includes(q.kind)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(-1, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(-1, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); const ex = express(); s.add(ex);
  s.add(new T.HemisphereLight('#a7b4d8', '#6d625c', low ? 2.1 : 1.6)); const l = new T.DirectionalLight('#ff9a5c', Q.shadow ? 3.6 : 1.6); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -58, right: 58, top: 34, bottom: -34, near: 5, far: 170 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  // lamps that matter: the platform's two, the concourse, the hall, the mainframe
  for (const [c, k, d, x, y, z] of low ? LAMPS.slice(0, 3) : LAMPS) { const p = new T.PointLight(c, k * (low ? 1.3 : 1), d, 1.4); p.position.set(x, y, z); s.add(p); }
  let t = 0; return { moving: [ex] as T.Object3D[], tick(dt: number) { t += dt; passing(ex, t); } };
}
