// Junction, bare: every solid as a plain block, to judge the layout from above.
import * as T from 'three';
import { Batch, flatMetal, uvBox } from './materials.js';
import { JUNCTION } from '../sim/maps';
import { CIRCLE, ROAD, TRACK, TILT, line } from '../sim/map_junction';
const COL: Record<string, string> = { hwall: '#8a5a44', upper: '#8a5a44', gwall: '#b9b9b2', groof: '#6a6a6c', bwall: '#7d4535', bwall2: '#7d4535', broof: '#7a7a78', parapet: '#7d4535', lot: '#c3c3bb', hedge: '#54703c', hedgelow: '#54703c', tallhedge: '#54703c', silver: '#9fb0bc', silverroof: '#9fb0bc', silverdeck: '#7d8890', rust: '#8a4430', rustroof: '#8a4430', rustdeck: '#6d3a2b', twall: '#c4824e', tlow: '#c4824e', slab: '#a5a094' };
export function junction(s: T.Scene) {
  const b = new Batch(), m = (c: string) => flatMetal(c, 0.9, 0) as T.Material; s.background = new T.Color('#d9c79c');
  b.add(m('#c9b27e'), uvBox(200, 0.1, 160), 0, -0.1, 0).add(m('#7f9a58'), uvBox(59, 0.04, 62), 0, -0.05, 0).add(m('#8d8d8a'), new T.CylinderGeometry(CIRCLE + 2.6, CIRCLE + 2.6, 0.04, 48), 0, -0.03, 0).add(m('#55585a'), new T.CylinderGeometry(CIRCLE, CIRCLE, 0.04, 48), 0, -0.02, 0).add(m('#55585a'), uvBox(ROAD[1] - ROAD[0], 0.04, 50), (ROAD[0] + ROAD[1]) / 2, -0.02, 30);
  for (const v of [-TRACK, TRACK]) { const [x, z] = line(0, v); b.add(m('#8a7f70'), uvBox(120, 0.04, 3), x, 0, z, 0, TILT); for (const e of [-0.72, 0.72]) { const [X, Z] = line(0, v + e); b.add(m('#3a3532'), uvBox(120, 0.14, 0.08), X, 0.07, Z, 0, TILT); } }
  for (const q of JUNCTION.solids) if (q.kind !== 'edge') { const y0 = q.b ?? 0; b.add(m(COL[q.kind] ?? (q.x > 8 && q.z > 5 && q.kind === 'hwall' ? '#c98a58' : '#8f8a80')), uvBox(q.w, q.h - y0, q.d), q.x, (q.h + y0) / 2, q.z, 0, q.r ?? 0); }
  b.build(s); s.add(new T.HemisphereLight('#fff4e0', '#a08a68', 2)); const l = new T.DirectionalLight('#ffe2b0', 3); l.position.set(-40, 50, 30); l.castShadow = true; l.shadow.mapSize.setScalar(2048); Object.assign(l.shadow.camera, { left: -50, right: 50, top: 40, bottom: -40, near: 5, far: 170 }); s.add(l, l.target);
  return { moving: [] as T.Object3D[], tick(_dt: number) {} };
}
