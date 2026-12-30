import numpy as np, wave
from scipy.signal import butter,sosfilt,lfilter,fftconvolve
SR=48000; D=18.25; N=int(D*SR); rng=np.random.default_rng(7)
mus=np.zeros((N+SR*3,2)); sfx=np.zeros((N+SR*3,2))
def f(m): return 440*2**((m-69)/12)
def bp(x,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,c): return sosfilt(butter(2,c,'low',fs=SR,output='sos'),x)
def put(bus,x,t,g=1,pan=0):
    i=int(t*SR); 
    if i<0 or i>=len(bus): return
    x=x[:len(bus)-i]; a=(pan+1)*np.pi/4; bus[i:i+len(x),0]+=x*g*np.cos(a)*1.2; bus[i:i+len(x),1]+=x*g*np.sin(a)*1.2
def ks(m,d,damp=.996,bright=.5,mute=1.0):       # plucked string
    p=SR/f(m); n=int(p-.5); L=int(d*SR); ex=np.zeros(L); b=rng.uniform(-1,1,n); b=lfilter([bright],[1,-(1-bright)],b); ex[:n]=b-b.mean()
    a=np.zeros(n+2); a[0]=1; a[n]=-damp*.5; a[n+1]=-damp*.5
    y=lfilter([1],a,ex); t=np.arange(L)/SR; y=y*np.exp(-t*mute); y[-400:]*=np.linspace(1,0,400); return y/np.abs(y).max()
def bass(m,d): return lp(ks(m,d,.997,.25,3.2),900)+.25*ks(m+12,d,.99,.5,6)
def reed(m,d,vib=1):                               # cheeky clarinet/kazoo lead
    t=np.arange(int(d*SR))/SR; ph=2*np.pi*np.cumsum(f(m)*(1+.006*vib*np.sin(2*np.pi*5.5*t)*np.clip(t*5,0,1)-.03*np.exp(-t*45)))/SR
    y=sum(np.sin(ph*k)*a for k,a in ((1,1),(3,.45),(5,.22),(7,.10),(2,.10))); e=np.clip(t/.018,0,1)*np.clip((d-t)/.05,0,1); return y*e*.5
def brush(d=.12,c=5200): t=np.arange(int(d*SR))/SR; return bp(rng.standard_normal(len(t)),c*.6,min(c*1.8,15000))*np.exp(-t*26)
def wood(fr,d=.09): t=np.arange(int(d*SR))/SR; return (np.sin(2*np.pi*fr*t)+.4*np.sin(2*np.pi*fr*2.71*t))*np.exp(-t*60)
# --- music
def comp(t,ch,g=.32):
    for j,m in enumerate(ch): put(mus,ks(m,.28,.985,.55,14),t+j*.007,g,-.35+.12*j)
F6=[57,60,62,65];D7=[54,57,60,62];G7=[53,55,59,62];C7=[52,55,58,60];FF=[57,60,65,69]
# hook: tiptoe
for i,(t,m) in enumerate([(0.0,41),(.43,48),(.87,42),(1.30,43)]): put(mus,bass(m,.42),t,.75)
put(mus,brush(),.43,.12); put(mus,brush(),1.3,.12)
for t,m in ((1.74,44),(2.17,45),(2.60,46),(3.03,47)): put(mus,bass(m,.4),t,.75); put(mus,brush(),t+.215,.13,.2)
b=2.6/6
bars=[(F6,41,48),(D7,38,45),(G7,43,50),(C7,36,43)]
t0=3.6; k=0
while t0+k*b<10.98:
    t=t0+k*b; c=bars[(k//2)%4]; put(mus,bass(c[1+(k%2)],b*1.1),t,.85); comp(t+(0 if k%2 else b*.667),c[0]); put(mus,brush(.1,3200),t,.20 if k%2 else .10,.2); put(mus,brush(.06,7000),t+b*.667,.11,.35); k+=1
mel=[(3.6+4*b*0+0,None)]
seq=[(5.8,[(0,72,.6),(.667,69,.3),(1,72,.6),(1.667,74,.3),(2,72,.9),(3,66,.6),(3.667,69,.3),(4,72,.6),(4.667,74,.3),(5,71,.8)]),
     (8.4,[(0,74,.6),(.667,71,.3),(1,67,.6),(1.667,70,.3),(2,76,.9),(3,72,.6),(3.667,74,.3),(4,77,.6),(4.667,74,.3),(5,72,.8)]),
     (4.47,[(0,65,.3),(.667,69,.3),(1,72,.8),(2,74,.3),(2.667,72,.35)])]
for s,ns in seq:
    for q,m,d in ns: put(mus,reed(m,d*b),s+q*b,.20,.15)
# frenzy: double time, climbing
q=.2
for i in range(10):
    t=11.0+i*q-.004*i; c=[F6,D7,G7,C7,F6][i//2]; sh=i//4; put(mus,bass(c[0]-19+ (7 if i%2 else 0) if 0 else [41,48,42,45,43,50,44,47,48,52][i],q*1.1),t,.85); comp(t+q/2,[x+sh for x in c],.26); put(mus,brush(.07,4000),t+q/2,.2,.2); put(mus,brush(.05,8000),t,.12,-.2)
    put(mus,reed([72,74,76,77,78,79,81,82,83,84][i],q*.5),t,.18,.15); put(mus,reed([69,71,72,74,75,76,77,79,80,76][i],q*.45),t+q/2,.15,.15)
# after the burp: tag, then final chord on the name
b2=1.7/4
for i in range(4):
    t=14.4+i*b2; c=[G7,G7,C7,C7][i]; put(mus,bass([43,50,48,40][i],b2*1.1),t,.85); comp(t+b2*.667,c); put(mus,brush(.1,3200),t,.2 if i%2 else .1,.2); put(mus,brush(.06,7000),t+b2*.667,.11,.35)
for qq,m,d in ((0,67,.6),(.667,69,.3),(1,71,.6),(1.667,74,.3),(2,76,.6),(2.667,74,.3),(3,70,.5),(3.667,71,.3)): put(mus,reed(m,d*b2),14.4+qq*b2,.20,.15)
for i,m in enumerate([41,53,57,60,65,69,74]): put(mus,ks(m,2.2,.998,.5,1.3),16.12+i*.018,.42 if i else .9,-.4+.13*i)
put(mus,reed(77,.5),16.12,.18,.15); 
for t,m in ((16.98,72),(17.12,74),(17.26,77)): put(mus,ks(m,.9,.996,.6,4),t,.35,.3)
put(mus,bass(41,.8),17.40,.8)
# --- sfx
def pop(fr=420,up=2.2,d=.09): t=np.arange(int(d*SR))/SR; return np.sin(2*np.pi*np.cumsum(fr*(1+(up-1)*t/d))/SR)*np.exp(-t*34)*np.clip(t/.002,0,1)
def letters(txt,t,st,g=.10,base=700):
    for i,ch in enumerate(txt):
        if ch!=' ': put(sfx,wood(base*(1+.12*((i*5)%4))),t+i*st+.05,g*rng.uniform(.8,1.1),-.4+.8*i/len(txt))
for i in range(0,13,2): put(sfx,wood(620+i*22),.12+i*.045+.30,.12,-.4+.06*i)
letters("It's a table",3.95,.05); letters('for two.',4.35,.05,.13,560); letters('Protease',5.95,.05,.12); letters('eats protein.',6.4,.035,.07)
letters('Amylase',8.55,.05,.12); letters('eats starch.',9.0,.035,.07); letters('Your dishes',14.45,.03); letters('are their dinner.',14.75,.03); letters('Brand Name',16.22,.04,.13,560); letters('enzyme dishwasher',16.6,.018,.05); letters('detergent',16.8,.018,.05)
def whoosh(d,lo,hi): t=np.linspace(0,1,int(d*SR)); return bp(rng.standard_normal(len(t)),lo,hi)*np.sin(np.pi*t)**2
put(sfx,whoosh(.55,300,1800),1.4,.35,.3); put(sfx,whoosh(.4,300,1800),3.15,.25,.4)
L=int(1.25*SR); g=np.zeros(L); ix=rng.integers(0,L,900); g[ix]=rng.uniform(-1,1,900); env=np.sin(np.pi*np.linspace(0,1,L))**.6; put(sfx,(bp(g,2500,9000)*2.2+.10*bp(rng.standard_normal(L),3000,9000))*env,2.1,.75)
for t,fr,p in ((3.62,300,-.4),(3.87,420,.4)): put(sfx,pop(fr,2.6,.13),t,.75,p); put(sfx,whoosh(.35,1500,7000),t,.25,p)
def chomp(s=0):
    d=.17; t=np.arange(int(d*SR))/SR; n=bp(rng.standard_normal(len(t)),350+s,2400+s)*(np.exp(-t*38)+.8*np.exp(-np.abs(t-.07)*70)); return n*1.0+.7*np.sin(2*np.pi*(150-300*t)*t)*np.exp(-t*30)
for i in range(6): put(sfx,chomp(i*40),6.55+i*.29-.02,.72,-.25)
for i in range(9):
    t=8.95+i*.19; put(sfx,whoosh(.18,600+80*i,2500+200*i),t+.05,.18,.25); put(sfx,pop(330*2**(i*[0,2,4,5,7,9,11,12,14][i]/12/max(i,1)),1.7,.10),t+.25,.55,.3)
for i in range(10):   # licking squeaks
    t=11.28+i*.165; d=.13; tt=np.arange(int(d*SR))/SR; up=i%2; fr=900+500*np.sin(np.pi*tt/d) if up else 1300-500*tt/d; put(sfx,np.sin(2*np.pi*np.cumsum(fr)/SR)*np.sin(np.pi*tt/d)*.5+.5*bp(rng.standard_normal(len(tt)),800,3000)*np.sin(np.pi*tt/d),t,.28,.4 if up else -.4)
tt=np.arange(int(1.6*SR))/SR   # plate ding, into near silence
put(sfx,sum(a*np.sin(2*np.pi*fr*tt)*np.exp(-tt*dc) for fr,a,dc in ((2093,.6,4),(3310,.35,5.5),(5215,.25,8),(7340,.12,12))),13.05,.40,.1)
d=.36; tt=np.arange(int(d*SR))/SR; fr=95-28*tt/d+9*np.sin(2*np.pi*23*tt); saw=2*((np.cumsum(fr)/SR)%1)-1; br=(bp(saw,250,650)*1.8+bp(saw,800,1300)*.8+.35*lp(saw,250))*np.sin(np.pi*np.clip(tt/d,0,1))**.5*(1+.35*np.sin(2*np.pi*31*tt)); put(sfx,br,13.60,.85,.3)
for t in (14.42,): put(sfx,pop(260,2.4,.2),t,.5,-.3); put(sfx,pop(230,2.2,.2),t+.04,.5,.3)
put(sfx,whoosh(.3,400,2500),10.95,.25); put(sfx,wood(300,.15),14.84,.35)
# room
ir=rng.standard_normal((int(.5*SR),2))*np.exp(-np.arange(int(.5*SR))/SR*11)[:,None]
def room(x,w): 
    y=np.stack([fftconvolve(x[:,c],lp(ir[:,c],5000))[:len(x)] for c in (0,1)],1); return x+y*w/np.sqrt((ir**2).sum(0).mean())
mus=room(mus,.28); sfx=room(sfx,.16)
def save(n,x):
    with wave.open(n,'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
mus=mus[:N]; sfx=sfx[:N]; fo=np.ones(N); fo[-int(.35*SR):]=np.linspace(1,0,int(.35*SR)); 
m=(mus*.62+sfx*.62)*fo[:,None]; pk=np.abs(m).max(); print('pk',pk, [round(float(np.sqrt((m[int(i*SR):int((i+1)*SR)]**2).mean())),3) for i in range(18)])
save('mus.wav',mus/pk*.6); save('sfx.wav',sfx/pk*.6); save('mix0.wav',m/pk*.95)
