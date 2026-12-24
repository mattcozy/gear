"""GEAR in-match music: three ways a match can open, the last half minute, winning, losing, a new level and a prestige. Original pieces, played by the theme's own instruments.
Each match opener has its big hit exactly 3 seconds in, when the countdown ends. Run it anywhere: it writes src/audio/cues/*.m4a (needs ffmpeg)."""
import os,subprocess,sys
H=os.path.dirname(os.path.abspath(__file__)); exec(open(H+'/theme.py').read().split('# ---- the music.')[0]); OUT=H+'/../../src/audio/cues'; os.makedirs(OUT,exist_ok=True); rng=np.random.default_rng(19)
def ir_(n):
    L=int(4.6*SR); t=np.arange(L)/SR; ir=np.zeros((2,n))
    for ch in range(2):
        w=rng.normal(0,1,L); x=0
        for lo,hi,rt in((60,300,3.2),(300,1200,3.),(1200,4000,2.1),(4000,11000,1.1)): x=x+sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),w)*np.exp(-6.9*t/rt)
        x*=np.clip((t-.02)/.05,0,1); ir[ch,:L]=x/np.sqrt((x**2).sum())
    return ir
def new(sec):
    global N,dry,hall,LEN; LEN=sec; N=int((sec+5)*SR); dry=np.zeros((2,N)); hall=np.zeros((2,N))
def save(name,loud,out=1.5):
    """room, tone, a gentle fade at the end, and one agreed loudness"""
    ir=ir_(N); wet=np.stack([np.fft.irfft(np.fft.rfft(hall[c]*.85+hall[1-c]*.15)*np.fft.rfft(ir[c]),N) for c in range(2)]); mix=dry+wet; F=np.fft.rfftfreq(N,1/SR); db=lambda c,w,g:10**(g/20*np.exp(-(np.log2(np.maximum(F,1)/c)/w)**2)); eq=1/np.sqrt(1+(30/np.maximum(F,1e-3))**6)*db(300,.8,-2.4)*db(3200,1.1,2.6)*db(8000,1.2,3.5); mix=np.fft.irfft(np.fft.rfft(mix)*eq,N)[:,:int(LEN*SR)]
    n=mix.shape[1]; k=int(out*SR); mix[:,-k:]*=np.cos(np.linspace(0,np.pi/2,k))**1.5; mix[:,:220]*=np.linspace(0,1,220); r=np.sqrt(np.convolve((mix**2).mean(0),np.ones(SR)/SR,'valid')[::2000].max()); mix=np.tanh(mix*10**(loud/20)/r*1.05)*.95
    w=f'/tmp/{name}.wav'
    with wave.open(w,'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((mix.T*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','aac','-b:a','96k','-movflags','+faststart',f'{OUT}/{name}.m4a'],check=True); R=lambda a,b:round(20*np.log10(np.sqrt((mix[:,int(a*SR):int(b*SR)]**2).mean())+1e-6),1); print(name,round(n/SR,1),'s  peak',round(float(np.abs(mix).max()),2),' every 3 s:',[R(i,min(i+3,LEN)) for i in range(0,int(LEN)-1,3)],flush=True)
def drone(m,t,d,g): n=int(d*SR); tt=np.arange(n)/SR; put(np.sin(2*np.pi*f(m)*tt)*env(n,1.2,1.6)*(1+.15*np.sin(2*np.pi*.5*tt)),t,0,g,0); put(section(m+12,d,480,1.,1.4,6,7,.002,1.3),t,0,g*1.6,.25)
def tremolo(m,d,a=.6,r=.8,rate=11,bright=2600): x=section(m,d,bright,a,r,7,12,.003,.95); t=np.arange(x.shape[1])/SR; return x*(.45+.55*np.abs(np.sin(np.pi*rate*t+.4*np.sin(2*np.pi*.7*t))))
def pizz(m,vel=1): n=int(.5*SR); t=np.arange(n)/SR; return (sum(np.sin(2*np.pi*f(m)*h*t+h)*h**-1.3*np.exp(-t*(9+5*h)) for h in range(1,8))+rng.normal(0,1,n)*np.exp(-t/.002)*.25)*vel

# 1. Deploy: a machine clock, a low figure in the strings, and horns that only say five notes. D minor, 120
new(23); B=.5; drone(26,0,21,.15)
for i in range(38): put(ratchet(1. if i%4==2 else .84,.9 if i%2==0 else .6),i*B,.45 if i%2 else -.45,.045*(1 if i<26 else max(0,1-(i-26)/12)),.3)
for t,m in((.0,62),(1.5,64),(2.25,69)): put(felt(m,.5),t,.1,.34,.6); put(felt(m-12,.35),t+.01,-.1,.14,.6)
put(rise(2.6),.4,0,.06,.5); put(braam(26,5.,.62),3,0,.36,.5); put(drum('deep',.9),3,0,.55,.4)
for b,(lo,c) in enumerate([(38,(50,57,53)),(34,(50,58,53)),(31,(50,58,55)),(33,(49,57,52)),(38,(50,57,53)),(34,(50,58,53)),(38,(50,57,53)),(38,(50,57,50))]):
    t=3+b*2; k=[1,1,1,1,.95,.75,.5,.28][b]; fig=[c[0],c[0],c[1],c[0],c[2],c[0],c[1],c[2]]
    for i in range(16): ac=1. if i%8==0 else .8 if i%8 in(3,6) else .5; put(spic(fig[i%8],vel=ac),t+i*.125+rng.normal(0,.003),-.3,.17*ac*k,.28); (i%4==0) and put(spic(lo,.24,ac),t+i*.125,.3,.2*k,.2)
    for m in c: put(section(m+12,2.3,1500,.5,.7,swell=.3),t,rng.uniform(-.4,.4),.055*k,.5)
    if b<6: put(drum('taiko',.55),t+.75,-.2,.32*k,.35); put(drum('taiko',.45),t+1.5,.25,.3*k,.35); b and put(drum('deep',.6),t,0,.36*k,.35)
for t,d,m in((7,1.4,62),(8.5,.45,64),(9,1.9,69),(11,1.4,67),(12.5,2.6,65)): put(brass(m-12,d+.25,.75,.12,.5,5),t,.2,.27,.5); put(brass(m-24,d+.25,.6,.14,.5,3),t,-.2,.15,.45)
save('open1',-20,4)

# 2. Static: somebody is listening. Crooked sevens on low piano and plucked strings, a cold tremolo above. E, 96
new(23); B=60/96; drone(28,0,21,.13)
for t in(0,.62,1.9,2.5): put(felt(40,.55,2.2),t,-.2,.34,.4); put(felt(41,.3,1.6),t+.012,-.15,.1,.4)
put(tremolo(76,5.4,1.6,1.4,12),0,.35,.05,.6); put(tremolo(77,3.2,1.4,1.,13),.8,-.35,.038,.6); put(rise(1.8),1.2,0,.045,.5)
put(drum('deep',.85),3,0,.5,.45); put(braam(28,4.4,.42),3,0,.3,.5); st=B/2; t=3; k=0
pat=[40,0,47,40,0,43,41]; j=0
while t<19.5:
    u=min(1,max(0,(19.5-t)/6)); m=pat[j%7]+(0 if (j//14)%2==0 else -4)
    if pat[j%7]: put(pizz(m+12,.9 if j%7==0 else .6),t,.25,.26*u,.35); put(felt(m,.6 if j%7==0 else .4,1.4),t,-.25,.26*u,.35)
    if j%7 in(0,4): put(drum('frame',.6 if j%7 else .8),t,.1,.2*u,.35)
    if j%14==0: put(drum('deep',.55),t,0,.34*u,.4)
    put(ratchet(.7 if j%2 else .92,.5),t,.5 if j%2 else -.5,.03*u,.3); t+=st; j+=1
for t,d,ms in((5.2,4.6,(71,76)),(9.6,4.6,(70,75)),(14,5.4,(71,76))):
    for q,m in enumerate(ms): put(tremolo(m,d,1.1,1.6,11+q),t,(-.4,.4)[q],.05,.6)
for t,m in((7.4,64),(8.1,65),(8.7,59),(12.,63),(12.7,64),(13.3,58),(16.6,64)): put(felt(m,.55),t,.15,.3,.7); put(section(m-12,1.6,1200,.3,.8),t,-.3,.08,.5)
save('open2',-20.5,4)

# 3. Rooftop: wide and heavy. Slow horns over quick strings, a choir far behind. C sharp minor, 132
new(23); B=60/132; drone(25,0,21,.15); put(choir(68,3.6,1.4,.8),0,0,.12,.8); put(choir(61,3.6,1.4,.8),0,.2,.1,.8)
for i in range(6): put(drum('taiko',.25+.09*i),3-B*2+i*B/3,rng.uniform(-.4,.4),.3,.4)
put(rise(2.8),.2,0,.055,.5); put(braam(25,5.2,.7),3,0,.36,.5); put(drum('deep',1),3,0,.55,.4); bar3=B*4
for b,(lo,c) in enumerate([(37,(56,61,64)),(33,(57,61,64)),(40,(56,59,64)),(35,(54,59,63)),(37,(56,61,64)),(33,(57,61,64)),(37,(56,61,64)),(37,(56,61,64)),(37,(56,61,61))]):
    t=3+b*bar3; k=[1,1,1,1,1,.8,.55,.35,.18][b]
    for i in range(12): m=[c[0],c[1],c[2],c[1],c[0],c[1]][i%6]; ac=1. if i%6==0 else .7 if i%3==0 else .5; put(spic(m,vel=ac*.9),t+i*bar3/12+rng.normal(0,.003),.35,.15*ac*k,.32)
    put(section(lo,bar3*1.1,600,.2,.6,6,6,.002,1.2),t,0,.26*k,.25); put(drum('deep',.7),t,0,.4*k,.35); put(drum('taiko',.6),t+B*1.5,-.2,.32*k,.35); put(drum('taiko',.5),t+B*3,.25,.3*k,.35)
    if b>=2: put(choir(c[2]+(12 if c[2]<62 else 0),bar3*1.15,.6,.8),t,0,.075*k,.75)
for b,d,m in((2,1.4,64),(3.5,.5,63),(4,1.9,61),(6,1,56),(7,1,59),(8,3.4,61)): put(brass(m-12,d*B*2,.85,.16,.6,5),3+bar3+b*B*1.5,.15,.26,.5); put(brass(m-24,d*B*2,.7,.18,.6,3),3+bar3+b*B*1.5,-.15,.16,.45)
save('open3',-20,4)

# 4. The last half minute: the clock, then a pulse, then everything leaning forward. It climbs a step every eight seconds
new(33); B=.5
for i in range(64): put(ratchet(1.1 if i%2==0 else .9,1 if i%2==0 else .6),i*B,.4 if i%2 else -.4,.06,.25)
for s,(lo,c) in enumerate([(38,(50,57)),(39,(51,58)),(41,(53,60)),(43,(55,62))]):
    t=s*8; put(section(lo-12,8.6,500,1.2,1.,6,6,.002,1.3),t,0,.34,.25)
    for i in range(64):
        if s==0 and i<16: continue
        ac=1. if i%8==0 else .75 if i%8 in(3,6) else .45; put(spic(c[0] if i%8 not in(3,6) else c[1],vel=ac),t+i*.125,-.25 if i%2 else .25,(.1+.035*s)*ac,.25)
    if s: 
        for m in c: put(tremolo(m+12+(12 if s==3 else 0),8.4,2.,.8,12,2200+500*s),t,rng.uniform(-.4,.4),.05+.015*s,.5)
    for q in range(8): 
        if s>=1: put(drum('deep',.45+.12*s),t+q,0,.26,.35)
        if s>=2: put(drum('taiko',.5),t+q+.375,-.25,.26,.35); put(drum('taiko',.4),t+q+.75,.25,.24,.35)
put(rise(7.6),24,0,.09,.5); put(braam(31,3.,.5),24,0,.3,.5)
save('last',-19,1.2)

# 5. Won: three wide chords that open into the major, over the clock's five notes. It doesn't gloat
new(12); 
for t,d,lo,c in((0,1.7,34,(58,62,65)),(1.6,1.7,36,(60,64,67)),(3.2,7.2,38,(57,62,66))):
    put(braam(lo-12,d+1.4,.55 if t<3 else .8),t,0,.3,.5); put(drum('deep',.9),t,0,.5,.4)
    for m in c: put(section(m,d+.8,2600,.12,1.6 if t>3 else .5,8,9,.005),t,rng.uniform(-.45,.45),.13,.5); put(brass(m-12,d+.5,.9,.07,1.6 if t>3 else .4,4),t,rng.uniform(-.3,.3),.14,.45)
for i in range(6): put(drum('taiko',.3+.1*i),3.2-1+i/6,rng.uniform(-.4,.4),.32,.4)
for t,d,m in((3.7,.5,69),(4.2,.5,74),(4.7,1.2,76),(5.9,3.8,78)): put(section(m,d+.5,3600,.12,.8,8,9,.006),t,-.25,.17,.55); put(brass(m-12,d+.3,.95,.08,.7,5),t,.2,.2,.5)
put(choir(74,5.6,1.2,2.4),3.6,0,.1,.8); save('won',-18,3)

# 6. Lost: the same five notes alone on the piano, falling the other way, with the floor going out underneath
new(12); drone(26,0,10.5,.16); put(drum('deep',.8),0,0,.5,.5); put(braam(26,4.2,.4),0,0,.28,.5)
for t,m,v in((.9,69,.6),(1.9,65,.55),(2.7,64,.5),(4.1,62,.55),(6.3,57,.45)): put(felt(m,v),t,.1,.44,.65); put(felt(m-12,v*.6),t+.012,-.1,.17,.6)
for t,d,ms in((.4,3.8,(58,62,67)),(4.,6.4,(57,62,65))):
    for m in ms: put(section(m,d,1300,1.2,2.2,8,9,.005),t,rng.uniform(-.45,.45),.085,.6)
save('lost',-20,3.5)

# 7. A new level: four rising notes that land, short enough to hear twenty-nine times an hour
new(5.4); put(rise(.9),0,0,.05,.4)
for i,(t,m) in enumerate(((.1,62),(.36,69),(.62,74),(.92,78))): put(felt(m,.65),t,-.3+i*.2,.4,.55); put(spic(m-12,vel=.8),t,.3-i*.2,.16,.35)
put(drum('deep',.75),.92,0,.45,.35)
for m in(50,57,62,66): put(section(m,3.6,2200,.12,2.,7,9,.005),.92,rng.uniform(-.4,.4),.12,.5)
put(brass(50,2.6,.8,.06,1.6,5),.92,0,.26,.45); put(brass(38,2.6,.7,.06,1.6,3),.92,0,.22,.4); save('level',-19,2)

# 8. Prestige: the level's four notes at full size, once every thirty levels
new(10.5); put(rise(2.),0,0,.09,.5)
for i in range(9): put(drum('taiko',.25+.08*i),.65+i*.15,rng.uniform(-.4,.4),.34,.4)
for t,lo,c,d in((2,26,(57,62,65),1.6),(3.5,34-12,(58,62,65),1.6),(5,26,(57,62,66),5)):
    put(braam(lo if lo>23 else lo+12,d+1.2,.75),t,0,.32,.5); put(drum('deep',1),t,0,.55,.4)
    for m in c: put(section(m,d+.8,2800,.1,1.8 if t==5 else .5,8,9,.005),t,rng.uniform(-.45,.45),.12,.5); put(choir(m+12,d+.6,.3,1.6 if t==5 else .5),t,rng.uniform(-.3,.3),.07,.75)
for t,m in((2,62),(2.75,69),(3.5,74),(4.25,76),(5,78)): put(brass(m-12,1.1 if t<5 else 3.6,1.,.06,.5 if t<5 else 1.8,5),t,.15,.26,.5); put(section(m,1.1 if t<5 else 3.8,3800,.1,.5 if t<5 else 1.8,8,9,.006),t,-.2,.16,.55)
save('prestige',-17.5,3)
