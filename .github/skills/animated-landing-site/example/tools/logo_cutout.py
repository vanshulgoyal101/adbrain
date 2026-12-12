"""Example from the AdBrain job: turns a logo drawn on a black background into two transparent PNGs (for light and dark pages), an app icon and a favicon.
The box X0,X1,Y0,Y1 and the colour tests are specific to that one logo picture. Read references/08-media.md before reusing it."""
import numpy as np, cv2
from PIL import Image
import sys
SRC, D = sys.argv[1], sys.argv[2].rstrip('/') + '/'   # usage: python3 logo_cutout.py logo.png out_folder
src=cv2.imread(SRC)[:,:,::-1].copy()   # RGB uint8
# the "b" has a curved bite on its left (the "circle" between d and b). Fill it so the b is one complete letter.
_mx=src.max(axis=2); _dark=_mx<48
X0,X1,Y0,Y1=659,702,412,574
moonbox=np.zeros(_dark.shape,bool); moonbox[Y0:Y1,X0:X1]=True
moon0=_dark&moonbox
_z=cv2.dilate(moon0.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)
_z&=(moon0|(_mx>=20))                                  # never touch the pure background outside the bite
_k=np.clip(_mx.astype(np.float32)/250.,0,1)[...,None]
src=np.where(_z[...,None],np.clip(src.astype(np.int32)+(1-_k)*255,0,255),src).astype(np.uint8)
print('bite filled, px',int(moon0.sum()))
H,W,_=src.shape
mx=src.max(axis=2); mn=src.min(axis=2)
dark=(mx<48).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(dark,4)
outer=lab[0,0]
white=((mn>200)&((mx-mn)<40)).astype(np.uint8); pink=((src[:,:,0]>150)&((mx-mn)>=40)).astype(np.uint8)
k=np.ones((7,7),np.uint8)
counters=np.zeros((H,W),bool); moon=np.zeros((H,W),bool)
for i in range(1,n):
    if i==outer or st[i,cv2.CC_STAT_AREA]<60: continue
    comp=(lab==i).astype(np.uint8); ring=cv2.dilate(comp,k)-comp
    w=int((ring&white).sum()); p=int((ring&pink).sum()); tot=max(1,w+p); fw=w/tot
    x,y,ww,hh,a=st[i]
    kind='counter' if fw>.8 else ('letter on brain' if fw<.12 else 'two-tone part of b')
    print(f'comp {i}: box x{x}-{x+ww} y{y}-{y+hh} area {a} white-border {fw:.2f} -> {kind}')
    if kind=='counter': counters|=comp.astype(bool)
    elif kind.startswith('two'): moon|=comp.astype(bool)
# 1) the black half of the "b" becomes the same colour as the rest of the letter (white here), edges included
zone=cv2.dilate(moon.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)
img=src.astype(np.int32)
kk=np.clip(mx.astype(np.float32)/250.,0,1)[...,None]
fixed=np.clip(img+(1-kk)*255,0,255)
img=np.where(zone[...,None],fixed,img).astype(np.uint8)
# 2) transparency: outer background and the counters of b and a; soft edges from brightness
bg=(lab==outer)|counters
dil=cv2.dilate(bg.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool); edge=dil&~bg
mx2=img.max(axis=2).astype(np.float32)
alpha=np.ones((H,W),np.float32); alpha[bg]=0; ea=np.clip(mx2/236.,0,1); alpha[edge]=ea[edge]
rgb=img.astype(np.float32); un=np.clip(rgb/np.maximum(alpha,1e-3)[...,None],0,255); rgb[edge]=un[edge]
out=np.dstack([rgb,alpha*255]).astype(np.uint8)
ys,xs=np.where(alpha>.02); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); pad=6; box=(x0-pad,y0-pad,x1+pad+1,y1+pad+1); print('bbox',box)
dark_v=Image.fromarray(out,'RGBA').crop(box); dark_v.save(D+'logo-on-dark.png')
o=out.astype(np.float32); r,g,b=o[...,0],o[...,1],o[...,2]
mn3=np.minimum(np.minimum(r,g),b); sat=np.maximum(np.maximum(r,g),b)-mn3
wgt=np.clip((mn3-150)/80,0,1)*(sat<46); navy=np.array([20,38,63],np.float32)
for i in range(3): o[...,i]=o[...,i]*(1-wgt)+navy[i]*wgt
light_v=Image.fromarray(o.astype(np.uint8),'RGBA').crop(box); light_v.save(D+'logo-on-light.png')
print('logo size',dark_v.size)
# icon: brain with "ad"
colw=((out[...,:3].min(axis=2)>200)&(out[...,3]>200)&((out[...,:3].max(axis=2)-out[...,:3].min(axis=2))<40)).sum(axis=0); firstw=int(np.argmax(colw>40)); print('first white column',firstw)
mark=Image.fromarray(out,'RGBA').crop((x0-pad,y0-pad,firstw-3,y1+pad+1)); S=max(mark.size); sq=Image.new('RGBA',(S,S),(0,0,0,0)); sq.paste(mark,((S-mark.width)//2,(S-mark.height)//2))
sq.resize((180,180),Image.LANCZOS).save(D+'icon-180.png'); sq.resize((64,64),Image.LANCZOS).save(D+'favicon.png')
# preview on the four page colours
bgs=[(143,210,246),(251,246,238),(10,123,219),(6,52,92)]
pv=Image.new('RGB',(dark_v.width*2+60,(dark_v.height+40)*2),(255,255,255))
for i,c in enumerate(bgs):
    t=Image.new('RGB',(dark_v.width+30,dark_v.height+40),c); v=light_v if i<2 else dark_v; t.paste(v,(15,20),v); pv.paste(t,((i%2)*(dark_v.width+30),(i//2)*(dark_v.height+40)))
pv.save('logo-preview.png')
