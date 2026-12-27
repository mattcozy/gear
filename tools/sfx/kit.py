"""Smoke and the Winch Glove: a can that lets go, and a motor, a drum of steel cable and a hook on your forearm.
Same workshop, a strip of its own. Run it in this folder, then ffmpeg -i kit.wav -c:a aac -b:a 72k -movflags +faststart kit.m4a, and put kit.m4a and kit.json in src/audio."""
src=open('gear.py').read(); a=src.index("src=open("); b=src.index("# .70 s:"); exec(src[a:b]); strikes_=open('strikes.py').read(); S.clear(); R=np.random.default_rng(141)
fade=lambda x,a,b:x*np.minimum(1,T(len(x)/SR+1)[:len(x)]/a)*np.minimum(1,(len(x)/SR-T(len(x)/SR+1)[:len(x)])/b)
def gears(d,f0,f1,g=1.):
    """a small motor under load, turning a steel gear train and dragging cable over a roller"""
    t=T(d); f=np.linspace(f0,f1,len(t))*(1+.02*np.sin(2*np.pi*t*11)+.012*np.sin(2*np.pi*t*4.3)); p=np.cumsum(f)/SR; whine=np.sign(np.sin(2*np.pi*p))*.22+np.sin(2*np.pi*p*2.01)*.3+np.sin(2*np.pi*p*5.03)*.12; teeth=bp(n(d),900,4800)*np.maximum(0,np.sin(2*np.pi*p*.5))**6*1.6; low=np.sin(2*np.pi*p*.25)*.5
    return drive(lp(whine,3200)*.55+teeth+low*.6+bp(n(d),180,900)*.35*(.7+.3*np.sin(2*np.pi*p*.25)),2.4)*g
# .70 s: across the forearm, the clamp at .24, a turn of the drum, locked at .56
put('rig_winch',[drive(add(.92,(0,cloth(.2,300,2400)*.5),(.235,punch(.18,170,60,.013,.04)*1.6),(.235,latch(520,1.)),(.29,ratchet(.12,6)*.7),(.36,fade(gears(.2,70,190),.02,.05)*.6),(.56,latch(410,1.2)),(.57,metal(.2,300,8,.03,.8)*.5)),2.1)],.88)
# the charge, the cable tearing off the drum, the bite
put('winch_fire',rep(3,lambda:drive(add(.75,(0,punch(.3,190,48,.012,.06)*2.),(0,grit(.09,900,7000,.007)*1.6),(0,latch(680,.8)),(.012,scrape(.2,1100,7600,R.uniform(230,290),1)*np.exp(-T(.2)/.09)*1.2),(.02,ratchet(.12,14)*.5),(R.uniform(.085,.1),punch(.24,240,70,.012,.04)*1.5),(.092,metal(.3,R.uniform(420,520),9,.035,.8)*.8),(.1,crackle(.2,10,1600,6500,.003)*.5)),2.5)),.95)
put('winch_haul',[loop(gears(1.1,150,152),1.)],.62,.002)
put('winch_stop',rep(2,lambda:drive(add(.6,(0,fade(gears(.16,150,55),.003,.05)*.7),(.05,punch(.26,150,46,.016,.06)*1.7),(.05,latch(430,1.1)),(.06,ply(.6)),(.09,scrape(.14,700,4200,120,1)*np.exp(-T(.14)/.05)*.5)),2.3)),.88)
# let go: the hook drops out and the cable whips home
put('winch_free',[drive(add(.75,(0,latch(760,.9)),(.01,scrape(.34,1200,7200,300,1)*np.linspace(.4,1,int(.34*SR))*.8),(.03,ratchet(.3,22)*.55),(.34,metal(.2,460,8,.025,.8)*.8),(.34,latch(430,1.)),(.35,punch(.14,190,70,.01,.025))),2.2)],.8)
put('winch_miss',rep(2,lambda:drive(add(.24,(0,click(1100,.014,.9)),(.004,punch(.1,170,80,.01,.018)*.9),(.055,tick(.9)),(.09,tick(.5))),2.)),.7)
def vent():
    t=T(3.2); g=bp(n(3.2),900,8200)*np.minimum(1,t/.012)*(np.exp(-t/.3)*1.2+np.exp(-t/1.05)*.42)+bp(n(3.2),120,700)*np.minimum(1,t/.05)*np.exp(-t/.35)*1.5; flut=1+.22*np.sin(2*np.pi*np.cumsum(17+9*np.exp(-t/.5))/SR)
    return fade(drive(add(3.2,(0,punch(.4,150,42,.016,.08)*1.9),(0,latch(640,.9)),(0,grit(.08,700,6000,.008)*1.2),(.004,g*flut),(.25,crackle(1.4,26,500,3000,.005)*.4)),1.9),.0005,.8)
put('smoke_pop',[vent()],.9)
tail_=strikes_[strikes_.rindex("\ngap=int(")+1:].replace('strikes','kit'); exec(tail_)
