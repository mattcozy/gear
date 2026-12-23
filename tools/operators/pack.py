from out import *
def thin(p,n):
    V,F=p['V'],p['F']; N0=normals(V,F)
    if len(F)<=n or p['tag']=='hair': return V,F,p['W'],p['c'],p['s'],N0
    v,f=simplify(V,F,n); i=cKDTree(V).query(v)[1]; nn=normals(v,f); 
    # keep the folds of the full mesh in the shading, where they agree with the new surface
    q=N0[i]; a=(q*nn).sum(1)>.5; nn=np.where(a[:,None],q,nn); return v,f,p['W'][i],p['c'][i],p['s'][i],nn
def bake(op,target,phone,AO=None):
    B=op.B; cap={'cloth':(17000,1500)}; P=[]; parts=[p for p in op.P if (p['detail']<=1 if phone else p['detail']>=1)]; target-=sum(len(p['F']) for p in parts if p['tag']=='hair')*.7
    size=[len(p['F'])**.8*(1.6 if p['tag']=='cloth' else 1) for p in parts]; size=[0 if p['tag']=='hair' else x for p,x in zip(parts,size)]; k=target/sum(size); 
    for p,s in zip(parts,size): P.append(thin(p,max(24 if phone else 60,int(s*k))))
    b=0;L=[[] for _ in range(6)]
    for v,f,w,c,s,n in P: [L[i].append(x) for i,x in enumerate((v,f+b,w,c,s,n))]; b+=len(v)
    V,F,W,c,s,n=[np.concatenate(x) for x in L]; Q=B.to_pose(V,W); Mx=np.einsum('vb,bij->vij',W,B.M); nq=np.einsum('vij,vj->vi',Mx[:,:3,:3],n); nq/=np.linalg.norm(nq,axis=1,keepdims=True)+1e-9; nq[(nq**2).sum(1)<.5]=[0,1,0]
    if AO is None:
        R=RayMeshIntersector(trimesh.Trimesh(Q,F,process=False)); rng=np.random.default_rng(0); K_=64; u=rng.random((K_,2)); r=np.sqrt(u[:,0]); d=np.c_[r*np.cos(6.283*u[:,1]),r*np.sin(6.283*u[:,1]),np.sqrt(1-u[:,0])]; t=np.cross(nq,np.where(np.abs(nq[:,:1])>.8,[[0,1,0]],[[1,0,0]])); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; bt=np.cross(nq,t); hit=np.zeros(len(V)); near=np.zeros(len(V))
        for q in d:
            D=t*q[0]+bt*q[1]+nq*q[2]; O=Q+nq*.0022; loc,ir,_=R.intersects_location(O,D,multiple_hits=False); l=np.linalg.norm(loc-O[ir],axis=1); hit[ir]+=np.clip(1-l/.30,0,1)**.7; near[ir]+=l<.05
        ao=1-hit/K_; hid=near/K_; gl=s[:,3]>0; ao[gl]=1; k=hid<.985; keep=k[F].any(1)|gl[F].any(1); F=F[keep]
        E,_=edges(F); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr(); dg=np.maximum(np.asarray(A.sum(1)).ravel(),1)
        for _ in range(2): ao=np.where(gl,1,ao*.5+.5*(A@ao)/dg)
        ref=(V,ao)
    else: j=cKDTree(AO[0]).query(V)[1]; ao=AO[1][j]; ref=AO; dead=AO[2]; F=F[~(dead[j])[F].all(1)]
    u,i=np.unique(F,return_inverse=True); F=i.reshape(-1,3); V,W,c,s,n,ao=[x[u] for x in(V,W,c,s,n,ao)]
    o=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,o,1); w4/=w4.sum(1,keepdims=True); w8=np.floor(w4*255+.5).astype(int); w8[:,0]+=255-w8.sum(1)
    a=[np.c_[np.round(V*15000),np.zeros(len(V))].astype('<i2').tobytes(),np.c_[np.round(n*127),np.zeros(len(V))].astype('i1').tobytes(),np.c_[np.clip(c,0,255),np.clip(ao,0,1)*255].astype('u1').tobytes(),np.c_[s[:,:2]*255,s[:,2:]].astype('u1').tobytes(),o.astype('u1').tobytes(),np.clip(w8,0,255).astype('u1').tobytes()]
    big=len(V)>65535; head=struct.pack('<4I',0x52414547,len(V),F.size,4 if big else 2)+np.linalg.inv(B.R).transpose(0,2,1).astype('<f4').tobytes(); import os; os.makedirs('/home/claude/gear/src/art/ops',exist_ok=True); path=f"/home/claude/gear/src/art/ops/{op.name}{'_s' if phone else ''}.gz"; import gzip; open(path,'wb').write(gzip.compress(head+b''.join(a)+F.astype('<u4' if big else '<u2').tobytes(),9,mtime=0)); print(path.split('/')[-1],len(V),'verts',len(F),'tris',os.path.getsize(path)//1024,'KB'); 
    if AO is None: dead=np.ones(len(ref[0]),bool); dead[u]=False; return ref[0],ref[1],dead
def ship(op): r=bake(op,46000,False); bake(op,9500,True,r)
