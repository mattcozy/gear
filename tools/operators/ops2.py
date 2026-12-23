from vesper import *
def coat_skirt(op,col,length=.5,a0=24,flare=.21,top=.066,steps=460,L=.0145,vent=True):
    """the lower half of a long coat: hung from the belt line, open in front, dropped until it settles"""
    B=op.B; f=op.f; a=np.radians(np.linspace(a0,360-a0,int(.95/L)+1)); nr=int(length/L); R=B.R[2]; P=np.c_[-np.sin(a)*.17,np.full(len(a),top),-np.cos(a)*.13]; top3=P@R[:3,:3].T+R[:3,3]; T0,_=snap(f.smooth(.01),top3,.002); T0=B.loc('pelvis',T0); T0[:,1]=top; cen=np.array([0,0,.01]); rad=np.hypot(T0[:,0],T0[:,2]-.01); u=np.c_[T0[:,0],T0[:,2]-.01]/rad[:,None]
    V=[]
    for i in range(nr+1): t=i/nr; r=rad*(1+.0*t)+.02+flare*t; V.append(np.c_[u[:,0]*r,np.full(len(a),top-length*t),u[:,1]*r+.01])
    V=np.concatenate(V); q=np.arange((nr+1)*len(a)).reshape(nr+1,-1); F=np.r_[np.c_[q[:-1,:-1].ravel(),q[1:,:-1].ravel(),q[1:,1:].ravel()],np.c_[q[:-1,:-1].ravel(),q[1:,1:].ravel(),q[:-1,1:].ravel()]]; V=B.out('pelvis',V)
    n=normals(V,F); 
    if ((n*(V-B.out('pelvis',np.array([[0,0,0.]])))*[1,0,1]).sum(1)).mean()<0: F=F[:,::-1]
    W1=np.zeros((len(V),16)); W1[:,2]=1; X=B.to_pose(V,W1); first=np.arange(len(V))<len(a); rest=lambda e:np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1); Y=sim(X,F,rest,np.ones(len(V)),X,np.where(first,1.,0),DF(op),np.where(first,0,.017),steps=steps,iters=22,bend=.07,selfd=.008,damp=.985,fric=.3)
    t=np.repeat(np.arange(nr+1)/nr,len(a)); dq,i=cKDTree(B.q[B.used]).query(Y,k=8); w=1/(dq+.03)**2; Wb=np.einsum('pk,pkb->pb',w,B.W[B.used[i]]); Wb[:,[3,4,5,6,14,15,0]]=0; Wb[:,2]+=1e-6; Wb/=Wb.sum(1,keepdims=True); W=np.zeros_like(Wb); W[:,2]=1; k=sm(.05,.6,t)[:,None]*.72; W=W*(1-k)+Wb*k; h=(sm(.2,1,t)*.30)[:,None]; W=W*(1-h); W[:,13]+=h[:,0]; W=laplace(W,F,50,.6); W/=W.sum(1,keepdims=True); V=B.to_rest(Y,W); op.add(V,F,col,.9,0,2,W=W,tag='cloth'); hems(op,V,F,W,col,.0036); T('coat')
def collar(op,col,h=.085,r0=.074,r1=.098,open_=.55,y0=.475):
    B=op.B; a=np.linspace(open_,2*np.pi-open_,46); V=[]; m=9
    for i in range(m): t=i/(m-1); r=r0+(r1-r0)*t+.006*np.sin(t*3.1)+.002*np.sin(a*5+t*4); V.append(np.c_[np.sin(a)*r*1.08,y0+h*t-(.035*(1-np.cos(a)*-1)/2)*0-.03*np.clip(np.cos(a),0,1)+.006*np.sin(a*3),-np.cos(a)*r+.018])
    V=np.concatenate(V); q=np.arange(m*46).reshape(m,46); F=np.r_[np.c_[q[:-1,:-1].ravel(),q[1:,:-1].ravel(),q[1:,1:].ravel()],np.c_[q[:-1,:-1].ravel(),q[1:,1:].ravel(),q[:-1,1:].ravel()]]; V=B.out('chest',V); n=normals(V,F); c=B.out('chest',np.array([[0,.5,.018]]))
    if ((V-c)*n).sum(1).mean()<0: F=F[:,::-1]
    V,F=solid(V,F,.005,.003); W=B.weigh(V); W=np.zeros((len(V),16)); W[:,1]=1; op.add(V,F,col,.9,0,2,W=W,tag='gear')
def scarf(op,col,r=.105,h=.34,squash=.36,y=.46,steps=420,L=.011):
    """a long cloth pulled over the head and left to crumple round the neck"""
    B=op.B; na=int(2*np.pi*r/L); nr=int(h/L); a=np.arange(na)*2*np.pi/na; V=[]; FL=[]
    for i in range(nr+1): t=i/nr; rr_=r*(1+.42*(1-t)**1.5+.05*np.sin(a*2+t*5)); V.append(np.c_[np.sin(a)*rr_*1.05,y+h*squash*t-.045*np.cos(a)*(1-t)**1+.004*np.sin(a*3+t*9),-np.cos(a)*rr_+.012])
    V=np.concatenate(V); q=np.arange((nr+1)*na).reshape(nr+1,na); qn=np.roll(q,-1,1); F=np.r_[np.c_[q[:-1].ravel(),q[1:].ravel(),qn[1:].ravel()],np.c_[q[:-1].ravel(),qn[1:].ravel(),qn[:-1].ravel()]]; up=np.array([0,1,0.]); L0=V.copy(); V=B.out('chest',V); n=normals(V,F); 
    if ((V-B.out('chest',np.array([[0,y,.012]])))*n).sum(1).mean()<0: F=F[:,::-1]
    def rest(e): d=L0[e[:,0]]-L0[e[:,1]]; d=d*[1,1/squash,1]; return np.linalg.norm(d,axis=1)
    W=np.zeros((len(V),16)); W[:,1]=1; X=B.to_pose(V,W); Y=sim(X,F,rest,np.ones(len(V)),X,np.zeros(len(V)),DF(op),.007,steps=steps,iters=18,bend=.10,selfd=.0095,damp=.97,fric=.5); t=np.repeat(np.arange(nr+1)/nr,na); W=np.zeros((len(V),16)); W[:,1]=1-.35*sm(.5,1,t); W[:,0]=.35*sm(.5,1,t); V=B.to_rest(Y,W); op.add(V,F,col,.9,0,2,W=W,tag='cloth'); hems(op,V,F,W,col); T('scarf')
def face(op,skin,brow,stubble=.0,paint=.55,glow=None,lash=False,iris='#3b4a46'):
    """the real face: skin tones painted by position, wet eyes, tired sockets"""
    B=op.B; V,F,W=compact(B.v,B.F[(B.W[:,0]>.25)[B.F].all(1)],B.W); 
    for _ in range(1): n0=len(V); V2,F2=trimesh.remesh.subdivide(V,F); W=W[cKDTree(V).query(V2)[1]]*.5+.5*W[cKDTree(V).query(V2,k=2)[1][:,1]]; V,F=V2,F2
    V=laplace(V,F,1,.35); V,F,W=clip(V,F,B.loc('head',V)[:,1]+.135,W); L=B.loc('head',V); c=np.tile(rgb(skin),(len(V),1)); el,er=[(B.loc('head',np.array(B.J['eye.'+q][0])[None]))[0] for q in 'LR']; E=[el,er]
    mouth=B.loc('head',np.array(B.J['jaw'][1])[None])[0] if 'jaw' in B.J else np.array([0,-.075,-.1]); front=L[:,2]<-.03
    for e in E:
        s=np.sign(e[0]); x=(L[:,0]-e[0])*s; y=L[:,1]-e[1]; r=np.hypot(x/.021,(y+.001)/.0125); k=np.exp(-(r/1.0)**2.2)*front; c=c*(1-k[:,None]*paint)+rgb('#231512' if glow is None else '#2a0806')*(k[:,None]*paint)
        by=.0185+.004*np.clip(x/.02,-1,.5)-.010*np.clip((x-.012)/.02,0,1)**1.3; b=np.exp(-((y-by)/.0034)**2)*sm(-.017,-.010,x)*(1-sm(.018,.028,x))*front; c=c*(1-b[:,None]*.86)+rgb(brow)*(b[:,None]*.86)
    if stubble: k=stubble*sm(-.045,-.07,L[:,1])*front; c=c*(1-k[:,None])+rgb('#2b2623')*k[:,None]
    red=np.exp(-((L[:,1]+.02)/.03)**2)*front*.10; c=c*(1+red[:,None]*[1,.1,-.1]); op.add(V,F,c,.52,0,3,W=W,tag='skin')
    v0,g=B.v0,B.g
    for q,e in(('l',el),('r',er)):
        fs=tris(g[f'helper-{q}-eye']); u=np.unique(fs); vv,ff=compact(B.v,fs); vv,ff=trimesh.remesh.subdivide(vv,ff); L=B.loc('head',vv); cc=L.mean(0); fz=L[:,2].min(); d=np.hypot(L[:,0]-cc[0],L[:,1]-cc[1]); rad=(L[:,1].max()-L[:,1].min())/2; vv,ff=trimesh.remesh.subdivide(vv,ff); L=B.loc('head',vv); d=np.hypot(L[:,0]-cc[0],L[:,1]-cc[1]); fr=L[:,2]<cc[2]; ir=(d<rad*.50)&fr; pu=(d<rad*.20)&fr
        if glow: col=np.where(ir[:,None],rgb('#ff1408'),rgb('#5a0604')); col=np.where((pu)[:,None],rgb('#ff2a14'),col); p=op.add(vv,ff,col,.2,glow=2,bone='head',tag='lit')
        else: col=np.where(ir[:,None],rgb(iris),rgb('#a9a19a')); col=np.where(((d>rad*.42)&ir)[:,None],rgb(iris)*.45,col); col=np.where(pu[:,None],rgb('#050505'),col); op.add(vv,ff,col,.08,0,0,bone='head',tag='skin')
def eye_y(op): return op.B.loc('head',np.array(op.B.J['eye.L'][0])[None])[0]
def hair(op,col='#0c0b0d',n=170,length=.60,seg=18,part_x=.018,seed=4):
    """long hair: locks combed from a parting, dropped, and left to fall over the shoulders"""
    B=op.B; rng=np.random.default_rng(seed); V=B.v; hd=B.used[B.W[B.used,0]>.9]; L=B.loc('head',V[hd]); ey=eye_y(op)[1]
    # hairline: high on the forehead, down past the temples, to the nape
    def scalp(L): a=np.arctan2(np.abs(L[:,0]),-L[:,2]); line=ey+np.interp(a,[0,.45,.85,1.15,1.5,2.0,2.6,3.15],[.070,.066,.050,.018,-.012,-.040,-.070,-.080]); return L[:,1]-line
    f,raw=head_field(B); op.hf=f; part(op,f,lambda L,g:g-.0055,lambda L:scalp(L),col,n=5000,rough=.7,kind=4,tag='gear')
    Vm,Fm=iso(f); s=scalp(B.loc('head',Vm)); k=s[Fm].min(1)>.0; tri=trimesh.Trimesh(Vm,Fm[k],process=False); R0,_=trimesh.sample.sample_surface_even(tri,n*3,seed=seed); R0=R0[:n*2]; nm=len(R0)
    H=B.loc('head',R0); nrm=np.c_[H[:,0],H[:,1]*.9,H[:,2]]; nrm/=np.linalg.norm(nrm,axis=1,keepdims=True); side=np.where(H[:,0]>part_x,1.,-1.); d0=nrm*.55+np.c_[side*.75,np.full(nm,.10),np.full(nm,.35)]; d0/=np.linalg.norm(d0,axis=1,keepdims=True); ln=length*rng.uniform(.80,1.06,nm)*(1-.10*(H[:,2]<-.05)); st=ln/seg
    X=R0[:,None]+0; HP=np.stack([H+d0*0.006+ (nrm*.0+d0*1)*0]*1,1); P=np.zeros((nm,seg+1,3)); P[:,0]=H
    # comb: run along the skull first, then fall
    for i in range(seg):
        q=P[:,i]; nn=np.c_[q[:,0],np.clip(q[:,1],-.05,1)*.9,q[:,2]]; nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; g=np.array([0,-1,0.])+np.c_[side*.55,np.zeros(nm),np.full(nm,.42)]*np.exp(-i/3.0); t=g-nn*np.minimum((g*nn).sum(1,keepdims=True),0); t/=np.linalg.norm(t,axis=1,keepdims=True); P[:,i+1]=q+t*st[:,None]+nn*.0015
    W0=np.zeros((nm*(seg+1),16)); W0[:,0]=1; X=B.to_pose(B.out('head',P.reshape(-1,3)),W0).reshape(nm,seg+1,3); fld=DF(op); fine=sdf(skin(B.v,B.W,B.M),B.F,.004,lo=(B.M[0]@np.r_[B.R[0][:3,3],1])[:3]-.16,hi=(B.M[0]@np.r_[B.R[0][:3,3],1])[:3]+.16) ; Pv=X.copy(); root=X[:,0].copy(); second=X[:,1].copy(); Mh=B.M[0]@B.R[0]; Mi=np.linalg.inv(Mh); gap=(.009+.013*rng.random(nm))[:,None]*np.ones(seg+1); 
    for it in range(420):
        v=np.clip((X-Pv)*.95,-.006,.006); Pv=X.copy(); X=X+v; X[...,1]-=9.8/120**2
        # locks pull together a little, so it reads as hair and not as wires
        for r in range(9):
            X[:,0]=root; X[:,1]=second
            for i in range(1,seg): d=X[:,i+1]-X[:,i]; l=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; e=d*(1-st[:,None]/l); X[:,i+1]-=e*(.75 if i>1 else 1); X[:,i]+=e*.25*(i>1)
            for i in range(0,seg-1): d=X[:,i+2]-X[:,i]; l=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; m=np.minimum(l-1.86*st[:,None],0)/l; X[:,i+2]-=d*m*.4
            q=X.reshape(-1,3); dd,g=fld(q,True); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; q=q+g*np.clip(gap.ravel()-dd,0,.02)[:,None]; h=q@Mi[:3,:3].T+Mi[:3,3]
            # leave the face open, framed on both sides
            inface=(h[:,2]<-.02)&(h[:,1]<ey+.055)&(h[:,1]>-.17); lim=np.interp(h[:,1],[-.17,-.10,-.03,ey+.03,ey+.055],[.060,.064,.068,.066,.050]); sd=np.repeat(side,seg+1); k=inface&(h[:,0]*sd<lim); h[k,0]+=(sd[k]*lim[k]-h[k,0])*.5; k2=(h[:,2]<-.075)&(h[:,1]<ey+.05)&(h[:,1]>-.2); h[k2,2]+=(-.075-h[k2,2])*.4; q=h@Mh[:3,:3].T+Mh[:3,3]; X=q.reshape(X.shape)
    X[:,0]=root; T('hair fell')
    Xs=nd.gaussian_filter1d(X,1.0,axis=1,mode='nearest'); Xs[:,0]=root; X=Xs; q=X.reshape(-1,3); dd,g=fld(q,True); hc=(B.M[0]@np.r_[B.R[0][:3,3],1])[:3]; up=q-hc-[0,.0,0]; g=np.where((dd<.06)[:,None],g,up*[1,.2,1]); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; G=nd.gaussian_filter1d(g.reshape(X.shape),1.5,axis=1); t=np.gradient(X,axis=1); t/=np.linalg.norm(t,axis=2,keepdims=True)+1e-9; tw=rng.normal(0,.35,nm)[:,None]*np.ones(seg+1); S=np.cross(t,G); S/=np.linalg.norm(S,axis=2,keepdims=True)+1e-9; Nn=np.cross(S,t); S=S*np.cos(tw)[...,None]+Nn*np.sin(tw)[...,None]; Nn=np.cross(S,t); u=np.arange(seg+1)/seg; w=(rng.uniform(.007,.0135,nm)[:,None]*(np.interp(u,[0,.08,.5,.85,1],[.5,.9,1,.62,.06]))[None])[...,None]
    shade0=rng.uniform(.75,1.8,nm)
    def emit(sel,step,mult,detail):
        ii=np.r_[np.arange(0,seg,step),seg]; m=len(ii); x,s_,n_,ww=X[sel][:,ii],S[sel][:,ii],Nn[sel][:,ii],w[sel][:,ii]*mult; Vv=np.stack([x-s_*ww,x+n_*ww*.34,x+s_*ww],2); idx=np.arange(len(sel)*m*3).reshape(len(sel),m,3); a=idx[:,:-1,:-1].ravel(); b=idx[:,1:,:-1].ravel(); c=idx[:,1:,1:].ravel(); d=idx[:,:-1,1:].ravel(); F=np.r_[np.c_[a,b,c],np.c_[a,c,d]]; Vv=Vv.reshape(-1,3); nn=normals(Vv,F)
        if (nn*np.repeat(n_.reshape(-1,3),3,0)).sum(1).mean()<0: F=F[:,::-1]
        h=np.repeat(x.reshape(-1,3),3,0)@Mi[:3,:3].T+Mi[:3,3]; W=np.zeros((len(Vv),16)); k=sm(-.10,-.26,h[:,1]); W[:,0]=1-k; fr=h[:,2]<0; W[:,1]=k*np.where(fr,.85,.45); W[:,13]=k*np.where(fr,.15,.55); op.add(B.to_rest(Vv,W),F,rgb(col)*np.repeat(shade0[sel],m*3)[:,None]+[1,0,1],.7,0,4,W=W,tag='hair',detail=detail)
    emit(np.arange(nm),1,1,2); emit(np.arange(0,nm,3),4,1.9,0); T('hair')
def cargo(op,col):
    for q in 'LR':
        s=1 if q=='L' else -1; f=op.f.smooth(.01); bx=([s*.08,.27,0],.14); sh=lambda w,h,cy:lambda L:np.minimum(rr(np.arctan2(L[:,2]-.005,np.maximum(L[:,0]*s,1e-3))*.09,L[:,1]-cy,w,h,.012),L[:,0]*s); shell(op,f,.0005,'th'+q,sh(.13,.155,.275),.009,col,.9,0,2,n=1000,smooth=.001,bevel=.008,box=bx); shell(op,f,.007,'th'+q,sh(.136,.05,.215),.005,tuple(rgb(col)*.92),.9,0,2,n=500,smooth=.001,bevel=.004,box=bx)
def neckcover(op,col,lo=-.02,rough=.9,kind=2,off=.006,mask=None):
    """gaiter: snug over nose and mouth, bunched at the neck"""
    B=op.B; f=op.hf; ey=eye_y(op)[1]; part(op,f,lambda L,g:g-off-.0016*np.sin(L[:,1]*210+3*np.sin(L[:,0]*30))*sm(-.06,-.12,L[:,1])-.0008*np.sin(L[:,1]*120+L[:,0]*60),lambda L:np.minimum(ey-.022-L[:,1]+.10*np.maximum(-L[:,2]-.09,0)*2-.12*np.maximum(L[:,2]+.02,0),L[:,1]+.215),col,n=5000,rough=rough,kind=kind,W='auto',tag='cloth')
def lens(op,s,hard):
    f=op.hf; e=eye_y(op); m=op.on(f.smooth(.012),'head',[s*abs(e[0]),e[1],-.16],-.024,up=[0,1,0]); op.stick(rbox(.034,.024,.003,.0012,k=1),m,'#0a1a1d',rough=.06,metal=.6,bone='head',tag='gear'); lit(op,m,0,.006,.0022,.018,.0018,bone='head'); lit(op,m,-.006,-.004,.0022,.008,.0018,bone='head'); a=m[:3,3]+m[:3,0]*(-s if 1 else 1)*0; o=(op.at('head',[s*.06,e[1]+.004,-.10]))[:3,3]; q=[m[:3,3]+(o-m[:3,3])*0]; P=[m[:3,3]]
    pts=[]
    for x,z in((.036,-.14),(.055,-.115),(.072,-.075),(.083,-.03),(.088,.0)): p,n=snap(f,(op.at('head',[s*x,e[1]+.004,z]))[:3,3][None],.014); pts.append(p[0])
    V,F=tube(curve([m[:3,3]+(pts[0]-m[:3,3])*.55]+pts,16),.0028,7); op.add(V,F,hard,.4,.7,bone='head',tag='gear'); m2=op.on(f,'head',[s*.09,e[1]+.0,.0],-.012,up=[0,1,0]); op.stick(rbox(.045,.034,.014,.005,k=1),m2,hard,rough=.5,bone='head',tag='gear'); lit(op,m2,0,.008,.0076,.018,.0022,bone='head')

def bulwark():
    B=Body('male',1.0,.25,1.80); op=Op('bulwark',B); web,hard='#45463a','#1b1d1d'; pl=dict(col='#373c3b',rough=.8,metal=.08,kind=0); underlayer(op,'#343735','#393c39','#3a3129',straps=KN+TH); fv=carrier(op,web,hard)
    mags(op,fv,'chest',(-.075,0,.075),.195,-.2,web,hard); m=op.on(fv,'chest',[0,.335,-.2]); pouch(op,m,.13,.06,.024,web,'chest'); radio(op,fv,-.095,.31,hard); f2=B.f.smooth(.022)
    belt(op,'#2f3029',hard,col=web); kneepads(op,'#373c3b','#202222',kind=0,rough=.8,metal=.08); gloves(op,'#252727',plate='#4a4f4f',pk=0,pmetal=.08,prough=.8); [bracer(op,q,'#373c3b',hard,'#202222',kind=0,rough=.8,metal=.08) for q in 'LR']; markers(op)
    s=B.f.smooth(.02)
    for q in 'LR':
        sg=-1 if q=='R' else 1
        for y,h,o in((-.012,.13,.026),(.085,.085,.021)): shell(op,s,o,'ua'+q,lambda L,y=y,h=h:np.minimum(rr(np.arctan2(L[:,2],np.maximum(L[:,0]*sg,1e-3))*.08,L[:,1]-y,.185,h,.03),L[:,0]*sg+.004),.010,n=1500,smooth=.001,bevel=.006,box=([sg*.04,.04,0],.18),**pl)
        shell(op,s,.020,'th'+q,lambda L:np.minimum(rr(np.arctan2(L[:,0],np.maximum(-L[:,2],1e-3))*.09,L[:,1]-.335,.13,.11,.025),-L[:,2]),.009,n=1100,smooth=.001,bevel=.006,box=([0,.33,-.08],.13),**pl)
    # padded throat and nape
    collar(op,web,h=.075,r0=.098,r1=.112,open_=1.35,y0=.47)
    f,raw=head_field(B); op.hf=f; ey=eye_y(op)[1]; ex=abs(eye_y(op)[0]); part(op,f,lambda L,g:g-.0035,lambda L:.06-L[:,1],'#1f2121',rough=.92,kind=2,n=4500,W='auto',tag='cloth'); fs=f.smooth(.019); raw_=f.G.ravel()
    # one-piece face plate with two narrow slots, then a high-cut helmet over it
    sv=B.loc('head',iso(fs)[0]); sup=lambda n,lo_,hi_,dp:(n,(sv[(sv[:,1]>lo_)&(sv[:,1]<hi_)]@N(n)).max()+dp); ps=[sup(n,a,b,.0045) for n,a,b in(([.55,-.15,-1],-.13,.0),([-.55,-.15,-1],-.13,.0),([.5,.25,-1],0,.1),([-.5,.25,-1],0,.1),([.4,-1,-.7],-.14,.0),([-.4,-1,-.7],-.14,0),([1,0,-.45],-.1,.05),([-1,0,-.45],-.1,.05))]
    tip=sv[:,2].min(); rawL=B.loc('head',iso(f)[0]); tip=rawL[:,2].min()-.009
    def plate(L,g):
        el=(np.linalg.norm((L-[0,-.035,-.03])/[.083,.125,-.03-tip],axis=1)-1)*.08; G=smin(g-.012,el,.018)
        for n,c in ps: G=np.maximum(G,L@N(n)-c)
        return np.minimum(G,raw_-.0065)
    slot=lambda L:rr(np.abs(L[:,0])-ex-.002,L[:,1]-ey+.10*(np.abs(L[:,0])-ex)*-1,.050,.0155,.006)
    part(op,fs,plate,lambda L:np.minimum.reduce([L[:,1]+.128,.085-L[:,1],-.022-L[:,2],-slot(L)]),'#373c3b',thick=.0055,rough=.8,metal=.08,kind=0,n=4200,bevel=.003)
    part(op,fs,lambda L,g:g-.0055,lambda L:np.minimum.reduce([L[:,1]-ey+.02,ey+.02-L[:,1],-.03-L[:,2]]),'#050809',rough=.1,metal=.5,n=900)
    for s_ in(-1,1): P=[(op.at('head',[s_*x,ey+.001,-.16]))[:3,3] for x in np.linspace(ex-.012,ex+.014,5)]; V,F=ribbon(fs,P,.0028,.0006,.006,n=7); op.add(V,F,'#ffffff',.3,glow=1,bone='head',tag='lit')
    for x,y in((.045,-.095),(-.045,-.095),(.06,-.045),(-.06,-.045),(.035,.055),(-.035,.055)): m=op.on(fs,'head',[x,y,-.16],-.0125,up=[0,1,0]); m[:3,:3]=m[:3,:3]@np.array([[1,0,0],[0,0,-1],[0,1,0.]]); op.stick(cyl(.004,.003),m,'#7b8080',rough=.45,metal=.8,bone='head',tag='gear',detail=2)
    for i in range(4):
        for s_ in(-1,1): P=[(op.at('head',[s_*x,-.066-i*.009,-.16]))[:3,3] for x in(.010,.018,.027)]; V,F=ribbon(fs,P,.0038,.001,.0105,n=5); op.add(V,F,'#0a0b0b',.95,bone='head',tag='gear',detail=2)
    helmet(op,'#4c5049',web,hard); return op
def helmet(op,col,web,hard):
    fs=op.hf.smooth(.02); cut=lambda L:np.minimum(L[:,1]-np.interp(L[:,2],[-.13,-.09,-.03,.0,.05,.09],[.066,.062,.052,.050,-.012,-.035]),9+0*L[:,0]); part(op,fs,lambda L,g:g-.020,cut,col,thick=.007,rough=.8,metal=.05,n=4200,bevel=.003)
    fh=Field(fs.o,fs.h,fs.G-.027)
    for s in(-1,1): V,F=ribbon(fh,[(op.at('head',[s*.12,y,z]))[:3,3] for z,y in((-.055,.070),(-.01,.066),(.04,.060))],.016,.007,.0,n=14); op.add(V,F,hard,.55,bone='head',tag='gear')
    m=op.on(fh,'head',[0,.088,-.16],0,up=[0,1,0]); op.stick(rbox(.042,.034,.012,.004,k=1),m,hard,rough=.5,bone='head',tag='gear'); m=op.on(fh,'head',[0,.03,.2],-.002,up=[0,1,0]); op.stick(rbox(.07,.045,.022,.006,k=1),m,hard,rough=.6,bone='head',tag='gear'); lit(op,m,.022,.01,.0115,.008,.004,bone='head')
    for z0,w in((-.005,.03),(.045,.03)): V,F=ribbon(fh,[(op.at('head',[x,.10+.055*(1-abs(x)/.09),z0]))[:3,3] for x in np.linspace(-.075,.075,9)],w,.0016,.0003,n=16); op.add(V,F,tuple(rgb(col)*.8),.95,0,2,bone='head',tag='gear')
def static():
    B=Body('male',.15,-.1,1.79); op=Op('static',B); c0=1; web,hard,c='#48483c','#1a1c1d','#4b4a40'; underlayer(op,'#34373a',c,'#423528',vest=False,jl=1.2,straps=KN); kneepads(op,'#2f3234','#232526',kind=2,rough=.9,metal=0); coat_skirt(op,c,.50,a0=17); f=op.dressed()
    band(op,f,'pelvis',.05,.17,.13,.044,'#2b2a25',thick=.005,off=.003,buckle=0); gloves(op,'#2a2c2d'); bracer(op,'L','#3d4245',hard,'#1d1f20'); markers(op)
    # sling bag across the chest and the machine on his back
    d=op.f.smooth(.012); P=[[.13,.10,-.13],[.075,.24,-.17],[-.02,.38,-.16],[-.085,.485,-.08],[-.095,.51,.02],[-.05,.44,.13],[.04,.30,.17],[.12,.14,.13]]; V,F=ribbon(d,[(op.at('chest',p))[:3,3] for p in P],.042,.006,.002,n=40); op.add(V,F,'#2a2a26',.92,0,2,W=B.weigh(V),tag='gear'); m=op.on(d,'chest',[.045,.29,-.2],-.004,up=[.55,.83,0]); pouch(op,m,.07,.10,.03,web,'chest'); m=op.on(d,'chest',[-.03,.385,-.2],-.006,up=[.55,.83,0]); op.stick(rbox(.045,.07,.018,.004,k=1),m,hard,rough=.5,bone='chest',tag='gear'); lit(op,m,0,.018,.0092,.026,.006); lit(op,m,-.006,.004,.0092,.012,.004)
    m=op.on(d,'chest',[0,.27,.2],-.002,up=[0,1,0]); 
    M=m.copy(); M[:3,3]+=m[:3,2]*.045; op.stick(rbox(.25,.33,.095,.03,.006),M,'#33342d',rough=.92,kind=2,bone='chest',tag='gear'); M[:3,3]+=m[:3,2]*.052-m[:3,1]*.06; op.stick(rbox(.19,.14,.03,.012,.004),M,'#2c2d27',rough=.92,kind=2,bone='chest',tag='gear'); M=m.copy(); M[:3,3]+=m[:3,2]*.055+m[:3,1]*.17; op.stick(rbox(.17,.05,.07,.008,k=1),M,hard,rough=.5,bone='chest',tag='gear'); lit(op,M,-.05,.0,.036,.03,.006); lit(op,M,-.005,.0,.036,.012,.006)
    a=M[:3,3]+m[:3,0]*.065+m[:3,1]*.02; V,F=tube([a,a+m[:3,1]*.09,a+m[:3,1]*.24+m[:3,0]*.012],[.005,.0035,.0018],6); op.add(V,F,'#101112',.6,bone='chest',tag='gear')
    collar(op,c,h=.095,r0=.084,r1=.112,open_=.6,y0=.468)
    f,raw=head_field(B); op.hf=f; face(op,'#7d5c47','#120d0a',stubble=.4,paint=.35,iris='#4a3a28'); neckcover(op,'#292c2e'); ey=eye_y(op)[1]
    part(op,f,lambda L,g:g-.0045,lambda L:np.minimum(L[:,1]-np.interp(L[:,2],[-.1,-.03,.02,.06],[ey+.05,ey-.012,-.05,-.07]),.05-L[:,1]),'#120d0b',n=1500,rough=.9,kind=2)
    # cap
    fs=f.smooth(.012); cap='#26282a'; base=ey+.040; part(op,fs,lambda L,g:g-.0085-.006*sm(.03,.10,L[:,1]),lambda L:L[:,1]-base-.10*np.maximum(L[:,2],0)*-1*.35,cap,n=3000,thick=.003,rough=.92,kind=2)
    a=np.linspace(-1.02,1.02,30); rows=[]
    for t in np.linspace(0,1,9): q=[]; [q.append([np.sin(x)*(.079+.012*t),base+.004-.020*t-.030*t*(np.abs(x)/1.02)**2*1.0-.010*(1-np.cos(x)),-np.cos(x)*(.103+0*t)-.078*t*np.clip(np.cos(x*1.45),0,1)**.55]) for x in a]; rows.append(q)
    V=np.array(rows).reshape(-1,3); q=np.arange(9*30).reshape(9,30); F=np.r_[np.c_[q[:-1,:-1].ravel(),q[1:,:-1].ravel(),q[1:,1:].ravel()],np.c_[q[:-1,:-1].ravel(),q[1:,1:].ravel(),q[:-1,1:].ravel()]]; V=B.out('head',V); n=normals(V,F); F=F if n[:,1].mean()>0 else F[:,::-1]; V,F=solid(V,F,.0035,.002); op.add(V,F,cap,.92,0,2,bone='head',tag='gear')
    lens(op,-1,hard); return op
def undertow():
    B=Body('male',.75,-.05,1.79); op=Op('undertow',B); web,hard='#3c423f','#15191a'; wet=dict(rough=.76,kind=3); underlayer(op,'#262f32','#2a3437','#2b3031',loose=.42,jl=.42,straps=KN+TH,vest=True,**wet); f=op.f
    fv=carrier(op,web,hard,slim=True); belt(op,web,hard,col=web); kneepads(op,'#3c474b','#1a1e1f',kind=0,rough=.65,metal=.05); gloves(op,'#1d2224',plate='#38434a',pk=0); bracer(op,'L','#3c474b',hard,'#1a1e1f',kind=0); markers(op); m=op.on(fv,'chest',[-.07,.29,-.2]); pouch(op,m,.07,.075,.03,web,'chest'); m=op.on(fv,'chest',[.07,.29,-.2]); pouch(op,m,.07,.075,.03,web,'chest'); d=op.f.smooth(.015)
    # knife on the chest strap, twin cylinders on the back
    m=op.on(fv,'chest',[.005,.36,-.2],0); m2=m.copy(); op.stick(rbox(.030,.15,.012,.004,k=1),m2,hard,rough=.55,bone='chest',tag='gear'); m2=m.copy(); m2[:3,3]-=m[:3,1]*.115; 
    for s in(-1,1): c=(op.at('chest',[s*.058,.27,.0]))[:3,3]; p,n=snap(Field(B.f.o,B.f.h,B.f.smooth(.02).G),(op.at('chest',[s*.058,.27,.2]))[:3,3][None],.085); M=B.R[1].copy(); M[:3,3]=p[0]; op.stick(lathe([(0,-.155),(.03,-.155),(.046,-.14),(.048,-.12),(.048,.10),(.044,.125),(.030,.145),(.014,.152),(.014,.175),(0,.175)],24),M,'#59655f',rough=.55,metal=.35,bone='chest',tag='gear'); [op.stick(lathe([(.0475,y-.012),(.0505,y-.012),(.0505,y+.012),(.0475,y+.012)],24),M,hard,rough=.8,kind=2,bone='chest',tag='gear') for y in(-.08,.05)]
    M=op.at('chest',[0,.44,.0]); p,n=snap(B.f.smooth(.02),(op.at('chest',[0,.44,.2]))[:3,3][None],.07); M[:3,3]=p[0]; op.stick(rbox(.17,.035,.04,.008,k=1),M,hard,rough=.5,metal=.3,bone='chest',tag='gear'); valve=p[0]
    f,raw=head_field(B); op.hf=f; face(op,'#9a7560','#2a1d15',stubble=.25,paint=.6,iris='#5b7a80'); ey=eye_y(op)[1]
    neo='#1c2224'; hole=lambda L:np.maximum((np.hypot(L[:,0]/.070,(L[:,1]-ey+.01)/.046)-1)*.05,L[:,2]+.03); part(op,f,lambda L,g:g-.0058,lambda L:np.minimum(hole(L),L[:,1]+.215),neo,n=6500,rough=.76,kind=3,W='auto',tag='cloth')
    fs=f.smooth(.010); part(op,fs,lambda L,g:np.minimum(g-.014-.016*np.exp(-(L[:,0]/.040)**2-((L[:,1]+.062)/.034)**2)*(L[:,2]<0),f.G.ravel()-.0065),lambda L:np.minimum.reduce([rr(L[:,0],L[:,1]+.066,.115-.45*np.maximum(L[:,1]+.055,0),.098,.03),-.02-L[:,2]]),hard,thick=.004,rough=.6,n=2600)
    vb=(M:=op.at('head',[0,0,0]))
    for s in(-1,1):
        m=op.on(fs,'head',[s*.047,-.072,-.14],-.022,up=[0,1,0]); mm=m.copy(); mm[:3,:3]=m[:3,:3]@np.array([[1,0,0],[0,0,-1],[0,1,0.]]); op.stick(cyl(.021,.022,20),mm,'#39454a',rough=.55,bone='head',tag='gear'); e=mm.copy(); e[:3,3]+=m[:3,2]*.0125; op.stick(cyl(.0165,.004,18),e,'#0e1112',rough=.8,bone='head',tag='gear')
        pts=[m[:3,3]+m[:3,2]*.004,(op.at('head',[s*.098,-.085,-.075]))[:3,3],(op.at('head',[s*.112,-.13,.01]))[:3,3],(op.at('chest',[s*.105,.545,.085]))[:3,3],valve+np.array([-s*0,0,0])+op.B.R[1][:3,0]*s*.07]; c=curve(pts,46); r=.0098+.0014*np.sin(np.arange(46)*np.pi); r=np.where(np.arange(46)%2==0,.0108,.0088); V,F=tube(c,r,10); W=np.zeros((len(V),16)); k=sm(.0,.7,np.r_[np.repeat(np.arange(46)/45,10),0,1]); W[:,0]=1-k; W[:,1]=k; op.add(V,F,'#101314',.7,W=W,tag='gear')
    # goggles pushed up
    part(op,fs,lambda L,g:g-.011-.013*np.clip(1-(np.abs(L[:,0])/.078)**4,0,1),lambda L:np.minimum(rr(L[:,0],L[:,1]-ey-.072,.155,.050,.02),-.0-L[:,2]),hard,thick=.004,rough=.6,n=1800); part(op,fs,lambda L,g:g-.0180-.013*np.clip(1-(np.abs(L[:,0])/.078)**4,0,1),lambda L:np.minimum(rr(L[:,0],L[:,1]-ey-.072,.134,.034,.014),-.0-L[:,2]),'#0b1a1f',rough=.07,metal=.6,n=900)
    V,F=ribbon(fs,[(op.at('head',[np.sin(a)*.14,ey+.072-.03*(1+np.cos(a-np.pi))*.5,-np.cos(a)*.16]))[:3,3] for a in np.linspace(1.0,2*np.pi-1.0,14)],.026,.003,.0075,n=40); op.add(V,F,hard,.85,0,2,bone='head',tag='gear'); return op
def cinder():
    B=Body('male',.5,.05,1.78); op=Op('cinder',B); web,hard,c='#4d463b','#1c1a19','#453b34'; underlayer(op,'#35312d',c,'#3b2f27',vest=False,jl=1.15,straps=KN); coat_skirt(op,c,.47,a0=17); f=op.dressed()
    band(op,f,'pelvis',.05,.17,.13,.05,'#2c2620',thick=.006,off=.003,buckle=0); kneepads(op,'#57483d','#211d1b',kind=3,rough=.72,metal=0); gloves(op,'#2b2521',plate='#4d4037',pk=3,pmetal=0,prough=.7); bracer(op,'L','#57483d',hard,'#211d1b',kind=3,rough=.7,metal=0); markers(op); d=op.f.smooth(.012)
    for s in(-1,1):
        P=[[s*.10,.07,-.14],[s*.095,.25,-.17],[s*.095,.42,-.13],[s*.095,.505,-.02],[s*.085,.46,.10],[s*.05,.30,.17],[-s*.02,.10,.15]]; V,F=ribbon(d,[(op.at('chest',p))[:3,3] for p in P],.036,.006,.002,n=36); op.add(V,F,'#29231e',.85,0,3,W=B.weigh(V),tag='gear')
    P=[(op.at('chest',[np.sin(a)*.19,.215,-np.cos(a)*.16]))[:3,3] for a in np.linspace(0,2*np.pi,40)]; V,F=ribbon(d,P,.05,.006,.003,n=48); op.add(V,F,web,.92,0,2,bone='chest',tag='gear')
    for i,x in enumerate((-.105,-.063,-.021,.021,.063,.105)):
        m=op.on(d,'chest',[x,.225,-.2],-.024,up=[0,1,0]); mm=m; op.stick(lathe([(0,-.045),(.0145,-.045),(.016,-.04),(.016,.034),(.013,.040),(.006,.043),(.006,.052),(0,.052)],14),B_up(m),'#43392f' if i%2 else '#393d36',rough=.6,metal=.25,bone='chest',tag='gear'); lit(op,m,0,.02,.0165,.009,.003)
    m=op.on(d,'chest',[0,.29,.2],-.002,up=[0,1,0]); M=m.copy(); M[:3,3]+=m[:3,2]*.05; op.stick(rbox(.23,.27,.10,.03,.006),M,web,rough=.92,kind=2,bone='chest',tag='gear'); R_=M.copy(); R_[:3,3]-=m[:3,1]*.17-m[:3,2]*.0; R_[:3,:3]=M[:3,:3]@np.array([[0,1,0],[-1,0,0],[0,0,1.]]); op.stick(lathe([(0,-.15),(.036,-.15),(.042,-.14),(.042,.14),(.036,.15),(0,.15)],20),R_,'#3a3a33',rough=.9,kind=2,bone='chest',tag='gear')
    f,raw=head_field(B); op.hf=f; ey=eye_y(op)[1]; part(op,f,lambda L,g:g-.0035,None,'#211e1c',rough=.92,kind=2,n=4000,W='auto',tag='cloth'); fs=f.smooth(.011)
    part(op,fs,lambda L,g:np.minimum(g-.011-.010*np.exp(-(L[:,0]/.032)**2-((L[:,1]+.066)/.034)**2)*(L[:,2]<0),f.G.ravel()-.0062),lambda L:np.minimum.reduce([rr(L[:,0],L[:,1]-ey+.036,.166-.5*np.maximum(-L[:,1]-.05,0),.185,.06),-.018-L[:,2]]),'#24211f',thick=.004,rough=.72,n=3200)
    gl=lambda w,h,r:lambda L:np.minimum(rr(L[:,0],L[:,1]-ey-.004-.012*np.abs(L[:,0])/.07,w,h,r),-.02-L[:,2]); part(op,fs,lambda L,g:g-.016,gl(.150,.062,.026),'#2e2a28',thick=.0035,rough=.6,n=1500); part(op,fs,lambda L,g:g-.0198,gl(.134,.047,.02),'#0d0907',rough=.07,metal=.6,n=1000)
    for x0,x1,y in((-.052,-.026,.012),(-.052,-.040,.006),(.030,.052,.011),(.040,.052,-.004)): V,F=ribbon(fs,[(op.at('head',[x,ey+y,-.16]))[:3,3] for x in np.linspace(x0,x1,5)],.0024,.0006,.0202,n=7); op.add(V,F,'#ffffff',.3,glow=1,bone='head',tag='lit')
    for s,r,l in((1,.030,.040),(-1,.016,.014)): m=op.on(fs,'head',[s*.043,-.070,-.15],-.020-l*.45,up=[0,1,0]); mm=m.copy(); mm[:3,:3]=m[:3,:3]@np.array([[1,0,0],[0,0,-1],[0,1,0.]]); op.stick(cyl(r,l,26),mm,'#2d2925',rough=.75,bone='head',tag='gear'); e=mm.copy(); e[:3,3]+=m[:3,2]*l*.52; op.stick(cyl(r*.86,.004,24),e,'#6b5b4c',rough=.6,metal=.35,bone='head',tag='gear'); [op.stick(lathe([(r*.98,y-.002),(r*1.05,y-.001),(r*1.05,y+.001),(r*.98,y+.002)],24),mm,'#1b1816',rough=.8,bone='head',tag='gear',detail=2) for y in np.arange(-l*.35,l*.4,.007)]
    soft_hood(op,'#3f3530'); return op
def B_up(m): return m.copy()
def wren():
    B=Body('female',.25,-.12,1.72); op=Op('wren',B); web,hard,c='#3b3e42','#191c1f','#33373c'; underlayer(op,'#2b2f34',c,'#2e3035',vest=True,jl=.75,loose=.72,straps=TH,jk=dict(sleeves='R')); f=op.f
    fv=carrier(op,web,hard,slim=True); m=op.on(fv,'chest',[-.06,.31,-.2]); pouch(op,m,.065,.07,.026,web,'chest'); m=op.on(fv,'chest',[.055,.315,-.2],0); op.stick(rbox(.05,.075,.014,.004,k=1),m,hard,rough=.5,bone='chest',tag='gear'); lit(op,m,0,.02,.0072,.03,.006); lit(op,m,-.008,.006,.0072,.014,.004); belt(op,'#2a2c2f',hard,col=web); gloves(op,'#23262a',hands='R',plate='#3f464d'); bracer(op,'R','#40474e',hard,'#1d2023'); band(op,f,'uaR',.16,.06,.06,.032,'#17191a',off=.004); V,F=ribbon(f,ring_path(B.R[BI['uaR']],.06,.06,.16),.0095,.0012,.0073,n=46); op.add(V,F,'#ffffff',.4,glow=1,bone='uaR',tag='lit')
    # the rebuilt arm: a dark sleeve of cable muscle under machined shells
    am=(B.W[:,[3,5,14]].sum(1)>.5); V,F,W=compact(B.v,B.F[am[B.F].all(1)],B.W); V,F=biggest(V,F); V2,F2=trimesh.remesh.subdivide(V,F); W=B.weigh(V2); V2=laplace(V2,F2,3,.4); lo_=np.concatenate([B.loc('uaL',V2)[:,1]]); y=B.loc('faL',V2); rib=np.where(W[:,5]>.5,np.sin(y[:,1]*420),np.sin(B.loc('uaL',V2)[:,1]*420)); V2=V2+normals(V2,F2)*(.0018+.0009*rib*(W[:,14]<.3))[:,None]; op.add(V2,F2,'#1d2023',.45,.55,0,W=W,tag='glove'); s=B.f.smooth(.012); st=dict(rough=.42,metal=.55,kind=0)
    ang=lambda L,a:np.arctan2(L[:,0]*np.cos(a)-L[:,2]*-np.sin(a),-L[:,2]*np.cos(a)+L[:,0]*np.sin(a))
    for b,y0,h,w,a,o,cc in(('uaL',.03,.15,.17,1.4,.013,'#59626a'),('uaL',.175,.09,.10,.9,.009,'#454d54'),('uaL',.12,.17,.07,-1.6,.007,'#3c4349'),('faL',.09,.13,.13,1.5,.009,'#59626a'),('faL',.20,.09,.10,1.2,.008,'#454d54'),('faL',.13,.17,.06,-1.5,.006,'#3c4349')): shell(op,s,o,b,lambda L,y0=y0,h=h,w=w,a=a:np.minimum(rr(((np.arctan2(L[:,0],-L[:,2])-a+np.pi)%(2*np.pi)-np.pi)*.055,L[:,1]-y0,w,h,.016),.10-np.hypot(L[:,0],L[:,2])),.005,cc,n=1200,smooth=.001,bevel=.003,box=([0,y0,0],.17),**st)
    band(op,B.f.smooth(.006),'uaL',.225,.05,.05,.012,'#17191a',off=.006,kind=0); V,F=ribbon(B.f.smooth(.006),ring_path(B.R[3],.05,.05,.225),.0085,.0012,.0095,n=40); op.add(V,F,'#ffffff',.4,glow=1,bone='uaL',tag='lit')
    M=op.at('faL',[0,0,0]); q=M.copy(); q[:3,:3]=M[:3,:3]@np.array([[0,1,0],[-1,0,0],[0,0,1.]]); op.stick(cyl(.034,.092,26),q,'#4b535a',rough=.4,metal=.6,bone='faL',tag='gear'); op.stick(cyl(.022,.100,22),q,'#20242a',rough=.5,metal=.6,bone='faL',tag='gear')
    for a,r in((2.4,.047),(-2.3,.047)): P=[(op.at('uaL',[np.sin(a)*r,y,-np.cos(a)*r]))[:3,3] for y in(.02,.08,.14,.2,.25)]; V,F=tube(curve(P,18),.0055,8); op.add(V,F,'#101214',.55,.2,W=B.weigh(V),tag='gear')
    P=[(op.at('faL',[x,y,z]))[:3,3] for x,y,z in((.0,.03,-.052),(.004,.09,-.056),(.0,.16,-.046),(0,.215,-.038))]; V,F=tube(curve(P,18),.005,8); op.add(V,F,'#101214',.55,.2,bone='faL',tag='gear'); m=op.on(s,'faL',[.05,.10,-.0],-.0155); lit(op,m,0,0,0,.004,.06,bone='faL')
    # leg braces, hinged at the knee
    for q in 'LR':
        s_=1 if q=='L' else -1
        for b,y,l,r in(('th'+q,.29,.27,.098),('sh'+q,.15,.25,.074)):
            pts=[]
            for t in np.linspace(-.5,.5,9): p,n=snap(op.f.smooth(.02),(op.at(b,[s_*r,y+t*l,0]))[:3,3][None],.011); pts.append(p[0])
            V,F=tube(curve(pts,14),.0105,10,flat=.5); op.add(V,F,'#4a5259',.42,.6,bone=b,tag='gear'); band(op,op.f,b,y+(.06 if b[0]=='s' else .05),.09,.1,.024,'#1c1f22',off=.003)
        kn=op.at('sh'+q,[0,0,0]); p,n=snap(op.f.smooth(.02),(op.at('sh'+q,[s_*.08,0,0]))[:3,3][None],.013); m=kn.copy(); m[:3,3]=p[0]; m[:3,:3]=kn[:3,:3]@np.array([[0,1,0],[-1,0,0],[0,0,1.]]); op.stick(cyl(.030,.018,26),m,'#59626a',rough=.4,metal=.6,bone='sh'+q,tag='gear'); op.stick(cyl(.016,.024,20),m,'#1b1e21',rough=.5,metal=.5,bone='sh'+q,tag='gear')
    f,raw=head_field(B); op.hf=f; face(op,'#a98672','#0f0b0c',paint=.72,glow='red'); neckcover(op,'#1d2023'); fs=f.smooth(.009); ey=eye_y(op)[1]; sv=B.loc('head',iso(fs)[0]); sup=lambda n,lo_,hi_,dp:(n,(sv[(sv[:,1]>lo_)&(sv[:,1]<hi_)]@N(n)).max()+dp); ps=[sup(n,-.12,-.01,.0035) for n in([.6,-.25,-1],[-.6,-.25,-1],[.45,-1,-.6],[-.45,-1,-.6],[1,-.1,-.5],[-1,-.1,-.5])]
    def plate(L,g):
        G=g-.011
        for n,c_ in ps: G=np.maximum(G,L@N(n)-c_)
        return np.minimum(G,f.G.ravel()-.0085)
    part(op,fs,plate,lambda L:np.minimum.reduce([ey-.032-L[:,1]+.35*np.maximum(-L[:,2]-.085,0)-.05*np.abs(L[:,0]),L[:,1]+.112,-.012-L[:,2]-.35*np.maximum(-L[:,1]-.05,0)]),'#3c434a',thick=.0035,rough=.68,metal=.06,kind=1,n=2600,bevel=.0025)
    for s_ in(-1,1):
        for i in range(3): V,F=ribbon(fs,[(op.at('head',[s_*x,-.064-i*.010+.12*(x-.03),-.16]))[:3,3] for x in(.020,.030,.040)],.0038,.001,.0118,n=5); op.add(V,F,'#0a0b0c',.9,bone='head',tag='gear',detail=2)
    hair(op); return op
ALL=dict(vesper=vesper,bulwark=bulwark,static=static,undertow=undertow,cinder=cinder,wren=wren)
if __name__=='__main__':
    from pack import ship; import traceback
    for n in sys.argv[1:]:
        try: op=ALL[n](); ship(op); photo(op,f'/home/claude/bake/p_{n}.jpg'); photo(op,f'/home/claude/bake/h_{n}.jpg',views=((15,3),(-60,5)),centre=(0,1.45,0),span=.75)
        except Exception: print('FAILED',n); traceback.print_exc()
