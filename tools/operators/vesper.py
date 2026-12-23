from ops1 import *
def soft_hood(op,col,over=.034,peak=.03,low=.25,front=.05,**k):
    """a hood and cowl cut in one piece around the head and shoulders"""
    B=op.B; o=B.R[0]; f=op.f.smooth(.012); P=f.points(); L=B.loc('head',P); hd=(np.linalg.norm((L-[0,.012,-.005])/[.112,.16,.155],axis=1)-1)*.13; hd=np.minimum(hd,(np.linalg.norm((L-[0,.055,.02])/[.10,.135,.15],axis=1)-1)*.12); g=smin(f.G.ravel()-.016,hd,.05); g=np.where(L[:,1]>-.10,np.minimum(hd,g),g)
    V,F=iso(f,g.reshape(f.G.shape)); L=B.loc('head',V); C=B.loc('chest',V); r=np.hypot(C[:,0]*.92,C[:,2]-.01)
    V,F=clip(V,F,np.minimum(low-r-.05*np.maximum(-C[:,2],0)/.1,C[:,1]-.30)); L=B.loc('head',V); face_=np.hypot(L[:,0]/.078,(L[:,1]+.008)/.128)-1; V,F=clip(V,F,np.maximum(face_*.1,L[:,2]+.05)); V,F=biggest(V,F); V,F=remesh(V,F,.0105); L=B.loc('head',V); C=B.loc('chest',V)
    W=B.weigh(V); hw=sm(-.20,-.05,L[:,1]); W[:,:]*=(1-hw)[:,None]; W[:,0]+=hw; W=laplace(V*0+0,F,0) if 0 else laplace(W,F,20,.6); W/=W.sum(1,keepdims=True); X=B.to_pose(V,W); y=C[:,1]
    st=.16*sm(.62,.50,y); up=N(B.R[1][:3,1])
    def rest(e): d=V[e[:,1]]-V[e[:,0]]; p=(d@up)[:,None]; return np.linalg.norm(d+up*p*st[e].mean(1)[:,None],axis=1)
    rim=np.hypot(L[:,0]/.078,(L[:,1]+.008)/.128)<1.10; rim&=L[:,2]<-.02; pw=np.where(rim&(L[:,1]>.0),1.,0.); d=DF(op); Y=sim(X,F,rest,np.ones(len(V)),X,pw,d,.011,steps=260,iters=14,bend=.12,selfd=.006); V=B.to_rest(Y,W); op.add(V,F,col,.9,0,2,W=W,tag='cloth'); hems(op,V,F,W,col); T('hood'); return V,F,W
def hems(op,V,F,W,col,r=.0032,minlen=.15):
    """rolled edge along every free border of a cloth"""
    E,c=edges(F); nx={}
    for a,b in E[c==1]: nx.setdefault(a,[]).append(b); nx.setdefault(b,[]).append(a)
    seen=set()
    for a in list(nx):
        if a in seen: continue
        L=[a]; seen.add(a)
        while True:
            q=[b for b in nx[L[-1]] if b not in seen]
            if not q: break
            L.append(q[0]); seen.add(q[0])
        P=V[L]; 
        if np.linalg.norm(np.diff(P,axis=0),axis=1).sum()<minlen: continue
        P=nd.uniform_filter1d(P,3,axis=0,mode='nearest'); v,t=tube(P,r,6); w=W[cKDTree(V).query(v)[1]]; op.add(v,t,tuple(rgb(col)*.86),.9,0,2,W=w,tag='hem')
def DF(op):
    """the posed body with everything worn so far, for draping the next layer on"""
    B=op.B; f=B.qf; pts=f.points(); g=f.G.ravel().copy(); idx=np.where(g<.10)[0]; V=[];N_=[]
    for p in op.P:
        if p['tag'] in('cloth','gear') : v,ff=p['V'],p['F']; q=B.to_pose(v,p['W']); V.append(q); N_.append(normals(q,ff))
    V=np.concatenate(V);N_=np.concatenate(N_); d,i=cKDTree(V).query(pts[idx],k=3,distance_upper_bound=.06); ok=np.isfinite(d[:,0]); i=np.minimum(i,len(V)-1); q=((pts[idx][:,None]-V[i])*N_[i]).sum(2); q=np.where(np.isfinite(d),q,9).min(1); e=g[idx]; e[ok]=np.minimum(e[ok],np.maximum(q[ok],-.02)); g[idx]=e; return Field(f.o,f.h,nd.gaussian_filter(g.reshape(f.G.shape),1.2))
def drape(op,col,a0,a1,rin,rout,top=.50,rows=None,wind=None,steps=520,hem=None,tilt=.5,tone=None,sway=True,stiff=.05,L=.013):
    """a cloak: cut flat, laid round the neck, and dropped. Angles in degrees from the front, round by the left side"""
    B=op.B; R0=rin; nr=int((rout-rin)/L); na=int(np.radians(a1-a0)*(rin+rout)*.5/L); r=np.linspace(0,1,nr+1); a=np.radians(np.linspace(a0,a1,na+1)); A,Rr=np.meshgrid(a,r); out=np.array([rout if hem is None else rin+(rout-rin)*hem(np.degrees(x)) for x in a]); D=rin+(out[None]-rin)*Rr; FL=np.stack([-np.sin(A)*D,-np.cos(A)*D],-1)
    q=np.arange((nr+1)*(na+1)).reshape(nr+1,na+1); F=np.r_[np.c_[q[:-1,:-1].ravel(),q[1:,:-1].ravel(),q[1:,1:].ravel()],np.c_[q[:-1,:-1].ravel(),q[1:,1:].ravel(),q[:-1,1:].ravel()]]; d=D.ravel(); a_=A.ravel(); M=B.M[1]; c=B.out('chest',np.array([[0,top,.005]]))
    V=np.c_[-np.sin(a_)*d*.98,top-np.maximum(d-rin,0)*tilt+.0*d,-np.cos(a_)*d*.95+.005]; V=B.out('chest',V); W1=np.zeros((len(V),16)); W1[:,1]=1; X=B.to_pose(V,W1); fl=np.stack([-np.sin(a_)*d,-np.cos(a_)*d],1); inner=Rr.ravel()<1e-6
    rest=lambda e:np.linalg.norm(fl[e[:,0]]-fl[e[:,1]],axis=1); n=normals(X,F); 
    if (n[:,1].mean()<0): F=F[:,::-1]
    Y=sim(X,F,rest,np.ones(len(V)),X,np.where(inner,1.,0),DF(op),.008,steps=steps,iters=22,bend=stiff,selfd=.008,wind=wind,damp=.985,fric=.35)
    # weights: whatever it rests on, and the cloak bone where it hangs free
    dq,i=cKDTree(B.q[B.used]).query(Y,k=6); w=1/(dq+.02)**2; W=np.einsum('pk,pkb->pb',w,B.W[B.used[i]]); W/=W.sum(1,keepdims=True); ls=[BI[x] for x in('thL','thR','shL','shR','ftL','ftR','pelvis','faL','faR','haL','haR')]; W[:,13]+=W[:,ls].sum(1); W[:,ls]=0; hang=sm(.03,.14,dq[:,0])*sm(.1,.4,Rr.ravel()); W*=(1-hang)[:,None]; W[:,13]+=hang; W=laplace(W,F,60,.6); W/=W.sum(1,keepdims=True)
    V=B.to_rest(Y,W); op.add(V,F,col,.9,0,2,W=W,tag='cloth'); hems(op,V,F,W,col); T('cloak'); return V,F,W
def vesper():
    B=Body('male',.6,0,1.78); op=Op('vesper',B); underlayer(op,'#2a2d2f','#2f3234','#3a3029',straps=KN+TH); web,hard='#3c3b31','#191b1c'
    fv=carrier(op,web,hard); mags(op,fv,'chest',(-.072,0,.072),.205,-.2,web,hard); m=op.on(fv,'chest',[-.062,.335,-.2]); pouch(op,m,.085,.055,.022,web,'chest'); radio(op,fv,.098,.315,hard); m=op.on(fv,'chest',[-.005,.36,-.2],0); op.stick(rbox(.05,.03,.012,.003,k=1),m,hard,rough=.5,bone='chest',tag='gear'); lit(op,m,0,0,.0062,.03,.008)
    belt(op,'#2b2b25',hard,col=web); kneepads(op,'#3b3f42','#1d1f20'); [bracer(op,q,'#3b3f42',hard,'#1d1f20') for q in 'LR']; gloves(op,'#1f2122',plate='#34383b'); markers(op); T('kit')
    # right shoulder armour, two lames
    s=op.B.f.smooth(.02)
    for y,h,o in((-.012,.125,.024),(.082,.075,.020)): shell(op,s,o,'uaR',lambda L,y=y,h=h:np.minimum(rr(np.arctan2(L[:,2],np.maximum(-L[:,0],1e-3))*.075,L[:,1]-y,.165,h,.035),-L[:,0]+.004),.006,'#3d4144',.7,.05,1,n=1500,smooth=.001,bevel=.005,box=([-.04,.04,0],.17))
    mask_v(op); soft_hood(op,'#35322f'); drape(op,'#35322f',-30,222,.10,.64,top=.525,hem=lambda d:np.interp(d,[-30,0,40,90,150,200,222],[.26,.36,.62,.86,1,.8,.5])); return op
def mask_v(op):
    B=op.B; f,raw=head_field(B); op.hf=f
    bal=part(op,f,lambda L,g:g-.0035,None,'#17191a',rough=.9,kind=2,n=5000,W='auto',tag='cloth')
    tip=B.loc('head',iso(f)[0])[:,2].min()-.008; el=lambda L:(np.linalg.norm((L-[0,-.035,-.03])/[.080,.118,-.03-tip],axis=1)-1)*.08
    def cut(ps): # flat facets sliced off a rounded shell
        def fn(L,g,off=.0095):
            G=smin(g-off,el(L),.018)
            for n,c in ps: n=np.array(n,float); n/=np.linalg.norm(n); G=np.maximum(G,L@n-c)
            return np.minimum(G,f.G.ravel()-.0062)
        return fn
    fs=f.smooth(.011); sv=[p for p in [B.loc('head',iso(fs)[0])]][0]; sup=lambda ns,lo_,hi_,dp:[(n,(sv[(sv[:,1]>lo_)&(sv[:,1]<hi_)]@N(n)).max()+dp) for n in ns]
    jaw=[([.62,-.28,-1],.1195),([-.62,-.28,-1],.1195),([1,-.1,-.5],.092),([-1,-.1,-.5],.092),([.45,-1,-.6],.122),([-.45,-1,-.6],.122),([0,-.25,-1],.1275)]
    jaw=sup([n for n,c in jaw],-.12,-.0,.0045); keep=lambda L:np.minimum.reduce([-.012-L[:,1]+0*L[:,2]+.10*np.abs(L[:,0]),L[:,1]+.122+.0*L[:,0],.012-L[:,2]-(-L[:,1]-.02)*.15])
    part(op,fs,cut(jaw),keep,'#3a3e41',thick=.004,rough=.66,metal=.06,kind=1,n=2600,bevel=.003)
    brow=[([.5,.42,-1],.1255),([-.5,.42,-1],.1255),([0,.9,-1],.132),([1,.35,-.45],.091),([-1,.35,-.45],.091)]
    brow=sup([n for n,c in brow],.03,.11,.0045); part(op,fs,cut(brow),lambda L:np.minimum.reduce([L[:,1]-.034-.18*np.abs(L[:,0]),.105-L[:,1],.002-L[:,2]]),'#3a3e41',thick=.004,rough=.66,metal=.06,kind=1,n=1800,bevel=.003)
    part(op,fs,lambda L,g:smin(g-.0115,el(L)+.0005,.014),lambda L:np.minimum.reduce([L[:,1]+.03,.055-L[:,1],-.012-L[:,2]]),'#060b0d',rough=.08,metal=.55,n=1600)
    pp=fs.points(); vz=Field(fs.o,fs.h,smin(fs.G.ravel()-.0115,el(B.loc('head',pp))+.0005,.014).reshape(fs.G.shape))
    for y,x0,x1,h in((.017,-.058,-.026,.0022),(.011,-.058,-.040,.0018),(.017,.024,.060,.0022),(.004,.044,.060,.0018),(-.002,-.055,-.047,.0018),(.023,.05,.060,.0018)):
        P=[(op.at('head',[x,y,-.16]))[:3,3] for x in np.linspace(x0,x1,5)]; V,F=ribbon(vz,P,h,.0008,.0022,n=7); op.add(V,F,'#ffffff',.3,glow=1,bone='head',tag='lit')
    for s in(-1,1): # cheek filters and bolts
        for i in range(3): P=[(op.at('head',[s*x,-.062-i*.011+.1*(x-.03),-.16]))[:3,3] for x in(.022,.034,.046)]; V,F=ribbon(fs,P,.0042,.0012,.0128,n=5); op.add(V,F,'#0a0b0c',.9,bone='head',tag='gear',detail=2)
        m=op.on(f,'head',[s*.09,.0,-.01],-.013,up=[0,1,0]); op.stick(rbox(.05,.07,.014,.005,k=2),m,'#1b1d1e',rough=.5,bone='head',tag='gear'); lit(op,m,0,.012,.0075,.016,.0025,bone='head')
if __name__=='__main__':
    from pack import ship
    op=vesper(); T('done'); import pickle; pickle.dump(op,open('vesper.pkl','wb')); ship(op); photo(op); photo(op,'/home/claude/bake/v2.jpg',views=((15,3),(-60,5)),centre=(0,1.45,0),span=.75)
