"""Insanity: the combo climbing, perks, time, overtime and its drive, and what each kind of enemy sounds like as it comes in. The same workshop as guns.py, on its own strip. Run it in this folder, then
ffmpeg -i insane.wav -c:a aac -b:a 72k -movflags +faststart insane.m4a and ffmpeg -i insane.wav -c:a libopus -b:a 72k insane.ogg, and put both and insane.json in src/audio."""
exec(open('sfx.py').read().split('# ---- guns')[0]); R=np.random.default_rng(77)
click=lambda b,dec=.016,g=1.:metal(.14,b,10,dec)*g+punch(.14,260,120,.01,.012)*.35*g
def bar(d,f0,dec): t=T(d); return drive((np.sin(2*np.pi*f0*t)+.5*np.sin(2*np.pi*f0*2.76*t)*np.exp(-t/(dec*.5))+.3*np.sin(2*np.pi*f0*5.4*t)*np.exp(-t/(dec*.25)))*np.exp(-t/dec),2.2)
def growl(d,f0,f1,k=3.): t=T(d); ph=2*np.pi*np.cumsum(np.linspace(f0,f1,len(t)))/SR; s=np.sign(np.sin(ph))*.5+np.sin(ph*.5)+.4*np.sin(ph*2.01); return drive(lp(s*(1+.35*np.sin(2*np.pi*27*t)),1400),k)*np.minimum(1,t/.04)*np.clip((d-t)/.18,0,1)
# a spent case struck on steel: short, dry, and played higher as the combo climbs
put('in_tick',[drive(add(.16,(0,click(980,.007,.8)),(.001,bar(.15,523,.03)*.5)),2.) for _ in range(3)],.62)
put('in_chip',[drive(add(.2,(0,bar(.18,1318,.022)*.5),(.028,bar(.16,1760,.03)*.45)),1.6)],.5)
# a breech slammed up a gear
put('in_step',[drive(add(.6,(0,click(700,.02,1.1)),(.05,punch(.3,150,56,.016,.07)*1.5),(.05,bar(.5,349,.11)*.5),(.11,bar(.45,523,.12)*.42)),2.6)],.85)
put('in_perk',[drive(add(1.1,(0,scrape(.24,600,5200,150,.9)*.5),(.2,punch(.5,120,44,.02,.14)*1.7),(.2,bar(.9,262,.24)*.45),(.2,bar(.9,392,.22)*.38),(.27,bar(.8,784,.14)*.24)),2.2)],.88)
put('in_gear',[drive(add(.9,(0,growl(.34,90,300)*.5),(.32,click(620,.03,1.5)),(.33,punch(.5,160,50,.02,.12)*1.5),(.33,bar(.5,587,.12)*.35)),2.4)],.85)
# everything let go at once: pressure dumped and a low stop
put('in_lost',[drive(add(.8,(0,bp(nz(.5),300,2600)*np.exp(-T(.5)/.13)*.8),(0,punch(.7,210,38,.09,.2)*1.3),(.1,metal(.5,190,11,.1)*.5)),2.)],.8)
put('in_time',[drive(add(.7,(0,click(1200,.01,.9)),(.07,click(1200,.01,.9)),(.14,bar(.55,659,.14)*.5),(.14,bar(.5,988,.12)*.35),(.14,punch(.3,150,60,.02,.06))),2.)],.78)
put('in_power',[drive(add(.7,(0,scrape(.2,900,6400,200,.8)*.45),(.15,punch(.4,170,54,.02,.1)*1.4),(.15,bar(.5,440,.13)*.42),(.2,bar(.45,660,.1)*.34)),2.2)],.8)
put('in_clock',[drive(add(.14,(0,click(560,.012,1.1)),(0,punch(.12,190,90,.01,.025))),2.2)],.6)
put('in_still',[drive(add(.55,(0,growl(.2,150,140,3.)),(.27,growl(.24,150,132,3.))),2.)],.62)
put('in_surge',[drive(add(1.5,(0,growl(1.2,58,92,4.)*.9),(0,punch(.9,90,32,.03,.28)*1.6),(.02,metal(1.1,110,13,.24)*.5),(.5,growl(.9,87,139,4.)*.5)),2.2)],.9)
put('in_over',[drive(add(2.2,(0,punch(1.4,110,28,.05,.4)*2),(0,metal(1.8,82,15,.5)*.7),(.05,growl(1.9,46,41,5.)),(.55,punch(.8,90,30,.04,.25)*1.3),(.55,metal(.9,164,11,.2)*.5)),2.6)],.95)
# who is coming
put('in_runner',[drive(add(.7,(0,scrape(.55,2100,7200,310,1)*.8),(.1,growl(.5,330,520,5.)*.35)),2.4) for _ in range(2)],.8)
put('in_armored',[drive(add(.9,(0,punch(.4,100,40,.02,.1)*1.5),(0,metal(.4,210,11,.06)),(.34,punch(.4,92,38,.02,.1)*1.4),(.34,metal(.4,188,11,.06)*.9)),2.5)],.82)
put('in_shield',[drive(add(.8,(0,scrape(.22,700,3000,120,.9)*.7),(.2,metal(.55,320,13,.15)),(.2,punch(.35,140,52,.02,.08)*1.2)),2.3)],.8)
put('in_sapper',[drive(add(.7,(0,growl(.6,210,640,4.)*.6),(.05,crackle(.55,40,1800,7000)*.7)),2.2)],.8)
put('in_elite',[drive(add(2.,(0,growl(1.7,38,52,6.)),(0,punch(1.1,80,26,.05,.35)*1.9),(.05,metal(1.4,96,15,.4)*.7),(.7,punch(.9,76,26,.05,.3)*1.5),(.7,metal(.9,120,13,.25)*.5)),2.6)],.95)
# overtime: sixteen beats at 140, a loop with no seam. Kick on every beat, steel on the off ones, and a low string sawing under it
beat=60/140; L=int(round(16*beat*SR)); loop=np.zeros(L)
def lay(x,at,g=1.):
    i=int(at*SR)%L; n=np.arange(len(x)); np.add.at(loop,(i+n)%L,x*g)
for b in range(16):
    lay(drive(punch(.34,165,42,.022,.1),2.6),b*beat,1.0)
    lay(metal(.1,2600,9,.012),(b+.5)*beat,.3); lay(hp(nz(.05),6000)*np.exp(-T(.05)/.012),(b+.25)*beat,.12); lay(hp(nz(.05),6000)*np.exp(-T(.05)/.012),(b+.75)*beat,.14)
    if b%4==2: lay(drive(metal(.5,260,13,.09)+bp(nz(.5),700,3600)*np.exp(-T(.5)/.07),2.),b*beat,.55)
for k,n in enumerate([41.2,41.2,49.,46.2]):
    for e in range(8):
        d=beat*.5; x=growl(d*.96,n*(2 if e in (3,6) else 1),n*(2 if e in (3,6) else 1),4.); lay(x,(k*4+e*.5)*beat,.42)
S['in_drive']=[one(drive(one(loop),1.5))*.72]
gap=int(.03*SR); strip=[np.zeros(int(.1*SR)),np.r_[np.full(6,.98),np.zeros(int(.3*SR)-6)]]; at=sum(map(len,strip)); idx={}
for n,v in S.items():
    if not n.startswith('in_'): continue
    idx[n]=[]
    for x in v:
        idx[n].append([round(at/SR,5),round(len(x)/SR,4)])
        # the loop is followed by its own start, so a player that runs a hair long never meets silence
        y=np.r_[x,x[:int(.25*SR)]] if n=='in_drive' else x
        strip+=[y,np.zeros(gap)]; at+=len(y)+gap
y=np.concatenate(strip); assert np.isfinite(y).all()
with wave.open('insane.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
json.dump(idx,open('insane.json','w'),separators=(',',':')); print(round(len(y)/SR,1),'s',{n:round(float(np.abs(v[0]).max()),2) for n,v in S.items() if n.startswith('in_')})
