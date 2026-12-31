// The operators: real human bodies in simulated cloth and fitted kit, baked offline by tools/operators (Python) into one compact mesh each.
// Every vertex follows up to four bones, so a whole soldier is one draw call however much he wears.
// Bone space: +y runs along the bone, -z faces forward. On arms, thighs and shins +y points DOWN the limb.
// The bodies underneath started from the MakeHuman base mesh, which its authors released as CC0 (public domain).
import * as T from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

import { VEIL } from './veil';
import { skinData } from './skins';
import { fxLevel } from './skinfx';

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
/** each person: four texels a bone, one for team colour and see-through, then five for their skin */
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
/** the machine-mind skins' living effects (skins.ts FX), drawn over the pattern. SKINFX is the device's level: 0 still and dim, 1 moving, 2 finer detail and more light */
const SKINFX = `
vec3 gFx;float gFxM,gFxR;
float crack(vec2 q,out float id){vec2 i=floor(q),f=fract(q);float a=8.,b=8.;id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),c=i+o,r=o+vec2(oh(vec3(c,1.)),oh(vec3(c,2.)))-f;float d=dot(r,r);if(d<a){b=a;a=d;id=oh(vec3(c,3.));}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void skinFx(float id,vec3 p,float t,float kind,float ndv,vec3 l1,vec3 l2,inout vec3 base){
  float cl=(kind==2.||kind==3.)?1.:0.,pl=kind==1.?1.:0.,fr=pow(1.-ndv,3.);vec3 e=vec3(0.);
  if(id<1.5){float r=1.-abs(on(p*6.)*2.-1.),v=smoothstep(.955,.992,r);
    #if SKINFX>1
    v=max(v,smoothstep(.965,.995,1.-abs(on(p*17.+3.)*2.-1.))*.55);
    #endif
    float pu=pow(fract(on(p*1.7)*3.-t*.32+p.y*.8),7.);base=mix(base,base*.55,v*(cl+pl*.5));e=mix(l1,l2,pu)*v*(.25+1.9*pu)*(cl+pl*.4);
  }else if(id<2.5){float w=fract(p.y*55.-t*.7),s=smoothstep(.35,.5,w)*(1.-smoothstep(.5,.65,w)),band=smoothstep(.93,1.,sin(p.y*3.2-t*1.6)*.5+.5);
    base*=mix(1.,.62,min(1.,pl+cl*.6));e=l2*fr*.75*(pl+cl*.5)+l1*(band*.4+s*.22)*(pl+cl*.5);
    #if SKINFX>1
    e+=l1*hexEdge(p*.6)*.25*pl*(.6+.4*sin(t*2.+p.y*9.));
    #endif
  }else if(id<3.5){float w=on(p*vec3(3.,2.,3.)+vec3(0.,t*.12,t*.05));
    #if SKINFX>1
    w=w*.7+on(p*9.+vec3(t*.2,0.,0.))*.3;
    #endif
    float seam=1.-smoothstep(0.,.05,abs(fract(w*4.)-.5));if(pl>.5){base=mix(base,vec3(.6),.3)*(.22+.85*w*w);gFxM=1.;gFxR=.04+.12*(1.-w);}else base*=.8+.4*w;e=l1*seam*(pl*.5+cl*.9)*(.5+.5*sin(t*1.3+w*6.));
  }else if(id<4.5){float cid,c=crack(vec2(p.x+p.z,p.y)*9.,cid),k=1.-smoothstep(.015,.07,c),near=1.-smoothstep(0.,.25,c),br=.55+.45*sin(t*1.5+cid*6.28);
    #if SKINFX>1
    k+=(1.-smoothstep(.01,.03,crack(vec2(p.x+p.z,p.y)*27.+5.,cid)))*.35*near;
    #endif
    base=mix(base,base*.4,min(1.,k));e=mix(l1,l2,cid)*(k*1.6+near*.18)*br*(cl+pl);
  }else if(id<5.5){vec2 q=vec2(p.x+p.z,p.y)*12.,i=floor(q),f=fract(q)-.5;float h=oh(vec3(i,7.)),r=.12+.22*h,d=length(f+vec2(h-.5,oh(vec3(i,8.))-.5)*.3),spot=1.-smoothstep(r*.35,r,d),pu=pow(.5+.5*sin(t*(.7+h*1.3)+h*30.),3.);
    #if SKINFX>1
    spot+=(1.-smoothstep(0.,.04,abs(d-r*1.25)))*.4*pu;
    #endif
    spot*=step(.35,oh(vec3(i,9.)));base=mix(base,base*.6,spot*.5);e=mix(l2,l1,h)*spot*(.18+1.4*pu)*(cl+pl*.6);
  }else if(id<6.5){vec3 q=p*110.+vec3(0.,t*.2,0.);float st=step(.985,oh(floor(q)))*(.5+.5*sin(t*3.+oh(floor(q)+3.)*40.)),neb=smoothstep(.5,.95,on(p*2.2+vec3(t*.03))*on(p*4.6-vec3(0.,t*.05,0.))*1.8);
    #if SKINFX>1
    st+=step(.992,oh(floor(q*2.1+9.)))*.7;neb*=.75+.5*on(p*14.);
    #endif
    if(cl>.5){base=base*.08;e=l1*st*1.8+l2*neb*.14;}else e=l2*fr*.8*pl+l1*st*.6*pl;
  }else if(id<7.5){float a=ndv*3.+on(p*3.)*1.6+t*.06;vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+a));
    if(pl>.5){base=mix(base,film*.75,.7);gFxM=.9;gFxR=.14;e=film*fr*.5;}else{base=mix(base,film*.2,.12*cl);e=l1*fr*.25*cl;}
  }else if(id<8.5){vec2 c=vec2(p.x+p.z,p.y)*vec2(70.,120.),ci=floor(c),fc=fract(c);float sp=.6+oh(vec3(ci.x,1.,1.))*1.4,lead=fract(oh(vec3(ci.x,2.,2.))-t*sp*.12+ci.y*.025),gl=step(.5,oh(vec3(ci,floor(t*4.*sp))))*step(.25,fc.x)*step(.2,fc.y),zone=smoothstep(.5,.6,on(p*2.5));
    e=l1*gl*(.04+pow(lead,8.)*1.7)*zone*(cl+pl*.5)+l2*gl*pow(lead,40.)*zone*1.5;base=mix(base,base*.75,zone*.3);
  }else if(id<9.5){float w=on(p*1.3+vec3(0.,t*.06,t*.03)),r=sin((p.y+w*.5)*16.+(p.x+p.z)*3.-t*.4),rb=smoothstep(.93,1.,r)*smoothstep(.35,.7,on(p*vec3(3.,.7,3.)+vec3(t*.1,0.,0.)));
    #if SKINFX>1
    rb+=smoothstep(.97,1.,sin((p.y+w*.4)*31.+(p.x+p.z)*5.+t*.3))*.5*smoothstep(.4,.7,on(p*2.+5.));
    #endif
    base=mix(base,base*.7,rb);e=mix(l1,l2,w)*rb*(.9+.4*sin(t*1.1+p.y*4.))*(cl+pl*.7);
  }else{vec2 c=vec2(p.x+p.z,p.y)*18.,ci=floor(c),f=fract(c)-.5;float h=oh(vec3(ci,4.)),line=h<.5?1.-smoothstep(.03,.07,abs(f.y)):1.-smoothstep(.03,.07,abs(f.x)),node=1.-smoothstep(.1,.16,length(f)),lit=step(.45,oh(vec3(ci,floor(t*.5+oh(vec3(ci,5.))*4.)))),run=pow(fract((c.x+c.y)*.05-t*.4),8.);line=max(line*step(.25,oh(vec3(ci,6.))),node*step(.7,h));
    base=mix(base,base*.75,line);e=mix(l1,l2,run)*line*lit*(.5+1.5*run)*(cl+pl);}
  gFx+=e;}`;
const RIG = `attribute vec4 limb,pull;uniform highp sampler2D bones;
mat4 boneAt(float f){int b=int(f+.5)*4,r=gl_InstanceID;return mat4(texelFetch(bones,ivec2(b,r),0),texelFetch(bones,ivec2(b+1,r),0),texelFetch(bones,ivec2(b+2,r),0),texelFetch(bones,ivec2(b+3,r),0));}
mat4 rigAt(){mat4 m=boneAt(limb.x)*pull.x;if(pull.y>.001)m+=boneAt(limb.y)*pull.y;if(pull.z>.001)m+=boneAt(limb.z)*pull.z;if(pull.w>.001)m+=boneAt(limb.w)*pull.w;return m;}`;
const SCALE = '(position/15000.)';

/** one operator model, drawn for however many people are wearing it */
export class Squad {
  readonly mesh: T.InstancedMesh; readonly data: Float32Array; private tex: T.DataTexture; private rest: T.Matrix4[] | null = null; private m = new T.Matrix4(); n = 0;
  constructor(readonly id: OperatorId, max: number, fine: boolean) {
    this.data = new Float32Array(ROW * 4 * max); this.tex = new T.DataTexture(this.data, ROW, max, T.RGBAFormat, T.FloatType); const bones = { value: this.tex };
    const m = new T.MeshStandardMaterial({ side: T.DoubleSide, envMapIntensity: 1.25 }); let fx = fxLevel(); m.customProgramCacheKey = () => 'operator5-fx' + fx; m.defines = { SKINFX: fx }; const clock = { value: 0 }; m.onBeforeRender = () => { clock.value = (performance.now() / 1000) % 1000; /* the graphics setting changed: a lighter or richer shader, only ever between matches */ const f = fxLevel(); if (f !== fx) { fx = f; m.defines = { SKINFX: f }; m.needsUpdate = true; } };
    m.onBeforeCompile = (s) => {
      s.uniforms.bones = bones; s.uniforms.sClock = clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}\nattribute vec4 tone,surf;varying vec4 vTone,vSurf;varying vec3 vAt;varying vec4 vTeam,vS1,vS2,vS3,vS4,vS5;`).replace('#include <beginnormal_vertex>', 'mat4 rig=rigAt();vec3 objectNormal=normalize(mat3(rig)*normal);').replace('#include <begin_vertex>', `vec3 transformed=(rig*vec4(${SCALE},1.)).xyz;\nvTone=vec4(pow(tone.rgb,vec3(2.2)),tone.a);vSurf=vec4(surf.xy/255.,surf.zw);vAt=${SCALE};vTeam=texelFetch(bones,ivec2(${BONES * 4},gl_InstanceID),0);vS1=texelFetch(bones,ivec2(${BONES * 4 + 1},gl_InstanceID),0);vS2=texelFetch(bones,ivec2(${BONES * 4 + 2},gl_InstanceID),0);vS3=texelFetch(bones,ivec2(${BONES * 4 + 3},gl_InstanceID),0);vS4=texelFetch(bones,ivec2(${BONES * 4 + 4},gl_InstanceID),0);vS5=texelFetch(bones,ivec2(${BONES * 4 + 5},gl_InstanceID),0);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float sClock;varying vec4 vTone,vSurf;varying vec3 vAt;varying vec4 vTeam,vS1,vS2,vS3,vS4,vS5;float gRain,gNear,gGlow;${NOISE}${VEIL}${SKIN}${SKINFX}`)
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
          gFx=vec3(0.);gFxM=-1.;gFxR=-1.;if(vS5.w>.5&&vS2.w>.5&&vSurf.w<.5){
            #if SKINFX>0
            float fxT=sClock;
            #else
            float fxT=0.;
            #endif
            skinFx(floor(vS5.w+.5),vAt,fxT,kind,abs(dot(normalize(vNormal),normalize(vViewPosition))),vS4.rgb,vS5.rgb,base);}
          float ao=vTone.a;diffuseColor.rgb=base*mix(.34,1.,ao);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x*(kind==2.?1.:mix(.78,1.14,smoothstep(.3,.7,gRain))),.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;if(vS2.w>.5&&kind==1.){roughnessFactor=mix(roughnessFactor,.1,vS3.w);metalnessFactor=max(metalnessFactor,vS3.w*.35);}if(gFxM>=0.)metalnessFactor=gFxM;if(gFxR>=0.)roughnessFactor=gFxR;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(vSurf.w<.5&&vSurf.x>.2&&gNear>.01){float h=kind==2.?on(vAt*46.)*.0011+on(vAt*140.)*.0005:kind==4.?on(vec3(vAt.x*420.,vAt.y*9.,vAt.z*420.))*.0011:kind==3.?on(vAt*210.)*.0004+on(vAt*60.)*.0005:on(vAt*150.)*.00012;h*=gNear;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(d)*normal-g);}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.indirectDiffuse*=mix(.45,1.,ao);reflectedLight.indirectSpecular*=ao*ao*(kind==2.?.35:1.);if(kind==2.)reflectedLight.directSpecular*=.45;if(kind==4.){reflectedLight.directSpecular*=.55;reflectedLight.indirectSpecular*=.25;}`)
        .replace('#include <opaque_fragment>', 'if(vSurf.w<.5)outgoingLight=clamp(outgoingLight,vec3(0.),vec3(1.3));\n#include <opaque_fragment>')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if SKINFX>0\nconst float fxGain=SKINFX>1?1.25:1.;\n#else\nconst float fxGain=.35;\n#endif\ntotalEmissiveRadiance+=gFx*fxGain;if(vSurf.w>1.5){diffuseColor.rgb=vec3(0.);totalEmissiveRadiance=(vS4.w>.5?vS4.rgb:vTone.rgb)*4.5;}else if(gGlow>0.){totalEmissiveRadiance+=vS4.rgb*gGlow*2.;}else if(vSurf.w>.5){diffuseColor.rgb=vec3(0.);totalEmissiveRadiance=vTeam.rgb*2.*(1.-vTeam.w);}');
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
  /** `skin` is which of the operator's skins, 0 for the suit as it was made */
  next(team: T.Color, hide = 0, skin = 0) { const i = (this.n * ROW + BONES * 4) * 4, d = this.data; d[i] = team.r; d[i + 1] = team.g; d[i + 2] = team.b; d[i + 3] = hide; const k = skinData(this.id, skin); if (k) d.set(k, i + 4); else d.fill(0, i + 4, i + 24); this.n++; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0 && !!this.rest; if (this.n) this.tex.needsUpdate = true; }
}
