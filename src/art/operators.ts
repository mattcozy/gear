// The operators: real human bodies in simulated cloth and fitted kit, baked offline by tools/operators (Python) into one compact mesh each.
// Every vertex follows up to four bones, so a whole soldier is one draw call however much he wears.
// Bone space: +y runs along the bone, -z faces forward. On arms, thighs and shins +y points DOWN the limb.
// The bodies underneath started from the MakeHuman base mesh, which its authors released as CC0 (public domain).
import * as T from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

import { VEIL } from './veil';
import { skinData } from './skins';

export type OperatorId = 'vesper' | 'bulwark' | 'static' | 'undertow' | 'cinder' | 'wren';
export interface Operator { id: OperatorId; name: string; role: string; about: string }
export const OPERATORS: Operator[] = [
  { id: 'vesper', name: 'Vesper', role: 'Infiltrator', about: 'Deleted from every database that ever held a name for him. The mask makes sure he stays that way.' },
  { id: 'bulwark', name: 'Bulwark', role: 'Heavy', about: 'Held a checkpoint against the machines for nine days. Wears the plate he took off one.' },
  { id: 'static', name: 'Static', role: 'Signals', about: 'Wrote part of the system that is hunting everyone. Now he spends every night breaking it.' },
  { id: 'undertow', name: 'Undertow', role: 'Raider', about: 'Comes in through the water, where the sensors go blind. Leaves the same way.' },
  { id: 'cinder', name: 'Cinder', role: 'Demolition', about: 'Burns server farms. The mask is for the smoke, and for the cameras.' },
  { id: 'wren', name: 'Wren', role: 'Scout', about: 'Lost an arm to a patrol drone. Built a better one out of what was left of it.' },
];
/** also takes what travels over the network, 'vesper.3.amber': the operator comes first */
export const operatorOf = (id: unknown) => OPERATORS.find((o) => o.id === String(id ?? '').split('.')[0]) ?? OPERATORS[0];

export const BONE = { head: 0, chest: 1, pelvis: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, thL: 7, thR: 8, shL: 9, shR: 10, ftL: 11, ftR: 12, cape: 13, haL: 14, haR: 15 } as const;
/** each person: four texels a bone, one for team colour and see-through, then four for their skin */
export const BONES = 16, ROW = (BONES + 2) * 4;

/* ---------- loading a baked soldier ---------- */
const FILES = import.meta.glob('./ops/*.gz', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
interface Baked { geo: T.BufferGeometry; rest: T.Matrix4[] }
const kept = new Map<string, Promise<Baked>>();
function unpack(b: ArrayBuffer): Baked {
  const h = new Uint32Array(b, 0, 4), n = h[1], rest = Array.from({ length: BONES }, (_, i) => new T.Matrix4().fromArray(new Float32Array(b, 16 + i * 64, 16))); let at = 16 + BONES * 64;
  const g = new T.BufferGeometry(), four = (name: string, A: Int8ArrayConstructor | Uint8ArrayConstructor, norm: boolean) => { g.setAttribute(name, new T.BufferAttribute(new A(b, at, n * 4), 4, norm)); at += n * 4; };
  g.setAttribute('position', new T.BufferAttribute(new Int16Array(b, at, n * 4), 4)); at += n * 8; four('normal', Int8Array, true); four('tone', Uint8Array, true); four('surf', Uint8Array, false); four('limb', Uint8Array, false); four('pull', Uint8Array, true);
  g.setIndex(new T.BufferAttribute(h[3] === 4 ? new Uint32Array(b, at, h[2]) : new Uint16Array(b, at, h[2]), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 9999); return { geo: g, rest };
}
/** fetch one, once. `fine` is the close-up version for menus and fast machines */
export function fetchOperator(id: OperatorId, fine: boolean): Promise<Baked> {
  const key = `./ops/${id}${fine ? '' : '_s'}.gz`; let p = kept.get(key);
  if (!p) { const go = async (tries: number): Promise<Baked> => { try { const r = await fetch(FILES[key]); if (!r.ok) throw new Error(String(r.status)); const raw = new Uint8Array(await r.arrayBuffer()), b = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw; return unpack(b.slice().buffer); /* some servers unzip it on the way */ } catch (e) { if (tries <= 0) throw e; await new Promise((f) => setTimeout(f, 700)); return go(tries - 1); } }; p = go(3); p.catch(() => kept.delete(key)); kept.set(key, p); }
  return p;
}

/* ---------- drawing them ---------- */
const NOISE = `
float oh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float on(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(oh(i),oh(i+vec3(1,0,0)),f.x),mix(oh(i+vec3(0,1,0)),oh(i+vec3(1,1,0)),f.x),f.y),mix(mix(oh(i+vec3(0,0,1)),oh(i+vec3(1,0,1)),f.x),mix(oh(i+vec3(0,1,1)),oh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** a skin's pattern on the cloth, 0 to 1, and its lights. In the model's own space, so it moves with the body */
const SKIN = `
float hexEdge(vec3 p){vec2 h=vec2(p.x+p.z,p.y)*22.;h.x+=mod(floor(h.y),2.)*.5;vec2 f=abs(fract(h)-.5)*2.;return 1.-smoothstep(.05,.13,1.-max(f.x*.866+f.y*.5,f.y));}
float skinPat(float id,vec3 p){
  if(id<.5)return 0.;
  if(id<1.5)return step(.55,oh(floor(p*28.))*.45+on(p*4.)*.75);
  if(id<2.5){float w=fract(p.y*4.+on(p*3.)*1.2+p.x*1.5);return smoothstep(.40,.44,w)*(1.-smoothstep(.56,.6,w));}
  if(id<3.5)return smoothstep(.52,.56,on(p*5.)*.65+on(p*11.)*.35);
  if(id<4.5)return step(.5,oh(floor(p*vec3(6.,9.,6.)+on(p*2.)*2.)));
  if(id<5.5)return hexEdge(p);
  return smoothstep(.5,.56,on(p*6.));}
float skinGlow(float id,vec3 p,float t){
  if(id>4.5&&id<5.5)return hexEdge(p)*.8;
  if(id>5.5&&id<6.5){vec2 c=vec2(p.x+p.z,p.y)*14.;vec2 f=abs(fract(c)-.5);return (1.-smoothstep(.02,.05,min(f.x,f.y)))*step(.55,oh(vec3(floor(c),3.)));}
  if(id>6.5)return pow(.5+.5*sin(p.y*36.-t*3.+on(p*6.)*6.),14.)*1.4;
  return 0.;}`;
const RIG = `attribute vec4 limb,pull;uniform highp sampler2D bones;
mat4 boneAt(float f){int b=int(f+.5)*4,r=gl_InstanceID;return mat4(texelFetch(bones,ivec2(b,r),0),texelFetch(bones,ivec2(b+1,r),0),texelFetch(bones,ivec2(b+2,r),0),texelFetch(bones,ivec2(b+3,r),0));}
mat4 rigAt(){mat4 m=boneAt(limb.x)*pull.x;if(pull.y>.001)m+=boneAt(limb.y)*pull.y;if(pull.z>.001)m+=boneAt(limb.z)*pull.z;if(pull.w>.001)m+=boneAt(limb.w)*pull.w;return m;}`;
const SCALE = '(position/15000.)';

/** one operator model, drawn for however many people are wearing it */
export class Squad {
  readonly mesh: T.InstancedMesh; readonly data: Float32Array; private tex: T.DataTexture; private rest: T.Matrix4[] | null = null; private m = new T.Matrix4(); n = 0;
  constructor(readonly id: OperatorId, max: number, fine: boolean) {
    this.data = new Float32Array(ROW * 4 * max); this.tex = new T.DataTexture(this.data, ROW, max, T.RGBAFormat, T.FloatType); const bones = { value: this.tex };
    const m = new T.MeshStandardMaterial({ side: T.DoubleSide, envMapIntensity: 1.25 }); m.customProgramCacheKey = () => 'operator4'; const clock = { value: 0 }; m.onBeforeRender = () => { clock.value = (performance.now() / 1000) % 1000; };
    m.onBeforeCompile = (s) => {
      s.uniforms.bones = bones; s.uniforms.sClock = clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}\nattribute vec4 tone,surf;varying vec4 vTone,vSurf;varying vec3 vAt;varying vec4 vTeam,vS1,vS2,vS3,vS4;`).replace('#include <beginnormal_vertex>', 'mat4 rig=rigAt();vec3 objectNormal=normalize(mat3(rig)*normal);').replace('#include <begin_vertex>', `vec3 transformed=(rig*vec4(${SCALE},1.)).xyz;\nvTone=vec4(pow(tone.rgb,vec3(2.2)),tone.a);vSurf=vec4(surf.xy/255.,surf.zw);vAt=${SCALE};vTeam=texelFetch(bones,ivec2(${BONES * 4},gl_InstanceID),0);vS1=texelFetch(bones,ivec2(${BONES * 4 + 1},gl_InstanceID),0);vS2=texelFetch(bones,ivec2(${BONES * 4 + 2},gl_InstanceID),0);vS3=texelFetch(bones,ivec2(${BONES * 4 + 3},gl_InstanceID),0);vS4=texelFetch(bones,ivec2(${BONES * 4 + 4},gl_InstanceID),0);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float sClock;varying vec4 vTone,vSurf;varying vec3 vAt;varying vec4 vTeam,vS1,vS2,vS3,vS4;float gRain,gNear,gGlow;${NOISE}${VEIL}${SKIN}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if(vTeam.w>.01){float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),see=1.-vTeam.w;if(veilAt(vAt*95.)>see+rim*rim*rim*.3*vTeam.w)discard;}
          float kind=floor(vSurf.z+.5);gNear=1.-smoothstep(.0006,.0030,length(fwidth(vAt)));float big=on(vAt*9.),fine=on(vAt*75.);vec3 base=vTone.rgb*(1.02+big*.44+fine*.2);gRain=on(vAt*vec3(30.,7.,30.));
          if(kind==1.){vec2 q=floor(vec2(vAt.x+vAt.z*.8,vAt.y+vAt.z*.3)*330.);float w=mod(q.x+q.y,4.)<2.?1.:0.;base*=mix(1.,.66+w*.62,gNear);}
          if(kind==2.){vec2 w=vec2(vAt.x+vAt.z,vAt.y)*vec2(2100.);float t=sin(w.x+w.y)*.5+.5;base*=1.+(t-.5)*.30*gNear;base*=mix(1.,1.16,smoothstep(.55,.9,on(vAt*19.+3.))*(1.-vTone.a*.4));}
          if(kind==4.){float s=on(vec3(vAt.x*520.,vAt.y*14.,vAt.z*520.));base*=.45+s*1.25;}
          if(kind<4.&&kind!=2.){base+=smoothstep(.90,.99,vTone.a)*smoothstep(.62,.86,fine)*.012;}
          gGlow=0.;if(vS2.w>.5){float l=dot(vTone.rgb,vec3(.2126,.7152,.0722)),lr=clamp(sqrt(l/.035),.35,1.9),pid=floor(vS1.w+.5),pt=skinPat(pid,vAt);vec3 cloth=mix(vS1.rgb,vS2.rgb,pt);
            if(kind==2.||kind==3.)base=cloth*lr*(kind==3.?.7:1.)*(1.+big*.3+fine*.15);else if(kind==1.)base=mix(vS3.rgb,cloth,.25*pt)*lr*(1.+big*.25);else if(vSurf.y<.5)base=mix(base,vS3.rgb*lr,.6);
            if(vS4.w>.5&&vSurf.w<.5&&(kind==1.||kind==2.))gGlow=skinGlow(pid,vAt,sClock);}
          float ao=vTone.a;diffuseColor.rgb=base*mix(.34,1.,ao);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x*(kind==2.?1.:mix(.78,1.14,smoothstep(.3,.7,gRain))),.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;if(vS2.w>.5&&kind==1.){roughnessFactor=mix(roughnessFactor,.1,vS3.w);metalnessFactor=max(metalnessFactor,vS3.w*.35);}')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(vSurf.w<.5&&vSurf.x>.2&&gNear>.01){float h=kind==2.?on(vAt*46.)*.0011+on(vAt*140.)*.0005:kind==4.?on(vec3(vAt.x*420.,vAt.y*9.,vAt.z*420.))*.0011:kind==3.?on(vAt*210.)*.0004+on(vAt*60.)*.0005:on(vAt*150.)*.00012;h*=gNear;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(d)*normal-g);}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.indirectDiffuse*=mix(.45,1.,ao);reflectedLight.indirectSpecular*=ao*ao*(kind==2.?.35:1.);if(kind==2.)reflectedLight.directSpecular*=.45;if(kind==4.){reflectedLight.directSpecular*=.55;reflectedLight.indirectSpecular*=.25;}`)
        .replace('#include <opaque_fragment>', 'if(vSurf.w<.5)outgoingLight=clamp(outgoingLight,vec3(0.),vec3(1.3));\n#include <opaque_fragment>')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vSurf.w>1.5){diffuseColor.rgb=vec3(0.);totalEmissiveRadiance=(vS4.w>.5?vS4.rgb:vTone.rgb)*4.5;}else if(gGlow>0.){totalEmissiveRadiance+=vS4.rgb*gGlow*2.;}else if(vSurf.w>.5){diffuseColor.rgb=vec3(0.);totalEmissiveRadiance=vTeam.rgb*2.*(1.-vTeam.w);}');
    };
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'operator2-depth'; depth.onBeforeCompile = (s) => { s.uniforms.bones = bones; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}`).replace('#include <begin_vertex>', `vec3 transformed=(rigAt()*vec4(${SCALE},1.)).xyz;`); };
    const empty = new T.BufferGeometry(); empty.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3)); empty.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0], 3));
    const M = (this.mesh = new T.InstancedMesh(empty, m, max)), I = new T.Matrix4(); for (let i = 0; i < max; i++) M.setMatrixAt(i, I); M.customDepthMaterial = depth; M.count = 0; M.visible = false; M.frustumCulled = false; M.castShadow = M.receiveShadow = true;
    // a download that failed is tried again for as long as the page is open, or whoever wears this one would stay invisible
    const load = () => { fetchOperator(id, fine).then((b) => { M.geometry = b.geo; this.rest = b.rest; empty.dispose(); }, () => { setTimeout(load, 5000); }); }; load();
  }
  get loaded() { return !!this.rest; }
  begin() { this.n = 0; }
  bone(b: number, m: T.Matrix4) { if (this.rest) this.m.multiplyMatrices(m, this.rest[b]).toArray(this.data, (this.n * ROW + b * 4) * 4); }
  /** `hide` is a Chameleon Hood at work: how much of the cloth is showing what is behind */
  /** `skin` is which of the operator's five skins, 0 for the suit as it was made */
  next(team: T.Color, hide = 0, skin = 0) { const i = (this.n * ROW + BONES * 4) * 4, d = this.data; d[i] = team.r; d[i + 1] = team.g; d[i + 2] = team.b; d[i + 3] = hide; const k = skinData(this.id, skin); if (k) d.set(k, i + 4); else d.fill(0, i + 4, i + 20); this.n++; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0 && !!this.rest; if (this.n) this.tex.needsUpdate = true; }
}
