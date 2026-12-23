import time,sys; t0=time.time(); from out import *
T=lambda m:print(m,round(time.time()-t0,1),flush=True)
KN=[('shL',-.045,.018),('shR',-.045,.018),('shL',.058,.018),('shR',.058,.018)]; TH=[('thL',.17,.02),('thL',.25,.02),('thR',.17,.02),('thR',.25,.02)]
def underlayer(op,suit,suit2,boot,loose=1,straps=(),bands=(),vest=True,boots_=True,jk={},hands='LR',jl=1,rough=.88,kind=2,**bk):
    B=op.B; V,F,W,_=trousers(op,straps=straps,loose=loose); V=tuck(B,V,W,[(b,y,h,.0075) for b,y,h in straps]); op.add(V,F,suit,rough,0,kind,W=W,tag='cloth'); T('trousers'); V,F,W,_=jacket(op,loose=jl,**jk)
    def fn(V): L=B.loc('chest',V); x,y,z=L.T; k=np.minimum(rr(x,y-.297,.27,.28,.03),W[:,1]-.4) if vest else np.full(len(V),-1.); return np.minimum(np.where(k>0,.013,9),np.where((y<.075)&(W[:,[3,4,5,6,14,15]].sum(1)<.4),.003,9))
    V=tuck(B,V,W,bands,fn=fn); op.add(V,F,suit2,rough,0,kind,W=W,tag='cloth'); T('jacket'); 
    if boots_: boots(op,boot,**bk); T('boots')
    op.dressed()
def kneepads(op,col,web,kind=1,rough=.7,metal=.05):
    for q in 'LR':
        f=op.f
        for y in(-.045,.058): band(op,f,'sh'+q,y,.075,.08,.022,web,off=.003)
        bx=([0,.005,-.07],.13); shell(op,op.B.f.smooth(.02),.012,'sh'+q,lambda L:np.minimum(rr(L[:,0],L[:,1]-.004,.118,.158,.045),-L[:,2]-.012),.010,web,.9,0,2,n=900,smooth=.001,box=bx)
        shell(op,op.B.f.smooth(.02),.0205,'sh'+q,lambda L:np.minimum(rr(L[:,0],L[:,1]-.002,.098,.135,.04),-L[:,2]-.012),.007,col,rough,metal,kind,n=1300,smooth=.001,box=bx,bevel=.007)
        for x,y in((-.034,-.045),(.034,-.045),(-.034,.045),(.034,.045)): m=op.on(op.B.f.smooth(.02),'sh'+q,[x,y,-.09],-.0285); m[:3,:3]=m[:3,:3]@np.array([[1,0,0],[0,0,-1],[0,1,0.]]); op.stick(cyl(.0042,.003),m,'#75797a',rough=.4,metal=.8,bone='sh'+q,tag='gear',detail=2)
def cyl(r,h,n=14,r2=None,bev=.12):
    r2=r if r2 is None else r2; P=[[0,-h/2,0],[0,-h/2,0]]; prof=[(0,-h/2),(r*(1-bev),-h/2),(r,-h/2+min(r*bev,h*.3)),(r2,h/2-min(r2*bev,h*.3)),(r2*(1-bev),h/2),(0,h/2)]; return lathe(prof,n)
def lathe(prof,n=20,sx=1,sz=1):
    a=np.arange(n)*2*np.pi/n; V=np.concatenate([np.c_[np.sin(a)*r*sx,np.full(n,y),-np.cos(a)*r*sz] for r,y in prof]); F=[]
    for i in range(len(prof)-1):
        for j in range(n): p,q=i*n+j,i*n+(j+1)%n; F+=[(p,q,q+n),(p,q+n,p+n)]
    V,F=weld(V,np.array(F)); vol=np.einsum('ij,ij->i',V[F[:,0]],np.cross(V[F[:,1]],V[F[:,2]])).sum(); return V,(F if vol>0 else F[:,::-1])
def bracer(op,q,col,hard,web,kind=1,rough=.7,metal=.05,screen=True):
    b='fa'+q; s=-1 if q=='R' else 1; f=op.B.f.smooth(.012); o=np.array([s*.6,0,-.8]); o/=np.linalg.norm(o) # which way the plate faces: thumb side and out
    for y in(.115,.215): band(op,f,b,y,.055,.055,.02,web,off=.014)
    def k(L): r=np.hypot(L[:,0],L[:,2])+1e-6; c=(L[:,0]*o[0]+L[:,2]*o[2])/r; a=np.arccos(np.clip(c,-1,1)); return np.minimum(rr(a*.05,L[:,1]-.165,.125-.10*np.maximum(L[:,1]-.165,0),.155,.018),c+.2)
    shell(op,f,.012,b,k,.008,col,rough,metal,kind,n=1500,smooth=.001,bevel=.005,box=([0,.16,0],.14)); 
    if screen:
        m=op.on(f,b,[o[0]*.05,.165,o[2]*.05],-.022); op.stick(rbox(.046,.078,.009,.004,k=1),m,hard,rough=.5,bone=b,tag='gear'); op.stick(rbox(.037,.066,.0105,.002,k=1),m,'#071013',rough=.12,metal=.4,bone=b,tag='gear')
        for y,w,x in((.024,.026,-.002),(.017,.018,-.006),(.010,.022,-.004),(-.004,.012,-.009),(-.012,.028,0),(-.02,.02,-.004)): lit(op,m,x,y,.0056,w,.0028,bone=b)
        lit(op,m,.010,-.004,.0056,.009,.009,bone=b)
def belt(op,web,hard,pouches=True,holster=True,col=None):
    f=op.f; B=op.B; band(op,f,'pelvis',.045,.17,.13,.046,web,thick=.005,off=.003,buckle=0); 
    if pouches:
        for a,w,h,d in((1.15,.07,.095,.04),(-2.5,.09,.10,.045),(2.55,.085,.11,.05),(-1.35,.06,.09,.036)): m=op.on(f,'pelvis',[np.sin(a)*.17,.03,-np.cos(a)*.13],-.006,up=[0,1,0]); pouch(op,m,w,h,d,col or web,'pelvis')
    if holster:
        for y in(.17,.25):
            for q in 'LR': band(op,f,'th'+q,y,.10,.11,.03,web,off=.004,buckle=-.35 if q=='R' else .35)
        m=op.on(f,'thR',[-.12,.20,0],-.008); m[:3,:2]*=-1; op.stick(rbox(.085,.15,.010,.004,k=2),m,hard,rough=.6,bone='thR',tag='gear'); s=m.copy(); s[:3,3]+=m[:3,2]*.022; op.stick(rbox(.05,.145,.034,.008,k=2),s,hard,rough=.5,bone='thR',tag='gear'); g=s.copy(); g[:3,3]+=m[:3,1]*.095+m[:3,0]*.014; op.stick(rbox(.03,.075,.026,.006,k=1),g,'#0f1011',rough=.55,bone='thR',tag='gear'); g=s.copy(); g[:3,3]+=m[:3,1]*.082-m[:3,0]*.012; op.stick(rbox(.03,.03,.024,.004,k=1),g,'#1b1d1e',rough=.4,metal=.5,bone='thR',tag='gear')
        m=op.on(f,'thL',[.12,.215,-.02],-.006); m[:3,:2]*=-1; pouch(op,m,.10,.14,.045,col or web,'thL')
def radio(op,fv,x,y,hard,tall=.09): 
    m=op.on(fv,'chest',[x,y,-.2],0); pouch(op,m,.06,.10,.034,'#2c2d27','chest',flap=False); t=m.copy(); t[:3,3]+=m[:3,1]*.06+m[:3,2]*.014; op.stick(rbox(.048,.055,.027,.005,k=1),t,hard,rough=.5,bone='chest',tag='gear'); a=t[:3,3]+m[:3,1]*.03+m[:3,0]*.014; V,F=tube([a,a+m[:3,1]*tall*.4,a+m[:3,1]*tall+m[:3,0]*.004],[.0045,.004,.0022],6); op.add(V,F,'#0f1011',.6,bone='chest',tag='gear'); a=t[:3,3]+m[:3,1]*.03-m[:3,0]*.013; V,F=tube([a,a+m[:3,1]*.012],.006,10); op.add(V,F,'#202223',.5,bone='chest',tag='gear'); lit(op,t,-.008,.012,.0138,.018,.007)
def markers(op):
    """the lit band on each upper arm that says whose side you are on"""
    for q in 'LR':
        f=op.f; band(op,f,'ua'+q,.16,.06,.06,.034,'#17191a',off=.004); V,F=ribbon(f,ring_path(op.B.R[BI['ua'+q]],.06,.06,.16),.0095,.0012,.0073,n=46); op.add(V,F,'#ffffff',.4,glow=1,bone='ua'+q,tag='lit')
