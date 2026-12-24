"""Killstreaks: the machines, their weapons, the call-ins, the satellite sweep and the announcements. Same workshop, a third strip. Run it in this folder, then
ffmpeg -i strikes.wav -c:a aac -b:a 72k -movflags +faststart strikes.m4a, and put strikes.m4a and strikes.json in src/audio."""
exec(open('guns.py').read().split("gap=int(")[0]); S.clear(); R=np.random.default_rng(41)
n=lambda d:R.standard_normal(int(d*SR))
def rotor():
    d=1.2; t=T(d); x=np.zeros(len(t)); beat=.075
    for i in range(int(d/beat)+1):
        k=int(i*beat*SR); L=int(.07*SR); e=np.exp(-np.arange(L)/SR/.016); b=(lp(n(.07),420)*3.2+np.sin(2*np.pi*58*np.arange(L)/SR)*.9)*e*(1 if i%2 else .78); m=min(L,len(x)-k); 
        if m>0: x[k:k+m]+=b[:m]
    whine=np.sin(2*np.pi*np.cumsum(612+9*np.sin(2*np.pi*t*5/1.2))/SR)*.05; f=min(1,1); y=drive(x+hp(lp(n(d),2600),500)*.12+whine,1.9); r=int(.03*SR); w=np.linspace(0,1,r); y[:r]*=w; y[-r:]*=w[::-1]; return y
put('rotor',[rotor(),rotor()],.62)
put('cannon',rep(3,lambda:gun(.8,1.1,44,.034,.03,.006,5.,[(.034,900,.26,.02)],1.,.46,1900,7800)),.9)
def roar(d,up):
    t=T(d); k=t/d; y=lp(n(d),1500)*(.5+k*.7)+bp(n(d),180,520)*1.4*(.6+k*.6)+hp(lp(n(d),6000),2200)*.18*k; f=np.cumsum(90+up*k*k*220)/SR; return drive(y+np.sin(2*np.pi*f)*.25,2.4)*np.minimum(1,t/.12)*np.minimum(1,(d-t)/.05)
put('roar',[roar(.9,.2),roar(.9,.25)],.6)
put('inbound',[roar(2.4,2.2)],.85)
put('split',[drive(add(.9,(0,punch(.5,160,50,.03,.08)*1.5),(0,scrape(.5,900,6500,300,1)*np.exp(-T(.5)/.16)*.9),(.02,metal(.4,520,10,.06)*.5)),2.4)],.85)
def tone(d,f,a=.004,dec=.1): t=T(d); return np.tanh(np.sin(2*np.pi*f*t)*1.8+.4*np.sin(2*np.pi*f*2.01*t))*np.minimum(1,t/a)*np.exp(-t/dec)
static=lambda d:hp(lp(n(d),4200),900)*(R.random(int(d*SR))>.35)
put('earned',[drive(add(.6,(0,punch(.12,220,90,.012,.02)*.8),(0,tone(.12,392,dec=.05)*.5),(.11,tone(.4,587,dec=.11)*.6),(.1,static(.12)*.12)),1.6)],.55)
put('sweep',[add(1.6,(0,tone(1.5,466,dec=.32)*.5),(.02,tone(1.4,233,dec=.4)*.4),(0,static(.5)*np.exp(-T(.5)/.12)*.35),(.55,tone(.9,466,dec=.2)*.14))],.55)
put('alarm',[drive(add(1.1,*[(i*.34,add(.3,(0,tone(.26,311,dec=.14)*.7),(0,tone(.26,233,dec=.14)*.6),(0,static(.1)*.18))) for i in range(3)]),1.7)],.6)
# ---- the rest of the machines. Loops run 60 ms over and fade at both ends: start the next one on the beat and they join up
hiss=lambda d,a,b,up=.02,dn=.2:bp(nz(d),a,b)*np.minimum(1,T(d)/up)*np.clip((d-T(d))/dn,0,1)
def motor(d,a,b,g=1.):
    """a small electric motor under load: a rough buzz, never a note"""
    t=T(d); w=a+(b-a)*(t/d)**.7; w=w*(1+.03*lp(R.normal(0,1,len(t)),30)*8); p=np.cumsum(w)/SR; x=np.sign(np.sin(2*np.pi*p))*.5+((p*3.03)%1-.5)+R.normal(0,.5,len(t)); return drive(bp(x,max(120,a),3800),2)*np.minimum(1,t/.03)*np.clip((d-t)/.05,0,1)*g
def spit(d,k,a,b,dec):
    y=np.zeros(int(d*SR))
    for q in np.linspace(0,d-.03,k): i=int(max(0,q+R.uniform(-.015,.0))*SR); x=bp(n(.02),a,b)*np.exp(-T(.02)/dec)*R.uniform(.15,1); y[i:i+len(x)]+=x
    return y
def loop(x,L):
    r=int(.06*SR); n_=int(L*SR)+r; x=x[:n_].copy(); w=np.sin(np.linspace(0,np.pi/2,r)); x[:r]*=w; x[-r:]*=w[::-1]; return x
grit=lambda d,a,b,dec:bp(n(d),a,b)*np.exp(-T(d)/dec)
arcs=lambda d,k:crackle(d,k,1400,7500,.003)
put('tablet',[drive(add(.72,(0,cloth(.24,300,2400)*.4),(.1,punch(.1,170,80,.012,.02)*.5),(.12,static(.07)*.25),(.13,tone(.09,311,dec=.03)*.3),(.49,click(1500,.012,1.)*.9),(.5,punch(.16,240,85,.012,.035)*1.),(.5,tone(.2,392,dec=.05)*.45),(.52,static(.1)*np.exp(-T(.1)/.03)*.3)),1.9)],.6)
put('toss_beacon',[drive(add(.86,(0,cloth(.2,300,2400)*.35),(.27,click(1100,.018,1.1)),(.28,punch(.12,220,90,.012,.025)*.8),(.33,tone(.05,523,dec=.02)*.35),(.41,tone(.05,523,dec=.02)*.4),(.48,tone(.05,523,dec=.02)*.45),(.54,cloth(.26,350,4200)*.9)),1.8)],.6)
put('canister',[drive(add(1.0,(0,cloth(.22,300,2400)*.4),(.2,click(900,.02,.8)),(.3,scrape(.16,700,4200,70,1)*.55),(.45,slam(700,.75)),(.46,hiss(.14,900,4200,.004,.12)*.35),(.6,cloth(.18,300,3600)*.7),(.76,punch(.2,130,48,.02,.05)*1.5),(.76,metal(.2,420,9,.03)*.6)),2.1)],.75)
put('stray_shot',rep(3,lambda:gun(.3,.7,96,.018,.013,.003,3.8,[(.022,1700,.2,.012)],.5,.2,2700,9600)),.78)
put('turret',rep(3,lambda:gun(.42,.85,60,.026,.02,.004,4.6,[(.032,1100,.28,.018)],.7,.3,2200,8800)),.88)
put('robot_cannon',rep(2,lambda:drive(add(.9,(0,gun(.9,1.3,40,.042,.036,.006,5.4,[(.09,520,.34,.04)],1.1,.45,1700,7000)),(0,punch(.4,120,36,.03,.09)*.7)),1.8)),.95)
def skitter():
    x=add(.7,(0,lp(n(.7),700)*.25)); 
    for i in range(20): x=add(.7,(0,x),(i*.033+R.uniform(0,.006),metal(.05,R.uniform(1300,2600),6,.007)*R.uniform(.3,.7)+punch(.05,200,110,.008,.01)*.35))
    t=T(.7); m=np.tanh(3*np.sin(2*np.pi*np.cumsum(158+12*np.sin(2*np.pi*t*5))/SR))*.22; return loop(drive(x[:len(m)]+m,2.2),.6)
put('skitter',rep(2,skitter),.6,.002)
hoof=lambda g:(punch(.12,150,55,.014,.028)*1.3+metal(.12,R.uniform(700,1000),8,.014)*.45+grit(.12,300,2600,.014)*.6)*g
put('gallop',rep(2,lambda:drive(add(.5,(0,hoof(1.)),(.07,hoof(.8)),(.2,hoof(.95)),(.28,hoof(.75)),(.12,motor(.2,70,120)*.2),(.36,motor(.13,110,70)*.2)),2.2)),.75)
put('clamp',[drive(add(.55,(0,motor(.1,90,260)*.35),(.0,punch(.2,210,60,.012,.04)*1.6),(.0,metal(.35,480,11,.05,1.1)*1.),(.05,scrape(.22,600,3800,60,1)*.6),(.2,grit(.12,300,1800,.03)*.5)),2.8)],.9)
put('zap',rep(3,lambda:drive(add(.42,(0,grit(.05,1500,9000,.006)*1.5),(0,punch(.14,190,62,.01,.028)*.9),(0,np.sign(np.sin(2*np.pi*100*T(.3)))*bp(n(.3),500,5200)*np.exp(-T(.3)/.07)*.8),(.02,arcs(.34,26)*.7)),2.6)),.8)
def hum():
    t=T(1.1); b=np.tanh(4*np.sin(2*np.pi*50*t)+1.6*np.sin(2*np.pi*100*t+.4))*.5; return loop(drive(b*(.8+.2*np.sin(2*np.pi*8*t))+bp(n(1.1),600,3000)*.55*(np.sin(2*np.pi*100*t)>.2)+spit(1.1,16,1400,7500,.003)*.5,1.8),1.)
put('hum',[hum()],.6,.002)
put('rail',[drive(add(1.3,(0,gun(1.3,1.2,42,.04,.03,.004,5.6,[(.42,820,.3,.03),(.58,980,.3,.02)],1.4,.6,2000,9800)),(0,np.sin(2*np.pi*np.cumsum(170+2600*np.exp(-T(.25)/.03))/SR)*np.exp(-T(.25)/.05)*.3)),1.7)],.95)
put('slam',[drive(add(1.7,(0,punch(.9,130,29,.04,.24)*2.),(0,blast(.4,2.4)*.9),(0,metal(1.5,118,14,.3,.9)*.75),(.004,metal(.9,265,12,.13)*.6),(.03,scrape(.5,200,2400,55,1)*np.exp(-T(.5)/.14)*.6),(.2,crackle(.8,26,300,2600,.006)*.35),(.5,hiss(.8,700,4500,.05,.6)*.16)),3.)],.98)
def sizzle():
    t=T(1.1); return loop(drive(hp(lp(n(1.1),7000),1800)*.2*(.75+.25*np.sin(2*np.pi*3*t))+spit(1.1,70,900,6000,.004)*.55+lp(n(1.1),240)*1.3+np.tanh(2*np.sin(2*np.pi*47*t))*.2,1.7),1.)
put('sizzle',rep(2,sizzle),.55,.002)
def whirl(d,a,b,up):
    t=T(d); k=t/d; fr=a*(b/a)**(k**(1.6 if up else .6)); p=2*np.pi*np.cumsum(fr)/SR; env=(k**.8 if up else (1-k)**.9)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.02); return (np.tanh(3*np.sin(p))*.5+np.tanh(2*np.sin(p*2.01))*.2+bp(n(d),200,1800)*.35)*env
put('powerdown',[drive(add(1.5,(0,slam(420,1.)),(0,punch(.3,150,45,.02,.08)*1.4),(.03,arcs(.4,22)*.5),(.03,whirl(1.3,330,24,False)*1.),(1.22,click(600,.03,.9)),(1.22,punch(.2,110,45,.02,.05)*1.)),2.2)],.85)
put('powerup',[drive(add(1.25,(0,click(700,.02,.9)),(.02,whirl(.8,34,300,True)*.8),(.82,slam(560,1.1)),(.82,punch(.3,170,52,.02,.08)*1.4),(.84,static(.2)*np.exp(-T(.2)/.05)*.3)),2.1)],.8)
shardy=lambda:metal(.25,R.uniform(1900,4600),7,R.uniform(.012,.03),1.2,.0008)
put('spike',rep(2,lambda:drive(add(.55,(0,punch(.2,170,50,.014,.045)*1.6),(0,grit(.2,400,5200,.025)*1.4),(0,scrape(.2,900,6000,150,1)*np.exp(-T(.2)/.05)*1.),(.05,add(.45,*[(R.uniform(0,.2),shardy()) for _ in range(5)])*.35)),2.7)),.88)
def laser():
    t=T(1.1); return loop(drive(np.tanh(5*np.sin(2*np.pi*62*t))*.45+np.tanh(3*np.sin(2*np.pi*93.5*t))*.28+bp(n(1.1),500,3800)*.4*(.7+.3*np.sign(np.sin(2*np.pi*31*t)))+lp(n(1.1),160)*1.6+spit(1.1,24,1400,7500,.003)*.4,2.3),1.)
put('laser',[laser()],.72,.002)
def rise():
    d=6.; t=T(d); k=t/d; fr=27+34*k**2; p=2*np.pi*np.cumsum(fr)/SR; y=(np.tanh(4*np.sin(p))*.6+np.tanh(3*np.sin(p*1.505))*.3*k)*(.25+k)+lp(n(d),300)*2.2*k**1.5+bp(n(d),400,2600)*.5*k**2.5*(.7+.3*np.sin(2*np.pi*np.cumsum(3+11*k*k)/SR))
    for i in range(34): a=6*(1-(1-i/34)**1.7); y=add(d,(0,y),(min(a,5.6),(metal(.3,R.uniform(130,420),9,.05)*.5+punch(.3,110,45,.02,.05)*.6)*(.25+.75*i/34)))
    y=y[:len(t)]; return drive(y*np.minimum(1,t/.5)*np.minimum(1,(d-t)/.012),2.2)
put('rise',[rise()],.9)
put('collapse',[drive(add(2.8,(0,punch(1.8,95,21,.09,.55)*2.2),(0,blast(.6,3.2)*1.1),(.01,lp(n(2.7),380)*np.exp(-T(2.7)/.6)*2.2),(.03,crackle(2.2,80,200,2600,.008)*np.exp(-T(2.2)/.7)*.7),(.05,metal(1.8,88,13,.4,.8)*.5),(.12,scrape(1.6,180,2200,38,1)*np.exp(-T(1.6)/.5)*.6)),3.2)],.98)
put('crate',[drive(add(1.1,(0,slam(420,1.1)),(0,punch(.3,140,48,.02,.07)*1.3),(.06,hiss(.45,900,5200,.006,.38)*.45),(.12,scrape(.4,350,2600,60,1)*.5),(.52,slam(620,.9)),(.6,tone(.2,392,dec=.06)*.25)),2.2)],.8)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('strikes.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('strikes.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
