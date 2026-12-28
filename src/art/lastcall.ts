// What Last Call looks like.
import * as T from 'three';
import { Batch, Q, flatMetal, uvBox } from './materials.js';
import { LASTCALL } from '../sim/maps';

export function lastcall(s: T.Scene) {
  const b = new Batch(), low = !(Q.level > 0); s.background = new T.Color('#8fbbe0');
  const COL: Record<string, string> = { wall: '#b98d74', front: '#b98d74', iwall: '#c9bda8', screen: '#7a5a3a', upper: '#a86a50', ceiling: '#d8cfc0', bar: '#7a4a28', backbar: '#5a3a24', kitchen: '#c9c2b4', oven: '#a24a34', post: '#5a3a24', pool: '#2f6a4a', booth: '#8a5a38', bench: '#a33a30', benchback: '#a33a30', car: '#aab6bc', cardeck: '#6d787d', carroof: '#c4ccd0', box: '#a34a36', boxdeck: '#6b4a3a', boxroof: '#8a4234', control: '#22282c', catwalk: '#5d676c', picture: '#f2b632', leg: '#4a5358', gate: '#5b6a58', city: '#b07a60', order: '#c98a5a', kegs: '#98a2a6' };
  b.add(flatMetal('#a9a79c', 0.9, 0), uvBox(80, 0.1, 60), 0, -0.05, 0);
  for (const q of LASTCALL.solids) if (q.kind !== 'edge') b.add(flatMetal(COL[q.kind] ?? '#9a948a', 0.8, 0), uvBox(q.w, q.h - Math.max(0, q.b ?? 0), q.d, 0.4), q.x, (q.h + Math.max(0, q.b ?? 0)) / 2, q.z, 0, q.r ?? 0);
  b.build(s);
  s.add(new T.HemisphereLight('#cfe0f2', '#a5917a', low ? 2.4 : 2)); const l = new T.DirectionalLight('#fff0d0', 4); l.position.set(-34, 60, 30); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -40, right: 40, top: 32, bottom: -32, near: 5, far: 150 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; }
  return { moving: [] as T.Object3D[], tick(_dt: number) {} };
}
