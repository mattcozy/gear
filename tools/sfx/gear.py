"""The six newer GEAR: a shield that ratchets open, a drone with a roll of screen, a cloth hood, a palm on the floor, builder's foam and an arm on your back.
Same workshop, a fourth strip. Run it in this folder, then ffmpeg -i gear.wav -c:a aac -b:a 72k -movflags +faststart gear.m4a, and put gear.m4a and gear.json in src/audio.
The rig_ sounds are cut to the gestures: every hit lands on the frame the hand does."""
src=open('strikes.py').read(); exec(src.split("# ---- the rest of the machines")[0]); i=src.index("hiss=lambda"); exec(src[i:src.index("put('tablet'")]); S.clear(); R=np.random.default_rng(73)
tick=lambda g=1.:(metal(.05,R.uniform(1500,2300),7,.006)*.7+punch(.05,300,140,.006,.008)*.6)*g
latch=lambda b=620,g=1.:drive(add(.24,(0,click(b,.022,1.1)),(0,punch(.16,165,62,.014,.034)*1.3)),2.5)*g
ply=lambda g=1.:drive(add(.3,(0,punch(.2,230,78,.012,.03)*1.5),(0,bp(n(.12),350,2600)*np.exp(-T(.12)/.012)*1.4),(.001,metal(.2,390,7,.018,.7)*.6)),2.7)*g # composite: a dead, papery knock
def ratchet(d,k,g=1.): return add(d+.06,*[(d*(q/k)**.85,tick(g*(.6+.4*q/k))) for q in range(k)])
servo=lambda d,a=130,b=210,g=1.:motor(d,a,b)*.5*g+add(d,(0,tick(.35)),(max(0,d-.03),tick(.5)))[:int(d*SR)]
# .70 s: cloth, the fist at .27, up and down at .32, panels round, locked at .60
put('rig_sleeve',[drive(add(.95,(0,cloth(.2,300,2600)*.5),(.266,punch(.22,180,55,.014,.05)*1.7),(.266,ply(.9)),(.3,ratchet(.12,7)*.8),(.41,latch(700,.7)),(.42,ratchet(.16,11)*.9),(.44,scrape(.16,700,4200,110,1)*.3),(.52,ply(.55)),(.6,latch(430,1.15)),(.61,ply(.6))),2.)],.9)
put('sleeve_hit',rep(4,lambda:drive(add(.4,(0,ply(1.3)),(0,grit(.1,1200,6500,.007)*1.1),(.0,metal(.3,R.uniform(300,370),8,.03,.8)*.5),(.015,crackle(.2,9,1800,7000,.002)*.35)),2.6)),.85)
put('sleeve_fold',[drive(add(.6,(0,latch(560,.8)),(.05,ratchet(.24,14)*.8),(.06,scrape(.24,600,3600,100,1)*.3),(.34,ply(.7)),(.36,latch(430,.9))),2.)],.8)
put('sleeve_break',[drive(add(1.2,(0,punch(.4,170,40,.018,.09)*1.9),(0,ply(1.6)),(0,grit(.35,900,6500,.05)*1.3),(.01,crackle(.7,46,900,6500,.004)*.8),(.05,metal(.5,280,9,.05,.9)*.6),*[(R.uniform(.28,.85),ply(R.uniform(.25,.6))) for _ in range(6)]),2.6)],.95)
def props(d,f,g=1.):
    t=T(d); p=np.cumsum(f*(1+.012*np.sin(2*np.pi*t*7)+.01*np.sin(2*np.pi*t*3)))/SR; return (drive(np.sin(2*np.pi*p)*.5+np.sin(2*np.pi*p*1.017)*.4+np.sin(4*np.pi*p)*.25,1.8)*.3+bp(n(d),500,4200)*.3*(.75+.25*np.sin(2*np.pi*p/2)))*g
fade=lambda x,a,b:x*np.minimum(1,T(len(x)/SR+1)[:len(x)]/a)*np.minimum(1,(len(x)/SR-T(len(x)/SR+1)[:len(x)])/b)
# .60 s: a tap at .20, another at .33, the drone lets go of the collar
put('rig_double',[drive(add(.72,(0,cloth(.18,300,2400)*.4),(.204,punch(.1,240,95,.01,.018)*1.1),(.204,click(1300,.01,.45)),(.33,punch(.1,240,95,.01,.018)*1.2),(.33,click(1300,.01,.6)),(.37,latch(880,.5)),(.38,fade(props(.32,235),.08,.06))),1.8)],.75)
put('double_out',[drive(add(.75,(0,fade(props(.7,255),.03,.2)),(.02,scrape(.3,900,5200,160,1)*.45),(.31,latch(760,.6)),(.31,cloth(.12,900,6000)*.5)),1.8)],.7)
put('double_loop',[loop(props(1.12,248),1.)],.45,.002)
put('double_turn',[drive(add(.25,(0,click(1200,.012,.7)),(.03,servo(.12,190,150,.7)),(.16,tick(.6))),1.6)],.55)
put('double_hit',rep(3,lambda:drive(add(.35,(0,grit(.1,900,7000,.009)*1.4),(0,punch(.12,200,90,.01,.02)*.8),(.01,scrape(.14,1500,7500,240,1)*np.exp(-T(.14)/.04)*.8),(.02,arcs(.2,7)*.4)),2.3)),.8)
put('double_down',[drive(add(1.15,(0,scrape(.42,800,7000,190,1)*np.exp(-T(.42)/.16)*1.3),(0,arcs(.3,14)*.6),(.02,fade(props(.4,300)*np.linspace(1,.2,int(.4*SR)),.01,.1)*.8),(.56,ply(1.)),(.56,metal(.25,540,8,.03)*.6),(.68,ply(.4)),(.74,cloth(.3,500,4500)*.6)),2.2)],.85)
# .80 s: hands back, cloth dragged forward from .30, a snap at .56, the cameras come on
put('rig_hood',[drive(add(.95,(0,cloth(.26,250,2200)*.5),(.28,cloth(.3,350,4600)*1.3),(.3,scrape(.24,400,3200,70,1)*.35),(.55,latch(980,.55)),(.62,arcs(.2,9)*.18),(.6,lp(n(.2),900)*np.exp(-T(.2)/.05)*.5)),1.8)],.75)
put('hood_off',[drive(add(.5,(0,latch(1000,.4)),(.03,cloth(.36,300,4200)*1.1)),1.7)],.65)
# .75 s: up, the slam at .33, then the floor answering low
put('rig_ear',[drive(add(1.1,(0,cloth(.24,300,2400)*.45),(.33,punch(.6,120,34,.028,.13)*2.2),(.33,ply(.8)),(.33,grit(.2,200,1800,.03)*1.),(.38,click(1100,.012,.35)),(.4,lp(n(.6),150)*np.exp(-T(.6)/.2)*2.2)),2.4)],.95)
put('ear_step',rep(3,lambda:drive(add(.4,(0,punch(.3,96,46,.02,.05)*1.4),(.075,punch(.26,84,42,.02,.045)*.8),(0,lp(n(.2),420)*np.exp(-T(.2)/.03)*1.1)),1.8)),.7)
# .55 s: off the belt, the pull ring at .24, the arm goes over
put('rig_foam',[drive(add(.7,(0,cloth(.18,300,2400)*.45),(.06,latch(820,.55)),(.24,click(1500,.02,.8)),(.25,scrape(.07,1200,5200,160,1)*.5),(.33,cloth(.2,350,4600)*.9)),1.9)],.75)
put('foam_toss',[drive(add(.4,(0,cloth(.2,350,4600)*1.),(.02,lp(n(.25),700)*np.exp(-T(.25)/.07)*.8)),1.6)],.6)
def swell():
    t=T(1.15); g=bp(n(1.15),700,7500)*np.minimum(1,t/.008)*np.exp(-t/.28)*1.3+bp(n(1.15),160,900)*np.minimum(1,t/.05)*np.exp(-t/.22)*1.2; pops=add(1.15,*[(.03+.6*R.random()**1.2,punch(.07,R.uniform(180,420),R.uniform(90,160),.012,.012)*R.uniform(.3,.8)) for _ in range(34)])
    return drive(add(1.3,(0,latch(620,1.)),(0,g),(0,pops),(.45,crackle(.6,40,700,4200,.004)*.7),(.5,ply(.5)),(.62,ply(.35))),2.2)
put('foam_grow',[swell()],.9)
put('foam_hit',rep(4,lambda:drive(add(.3,(0,punch(.14,170,80,.012,.024)*1.3),(0,lp(n(.12),1700)*np.exp(-T(.12)/.014)*2.),(.012,crackle(.2,10,600,3800,.003)*.7)),2.3)),.75)
put('foam_down',[drive(add(1.5,(0,punch(.4,130,42,.02,.09)*1.6),(0,crackle(1.1,120,350,4200,.006)*1.2),(.02,scrape(.8,250,2600,48,1)*np.exp(-T(.8)/.25)*.9),*[(R.uniform(.2,.75),punch(.16,R.uniform(130,210),70,.014,.03)*R.uniform(.5,1.)) for _ in range(9)]),2.4)],.9)
# .90 s: the slap at .31, then three joints one after another, home at .80
put('rig_arm',[drive(add(1.1,(0,cloth(.22,300,2400)*.45),(.306,punch(.14,190,70,.012,.03)*1.3),(.306,ply(.5)),(.35,latch(760,.6)),(.36,servo(.2,90,210,1.1)),(.55,latch(620,.7)),(.56,servo(.16,120,240,1.)),(.72,latch(700,.7)),(.73,servo(.07,200,150,.7)),(.8,latch(470,1.1)),(.86,click(1700,.01,.35))),2.)],.85)
put('arm_servo',rep(4,lambda:servo(R.uniform(.1,.17),R.uniform(120,160),R.uniform(190,240))),.55)
put('arm_shot',rep(3,lambda:gun(.42,.42,88,.015,.013,.004,2.9,[(.03,2300,.3,.012),(.048,1600,.2,.012)],.5,.22,2300,7600)),.75)
put('arm_fold',[drive(add(.75,(0,latch(700,.6)),(.02,servo(.22,230,110,1.)),(.26,latch(620,.6)),(.28,servo(.18,190,90,.9)),(.48,latch(430,1.)),(.49,ply(.4))),2.)],.75)
tail_=src[src.rindex("\ngap=int(")+1:].replace('strikes','gear'); exec(tail_)
