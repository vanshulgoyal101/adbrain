exec(open('/home/user/film/scene.py').read())
T_POUR,T_TWO,T_PRO,T_AMY,T_LICK,T_CLEAN,T_END,DUR=1.7,3.6,5.8,8.4,11.0,13.0,14.4,18.25
Y=3.55; T_LOGO=16.1
LN=[Line('This is not',.52,0,1.95,1.02,'ink',0,T_POUR-.1,first=True),Line('a dirty plate.',.52,0,1.75,.44,'ink',0,T_POUR-.05,first=True),
 Line("It's a table",.60,0,Y,3.42,'ink',T_TWO+.35,T_PRO),Line('for two.',.88,0,Y,2.62,'ink',T_TWO+.75,T_PRO),
 Line('Protease',.68,-.42,Y,3.14,'blue',T_PRO+.15,T_AMY-.02),Line('eats protein.',.42,-.42,Y,2.66,'ink',T_PRO+.6,T_AMY-.02,.035),
 Line('Amylase',.70,.44,Y,2.96,'pink',T_AMY+.15,T_LICK),Line('eats starch.',.43,.44,Y,2.48,'ink',T_AMY+.6,T_LICK,.035),
 Line('burp.',.36,.95,1.1,2.02,'ink',T_CLEAN+.62,T_END-.05,.04),
 Line('Your dishes',.60,0,Y,3.36,'ink',T_END+.05,T_LOGO,.03),Line('are their dinner.',.54,0,Y,2.74,'blue',T_END+.35,T_LOGO,.03),
 Line('Brand Name',.82,0,Y,3.14,'ink',T_LOGO+.12,99,.04),Line('enzyme dishwasher',.36,0,Y,2.70,'blue',T_LOGO+.5,99,.018),Line('detergent',.36,0,Y,2.34,'blue',T_LOGO+.7,99,.018)]
EGGB=[(-.72,.34,.24),(-.18,.36,.25),(-.60,.02,.25),(-.22,.02,.24),(-.42,.22,.30),(-.50,-.25,.34)]
EGGT=[T_PRO+.75+i*.29 for i in range(6)]
MACT=[T_AMY+.55+i*.19 for i in range(9)]
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'
tgt=empty('tgt'); c=co.constraints.new('TRACK_TO'); c.target=tgt; c.track_axis='TRACK_NEGATIVE_Z'; c.up_axis='UP_Y'
cam.dof.use_dof=True; cam.dof.aperture_fstop=1.1
WIDE=((0,-8.8,5.4),(0,.95,1.30),22.6)
SH=[(0,)+WIDE,(T_PRO,(-.55,-8.2,4.3),(-.36,.9,1.32),20.5),(T_AMY,(.6,-8.2,4.3),(.38,.9,1.26),20.5),(T_LICK,(0,-7.4,6.9),(0,.6,.72),21.5),(T_CLEAN,)+WIDE]
def camera(t):
    i=max(k for k in range(len(SH)) if t>=SH[k][0]-1e-6); a=SH[i]; e=SH[i+1][0] if i+1<len(SH) else DUR; u=(t-a[0])/(e-a[0])
    p=Vector(a[1]);q=Vector(a[2]); co.location=q+(p-q); tgt.location=q; cam.angle=math.radians(a[3]); cam.dof.focus_distance=(co.location-Vector((0,1.0,.7))).length
    if t<T_TWO:
        w=ss(t,T_POUR-.35,T_POUR+.45); a0=Vector((0,-6.2,6.6)); b0=Vector((0,.55,.42)); a0=b0+(a0-b0)
        co.location=a0.lerp(co.location,w); tgt.location=b0.lerp(tgt.location,w); cam.angle=math.radians(lerp(20.5,a[3],w)); cam.dof.focus_distance=(co.location-Vector((0,.7,.4))).length
def area(loc,rot,size,e,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=[math.radians(x) for x in rot]; S.collection.objects.link(o)
    return o
def aim(o,p): o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
aim(area((-5,-3.5,7.5),(0,0,0),2.2,820,(1,.94,.84)),(0,.8,.5)); aim(area((5.5,-4,4),(0,0,0),4,170,(.80,.88,1)),(0,.8,.8))
aim(area((0,-1.5,9),(0,0,0),5,160,(1,1,1)),(0,2.5,1.5))
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,.93,.8,1); W.node_tree.nodes['Background'].inputs[1].default_value=.42
def chew(t,f=3.2): return .5+.5*math.sin(t*2*math.pi*f)
def update(t):
    k=int(round(t*FPS)); rr=random.Random(k)
    for i,m in enumerate(boil): m.inputs['Location'].default_value=(rr.uniform(-.02,.02)+(k//2)*.37%1*.25,(k//2)*.53%1*.25,0)
    camera(t)
    for l in LN: l.set(t,k)
    # plate motion
    th=0; 
    if T_LICK<=t<T_CLEAN: th=-ss(t,T_LICK+.1,T_CLEAN-.1)*2*math.pi*1.5
    elif t>=T_CLEAN: th=-math.pi*3
    PL.rotation_euler=(0,0,th); PL.location=(0,0,.012)
    # food
    eb=[]
    for (x,y,r),t0 in zip(EGGB,EGGT):
        if t>=t0-.01: eb.append((x,y,r*(1 if t>t0+.08 else .7)))
    gone=t>EGGT[-1]+.05
    setf(F['eggw'],sd_e if not gone else sd_e*0-1,.075,.10,eb,.008,base=.085,nn=n2); setf(F['yolk'],sd_y if not gone else sd_y*0-1,.15,.185,eb,0,base=.13)
    sb=[]; 
    if t>T_LICK:
        for q in np.arange(T_LICK+.25,min(t,T_CLEAN)+1e-6,1/FPS):
            u=ss(q,T_LICK+.1,T_CLEAN-.1); tt=-u*2*math.pi*1.5
            for base in (math.pi/2+.42,math.pi/2-.42):
                rad=lerp(.78,.12,cl((q-T_LICK-.25)/1.45)); a=base-tt; sb.append((rad*math.cos(a),rad*math.sin(a),.33))
    dead=t>=T_CLEAN-.18
    setf(F['sauce'],sd_s if not dead else sd_s*0-1,.045,.07,sb,.012,nn=n2)
    for o,a,r in crumbs: o.hide_render= t>T_LICK+.3+(a%6.28)/6.28*1.3
    for e,t0 in zip(MAC,MACT):
        u=cl((t-t0)/.27); src=Vector((e['x'],e['y'],e['z']+.05)); 
        mouthp=Vector((.70,.95,1.02)); 
        e.location=src.lerp(mouthp,u)+Vector((0,-.25*math.sin(math.pi*u),.42*math.sin(math.pi*u))); e.rotation_euler=(u*3+.25*math.sin(e['a']*3),u*2,e['a']+u*4); e.scale=(lerp(1,.75,u),)*3
        vis(e,u<1)
    # powder
    pp_=ss(t,T_POUR+.55,T_POUR+1.5)*(1-.45*ss(t,T_TWO,T_TWO+.3))
    pp_*=1-ss(t,T_AMY-.05,T_AMY)
    for i,e in enumerate(piles): e.scale=(max(.01,.72*pp_**.5),)*2+(max(.01,pp_*.95),); vis(e,pp_>.02)
    sx=lerp(3.6,.75,ss(t,T_POUR-.35,T_POUR+.35)); sx=lerp(sx,-.72,ss(t,T_POUR+.75,T_POUR+1.2)); sx=lerp(sx,4.2,ss(t,T_POUR+1.4,T_TWO+.05))
    tilt=ss(t,T_POUR+.3,T_POUR+.6)*(1-ss(t,T_POUR+1.35,T_POUR+1.6)); SC.location=(sx,1.55,2.35+.25*tilt); tr.rotation_euler=(math.radians(8),math.radians(-75*tilt),math.radians(-12)); fill.scale=(1,1,max(.02,.45*(1-ss(t,T_POUR+.4,T_POUR+1.4))))
    vis(SC,T_POUR-.4<t<T_TWO+.1)
    for i,(o,r) in enumerate(grains):
        o.hide_render=True
        t0=T_POUR+.42+r[0]*.95; dt=t-t0
        if 0<=dt<.5:
            sx0=lerp(.75,-.72,ss(t0,T_POUR+.75,T_POUR+1.2)); z=2.3-7.5*dt*dt
            if z>.1: o.hide_render=False; o.location=(sx0-.35+(r[1]-.5)*.32-dt*.2,1.58+(r[2]-.5)*.3,z)
        dt=t-T_TWO-(0 if i%2 else .25)
        if 0<=dt<.62:
            c0=-.72 if i%2 else .74; an=r[3]*6.28; v=.6+r[4]*1.5; z=.35+(2.2+2.6*r[5])*dt-7.5*dt*dt
            if z>.02: o.hide_render=False; o.location=(c0+math.cos(an)*v*dt,1.7+math.sin(an)*v*dt*.8-.2,z)
    # characters
    bl=lambda o:1 if (k+o)%29 in (0,) else 0
    b=.012*math.sin(t*5)
    if t<T_TWO: vis(P.root,False); vis(A.root,False)
    elif t<T_PRO:
        for C,d in ((P,0),(A,.25)):
            q=pop(t,T_TWO+d,.42); h=lerp(-C.H*1.02,0,min(q,1.0)); hop=max(0,q-1)*1.6
            up=ss(t,T_TWO+d+.35,T_TWO+d+.6); wv=math.sin(t*15)*10*(t<T_PRO-.6)
            lk=(.0,-1,.05) if t<T_TWO+1.05 else ((.55 if C is P else -.55,-.8,.0) if t<T_TWO+1.55 else (0,-.75,-.7))
            C.pose(t,z=h+hop,sq=1+.10*math.sin(cl((t-T_TWO-d)/.6)*math.pi*2)*(1-cl((t-T_TWO-d)/.8))+b,mouth=.55*up if t<T_TWO+1.1 else (.25 if t<T_TWO+1.55 else .8),look=lk,blink=bl(0 if C is P else 9),
              arm=(lerp(20,125+wv,up),lerp(20,35,up)) if C is P else (lerp(20,35,up),lerp(20,125+wv,up)),armx=(0,0),sc=1 if q>.05 else 0)
    elif t<T_AMY:
        # Protease chomps the egg
        n=[t0 for t0 in EGGT]; d=min(((t-t0) for t0 in n),key=abs); s=max(0,1-abs(d)/.15) if t>EGGT[0]-.2 else 0
        eat=ss(t,EGGT[0]-.3,EGGT[0]-.05)*(1-ss(t,EGGT[-1]+.12,EGGT[-1]+.4)); done=t>EGGT[-1]+.2
        P.pose(t,x=lerp(-.72,-.52,eat),y=lerp(1.62,1.34,eat),lean=lerp(0,.40+.42*s,eat),sq=1+.07*s+b,fat=1+.10*ss(t,EGGT[0],EGGT[-1]),mouth=lerp(.5,1-.75*s,eat) if not done else .15+.45*chew(t),look=(0,-.85,.35) if not done else (0,-1,.05),arm=(70-20*s,55),armx=(-30,-40),blink=1 if done and k%9==0 else 0)
        A.pose(t,mouth=.12,look=(-.7,-.55,-.35),sq=1+b,arm=(30,60),armx=(0,0),blink=bl(4))
    elif t<T_LICK:
        d=min(((t-t0-.27) for t0 in MACT),key=abs); s=max(0,1-abs(d)/.10); on=MACT[0]-.1<t<MACT[-1]+.3
        A.pose(t,lean=.22 if on else .05,sq=1+(-.06*s if on else 0)+b,fat=1+.14*ss(t,MACT[0],MACT[-1]+.3),mouth=lerp(1,.35,s) if on else (.6 if t<MACT[0] else .15+.4*chew(t)),look=(-.1,-.8,-.6) if on else (0,-1,.0),arm=(60+20*s,75+15*s),armx=(-20,-20),blink=1 if (not on and k%8==0) else 0)
        P.pose(t,mouth=.10,look=(.7,-.6,-.35),fat=1.10,sq=1+b,arm=(40,30),blink=bl(3))
    elif t<T_CLEAN:
        g=ss(t,T_LICK+.05,T_LICK+.3)*(1-ss(t,T_CLEAN-.22,T_CLEAN)); w=math.sin(t*2*math.pi*2.6)
        P.pose(t,x=-.72+.12*w*g,y=lerp(1.62,1.42,g),lean=(.60+.10*abs(w))*g,fat=1.10,mouth=.6+.4*g*abs(w),look=(.1,-.8,.45),arm=(95,85),armx=(-20+20*w,20*w),roll=.10*w*g)
        A.pose(t,x=.74+.12*w*g,y=lerp(1.62,1.44,g),lean=(.62+.10*abs(w))*g,fat=1.14,mouth=.6+.4*g*(1-abs(w)),look=(-.1,-.8,.45),arm=(85,95),armx=(20*w,-20-20*w),roll=.10*w*g)
    else:
        u=t-T_CLEAN; bp=max(0,1-abs(u-.68)/.16); end=t>=T_END; hp=math.sin(cl((t-T_END)/.45)*math.pi)*.22 if end else 0; wv=math.sin(t*13)*12
        P.pose(t,z=hp,fat=1.16,sq=1+b-.05*(u<.15)+hp*.2,mouth=.08 if u<1.0 else (.7 if end and t<T_END+1.6 else .15),look=(0,-.8,-.6) if u<.5 else ((.8,-.55,-.1) if not end else (0,-1,.0)),arm=(28,30) if not end else (120+wv,28),blink=bl(2))
        A.pose(t,z=hp*.8,fat=1.24,sq=1+b+.07*bp+hp*.2,mouth=.08+.85*bp if u<1.0 else (.7 if end and t<T_END+1.6 else .12),look=(0,-.8,-.6) if u<.45 else ((0,-1,.1) if u<.95 or end else (-.8,-.55,.05)),arm=(30,28) if not end else (28,120-wv),blink=1 if u>.95 and not end and k%4==0 else bl(7))
    for i,(o,s0) in enumerate(stars):
        a=T_CLEAN+.05+i*.1; q=pop(t,a,.3)*(1-ss(t,a+.45,a+.65)); q2=pop(t,T_END+.5+i*.45,.3)*(1-ss(t,T_END+1.0+i*.45,T_END+1.25+i*.45)); q=max(q,q2); o.hide_render=q<.03; o.scale=(max(.01,q*s0),)*3; o.rotation_euler=(0,.25*k,0)
R=S.render; R.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.max_bounces=4; S.cycles.diffuse_bounces=3; S.cycles.glossy_bounces=2; S.cycles.transmission_bounces=0; S.cycles.caustics_reflective=False; S.cycles.caustics_refractive=False
S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.04; S.cycles.sample_clamp_indirect=4
R.threads_mode='FIXED'; R.threads=2; R.use_persistent_data=False; R.resolution_x,R.resolution_y=1080,1920; R.image_settings.file_format='PNG'; R.image_settings.compression=15
S.view_settings.view_transform='Khronos PBR Neutral'; S.view_settings.exposure=-.12; S.cycles.denoising_prefilter='FAST'; S.cycles.denoising_quality='FAST'

from bpy_extras.object_utils import world_to_camera_view as w2c
from PIL import Image, ImageFilter
LET=[(o) for l in LN for o,*_ in l.L]
def boxes():
    bpy.context.view_layer.update(); d={}
    def add(o,pad):
        if o.hide_render: return None
        q=[w2c(S,co,o.matrix_world@Vector(c)) for c in o.bound_box]; x=[p.x*1080 for p in q]; y=[(1-p.y)*1920 for p in q]
        return (min(x)-pad[0],min(y)-pad[1],max(x)+pad[2],max(y)+pad[3])
    for o in S.objects:
        if o.type not in('MESH','FONT') or o.name in('table','wall'): continue
        b=add(o,(45,45,190,110) if o in LETS else (60,45,110,70))
        act = o.name.split('.')[0] in CHN or 'eggw' in o.name or 'yolk' in o.name
        d[o.name]=(b,tuple(round(x,4) for r_ in o.matrix_world for x in r_)+((tuple(round(v.co.z,3) for v in list(o.data.vertices)[::41])) if o.name in('sauce','eggw','yolk') else ()),act)
    return d
LETS=set(LET); CHN={o.name.split('.')[0] for C in (P,A) for o in C.root.children_recursive if o.type=='MESH'}
CH0={o.name for C in (P,A) for o in C.root.children_recursive if o.type=='MESH'}
def render_seq(a,b,spp):
    prev=None; pim=None; pcam=None
    for k in range(a,b):
        out=f'/home/user/film/fr/{k:04d}.png'; z=time.time(); S.cycles.samples=spp; S.cycles.seed=k; R.resolution_percentage=100; update(k/FPS); d=boxes()
        cam_=(tuple(co.matrix_world.translation),tuple(tgt.location),cam.angle); full= pcam!=cam_ or pim is None; bx=None
        if not full:
            for n_,(q,m,act) in d.items():
                q0,m0,_=prev[n_]
                if (m!=m0 or (q is None)!=(q0 is None) or n_ in CH0) :
                    for h in (q,q0):
                        if h: bx=h if bx is None else (min(bx[0],h[0]),min(bx[1],h[1]),max(bx[2],h[2]),max(bx[3],h[3]))
            if bx: bx=(int(max(0,bx[0])),int(max(0,bx[1])),int(min(1080,bx[2])),int(min(1920,bx[3])))
        if full: bx=(0,0,1080,1920)
        if bx is None or bx[2]<=bx[0] or bx[3]<=bx[1]: im=pim.copy()
        else:
            R.use_border=not full; R.use_crop_to_border=not full
            R.border_min_x,R.border_max_x=bx[0]/1080,bx[2]/1080; R.border_min_y,R.border_max_y=1-bx[3]/1920,1-bx[1]/1920
            tmp=f'/tmp/r{a}.png'; R.filepath=tmp; bpy.ops.render.render(write_still=True); c=Image.open(tmp).convert('RGB')
            if full: im=c
            else:
                ms=Image.new('L',c.size,0); F_=26; w,h=c.size
                l,t_,r_,b_=(0 if bx[0]==0 else F_),(0 if bx[1]==0 else F_),(w if bx[2]>=1080 else w-F_),(h if bx[3]>=1920 else h-F_)
                ms.paste(255,(l,t_,r_,b_)); ms=ms.filter(ImageFilter.BoxBlur(F_//2)) if True else ms
                im=pim.copy(); im.paste(c,(bx[0],bx[1]),ms)
        im.save(out+'.t','PNG',compress_level=2); os.replace(out+'.t',out); prev,pim,pcam=d,im,cam_
        print('F',k,'full' if full else bx,round(time.time()-z,1),file=sys.stderr,flush=True)
if __name__=='__main__':
    if sys.argv[1]=='still':
        for t in sys.argv[4].split(','):
            k=int(round(float(t)*FPS)); S.cycles.samples=int(sys.argv[2]); R.resolution_percentage=int(sys.argv[3]); update(k/FPS); R.filepath=f'/home/user/film/st/{k:04d}.png'; z=time.time(); bpy.ops.render.render(write_still=True); print('T',t,round(time.time()-z,1),file=sys.stderr)
    elif sys.argv[1]=='seq': render_seq(int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]))

if sys.argv[1]=='ani':
    for k in range(int(sys.argv[2]),219,4):
        S.cycles.samples=4; R.resolution_percentage=25; R.use_border=False; update(k/FPS); R.filepath=f'/home/user/film/an/{k:04d}.png'; bpy.ops.render.render(write_still=True)
