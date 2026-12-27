"""Corkscrew, Landlord and Eviction: their shots and the hands working them. The same workshop as guns.py, on a small strip of its own. Run it in this folder, then
ffmpeg -i tube.wav -c:a aac -b:a 80k -movflags +faststart tube.m4a, and put tube.m4a and tube.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(83)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
cloth=lambda d,a=500,b=3600:scrape(d,a,b,120,.9)*np.sin(np.pi*np.clip(T(d)/d,0,1))**.8
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
# Corkscrew: a flat, throaty crack with a hollow drum ringing under it
put('corkscrew',rep(4,lambda:drive(add(.5,(0,gun(.5,.72,58,.018,.022,.0054,4.2,[(.020,1250,.34,.013),(.043,640,.34,.022)],.62,.32,2300,8600)),(.004,metal(.16,410,8,.034)*.26),(0,punch(.14,150,62,.014,.036)*.7)),1.7)),.9)
put('ck_out',[add(.46,(0,slam(1050,.65)),(.03,scrape(.2,500,3400,210,1)*np.exp(-T(.2)/.12)*.55),(.05,metal(.2,390,9,.04)*.3),(.2,click(760,.026,.7)))],.6)
put('ck_in',[drive(add(.5,(0,click(1250,.016,.6)),(.015,scrape(.17,520,3600,230,1)*.5),(.17,slam(500,1.35)),(.175,metal(.24,370,10,.05)*.5),(.21,click(1550,.014,.6))),2.3)],.76)
put('ck_rack',[drive(add(.36,(0,click(1300,.016,.8)),(.01,scrape(.11,850,5000,340,1)*.5),(.13,slam(780,1.15)),(.14,metal(.18,1150,9,.024)*.4)),2.2)],.72)
# Landlord: one long door-kick of a shot, and a pump with weight and grit in it
put('landlord',rep(3,lambda:drive(add(1.5,(0,gun(1.5,1.65,37,.05,.05,.0095,5.2,None,1.7,.6,1750,8800)),(0,punch(.34,120,38,.03,.09)*.8)),1.5)),1.0)
put('ll_open',[drive(add(.36,(0,click(940,.02,.9)),(.008,scrape(.12,520,4300,260,1)*.7),(.12,slam(560,1.15)),(.125,metal(.16,1750,8,.018)*.35)),2.4) for _ in range(2)],.78)
put('ll_shut',[drive(add(.36,(0,scrape(.1,620,4700,300,1)*.6),(.095,slam(430,1.5)),(.1,metal(.2,820,10,.026)*.5),(.125,click(1650,.012,.5))),2.6) for _ in range(2)],.84)
put('ll_shell',[drive(add(.26,(0,scrape(.07,900,4800,280,1)*.45),(.045,punch(.11,210,95,.012,.024)*.9),(.06,click(R.uniform(1050,1250),.018,.9)),(.1,click(R.uniform(1900,2300),.012,.55))),1.9) for _ in range(3)],.6)
# Eviction: the charge goes, then the motor lights and tears off down the street
def away():
    d=1.7; t=T(d); jet=bp(nz(d),260,5200)*np.minimum(1,t/.05)*np.exp(-t/.42)*(1+.55*np.sin(2*np.pi*(31*t+R.random()))*np.exp(-t/.5)); low=lp(nz(d),210)*np.minimum(1,t/.03)*np.exp(-t/.3)*3.2
    return drive(add(d,(0,gun(1.2,1.9,34,.055,.07,.011,5.4,None,2.1,.6,1500,6200)*1.25),(0,punch(.5,130,34,.045,.16)*1.3),(.045,jet*.62),(.04,low*.5),(.05,crackle(.8,60,700,5200)*.4)),1.7)
put('eviction',rep(2,away),1.0)
put('ev_tip',[add(.42,(0,cloth(.22,260,2200)*.8),(.06,metal(.2,460,9,.04)*.5),(.09,click(880,.024,.7)),(.2,metal(.14,1300,8,.02)*.25))],.5)
put('ev_slide',[add(.62,(0,click(700,.026,.7)),(.02,scrape(.46,300,2500,130,1)*np.minimum(1,T(.46)/.08)*.75),(.03,lp(nz(.44),420)*np.exp(-T(.44)/.3)*.9),(.44,punch(.14,150,70,.016,.03)*.7))],.62)
put('ev_lock',[drive(add(.5,(0,slam(380,1.6)),(.004,metal(.32,270,11,.06)*.6),(.09,click(980,.022,1.)),(.1,metal(.18,1900,8,.02)*.25)),2.6)],.88)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('tube.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('tube.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
