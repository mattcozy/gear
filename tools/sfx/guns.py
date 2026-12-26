"""The guns Matt drew: their shots, and the hands working them. Same workshop as sfx.py, on a strip of its own. Run it in this folder, then
ffmpeg -i guns.wav -c:a aac -b:a 80k -movflags +faststart guns.m4a, and put guns.m4a and guns.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(27)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
cloth=lambda d,a=500,b=3600:scrape(d,a,b,120,.9)*np.sin(np.pi*np.clip(T(d)/d,0,1))**.8
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
put('m4',rep(3,lambda:gun(.72,.62,62,.021,.021,.0055,4.0,[(.030,1750,.24,.014),(.052,1250,.20,.017)],.9,.38,2600,10500)),.92)
put('warmonger',rep(3,lambda:gun(.92,1.05,42,.036,.033,.0065,4.9,[(.040,820,.28,.022),(.070,560,.26,.028)],1.1,.46,1900,8000)),1.0)
put('kar98',rep(2,lambda:gun(1.75,1.25,39,.046,.038,.012,5.2,None,2.2,.72,2600,12500)),1.0)
put('ruin',rep(3,lambda:gun(.85,.85,50,.030,.027,.006,4.4,[(.032,1050,.28,.018),(.056,760,.24,.022)],1.05,.42,2150,8800)),.96)
put('mp60',rep(3,lambda:gun(.95,1.15,43,.038,.034,.0065,5.1,[(.028,1500,.16,.010),(.044,700,.30,.026),(.066,2100,.18,.009),(.080,520,.26,.03)],1.2,.48,1800,7600)),1.0)
put('quad',rep(2,lambda:gun(1.35,1.75,36,.052,.057,.010,5.4,None,1.6,.58,1600,8200)),1.0)
put('fpsmc',rep(3,lambda:gun(.55,.5,80,.016,.017,.0048,3.6,[(.022,1900,.30,.012),(.044,1400,.26,.014)],.7,.30,2700,9800)),.86)
put('m4_out',[add(.32,(0,click(2100,.010,.7)),(.02,scrape(.14,1100,5600,340,1)*np.exp(-T(.14)/.05)*.5),(.13,click(1150,.016,.35)))],.48)
put('m4_in',[drive(add(.24,(0,scrape(.05,1300,5600,400,1)*.4),(.04,click(960,.020,1.2)),(.04,punch(.12,190,85,.013,.026)*1.1),(.055,click(2300,.010,.6))),2.2)],.64)
put('m4_send',[drive(add(.28,(0,click(1700,.010,.7)),(.018,slam(980,1.)),(.022,metal(.2,1500,9,.02)*.5)),2)],.7)
put('hv_out',[add(.4,(0,slam(760,.6)),(.04,scrape(.18,600,3800,260,1)*np.exp(-T(.18)/.07)*.7),(.2,click(700,.026,.5)))],.58)
put('hv_in',[drive(add(.34,(0,scrape(.05,800,4200,320,1)*.5),(.045,slam(540,1.3)),(.07,click(1500,.014,.6))),2.4)],.76)
put('hv_rack',[drive(add(.42,(0,click(1000,.02,.8)),(.012,scrape(.14,700,4400,300,1)*.5),(.17,slam(640,1.3)),(.18,metal(.2,420,10,.035)*.5)),2.2)],.76)
put('fp_rack',[drive(add(.34,(0,click(1500,.014,.8)),(.01,scrape(.11,1000,5800,420,1)*.45),(.14,slam(1050,1.05)),(.145,metal(.18,1700,9,.018)*.5)),2.1)],.7)
put('kar_open',[add(.34,(0,metal(.16,1250,10,.022)*.9),(0,punch(.1,190,90,.012,.02)*.4),(.05,scrape(.14,800,4600,240)*.32),(.17,metal(.16,820,11,.032)*1.1),(.19,metal(.14,3100,8,.03)*.25))],.62)
put('kar_close',[drive(add(.36,(0,scrape(.11,900,5000,260)*.35),(.09,metal(.18,980,11,.026)*1.1),(.09,punch(.12,180,80,.016,.03)*.7),(.18,click(760,.024,1.))),1.8)],.66)
put('kar_clip',[add(.42,*[(i*.045,click(1300+i*90,.012,.55)) for i in range(5)],(0,scrape(.25,1400,6000,300,1)*.4),(.3,metal(.12,2600,8,.02)*.5))],.52)
put('cover_up',[add(.36,(0,slam(900,.6)),(.05,scrape(.12,500,2600,150,1)*.4),(.18,click(520,.034,.8)))],.58)
put('cover_down',[drive(add(.36,(0,slam(430,1.5)),(.004,metal(.3,300,12,.05)*.6),(.03,click(1300,.014,.5))),2.4)],.82)
put('pouch',[add(.4,(0,cloth(.26,300,2600)*1.1),(.07,lp(nz(.14),800)*E(.14,.025)*1.4),(.14,click(1000,.02,.6)),*[(.05+i*.03,click(2400+i*150,.008,.16)) for i in range(7)])],.6)
put('belt',[add(.46,*[(i*.034+R.random()*.01,click(1700+R.random()*1400,.009,.45)) for i in range(11)],(0,scrape(.36,1500,7000,240,1)*.3),(.38,click(900,.02,.7)))],.52)
put('quad_open',[drive(add(.4,(0,click(1150,.018,.8)),(.05,scrape(.12,500,3000,220,1)*.5),(.17,slam(420,1.2)),(.2,metal(.18,1400,8,.02)*.25)),2)],.7)
put('quad_load',[add(.24,(0,scrape(.07,1200,5200,340,1)*.5),(.05,click(980,.018,.9)),(.075,click(1180,.018,.8)),(.05,punch(.12,170,85,.014,.024)*.9))],.58)
put('quad_shut',[drive(add(.36,(0,slam(470,1.6)),(.003,metal(.3,260,11,.045)*.5),(.02,click(1700,.012,.6))),2.8)],.88)
# the second drawing pad: kept after everything else, so the takes above come out the same
put('famas',rep(3,lambda:gun(.7,.72,58,.019,.022,.005,4.4,[(.022,2050,.30,.012),(.041,1500,.22,.014)],.95,.40,2500,11200)),.92)
put('an94',rep(3,lambda:gun(.86,.92,47,.028,.030,.006,4.7,[(.020,1250,.24,.012),(.048,900,.30,.022),(.066,620,.2,.026)],1.05,.44,2050,9200)),.98)
put('intermission',rep(2,lambda:gun(2.3,2.1,31,.07,.055,.016,6.0,None,2.9,.86,1500,10500)),1.0)
put('fam_out',[add(.34,(0,click(1450,.014,.8)),(.02,scrape(.16,800,4400,300,1)*np.exp(-T(.16)/.06)*.6),(.16,click(620,.024,.5)))],.54)
put('fam_in',[drive(add(.3,(0,scrape(.06,900,4800,360,1)*.45),(.05,slam(720,1.15)),(.066,click(2000,.012,.6))),2.3)],.7)
put('fam_rack',[drive(add(.36,(0,click(1250,.016,.9)),(.012,scrape(.1,900,5200,460,1)*.5),(.13,slam(860,1.2)),(.14,metal(.18,1250,9,.022)*.5)),2.2)],.74)
put('an_out',[add(.38,(0,slam(980,.6)),(.03,scrape(.17,650,4000,240,1)*np.exp(-T(.17)/.07)*.6),(.19,click(820,.024,.5)))],.57)
put('an_in',[drive(add(.36,(0,scrape(.05,800,4400,300,1)*.4),(.03,click(1350,.014,.6)),(.075,slam(600,1.35))),2.4)],.75)
put('an_rack',[drive(add(.44,(0,click(880,.022,.9)),(.014,scrape(.15,620,4200,260,1)*.55),(.19,slam(560,1.35)),(.2,metal(.2,700,10,.03)*.5)),2.3)],.78)
put('int_out',[add(.5,(0,slam(520,.8)),(.05,scrape(.24,400,2800,180,1)*.5),(.3,punch(.16,110,55,.02,.04)*.9),(.3,click(420,.04,.6)))],.66)
put('int_in',[drive(add(.46,(0,scrape(.08,500,3200,220,1)*.5),(.08,slam(360,1.6)),(.12,metal(.26,240,12,.05)*.5),(.15,click(1100,.018,.6))),2.6)],.88)
put('int_open',[add(.46,(0,metal(.22,620,12,.036)*1.),(0,punch(.14,130,60,.018,.03)*.7),(.08,scrape(.2,500,3400,170)*.42),(.27,slam(480,1.1)),(.28,metal(.18,1900,8,.03)*.2))],.74)
put('int_close',[drive(add(.48,(0,scrape(.16,560,3600,190)*.42),(.15,slam(430,1.4)),(.26,click(520,.034,1.2)),(.262,punch(.14,120,55,.02,.034)*.8)),2.1)],.82)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('guns.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('guns.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
