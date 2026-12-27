"""Gun Ladder: the next gun up, a step lost, and somebody on the knife. The same workshop as guns.py, on a small strip of its own. Run it in this folder, then
ffmpeg -i ladder.wav -c:a aac -b:a 80k -movflags +faststart ladder.m4a and ffmpeg -i ladder.wav -c:a libopus -b:a 80k ladder.ogg, and put both and ladder.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(41)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
# a steel ratchet biting upwards: two teeth, a bolt slammed home, and struck bar ringing over it. Played higher on every step
def bar(d,f,dec): t=T(d); return drive((np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*2.76*t)*np.exp(-t/(dec*.5))+.3*np.sin(2*np.pi*f*5.4*t)*np.exp(-t/(dec*.25)))*np.exp(-t/dec),2.2)
put('ld_up',[drive(add(.42,(0,click(1150,.009,.8)),(.045,click(1550,.009,.9)),(.09,click(820,.028,1.5)),(.09,punch(.2,170,70,.012,.035)*1.1),(.092,bar(.32,392,.085)*.42),(.13,bar(.28,588,.075)*.36)),2.4)],.8)
# the pawl slips: teeth running backwards into a dull stop
put('ld_down',[drive(add(.5,(0,click(1500,.01,.9)),(.05,click(1150,.012,.8)),(.11,click(820,.014,.8)),(.18,punch(.28,130,46,.014,.07)*1.5),(.18,metal(.26,240,11,.05)*.8)),2.6)],.8)
# a blade drawn off a whetstone, and one low strike under it
put('ld_knife',[drive(add(1.5,(0,scrape(.42,1400,8200,260,1)*.8),(.3,bar(1.1,1244,.3)*.28),(.36,punch(.7,96,38,.02,.2)*1.7),(.36,metal(.9,130,13,.2)*.8)),2.2)],.9)
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    idx[n]=[]
    for x in v: idx[n].append([round(at/SR,5),round(len(x)/SR,4)]); strip+=[x,np.zeros(gap)]; at+=len(x)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('ladder.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('ladder.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s',{n:round(float(np.abs(v[0]).max()),2) for n,v in S.items()})
