"""What your own hits sound like in your ears: rounds into a body, into a helmet, into a shield, and the one that ends it. The same workshop as guns.py, on a strip of its own. Run it in this folder, then
ffmpeg -i hits.wav -c:a aac -b:a 80k -movflags +faststart hits.m4a and ffmpeg -i hits.wav -c:a libopus -b:a 80k hits.ogg, and put both and hits.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(53)
# a round into cloth and what is under it: a slap you feel, weight behind it, wet grit after
def meat(g=1.,low=150,dec=.03): return add(.24,(0,one(bp(nz(.06),900,4200)*E(.06,.0065))*1.0*g),(0,one(lp(nz(.14),1300)*E(.14,.016))*1.25),(.001,punch(.2,low*1.5,low*.42,.013,dec)*1.35),(.006,one(scrape(.12,500,2600,420,1)*np.exp(-T(.12)/.024))*.5))
bone=lambda: one(crackle(.07,14,1100,5200,.0022)*np.exp(-T(.07)/.02))
helm=lambda b=760: one(metal(.2,b,13,.014,.9))
cloth=lambda d=.3: one(bp(nz(d),180,1500)*np.minimum(1,T(d)/.03)*np.exp(-T(d)/.07))
put('ht_body',[drive(meat(R.uniform(.9,1.1),R.uniform(138,165)),2.8) for _ in range(5)],.85)
put('ht_head',[drive(add(.3,(0,meat(1.3,190,.024)*.8),(0,helm(R.uniform(700,820))*.75),(.003,bone()*.9)),3.) for _ in range(3)],.9)
# the last one: heavier, a beat longer, and the weight of them going down behind it
def last(h):
    x=add(.62,(0,meat(1.2,120,.055)*1.),(0,one(blast(.12,1.5))*.9),(.002,punch(.4,170,38,.03,.085)*1.25),(.004,bone()*(1. if h else .55)),(.05,one(lp(nz(.3),700)*E(.3,.06,.012))*.55),(.085,cloth()*.4))
    if h: x+=add(.62,(0,helm(560)*.95),(.006,metal(.4,410,12,.035)*.4))
    return drive(x,3.2)
put('ht_kill',[last(0) for _ in range(3)],.97); put('ht_killhead',[last(1) for _ in range(2)],.97)
# stopped by a shield: dull plate, no weight
put('ht_block',[drive(add(.18,(0,one(metal(.16,430,10,.012,.7))*.8),(0,punch(.08,320,190,.008,.014)*.6)),2.) for _ in range(3)],.6)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('hits.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('hits.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s')
for n in S:
    x=S[n][0]; P=np.abs(np.fft.rfft(x,2**17))**2; F=np.fft.rfftfreq(2**17,1/SR); b=lambda a,c:round(10*np.log10(P[(F>=a)&(F<c)].sum()/P.sum()),1); print(n,round(len(x)/SR,2),b(20,120),b(120,500),b(500,2000),b(2000,6000),b(6000,20000),'peak ms',round(np.abs(x).argmax()/SR*1000,1))
