"""GEAR main theme. An original piece written note by note below and played by instruments built from scratch: no samples, no quotes from any existing score.
D minor, 84 bpm, 32 bars, and it loops without a seam because everything (echo too) is mixed on a circle."""
import numpy as np, wave
from scipy.signal import butter, sosfilt, sosfiltfilt
SR=44100; BPM=84; BEAT=60/BPM; BAR=4*BEAT; BARS=32; N=int(round(BARS*BAR*SR)); rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
dry=np.zeros((2,N)); hall=np.zeros((2,N))
def put(x,t,pan=0,gain=1,wet=.35,buf=None):
    i=int(round(t*SR))%N; x=x*gain; a=(pan+1)*np.pi/4; l,r=(np.cos(a)*x,np.sin(a)*x) if x.ndim==1 else (x[0]*np.cos(a)*1.414,x[1]*np.sin(a)*1.414); n=len(l); k=0
    while k<n: # wraps round the end of the loop
        m=min(n-k,N-i); 
        for ch,s in((0,l),(1,r)): dry[ch,i:i+m]+=s[k:k+m]*(1-wet*.5); hall[ch,i:i+m]+=s[k:k+m]*wet
        k+=m; i=0
T=2048; ph_=np.arange(T)/T
def table(fr,roll,cut,odd=1.):
    """one cycle of a band-limited saw with a softened top"""
    h=np.arange(1,max(2,min(400,int(16000/fr)))); a=h**-roll/np.sqrt(1+(h*fr/cut)**4); a[1::2]*=odd; p=rng.random(len(h))*.6; w=(a[:,None]*np.sin(2*np.pi*(h[:,None]*ph_+p[:,None]*0))).sum(0) if len(h)<500 else 0; return w/np.sqrt((a**2).sum()/2)
def osc(tab,ph): x=(ph%1)*T; i=x.astype(int); u=x-i; return tab[i%T]*(1-u)+tab[(i+1)%T]*u
def env(n,a,r,hold=None,c=1.6): t=np.arange(n)/SR; d=n/SR; e=np.minimum(1,t/a)**c; return e*np.clip((d-t)/r,0,1)**1.5
def section(m,d,bright=2200,a=.5,r=.7,v=8,det=9,vib=.0035,roll=1.05,swell=0):
    """a string section: many slightly different players on one note, spread left to right"""
    n=int(d*SR); t=np.arange(n)/SR; L=np.zeros(n);R=np.zeros(n); tb=table(f(m),roll,bright); td=table(f(m),roll+.5,bright*.4)
    for k in range(v):
        dt=rng.normal(0,det)/1200; vr=rng.uniform(4.6,5.8); drift=np.cumsum(rng.normal(0,1,n//512+2)); drift=np.interp(np.arange(n)/512,np.arange(len(drift)),drift)*.00012; ph=np.cumsum(f(m)*2**(dt)*(1+vib*np.sin(2*np.pi*vr*t+rng.random()*6)*np.minimum(1,t/.8)+drift))/SR+rng.random(); e=env(n,a*rng.uniform(.8,1.25),r); x=(osc(tb,ph)*e**1.4+osc(td,ph)*e)*.5*e; p=(k+.5)/v; L+=x*np.cos(p*np.pi/2);R+=x*np.sin(p*np.pi/2)
    out=np.stack([L,R])/np.sqrt(v); 
    if swell: out*=(1-swell)+swell*np.sin(np.clip(t/d,0,1)*np.pi)**1.2
    return out
def spic(m,d=.19,vel=1):
    """a short bow stroke"""
    n=int((d+.10)*SR); t=np.arange(n)/SR; out=np.zeros((2,n)); tb=table(f(m),.95,1500+2600*vel); 
    for k in range(5): ph=f(m)*2**(rng.normal(0,7)/1200)*t+rng.random(); s=rng.uniform(0,.009); e=np.clip((t-s)/.011,0,1)*np.exp(-np.clip(t-s,0,9)/(.075+.03*vel)); x=osc(tb,ph)*e; p=(k+.5)/5; out[0]+=x*np.cos(p*np.pi/2); out[1]+=x*np.sin(p*np.pi/2)
    nz=sosfilt(butter(2,[1500,5200],'band',fs=SR,output='sos'),rng.normal(0,1,n))*np.exp(-t/.016)*.10*vel; return (out/2.2+nz)*np.clip((n/SR-t)/.03,0,1)
def brass(m,d,power=1.,a=.22,r=.6,v=4,growl=0):
    """horns and trombones: the louder they get, the brighter they burn"""
    n=int(d*SR); t=np.arange(n)/SR; e=env(n,a,r,c=1.2)*(1-.18*np.clip(t/d,0,1)); fr=f(m); tabs=[table(fr,1.5,c) for c in(420,1100,3000*power+200)]; out=np.zeros((2,n))
    for k in range(v): ph=np.cumsum(fr*2**(rng.normal(0,5)/1200)*(1-.012*np.exp(-t/.05)+.0022*np.sin(2*np.pi*5.1*t+k)*np.clip(t-.5,0,1)))/SR+rng.random(); b=np.clip(e*power,0,1.2); x=osc(tabs[0],ph)*(1-b*.55)+osc(tabs[1],ph)*b*.75+osc(tabs[2],ph)*np.clip(b-.35,0,1)*.85; p=(k+.5)/v; out[0]+=x*np.cos(p*np.pi/2)*e; out[1]+=x*np.sin(p*np.pi/2)*e
    out/=np.sqrt(v)
    if growl: out=np.tanh(out*(1+growl*3))/(1+growl*.9)
    return out
def drum(kind='taiko',vel=1):
    d=2.4 if kind=='deep' else 1.3; n=int(d*SR); t=np.arange(n)/SR; f0,f1,k,dec=dict(taiko=(118,62,.035,.30),deep=(82,37,.07,.75),frame=(190,118,.02,.13))[kind]; ph=np.cumsum(f1+(f0-f1)*np.exp(-t/k))/SR; x=np.sin(2*np.pi*ph)*np.exp(-t/dec)+.35*np.sin(2*np.pi*ph*1.59+1)*np.exp(-t/(dec*.35)); sk=sosfilt(butter(2,[180,2600 if kind!='frame' else 4200],'band',fs=SR,output='sos'),rng.normal(0,1,n))*np.exp(-t/(.022 if kind!='deep' else .05))*.55; y=np.tanh((x+sk)*1.5*vel)*vel; w=int(.012*SR); y[-w*8:]*=np.linspace(1,0,w*8); return y
def felt(m,vel=.7,d=4.6):
    """a soft, close piano"""
    n=int(d*SR); t=np.arange(n)/SR; fr=f(m); x=np.zeros(n)
    for h in range(1,14): fh=fr*h*np.sqrt(1+.00035*h*h); x+=np.sin(2*np.pi*fh*t+rng.random()*.4)*h**-1.75*np.exp(-t*(.55+.38*h)*(fr/300)**.35)*np.exp(-(h*fr/2400)**2*(1.1-vel)); 
    th=sosfilt(butter(2,900,fs=SR,output='sos'),rng.normal(0,1,n))*np.exp(-t/.014)*.22; return (x*np.clip(t/.004,0,1)+th)*vel*np.clip((d-t)/.6,0,1)
def ratchet(hi=1,vel=1):
    """the clock in this theme is a machine: a small steel pawl dropping into a gear"""
    n=int(.16*SR); t=np.arange(n)/SR; x=sum(a*np.sin(2*np.pi*q*hi*t+rng.random())*np.exp(-t/dc) for q,a,dc in((2130,.6,.012),(3370,.5,.009),(5210,.4,.007),(1240,.35,.02),(7900,.2,.004))); return (x+rng.normal(0,1,n)*np.exp(-t/.0018)*.5)*vel
def choir(m,d,a=1.6,r=1.6):
    x=section(m,d,3800,a,r,9,11,.006,.9); y=0
    for c,bw,g in((560,130,1.),(980,170,.7),(2500,320,.22),(3300,400,.10)): y=y+sosfilt(butter(2,[c-bw/2,c+bw/2],'band',fs=SR,output='sos'),x,axis=1)*g
    return y*1.9
def rise(d):
    n=int(d*SR); t=np.arange(n)/SR; u=t/d; x=np.zeros((2,n)); w=rng.normal(0,1,(2,n)); lo=sosfilt(butter(2,[300,900],'band',fs=SR,output='sos'),w,axis=1); hi=sosfilt(butter(2,[1800,7000],'band',fs=SR,output='sos'),w,axis=1); return (lo*u**2+hi*u**5*.8)*np.clip((d-t)/.03,0,1)
def braam(root,d=4.6,vel=1):
    """the wall of low brass"""
    x=0
    for m,g in((root,1.),(root+12,.8),(root+19,.42),(root+24,.30)): x=x+brass(m,d,1.15,.045,2.4,4,.55)*g
    n=x.shape[1]; t=np.arange(n)/SR; sub=np.sin(2*np.pi*np.cumsum(f(root)*(1+.10*np.exp(-t/.09)))/SR)*np.exp(-t/1.7); return (x*.62*(.55+.45*np.exp(-t/1.1))+sub*.75)*vel
# ---- the music. Eight bars of harmony, four times over, each time carrying more ----
#        Dm(add9)      Dm/F        Bb maj7      Bb/D       Gm6         Gm/Bb       Eb/G        A sus -> A
CH=[(38,[57,62,64]),(41,[57,62,65]),(34,[57,62,65]),(38,[58,62,65]),(31,[58,62,64]),(34,[58,62,67]),(31,[58,63,67]),(33,[57,62,64])]
TUNE=[(0,3,69),(3,1,70),(4,2,69),(6,2,76),(8,3,77),(11,1,76),(12,4,74),(16,2,70),(18,2,74),(20,3,79),(23,1,77),(24,4,75),(28,2,74),(30,2,73)]
bar=lambda s,b:(s*8+b)*BAR
for s in range(4):
    lift=[.35,.62,1.,.80][s]
    for b,(lo,up) in enumerate(CH):
        t=bar(s,b); fade=1 if not(s==3 and b>=4) else [.7,.5,.36,.28][b-4]
        # bass and drone
        put(section(lo,BAR*1.12,520,.7,.9,6,6,.002,1.3),t,0,.30*(.6+.4*lift)*fade,.22); 
        n=int(BAR*1.1*SR); tt=np.arange(n)/SR; put(np.sin(2*np.pi*f(26)*tt)*env(n,.8,.8)*(1+.12*np.sin(2*np.pi*.4*tt)),t,0,.13*fade,.0)
        # held strings, a little fuller each time round
        for k,m in enumerate(up):
            mm=61 if (b==7 and m==62) else m # the suspension falls to C sharp half way through the last bar
            if b==7 and m==62: put(section(62,BAR*.62,1500+900*lift,.6,.5),t,-.3,.10*(.7+lift)*fade,.5); put(section(61,BAR*.6,1500+900*lift,.35,.6),t+BAR*.5,-.3,.10*(.7+lift)*fade,.5)
            else: put(section(m,BAR*1.16,1300+1300*lift,.8,.9,swell=.25),t,(k-1)*.45,.078*(.7+lift)*fade,.5)
        if s in(2,): 
            for m in up[:3]:
                q=m+12 if m<62 else m
                if b==7 and m==62: put(choir(q,BAR*.6),t,0,.10,.7); put(choir(q-1,BAR*.7,.7),t+BAR*.5,0,.10,.7)
                else: put(choir(q,BAR*1.2),t,0,.10*fade,.7)
        if s==2 or (s==3 and b<4):
            for m,g in((lo+12,.30),(up[0]-12,.16),(up[1]-12,.16)):
                if b==7 and m==50: put(brass(50,BAR*.55,.78,.28,.4),t,.15,g*.62,.4); put(brass(49,BAR*.55,.78,.2,.7),t+BAR*.5,.15,g*.62,.4)
                else: put(brass(m,BAR*1.02,.78,.28,.7),t,.15,g*.62,.4)
        # the running figure: eight to the half bar, leaning on its first note. Low strings answer high ones
        if (s==0 and b>=4) or s in(1,2) or (s==3 and b<6):
            c=[lo+24 if lo+24<60 else lo+12]+up; fig=[c[1],c[2],c[1],c[3],c[2],c[1],c[2],c[3]] if b%2==0 else [c[1],c[3],c[2],c[1],c[3],c[2],c[1],c[2]]; g0=[.055+.018*(b-4),.13,.165,.13][s]*fade
            for i in range(16):
                m=fig[i%8]; m=61 if (b==7 and i>=8 and m==62) else m; ac=1. if i%8==0 else .82 if i%8 in(3,6) else .55; tj=t+i*BEAT/4+rng.normal(0,.0035); put(spic(m,vel=ac*(.6+.4*lift)),tj,-.35,g0*ac,.28)
                if s>=1 and i%2==0: put(spic(c[0]-(12 if c[0]>50 else 0),.22,ac*.9),tj,.35,g0*1.15*ac,.2)
                if s==2: put(spic(m+12,vel=ac),tj+.004,.45,g0*.5*ac,.34)
    # the tune: alone on the piano, then the violins take it, then the horns, then the piano is left with it
    for st,ln,m in TUNE:
        t=bar(s,0)+st*BEAT; d=ln*BEAT
        if s==0: put(felt(m,.62),t+.01,.12,.38,.5); put(felt(m-12,.4),t+.018,-.12,.12,.5)
        if s==1: put(section(m,d*1.12+.25,2700,.22,.45,8,8,.0055),t,-.25,.27,.5); put(section(m-12,d*1.12+.25,1900,.25,.45,6,8,.005),t,.25,.15,.45); put(felt(m,.4),t,.1,.10,.5)
        if s==2: put(brass(m-12,d*1.06+.12,1.,.09,.35,5),t,.2,.34,.42); put(brass(m-24,d*1.06+.12,.85,.10,.35,3),t,-.2,.20,.35); put(section(m+12,d*1.12+.3,4200,.16,.45,9,9,.006),t,-.3,.15,.5); put(section(m,d*1.12+.3,3300,.18,.45,8,9,.006),t,.3,.18,.5)
        if s==3 and st<16: put(section(m,d*1.12+.3,2500,.25,.5,8,8,.005),t,-.2,.20,.5); put(brass(m-12,d+.2,.6,.16,.45,4),t,.2,.18,.5)
        if s==3 and st>=16: put(felt(m,.5),t+.01,.1,.26,.55)
    # the machine
    for b in range(8):
        for i in range(8 if s in(1,2) else 4):
            stp=BEAT/2 if s in(1,2) else BEAT; q=1 if i%2==0 else .8; put(ratchet(1. if i%4==0 else .84,q),bar(s,b)+i*stp,.5 if i%2 else -.5,(.030 if s!=2 else .036)*(1 if not(s==3 and b>5) else .8),.22)
# drums
for b in range(8):
    t=bar(1,b)
    for bt,v,k in((0,.75,'deep'),(2.5,.45,'taiko')) if b<4 else ((0,.8,'deep'),(1.5,.45,'taiko'),(2.5,.55,'taiko'),(3.5,.4,'taiko')): put(drum(k,v),t+bt*BEAT,rng.uniform(-.2,.2),.42,.32)
    t=bar(2,b)
    for bt,v,k in((0,1,'deep'),(.75,.5,'taiko'),(1.5,.72,'taiko'),(2,.85,'deep'),(2.75,.5,'taiko'),(3,.7,'taiko'),(3.5,.6,'taiko')): put(drum(k,v),t+bt*BEAT+rng.normal(0,.003),rng.uniform(-.35,.35),.44,.30)
    for i in range(16):
        if i%4: put(drum('frame',.35+.2*(i%4==2)),t+i*BEAT/4+rng.normal(0,.003),.4 if i%2 else -.4,.11,.25)
    if b<4:
        t=bar(3,b)
        for bt,v,k in((0,.95,'deep'),(1.5,.5,'taiko'),(2.5,.6,'taiko')): put(drum(k,v),t+bt*BEAT,rng.uniform(-.2,.2),.40,.32)
for i in range(12): put(drum('taiko',.3+.055*i),bar(2,0)-BEAT*2+i*BEAT/6,rng.uniform(-.4,.4),.34,.3)
# low brass walls at the turns, and the air drawn in before them
for t,m,v in((bar(1,0),26,.55),(bar(2,0),26,1.),(bar(2,4),31,.85),(bar(3,0),26,.95),(bar(3,4),31,.38)): put(braam(m,5.2,v),t,0,.40,.42)
put(rise(BAR*2),bar(2,0)-BAR*2,0,.055,.5); put(rise(BAR),bar(1,0)-BAR,0,.028,.5); put(rise(BAR),bar(3,0)-BAR,0,.035,.5)
# ---- the room: a very large hall, folded round the loop ----
L=int(5.2*SR); t=np.arange(L)/SR; ir=np.zeros((2,N))
for ch in range(2):
    w=rng.normal(0,1,L); x=0
    for lo,hi,rt in((60,300,3.6),(300,1200,3.3),(1200,4000,2.3),(4000,11000,1.2)): x=x+sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),w)*np.exp(-6.9*t/rt)
    x*=np.clip((t-.022)/.06,0,1)
    for _ in range(9): x[int(rng.uniform(.018,.085)*SR)]+=rng.uniform(-5,5)
    ir[ch,:L]=x/np.sqrt((x**2).sum())
wet=np.stack([np.fft.irfft(np.fft.rfft(hall[c]*.85+hall[1-c]*.15)*np.fft.rfft(ir[c]),N) for c in range(2)])
mix=dry+wet*1.05
# master, still on the circle: filter through FFT so the join stays clean
F=np.fft.rfftfreq(N,1/SR); eq=1/np.sqrt(1+(28/np.maximum(F,1e-3))**6); db=lambda c,w,g:10**(g/20*np.exp(-(np.log2(np.maximum(F,1)/c)/w)**2)); eq=eq*db(300,.8,-2.4)*db(3200,1.1,3.2)*db(8000,1.2,4.5)*db(55,.6,1.); mix=np.fft.irfft(np.fft.rfft(mix)*eq,N)
e=np.sqrt(np.maximum(np.fft.irfft(np.fft.rfft((mix**2).mean(0))*np.exp(-(F/1.2)**2),N),1e-9)); g=(e/np.percentile(e,97)); mix*=np.maximum(g,.05)**-.28 # slow levelling, so the quiet part can be heard on a phone
mix/=np.percentile(np.abs(mix),99.7); mix=np.tanh(mix*.92)*.88
sec=lambda a,b:20*np.log10(np.sqrt((mix[:,int(a*BAR*SR):int(b*BAR*SR)]**2).mean()))
print('length',N/SR,'loudness by section',[round(sec(i,i+4),1) for i in range(0,32,4)],'peak',np.abs(mix).max().round(3),'join step',np.abs(mix[:,0]-mix[:,-1]).max().round(4),'typical step',np.abs(np.diff(mix)).mean().round(4))
P=(np.abs(np.fft.rfft(mix.mean(0)))**2); print({f'{a}-{b}Hz':round(10*np.log10(P[(F>=a)&(F<b)].sum()/P.sum()),1) for a,b in((20,60),(60,120),(120,300),(300,1000),(1000,3000),(3000,8000),(8000,16000))})
with wave.open('/home/claude/music/theme.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T*32767).astype('<i2').tobytes())

pad=int(.5*SR); out=np.concatenate([mix[:,-pad:],mix,mix[:,:pad]],1) # half a second of overlap each side, so no player can click at the join
with wave.open('/home/claude/music/padded.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out.T*32767).astype('<i2').tobytes())
