from geo import *
import struct
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def rbox(w,h,d,r,puff=0,k=3):
    """rounded box; puff swells the faces like something packed full"""
    g=np.unique(np.r_[-1,1,np.linspace(-1,1,2*k+1)]); S=np.array([w,h,d])/2; r=min(r,S.min()*.98); vs=[];fs=[];b=0
    for a in range(3):
        for s in(-1,1):
            u,v=np.meshgrid(np.linspace(-1,1,2*k+2),np.linspace(-1,1,2*k+2),indexing='ij'); u=np.sign(u)*np.abs(u)**.8; v=np.sign(v)*np.abs(v)**.8; P=np.zeros((u.size,3)); P[:,a]=s; P[:,(a+1)%3]=u.ravel(); P[:,(a+2)%3]=v.ravel(); n=2*k+2; q=np.arange(n*n).reshape(n,n); A,B,C_,D=q[:-1,:-1].ravel(),q[1:,:-1].ravel(),q[1:,1:].ravel(),q[:-1,1:].ravel(); T=np.r_[np.c_[A,B,C_],np.c_[A,C_,D]]; vs.append(P); fs.append((T if s>0 else T[:,::-1])+b); b+=len(P)
    P=np.concatenate(vs); X=P*S; I=np.clip(X,-(S-r),S-r); dl=X-I; l=np.linalg.norm(dl,axis=1,keepdims=True); X=np.where(l>1e-9,I+dl/np.maximum(l,1e-9)*r,X)
    if puff: q=(1-P**2); X=X+P*puff*np.stack([q[:,1]*q[:,2],q[:,0]*q[:,2],q[:,0]*q[:,1]],1)*(np.abs(P)>.99)
    X,F=weld(X,np.concatenate(fs)); return X,F
def weld(V,F,e=1e-6):
    k=np.round(V/e).astype(np.int64); u,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); F=inv.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; return V[i],F
def tube(P,r,n=8,cap=True,flat=1):
    P=np.asarray(P,float); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; u=np.cross(T[0],[.3,1,.2]); u/=np.linalg.norm(u); V=[]; r=np.broadcast_to(r,len(P))
    for i,(p,t) in enumerate(zip(P,T)):
        u=u-t*u.dot(t); u/=np.linalg.norm(u); w=np.cross(t,u); a=np.arange(n)*2*np.pi/n; V.append(p+(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w*flat)*r[i])
    V=np.concatenate(V); F=[]
    for i in range(len(P)-1):
        for j in range(n): a,b=i*n+j,i*n+(j+1)%n; F+=[(a,b,b+n),(a,b+n,a+n)]
    if cap: m=len(V); V=np.r_[V,P[[0]],P[[-1]]]; e=(len(P)-1)*n; F+=[(m,(j+1)%n,j) for j in range(n)]+[(m+1,e+j,e+(j+1)%n) for j in range(n)]
    return V,np.array(F)
def curve(P,n=24): 
    from scipy.interpolate import CubicSpline
    P=np.asarray(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CubicSpline(t,P)(np.linspace(0,t[-1],n))
def snap(f,P,off=0,n=14):
    """slide points onto the surface of a field"""
    P=np.array(P,float)
    for _ in range(n): d,g=f(P,True); l=np.linalg.norm(g,axis=1,keepdims=True)+1e-6; P=P-g/l*np.clip((d-off)/np.maximum(l[:,0],.35),-.03,.03)[:,None]
    d,g=f(P,True); return P,g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
def ribbon(f,P,width,thick,off=.001,n=None,closed=False):
    """webbing laid along a path on a surface"""
    P=np.asarray(P,float); P=curve(P,n or max(6,int(np.linalg.norm(np.diff(P,axis=0),axis=1).sum()/.012))); C_,N_=snap(f,P,off); T=np.gradient(C_,axis=0)
    if closed: T[0]=T[-1]=C_[1]-C_[-2]
    S=np.cross(T,N_); ln=np.linalg.norm(S,axis=1,keepdims=True)
    if (ln<1e-9).any() or not np.isfinite(ln).all(): print('bad ribbon at',P[0],P[-1]); S+=[1e-6,0,0]; ln=ln+1e-6
    S/=ln; w=width/2; prof=[(-w,0),(-w,thick*.7),(-w*.86,thick),(w*.86,thick),(w,thick*.7),(w,0)]; V=[]
    for a,b in prof:
        q,_=snap(f,C_+S*a,off,5); q=q-N_*((q-C_)*N_).sum(1,keepdims=True)*.35; V.append(q+N_*b)
    m=len(C_); k=len(prof); V=np.stack(V,1).reshape(-1,3); F=[]
    for i in range(m-1):
        for j in range(k-1): a,b=i*k+j,i*k+j+1; F+=[(a,b,b+k),(a,b+k,a+k)]
    F=np.array(F); 
    if (normals(V,F)[2::k]*N_).sum()<0: F=F[:,::-1]
    return V,F
def ring_path(M,rx,rz,y,a0=0,a1=2*np.pi,n=40,tilt=0):
    a=np.linspace(a0,a1,n); return (np.c_[np.sin(a)*rx,np.full(n,y)+np.cos(a)*tilt,-np.cos(a)*rz])@M[:3,:3].T+M[:3,3]
class Op:
    def __init__(s,name,body): s.name=name; s.B=body; s.P=[]; s.f=None
    def add(s,V,F,col,rough=.8,metal=0,kind=0,glow=0,W=None,bone=None,crease=None,tag='',detail=1,ao=None,N_=None):
        n=len(V); 
        if W is None:
            if bone is not None: W=np.zeros((n,16)); W[:,BI[bone]]=1
            else: W=s.B.weigh(V)
        c=np.broadcast_to(rgb(col) if isinstance(col,str) else np.asarray(col,float),(n,3)).copy(); s.P.append(dict(V=np.asarray(V,float),F=np.asarray(F,int),W=W,c=c,s=np.broadcast_to(np.array([rough,metal,kind,glow],float),(n,4)).copy(),crease=crease,tag=tag,detail=detail,N=N_)); return s.P[-1]
    def at(s,b,p,rot=None):
        """matrix in resting space from a place on a bone, given in GEAR's bone axes (+y along, -z forward)"""
        from scipy.spatial.transform import Rotation as Rt
        M=np.eye(4); M[:3,3]=np.array(p,float)*[1,np.linalg.norm(s.B.R[BI[b]][:3,1]),1]
        if rot is not None: M[:3,:3]=Rt.from_euler('YXZ',rot).as_matrix()
        R=s.B.R[BI[b]].copy(); R[:3,1]/=np.linalg.norm(R[:3,1]); return R@M
    def stick(s,VF,M,col,**k):
        V,F=VF; V=V@M[:3,:3].T+M[:3,3]
        if np.linalg.det(M[:3,:3])<0: F=F[:,::-1]
        return s.add(V,F,col,**k)
    def on(s,f,b,p,sink=0,roll=0,up=None):
        """matrix standing on a surface near a bone-space point: x across, y up the limb or body, z out"""
        q=(s.at(b,p))[:3,3]; q,n=snap(f,q[None],-sink); n=n[0]; u=N(s.B.R[BI[b]][:3,1]) if up is None else np.array(up,float); y=N(u-n*u.dot(n)); x=np.cross(y,n); c,sn=np.cos(roll),np.sin(roll); M=np.eye(4); M[:3,0]=x*c+y*sn; M[:3,1]=y*c-x*sn; M[:3,2]=n; M[:3,3]=q[0]; return M
    def dressed(s,blur=.006):
        """the surface as it is with everything soft put on so far, in resting space"""
        f=s.B.f; pts=f.points(); g=f.G.ravel().copy(); idx=np.where(g<.085)[0]; V=[];N_=[]
        for p in s.P:
            if p['tag']=='cloth': V.append(p['V']); N_.append(normals(p['V'],p['F']))
        if V: V=np.concatenate(V); N_=np.concatenate(N_); d,i=cKDTree(V).query(pts[idx],k=3); q=((pts[idx][:,None]-V[i])*N_[i]).sum(2).mean(1); ok=d[:,0]<.05; e=g[idx]; e[ok]=np.minimum(e[ok],q[ok]); g[idx]=e
        s.f=Field(f.o,f.h,nd.gaussian_filter(g.reshape(f.G.shape),blur/f.h)); return s.f
def region(B,bones): return [BI[b] for b in bones]
def garment(B,want,clips,ease,L=.0105,stretch={},girth=None,pins=None,steps=280,smooth=.008,gap=.005,selfd=.0065,grav=9.8,bend=.05,coll=None,wind=None,close=0,iters=14,fric=.25):
    """cut a garment from the body with room to spare, hang it on the posed body and let it fall into folds.
    ease(loc,W)->extra room; clips: list of fn(V,W)->keep>0; stretch: bone->extra length; girth(V,W)->scale round the limb; pins(V,W)->(offset from skin, strength)"""
    f=B.f.smooth(smooth); g=f.G
    if close: h=f.h; ins=g<close; H=nd.distance_transform_edt(ins)*h; g=np.where(ins,np.minimum(g,close-H),g)
    P=f.points(); near=np.where(np.abs(g.ravel())<.065)[0]; W=B.weigh(P[near],4); e=np.zeros(g.size); e[near]=ease(P[near],W); k=np.zeros(g.size); k[near]=1; k=nd.gaussian_filter(k.reshape(g.shape),4); e=nd.gaussian_filter(e.reshape(g.shape),4)/np.maximum(k,.05); V,F=iso(f,g-e)
    for c in clips: W=B.weigh(V,4); V,F=clip(V,F,c(V,W))
    V,F=biggest(V,F); V,F=remesh(V,F,L); W=B.weigh(V,F=F,smooth=14); X=B.to_pose(V,W); ax=np.zeros((len(V),3)); st=np.zeros(len(V))
    for b,x in stretch.items(): w=W[:,BI[b]]; ax+=w[:,None]*N(B.R[BI[b]][:3,1])*(1 if b not in('chest','pelvis') else -1); st+=w*x
    ax/=np.linalg.norm(ax,axis=1,keepdims=True)+1e-9; gi=np.ones(len(V)) if girth is None else girth(V,W)
    def rest(e): d=V[e[:,1]]-V[e[:,0]]; a=ax[e[:,0]]; p=(d*a).sum(1,keepdims=True); t=d-a*p; return np.linalg.norm(t*gi[e].mean(1)[:,None]+a*p*(1+st[e].mean(1))[:,None],axis=1)
    coll=B.qf if coll is None else coll; d,n=coll(X,True); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; off,pw=pins(V,W) if pins else (np.zeros(len(V)),np.zeros(len(V))); pin=X-n*(d-off)[:,None]; Y=sim(X,F,rest,np.ones(len(V)),pin,pw,coll,gap(V,W) if callable(gap) else gap,steps=steps,iters=iters,selfd=selfd,grav=grav,bend=bend,wind=wind,fric=fric); return B.to_rest(Y,W),F,W,Y
def trousers(op,boot=.29,loose=1,straps=(),**k):
    B=op.B
    band=lambda V,W:np.max([np.zeros(len(V))]+[(W[:,BI[b]]>.35)*(np.abs(B.loc(b,V)[:,1]-y)<h) for b,y,h in straps],0)>0
    def ease(P,W):
        e=np.full(len(P),.010)
        for b in('thL','thR'): y=B.loc(b,P)[:,1]; e+=W[:,BI[b]]*(.004+.011*np.clip(y/.4,0,1))*loose
        for b in('shL','shR'): y=B.loc(b,P)[:,1]; e+=W[:,BI[b]]*(.009+.006*np.sin(np.clip(y/.3,0,1)*3.1))*loose
        return e
    leg=lambda V,W:W[:,[2,7,8,9,10,11,12]].sum(1); hem=lambda V,W:np.min([np.where(W[:,BI['sh'+q]]+W[:,BI['ft'+q]]>.5,boot+.045-B.loc('sh'+q,V)[:,1],1) for q in'LR'],0)
    low=lambda V,W:sum(W[:,BI['sh'+q]]*sm(boot-.035,boot+.02,B.loc('sh'+q,V)[:,1]) for q in'LR')
    def pins(V,W): t=B.loc('pelvis',V)[:,1]>.055; c=low(V,W); b=band(V,W); return np.where(t,.009,.007),np.where(t|(c>.6)|b,1.,0)
    return garment(B,None,[lambda V,W:.095-B.loc('pelvis',V)[:,1],lambda V,W:.5-W[:,[3,4,5,6,14,15]].sum(1),hem],ease,stretch={'thL':.08*loose,'thR':.08*loose,'shL':.17*loose,'shR':.17*loose},girth=lambda V,W:1-.5*low(V,W)-.12*band(V,W),pins=pins,**{'gap':lambda V,W:.005+.011*np.maximum(low(V,W),sum((W[:,BI['ft'+q]]) for q in 'LR')>.3),**k})
def jacket(op,loose=1,hem=-.005,neck=.485,cuff=.285,sleeves='LR',tight_hem=True,**k):
    B=op.B; arm=[3,4,5,6,14,15]
    def ease(P,W):
        e=np.full(len(P),.011*loose)
        for q in'LR': y=B.loc('ua'+q,P)[:,1]; e+=W[:,BI['ua'+q]]*(.004+.006*np.clip(y/.25,0,1))*loose; e+=W[:,BI['fa'+q]]*.012*loose
        return e
    def cut(V,W):
        r=np.ones(len(V))
        for q in'LR':
            if q in sleeves: r=np.minimum(r,np.where(W[:,BI['fa'+q]]+W[:,BI['ha'+q]]>.5,cuff-B.loc('fa'+q,V)[:,1],1))
            else: r=np.minimum(r,np.where(W[:,BI['ua'+q]]+W[:,BI['fa'+q]]+W[:,BI['ha'+q]]>.5,.085-B.loc('ua'+q,V)[:,1],1))
        return r
    low=lambda V,W:sum((W[:,BI['fa'+q]]+W[:,BI['ha'+q]])*sm(cuff-.05,cuff-.015,B.loc('fa'+q,V)[:,1]) for q in'LR')
    def pins(V,W):
        y=B.loc('chest',V)[:,1]; body=W[:,arm].sum(1)<.5; q=B.loc('chest',V); n=body&(y>.45)&(np.hypot(q[:,0],q[:,2]-.015)<.092); h=body&(y<hem+.05)&tight_hem; c=low(V,W)>.55; return np.where(n,.009,np.where(h,.003,.007)),np.where(n|h|c,1.,0)
    return garment(B,None,[lambda V,W:(lambda q:np.maximum(np.hypot(q[:,0],q[:,2]-.015)-.078,.50-q[:,1]))(B.loc('chest',V)),lambda V,W:(neck+.06)-B.loc('chest',V)[:,1],lambda V,W:np.where(W[:,arm].sum(1)<.6,B.loc('chest',V)[:,1]-hem,1),cut],ease,stretch={'uaL':.13*loose,'uaR':.13*loose,'faL':.28*loose,'faR':.28*loose,'chest':.08*loose},girth=lambda V,W:1-.45*low(V,W),pins=pins,**k)

def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def boots(op,col,sole='#141312',top=.285,lace='#191715',rough=.8,trim=None):
    B=op.B
    for q,sx in(('L',1),('R',-1)):
        ft,sh=B.R[BI['ft'+q]],B.R[BI['sh'+q]]; W0=B.W[:,[BI['ft'+q],BI['sh'+q]]].sum(1)>.5; vs=B.v[np.unique(B.F[W0[B.F].all(1)])]; lo=vs.min(0)-.05; hi=vs.max(0)+.05; hi[1]=min(hi[1],.36); h=.0032; n=np.ceil((hi-lo)/h).astype(int)+1; g=Field(lo,h,np.zeros(n)); P=g.points()
        d=sdf(B.v,B.F,h,lo=lo,hi=hi).smooth(.007).G.ravel()[:len(P)]; L=P-ft[:3,3]; toe=vs[vs[:,2]>ft[2,3]+.08]; tx,tz=toe[:,0].mean(),vs[:,2].max(); heel=vs[:,2].min(); floor=.004
        el=lambda c,r:(np.linalg.norm((P-c)/r,axis=1)-1)*min(r); y=B.loc('sh'+q,P)[:,1]
        shaft=d-.0085-.002*np.sin(np.clip((y-.2)/.1,0,1)*3.14); box=el(np.array([tx,.037,tz-.053]),np.array([.046,.034,.062])); up=smin(shaft,box,.03); up=np.maximum(up,.022-P[:,1]) # upper
        fz=P[:,2]-heel; col_=np.zeros(len(P)); seam=lambda s,w,dp:dp*np.exp(-(s/w)**2)
        toecap=P[:,2]-(tz-.078)-.10*(P[:,0]-tx)**2/.05-(.045-P[:,1])*.25; counter=(heel+.062-P[:,2])-(P[:,1]-.05)*.55
        front=np.abs(P[:,0]-(ft[0,3]+(tx-ft[0,3])*np.clip((P[:,2]-ft[2,3])/.13,0,1)*.8+(sh[0,3]-ft[0,3])*0)); fr=(P[:,2]>ft[2,3]+.01)
        up+=seam(toecap,.0022,.0016)+seam(counter*(P[:,1]<.13)+(P[:,1]>=.13),.0022,.0014)+np.where(fr,seam(front-.024,.0022,.0016),0)+seam(y-(top-.028-.12),.002,.001)
        up-=.0035*sm(0,.004,.026-np.abs(y-(top-.012))*1.0)*(np.abs(y-(top-.012))<.02) # padded collar
        V,F=iso(g,up.reshape(n)); V,F=clip(V,F,B.loc('sh'+q,V)[:,1]-top); V,F=biggest(V,F); V=laplace(V,F,2,.4); V,F=simplify(V,F,5200)
        w=B.weigh(V,F=F,smooth=6); p=op.add(V,F,col,rough,0,3,W=w,tag='boot'); y=B.loc('sh'+q,V)[:,1]; L=V[:,2]; tc=L-(tz-.078)-(.045-V[:,1])*.25; p['c']*= (1-.22*(tc>0)-.18*(((heel+.062-L)-(V[:,1]-.05)*.55>0)&(V[:,1]<.13))+.0)[:,None]; fx=np.abs(V[:,0]-(ft[0,3]+(tx-ft[0,3])*np.clip((V[:,2]-ft[2,3])/.13,0,1)*.8)); p['c']*=(1-.3*((fx<.024)&(V[:,2]>ft[2,3]+.01)&(tc<0)))[:,None]
        f=g.__class__(lo,h,up.reshape(n)).smooth(.004)
        # sole: the outline of the boot, grown a little, with a cut-away arch and cleats
        s2=np.where(P[:,1]<.05,up,9).reshape(n).min(1); d2=nd.distance_transform_edt(s2>0)*h-nd.distance_transform_edt(s2<=0)*h; d2=nd.gaussian_filter(d2,1.5)[:,None,:]*np.ones((1,n[1],1)); d2=d2.ravel(); py=P[:,1]; rise=.012*sm(tz-.05,tz+.01,P[:,2]); wl=d2-.0045-.0015*np.cos(py*600); so=np.maximum(wl,np.maximum(py-.031-rise*.6,floor+rise-py)); arch=np.maximum(np.abs(P[:,2]-(heel+.098))-.022,py-.013); so=np.maximum(so,-arch); cl=np.sin(P[:,2]*330)*.5+.5; so=np.maximum(so,(floor+.006*(cl>.62))-py)
        V,F=iso(g,so.reshape(n)); V,F=simplify(V,F,2600); op.add(V,F,sole,.85,0,0,bone='ft'+q,tag='boot')
        # laces: criss-cross up the tongue
        ys=np.linspace(.045,1,9); pts=[]
        for i in range(9):
            t=i/8; a=op.at('ft'+q,[0,0,0])[:3,3]
            if t<.45: u=t/.45; c=np.array([tx+(ft[0,3]-tx)*u*.7,.072+.045*u,tz-.085-(tz-.085-(ft[2,3]+.055))*u])
            else: u=(t-.45)/.55; c=(op.at('sh'+q,[0,.40-u*(.40-top+.03)-.0,-.052]))[:3,3]
            pts.append(c)
        pts=np.array(pts); ln=[]; 
        for i in range(8):
            for s in(-1,1):
                a,b=pts[i]+[s*.021,0,0],pts[i+1]+[-s*.021,0,0]; m=np.linspace(0,1,7)[:,None]; c,nn=snap(f,a*(1-m)+b*m,.0008); ln.append(tube(c+nn*.0012,.0021,5))
        for v,t_ in ln: op.add(v,t_,lace,.9,0,2,W=B.weigh(v),tag='boot',detail=2)
def gloves(op,col,hands='LR',cuff='#1c1e1f',plate=None,kind=3,rough=.75,prough=.55,pmetal=.1,pk=1):
    B=op.B
    for q in hands:
        w=B.W[:,BI['ha'+q]]; m=(w>.28)[B.F].all(1); V,F,W=compact(B.v,B.F[m],B.W); V,F=biggest(V,F); 
        sub=trimesh.remesh.subdivide(V,F); V,F=sub[0],sub[1]; V=laplace(V,F,3,.45); n=normals(V,F); h=B.loc('ha'+q,V); V=V+n*(.0032+.004*sm(-.05,-.10,h[:,1]))[:,None]; p=op.add(V,F,col,rough,0,kind,tag='glove'); 
        f=B.f
        # knuckle guard and a strap at the wrist
        J=B.J; k=np.array([J[f'finger{i}-1.{q}'][0] for i in(2,3,4,5)]); wr=J['wrist.'+q][0]; palm=B.R[BI['ha'+q]][:3,3]; mid=k.mean(0); nn=N(mid-palm-(mid-wr)*np.dot(mid-palm,mid-wr)/np.dot(mid-wr,mid-wr)); 
        if plate:
            M=np.eye(4); y=N(mid-wr); x=N(k[0]-k[3]); z=N(np.cross(x,y)); z=z if z.dot(nn)>0 else -z; x=np.cross(y,z); M[:3,0],M[:3,1],M[:3,2]=x,y,z; M[:3,3]=mid+z*.0155-y*.006; X,T=rbox(.074,.026,.012,.005,k=2); X[:,2]-=(X[:,0]/.037)**2*.006; op.stick((X,T),M,plate,rough=prough,metal=pmetal,kind=pk,bone='ha'+q,tag='gear')
            for i in range(4):
                a,b=J[f'finger{i+2}-1.{q}'][0],J[f'finger{i+2}-2.{q}'][0]; yy=N(b-a); zz=N(z-yy*z.dot(yy)); M2=np.eye(4); M2[:3,0]=np.cross(yy,zz); M2[:3,1]=yy; M2[:3,2]=zz; M2[:3,3]=(a+b)/2+zz*.0125; op.stick(rbox(.0135,.02,.006,.0025,k=1),M2,plate,rough=prough,metal=pmetal,kind=pk,bone='ha'+q,tag='gear',detail=2)
        s=[]; fa=B.R[BI['fa'+q]]; L=np.linalg.norm(fa[:3,1]); 
        P=ring_path(fa,.05,.05,.262,n=30); V,F=ribbon(B.f.smooth(.006),P,.03,.004,.0105,n=36); op.add(V,F,cuff,.85,0,2,tag='gear')
def band(op,f,b,y,rx,rz,width,col,thick=.003,off=.001,tilt=0,n=40,buckle=None,kind=2,rough=.85,W=None):
    M=op.B.R[BI[b]]; V,F=ribbon(f,ring_path(M,rx,rz,y,tilt=tilt,n=n),width,thick,off,n=n+8); op.add(V,F,col,rough,0,kind,bone=b if W is None else None,W=None,tag='gear')
    if buckle is not None: a=buckle; m=op.on(f,b,[np.sin(a)*rx,y+np.cos(a)*tilt,-np.cos(a)*rz],-.004); op.stick(rbox(.034,width*1.12,.009,.003,k=1),m,'#101112',rough=.55,bone=b,tag='gear'); op.stick(rbox(.012,width*.6,.012,.002,k=1),m,'#1c1e1f',rough=.5,bone=b,tag='gear',detail=2)
def pouch(op,m,w,h,d,col,bone,flap=True,puff=.004,hard='#17181a',strap=True,W=None):
    rgb_=0
    b=dict(bone=bone) if W is None else dict(W=W); m=m.copy(); m[:3,3]+=m[:3,2]*d*.42; op.stick(rbox(w,h,d,.007,puff),m,col,rough=.9,kind=2,tag='gear',**b)
    def sub(x,y,z,wd,hh,dd,c,r=.003,**k): M=m.copy(); M[:3,3]+=m[:3,0]*x+m[:3,1]*y+m[:3,2]*z; op.stick(rbox(wd,hh,dd,r,k=1),M,c,**{**dict(rough=.9,kind=2,tag='gear'),**b,**k})
    if flap: sub(0,h*.30,.002,w*1.05,h*.44,d*1.13,tuple(rgb(col)*.88),.006)
    if strap: sub(0,-h*.02,d*.5+puff*.8,.018,h*.7,.003,hard,.001); sub(0,h*.06,d*.56+puff,.022,.016,.006,'#0e0f10',.002,kind=0,rough=.5)
def mags(op,f,b,xs,y,z,col,hard,hh=.115,W=None):
    for x in xs:
        m=op.on(f,b,[x,y,z],0); pouch(op,m,.066,hh,.03,col,b,flap=False,puff=.003,strap=False); t=m.copy(); t[:3,3]+=m[:3,1]*(hh*.5+.012)+m[:3,2]*.012; op.stick(rbox(.056,.05,.021,.003,k=1),t,hard,rough=.55,bone=b,tag='gear')
        for i in range(3): r=t.copy(); r[:3,3]+=t[:3,1]*(.004+i*.007)+t[:3,2]*.0105; op.stick(rbox(.05,.003,.002,.0008,k=0),r,tuple(rgb(hard)*1.5),rough=.55,bone=b,tag='gear',detail=2)
        s=m.copy(); s[:3,3]+=m[:3,1]*.012+m[:3,2]*.0295; op.stick(rbox(.068,.012,.003,.001,k=1),s,hard,rough=.8,kind=2,bone=b,tag='gear',detail=2)
def shell(op,f,off,b,shape_,thick,col,rough=.4,metal=.2,kind=1,h=None,n=1800,bevel=.004,smooth=.012,box=None,bone=None,extra=None,glow=0):
    """armour: a smooth surface standing off the body, cut to a shape (>0 keeps) given in bone space, with a rounded edge"""
    g=f.smooth(smooth); G=g.G-off
    if extra is not None:
        P=g.points(); G=extra(op.B.loc(b,P),G.ravel()).reshape(G.shape)
    if box is not None:
        c=(op.at(b,box[0]))[:3,3]; i0=np.maximum(((c-box[1]-g.o)/g.h).astype(int),0); i1=np.minimum(((c+box[1]-g.o)/g.h).astype(int),g.n); g=Field(g.o+i0*g.h,g.h,G[i0[0]:i1[0],i0[1]:i1[1],i0[2]:i1[2]]); G=g.G
    V,F=iso(g,G); V=laplace(V,F,3,.5); V,F=clip(V,F,shape_(op.B.loc(b,V))); V,F=biggest(V,F); V,F=simplify(V,F,n*3); 
    V,F=solid(V,F,thick,bevel); V,F=simplify(V,F,n); return op.add(V,F,col,rough,metal,kind,glow,bone=bone or b,tag='gear')
rr=lambda x,y,w,h,r:(lambda qx,qy:r-np.hypot(np.maximum(qx,0),np.maximum(qy,0))-np.minimum(np.maximum(qx,qy),0))(np.abs(x)-w/2+r,np.abs(y)-h/2+r) # rounded rectangle, >0 inside
def lit(op,m,x,y,z,w,h,glow=1,bone='chest',col='#ffffff'): M=m.copy(); M[:3,3]+=m[:3,0]*x+m[:3,1]*y+m[:3,2]*z; op.stick(rbox(w,h,.0016,.0006,k=0),M,col,glow=glow,rough=.3,bone=bone,tag='lit')

def tuck(B,V,W,bands=(),f=None,fn=None):
    """pull cloth in tight under straps and armour"""
    f=f or B.f.smooth(.006); V=V.copy(); d,n=f(V,True); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; m=np.full(len(V),9.)
    for b,y,h,off in bands: L=B.loc(b,V)[:,1]; k=(W[:,BI[b]]>.3); m=np.where(k,np.minimum(m,off+9*sm(h,h+.03,np.abs(L-y))**2*.02),m)
    if fn is not None: m=np.minimum(m,fn(V))
    return V-n*np.maximum(d-m,0)[:,None]
def head_field(B,h=.0025,close=.012,blur=.004,drop=.24):
    o=B.R[0][:3,3]; m=B.W[:,0]>.02; lo=o-[.15,drop,.17]; hi=o+[.15,.19,.19]; f=sdf(B.v,B.F,h,lo=lo,hi=hi); g=f.G; ins=g<close; H=nd.distance_transform_edt(ins)*h; g=np.where(ins,np.minimum(g,close-H+.5*h),g); return Field(f.o,h,nd.gaussian_filter(g,blur/h)),f
def part(op,f,fn,keep,col,bone='head',n=2500,thick=0,bevel=.003,rough=.5,metal=0,kind=0,glow=0,lap=1,tag='gear',W=None,smoothw=8,detail=1):
    """any solid carved from a field: fn(local point, distance)->new distance; keep(local point)>0"""
    P=f.points(); G=f.G.ravel()
    if fn is not None: G=fn(op.B.loc(bone,P),G)
    V,F=iso(Field(f.o,f.h,G.reshape(f.G.shape))); V=laplace(V,F,lap,.5)
    if keep is not None: V,F=clip(V,F,keep(op.B.loc(bone,V)))
    if tag=='cloth' and bone=='head': L=op.B.loc('head',V); V,F=clip(V,F,np.maximum(.088-np.hypot(L[:,0],L[:,2]-.02),L[:,1]+.14))
    if len(F)==0: print('empty part',col); return None
    V,F=biggest(V,F,4); V,F=simplify(V,F,n*(3 if thick else 1))
    if thick: V,F=solid(V,F,thick,bevel); V,F=simplify(V,F,n)
    if W=='auto': W=op.B.weigh(V,F=F,smooth=smoothw); return op.add(V,F,col,rough,metal,kind,glow,W=W,tag=tag,detail=detail)
    return op.add(V,F,col,rough,metal,kind,glow,bone=bone,tag=tag,detail=detail)
def carrier(op,web,hard,slim=False,mags_=3,plate=None):
    B=op.B; base=B.f.smooth(.022); fv=Field(base.o,base.h,base.G-.036); op.fv=fv; top=.425; lo=.17 if not slim else .235; h=top-lo; cy=(top+lo)/2
    def bag(w,front):
        def k(L): x,y,z=L.T; r=rr(x,y-cy,w,h,.03); r=np.minimum(r,(w/2+.055-np.abs(x)-(y-(top-.10))*.9)*.7); return np.minimum(r,(-z if front else z)+.0)
        return k
    shell(op,base,.013,'chest',bag(.27,1),.022,web,.92,0,2,n=2600,bevel=.010,smooth=.001); shell(op,base,.013,'chest',bag(.28,0),.022,web,.92,0,2,n=2600,bevel=.010,smooth=.001)
    if not slim: shell(op,base,.015,'chest',lambda L:np.minimum(rr(L[:,1]-.235,L[:,1]*0,.13,1,.01),np.minimum(.20-np.abs(L[:,0]),.075-np.abs(L[:,2]))),.010,tuple(rgb(web)*.85),.92,0,2,n=1500,smooth=.001)
    d2=op.f or op.dressed()
    for s in(-1,1): # shoulder straps
        P=[[s*.088,.385,-.15],[s*.092,.44,-.12],[s*.095,.50,-.045],[s*.095,.515,.02],[s*.095,.48,.09],[s*.092,.41,.15]]; P=[(op.at('chest',p))[:3,3] for p in P]; V,F=ribbon(Field(d2.o,d2.h,np.minimum(d2.G,0*d2.G+9)).smooth(.012),P,.056,.010,.004,n=26); op.add(V,F,web,.92,0,2,W=B.weigh(V),tag='gear'); 
    # webbing rows
    for y in np.arange(lo+.03,top-.05,.0265):
        w=.105 if y<top-.10 else .105-(y-(top-.10))*.7
        for front in(1,0):
            P=[(op.at('chest',[x,y,-.2 if front else .2]))[:3,3] for x in np.linspace(-w,w,9)]; V,F=ribbon(fv,P,.0125,.0022,-.0012,n=15); 
            op.add(V,F,tuple(rgb(web)*.78),.9,0,2,bone='chest',tag='gear')
    return fv
