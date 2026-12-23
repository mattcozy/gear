import numpy as np, ctypes as C, trimesh, fast_simplification, pymeshlab
from scipy import ndimage as nd, sparse as sp
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from rig import *
K=C.CDLL('/home/claude/bake/k.so'); dp=lambda a:a.ctypes.data_as(C.POINTER(C.c_double)); ip=lambda a:a.ctypes.data_as(C.POINTER(C.c_int)); fp=lambda a:a.ctypes.data_as(C.POINTER(C.c_float))
class Field:
    def __init__(s,o,h,G): s.o=np.array(o,float); s.h=float(h); s.G=np.ascontiguousarray(G,np.float32); s.n=np.array(G.shape,np.int32)
    def __call__(s,P,grad=False):
        P=np.ascontiguousarray(P,float); d=np.zeros(len(P)); g=np.zeros((len(P),3)) if grad else None; K.sample(fp(s.G),dp(s.o),C.c_double(s.h),ip(s.n),dp(P),len(P),dp(d),dp(g) if grad else None); return (d,g) if grad else d
    def points(s): I=np.indices(s.n).reshape(3,-1).T; return s.o+I*s.h
    def smooth(s,m): return Field(s.o,s.h,nd.gaussian_filter(s.G,m/s.h))
def sdf(V,F,h=.005,pad=.09,lo=None,hi=None,close=0):
    V=np.ascontiguousarray(V,float); F=np.ascontiguousarray(F,np.int32); lo=V.min(0)-pad if lo is None else np.array(lo,float); hi=V.max(0)+pad if hi is None else np.array(hi,float); n=np.ceil((hi-lo)/h).astype(np.int32)+1; out=np.zeros(n,np.uint8)
    for a in range(3): K.fill(dp(V),ip(F),len(F),dp(lo),C.c_double(h),ip(n),a,out.ctypes.data_as(C.c_void_p))
    ins=out>=2; G=(nd.distance_transform_edt(~ins)-nd.distance_transform_edt(ins)).astype(np.float32); G=(G-np.sign(G)*.5)*h
    if close>0: ins=G<close; H=nd.distance_transform_edt(ins)*h; G=np.where(G<close,close-H+0.0,G); G=np.minimum(G, close-H)  # fills hollows narrower than 2*close
    return Field(lo,h,nd.gaussian_filter(G.astype(np.float32),.7))
def union(a,b): # b resampled on a's grid
    P=a.points(); return Field(a.o,a.h,np.minimum(a.G.ravel(),b(P)).reshape(a.G.shape))
def iso(f,G=None,lev=0):
    G=f.G if G is None else G; v,t,_,_=marching_cubes(G,lev,spacing=(f.h,)*3,gradient_direction='descent'); return v+f.o,t.astype(np.int64)
def remesh(V,F,L,it=6):
    m=pymeshlab.MeshSet(verbose=False); m.add_mesh(pymeshlab.Mesh(V,F)); m.meshing_remove_duplicate_vertices(); m.meshing_isotropic_explicit_remeshing(targetlen=pymeshlab.PureValue(L),iterations=it,featuredeg=60,adaptive=False); a=m.current_mesh(); return a.vertex_matrix().copy(),a.face_matrix().astype(np.int64)
def biggest(V,F,keep=1):
    F=np.asarray(F); E=np.r_[F[:,:2],F[:,1:]]; n,l=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(V),)*2),directed=False); c=np.bincount(l[F[:,0]],minlength=n); ok=np.isin(l[F[:,0]],np.argsort(-c)[:keep]); return compact(V,F[ok])
def compact(V,F,*A): u,i=np.unique(F,return_inverse=True); r=(V[u],i.reshape(-1,3)); return r+tuple(a[u] for a in A) if A else r
def clip(V,F,s,*A):
    """keep s>0, cutting triangles cleanly along s=0"""
    V=np.asarray(V,float); s=np.where(np.abs(s)<1e-9,1e-9,s); Vn=[V]; An=[[a] for a in A]; new={}; nv=len(V); add=[]; out=[]; S=s[F]; pos=(S>0).sum(1); out.append(F[pos==3])
    def cut(a,b):
        nonlocal nv
        k=(min(a,b),max(a,b))
        if k not in new: new[k]=nv; add.append(k); nv+=1
        return new[k]
    T=[]
    for f in F[(pos==1)|(pos==2)]:
        p=s[f]>0; i=int(np.argmax(p)) if p.sum()==1 else int(np.argmin(p)); a,b,c=f[i],f[(i+1)%3],f[(i+2)%3]
        if p.sum()==1: T.append((a,cut(a,b),cut(a,c)))
        else: x,y=cut(a,b),cut(a,c); T+= [(x,b,c),(x,c,y)]
    if T: out.append(np.array(T))
    if add:
        k=np.array(add); t=(s[k[:,0]]/(s[k[:,0]]-s[k[:,1]]))[:,None]; mix=lambda a:a[k[:,0]]*(1-t)+a[k[:,1]]*t; Vn.append(mix(V)); [An[i].append(mix(a)) for i,a in enumerate(A)]
    return compact(np.concatenate(Vn),np.concatenate(out),*[np.concatenate(a) for a in An])
def normals(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N_=np.zeros_like(V); [np.add.at(N_,F[:,i],n) for i in range(3)]; return N_/(np.linalg.norm(N_,axis=1,keepdims=True)+1e-12)
def edges(F): E=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); return np.unique(E,axis=0,return_counts=True)
def laplace(V,F,n=1,k=.5,fix=None):
    E,_=edges(F); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr(); d=np.maximum(np.asarray(A.sum(1)),1); X=V.copy()
    for _ in range(n): Y=X+(A@X/d-X)*k; X=Y if fix is None else np.where(fix[:,None],X,Y)
    return X
def solid(V,F,t,bevel=0.0):
    """give a sheet thickness t outward, closed at the rim, edge slightly rounded off"""
    n=normals(V,F); E,c=edges(F); rim=E[c==1]; onrim=np.zeros(len(V),bool); onrim[rim.ravel()]=True; O=V+n*t
    if bevel>0: d=rimdist(V,F,onrim,bevel*3); q=np.clip(d/bevel,0,1); O=V+n*(t*(.35+.65*np.sqrt(1-(1-q)**2)))[:,None]
    dirE={(a,b) for f in F for a,b in((f[0],f[1]),(f[1],f[2]),(f[2],f[0]))} if len(rim) else set(); m=len(V); S=[]; vv=[V,O]; base=2*m; idx={}
    # rim gets its own vertices so the edge shades sharp
    R=np.unique(rim); idx={r:i for i,r in enumerate(R)}; vv+= [V[R],O[R]]; k=len(R)
    for a,b in rim:
        if (a,b) not in dirE: a,b=b,a
        i,j=base+idx[a],base+idx[b]; S+=[(i,j,j+k),(i,j+k,i+k)]
    return np.concatenate(vv),np.concatenate([F[:,::-1],F+m,np.array(S,int).reshape(-1,3)])
def rimdist(V,F,onrim,far):
    if not onrim.any(): return np.full(len(V),far)
    return np.minimum(cKDTree(V[onrim]).query(V)[0],far)
def simplify(V,F,n):
    if len(F)<=n: return V,F
    v,f=fast_simplification.simplify(V.astype(np.float32),F.astype(np.int32),target_count=int(n)); return v.astype(float),f.astype(np.int64)
def sim(X,F,rest,im,pin,pw,coll,gap,steps=240,iters=12,grav=9.8,damp=.97,fric=.25,bend=.12,stretch=1,wind=None,selfd=0):
    E,c=edges(F); from collections import defaultdict
    # bending: tie together the far corners of each pair of triangles
    H=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); opp=np.r_[F[:,2],F[:,0],F[:,1]]; o=np.lexsort((H[:,1],H[:,0])); H=H[o]; opp=opp[o]; q=np.where((H[1:]==H[:-1]).all(1))[0]; B=np.c_[opp[q],opp[q+1]]
    L=lambda e:rest(e); A=np.r_[E,B]; R=np.r_[L(E),L(B)]; k=np.r_[np.full(len(E),stretch),np.full(len(B),bend)]; perm=np.random.default_rng(1).permutation(len(A)); A=np.ascontiguousarray(A[perm],np.int32); R=np.ascontiguousarray(R[perm]); k=np.ascontiguousarray(k[perm],np.float32)
    X=np.ascontiguousarray(X.copy(),float); im=np.ascontiguousarray(im,float); pin=np.ascontiguousarray(pin,float); pw=np.ascontiguousarray(pw,float); gap=np.ascontiguousarray(np.broadcast_to(gap,len(X)).copy(),float); w=None if wind is None else np.array(wind,float)
    K.cloth(dp(X),len(X),dp(im),ip(A),dp(R),fp(k),len(A),dp(pin),dp(pw),fp(coll.G),dp(coll.o),C.c_double(coll.h),ip(coll.n),dp(gap),steps,iters,C.c_double(grav),C.c_double(damp),C.c_double(fric),dp(w) if w is not None else None,C.c_double(selfd)); return X
class Body:
    def __init__(s,sex,mus,wt,h,extra={},race='caucasian'):
        v,g=shape(sex,mus,wt,extra,race); b=np.unique(np.concatenate(g['body'])); lo=v[b].min(0); k=h/(v[b][:,1].max()-lo[1]); v=(v-[0,lo[1],0])*k; s.g=g; s.J=joints(v); raw=raw_weights(len(v)); W=weights(len(v)); s.v0=v.copy(); grip=curl_hands(v,s.J,W,raw); s.v=v; s.F=tris(g['body']); s.W=W; s.R=rest(s.J,grip); s.Ri=np.linalg.inv(s.R); s.used=np.unique(s.F); s.tree=cKDTree(v[s.used])
        s.f=sdf(v[:],s.F); B,P=pose('ready'); o=np.eye(4); o[:3,3]=-np.array(json.load(open('/home/claude/bake/pose.json'))['at']); s.M=np.array([o@q@r for q,r in zip(B,s.Ri)]); s.q=skin(v,W,s.M); s.qf=sdf(s.q,s.F)
    def weigh(s,P,k=8,F=None,smooth=0):
        d,i=s.tree.query(P,k=k); w=1/(d+.004)**2; W=np.einsum('pk,pkb->pb',w,s.W[s.used[i]]); W/=W.sum(1,keepdims=True)
        if F is not None and smooth: W=laplace(W,F,smooth,.6)
        return W/W.sum(1,keepdims=True)
    def loc(s,b,P): return P@s.Ri[BI[b]][:3,:3].T+s.Ri[BI[b]][:3,3]
    def out(s,b,P): return P@s.R[BI[b]][:3,:3].T+s.R[BI[b]][:3,3]
    def to_pose(s,P,W): return skin(P,W,s.M)
    def to_rest(s,P,W): M=np.linalg.inv(np.einsum('vb,bij->vij',W,s.M)); return np.einsum('vij,vj->vi',M,np.c_[P,np.ones(len(P))])[:,:3]
