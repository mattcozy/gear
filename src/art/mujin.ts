// What Mujin Auto-Rail looks like: a metro that runs itself, at dusk, just after rain. Sky, light and the bare ground here; the slanted station and tunnels in mujin_station.ts,
// concourse and hall in mujin_hall.ts, the park in mujin_park.ts, the plaza and the city in mujin_plaza.ts, shared pieces in mujin_bits.ts.
import * as T from 'three';
import { Batch, Q, rng, uvBox } from './materials.js';
import { K } from './kit_out';
import { MUJIN } from '../sim/maps';
import { MID, P, out } from '../sim/map_mujin';
import { PARKED, park } from './mujin_park';
import { STREET, plaza, streets } from './mujin_plaza';
import { SUN, skyDome, skyPicture, water } from './mujin_sky';
import { INNER, halls } from './mujin_hall';
import { DRAWN, express, faulty, passing, station, stutter } from './mujin_station';

const [AX, AZ] = out(0, -3), [BX, BZ] = out(0, 7.4), LAMPS: [string, number, number, number, number, number][] = [['#ffe6c4', 11, 15, BX, 2.9, BZ], ['#ffe6c4', 9, 13, AX, 2.9, AZ], ['#ffe9cf', 14, 15, MID, 3, 11.8], ['#ffe2b8', 17, 17, MID, 5.2, 24], ['#8fdcff', 7, 7, -0.6, 2.4, 13.2]];
const KNOWN = new Set(['ceiling', 'hallroof', 'edge', 'apron', 'above', 'ground', 'pond', 'bank', 'cardeck', 'landing', 'step', 'vend']);
export function mujin(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#7d7f92'); s.fog = new T.FogExp2('#8d8494', 0.006);
  const far = new Batch(), dusk = skyPicture(), pond = water(dusk, '#1c2a2a', 1, 0.022, false), wet = water(dusk, '#15181b', 1, 0.006, true); s.add(skyDome(dusk));
  station(b); halls(b, rng(33)); park(b, s, pond); streets(b, s, wet); plaza(b, far);
  // anything nobody has drawn shows as a plain block, so nothing solid is ever invisible
  for (const q of MUJIN.solids) if (!DRAWN(q) && !INNER(q) && !PARKED.has(q.kind) && !STREET.has(q.kind) && !KNOWN.has(q.kind) && !((q.b ?? 0) >= P)) b.add(K.concrete(), uvBox(q.w, q.h - Math.max(-1, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(-1, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s); far.build(s, false); const ex = express(); s.add(ex); const bad = faulty(); s.add(bad);
  s.add(new T.HemisphereLight('#c3c9dc', '#85786e', low ? 2.5 : 1.95)); const l = new T.DirectionalLight('#ff9a5c', Q.shadow ? 4.2 : 1.8); l.position.copy(SUN); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -58, right: 58, top: 34, bottom: -34, near: 5, far: 170 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  // lamps that matter: the platform's two, the concourse, the hall, the mainframe
  for (const [c, k, d, x, y, z] of low ? LAMPS.slice(0, 3) : LAMPS) { const p = new T.PointLight(c, k * (low ? 1.3 : 1), d, 1.4); p.position.set(x, y, z); s.add(p); }
  let t = 0; return { moving: [ex, bad] as T.Object3D[], tick(dt: number) { t += dt; passing(ex, t); stutter(bad, t); pond.uniforms.time.value = wet.uniforms.time.value = t; } };
}
