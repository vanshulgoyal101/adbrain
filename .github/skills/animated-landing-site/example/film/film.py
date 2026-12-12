#!/usr/bin/env python3
"""AdBrain brand film, 720x1280 (9:16), 19.8 s loop. Every motion is a CSS animation, so any moment can be drawn by seeking."""
import re, pathlib
HERE = pathlib.Path(__file__).parent
src = (HERE.parent / 'site' / 'build' / 'build.py').read_text()   # the brain character is taken from the site, so both stay the same
ns = {}
exec(re.search(r"def brain_inner\(uid\):.*?(?=\n\ndef brain\()", src, re.S).group(0), ns)
brain_inner = ns['brain_inner']
STAR = 'M0-12C1.5-3 3-1.5 12 0 3 1.5 1.5 3 0 12-1.5 3-3 1.5-12 0-3-1.5-1.5-3 0-12Z'
LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="#2D9CDB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14.5 6l3 3"/></svg>'
CHAT = '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3z" fill="#1FB85A"/><circle cx="8.2" cy="12" r="1.3" fill="#fff"/><circle cx="12" cy="12" r="1.3" fill="#fff"/><circle cx="15.8" cy="12" r="1.3" fill="#fff"/></svg>'
ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8h11M9 4l4 4-4 4"/></svg>'
CURSOR = '<svg viewBox="0 0 40 46"><path d="M6 3l28 20-13 3 8 15-7 3.5-8-15L5 38z" fill="#14263F" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/></svg>'
def cap(c): return f'<svg class="cap" viewBox="0 0 720 140" preserveAspectRatio="none"><path d="M0 46C120 0 250 96 380 44S620 8 720 52V140H0Z" fill="{c}" opacity=".5"/><path d="M0 70C130 22 260 118 390 68S620 30 720 78V141H0Z" fill="{c}"/></svg>'
def star(x, y, s, d, c='#fff'): return f'<svg class="st" style="left:{x}px;top:{y}px;width:{s}px;height:{s}px;animation-delay:{d}s" viewBox="-12 -12 24 24"><path d="{STAR}" fill="{c}"/></svg>'
def mascot(uid, cls=''): return f'<svg class="mascot {cls}" viewBox="0 0 200 190">{brain_inner(uid)}</svg>'

HTML = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AdBrain film</title>
<style>
@font-face{{font-family:A;src:url(assets/fonts/archivo-latin-wdth-normal.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-style:normal}}
@font-face{{font-family:A;src:url(assets/fonts/archivo-latin-wdth-italic.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-style:italic}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:720px;height:1280px;overflow:hidden;background:#7CC8F4}}
body{{font-family:A,sans-serif;color:#14263F;-webkit-font-smoothing:antialiased}}
#film{{position:relative;width:720px;height:1280px;overflow:hidden}}
svg{{display:block}}
.sc{{position:absolute;inset:0}}
.sc.in{{animation:scIn .78s cubic-bezier(.72,0,.16,1) var(--at) both}}
@keyframes scIn{{from{{transform:translateY(1440px)}}to{{transform:translateY(0)}}}}
.cap{{position:absolute;left:0;right:0;top:-139px;width:720px;height:140px}}
.sky{{background:radial-gradient(ellipse 88% 46% at 50% 44%,#DDF3FE 0%,rgba(221,243,254,0) 70%),#7CC8F4}}
.milk{{background:#FBF6EE}}
.blue{{background:radial-gradient(circle 440px at 50% 44%,#2AA4F4 0%,rgba(42,164,244,0) 100%),#0A7BDB}}
.navy{{background:radial-gradient(circle 520px at 50% 40%,#0E5596 0%,rgba(14,85,150,0) 100%),#06345C}}
.abs{{position:absolute}}
.x{{position:absolute;inset:0;animation:xo .78s cubic-bezier(.72,0,.16,1) var(--xt) both}}
@keyframes xo{{to{{transform:translateY(-170px)}}}}
.h{{position:absolute;left:0;right:0;font-weight:700;font-stretch:125%;letter-spacing:-.055em;line-height:.98;text-align:center;color:#14263F}}
.h em{{display:block;font-style:italic;font-weight:400;letter-spacing:-.05em;color:#2D9CDB}}
.blue .h,.navy .h{{color:#fff}}.blue .h em,.navy .h em{{color:#BFE4FB}}
.eb{{position:absolute;left:0;right:0;font-weight:600;font-size:22px;letter-spacing:.3em;text-transform:uppercase;text-align:center;color:#2D9CDB}}
.blue .eb{{color:#BFE4FB}}
.a{{animation-fill-mode:both;animation-delay:var(--d)}}
.pop{{animation-name:pop;animation-duration:.72s;animation-timing-function:cubic-bezier(.3,1.55,.5,1)}}
@keyframes pop{{from{{opacity:0;transform:scale(.25)}}35%{{opacity:1}}to{{opacity:1;transform:scale(1)}}}}
.rise{{animation-name:rise;animation-duration:.85s;animation-timing-function:cubic-bezier(.16,.84,.22,1)}}
@keyframes rise{{from{{opacity:0;transform:translateY(80px)}}to{{opacity:1;transform:none}}}}
.fade{{animation-name:fade;animation-duration:.5s;animation-timing-function:ease-out}}
@keyframes fade{{from{{opacity:0}}to{{opacity:1}}}}
.fl{{animation:fl 3.3s ease-in-out infinite alternate}}
.fl.f2{{animation-duration:2.2s;animation-delay:-1.1s}}
@keyframes fl{{from{{transform:translateY(-9px)}}to{{transform:translateY(9px)}}}}
.st{{position:absolute;animation:tw 1.1s ease-in-out infinite alternate}}
@keyframes tw{{from{{transform:scale(.35) rotate(0);opacity:.5}}to{{transform:scale(1.1) rotate(45deg);opacity:1}}}}
.mascot{{overflow:visible}}
.mascot .eye{{transform-box:fill-box;transform-origin:center;animation:blink 3.3s infinite}}
@keyframes blink{{0%,90%,100%{{transform:scaleY(1)}}94%{{transform:scaleY(.08)}}}}
.shadow{{box-shadow:0 34px 60px -30px rgba(4,41,71,.55)}}
.deco{{position:absolute;border-radius:50%}}

/* 1: the problem */
.word{{position:absolute;left:0;right:0;top:520px;text-align:center;font-weight:800;font-stretch:125%;font-size:330px;letter-spacing:-.06em;line-height:.8;color:rgba(255,255,255,.2)}}
.q{{display:flex;align-items:center;gap:20px;padding:26px 34px 26px 26px;border-radius:34px;background:#fff;font-weight:600;font-size:35px;letter-spacing:-.02em;line-height:1.15;white-space:nowrap}}
.q i{{flex:none;width:50px;height:50px;border-radius:50%}}
.out1{{animation:out1 .7s cubic-bezier(.6,0,.9,.4) 2.35s forwards}}
@keyframes out1{{to{{transform:translateY(-260px) scale(.86);opacity:0}}}}
.chip1{{position:absolute;left:50%;top:120px;translate:-50% 0;display:flex;align-items:center;gap:14px;padding:14px 26px 14px 18px;border-radius:99px;background:rgba(255,255,255,.6);box-shadow:inset 0 0 0 2px rgba(255,255,255,.8);font-weight:600;font-size:24px;white-space:nowrap}}
.chip1 i{{width:16px;height:16px;border-radius:50%;background:#C2506D;box-shadow:0 0 0 7px rgba(194,80,109,.2)}}

/* 2: paste the link */
.bar{{position:absolute;left:44px;top:610px;width:632px;height:122px;border-radius:61px;background:#fff;display:flex;align-items:center;gap:20px;padding:0 36px;font-weight:500;font-size:34px;letter-spacing:-.01em;color:#33475E;white-space:nowrap;box-shadow:0 40px 70px -34px rgba(6,60,110,.5),0 0 0 2px rgba(20,38,63,.05)}}
.bar svg{{flex:none;width:44px;height:44px}}
.bar .ph{{color:#9AA8B6}}
#caret{{display:inline-block;width:4px;height:42px;margin-left:4px;background:#2D9CDB;vertical-align:-7px}}
.go{{position:absolute;left:160px;top:776px;width:400px;height:112px;border-radius:56px;background:#14263F;color:#fff;display:flex;align-items:center;justify-content:center;gap:18px;font-weight:600;font-size:37px;box-shadow:0 30px 50px -24px rgba(20,38,63,.7)}}
.go svg{{width:34px;height:34px}}
.press{{animation:press .5s cubic-bezier(.3,1.6,.5,1) 5.42s both}}
@keyframes press{{0%{{transform:scale(1)}}28%{{transform:scale(.9);filter:brightness(1.5)}}100%{{transform:scale(1)}}}}
.ring1{{position:absolute;left:470px;top:842px;width:20px;height:20px;margin:-10px;border-radius:50%;border:5px solid #2D9CDB;opacity:0;animation:ring1 .7s ease-out 5.42s both}}
@keyframes ring1{{from{{opacity:.9;transform:scale(1)}}to{{opacity:0;transform:scale(11)}}}}
.cur{{position:absolute;left:0;top:0;width:62px;height:72px;filter:drop-shadow(0 8px 10px rgba(4,41,71,.35))}}
.cur2{{animation:cur2 1.9s both 4.55s}}
@keyframes cur2{{0%{{transform:translate(690px,1330px)}}42%{{transform:translate(462px,836px);animation-timing-function:ease-in}}46%{{transform:translate(462px,836px) scale(.82)}}52%{{transform:translate(462px,836px)}}100%{{transform:translate(520px,900px)}}}}
.cur2{{animation-timing-function:cubic-bezier(.3,.7,.2,1)}}

/* 3: the brain makes three ads */
.prog{{position:absolute;left:150px;top:186px;width:420px;height:420px;transform:rotate(-90deg)}}
.prog circle{{fill:none;stroke-width:12;stroke-linecap:round}}
.prog .run{{stroke:#fff;stroke-dasharray:1257;stroke-dashoffset:1257;animation:run 1.35s cubic-bezier(.5,0,.2,1) 7s both}}
@keyframes run{{to{{stroke-dashoffset:0}}}}
.wig{{animation:wig .55s ease-in-out infinite alternate}}
@keyframes wig{{from{{transform:rotate(-5deg) translateY(-5px)}}to{{transform:rotate(5deg) translateY(5px)}}}}
.adc{{position:absolute;width:206px;height:366px;border-radius:26px;background:#fff;padding:7px;box-shadow:0 40px 60px -30px rgba(2,32,66,.75)}}
.adc img{{width:100%;height:100%;object-fit:cover;border-radius:20px;display:block}}
.fan{{animation-name:fan;animation-duration:.85s;animation-timing-function:cubic-bezier(.25,1.3,.4,1);animation-fill-mode:both;animation-delay:var(--d)}}
@keyframes fan{{from{{opacity:0;transform:translate(var(--fx),var(--fy)) scale(.12) rotate(0deg)}}30%{{opacity:1}}to{{opacity:1;transform:translate(0,0) scale(1) rotate(var(--r))}}}}

/* 4: you approve */
.pick{{position:absolute;left:226px;top:400px;width:268px;height:476px;border-radius:32px;background:#fff;padding:9px;box-shadow:0 46px 70px -36px rgba(20,38,63,.6)}}
.pick img{{width:100%;height:100%;object-fit:cover;border-radius:24px;display:block}}
.tick{{position:absolute;right:-30px;top:-30px;width:92px;height:92px}}
.panel{{position:absolute;left:50px;top:912px;width:620px;border-radius:38px;background:#fff;padding:30px 36px 32px;box-shadow:0 40px 70px -40px rgba(20,38,63,.55),0 0 0 2px rgba(20,38,63,.04)}}
.row{{display:flex;align-items:center;justify-content:space-between;font-weight:500;font-size:31px;color:#46586C}}
.row b{{font-weight:700;font-size:34px;color:#14263F}}
.trk{{position:relative;height:12px;border-radius:6px;background:#E6EDF3;margin:22px 0 30px}}
.trk i{{position:absolute;left:0;top:0;bottom:0;width:100%;border-radius:6px;background:#0A7BDB;transform-origin:0 50%;animation:trk .7s cubic-bezier(.3,.8,.2,1) 10.7s both}}
@keyframes trk{{from{{transform:scaleX(.08)}}to{{transform:scaleX(.42)}}}}
.trk u{{position:absolute;left:-17px;top:-11px;width:34px;height:34px;border-radius:50%;background:#fff;box-shadow:0 0 0 6px #0A7BDB;animation:knob .7s cubic-bezier(.3,.8,.2,1) 10.7s both}}
@keyframes knob{{from{{transform:translateX(44px)}}to{{transform:translateX(230px)}}}}
.sw{{position:relative;width:96px;height:54px;border-radius:27px;background:#D5DEE7;animation:swbg .3s ease-out 11.8s both}}
@keyframes swbg{{to{{background:#1FB85A}}}}
.sw::after{{content:"";position:absolute;left:6px;top:6px;width:42px;height:42px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.22);animation:swk .4s cubic-bezier(.3,1.5,.5,1) 11.8s both}}
@keyframes swk{{to{{transform:translateX(42px)}}}}
.cur4{{animation:cur4 1.7s cubic-bezier(.3,.7,.2,1) 10.95s both}}
@keyframes cur4{{0%{{transform:translate(700px,1340px)}}45%{{transform:translate(596px,1096px);animation-timing-function:ease-in}}50%{{transform:translate(596px,1096px) scale(.82)}}56%{{transform:translate(596px,1096px)}}100%{{transform:translate(640px,1170px)}}}}
.swap{{position:relative;display:inline-grid}}
.swap span{{grid-area:1/1}}
.swap .s-a{{animation:fadeOut .25s ease-out 11.8s both}}
.swap .s-b{{color:#1FB85A;font-weight:700;animation:fade .3s ease-out 11.85s both}}
@keyframes fadeOut{{to{{opacity:0}}}}

/* 5: live, chats arrive */
.phone{{position:absolute;left:216px;top:300px;width:288px;height:592px;border-radius:50px;background:#0B2B4A;padding:12px;box-shadow:0 60px 80px -40px rgba(2,32,66,.85)}}
.phone img{{width:100%;height:100%;object-fit:cover;border-radius:38px;display:block}}
.phone .sp{{position:absolute;left:28px;top:28px;padding:8px 14px;border-radius:99px;background:rgba(255,255,255,.92);font-weight:600;font-size:17px}}
.livep{{position:absolute;left:292px;top:226px;width:136px;height:50px;border-radius:25px;background:#1FB85A;color:#fff;display:flex;align-items:center;justify-content:center;gap:12px;font-weight:700;font-size:23px;letter-spacing:.1em}}
.livep i{{width:13px;height:13px;border-radius:50%;background:#fff}}
.plat{{display:inline-flex;padding:17px 28px;border-radius:99px;background:#fff;font-weight:600;font-size:29px;color:#14263F;white-space:nowrap}}
.msg{{display:flex;align-items:center;gap:15px;padding:20px 26px 20px 20px;border-radius:30px 30px 30px 8px;background:#fff;font-weight:600;font-size:29px;letter-spacing:-.01em;white-space:nowrap}}
.msg svg{{flex:none;width:44px;height:44px}}
.msg.r{{border-radius:30px 30px 8px 30px}}

/* 6: sign-off */
.logo{{position:absolute;left:110px;top:270px;width:500px}}
.logo img{{width:100%;display:block}}
.free{{position:absolute;left:50%;top:960px;translate:-50% 0}}
.free div{{display:flex;align-items:center;gap:16px;padding:24px 40px;border-radius:99px;background:#fff;color:#14263F;font-weight:700;font-size:34px;white-space:nowrap;box-shadow:0 30px 50px -24px rgba(0,0,0,.5)}}
.free svg{{width:30px;height:30px}}
</style></head><body>
<div id="film">

<!-- 1 -->
<div class="sc sky">
<div class="x" style="--xt:3.0s">
  <div class="word a fade" style="--d:.05s">ads?</div>
  <div class="chip1 a fade" style="--d:.1s"><i></i>Ads for local businesses</div>
  <div class="out1 abs" style="left:0;top:0;right:0;height:900px">
    <div class="abs" style="left:54px;top:286px;rotate:-5deg"><div class="fl"><div class="q shadow a pop" style="--d:.25s"><i style="background:#F49AAE"></i>How do I run ads?</div></div></div>
    <div class="abs" style="right:40px;top:462px;rotate:4deg"><div class="fl f2"><div class="q shadow a pop" style="--d:.7s"><i style="background:#F5A742"></i>Ads Manager is confusing</div></div></div>
    <div class="abs" style="left:84px;top:650px;rotate:-3deg"><div class="fl"><div class="q shadow a pop" style="--d:1.15s"><i style="background:#0A7BDB"></i>No time. No ad team.</div></div></div>
  </div>
  <div class="h a rise" style="top:930px;font-size:112px;--d:1.7s">Ads feel<em style="color:#0566C4">hard?</em></div>
</div>
</div>

<!-- 2 -->
<div class="sc in milk" style="--at:3s">{cap('#FBF6EE')}
<div class="x" style="--xt:6.3s">
  <div class="deco fl" style="left:560px;top:120px;width:260px;height:260px;background:#F49AAE;opacity:.35"></div>
  <div class="deco fl f2" style="left:-90px;top:1010px;width:240px;height:240px;border:26px solid #BFE4FB"></div>
  <div class="eb a fade" style="top:236px;--d:3.55s">Step 1</div>
  <div class="h a rise" style="top:296px;font-size:80px;--d:3.5s">Tell us about<em>your business.</em></div>
  <div class="a pop" style="--d:3.7s"><div class="bar">{LINK}<span><span id="typed" class="ph">About your business</span><i id="caret"></i></span></div></div>
  <div class="a pop" style="--d:3.85s"><div class="go press">Make my ad {ARROW}</div></div>
  <div class="ring1"></div>
  <div class="cur cur2">{CURSOR}</div>
</div>
</div>

<!-- 3 -->
<div class="sc in blue" style="--at:6.3s">{cap('#0A7BDB')}
<div class="x" style="--xt:9.6s">
  <div class="eb a fade" style="top:96px;--d:6.85s">Step 2</div>
  <svg class="prog a fade" style="--d:6.9s" viewBox="0 0 420 420"><circle cx="210" cy="210" r="200" stroke="rgba(255,255,255,.22)"/><circle class="run" cx="210" cy="210" r="200"/></svg>
  <div class="abs a pop" style="left:215px;top:262px;width:290px;--d:6.8s"><div class="wig">{mascot('f3')}</div></div>
  {star(108, 240, 46, 0)}{star(590, 300, 34, -.4)}{star(560, 150, 24, -.8)}{star(140, 520, 26, -.6)}
  <div class="adc fan" style="left:70px;top:640px;--d:7.5s;--fx:187px;--fy:-420px;--r:-9deg"><img src="assets/ads/callixe.webp" alt=""></div>
  <div class="adc fan" style="left:444px;top:640px;--d:7.8s;--fx:-187px;--fy:-420px;--r:9deg"><img src="assets/ads/ovrn-ugc.webp" alt=""></div>
  <div class="adc fan" style="left:257px;top:616px;--d:7.65s;--fx:0px;--fy:-396px;--r:0deg"><img src="assets/ads/pupwise.webp" alt=""></div>
  <div class="h a rise" style="top:1030px;font-size:100px;--d:8.2s">3 ads.<em>1 minute.</em></div>
</div>
</div>

<!-- 4 -->
<div class="sc in milk" style="--at:9.6s">{cap('#FBF6EE')}
<div class="x" style="--xt:12.9s">
  <div class="deco fl" style="left:-110px;top:330px;width:250px;height:250px;background:#BFE4FB;opacity:.7"></div>
  <div class="deco fl f2" style="left:610px;top:560px;width:190px;height:190px;border:22px solid #F49AAE;opacity:.5"></div>
  <div class="eb a fade" style="top:110px;--d:10.15s">Step 3</div>
  <div class="h a rise" style="top:156px;font-size:104px;--d:10.1s">You<em>approve.</em></div>
  <div class="a pop" style="--d:10.25s"><div class="pick"><img src="assets/ads/pupwise.webp" alt="">
    <svg class="tick a pop" style="--d:12s" viewBox="0 0 92 92"><circle cx="46" cy="46" r="40" fill="#1FB85A" stroke="#fff" stroke-width="8"/><path d="M28 47l13 13 24-28" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>
  <div class="a rise" style="--d:10.4s"><div class="panel">
    <div class="row"><span>Daily limit</span><b>$20</b></div>
    <div class="trk"><i></i><u></u></div>
    <div class="row"><span class="swap"><span class="s-a">Approve and go live</span><span class="s-b">Approved. Going live</span></span><span class="sw"></span></div>
  </div></div>
  <div class="cur cur4">{CURSOR}</div>
</div>
</div>

<!-- 5 -->
<div class="sc in blue" style="--at:12.9s">{cap('#0A7BDB')}
<div class="x" style="--xt:16.2s">
  <div class="eb a fade" style="top:120px;--d:13.45s">Step 4</div>
  <div class="a rise" style="--d:13.4s"><div class="phone"><img src="assets/ads/pupwise.webp" alt=""><span class="sp">Sponsored</span></div></div>
  <div class="a pop" style="--d:13.8s"><div class="livep"><i></i>LIVE</div></div>
  <div class="abs" style="left:30px;top:352px;rotate:-7deg"><div class="fl"><div class="plat shadow a pop" style="--d:13.9s">Facebook</div></div></div>
  <div class="abs" style="left:474px;top:330px;rotate:5deg"><div class="fl f2"><div class="plat shadow a pop" style="--d:14.02s">Instagram</div></div></div>
  <div class="abs" style="left:52px;top:478px;rotate:5deg"><div class="fl f2"><div class="plat shadow a pop" style="--d:14.14s">TikTok</div></div></div>
  <div class="abs" style="left:462px;top:456px;rotate:-6deg"><div class="fl"><div class="plat shadow a pop" style="--d:14.26s">WhatsApp</div></div></div>
  <div class="abs" style="left:300px;top:610px"><div class="fl f2"><div class="msg r shadow a pop" style="--d:14.55s">{CHAT}Is this available?</div></div></div>
  <div class="abs" style="left:34px;top:716px"><div class="fl"><div class="msg shadow a pop" style="--d:14.95s">{CHAT}What is the price?</div></div></div>
  <div class="abs" style="left:262px;top:822px"><div class="fl f2"><div class="msg r shadow a pop" style="--d:15.35s">{CHAT}Can I book today?</div></div></div>
  <div class="h a rise" style="top:1010px;font-size:84px;--d:14.15s">Customers on<em>WhatsApp.</em></div>
</div>
</div>

<!-- 6 -->
<div class="sc in navy" style="--at:16.2s">{cap('#06345C')}
<div class="x" style="--xt:19.02s">
  {star(120, 250, 40, 0, '#BFE4FB')}{star(580, 300, 28, -.5, '#BFE4FB')}{star(600, 640, 22, -.8, '#F49AAE')}{star(96, 660, 26, -.3, '#F49AAE')}
  <div class="a pop" style="--d:16.8s"><div class="logo"><div class="fl"><img src="assets/img/logo-on-dark.png" alt="adbrain"></div></div></div>
  <div class="h a rise" style="top:610px;font-size:72px;--d:17.2s">You build<br>the business.<em>We bring<br>the customers.</em></div>
  <div class="free"><div class="a pop" style="--d:17.6s">Free trial worth CA$500 {ARROW}</div></div>
</div>

<!-- loop: the sky comes back -->
<div class="sc in sky" style="--at:19.02s">{cap('#7CC8F4')}</div>
</div>

</div>
<script>
const LINK = 'We sell healthy dog treats', T0 = 3.95, T1 = 5.05, TOTAL = 19.8;
const typed = document.getElementById('typed'), caret = document.getElementById('caret');
function tick(t) {{
  const n = t < T0 ? 0 : Math.min(LINK.length, Math.ceil((t - T0) / (T1 - T0) * LINK.length));
  typed.textContent = n ? LINK.slice(0, n) : 'About your business';
  typed.className = n ? '' : 'ph';
  caret.style.opacity = (t > T0 - .4 && (n < LINK.length ? true : Math.floor(t * 2.2) % 2 === 0)) ? 1 : 0;
}}
function seek(t) {{ document.getAnimations().forEach(a => {{ a.pause(); a.currentTime = t * 1000; }}); tick(t); }}
if (location.hash === '#play') {{ const s = performance.now(); (function f() {{ tick(((performance.now() - s) / 1000) % TOTAL); requestAnimationFrame(f); }})(); }} else seek(0);
</script></body></html>'''
(HERE / 'film.html').write_text(HTML)   # film.html loads fonts and pictures from ./assets: make it a link to ../site/assets (ln -s ../site/assets assets)
print('film.html', len(HTML))
