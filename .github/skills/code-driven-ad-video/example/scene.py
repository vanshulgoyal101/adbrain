import bpy, sys, math, os, time, random
import numpy as np
from mathutils import Vector, Euler, noise as mn
from PIL import ImageFont
FPS=12
FONT='/home/user/film/fonts/BagelFatOne-Regular.ttf'
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def lerp(a,b,t): return a+(b-a)*t
def cl(x,a=0,b=1): return max(a,min(b,x))
def ss(t,a,b):
    x=cl((t-a)/(b-a)); return x*x*(3-2*x)
def pop(t,a,d=.45):            # clay pop: overshoot then settle
    x=(t-a)/d
    if x<=0: return 0.0
    if x>=1: return 1.0
    return 1+2.4*(x-1)**3+1.4*(x-1)**2
# ---------- materials
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c)+(1,)
boil=[]
def mat(name,col,rough=.55,bump=.25,sss=.0,spec=.4,scale=5,coat=0,mottle=.10):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']
    c=lin(col); b.inputs['Roughness'].default_value=rough
    b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Scale'].default_value=.05
    tc=n.nodes.new('ShaderNodeTexCoord'); mp=n.nodes.new('ShaderNodeMapping'); n.links.new(tc.outputs['Object'],mp.inputs[0])
    n1=n.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=scale; n1.inputs['Detail'].default_value=2
    n2=n.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=scale*9; n2.inputs['Detail'].default_value=2; n2.inputs['Distortion'].default_value=1.5
    for q in (n1,n2): n.links.new(mp.outputs[0],q.inputs['Vector'])
    ad=n.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.16
    n.links.new(n2.outputs[0],ad.inputs[0]); n.links.new(n1.outputs[0],ad.inputs[2])
    bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.12
    n.links.new(ad.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal'])
    mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'
    mx.inputs[6].default_value=tuple(x*(1-mottle*1.6) for x in c[:3])+(1,); mx.inputs[7].default_value=tuple(min(1,x*(1+mottle)) for x in c[:3])+(1,)
    n.links.new(n1.outputs[0],mx.inputs[0]); n.links.new(mx.outputs[2],b.inputs['Base Color'])
    boil.append(mp) if name in ('blue','pink','eggw','yolk','sauce') else None; return m
M=dict(
 blue=mat('blue','#2447d8',.5,.3,.05), pink=mat('pink','#ff5a6e',.5,.3,.08),
 white=mat('white','#fbf6ea',.6,.2), eye=mat('eye','#ffffff',.18,.02,coat=.6,mottle=0), black=mat('black','#0d0a0c',.2,.05,coat=.5,mottle=0),
 mouth=mat('mouth','#5a0d1c',.45,.1), tongue=mat('tongue','#ff8f8a',.4,.15), ink=mat('ink','#2a1420',.5,.3),
 yolk=mat('yolk','#ffa400',.22,.12,.1,coat=.4), eggw=mat('eggw','#fff9ee',.38,.45,.1,scale=6),
 sauce=mat('sauce','#b3210c',.42,.8,scale=9,mottle=.3), pasta=mat('pasta','#f3c763',.42,.25,.1),
 plate=mat('plate','#f7f8fa',.12,.0,coat=.8,mottle=0), rim=mat('rim','#2447d8',.15,0,coat=.8,mottle=0),
 powder=mat('powder','#ffffff',.9,.35,scale=22,mottle=.03), wood=mat('wood','#c98d55',.55,.35,scale=3,mottle=.25),
 metal=mat('metal','#c9ccd4',.25,.12,mottle=.03), wall=mat('wall','#ffc51f',.8,.10,scale=1.4,mottle=.04), star=mat('star','#ffc51f',.3,.1))
M['metal'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.9
_b=M['powder'].node_tree.nodes['Principled BSDF']; _b.inputs['Emission Color'].default_value=(1,.97,.9,1); _b.inputs['Emission Strength'].default_value=.22
# gingham cloth
def cloth():
    m=bpy.data.materials.new('cloth'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.9
    b.inputs['Specular IOR Level'].default_value=.15
    g=n.nodes.new('ShaderNodeNewGeometry'); s=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(g.outputs['Position'],s.inputs[0])
    def M2(op,a,bv=None):
        q=n.nodes.new('ShaderNodeMath'); q.operation=op
        for i,v in enumerate((a,bv)):
            if v is None: continue
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            else: n.links.new(v,q.inputs[i])
        return q.outputs[0]
    st=[]
    for ax in (0,1):
        st.append(M2('LESS_THAN',M2('FLOORED_MODULO',M2('ADD',s.outputs[ax],.23),.92),.46))
    v=M2('MULTIPLY',M2('ADD',st[0],st[1]),.5)
    r=n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='LINEAR'
    e=r.color_ramp.elements; e[0].color=lin('#fff6d8'); e[1].color=lin('#ffb800'); q=e.new(.5); q.color=lin('#ffdc72')
    n.links.new(v,r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color'])
    wv=n.nodes.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=1.1; n.links.new(g.outputs['Position'],wv.inputs['Vector'])
    w2=n.nodes.new('ShaderNodeTexNoise'); w2.inputs['Scale'].default_value=90; n.links.new(g.outputs['Position'],w2.inputs['Vector'])
    h=M2('ADD',wv.outputs[0],M2('MULTIPLY',w2.outputs[0],.03))
    bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.3
    n.links.new(h,bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal']); return m
M['cloth']=cloth()
# ---------- mesh helpers
def obj(name,v,f,m,parent=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,x)) for x in v],[],f); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    for q in (m if isinstance(m,list) else [m]): me.materials.append(M[q])
    o.parent=parent; return o
def empty(name,parent=None):
    o=bpy.data.objects.new(name,None); S.collection.objects.link(o); o.parent=parent; return o
def lathe(name,prof,m,seg=64,parent=None,lump=0,seed=0,matfn=None):
    v=[];f=[]
    for i,(r,z) in enumerate(prof):
        for k in range(seg):
            a=2*math.pi*k/seg; p=Vector((r*math.cos(a),r*math.sin(a),z))
            if lump: p+=mn.noise_vector(p*2.1+Vector((seed,0,0)))*lump
            v.append(p)
    for i in range(len(prof)-1):
        for k in range(seg):
            f.append((i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k))
    o=obj(name,v,f,m,parent)
    if matfn:
        for p in o.data.polygons: p.material_index=matfn(p.index//seg)
    return o
def ball(name,r,m,parent=None,lump=0,seed=0,seg=32):
    n=seg//2; return lathe(name,[(r*math.sin(math.pi*i/n)+1e-4,-r*math.cos(math.pi*i/n)) for i in range(n+1)],m,seg,parent,lump,seed)
def tube(name,pts,rad,m,parent=None,seg=14,hollow=0,capped=True):
    pts=[Vector(p) for p in pts]; v=[];f=[]
    rad=rad if hasattr(rad,'__len__') else [rad]*len(pts)
    ring=[]
    for i,p in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); u=d.orthogonal().normalized() if i==0 else (ring[-1][1]-d*ring[-1][1].dot(d)).normalized()
        ring.append((p,u,d.cross(u),rad[i]))
    seq=[(p,u,w,r) for p,u,w,r in ring]
    if hollow: seq=seq+[(p,u,w,r*hollow) for p,u,w,r in ring[::-1]]
    for p,u,w,r in seq:
        for k in range(seg):
            a=2*math.pi*k/seg; v.append(p+(u*math.cos(a)+w*math.sin(a))*r)
    L=len(seq)
    for i in range(L-(0 if hollow else 1)):
        j=(i+1)%L
        for k in range(seg): f.append((i*seg+k,i*seg+(k+1)%seg,j*seg+(k+1)%seg,j*seg+k))
    if capped and not hollow: f+= [tuple(range(seg))[::-1],tuple((L-1)*seg+k for k in range(seg))]
    return obj(name,v,f,m,parent)
# ---------- set
obj('table',[(-9,-9,0),(9,-9,0),(9,3.0,0),(-9,3.0,0),(-9,3.0,-3),(9,3.0,-3)],[(0,1,2,3),(3,2,5,4)],'cloth',smooth=False)
obj('wall',[(-14,4.1,-4),(14,4.1,-4),(14,4.1,12),(-14,4.1,12)],[(0,1,2,3)],'wall',smooth=False)
PL=empty('plate')
pp=[(0.001,.05),(.98,.05),(1.03,.055),(1.10,.10),(1.18,.14),(1.27,.165),(1.33,.178),(1.42,.19),(1.445,.175),(1.43,.15),(1.2,.09),(1.05,.0),(.8,.0),(.001,.0)]
def sub(p):
    q=[]
    for a,b in zip(p,p[1:]): q+=[a,((a[0]+b[0])/2,(a[1]+b[1])/2)]
    return q+[p[-1]]
pp=sub(pp)
lathe('plateM',pp,['plate','rim'],128,PL,matfn=lambda i:1 if i in (11,12) else 0)
# heightfield food on plate
N=190; gx,gy=np.meshgrid(np.linspace(-1.0,1.0,N),np.linspace(-1.0,1.0,N)); 
rng=np.random.default_rng(4)
from scipy.ndimage import gaussian_filter
def nz(s,seed): 
    a=gaussian_filter(np.random.default_rng(seed).standard_normal((N,N)),s); return a/a.std()
n1,n2,n3=nz(9,1),nz(4,2),nz(14,3)
_r=np.maximum(np.hypot(gx,gy)/.985,1); GX,GY=gx/_r,gy/_r
faces=[(j*N+i,j*N+i+1,(j+1)*N+i+1,(j+1)*N+i) for j in range(N-1) for i in range(N-1)]
def field(name,m):
    return obj(name,np.stack([gx.ravel(),gy.ravel(),gx.ravel()*0],1),faces,m,PL)
F={k:field(k,k) for k in ('sauce','eggw','yolk')}
def circ(x,y,r): return r-np.hypot(gx-x,gy-y)
sd_s=np.maximum.reduce([circ(-.42,.02,.50),circ(.38,.05,.52),circ(0,-.25,.52),circ(.1,.42,.36),circ(-.55,-.5,.16),circ(.62,-.55,.13),circ(.15,-.78,.10)])+n1*.035+n2*.012
sd_e=np.maximum(circ(-.40,.10,.40),circ(-.50,-.12,.26))+n1*.03
sd_y=circ(-.38,.10,.185)+n3*.004
def setf(o,sd,H,w,bites,amp=0,base=.05,nn=None):
    for x,y,r in bites: sd=np.minimum(sd,np.hypot(gx-x,gy-y)-r+n2*.012)
    q=np.clip(sd/w,-1,1); h=np.where(q>0,H*np.sqrt(np.clip(1-(1-q)**2,0,1)),q*.06)
    if nn is not None: h=h+np.where(q>0,nn*amp*np.clip(q*2,0,1),0)
    z=base+h
    o.hide_render = bool((sd<=0).all())
    z=np.where(sd<=0,.02+np.clip(sd*.6,-.02,0),z); co=np.stack([GX,GY,z],-1).astype(np.float32).ravel(); o.data.vertices.foreach_set('co',co); o.data.update()
# macaroni
MAC=[]; random.seed(11)
spots=[(.30,.32,.10,20),(.62,.18,.10,95),(.26,.02,.12,150),(.55,-.10,.10,40),(.36,-.30,.10,200),(.70,-.28,.09,300),(.45,.12,.24,60),(.08,-.42,.09,10),(.66,.42,.09,250)]
for i,(x,y,z,a) in enumerate(spots):
    R=.13; pts=[(R*math.cos(th)-R*.6,R*math.sin(th),0) for th in np.linspace(-1.25,1.25,11)]
    e=empty(f'm{i}',PL); o=tube(f'mac{i}',pts,.068,'pasta',e,16,hollow=.62); e['x'],e['y'],e['z'],e['a']=x,y,z+.03,math.radians(a); MAC.append(e)
crumbs=[]
for i in range(26):
    a=random.random()*6.28; r=random.uniform(.55,1.32); o=ball(f'cr{i}',random.uniform(.012,.03),random.choice(['sauce','pasta','sauce']),PL,seg=8)
    z=.055 if r<1.02 else .055+(r-1.02)*.36; o.location=(r*math.cos(a),r*math.sin(a),z+.005); crumbs.append((o,a,r))
# ---------- characters
class Char:
    def __init__(s,name,m,H,R,x,seed):
        s.H,s.R,s.x=H,R,x; s.root=empty(name); s.lean=empty(name+'L',s.root); s.body=empty(name+'B',s.lean)
        s.rad=lambda u:R*(max(0,1-abs(2*u-1)**3.0))**(1/2.3)*(1.12-.26*u)
        us=[.5-.5*math.cos(math.pi*i/40) for i in range(41)]
        lathe(name+'body',[(s.rad(u)+1e-4,u*H) for u in us],m,72,s.body,lump=.03,seed=seed)
        # bib
        v=[];f=[];A=28;B=22
        for j in range(B):
            u=lerp(.565,.20,j/(B-1)); w=.70*(1-(j/(B-1))**1.7)+.06
            for i in range(A):
                az=-math.pi/2+lerp(-w,w,i/(A-1)); r=s.rad(u)+.04+.012*math.sin(i*.9)*(j/B)
                v.append((r*math.cos(az),r*math.sin(az),u*H))
        for j in range(B-1):
            for i in range(A-1): f.append((j*A+i,j*A+i+1,(j+1)*A+i+1,(j+1)*A+i))
        b=obj(name+'bib',v,f,'white',s.body); q=b.modifiers.new('s','SOLIDIFY'); q.thickness=.035
        # neck roll
        u=.565; r=s.rad(u)+.03; tube(name+'roll',[(r*math.cos(a),r*math.sin(a),u*H) for a in np.linspace(0,2*math.pi,49)],.034,'white',s.body)
        s.eyes=[]
        for sx in (-1,1):
            u=.83; az=-math.pi/2+sx*.42; r=s.rad(u)*.93
            e=empty(name+'e',s.body); e.location=(r*math.cos(az),r*math.sin(az),u*H); w=ball(name+'eye',.165 if sx<0 else .15,'eye',e)
            p=ball(name+'pup',.085,'black',e); g=ball(name+'gl',.024,'eye',p); g.location=(-.03,-.075,.035); s.eyes.append((e,p))
        u=.665; s.my=-(s.rad(u)); s.mz=u*H
        s.mo=ball(name+'mo',.2,'mouth',s.body)
        for vv in s.mo.data.vertices: vv.co.z*= .12 if vv.co.z>0 else 1.25
        s.to=ball(name+'to',.11,'tongue',s.mo)
        s.teeth=[]
        for sx in (-.07,.07):
            t=ball(name+'t',.05,'eye',s.body,seg=16); s.teeth.append((t,sx))
        s.arms=[]
        for sx in (-1,1):
            u=.47; a=empty(name+'a',s.body); a.location=(sx*s.rad(u)*.92,-.12,u*H)
            tube(name+'arm',[(0,0,0),(0,0,-.15),(0,0,-.3),(0,0,-.42)],[.1,.085,.08,.085],m,a); h=ball(name+'hand',.12,m,a,lump=.02,seed=seed); h.location=(0,0,-.47); s.arms.append((a,sx))
        # cutlery in outer hand
        a=s.arms[0 if x<0 else 1][0]; k=empty(name+'k',a); k.location=(0,-.05,-.52); k.rotation_euler=(math.pi,0,0); s.k=k
        if x<0:
            tube('fh',[(0,0,-.3),(0,0,.35)],[.035,.026],'metal',k); obj('fb',[(-.1,-.018,.35),(.1,-.018,.35),(.1,.018,.35),(-.1,.018,.35),(-.1,-.018,.45),(.1,-.018,.45),(.1,.018,.45),(-.1,.018,.45)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(0,3,2,1)],'metal',k,False)
            for q in (-.08,-.027,.027,.08): tube('ft',[(q,0,.44),(q,0,.68)],[.02,.012],'metal',k)
        else:
            tube('sh',[(0,0,-.3),(0,0,.4)],[.035,.026],'metal',k); b=ball('sb',.15,'metal',k); b.scale=(.85,.3,1.25); b.location=(0,0,.55)
    def pose(s,t,x=None,y=1.62,z=0,lean=0,twist=0,sq=1,fat=1,mouth=.0,smile=1,look=(0,-1,0),blink=0,arm=(20,20),armx=(0,0),roll=0,sc=1):
        s.root.hide_render=False; s.root.location=(s.x if x is None else x,y,z); s.root.rotation_euler=(0,0,twist); s.root.scale=(sc,)*3
        s.lean.rotation_euler=(lean,roll,0); s.body.scale=(fat/math.sqrt(sq),fat/math.sqrt(sq),sq)
        L=Vector(look).normalized()
        for i,(e,p) in enumerate(s.eyes):
            p.location=L*(.105); e.scale=(1,1,1) if blink<.5 else (.8,1.12,.085); e.rotation_euler=(0,0 if blink<.5 else (-.22 if i==0 else .22),0); w=e.children[0]; w.data.materials[0]=M['eye' if blink<.5 else 'ink']; p.scale=(1,1,1) if blink<.5 else (.01,.01,.01)
        o=mouth; s.mo.location=(0,s.my+.03,s.mz+.05+.05*o); s.mo.scale=(lerp(.95,.85,o),lerp(.35,.55,o),lerp(.42,1.25,o)); s.to.location=(0,-.06,-.175); s.to.scale=(.95,.8,.35)
        for q,sx in s.teeth: q.location=(sx,s.my-.055,s.mz+lerp(.022,.06,o)); q.scale=(1.1,.6,.9)
        for (a,sx),d,ax in zip(s.arms,arm,armx): a.rotation_euler=(math.radians(ax),math.radians(-sx*d),0)
        vis(s.root,sc>.01)
def vis(o,v):
    for c in o.children_recursive: c.hide_render=not v
P=Char('pro','blue',1.95,.50,-.72,3); A=Char('amy','pink',1.55,.62,.74,8)
# ---------- powder & scoop
pil=empty('pile'); 
def pile(x,s):
    e=empty('pp',pil); K=60; v=[];f=[]
    for j in range(K):
        for i in range(K):
            X=(i/(K-1)*2-1);Y=(j/(K-1)*2-1); r=math.hypot(X,Y); h=max(0,(1-r))**1.25*.62*(1+.25*mn.noise(Vector((X*3+x,Y*3,0))))
            v.append((X,Y*.8,h-.004-(.02 if r>=1 else 0)))
    for j in range(K-1):
        for i in range(K-1): f.append((j*K+i,j*K+i+1,(j+1)*K+i+1,(j+1)*K+i))
    obj('pile',v,f,'powder',e); e.location=(x,1.72,0); return e
piles=[pile(-.72,1),pile(.74,1)]
grains=[]
for i in range(150):
    o=ball(f'g{i}',random.uniform(.012,.038),'powder',seg=8); grains.append((o,[random.random() for _ in range(7)]))
SC=empty('scoop'); tr=empty('scoopR',SC)
cp=[(.001,-.30),(.2,-.27),(.33,-.16),(.38,0),(.39,.12),(.345,.12),(.33,0),(.28,-.13),(.17,-.22),(.001,-.25)]
lathe('cup',sub(cp),'wood',48,tr); tube('hdl',[(.34,0,.06),(.7,0,.10),(1.2,0,.16),(1.9,0,.22)],[.075,.06,.07,.10],'wood',tr)
fill=ball('fill',.335,'powder',tr); fill.scale=(1,1,.45); fill.location=(0,0,.06)
# stars
stars=[]
for x,y,z,s0 in [(-1.12,-.75,.75,.17),(1.02,-1.0,.62,.12),(.5,-.1,.55,.10)]:
    v=[];f=[]
    for d in (-.25,.25):
        for k in range(8):
            r=1 if k%2==0 else .33; v.append((r*math.sin(k*math.pi/4),d*.5,r*math.cos(k*math.pi/4)))
    f=[tuple(range(8)),tuple(range(8,16))[::-1]]+[(k,(k+1)%8,8+(k+1)%8,8+k) for k in range(8)]
    o=obj('st',v,f,'star',smooth=False); b=o.modifiers.new('b','BEVEL'); b.width=.06; b.segments=3; o.location=(x,y,z); stars.append((o,s0))
# ---------- clay words
vf=bpy.data.fonts.load(FONT)
class Line:
    def __init__(s,txt,size,x,y,z,m,t0,t1,stag=.05,rot=0,track=0,first=False):
        s.t0,s.t1,s.stag,s.first=t0,t1,stag,first; ft=ImageFont.truetype(FONT,1000); s.L=[]; W=ft.getlength(txt)/1000*size+track*(len(txt)-1)
        cols=m if isinstance(m,list) else [m]*len(txt)
        for i,ch in enumerate(txt):
            if ch==' ': continue
            cu=bpy.data.curves.new('t','FONT'); cu.body=ch; cu.font=vf; cu.size=size; cu.extrude=.05*size; cu.bevel_depth=.028*size; cu.bevel_resolution=3; cu.align_x='CENTER'; cu.resolution_u=6
            o=bpy.data.objects.new('t',cu); S.collection.objects.link(o); cu.materials.append(M[cols[i]])
            a=ft.getlength(txt[:i])/1000*size+track*i; b=ft.getlength(txt[:i+1])/1000*size+track*i
            o.location=(x-W/2+(a+b)/2,y,z); s.L.append((o,i,o.location.copy(),random.Random(i*7+len(txt))))
    def set(s,t,k):
        for o,i,p,r in s.L:
            q=pop(t,s.t0+i*s.stag,.34) if not s.first else 1
            out=1-ss(t,s.t1-.17+i*.008,s.t1+i*.008); q*=out
            o.hide_render=q<=.02; w=random.Random(i*31)
            o.scale=(max(q,.02),)*3; o.location=p+Vector((w.uniform(-.008,.008),0,w.uniform(-.012,.012)))
            if s.first: o.location.z+=.17*max(0,math.sin(cl((t-.12-i*.045)/.36)*math.pi))
            o.rotation_euler=(math.pi/2,math.radians(w.uniform(-1.6,1.6)+((i*37)%7-3)*.8),0)
