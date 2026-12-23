"""A real human body from the CC0 MakeHuman base mesh: shaped, scaled to metres, with joints and weights reduced to GEAR's bones."""
import json, numpy as np
D='/home/claude/mh/src/makehuman/data/'
def target(name):
    I=[];V=[]
    for l in open(D+'targets/'+name+'.target'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); I.append(int(a[0])); V.append([float(x) for x in a[1:4]])
    return np.array(I,int),np.array(V).reshape(-1,3)
def load():
    v=[];groups={};cur=None
    for l in open(D+'3dobjs/base.obj'):
        if l[:2]=='v ': v.append([float(x) for x in l.split()[1:4]])
        elif l[:2]=='g ': cur=l[2:].strip()
        elif l[:2]=='f ': groups.setdefault(cur,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
    return np.array(v),groups
def shape(sex,mus,wt,extra={},race='caucasian'):
    v,g=load(); T={}
    M={'averagemuscle':1-mus,'maxmuscle':mus} if mus>=0 else {'averagemuscle':1+mus,'minmuscle':-mus}
    W={'averageweight':1-wt,'maxweight':wt} if wt>=0 else {'averageweight':1+wt,'minweight':-wt}
    for m,a in M.items():
        for w,b in W.items():
            if a*b>1e-3: T[f'macrodetails/universal-{sex}-young-{m}-{w}']=a*b
    T[f'macrodetails/{race}-{sex}-young']=1; T.update(extra)
    for n,k in T.items():
        I,d=target(n); v[I]+=d*k
    return v,g
def joints(v):
    r=json.load(open(D+'rigs/default.mhskel')); J={k:v[np.array(i)].mean(0) for k,i in r['joints'].items()}
    return {b:(J[d['head']],J[d['tail']]) for b,d in r['bones'].items()}
BONES=['head','chest','pelvis','uaL','uaR','faL','faR','thL','thR','shL','shR','ftL','ftR','cape','haL','haR']; BI={b:i for i,b in enumerate(BONES)}
def split(name):
    """which of our bones each MakeHuman bone feeds. MakeHuman's .L is the character's left, as ours."""
    s='L' if name.endswith('.L') else 'R' if name.endswith('.R') else ''; n=name.split('.')[0]
    if n in('root','pelvis','spine05'): return {'pelvis':1}
    if n=='spine04': return {'pelvis':.5,'chest':.5}
    if n.startswith('spine') or n=='breast' or n=='clavicle': return {'chest':1}
    if n=='shoulder01': return {'chest':.65,'ua'+s:.35}
    if n=='neck01': return {'chest':.8,'head':.2}
    if n=='neck02': return {'chest':.45,'head':.55}
    if n=='neck03': return {'chest':.12,'head':.88}
    if n.startswith('upperarm'): return {'ua'+s:1}
    if n=='lowerarm01': return {'fa'+s:1}
    if n=='lowerarm02': return {'fa'+s:.7,'ha'+s:.3}
    if n=='wrist' or n.startswith('finger') or n.startswith('metacarpal'): return {'ha'+s:1}
    if n.startswith('upperleg'): return {'th'+s:1}
    if n.startswith('lowerleg'): return {'sh'+s:1}
    if n.startswith('foot') or n.startswith('toe'): return {'ft'+s:1}
    return {'head':1}
def raw_weights(nv):
    w=json.load(open(D+'rigs/default_weights.mhw'))['weights']; R={}
    for n,l in w.items():
        a=np.array(l); R[n]=(a[:,0].astype(int),a[:,1])
    return R
def weights(nv):
    W=np.zeros((nv,len(BONES)))
    for n,(i,x) in raw_weights(nv).items():
        for b,k in split(n).items(): W[i,BI[b]]+=x*k
    s=W.sum(1,keepdims=True); s[s==0]=1; return W/s
if __name__=='__main__':
    for sex,m in(('male',.55),('female',.2)):
        v,g=shape(sex,m,0); J=joints(v); b=np.unique(np.array([q for f in g['body'] for q in f])); lo,hi=v[b].min(0),v[b].max(0); k=(1.78 if sex=='male' else 1.72)/(hi[1]-lo[1]); print(sex,k,hi[1]-lo[1])
        for n in ['pelvis.L','upperleg01.L','lowerleg01.L','foot.L','toe1-1.L','neck01','neck03','head','eye.L','clavicle.L','upperarm01.L','lowerarm01.L','wrist.L','metacarpal2.L','finger3-1.L','spine05','spine03','spine01']:
            h,t=[(x-[0,lo[1],0])*k for x in J[n]]; print(n,h.round(3),t.round(3))
