"""Killstreaks: the gunship's rotor and cannon, the missile, the satellite sweep and the calls. Same workshop, a third strip. Run it in this folder, then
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
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('strikes.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('strikes.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1),end=' | ')
