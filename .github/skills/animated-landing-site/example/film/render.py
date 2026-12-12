#!/usr/bin/env python3
"""Films film.html: seeks frame by frame, pipes JPEG screenshots into ffmpeg, one file per 3.3 s chunk, then joins them."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ARGS=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--force-color-profile=srgb']
FPS=30; TOTAL=19.8; CH=3.3; N=round(TOTAL*FPS); PER=round(CH*FPS)
only=[int(a) for a in sys.argv[1:]] or list(range(N//PER))
os.makedirs('chunks',exist_ok=True)
t0=time.time()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS)
    pg=b.new_page(viewport={'width':720,'height':1280},device_scale_factor=1)
    pg.goto('http://127.0.0.1:8794/film.html',wait_until='load'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(800)
    for c in only:
        tmp=f'chunks/tmp-{c}.mp4'; out=f'chunks/c{c}.mp4'
        ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-r',str(FPS),'-movflags','+faststart',tmp],stdin=subprocess.PIPE)
        for i in range(c*PER,(c+1)*PER):
            pg.evaluate(f'seek({i/FPS:.5f})')
            ff.stdin.write(pg.screenshot(type='jpeg',quality=92))
        ff.stdin.close()
        if ff.wait()==0: os.replace(tmp,out); print('chunk',c,'ok',round(time.time()-t0,1),'s',flush=True)
        else: print('chunk',c,'FAILED'); sys.exit(1)
    b.close()
# Join the chunks without encoding again, then make the small web copy:
#   printf "file 'chunks/c%d.mp4'\n" 0 1 2 3 4 5 > list.txt
#   ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy -movflags +faststart film-9x16.mp4
#   ffmpeg -v error -y -i film-9x16.mp4 -vf scale=540:960:flags=lanczos -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p -an -movflags +faststart ../site/assets/film/film.mp4
# Serve this folder first: python3 -m http.server 8794 --bind 127.0.0.1
# Film only some chunks after an edit: python3 render.py 3 4 5
