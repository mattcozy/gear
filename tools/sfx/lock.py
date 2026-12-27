"""Lockout: the key, hands on a server, and what happens to it. The same workshop as guns.py, on a small strip of its own. Run it in this folder, then
ffmpeg -i lock.wav -c:a aac -b:a 80k -movflags +faststart lock.m4a and ffmpeg -i lock.wav -c:a libopus -b:a 80k lock.ogg, and put both and lock.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(29)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
saw=lambda d,f,det=.004:sum(((T(d)*f*(1+k*det))%1)*2-1 for k in(-1,0,1))/3
def arc(d,n,dec=.004): return drive(crackle(d,n,500,7500,dec)*1.4+bp(np.sign(np.sin(2*np.pi*100*T(d)))*np.abs(nz(d))**2,300,3800)*.35,3.)
def mains(d,f=50,g=2.4): return drive(bp(saw(d,f)+.6*saw(d,f*2),45,900),g)
# a heavy little drive snatched off the floor by its handle, and dropped on it
put('lk_key',[drive(add(.4,(0,scrape(.09,500,4200,200,1)*.6),(.07,slam(720,1.)),(.075,metal(.2,1350,9,.03)*.4),(.15,click(1900,.014,.6))),2.2)],.7)
put('lk_drop',[drive(add(.6,(0,slam(430,1.4)),(.004,metal(.26,900,10,.04)*.5),(.15,slam(560,.6)),(.25,click(800,.02,.4)),(.03,scrape(.2,300,2400,130,1)*np.exp(-T(.2)/.1)*.4)),2.4)],.75)
# the key goes in: a latch, then contacts biting and the fans running up
put('lk_in',[drive(add(.75,(0,scrape(.12,600,3600,220,1)*.6),(.11,slam(390,1.6)),(.115,metal(.3,300,11,.06)*.5),(.2,arc(.2,26)*.4),(.24,mains(.5,50)*np.minimum(1,T(.5)/.4)*.35)),2.4)],.85)
# one second of it working, to be played end to end: drives grinding over a bent mains hum
def work(f):
    d=1.; t=T(d); y=mains(d,f,2.8)*.4+bp(nz(d),700,2600)*(np.sin(2*np.pi*12*t)>.2)*.22
    for i in range(12):
        q=i/12+R.uniform(-.008,.008); x=click(R.choice([900,1250,1700,2300]),.008,R.uniform(.35,.8)); j=int(max(0,q)*SR); m=min(len(x),len(y)-j); y[j:j+m]+=x[:m]
    n=int(.012*SR); y[:n]*=np.linspace(0,1,n); y[-n:]*=np.linspace(1,0,n); return drive(y,2.2)
put('lk_work',[work(52)],.5,.004); put('lk_undo',[work(39)],.5,.004)
put('lk_off',[drive(add(.42,(0,slam(620,.9)),(.02,mains(.36,46)*np.exp(-T(.36)/.09)*.6),(.05,arc(.12,14)*.4)),2.)],.6)
# encrypted: every drawer locks from the bottom up, and a siren made of bent steel leans in under it
def locked():
    d=2.3; t=T(d); y=add(d,*[(.07*i,slam(330+45*i,.75+.05*i)) for i in range(8)],(.56,slam(210,2.4)),(.56,metal(.9,190,13,.2)*.8)); f=np.interp(t,[0,.5,1.5,d],[70,70,118,112]); ph=2*np.pi*np.cumsum(f)/SR
    horn=drive(np.sin(ph)+.6*np.sin(2.01*ph)+.4*np.sin(3.02*ph)*np.sin(2*np.pi*27*t),3.4)*np.clip((t-.5)/.2,0,1)*np.exp(-np.maximum(0,t-1.3)/.33); return drive(y*1.1+lp(horn,2600)*.6,1.8)
put('lk_lock',[locked()],.95)
# one beat of the lockout clock: a relay in a steel box. Played higher and faster as it runs out
put('lk_beat',[drive(add(.2,(0,click(980,.018,1.)),(0,punch(.12,300,150,.008,.022)*.9),(.03,bp(saw(.09,440),380,3000)*np.exp(-T(.09)/.03)*.3)),2.2) for _ in range(2)],.6)
# lockout: the whole cabinet shorts at once, the mains drops out of the building, and hot metal ticks in the dark
def dies():
    d=3.2; t=T(d); f=np.interp(t,[0,.1,1.1,d],[96,88,26,22]); ph=2*np.pi*np.cumsum(f)/SR; down=drive(np.sin(ph)+.7*np.sign(np.sin(2*ph)),3.)*np.exp(-t/.5)
    y=add(d,(0,gun(1.2,2.4,31,.07,.05,.006,6.,None,2.4,.7,1500,5200)*.95),(0,slam(170,3.)),(.004,metal(1.3,150,14,.26)*1.),(.0,arc(.5,150)*.95*np.exp(-T(.5)/.2)),(.62,arc(.12,30)*.4),(.94,arc(.08,16)*.3),(1.2,slam(260,.5)))
    for q in(1.5,1.72,2.1,2.2,2.7): y+=add(d,(q,click(R.uniform(1400,2600),.02,.16)))
    return drive(y+lp(down,1500)*.75,1.9)
put('lk_slam',[dies()],1.,.3)
# decrypted: the clamps let go from the top down, and the hum settles level
put('lk_open',[drive(add(1.5,*[(.06*i,slam(700-52*i,.7)) for i in range(7)],(.42,slam(300,1.5)),(.44,metal(.5,520,9,.12)*.5),(.45,mains(1.,60)*np.exp(-T(1.)/.4)*np.minimum(1,T(1.)/.05)*.4)),1.9)],.85)
# a round starting: two steel doors
put('lk_round',[drive(add(1.,(0,slam(300,1.5)),(.004,metal(.5,240,12,.1)*.6),(.21,slam(230,2.)),(.214,metal(.7,180,12,.15)*.7)),2.)],.8)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('lock.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('lock.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,round(len(x)/SR,2),b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1))
