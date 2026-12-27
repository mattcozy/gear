"""Tally, Slowburn, Second Opinion and Last Word: their shots, and the hands working them. The same workshop as guns.py, on a strip of its own. Run it in this folder, then
ffmpeg -i four.wav -c:a aac -b:a 80k -movflags +faststart four.m4a, and put four.m4a and four.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(83)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
# Tally: dry and hard, and behind each round a counter dropping into its next notch
put('tally',rep(4,lambda:add(.8,(0,gun(.78,.8,52,.022,.024,.0056,4.6,[(.018,1450,.24,.012),(.036,1000,.22,.016)],.95,.38,2300,9800)),(.05,metal(.05,3300,8,.006)*.11))),.95)
put('tl_out',[add(.32,(0,click(1300,.014,.8)),(.02,scrape(.13,900,4800,320,1)*np.exp(-T(.13)/.05)*.5),(.13,click(760,.02,.45)))],.54)
put('tl_in',[drive(add(.28,(0,scrape(.045,1000,4800,360,1)*.4),(.036,slam(700,1.15)),(.06,click(1750,.012,.6))),2.3)],.7)
put('tl_rack',[drive(add(.4,(0,click(1050,.018,.8)),(.012,scrape(.12,800,4700,320,1)*.5),(.15,slam(680,1.25)),(.158,metal(.18,980,9,.024)*.5),(.21,metal(.05,3300,8,.006)*.3),(.24,metal(.05,3300,8,.006)*.3),(.27,metal(.05,3300,8,.006)*.3)),2.1)],.74)
# Slowburn: a thick, loose thud with a lot of hot steel moving behind it
put('slowburn',rep(4,lambda:add(.95,(0,gun(.92,1.05,45,.033,.031,.006,4.9,[(.024,780,.30,.020),(.050,540,.28,.026)],1.1,.42,1850,7800)),(.012,bp(nz(.1),700,2400)*E(.1,.022)*.16),(.03,metal(.2,230,11,.045)*.13))),.98)
put('sb_out',[add(.44,(0,slam(600,.7)),(.045,scrape(.2,450,3000,220,1)*np.exp(-T(.2)/.08)*.7),(.2,click(520,.032,.6)),*[(.1+i*.028,click(2000+i*130,.008,.14)) for i in range(6)])],.62)
put('sb_in',[drive(add(.42,(0,scrape(.07,600,3600,280,1)*.5),(.06,slam(410,1.5)),(.09,metal(.24,300,12,.045)*.45),(.12,click(1200,.016,.6))),2.5)],.84)
put('sb_rack',[drive(add(.48,(0,click(820,.022,.9)),(.014,scrape(.17,560,3800,240,1)*.55),(.21,slam(480,1.5)),(.22,metal(.24,420,11,.04)*.5)),2.3)],.8)
# Second Opinion: a long flat crack that rolls away, and the action running in the open
put('opinion',rep(3,lambda:gun(1.6,1.2,41,.038,.036,.0105,5.1,[(.034,1200,.17,.018),(.066,820,.17,.024)],1.95,.62,2400,12000)),1.0)
put('op_out',[add(.36,(0,click(1100,.016,.8)),(.02,scrape(.16,700,4200,280,1)*np.exp(-T(.16)/.06)*.55),(.16,click(620,.026,.5)))],.56)
put('op_in',[drive(add(.32,(0,scrape(.05,800,4400,320,1)*.45),(.045,slam(570,1.25)),(.075,click(1500,.014,.6))),2.4)],.74)
put('op_rack',[drive(add(.42,(0,click(980,.02,.85)),(.012,scrape(.14,700,4400,280,1)*.5),(.18,slam(620,1.3)),(.188,metal(.2,840,10,.028)*.5)),2.2)],.76)
# Last Word: two walls coming together. The hammer and the cylinder turning over come in after it
put('lastword',rep(3,lambda:add(1.15,(0,gun(1.1,1.3,43,.036,.034,.0085,5.6,None,1.35,.50,2100,10500)),(.10,metal(.08,1250,9,.010)*.10),(.135,metal(.09,720,10,.016)*.13))),1.0)
put('lw_open',[drive(add(.3,(0,click(1500,.012,.7)),(.012,scrape(.07,900,4200,260,1)*.35),(.075,slam(760,.8)),(.085,metal(.2,1900,8,.03)*.2)),1.9)],.6)
put('lw_eject',[drive(add(.62,(0,slam(520,1.1)),(.005,scrape(.06,1200,5600,400,1)*.5),*[(.2+i*.045+R.random()*.02,metal(.16,2100+R.random()*1500,8,.028)*.42) for i in range(5)]),1.7)],.66)
put('lw_load',[drive(add(.36,(0,scrape(.07,1100,5000,380,1)*.5),(.06,slam(820,1.0)),*[(.055+i*.008,click(1500+i*170,.010,.3)) for i in range(5)],(.17,click(620,.018,.6))),2)],.66)
put('lw_shut',[drive(add(.36,(0,scrape(.03,700,3000,300,1)*.3),(.02,slam(500,1.6)),(.024,metal(.26,380,12,.04)*.5),(.045,click(1800,.012,.7))),2.7)],.86)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('four.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('four.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
