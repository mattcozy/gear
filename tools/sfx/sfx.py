"""Every sound effect in GEAR, built from physics-style parts and recorded into one strip. No samples from anywhere.
Rules: no pitched beeps, no clean sine blips. Metal rings on many unrelated notes and dies fast; air tears; weight comes from pressure."""
import numpy as np, json, wave, sys
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
SR=44100; R=np.random.default_rng(11)
T=lambda d:np.arange(int(d*SR))/SR
nz=lambda d:R.normal(0,1,int(d*SR))
def f(x,kind,a,b=None,o=2):
    w=[a,b] if b else a; return sosfilt(butter(o,np.clip(w,15,SR*.48),kind,fs=SR,output='sos'),x)
lp=lambda x,a,o=2:f(x,'low',a,o=o); hp=lambda x,a,o=2:f(x,'high',a,o=o); bp=lambda x,a,b,o=2:f(x,'band',a,b,o=o)
def sweep(x,a,b,tau):
    """noise whose top end closes down as it dies, block by block"""
    n=len(x); y=np.zeros(n); z1=z2=0.; t=np.arange(n)/SR; c=b+(a-b)*np.exp(-t/tau); k=1-np.exp(-2*np.pi*np.minimum(c,18000)/SR)
    for i in range(n): z1+=k[i]*(x[i]-z1); z2+=k[i]*(z1-z2); y[i]=z2
    return y
one=lambda x:x/(np.abs(x).max()+1e-9)
E=lambda d,tau,a=.0004:(lambda t:np.minimum(1,t/a)*np.exp(-t/tau))(T(d))
drive=lambda x,k,b=.0:(np.tanh(x*k+b)-np.tanh(b))/np.tanh(k)
def blast(d,ms,b=1.6):
    """the pressure wave off a muzzle: slams up, sucks back below zero, gone"""
    t=T(d)/(ms/1000); return np.where(t<14,(1-t)*np.exp(-b*t),0)
def punch(d,f0,f1,k,dec): t=T(d); return np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/k))/SR)*np.exp(-t/dec)*np.minimum(1,t/.0008)
def metal(d,base,n=9,dec=.03,bright=1.,hit=.0012):
    """a struck piece of steel: a crowd of unrelated notes, high ones first to go, with a noisy strike on top"""
    t=T(d); x=np.zeros(len(t)); r=np.cumsum(R.uniform(.22,1.05,n))+.7
    for q in r: g=base*q; 
    for q in r:
        g=base*q
        if g<16000: x+=R.uniform(.5,1)*np.sin(2*np.pi*g*t+R.random()*6)*np.exp(-t/(dec*(1.4/(q**.8))*R.uniform(.6,1.4)))*(q**(-.7+.5*bright))
    return x/np.sqrt(n)+hp(R.normal(0,1,len(t)),base*1.5)*np.exp(-t/hit)*.9
def add(d,*parts):
    y=np.zeros(int(d*SR))
    for at,x in parts: i=int(at*SR); m=min(len(x),len(y)-i); 
    for at,x in parts:
        i=int(at*SR); m=min(len(x),len(y)-i)
        if m>0: y[i:i+m]+=x[:m]
    return y
def scrape(d,a,b,rate=90,rough=.8):
    """grit under load: noise broken up by thousands of tiny catches"""
    n=int(d*SR); g=np.interp(np.arange(n)/SR*rate,np.arange(int(d*rate)+3),np.abs(R.normal(0,1,int(d*rate)+3))); return bp(R.normal(0,1,n),a,b)*(1-rough+rough*g)
def crackle(d,n,a,b,dec=.004):
    y=np.zeros(int(d*SR))
    for _ in range(n): i=int(R.random()**1.4*(d-.03)*SR); x=bp(nz(.02),a,b)*np.exp(-T(.02)/dec)*R.uniform(.3,1); y[i:i+len(x)]+=x
    return y
def tail(x,d,size=1.,g=.35,dark=2200):
    """the place answering: hard slaps off walls, then a dark smear"""
    n=int(d*SR); y=np.zeros(n+len(x)); src=lp(x,dark*2.2)
    for _ in range(7): q=R.uniform(.018,.19)*size; i=int(q*SR); s=lp(src,R.uniform(.5,1.2)*dark)*np.exp(-q*5/size)*R.uniform(.4,.9)*g; y[i:i+len(s)]+=s
    t=T(d); ir=sweep(nz(d),dark*1.6,240,.16*size)*np.exp(-t/(.16*size))*np.minimum(1,t/.02); ir/=np.sqrt((ir**2).sum()); y[:len(fftconvolve(src,ir))]+=fftconvolve(src,ir)*g*.9; return y[:n]
def gun(d,ms,low,lowk,body,crack,k,mech=None,size=1.,echo=.4,dark=2200,air=9000,mix=(.9,.45,1.25,.75,.6)):
    v=R.uniform(.96,1.04); L=.42; x=np.zeros(int(L*SR)); mid=bp(sweep(nz(L),air,700,body*1.3),170,6500)*E(L,body)
    for w,p in zip(mix,(blast(L,ms*v),blast(L,ms*3.2*v,2.2),mid,hp(nz(L),2600)*E(L,crack),punch(L,low*3.4*v,low*v,lowk*.6,lowk*2.0))): x+=one(p)*w
    x[:int(.012*SR)]*=1.7; j=int(R.uniform(.003,.0055)*SR); x[j:]-=lp(x,2600)[:-j]*.3 # the ground throws it straight back
    x=one(hp(drive(x/1.5,k,.12),42)); y=add(d,(0,x),(0,one(hp(tail(x,d,size,echo,dark),130))*echo*.5))
    if mech:
        for at,b,g,dc in mech: y+=add(d,(at+R.uniform(-.002,.002),one(drive(metal(.12,b*R.uniform(.95,1.05),9,dc),1.6))*g*.8))
    return y
S={}
def put(name,xs,peak=.9,fade=.02,weight=1.):
    """weight: how much of the low end is torn up into the middle, so it still hits on a phone speaker"""
    out=[]
    for x in (xs if isinstance(xs,list) else [xs]):
        x=one(hp(x,30)); x=hp(x*(1-weight*.45),38)+bp(drive(x,4.5),170,5200)*weight*.55; x=one(x)*peak; n=int(fade*SR); x[-n:]*=np.linspace(1,0,n); 
        e=np.abs(x)>peak*.0025; x=x[:min(len(x),np.where(e)[0][-1]+int(.01*SR))]; x[-200:]*=np.linspace(1,0,200); out.append(x)
    S[name]=out
rep=lambda n,g:[g() for _ in range(n)]
# ---- guns
put('rifle',rep(4,lambda:gun(.85,.75,54,.026,.024,.006,3.6,[(.034,1500,.20,.016),(.058,1050,.17,.02)],1,.42,2300)),.95)
put('pistol',rep(3,lambda:gun(.7,.5,74,.018,.017,.0045,3.0,[(.038,2100,.24,.014),(.058,1500,.16,.014)],.8,.36,2600)),.82)
put('ripper',rep(4,lambda:gun(.34,.45,92,.012,.013,.003,2.6,[(.012,1300,.36,.013),(.030,1900,.34,.013)],.35,.16,1500,4200)),.62)
put('shotgun',rep(3,lambda:gun(1.35,1.5,40,.046,.052,.009,4.6,None,1.5,.55,1700,7600)),1.0)
put('sniper',rep(2,lambda:gun(2.0,1.15,44,.040,.036,.010,4.8,None,2.3,.70,2400,12000)),1.0)
put('bolt',[add(.62,(0,metal(.16,1150,10,.024)*.9),(.02,scrape(.13,700,4200,220)*.22),(.17,metal(.14,800,10,.03)),(.36,scrape(.10,900,5000,240)*.22),(.45,metal(.18,1000,12,.026)*1.2),(.45,punch(.12,190,85,.02,.03)*.5))],.62)
put('thump',rep(2,lambda:drive(add(.8,(0,blast(.2,5,1.1)*1.6),(0,punch(.4,170,52,.03,.10)*1.5),(0,bp(nz(.3),160,900)*E(.3,.045)*1.3),(.0,metal(.2,330,8,.05)*.22),(.11,metal(.14,900,9,.024)*.35)),2.8,.1)+0),.95)
def boom():
    d=2.6; x=one(blast(.9,1.6))*1.1+one(blast(.9,6,1.6))*.8+one(sweep(nz(.9),8000,260,.12)*E(.9,.15))*1.5+one(punch(.9,130,30,.05,.20))*.9+one(hp(nz(.9),2500)*E(.9,.014))*.8; x[:int(.02*SR)]*=1.3; x=one(drive(x/1.6,5,.15)); return add(d,(0,x),(0,one(hp(tail(x,d,2.6,.8,1400),90))*.42),(.22,crackle(1.9,46,700,5200,.006)*.30),(.3,lp(crackle(1.6,24,200,900,.02),900)*.5))
put('boom',rep(2,boom),1.0)
put('bang',[add(1.4,(0,drive(blast(.4,.6)*1.6+hp(nz(.4),1500)*E(.4,.014)*2+sweep(nz(.4),14000,900,.03)*E(.4,.05)*1.6+punch(.4,260,60,.02,.05),5)),(0,one(hp(tail(drive(nz(.05)*E(.05,.01),4),1.4,2,.6,2600),150))*.4))],1.)
# ---- what bullets do
put('hitmetal',rep(4,lambda:drive(add(.42,(0,metal(.4,R.uniform(420,760),12,R.uniform(.03,.06))),(0,blast(.05,.35)*.9),(0,bp(nz(.1),300,2500)*E(.1,.012)*.9),(.02,crackle(.3,7,2500,9000,.002)*.25)),2.6)),.7)
put('hitstone',rep(4,lambda:drive(add(.36,(0,blast(.06,.8)*1.2),(0,sweep(nz(.2),6500,500,.02)*E(.2,.026)*1.6),(0,punch(.12,210,90,.012,.022)*.7),(.03,crackle(.32,16,900,6000,.003)*.45)),3)),.62)
put('hitwood',rep(3,lambda:drive(add(.34,(0,punch(.2,330,150,.012,.03)),(0,bp(nz(.2),350,2600)*E(.2,.018)*1.5),(.008,crackle(.22,14,700,3800,.004)*.8)),2.8)),.66)
put('hitbody',rep(3,lambda:drive(add(.2,(0,punch(.16,190,70,.012,.028)*1.2),(0,lp(nz(.12),1500)*E(.12,.012)*1.8),(.004,scrape(.08,800,3600,400)*.35)),2.6)),.7)
put('hithead',rep(2,lambda:drive(add(.24,(0,metal(.16,980,9,.018)*.7),(0,blast(.05,.5)),(0,punch(.16,240,80,.012,.03)*1.1),(0,bp(nz(.1),900,5200)*E(.1,.01)*1.2)),3.2)),.8)
put('killed',[drive(add(.5,(0,one(blast(.1,1.1))*1.2),(0,punch(.4,160,52,.022,.055)*.9),(0,one(bp(nz(.2),300,3600)*E(.2,.03))*1.5),(.012,metal(.3,520,12,.04)*.4)),3.6)],.9)
put('hurt',rep(3,lambda:drive(add(.38,(0,punch(.3,130,46,.025,.07)*1.5),(0,lp(nz(.2),900)*E(.2,.035)*2),(0,scrape(.2,1400,5200,500,1)*E(.2,.05)*.45)),3)),.85)
put('died',[drive(add(1.3,(0,punch(1.0,95,28,.12,.32)*1.5),(0,lp(nz(.5),700)*E(.5,.09)*2),(.05,scrape(.9,500,3400,130,1)*np.exp(-T(.9)/.25)*.5),(.42,lp(nz(.3),500)*E(.3,.05)*1.6)),3)],.9)
put('whiz',rep(3,lambda:(lambda t:drive(bp(nz(.2),900,7000)*np.exp(-((t-.06)/.028)**2)+hp(nz(.2),3000)*np.exp(-((t-.05)/.004)**2)*1.6,2.4))(T(.2))),.55)
# ---- body and ground
put('step',rep(6,lambda:add(.2,(0,punch(.1,120,62,.012,.018)*.8),(0,lp(nz(.1),1300)*E(.1,.014,.002)*1.3),(.012,scrape(.12,900,5200,300,1)*np.exp(-T(.12)/.030)*.42))),.5)
put('stepmetal',rep(5,lambda:add(.3,(0,metal(.28,R.uniform(170,230),11,.055,.5)*.8),(0,punch(.12,150,80,.012,.025)*.9),(0,lp(nz(.1),1500)*E(.1,.012,.0015)*1.1),(.012,scrape(.1,1200,5000,300,1)*np.exp(-T(.1)/.025)*.25))),.5)
put('splash',rep(3,lambda:add(.5,(0,sweep(nz(.4),5200,500,.06)*E(.4,.08,.006)*1.4),(0,punch(.2,130,55,.03,.04)*.6),(.05,crackle(.4,26,700,3600,.007)*.5))),.55)
put('land',rep(2,lambda:drive(add(.3,(0,punch(.25,110,48,.02,.045)*1.3),(0,lp(nz(.15),1000)*E(.15,.022,.001)*1.6),(.015,scrape(.2,800,4600,260,1)*np.exp(-T(.2)/.05)*.4),(.02,metal(.1,1500,8,.014)*.12)),2)),.7)
put('hardland',[drive(add(.5,(0,punch(.4,120,36,.03,.09)*1.6),(0,lp(nz(.25),1100)*E(.25,.04)*1.9),(.02,scrape(.35,600,4600,200,1)*np.exp(-T(.35)/.08)*.5),(.025,metal(.16,900,10,.022)*.3)),3)],.9)
put('slide',[add(.75,(0,lp(nz(.2),900)*E(.2,.03)*1.2),(0,scrape(.72,350,3800,260,1)*np.minimum(1,T(.72)/.03)*np.exp(-T(.72)/.26)),(0,lp(nz(.7),260)*np.exp(-T(.7)/.2)*.9))],.6)
cloth=lambda d,a=500,b=3600:scrape(d,a,b,120,.9)*np.sin(np.pi*np.clip(T(d)/d,0,1))**.8
put('jump',rep(2,lambda:add(.22,(0,cloth(.2)*.8),(0,lp(nz(.08),800)*E(.08,.014)*.9))),.34)
put('mantle',[add(.42,(0,lp(nz(.12),1100)*E(.12,.02)*1.4),(0,cloth(.2)*.6),(.2,punch(.14,130,60,.015,.03)),(.2,scrape(.16,800,4000,260,1)*np.exp(-T(.16)/.05)*.6))],.5)
put('roll',[add(.6,(0,cloth(.22)*.9),(.1,drive(punch(.2,115,50,.02,.045)*1.2+lp(nz(.2),1000)*E(.2,.03)*1.5,2)),(.2,scrape(.32,500,4200,200,1)*np.exp(-T(.32)/.12)*.6),(.3,lp(nz(.12),1000)*E(.12,.02)))],.65)
put('winded',[add(1.75,*[(i*.58,bp(nz(.26),700,2600)*np.sin(np.pi*T(.26)/.26)**1.3*.7) for i in range(3)],*[(i*.58+.27,bp(nz(.3),380,1700)*np.sin(np.pi*T(.3)/.3)**.9) for i in range(3)])],.16)
# ---- hands and machinery
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
put('magout',[add(.34,(0,click(1700,.012,.7)),(.03,scrape(.16,900,5200,320,1)*np.exp(-T(.16)/.06)*.5),(.17,click(900,.02,.45)))],.5)
put('magin',[drive(add(.24,(0,scrape(.05,1200,5200,400,1)*.4),(.045,click(780,.024,1.2)),(.045,punch(.12,180,80,.014,.028)*1.1),(.06,click(1900,.012,.5))),2)],.62)
put('charge',[drive(add(.32,(0,click(1450,.014,.8)),(.012,scrape(.1,1000,5600,420,1)*.35),(.13,click(960,.024,1.3)),(.13,punch(.1,210,95,.012,.022)*.9)),2)],.66)
put('shellin',rep(3,lambda:add(.2,(0,scrape(.06,1500,6000,380,1)*.35),(.05,click(1250,.016,.9)),(.05,punch(.1,190,100,.012,.02)*.6))),.48)
put('open',[drive(add(.3,(0,click(1000,.022)),(.06,scrape(.1,700,3800,260,1)*.4),(.15,click(620,.03,.9))),1.8)],.58)
put('close',[drive(add(.26,(0,click(720,.03,1.3)),(0,punch(.16,170,70,.018,.036)*1.2),(.012,click(1900,.012,.5))),2.4)],.72)
put('swap',[add(.42,(0,cloth(.24)*.55),(.05,click(1500,.01,.18)),(.24,click(980,.02,.8)),(.24,lp(nz(.08),1400)*E(.08,.012)*.9))],.42)
put('dry',[add(.1,(0,metal(.09,2300,8,.008)*.9),(0,punch(.06,300,160,.006,.008)*.4))],.42)
put('aim',[add(.13,(0,cloth(.12)*.6),(.03,metal(.06,2400,6,.006)*.18))],.16)
put('pin',[add(.3,(0,scrape(.05,2600,9000,500,1)*.7),(.045,metal(.22,2700,9,.03)*.8),(.12,click(1500,.014,.6)))],.42)
put('toss',[add(.28,(0,cloth(.26,350,2400)))],.38)
put('knife',[(lambda t:bp(nz(.24),1100,7500)*np.exp(-((t-.09)/.036)**2)+cloth(.24)[:len(t)]*.3)(T(.24))],.46)
put('stab',[drive(add(.26,(0,punch(.2,170,58,.014,.034)*1.3),(0,lp(nz(.12),1800)*E(.12,.014)*1.9),(.01,scrape(.16,500,3800,520,1)*np.exp(-T(.16)/.04)*.8)),3)],.85)
put('bounce',rep(3,lambda:add(.26,(0,metal(.24,R.uniform(620,900),10,.028)),(0,punch(.1,240,110,.01,.018)*.8))),.55)
put('stickknife',[drive(add(.4,(0,metal(.38,1300,10,.06)*.8),(0,blast(.05,.5)*.8),(0,bp(nz(.08),400,2800)*E(.08,.01))),2)],.6)
shard=lambda:metal(.3,R.uniform(1900,4600),7,R.uniform(.012,.04),1.2,.0008)
put('glass',[drive(add(.9,(0,hp(nz(.25),2600)*E(.25,.03)*1.2),(0,punch(.1,300,120,.01,.02)*.6),*[(R.random()**1.6*.5,shard()*R.uniform(.2,.8)) for _ in range(24)]),1.8) for _ in range(2)],.7)
put('crunch',rep(3,lambda:add(.3,*[(R.random()*.14,shard()*R.uniform(.3,.8)) for _ in range(9)],(0,scrape(.2,1800,8000,380,1)*np.exp(-T(.2)/.06)*.8))),.45)
put('burning',[add(.62,(0,bp(nz(.62),250,2600)*(.6+.4*np.interp(T(.62)*18,np.arange(14),R.random(14)))*np.sin(np.pi*T(.62)/.62)**.6),(0,crackle(.55,12,1500,7000,.003)*.8))],.42)
put('arm',[add(.4,(0,click(1200,.014,.8)),(.09,scrape(.22,300,1500,700,1)*np.minimum(1,T(.22)/.05)*.5),(.31,click(850,.02,1.)))],.4)
put('ammo',[add(.42,(0,cloth(.14)*.4),(.04,click(1700,.014,.7)),(.14,click(1250,.02,.8)),(.23,click(2000,.01,.45)))],.42)
# ---- GEAR
hiss=lambda d,a,b,up=.02,dn=.2:bp(nz(d),a,b)*np.minimum(1,T(d)/up)*np.clip((d-T(d))/dn,0,1)
def motor(d,a,b,g=1.):
    """a small electric motor under load: a rough buzz, never a note"""
    t=T(d); w=a+(b-a)*(t/d)**.7; w=w*(1+.03*lp(R.normal(0,1,len(t)),30)*8); p=np.cumsum(w)/SR; x=np.sign(np.sin(2*np.pi*p))*.5+((p*3.03)%1-.5)+R.normal(0,.5,len(t)); return drive(bp(x,max(120,a),3800),2)*np.minimum(1,t/.03)*np.clip((d-t)/.05,0,1)*g
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
put('rig_boots',[add(1.05,(.02,cloth(.2)*.35),(.465,slam(820)),(.53,motor(.2,140,420,.35)),*[(.54+i*.05,click(900+i*120,.018,.55)) for i in range(4)],(.76,hiss(.25,900,5200,.01,.2)*.45))],.72)
put('rig_stim',[add(1.15,*[(.34+i*.042,click(1500+i*60,.009,.45)) for i in range(6)],(.63,slam(700)),(.64,hiss(.42,500,7000,.01,.3)*1.1),(.68,lp(nz(.42),240)*np.minimum(1,T(.42)/.1)*.9))],.75)
put('rig_stick',[add(1.0,(.2,scrape(.16,1800,8000,420,1)*.55),(.33,cloth(.3)*1.1),(.55,cloth(.2)*.7),(.7,lp(nz(.15),700)*E(.15,.03)*1.3),(.72,motor(.14,90,130,.18)))],.6)
put('rig_knees',[add(.8,(.372,slam(900)),(.392,slam(820,.9)),(.45,motor(.18,120,260,.3)),(.6,click(1300,.014,.5)))],.75)
put('rig_magnet',[add(1.0,(.16,motor(.72,46,120,.55)),(.2,lp(nz(.7),180)*np.linspace(0,1,int(.7*SR))*1.4),(.3,crackle(.6,26,1500,9000,.002)*.7),(.84,slam(520,.7)))],.7)
put('rig_kickback',[add(.85,(.3,scrape(.1,1600,8000,420,1)*.8),(.4,slam(1000,.8)),(.5,scrape(.08,1600,8000,420,1)*.8),(.56,slam(850)),(.62,hiss(.2,1200,6000,.01,.16)*.4))],.7)
put('rig_snapback',[add(.8,(.3,slam(480,1.2)),*[(.4+i*.045,click(1500-i*110,.014,.45)) for i in range(5)],(.4,motor(.26,220,120,.22)))],.72)
put('anchor',[add(.6,(0,slam(420,1.2)),(.05,scrape(.3,500,3000,500,1)*np.exp(-T(.3)/.1)*.5))],.7)
put('gearoff',[add(.55,(0,motor(.4,170,50,.6)*np.exp(-T(.4)/.18)),(.0,hiss(.35,600,4200,.01,.3)*.35),(.34,click(780,.024,.8)))],.42)
put('spring',[drive(add(.6,(0,slam(620,1.2)),(0,blast(.2,4)*1.2),(.004,hiss(.42,350,4800,.005,.38)*.9),(0,metal(.3,260,9,.05)*.35)),2.2)],.85)
put('boost',[drive(add(1.35,(0,blast(.2,5)*1.2),(0,sweep(nz(1.3),6500,900,.3)*np.minimum(1,T(1.3)/.01)*np.clip((1.3-T(1.3))/.4,0,1)*1.2),(0,lp(nz(1.3),190)*np.clip((1.3-T(1.3))/.4,0,1)*2.2),(0,crackle(1.1,60,400,2600,.004)*.6)),2.4)],.8)
put('grip',[drive(add(.3,(0,lp(nz(.12),1300)*E(.12,.018)*1.8),(0,punch(.16,160,70,.014,.03)),(.02,scrape(.16,1500,6000,600,1)*np.exp(-T(.16)/.05)*.5)),2.2)],.65)
put('ungrip',[add(.24,(0,scrape(.2,900,7000,300,1)*np.exp(-T(.2)/.07)))],.45)
put('pulse',[(lambda x:add(1.7,(0,x),(0,one(hp(tail(x,1.7,2.,.6,1400),110))*.35),(.02,crackle(.7,40,1200,9000,.002)*.35)))(one(drive(one(blast(.7,4,1.6))+one(punch(.7,170,38,.04,.14))*.9+one(sweep(nz(.7),6500,260,.07)*E(.7,.09))*1.3,4.4)))],1.)
put('thud',[drive(add(.5,(0,punch(.4,105,34,.025,.085)*1.7),(0,lp(nz(.25),900)*E(.25,.04)*2),(.01,metal(.3,300,10,.04)*.3),(.03,crackle(.3,10,600,3800,.004)*.4)),3.2)],.95)
put('jolt',rep(2,lambda:add(.26,(0,hiss(.22,500,5200,.003,.2)),(0,punch(.12,170,70,.012,.026)*.9))),.5)
put('reel',[add(1.05,(0,slam(760)),(.02,motor(.9,150,520,.7)),(.03,scrape(.9,900,6000,300,1)*.4),(.05,hiss(.9,300,2200,.2,.1)*.5))],.75)
put('snapped',[add(.5,(0,slam(430,1.4)),(0,lp(nz(.2),1100)*E(.2,.03)*1.5),(.1,scrape(.25,600,3600,300,1)*np.exp(-T(.25)/.08)*.5))],.9)
# ---- signals. Struck and torn, not beeped
put('tick',[add(.16,(0,metal(.1,1050,9,.012)*.8),(0,punch(.12,170,90,.012,.022)))],.4)
put('go',[(lambda x:add(1.2,(0,x),(0,one(hp(tail(x,1.2,1.8,.5,1500),120))*.3)))(one(drive(one(blast(.4,2.2))+one(punch(.4,120,46,.03,.08))*.9+one(bp(nz(.4),240,2600)*E(.4,.05))*1.1+one(add(.4,(0,metal(.38,240,12,.08))))*.5,3.4)))],.85)
def braam(root,d,up):
    t=T(d); x=0
    for q in (1,1.002,2.003,2.996,.5): p=root*q*t*(1+.004*np.sin(2*np.pi*.7*t+q))+R.random(); x=x+((p%1)-.5)*(.8 if q>.6 else 1.1)
    x=x+R.normal(0,.35,len(t)); e=np.minimum(1,t/(.35 if up else .03))*np.exp(-np.maximum(t-(.5 if up else .1),0)/(d*.26)); return drive(sweep(x,2600 if up else 1700,260,d*.35)*e*1.6,3)
put('won',[add(2.6,(0,braam(55,2.4,True)),(0,drive(punch(1.,90,34,.05,.3),2)),(.5,drive(punch(1.,110,41,.05,.35)*1.2+add(1.,(0,metal(.6,190,12,.12)*.4)),2.4)))],.85)
put('lost',[add(2.6,(0,braam(41.2,2.4,False)),(0,drive(punch(1.2,80,27,.08,.42)*1.3,2.4)))],.85)
put('ui',[add(.07,(0,metal(.06,1700,7,.006)*.5),(0,punch(.05,230,120,.006,.009)))],.26)
put('nope',[add(.16,(0,scrape(.05,300,1500,600,1)*.9),(.07,scrape(.06,240,1200,600,1)))],.34)
put('target',rep(2,lambda:drive(add(.7,(0,metal(.68,470,13,.13,.7)),(0,blast(.05,.6)),(0,punch(.12,200,95,.012,.03)*.6)),1.8)),.7)
# ears after a flashbang: a wash with a thin whine buried in it
put('ring',[(lambda t:bp(nz(3.6),3300,4300,2)*np.exp(-t/1.2)*.8+np.sin(2*np.pi*3870*t+1.5*np.sin(2*np.pi*5*t))*np.exp(-t/1.1)*.35+lp(nz(3.6),260)*np.exp(-t/.8)*1.2)(T(3.6))],.22,.3)
# ---- one strip, with a hard click at a known spot so any decoder's delay can be measured
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('sfx.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('sfx.json','w'),separators=(',',':')); print(len(S),'sounds',sum(map(len,S.values())),'takes',round(len(y)/SR,1),'s')
# what I can check without ears: where the weight sits, how sharp the front is, how fast it dies
for n in ('rifle','pistol','ripper','shotgun','sniper','thump','boom','bang','hitmetal','hitstone','hitbody','hithead','killed','step','land','hardland','rig_stim','boost','spring','pulse','thud','go','won','ui'):
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()); e=np.abs(x); pk=e.argmax()/SR*1000; env=np.convolve(x**2,np.ones(220)/220,'same'); d20=(np.where(env>env.max()*.01)[0][-1])/SR*1000; flat=np.exp(np.log(P[1:]+1e-12).mean())/P[1:].mean()
    print(f"{n:9s} <120Hz {b(20,120):6.1f}  120-500 {b(120,500):6.1f}  .5-2k {b(500,2000):6.1f}  2-6k {b(2000,6000):6.1f}  6k+ {b(6000,20000):6.1f} dB | peak {pk:5.1f} ms, -20dB {d20:6.0f} ms")
