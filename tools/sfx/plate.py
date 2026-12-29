"""Mag Plate and Pulse Glasses: knuckles, a charged glove, a square of magnetic floor, and a pair of glasses that listen through walls.
Same workshop, a strip of its own. Run it in this folder, then ffmpeg -i plate.wav -c:a aac -b:a 72k -movflags +faststart plate.m4a and ffmpeg -i plate.wav -c:a libopus -b:a 64k plate.ogg, and put plate.m4a, plate.ogg and plate.json in src/audio.
The rig_ sounds are cut to the gestures: every hit lands on the frame the hand does."""
src=open('gear.py').read(); a=src.index("src=open("); b=src.index("# .70 s:"); exec(src[a:b]); strikes_=open('strikes.py').read(); S.clear(); R=np.random.default_rng(227)
i=strikes_.index("def whirl("); exec(strikes_[i:strikes_.index("put('powerdown'")])
fade=lambda x,a,b:x*np.minimum(1,T(len(x)/SR+1)[:len(x)]/a)*np.minimum(1,(len(x)/SR-T(len(x)/SR+1)[:len(x)])/b)
# one knuckle: a dry pop in a closed fist
pop=lambda g=1.:drive(add(.08,(0,hp(grit(.05,1800,7000,.0025),900)*1.4),(0,punch(.05,520,260,.004,.006)*.5)),2.)*g
def charge(d,a,b):
    """a coil in the glove filling up: a mains buzz that climbs, with sparks on top"""
    t=T(d); k=t/d; fr=a*(b/a)**k; p=2*np.pi*np.cumsum(fr)/SR; return fade((np.tanh(3*np.sin(p))*.4+np.tanh(2*np.sin(p*2.003))*.2)*(.3+.7*k)+bp(n(d),1200,6000)*.18*k+arcs(d,int(6+18*d))*.3*k,.02,.03)
def field(d,g=1.):
    """a magnet slapped on to steel: a hard low clamp, a ring, and the hum of the floor taking it"""
    t=T(d); h=np.tanh(4*np.sin(2*np.pi*58*t))*.35+np.tanh(2*np.sin(2*np.pi*116.5*t))*.18; return drive(add(d,(0,punch(.5,150,38,.02,.12)*2.),(0,click(520,.04,1.1)),(0,metal(.9,182,11,.16,.8)*.55),(.01,h*np.exp(-t/(d*.4))*np.minimum(1,t/.03)),(.02,arcs(.5,18)*.45)),2.3)*g
# .90 s: three knuckles at .10, .17 and .23, the glove charging from .28, the swipe at .60, the floor takes it at the end
put('rig_plate',[drive(add(1.35,(0,cloth(.14,300,2400)*.4),(.1,pop()),(.17,pop(.85)),(.23,pop(1.1)),(.28,charge(.34,70,190)*.9),(.6,cloth(.22,400,5200)*1.2),(.6,hiss(.24,900,6000,.03,.18)*.5),(.86,field(.5,.9))),2.)],.85)
put('plate_down',[field(1.)],.85)
put('plate_caught',rep(3,lambda:drive(add(.6,(0,punch(.22,130,48,.014,.05)*1.5),(0,click(R.uniform(440,560),.03,.9)),(.005,arcs(.25,14)*.7),(.01,np.tanh(4*np.sin(2*np.pi*R.uniform(52,62)*T(.5)))*np.exp(-T(.5)/.16)*.4)),2.2)),.8)
put('plate_gone',[drive(add(1.,(0,click(420,.03,.7)),(.01,whirl(.8,160,30,False)*.6),(.02,arcs(.3,10)*.35)),2.)],.7)
# .60 s: the hand up, the arms clicked open at .14, on your face at .36, the lenses wake at .46
put('rig_specs',[drive(add(.9,(0,cloth(.16,300,2600)*.4),(.14,click(1700,.012,.6)),(.16,click(1500,.01,.4)),(.36,punch(.08,260,120,.008,.016)*.6),(.36,click(1200,.014,.5)),(.46,fade(np.sin(2*np.pi*np.cumsum(300+900*np.minimum(1,T(.3)/.25))/SR)*.12,.02,.1)),(.46,arcs(.12,5)*.15)),1.7)],.6)
def sonar():
    """a pulse through the walls: a soft low push and a thin shimmer running out from you"""
    t=T(1.2); low=np.sin(2*np.pi*np.cumsum(140*np.exp(-t/.25)+48)/SR)*np.exp(-t/.3)*np.minimum(1,t/.01); air=bp(n(1.2),2000,7000)*np.minimum(1,t/.02)*np.exp(-t/.18)*.3; ring=np.sin(2*np.pi*1180*t+.8*np.sin(2*np.pi*6*t))*np.exp(-t/.4)*np.minimum(1,t/.004)*.12
    return drive(low*1.3+air+ring,1.6)
put('specs_pulse',rep(2,sonar),.7)
put('specs_off',[drive(add(.4,(0,click(1300,.012,.5)),(.02,fade(np.sin(2*np.pi*np.cumsum(1100-800*np.minimum(1,T(.2)/.2))/SR)*.1,.01,.08))),1.6)],.5)
tail_=strikes_[strikes_.rindex("\ngap=int(")+1:].replace('strikes','plate'); exec(tail_)
