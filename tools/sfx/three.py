"""Hammer 50, Squeaker and 22 Arma: their shots, and the hands working them. The same workshop as guns.py, on a strip of its own. Run it in this folder, then
ffmpeg -i three.wav -c:a aac -b:a 80k -movflags +faststart three.m4a and ffmpeg -i three.wav -c:a libopus -b:a 80k three.ogg, and put both and three.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(50)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
def squeak(d,a,b,rough=.35):
    """dry steel on steel: it catches and lets go a few thousand times a second, never evenly, so it rasps where a note would sing"""
    n=int(d*SR); y=np.zeros(n); i=0.
    while i<n-1: y[int(i)]=R.uniform(.4,1); i+=SR/(a+(b-a)*i/n)*R.uniform(1-rough,1+rough)
    return one(bp(y,a*.7,min(a,b)*3.2)+bp(nz(d),a,a*3)*.25)*np.sin(np.pi*np.arange(n)/n)**.7
# Hammer 50: the blast, the same blast thrown sideways off the brake, then a bolt the size of a fist going home
put('hammer50',rep(3,lambda:add(2.3,(0,gun(2.3,1.9,33,.05,.052,.016,6.,None,2.3,.72,2300,11500,(1.,.6,1.25,.75,.9))),(.007,bp(nz(.16),240,2600)*E(.16,.034)*.34),(.088,slam(300,.20)),(.172,slam(390,.30)),(.18,metal(.3,250,12,.06)*.16))),1.,weight=.72)
put('hm_out',[add(.5,(0,slam(480,.8)),(.05,scrape(.22,420,2800,210,1)*np.exp(-T(.22)/.09)*.7),(.22,click(430,.036,.7)))],.64)
put('hm_in',[drive(add(.48,(0,scrape(.08,520,3200,260,1)*.5),(.07,slam(340,1.6)),(.1,metal(.3,240,13,.055)*.5),(.14,click(1050,.018,.55))),2.6)],.88)
put('hm_rack',[drive(add(.62,(0,click(700,.026,.9)),(.014,scrape(.19,480,3400,220,1)*.6),(.19,click(520,.03,.7)),(.27,slam(360,1.7)),(.28,metal(.3,270,13,.055)*.55)),2.4)],.88)
# Squeaker: a dry, thin, high crack with no weight behind it, and the bolt complaining each time it runs back
put('squeaker',rep(6,lambda:add(.5,(0,gun(.48,.5,92,.012,.013,.0044,4.4,[(.011,2500,.34,.008),(.026,1750,.28,.010)],.6,.22,3300,13000,(.75,.3,1.15,1.,.38))),(R.uniform(.015,.019),squeak(R.uniform(.02,.027),R.uniform(2500,2900),R.uniform(3300,3900))*R.uniform(.10,.15)),(.036,metal(.05,3900,8,.006)*.08))),.9,weight=.6)
put('sq_out',[add(.3,(0,click(1700,.011,.75)),(.018,scrape(.1,1300,5600,380,1)*np.exp(-T(.1)/.04)*.45),(.1,click(980,.016,.4)))],.5)
put('sq_in',[drive(add(.26,(0,scrape(.04,1300,5600,420,1)*.4),(.032,slam(880,1.)),(.052,click(2100,.010,.6))),2.1)],.66)
put('sq_rack',[drive(add(.36,(0,click(1350,.014,.8)),(.01,scrape(.1,1100,5400,380,1)*.45),(.03,squeak(.075,2300,3300)*.2),(.135,slam(860,1.15)),(.142,metal(.16,1500,9,.02)*.4)),2)],.72)
# 22 Arma: a fat, flat slap with a long dark bottom. Two arrive almost together, so each one dies quickly
put('arma22',rep(4,lambda:add(1.1,(0,gun(1.1,1.5,43,.04,.036,.0078,5.4,[(.034,640,.30,.020),(.058,430,.28,.026)],1.25,.44,1750,8600)),(.004,bp(nz(.12),320,1900)*E(.12,.024)*.22),(.05,metal(.16,360,11,.032)*.10))),1.)
put('ar_out',[add(.46,(0,slam(560,.8)),(.04,scrape(.18,500,3200,240,1)*np.exp(-T(.18)/.07)*.65),(.19,click(560,.03,.6)),*[(.08+i*.03,click(900+i*90,.012,.13)) for i in range(5)])],.62)
put('ar_in',[drive(add(.42,(0,scrape(.07,620,3700,280,1)*.5),(.06,slam(430,1.5)),(.085,metal(.22,330,12,.04)*.4),(.115,click(1300,.015,.6))),2.5)],.84)
put('ar_rack',[drive(add(.5,(0,click(860,.02,.9)),(.012,scrape(.16,620,4000,250,1)*.55),(.205,slam(460,1.5)),(.215,metal(.22,460,11,.036)*.45)),2.3)],.8)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('three.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('three.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,len(S[n]),'takes',round(len(x)/SR,2),'s',b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak',round(np.abs(x).max(),2),'at ms',round(np.abs(x).argmax()/SR*1000,1))
