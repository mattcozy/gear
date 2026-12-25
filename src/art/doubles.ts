// The pictures a Body Double's screen plays: your own operator, eight steps of a run, from the front and from behind. Painted once before the match.
import * as T from 'three';
import { envMap, Q } from './materials.js';
import { R } from './renderer';
import { Figure, type Crowd } from './figures';
import type { OperatorId } from './operators';
import type { Player } from '../sim/player';
import { FILM } from './devices';

const kept = new Map<string, T.WebGLRenderTarget>(); let set: { scene: T.Scene; cam: T.OrthographicCamera; sun: T.DirectionalLight; sky: T.HemisphereLight; film: T.Mesh; over: T.Scene } | null = null;
const MOST = 6;
function studio() {
  if (set) return set; const scene = new T.Scene(), over = new T.Scene(), cam = new T.OrthographicCamera(-FILM.w / 2, FILM.w / 2, FILM.h / 2, -FILM.h / 2, 0.1, 8), sun = new T.DirectionalLight('#fff', 1), sky = new T.HemisphereLight('#c8d4dc', '#3a3630', 0.6); scene.add(sun, sun.target, sky);
  // the film itself: a trace of grey, a cut edge, and the lines a screen scans in
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = 'rgba(120,136,140,.075)'; x.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 4) { x.fillStyle = 'rgba(8,12,14,.2)'; x.fillRect(0, y, 64, 1.4); } x.strokeStyle = 'rgba(190,204,206,.35)'; x.lineWidth = 1; x.strokeRect(0.5, 0, 63, 127); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const film = new T.Mesh(new T.PlaneGeometry(FILM.w, FILM.h), new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false })); over.add(film); return (set = { scene, cam, sun, sky, film, over });
}
export const doubleKey = (op: string, accent: number, gun: string) => `${op}|${accent}|${gun}`;
/** the picture for this operator, or the nearest thing already painted */
export function doublePicture(key: string): T.Texture | null { const k = kept.get(key) ?? [...kept].find(([n]) => n.split('|')[1] === key.split('|')[1])?.[1] ?? [...kept.values()][0]; return k?.texture ?? null; }
/** paint one. `gun` is borrowed for the picture. Only while a loading picture is up: it draws sixteen small views */
export function paintDouble(key: string, crowd: Crowd, op: OperatorId, accent: number, gun: T.Group, p: Player, world: T.Scene) {
  if (kept.has(key) || !crowd.ready(op).loaded) return; while (kept.size >= MOST) { const [k, v] = kept.entries().next().value!; v.dispose(); kept.delete(k); }
  const w = Q.lite ? 64 : Q.level > 1 ? 168 : 104, h = Math.round((w * FILM.h) / FILM.w), S = studio(), rt = new T.WebGLRenderTarget(w * FILM.frames, h * 2, { type: Q.lite ? T.UnsignedByteType : T.HalfFloatType, samples: Q.lite ? 0 : 4 }); let best: T.DirectionalLight | null = null; world.traverse((o) => { const l = o as T.DirectionalLight; if (l.isDirectionalLight && l.visible && l.intensity > (best?.intensity ?? 0)) best = l; });
  S.scene.environment = envMap(); S.scene.environmentIntensity = world.environmentIntensity; if (best) { const b = best as T.DirectionalLight; S.sun.color.copy(b.color); S.sun.intensity = b.intensity * 0.7; } S.sun.position.set(1.5, 4, -2.5); const squad = crowd.ready(op), home = squad.mesh.parent, at = gun.parent, fig = new Figure(), run = Object.assign(Object.create(p) as Player, { vx: 0, vy: 0, vz: -6.2, crouching: false, sprinting: false, slide: 0, roll: 0, rig: -1, active: 0, reload: 0, grounded: true, height: 1.8, cling: null, shove: 0, weapon: p.kit.guns[0] });
  S.scene.add(squad.mesh, gun); gun.visible = true; for (let i = 0; i < 30; i++) fig.pose(run, 0, 0, 0, 0, 0, 0.05); const was = R.getRenderTarget(), auto = R.autoClear, hue = R.getClearColor(new T.Color()), alpha = R.getClearAlpha(), front = new T.Vector3(0, 0, -1), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false; R.setClearColor('#3a3a38', 0); R.clear(true, true, true); R.autoClear = false;
  for (let i = 0; i < FILM.frames; i++) { fig.pose(run, 0, 0, 0, 0, 0, 0.0679); crowd.begin(); crowd.draw(fig.joints, accent, op, front, { x: 0, y: 0, z: -6.2 }, i * 0.4); crowd.end(); gun.position.copy(fig.gunPos); gun.quaternion.copy(fig.gunQuat); for (const back of [0, 1]) { S.cam.position.set(0, FILM.h / 2 - 0.03, back ? 4 : -4); S.cam.rotation.set(0, back ? 0 : Math.PI, 0); S.cam.updateMatrixWorld(); S.film.position.set(0, FILM.h / 2 - 0.03, 0); S.film.rotation.y = back ? 0 : Math.PI; rt.viewport.set(i * w, back ? 0 : h, w, h); R.setRenderTarget(rt); R.render(S.scene, S.cam); R.render(S.over, S.cam); } }
  R.setRenderTarget(was); R.autoClear = auto; R.setClearColor(hue, alpha); R.shadowMap.autoUpdate = sh; crowd.begin(); crowd.end(); home?.add(squad.mesh); if (at) at.add(gun); else gun.removeFromParent(); rt.texture.generateMipmaps = false; kept.set(key, rt);
}
export function forgetDoubles() { for (const v of kept.values()) v.dispose(); kept.clear(); }
