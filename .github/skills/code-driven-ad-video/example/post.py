import subprocess,sys,cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
W,H=1080,1920; DUR=219
SH=[0,43,70,101,132,156,219]   # push-in restarts per shot (43 = after pull-back)
f=subprocess.run(['fc-match','-f','%{file}','Inter:semibold'],capture_output=True,text=True).stdout
lab=Image.new('RGBA',(W,60),(0,0,0,0)); d=ImageDraw.Draw(lab); ft=ImageFont.truetype(f,27); s='Unofficial concept by AdBrain'; w=d.textlength(s,font=ft); d.text(((W-w)/2,14),s,font=ft,fill=(42,20,32,190))
L=np.array(lab).astype(np.float32); LA=L[...,3:]/255; LC=L[...,:3]
rng=np.random.default_rng(1); G=[cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),.7)*3.2 for _ in range(5)]
only=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else None
ff=None if only else subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-i','mix.wav','-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-c:a','aac','-b:a','224k','-ar','48000','-movflags','+faststart','-shortest',sys.argv[1]],stdin=subprocess.PIPE)
for k in range(DUR):
    if only and k not in only: continue
    im=cv2.imread(f'fr/{k:04d}.png')[...,::-1]
    im=im.copy(); im[:6]=im[6:12][::-1]; im[-4:]=im[-8:-4][::-1]
    for h in (0,1):
        t=k+h/2; i=max(j for j in range(len(SH)-1) if k>=SH[j]); u=(t-SH[i])/(SH[i+1]-SH[i])
        z=1+.035*u if i!=0 else 1+.03*min(t/14,1)*(1-max(0,min(1,(t-14)/10)))
        q=max(0,min(1,(t-15)/11)); sh=66*q*q*(3-2*q); M=np.array([[z,0,W/2*(1-z)],[0,z,H*.47*(1-z)+sh]],np.float32); o=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
        o=o.astype(np.int16)+G[k%5].astype(np.int16)[...,None]; o=np.clip(o,0,255).astype(np.uint8)
        r=o[150:210]; o[150:210]=(r*(1-LA)+LC*LA).astype(np.uint8)
        if only: 
            if h==0: Image.fromarray(o).save(f'st/post{k}.png')
        else: ff.stdin.write(o.tobytes())
if ff: ff.stdin.close(); ff.wait()
