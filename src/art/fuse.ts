// Joins a finished map into a handful of draw calls. Every wall, crate and sign had its own material and so its own draw call, twice with shadows.
// Here their pictures become the pages of one book (a texture array) and each corner of the map remembers which page it is on. It looks the same.
import * as T from 'three';
import { Q } from './materials.js';
import { onlyShadow } from './renderer';
import { PLATED, plating } from './takeover';

type Std = T.MeshStandardMaterial;
interface Book { kind: 'full' | 'pic' | 'flat'; mats: Std[]; index: Map<T.Material, number>; material: Std | null }
interface Pile { root: T.Object3D; book: Book; receive: boolean; parts: { mesh: T.Mesh; page: number }[] }
const plain = (m: Std) => m.type === 'MeshStandardMaterial' && !m.transparent && m.alphaTest === 0 && m.side === T.FrontSide && m.depthWrite && !m.vertexColors && !m.polygonOffset && !m.wireframe && !m.emissiveMap && !m.alphaMap && !m.aoMap && !m.lightMap && !m.bumpMap && (!Object.hasOwn(m, 'onBeforeCompile') || PLATED.has(m));
const kindOf = (m: Std): Book['kind'] | null => (!m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap ? 'flat' : m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap ? 'pic' : m.map && m.normalMap && m.roughnessMap && m.roughnessMap === m.metalnessMap ? 'full' : null);

/** the pixels of a texture, right way up for the graphics card */
function pixels(t: T.Texture): Uint8Array {
  const im = t.image as { data?: Uint8Array; width: number; height: number }; if (im.data) return im.data;
  const c = im as unknown as HTMLCanvasElement, w = c.width, h = c.height, d = c.getContext('2d')!.getImageData(0, 0, w, h).data; if (!t.flipY) return new Uint8Array(d.buffer);
  const o = new Uint8Array(d.length), row = w * 4; for (let y = 0; y < h; y++) o.set(d.subarray((h - 1 - y) * row, (h - y) * row), y * row); return o;
}
function pages(all: T.Texture[]): T.DataArrayTexture {
  const a = all[0], { width: w, height: h } = a.image as { width: number; height: number }, one = w * h * 4, d = new Uint8Array(one * all.length); all.forEach((t, i) => d.set(pixels(t), i * one));
  const t = new T.DataArrayTexture(d, w, h, all.length); t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.magFilter = a.magFilter; t.minFilter = a.minFilter; t.generateMipmaps = a.generateMipmaps; t.anisotropy = a.anisotropy; t.colorSpace = a.colorSpace; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null as unknown as Uint8Array; t.onUpdate = null as never; }; return t; // the graphics card has it now: don't keep a second copy
}

/** one material that can be any of the ones it replaces */
function bind(b: Book): Std {
  const n = b.mats.length, d = new Float32Array(n * 12); b.mats.forEach((m, i) => { const e = m.emissiveIntensity, s = m.normalScale; d.set([m.color.r, m.color.g, m.color.b, m.roughness, m.emissive.r * e, m.emissive.g * e, m.emissive.b * e, m.metalness, s.x, s.y, PLATED.has(m) ? 1 : 0, i], i * 12); });
  const facts = new T.DataTexture(d, 3, n, T.RGBAFormat, T.FloatType); facts.needsUpdate = true;
  const M = new T.MeshStandardMaterial(b.kind === 'flat' ? {} : { map: pages(b.mats.map((m) => m.map!)) }); if (b.kind === 'full') { M.normalMap = pages(b.mats.map((m) => m.normalMap!)); M.roughnessMap = pages(b.mats.map((m) => m.roughnessMap!)); }
  M.userData.facts = facts; M.customProgramCacheKey = () => 'fused'; const plate = plating();
  M.onBeforeCompile = (s) => {
    s.uniforms.facts = { value: facts }; plate(s, 'vRest.z>.5');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float page;uniform highp sampler2D facts;varying vec4 vTint,vGlow,vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nint pg=int(page+.5);vTint=texelFetch(facts,ivec2(0,pg),0);vGlow=texelFetch(facts,ivec2(1,pg),0);vRest=texelFetch(facts,ivec2(2,pg),0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint,vGlow,vRest;')
      .replace('#include <map_pars_fragment>', '#ifdef USE_MAP\nuniform sampler2DArray map;\n#endif').replace('#include <map_fragment>', '#ifdef USE_MAP\ndiffuseColor*=texture(map,vec3(vMapUv,floor(vRest.w+.5)));\n#endif\ndiffuseColor.rgb*=vTint.rgb;')
      .replace('#include <normalmap_pars_fragment>', T.ShaderChunk.normalmap_pars_fragment.replace('sampler2D normalMap', 'sampler2DArray normalMap')).replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture(normalMap,vec3(vNormalMapUv,floor(vRest.w+.5)))').replace('normalScale;', 'vRest.xy;'))
      .replace('#include <roughnessmap_pars_fragment>', '#ifdef USE_ROUGHNESSMAP\nuniform sampler2DArray roughnessMap;\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vTint.a,metalnessFactor=vGlow.a;\n#ifdef USE_ROUGHNESSMAP\nvec4 orm=texture(roughnessMap,vec3(vRoughnessMapUv,floor(vRest.w+.5)));roughnessFactor*=orm.g;metalnessFactor*=orm.b;\n#endif\nroughnessFactor=mix(roughnessFactor,tRough,tIn);').replace('#include <metalnessmap_fragment>', 'metalnessFactor=mix(metalnessFactor,.72,tIn);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vGlow.rgb;\n#include <emissivemap_fragment>');
  }; return M;
}

const V = new T.Vector3(), N = new T.Vector3(), M4 = new T.Matrix4(), M3 = new T.Matrix3(), I4 = new T.Matrix4(), back = new T.Matrix4();
const count = (g: T.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count);
/** walk every corner of a mesh, in its new parent's space */
function corners(mesh: T.Mesh, root: T.Object3D, f: (g: T.BufferGeometry, i: number) => void) {
  const g = mesh.geometry, inst = (mesh as T.InstancedMesh).isInstancedMesh ? (mesh as T.InstancedMesh) : null, n = count(g); back.copy(root.matrixWorld).invert();
  for (let k = 0; k < (inst?.count ?? 1); k++) { M4.multiplyMatrices(back, mesh.matrixWorld); if (inst) { inst.getMatrixAt(k, I4); M4.multiply(I4); } M3.getNormalMatrix(M4); for (let i = 0; i < n; i++) f(g, g.index ? g.index.getX(i) : i); }
}
const gone = (a: T.BufferAttribute | T.InterleavedBuffer) => a.onUpload(function (this: { array: unknown }) { this.array = null; } as () => void);

/** `moving` things keep their own mesh so they can move; `keep` are lamps that flicker by changing their own material */
export function fuse(scene: T.Scene, moving: T.Object3D[], keep: Set<T.Object3D>) {
  scene.updateMatrixWorld(true); const books = new Map<string, Book>(), piles = new Map<string, Pile>(), taken: T.Mesh[] = [];
  const look = (o: T.Object3D, root: T.Object3D) => {
    if (keep.has(o) || !o.visible) return; const here = moving.includes(o) ? o : root, mesh = o as T.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material) && mesh.renderOrder === 0 && mesh.matrixWorld.determinant() > 0 && plain(mesh.material as Std) && mesh.geometry.attributes.normal && mesh.geometry.attributes.position && !(mesh as T.InstancedMesh).instanceColor && (!(mesh as T.InstancedMesh).isInstancedMesh || count(mesh.geometry) * (mesh as T.InstancedMesh).count < 40000)) {
      const m = mesh.material as Std, kind = kindOf(m), t = m.map, im = t?.image as { width: number; height: number } | undefined;
      if (kind && !m.userData.whole) {
        const bk = kind === 'flat' ? 'flat' : [kind, im!.width, im!.height, t!.wrapS, t!.wrapT, t!.magFilter, t!.minFilter, t!.anisotropy].join(), pk = [bk, here.id, mesh.receiveShadow].join();
        const b = books.get(bk) ?? books.set(bk, { kind, mats: [], index: new Map(), material: null }).get(bk)!; let page = b.index.get(m); if (page === undefined) { page = b.mats.push(m) - 1; b.index.set(m, page); }
        (piles.get(pk) ?? piles.set(pk, { root: here, book: b, receive: mesh.receiveShadow, parts: [] }).get(pk)!).parts.push({ mesh, page }); taken.push(mesh);
      }
    }
    for (const c of o.children) look(c, here);
  };
  look(scene, scene);

  const casters = new Map<T.Object3D, T.Mesh[]>();
  for (const p of piles.values()) {
    const b = p.book, total = p.parts.reduce((n, { mesh }) => n + count(mesh.geometry) * ((mesh as T.InstancedMesh).isInstancedMesh ? (mesh as T.InstancedMesh).count : 1), 0), pos = new Float32Array(total * 3), nor = new Int16Array(total * 4), uv = b.kind === 'flat' ? null : new Float32Array(total * 2); let at = 0;
    for (const { mesh, page } of p.parts) {
      const map = (mesh.material as Std).map; map?.updateMatrix(); const U = map?.matrix.elements;
      corners(mesh, p.root, (g, i) => {
        V.fromBufferAttribute(g.attributes.position as T.BufferAttribute, i).applyMatrix4(M4); N.fromBufferAttribute(g.attributes.normal as T.BufferAttribute, i).applyMatrix3(M3).normalize(); pos[at * 3] = V.x; pos[at * 3 + 1] = V.y; pos[at * 3 + 2] = V.z; nor[at * 4] = N.x * 32767; nor[at * 4 + 1] = N.y * 32767; nor[at * 4 + 2] = N.z * 32767; nor[at * 4 + 3] = page;
        if (uv && U && g.attributes.uv) { const u = g.attributes.uv.getX(i), v = g.attributes.uv.getY(i); uv[at * 2] = U[0] * u + U[3] * v + U[6]; uv[at * 2 + 1] = U[1] * u + U[4] * v + U[7]; } at++;
      });
      if (mesh.castShadow && Q.shadow) (casters.get(p.root) ?? casters.set(p.root, []).get(p.root)!).push(mesh);
    }
    const g = new T.BufferGeometry(), side = new T.InterleavedBuffer(nor, 4); g.setAttribute('position', gone(new T.BufferAttribute(pos, 3)) as T.BufferAttribute); g.setAttribute('normal', new T.InterleavedBufferAttribute(side, 3, 0, true)); g.setAttribute('page', new T.InterleavedBufferAttribute(side, 1, 3, false)); if (uv) g.setAttribute('uv', gone(new T.BufferAttribute(uv, 2)) as T.BufferAttribute); g.computeBoundingSphere(); gone(side);
    const m = new T.Mesh(g, (b.material ??= bind(b))); m.receiveShadow = p.receive; p.root.add(m);
  }
  // one plain shape throws every shadow the joined pieces used to throw one by one
  for (const [root, all] of casters) {
    const pos = new Float32Array(all.reduce((n, m) => n + count(m.geometry) * ((m as T.InstancedMesh).isInstancedMesh ? (m as T.InstancedMesh).count : 1), 0) * 3); let at = 0;
    for (const mesh of all) corners(mesh, root, (g, i) => { V.fromBufferAttribute(g.attributes.position as T.BufferAttribute, i).applyMatrix4(M4); pos[at++] = V.x; pos[at++] = V.y; pos[at++] = V.z; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.computeBoundingSphere(); gone(g.attributes.position as T.BufferAttribute); const m = new T.Mesh(g, new T.MeshBasicMaterial()); m.castShadow = true; m.visible = false; onlyShadow.add(m); root.add(m);
  }
  for (const m of taken) m.removeFromParent();
}
