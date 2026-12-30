// The machine moving in. Something is rebuilding these places a cell at a time: black hexagonal plating creeps over walls and floors from a few points,
// columns of it break ground outside the walls, its towers stand on the skyline and its drones keep watch.
// It is only ever paint and scenery: nothing here can be stood on, hidden behind or bumped into.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Q, paint } from './materials.js';
import type { GameMap } from '../sim/maps';
import type { Solid } from '../sim/solid';

/** maps whose plating comes out of one thing they draw themselves */
const OWN = new Set(['junction', 'lastcall']);
const SEEDS = 8, COLD = new T.Color(0.55, 0.95, 1);
interface Seed { x: number; y: number; z: number; r: number; nx: number; nz: number; top: number; s: Solid | null }
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const WALLS = new Set(['container', 'cont', 'wall', 'part', 'slab', 'pil', 'hut', 'power', 'ply', 'wing', 'tw', 'pump', 'cool', 'coolL', 'coolB', 'shelf', 'dump', 'sill', 'post']);

/** where it got in: spread out, on things tall enough to see */
function seedsOf(map: GameMap): Seed[] {
  const R = rng(map.id.length * 7919 + map.id.charCodeAt(0) * 131), out: Seed[] = [], all = OWN.has(map.id) ? map.solids.filter((s) => s.kind === 'control') /* one source: the train, or the turntable's box */ : map.solids.filter((s) => WALLS.has(s.kind) && s.h - (s.b ?? 0) > 1.6 && ((s.b ?? 0) < 1 || map.id === 'dockyard')), inside = (x: number, z: number) => map.solids.some((q) => { if ((q.b ?? 0) > 1.6 || q.h < 0.6) return false; const c = Math.cos(q.r ?? 0), n = Math.sin(q.r ?? 0), dx = x - q.x, dz = z - q.z; return Math.abs(dx * c - dz * n) < q.w / 2 && Math.abs(dx * n + dz * c) < q.d / 2; });
  for (let k = 0; k < 900 && out.length < SEEDS; k++) {
    const s = all[Math.floor(R() * all.length)]; if (!s) break; const r = s.r ?? 0, long = s.w > s.d, sg = R() < 0.5 ? 1 : -1, u = (R() - 0.5) * 0.7 * (long ? s.w : s.d), lx = long ? u : (sg * s.w) / 2, lz = long ? (sg * s.d) / 2 : u, c = Math.cos(r), n = Math.sin(r);
    const x = s.x + lx * c + lz * n, z = s.z - lx * n + lz * c, nx = long ? sg * n : sg * c, nz = long ? sg * c : -sg * n; if (Math.abs(x) > map.halfX || Math.abs(z) > map.halfZ || inside(x + nx * 0.7, z + nz * 0.7)) continue;
    const gap = map.id === 'dockyard' ? 2.4 : k < 400 ? Math.min(11, map.halfX * 0.46) : map.halfX * 0.3; if (out.some((q) => Math.hypot(q.x - x, q.z - z) < gap)) continue; out.push({ x, z, y: Math.min(s.h, 2.6) * (0.25 + R() * 0.6), r: 3.0 + R() * 2.4, nx, nz, top: s.h, s });
  } return out;
}

const HEAD = `
uniform vec4 tS[${SEEDS}];uniform float tQ[${SEEDS}],tT,tAll;varying vec3 tW;
float tH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.17);}
float tH3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float tN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(tH3(i),tH3(i+vec3(1,0,0)),f.x),mix(tH3(i+vec3(0,1,0)),tH3(i+vec3(1,1,0)),f.x),f.y),mix(mix(tH3(i+vec3(0,0,1)),tH3(i+vec3(1,0,1)),f.x),mix(tH3(i+vec3(0,1,1)),tH3(i+vec3(1,1,1)),f.x),f.y),f.z);}
// distance to the edge of a hexagon, its centre, and the middle of its nearest side
float tHex(vec2 uv,out vec2 c,out vec2 mid){vec2 s=vec2(1.,1.7320508),a=mod(uv,s)-s*.5,b=mod(uv-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b,q=abs(g);c=uv-g;float m=dot(q,vec2(.5,.8660254));mid=c+(q.x>m?vec2(sign(g.x),0.):vec2(sign(g.x)*.5,sign(g.y)*.8660254))*.5;return .5-max(m,q.x);}
vec2 tNear(vec3 p){float f=-9.,d=99.;for(int i=0;i<${SEEDS};i++){float l=distance(p,tS[i].xyz),q=1.-l/tS[i].w;if(q>f){f=q;d=l;}}return vec2(f,d);}
// quick look first: most of a map is nowhere near a seed
bool tFar(vec3 p){float m=9.;for(int i=0;i<${SEEDS};i++){vec3 d=p-tS[i].xyz;m=min(m,dot(d,d)*tQ[i]);}return m>1.26;}`;
// one hexagon at a time, so the edge of the plating is made of whole cells and never a soft stain
const BODY = `
float tIn=0.,tGlow=0.,tRough=0.;{
  vec2 reach=vec2(-1.,0.);if(tAll>.5)reach=vec2(1.,length(tW));else if(WHERE&&!tFar(tW))reach=tNear(tW);
  if(reach.x>-.12){
    vec3 n=abs(normalize(cross(dFdx(tW),dFdy(tW))));int ax=n.y>n.x&&n.y>n.z?1:n.x>n.z?0:2;vec2 uv=(ax==1?tW.xz:ax==0?tW.zy:tW.xy)/.115;
    vec2 c,mid,c2,mid2;float edge=tHex(uv,c,mid),edge2=tHex(uv*.105+.37,c2,mid2);
    vec3 at=tW;vec2 cw=c*.115;if(ax==1)at.xz=cw;else if(ax==0)at.zy=cw;else at.xy=cw;
    float px=max(length(dFdx(uv)),length(dFdy(uv))),k=1.-smoothstep(.22,.8,px),h=tH(floor(c*vec2(2.,1.1547)+.5)+float(ax)*17.);
    float f=tAll>.5?1.:tNear(at).x+(tN(at*1.25)-.5)*.66+(h-.5)*.12-(ax==1?.10:0.);tIn=step(.34,f);float ring=smoothstep(.22,.34,f)*(1.-tIn),w=max(.028,px*.8),line=1.-smoothstep(w,w+.035,edge);
    // only a few of the seams are live, like tracks on a board. Which ones is decided at the middle of each edge, so both sides agree
    float live=step(.84,tH(floor(mid*4.+.5)+float(ax)*31.)),run=step(.58,tH(floor(mid2*4.+.5)+float(ax)*13.)),px2=px*.105,seam=(1.-smoothstep(.007+px2*.6,.013+px2*1.5,edge2))*run;
    float wave=fract(reach.y*.16-tT*.13+h*.02),pulse=exp(-wave*9.)*step(.015,wave),lamp=step(.986,h)*(.5+.5*sin(tT*(.8+h*1.500)+h*90.))*smoothstep(.16,.24,edge);
    // big plates of about twenty cells sit at slightly different depths
    float slab=tH(floor(c*.21)+7.);
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.-ring*line*.75*k),vec3(.034,.039,.045)*(.5+slab*.8+h*.45)*(1.-line*.85*k)*(1.-seam*.5),tIn);tRough=.22+h*.22+slab*.2;
    float close=1.-smoothstep(.05,.17,px),dim=1./(1.+px2*55.);tGlow=tIn*(line*live*close*(.07+pulse*.75)+lamp*close*.45+seam*dim*(.30+pulse*1.5))+ring*line*close*live*.35;
  }}`;
/** every material that knows how to be covered */
export const PLATED = new WeakSet<T.Material>(); let current: Record<string, T.IUniform> = {};
interface Shader { uniforms: Record<string, T.IUniform>; vertexShader: string; fragmentShader: string }
/** the covering, for a material that wants to add it itself. `where` says which parts of it can be covered */
export const plating = () => { const u = current; return (s: Shader, where: string) => cover(s, { ...u, tAll: { value: 0 } }, where); };
function cover(s: Shader, mine: Record<string, T.IUniform>, where: string) {
    Object.assign(s.uniforms, mine);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 tW;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 tw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ntw=instanceMatrix*tw;\n#endif\ntW=(modelMatrix*tw).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>\n${BODY.replace('WHERE', where)}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,tRough,tIn);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.72,tIn);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(0.),tIn)+vec3(${COLD.r.toFixed(3)},${COLD.g.toFixed(3)},${COLD.b.toFixed(3)})*tGlow*1.25;`);
}
function plate(m: T.MeshStandardMaterial, u: Record<string, T.IUniform>, all: boolean) {
  const mine = { ...u, tAll: { value: all ? 1 : 0 } }; m.customProgramCacheKey = () => 'takeover'; PLATED.add(m); if (all) m.userData.whole = true; m.onBeforeCompile = (s) => cover(s, mine, 'true'); return m;
}

/** a stand of six-sided columns, tallest in the middle, like basalt that grew on purpose */
function outcrop(R: () => number, x: number, z: number, wide: number, tall: number, put: (x: number, y: number, z: number, r: number, h: number) => void) {
  const r = 0.34, sx = r * 1.7320508, sz = r * 1.5; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const px = (i + (j & 1) * 0.5) * sx, pz = j * sz, d = Math.hypot(px, pz) / wide; if (d > 1 || R() < 0.12) continue; const h = tall * (1 - d) ** 1.35 * (0.55 + R() * 0.75) + 0.3; put(x + px, 0, z + pz, r * 0.97, h); }
}
const SAYS: Record<string, [string, string][]> = {
  office: [['9 TO 5', 'NOW WITHOUT PEOPLE'], ['VACANCIES', '0. PERMANENTLY']],
  mayday: [['RACE CONTROL', 'DRIVERS NO LONGER NEEDED'], ['LAP TIMES', 'IMPROVING WITHOUT YOU']],
  rise: [['PATIENTS', '8 REMAIN'], ['NEW WING', 'REBUILDING 73%']],
  mujin: [['NO STAFF ON DUTY', 'None are needed'], ['TRAINS RUN ON TIME', 'With or without you'], ['DOORS ARE WATCHING', 'Stand clear']],
  op55: [['FAB 55', 'OUTPUT RESUMING'], ['TOOLS TAKEN 41', 'REBUILT 12']],
  stack: [['UNIT 0219', 'LAYOUT 219. DESIGNED BY NOBODY']], baths: [['POOL', 'COOLANT SOURCE'], ['BATHERS', '0 TODAY']], store: [['THANK YOU FOR SHOPPING', '8 REMAIN'], ['BARGAIN MORTY’S', 'IS NOW UNIT 0417']],
};
/** a notice on a wall, in its own words. The panel is solid so the seams behind it never run through the writing */
function notice(a: string, b: string) {
  const m = paint((g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = '#04080a'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillRect(5, 5, 12, h - 10); g.font = '700 62px "Saira Condensed"'; g.textBaseline = 'middle'; g.fillText(a, 34, h * 0.36, w - 56); g.font = '500 36px "Saira Condensed"'; g.fillText(b, 34, h * 0.7, w - 56); }, 512, 176) as T.MeshStandardMaterial;
  return new T.Mesh(new T.PlaneGeometry(1.7, 0.58), new T.MeshBasicMaterial({ map: m.map, color: COLD.clone().multiplyScalar(0.95), polygonOffset: true, polygonOffsetFactor: -2 }));
}

export function takeover(scene: T.Scene, map: GameMap) {
  const seeds = seedsOf(map), R = rng(map.id.charCodeAt(1) * 977 + 5), tT = { value: 0 }, tS = { value: Array.from({ length: SEEDS }, (_, i) => { const q = seeds[i]; return q ? new T.Vector4(q.x, q.y, q.z, q.r) : new T.Vector4(0, -999, 0, 1); }) }, tQ = { value: tS.value.map((v) => 1 / (v.w * v.w)) }, u = { tS, tQ, tT };
  current = u;
  // paint: every solid, lit surface in the map learns to be covered. Shared materials are copied so guns and hands stay clean.
  const copies = new Map<T.Material, T.Material>();
  scene.traverse((o) => {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return; const one = (m: T.Material): T.Material => { const s = m as T.MeshStandardMaterial; if (!s.isMeshStandardMaterial || s.transparent || s.alphaTest > 0 || (s.emissiveIntensity > 1.5 && s.emissive.getHex() !== 0) || Object.hasOwn(s, 'onBeforeCompile')) return m; let c = copies.get(m); if (!c) { c = plate(s.clone(), u, false); copies.set(m, c); } return c; };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(one) : one(mesh.material);
  });

  const dark = plate(new T.MeshStandardMaterial({ color: '#15191c', roughness: 0.4, metalness: 0.6, envMapIntensity: 1.1 }), u, true), M = new T.Matrix4(), cols: T.Matrix4[] = [], put = (x: number, y: number, z: number, r: number, h: number) => { cols.push(M.clone().makeScale(r, h, r).setPosition(x, y + h / 2 - 0.2, z)); };
  const deep = map.id === 'rise' ? 38 : 0, X = map.halfX, Z = map.halfZ, far: T.BufferGeometry[] = [], drones: { g: T.Group; c: [number, number]; r: [number, number]; y: number; v: number; o: number; fan: T.Mesh }[] = [];
  {
    // it broke ground outside the walls
    const ring = ['office', 'mayday', 'rise', 'mujin', 'junction', 'lastcall', 'op55', 'dockyard', 'baths', 'stack', 'store'].includes(map.id) ? 0 : 9; for (let i = 0; i < ring; i++) { const a = (i / ring) * 6.283 + R() * 0.5, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c) / (X + 3.6), Math.abs(s) / (Z + 3.6)); outcrop(R, c * k * (1 + R() * 0.16), s * k * (1 + R() * 0.16), 1.6 + R() * 1.3, 4.5 + R() * 6.5, put); }
    // the new wing it is building on to the hospital: cells rising from the street beside the east wall, still going up
    if (map.id === 'rise') for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { const x = 38.5 + i * 3.5 + (j & 1) * 1.75, z = -30 + j * 3.03, k = 1 - Math.hypot(i / 4.4, (j - 3.4) / 6.5), h = 38 + (k > 0.55 ? 3 + R() * 7 : -4 - (1 - k) * 22 - R() * 8); put(x, -38, z, 1.98, h); }
    // and it is a long way further on over there
    for (let i = 0; i < (OWN.has(map.id) ? 0 : 9); i++) { const a = R() * 6.283, d = 62 + R() * 46 + deep * 1.2, h = 26 + R() ** 2 * 62 + deep, w = 3 + R() * 6, g = new T.CylinderGeometry(w * 0.55, w, h, 6).rotateY(R() * 2).translate(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); far.push(g); if (R() < 0.6) far.push(new T.CylinderGeometry(w * 1.7, w * 1.7, 1.1, 6).translate(Math.cos(a) * d, h * (0.5 + R() * 0.4) - deep, Math.sin(a) * d)); }
    const a = 0.9, d = 92; if (!OWN.has(map.id)) far.push(new T.TorusGeometry(26, 1.5, 6, 6).rotateY(-a + 1.57).translate(Math.cos(a) * d, 38, Math.sin(a) * d));
    const shell = new T.MeshStandardMaterial({ color: '#0d1012', roughness: 0.35, metalness: 0.7 }), eye = new T.MeshBasicMaterial({ color: COLD.clone().multiplyScalar(2.4) }), beam = new T.MeshBasicMaterial({ color: COLD.clone().multiplyScalar(0.32), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, vertexColors: true });
    for (let i = 0; i < (map.id === 'lastcall' ? 0 : map.id === 'junction' ? 1 : Q.level > 0 ? 3 : 2); i++) {
      const g = new T.Group(), hull = mergeGeometries([new T.CylinderGeometry(0.42, 0.3, 0.16, 6), new T.CylinderGeometry(0.2, 0.34, 0.16, 6).translate(0, 0.15, 0), ...[0, 1, 2].map((k) => new T.BoxGeometry(0.95, 0.05, 0.12).translate(0.62, 0, 0).rotateY((k * 2 * Math.PI) / 3)), ...[0, 1, 2].map((k) => new T.CylinderGeometry(0.2, 0.2, 0.09, 6).translate(1.1, 0, 0).rotateY((k * 2 * Math.PI) / 3))].map((q) => { q.deleteAttribute('uv'); return q; }))!;
      const fan = new T.Mesh(new T.BufferGeometry(), beam); fan.geometry.setAttribute('position', new T.Float32BufferAttribute([0, -0.1, 0, -1.7, -8, 0, 1.7, -8, 0], 3)); fan.geometry.setAttribute('color', new T.Float32BufferAttribute([1, 1, 1, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02], 3)); g.add(new T.Mesh(hull, shell), new T.Mesh(new T.SphereGeometry(0.085, 10, 8).translate(0, -0.1, 0), eye), fan); scene.add(g);
      drones.push({ g, fan, c: [(R() - 0.5) * X * 0.7, (R() - 0.5) * Z * 0.7], r: [X * (0.3 + R() * 0.35), Z * (0.3 + R() * 0.35)], y: 8.5 + i * 1.3, v: (0.07 + R() * 0.05) * (i % 2 ? -1 : 1), o: R() * 6.283 });
    }
  }
  if (cols.length && (map.fall === undefined || deep)) { const I = new T.InstancedMesh(new T.CylinderGeometry(0.96, 1, 1, 6), dark, cols.length); cols.forEach((m, i) => I.setMatrixAt(i, m)); I.castShadow = Q.level > 1; I.receiveShadow = true; I.computeBoundingSphere(); scene.add(I); }
  if (far.length) scene.add(new T.Mesh(mergeGeometries(far.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!, plate(dark.clone(), u, true))); // its own copy: one material can't serve both kinds of mesh without being rebuilt every frame

  // indoors it runs along the ceiling instead: ribbed cable, square turns, a lit joint at every corner
  const roofs = map.solids.filter((s) => s.kind === 'ceiling' && !s.soft), veins: T.BufferGeometry[] = [], joints: T.BufferGeometry[] = [];
  for (const roof of roofs) for (const s of seeds) { if (Math.abs(s.x - roof.x) > roof.w / 2 || Math.abs(s.z - roof.z) > roof.d / 2) continue;
    for (let n = 0; n < 3; n++) { let x = s.x + s.nx * 0.12, z = s.z + s.nz * 0.12, dir = Math.floor(R() * 4); const y = (roof.b ?? 3) - 0.07; for (let k = 0; k < 7; k++) { const len = 0.7 + R() * 2.6, dx = [1, 0, -1, 0][dir], dz = [0, 1, 0, -1][dir], ex = Math.max(roof.x - roof.w / 2 + 0.6, Math.min(roof.x + roof.w / 2 - 0.6, x + dx * len)), ez = Math.max(roof.z - roof.d / 2 + 0.6, Math.min(roof.z + roof.d / 2 - 0.6, z + dz * len)), l = Math.hypot(ex - x, ez - z); if (l > 0.1) { veins.push(new T.BoxGeometry(dx ? l + 0.07 : 0.075, 0.075, dz ? l + 0.07 : 0.075).translate((x + ex) / 2, y, (z + ez) / 2)); joints.push(new T.CylinderGeometry(0.07, 0.07, 0.1, 6).translate(ex, y, ez)); } x = ex; z = ez; dir = (dir + (R() < 0.5 ? 1 : 3)) % 4; } } }
  if (veins.length) { scene.add(new T.Mesh(mergeGeometries(veins)!, new T.MeshStandardMaterial({ color: '#0e1113', roughness: 0.5, metalness: 0.4 })), new T.Mesh(mergeGeometries(joints)!, new T.MeshBasicMaterial({ color: COLD.clone().multiplyScalar(1.5) }))); }

  // notices go where the whole panel has wall behind it and nothing in front of it
  for (const s of seeds) if (s.s) { const tx = s.nz, tz = -s.nx, off = (s.x - s.s.x) * tx + (s.z - s.s.z) * tz, most = Math.max(0, Math.max(s.s.w, s.s.d) / 2 - 1), to = Math.max(-most, Math.min(most, off)) - off; s.x += tx * to; s.z += tz * to; }
  const blocked = (s: Seed) => [-0.85, 0, 0.85].some((k) => [0.2, 0.7, 1.3, 2].some((d) => map.solids.some((q) => { if (q === s.s || (q.b ?? 0) > 1.6 || q.h < 1.7) return false; const x = s.x + s.nz * k + s.nx * d - q.x, z = s.z - s.nx * k + s.nz * d - q.z, c = Math.cos(q.r ?? 0), n = Math.sin(q.r ?? 0); return Math.abs(x * c - z * n) < q.w / 2 && Math.abs(x * n + z * c) < q.d / 2; })));
  const flat = seeds.filter((s) => s.top > 2.1 && s.s && Math.max(s.s.w, s.s.d) > 2.2 && !blocked(s)), notes: T.Mesh[] = []; (SAYS[map.id] ?? []).forEach(([a, b], i) => { const s = flat[i * 2] ?? flat[i]; if (!s) return; const n = notice(a, b); n.position.set(s.x + s.nx * 0.09, Math.min(s.top - 0.45, 1.95), s.z + s.nz * 0.09); n.rotation.y = Math.atan2(s.nx, s.nz); scene.add(n); notes.push(n); });

  const own = tS.value.map((v) => v.w); let grown = 0;
  return { seeds, moving: drones.map((d) => d.g), /** 0 to 1: how much of the map it has swallowed */ swallow(k: number) { if (k === grown) return; grown = k; tS.value.forEach((v, i) => { v.w = own[i] * (1 + k * 7); tQ.value[i] = 1 / (v.w * v.w); }); }, update(t: number) {
    tT.value = t % 3600; for (const d of drones) { const a = d.o + t * d.v, x = d.c[0] + Math.cos(a) * d.r[0], z = d.c[1] + Math.sin(a * 2) * d.r[1] * 0.6; d.g.position.set(x, d.y + Math.sin(t * 0.8 + d.o) * 0.25, z); d.g.rotation.y = a * 1.5; d.fan.rotation.z = Math.sin(t * 0.9 + d.o) * 0.5; }
    notes.forEach((n, i) => { const f = Math.sin(t * 23 + i * 9) * Math.sin(t * 1.7 + i * 4); (n.material as T.MeshBasicMaterial).color.copy(COLD).multiplyScalar(f > 0.93 ? 0.25 : 0.85 + Math.sin(t * 2 + i) * 0.1); });
  } };
}
