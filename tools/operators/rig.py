import numpy as np, json
from view import tris
from body import *
def N(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def frame(at,up,front):
    y=N(up); z=-np.asarray(front,float); z=z-y*z.dot(y); z=N(z); x=np.cross(y,z); M=np.eye(4); M[:3,0],M[:3,1],M[:3,2],M[:3,3]=x,y,z,at; return M
F=np.array([0,0,1.]) # MakeHuman faces +z
def rest(J,grip):
    """where each GEAR bone sits in the resting body, built with the same rules the game uses. Returns rest frames, scaled along the bone to match the game's limb lengths."""
    h=lambda n:J[n][0]; R=[None]*16; L=dict(ua=.275,fa=.335,th=.45,sh=.45)
    pel=h('pelvis.L')*[0,1,1]; hd=h('head')*[0,1,1]+[0,.03,.012]; base=np.array([0,pel[1]+.045,.01])
    R[0]=frame(hd,[0,1,-.0],F); R[1]=frame(base,[0,1,0],F); R[2]=frame(base,[0,1,0],F); R[13]=R[1].copy()
    for k,s in enumerate('LR'):
        sh,el,wr=h('upperarm01.'+s),h('lowerarm01.'+s),h('wrist.'+s); pa,th=grip[s]; ua,fa=N(el-sh),N(pa-el); cr=-ua-fa*(-ua).dot(fa)+F*.02; cr=N(cr); t=N(th-fa*th.dot(fa))
        def S(M,src,dst): M=M.copy(); M[:3,1]*=src/dst; return M
        R[3+k]=S(frame(sh,ua,fa+F*.04),np.linalg.norm(el-sh),L['ua']); R[5+k]=S(frame(el,fa,cr+t),np.linalg.norm(pa-el),L['fa']); R[14+k]=frame(pa,fa,t)
        hp,kn,an=h('upperleg01.'+s),h('lowerleg01.'+s),h('foot.'+s); R[7+k]=S(frame(hp,kn-hp,F),np.linalg.norm(kn-hp),L['th']); R[9+k]=S(frame(kn,an-kn,F),np.linalg.norm(an-kn),L['sh']); R[11+k]=frame(an,[0,1,0],F)
    return np.array(R)
def curl_hands(v,J,W,raw):
    """close the fingers round a grip. Works on the resting mesh, one knuckle at a time."""
    grip={}
    for s in 'LR':
        wr=J['wrist.'+s][0]; k=[J[f'finger{i}-1.{s}'][0] for i in range(2,6)]; mid=np.mean(k,0); d=N(mid-wr); across=N(k[0]-k[3]); n=N(np.cross(d,across)); 
        if s=='R': n=-n
        # palm side: fingers at rest already bend towards it
        tip=J[f'finger3-3.{s}'][1]; 
        if n.dot(tip-mid)<0: n=-n
        ax=N(np.cross(d,n))
        def rot(p,o,a,ang): c,sn=np.cos(ang),np.sin(ang); q=p-o; return o+q*c+np.cross(a,q)*sn+np.outer(q.dot(a),a)*(1-c)
        for f in range(1,6):
            A=(np.radians([62,72,42]) if f>1 else np.radians([14,30,38])); axis=ax if f>1 else N(ax*.55+n*.0+d*(-.75 if s=='L' else -.75)*np.sign(1))
            if f==1: axis=N(np.cross(N(J[f'finger1-3.{s}'][1]-J[f'finger1-1.{s}'][0]),N(n*.8-across*.6)))
            segs=[f'finger{f}-{i}.{s}' for i in(1,2,3)]
            for i in range(3):
                o=J[segs[i]][0].copy(); w=np.zeros(len(v))
                for q in segs[i:]:
                    I,x=raw[q]; w[I]+=x
                w=np.clip(w,0,1)[:,None]; v[:]=v*(1-w)+rot(v,o,axis,A[i])*w
                for q in segs[i:]: J[q]=tuple(rot(np.array(p)[None],o,axis,A[i])[0] if (j or q!=segs[i]) else p for j,p in enumerate(J[q]))
        pa=wr+(mid-wr)*.82+n*.034; grip[s]=(pa,across)
    return grip
def skin(v,W,M): h=np.c_[v,np.ones(len(v))]; return np.einsum('vb,bij,vj->vi',W,M,h)[:,:3]
def pose(name='stand'):
    p=json.load(open('/home/claude/bake/pose.json'))[name]; return np.array(p['m']).reshape(-1,4,4).transpose(0,2,1),p
