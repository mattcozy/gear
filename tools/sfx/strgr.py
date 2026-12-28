"""Sub-STG: its shots, and two magazines being swapped at once. The same workshop as guns.py, on a small strip of its own. Run it in this folder, then
ffmpeg -i strgr.wav -c:a aac -b:a 80k -movflags +faststart strgr.m4a, and put strgr.m4a and strgr.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(61)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
cloth=lambda d,a=500,b=3600:scrape(d,a,b,120,.9)*np.sin(np.pi*np.clip(T(d)/d,0,1))**.8
slam=lambda b=600,g=1.:drive(add(.3,(0,click(b,.03,1.2)),(0,punch(.2,150,60,.018,.04)*1.3)),2.6)*g
# a short, blunt bark: less crack than the FPSMC, more of the bolt slapping about in a tin box
put('strgr',rep(4,lambda:drive(add(.42,(0,gun(.42,.62,66,.014,.020,.0052,4.6,[(.017,980,.42,.013),(.038,720,.36,.016)],.5,.34,2100,8200)),(.016,metal(.1,1350,12,.013)*.28),(0,punch(.12,175,72,.012,.03)*.7)),1.8)),.88)
put('strgr_out',[add(.3,(0,click(1650,.012,.8)),(.015,scrape(.1,900,4600,300,1)*.45),(.09,metal(.12,620,10,.03)*.4))],.5)
put('strgr_in',[drive(add(.26,(0,scrape(.04,1100,5000,360,1)*.4),(.035,slam(760,1.1)),(.055,click(1900,.011,.6))),2.3) for _ in range(2)],.66)
put('strgr_rack',[drive(add(.3,(0,click(1250,.015,.8)),(.01,scrape(.08,900,5200,380,1)*.45),(.1,slam(820,1.15)),(.105,metal(.15,1250,9,.02)*.45)),2.2) for _ in range(2)],.7)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('strgr.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('strgr.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
