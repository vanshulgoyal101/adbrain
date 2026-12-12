#!/usr/bin/env python3
"""Builds index.html for the AdBrain site from style.css, app.js and the markup below."""
import os
import pathlib
import re

HERE = pathlib.Path(__file__).parent
OUT = pathlib.Path(os.environ['SITE_OUT']) if os.environ.get('SITE_OUT') else HERE.parent / 'index.html'
# Where the page's assets/ folder is served from: '' beside index.html, '/ca/' when the site is the adbrain.vanshul.com home page.
ASSET = os.environ.get('SITE_ASSET_PREFIX', '')
START = 'https://adbrain.vanshul.com/login?intro=1'
SIGNIN = 'https://adbrain.vanshul.com/login?mode=signin'
LEGAL = 'https://adbrain.vanshul.com'
EYY = 'https://eyyditors.com'   # the studio that made the example ads

ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4"/></svg>'
LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>'
PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14.5 6l3 3"/></svg>'
CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3z" fill="#1FB85A"/><circle cx="8.2" cy="12" r="1.3" fill="#fff"/><circle cx="12" cy="12" r="1.3" fill="#fff"/><circle cx="15.8" cy="12" r="1.3" fill="#fff"/></svg>'
EXT = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5"/></svg>'
STAR = 'M0-12C1.5-3 3-1.5 12 0 3 1.5 1.5 3 0 12-1.5 3-3 1.5-12 0-3-1.5-1.5-3 0-12Z'


def brain_inner(uid):
    """The AdBrain brain as a small character: the logo's pink brain (one picture) with a live face."""
    return f'''<image href="assets/img/brain.webp" width="200" height="190"/>
<circle cx="64" cy="111" r="8.5" fill="#E8718F" opacity=".55"/><circle cx="140" cy="111" r="8.5" fill="#E8718F" opacity=".55"/>
<g class="eye"><ellipse cx="84" cy="96" rx="8" ry="9.5" fill="#14263F"/><circle cx="86.8" cy="92.4" r="2.8" fill="#fff"/></g>
<g class="eye"><ellipse cx="120" cy="96" rx="8" ry="9.5" fill="#14263F"/><circle cx="122.8" cy="92.4" r="2.8" fill="#fff"/></g>
<path d="M90 113q12 12 24 0" fill="none" stroke="#14263F" stroke-width="3.6" stroke-linecap="round"/>'''

def brain(uid, cls):
    return f'<svg class="mascot {cls}" viewBox="0 0 200 190" aria-hidden="true">{brain_inner(uid)}</svg>'


def card(n, x, ad):
    return (f'<g class="card c{n}"><rect x="{x - 4}" y="292" width="104" height="178" rx="15" fill="#fff"/>'
            f'<image href="assets/ads/{ad}.webp" x="{x}" y="296" width="96" height="170" preserveAspectRatio="xMidYMid slice"/>'
            f'<rect x="{x - 2}" y="294" width="100" height="174" rx="14" fill="none" stroke="#fff" stroke-width="8"/></g>')


SCENE = f'''<svg class="scene" viewBox="88 24 656 520" role="img" aria-label="A founder tells the AdBrain brain about his business, picks one of three ads, and gets many chats from customers.">
<defs>
<radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="480" cy="285" r="270" fill="url(#glow)"/>
<circle cx="480" cy="285" r="182" fill="#fff" opacity=".06"/>
<ellipse cx="172" cy="525" rx="72" ry="9" fill="#043E7A" opacity=".34"/>
<ellipse cx="496" cy="498" rx="176" ry="9" fill="#043E7A" opacity=".2"/>

<path class="arc" d="M318 236Q420 120 538 164" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/>

<g class="s-brain"><svg x="520" y="58" width="190" height="180" viewBox="0 0 200 190">{brain_inner('s')}</svg></g>
<g transform="translate(506 74)"><path class="spk k1" d="{STAR}" fill="#fff"/></g>
<g transform="translate(724 110) scale(.7)"><path class="spk k2" d="{STAR}" fill="#fff"/></g>
<g transform="translate(540 236) scale(.55)"><path class="spk k3" d="{STAR}" fill="#fff"/></g>

{card(1, 330, 'callixe')}{card(3, 566, 'ovrn-ugc')}{card(2, 448, 'pupwise')}

<g class="pop frame"><rect x="437.3" y="264" width="117.4" height="202" rx="20" fill="none" stroke="#0B2B4A" stroke-width="8"/><rect x="479" y="262" width="34" height="8" rx="4" fill="#0B2B4A"/></g>
<g class="pop tick"><circle cx="548" cy="272" r="17" fill="#1FB85A" stroke="#fff" stroke-width="4"/><path d="M540 272l6 6 10-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
<g class="pop live"><rect x="461" y="224" width="70" height="26" rx="13" fill="#1FB85A"/><circle cx="476" cy="237" r="4" fill="#fff"/><text x="486" y="241.6" font-family="Archivo,sans-serif" font-size="12" font-weight="700" letter-spacing="1.4" fill="#fff">LIVE</text></g>
<g class="pop pf"><rect x="578" y="284" width="124" height="34" rx="17" fill="#fff"/><text x="640" y="306" text-anchor="middle" font-family="Archivo,sans-serif" font-size="14" font-weight="600" fill="#14263F">Facebook</text></g>
<g class="pop pi"><rect x="578" y="324" width="124" height="34" rx="17" fill="#fff"/><text x="640" y="346" text-anchor="middle" font-family="Archivo,sans-serif" font-size="14" font-weight="600" fill="#14263F">Instagram</text></g>
<g class="pop pt"><rect x="578" y="364" width="124" height="34" rx="17" fill="#fff"/><text x="640" y="386" text-anchor="middle" font-family="Archivo,sans-serif" font-size="14" font-weight="600" fill="#14263F">TikTok</text></g>
<g class="pop pw"><rect x="578" y="404" width="124" height="34" rx="17" fill="#fff"/><text x="640" y="426" text-anchor="middle" font-family="Archivo,sans-serif" font-size="14" font-weight="600" fill="#14263F">WhatsApp</text></g>

<g class="wa w1"><path d="M384 330h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#1FB85A" stroke="#fff" stroke-width="2.5"/><circle cx="393" cy="350" r="3.4" fill="#fff"/><circle cx="405" cy="350" r="3.4" fill="#fff"/><circle cx="417" cy="350" r="3.4" fill="#fff"/></g>
<g class="wa w2"><path d="M384 392h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#1FB85A" stroke="#fff" stroke-width="2.5"/><circle cx="393" cy="412" r="3.4" fill="#fff"/><circle cx="405" cy="412" r="3.4" fill="#fff"/><circle cx="417" cy="412" r="3.4" fill="#fff"/></g>
<g class="wa w3"><path d="M384 330h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#fff"/><circle cx="393" cy="350" r="3.4" fill="#1FB85A"/><circle cx="405" cy="350" r="3.4" fill="#1FB85A"/><circle cx="417" cy="350" r="3.4" fill="#1FB85A"/></g>
<g class="wa w4"><path d="M384 270h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#1FB85A" stroke="#fff" stroke-width="2.5"/><circle cx="393" cy="290" r="3.4" fill="#fff"/><circle cx="405" cy="290" r="3.4" fill="#fff"/><circle cx="417" cy="290" r="3.4" fill="#fff"/></g>
<g class="wa w5"><path d="M384 392h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#fff"/><circle cx="393" cy="412" r="3.4" fill="#1FB85A"/><circle cx="405" cy="412" r="3.4" fill="#1FB85A"/><circle cx="417" cy="412" r="3.4" fill="#1FB85A"/></g>
<g class="wa w6"><path d="M384 300h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#1FB85A" stroke="#fff" stroke-width="2.5"/><circle cx="393" cy="320" r="3.4" fill="#fff"/><circle cx="405" cy="320" r="3.4" fill="#fff"/><circle cx="417" cy="320" r="3.4" fill="#fff"/></g>
<g class="wa w7"><path d="M384 360h42a13 13 0 0 1 13 13v14a13 13 0 0 1-13 13h-30l-12 10v-10a13 13 0 0 1-13-13v-14a13 13 0 0 1 13-13z" fill="#fff"/><circle cx="393" cy="380" r="3.4" fill="#1FB85A"/><circle cx="405" cy="380" r="3.4" fill="#1FB85A"/><circle cx="417" cy="380" r="3.4" fill="#1FB85A"/></g>

<g class="owner"><g class="o-body">
<path d="M135 320h36l-2 186h-28z" fill="#EFE7DA"/>
<path d="M173 320h36l-6 186h-28z" fill="#E4DAC9"/>
<path d="M154 346v154M190 346l-1 154" stroke="#CFC2AD" stroke-width="2" stroke-linecap="round" opacity=".75"/>
<path d="M137 502h33c8 0 12 5 12 13v2h-54v-6c0-5 4-9 9-9z" fill="#fff"/><rect x="128" y="514" width="54" height="8.5" rx="4.2" fill="#C7D2DD"/><path d="M148 506l9 4M144 509l9 4" stroke="#C7D2DD" stroke-width="1.6" stroke-linecap="round"/>
<path d="M174 502h33c8 0 12 5 12 13v2h-54v-6c0-5 4-9 9-9z" fill="#fff"/><rect x="165" y="514" width="54" height="8.5" rx="4.2" fill="#C7D2DD"/><path d="M185 506l9 4M181 509l9 4" stroke="#C7D2DD" stroke-width="1.6" stroke-linecap="round"/>
<path d="M135 318h74v10h-74z" fill="#2B2320"/><rect x="167" y="317" width="10" height="12" rx="2" fill="#C9A45C"/>
<path d="M154 186h36l-3 136h-30z" fill="#fff"/>
<path d="M158 190q14 15 28 0" fill="none" stroke="#DCE3EB" stroke-width="3" stroke-linecap="round"/>
<path d="M172 214v104" stroke="#EEF2F6" stroke-width="2"/>
<path d="M117 218c0-15 9-21 25-25l18-5 7 40-7 112h-29c-8-40-14-84-14-122z" fill="#1B2F4E"/>
<path d="M227 218c0-15-9-21-25-25l-18-5-7 40 7 112h29c8-40 14-84 14-122z" fill="#1B2F4E"/>
<path d="M160 188l7 40-19-13zM184 188l-7 40 19-13z" fill="#2B4875"/>
<path d="M167 228l-7 112M177 228l7 112" fill="none" stroke="#10203A" stroke-width="2.4" stroke-linecap="round"/>
<path d="M131 298h19M194 298h19" stroke="#10203A" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="161" cy="270" r="2.6" fill="#10203A"/>
<path d="M161 162h22v26q-11 10-22 0z" fill="#B98152"/>
<g class="o-head">
<ellipse cx="141.5" cy="139" rx="5.5" ry="9" fill="#C28A5A"/><ellipse cx="202.5" cy="139" rx="5.5" ry="9" fill="#C28A5A"/>
<path d="M142 130c0-24 14-35 30-35s30 11 30 35c0 23-9 41-30 47-21-6-30-24-30-47z" fill="#D6A071"/>
<path d="M143 141c1 21 10 34 29 38 19-4 28-17 29-38-3 13-9 20-18 23-7-4-15-4-22 0-9-3-15-10-18-23z" fill="#1C191D"/>
<path d="M160 158q12-5 24 0-12 5-24 0z" fill="#1C191D"/>
<path class="o-calm" d="M164 166q8 5 16 0" fill="none" stroke="#F3D2B4" stroke-width="2.6" stroke-linecap="round"/>
<path class="o-grin" d="M161 163q11 3 22 0-1 10-11 10t-11-10z" fill="#fff"/>
<path d="M172 139q-4 10 0 13 3 2 6-1" fill="none" stroke="#B57E4E" stroke-width="2.2" stroke-linecap="round"/>
<path d="M140 131c-7-26 5-45 25-46 7-7 23-6 30 3 13 4 15 23 9 40-2-13-8-21-18-23-9 6-24 5-33-2-7 4-11 15-13 28z" fill="#17151A"/>
<path d="M156 93q7-6 16-5M178 88q9-1 15 5" fill="none" stroke="#3D3844" stroke-width="2.6" stroke-linecap="round"/>
<g class="o-brow"><path d="M149 124q8-5 17-1M178 123q9-4 17 1" fill="none" stroke="#17151A" stroke-width="3.2" stroke-linecap="round"/></g>
<g class="o-open"><g class="o-eye"><ellipse cx="158" cy="137" rx="5.4" ry="4.4" fill="#fff"/><circle cx="158.5" cy="137.3" r="3" fill="#2E1B10"/><circle cx="159.7" cy="136.2" r="1" fill="#fff"/></g>
<g class="o-eye"><ellipse cx="186" cy="137" rx="5.4" ry="4.4" fill="#fff"/><circle cx="186.5" cy="137.3" r="3" fill="#2E1B10"/><circle cx="187.7" cy="136.2" r="1" fill="#fff"/></g></g>
<g class="o-joy"><path d="M152 138q6-7 12 0M180 138q6-7 12 0" fill="none" stroke="#17151A" stroke-width="3" stroke-linecap="round"/></g>
<g fill="#fff" fill-opacity=".16" stroke="#17151A" stroke-width="2.6"><rect x="146.5" y="128" width="23" height="18" rx="7.5"/><rect x="174.5" y="128" width="23" height="18" rx="7.5"/></g>
<path d="M169.5 135q2.5-2 5 0M146.5 134l-5-1M197.5 134l5-1" fill="none" stroke="#17151A" stroke-width="2.4" stroke-linecap="round"/>
</g>
<g class="ua ua-l"><path d="M119 216c0-13 8-19 15-19s14 6 13 19l-4 58c-1 9-21 9-22 0z" fill="#243C63"/>
<g class="fa fa-l"><path d="M121 268c1-9 21-9 22 0l-3 62c0 6-17 6-17 0z" fill="#243C63"/><rect x="123" y="325" width="18" height="9" rx="4" fill="#fff"/>
<path d="M123 336c1-3 17-3 18 0l1 12c0 9-5 13-10 13s-10-4-10-13z" fill="#D6A071"/><ellipse cx="141.5" cy="346" rx="4" ry="7.5" fill="#D6A071"/></g></g>
<g class="ua ua-r"><path d="M225 216c0-13-8-19-15-19s-14 6-13 19l4 58c1 9 21 9 22 0z" fill="#243C63"/>
<g class="fa fa-r"><path d="M223 268c-1-9-21-9-22 0l3 62c0 6 17 6 17 0z" fill="#243C63"/><rect x="203" y="325" width="18" height="9" rx="4" fill="#fff"/>
<path d="M221 336c-1-3-17-3-18 0l-1 12c0 9 5 13 10 13s10-4 10-13z" fill="#D6A071"/>
<rect x="196" y="338" width="32" height="54" rx="7.5" fill="#0B2B4A"/><rect x="199.2" y="342" width="25.6" height="43" rx="4.5" fill="#BFE4FB"/><rect x="203.5" y="349" width="17" height="4.6" rx="2.3" fill="#fff"/><rect x="203.5" y="357" width="11" height="4.6" rx="2.3" fill="#fff"/>
<ellipse cx="200" cy="362" rx="5" ry="9" fill="#D6A071"/>
</g></g>
<g class="o-badge"><circle cx="246" cy="42" r="13.5" fill="#F0476A" stroke="#fff" stroke-width="3.2"/><text x="246" y="46.8" text-anchor="middle" font-family="Archivo,sans-serif" font-size="12.5" font-weight="700" fill="#fff">9+</text></g>
</g></g>

<g class="lnk"><rect x="290" y="222" width="172" height="38" rx="19" fill="#fff"/><g transform="translate(302 231) scale(.82)" fill="none" stroke="#2D9CDB" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/></g><text x="330" y="246" font-family="Archivo,sans-serif" font-size="14" font-weight="600" fill="#14263F">About my business</text></g>
</svg>'''

ADS = ['pupwise', 'neckreset-ugc', 'ovrn-broll', 'callixe', 'flowing', 'ovrn-ugc', 'neckreset-product', 'ovrn-gift', 'oros', 'skoda']
TILES = ''.join(f'<li class="tile" data-v="assets/ads/{a}-loop.mp4"><button type="button" data-id="{a}" aria-label="Watch example ad {i + 1}"><img src="assets/ads/{a}.webp" alt="" width="540" height="960" loading="lazy" decoding="async"><span class="play">Watch</span></button></li>' for i, a in enumerate(ADS))

WAVE = lambda c: f'<div class="wave" aria-hidden="true"><svg viewBox="0 0 1440 140" preserveAspectRatio="none"><path class="w2" d="M0 84C260 20 470 128 760 74S1210 30 1440 88V140H0Z" fill="{c}"/><path d="M0 100C280 46 500 140 780 96S1200 60 1440 104V140H0Z" fill="{c}"/></svg></div>'

PAGE = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AdBrain: you build the business, we bring the customers</title>
<meta name="claude:search" content="Marketing website for AdBrain, a tool that makes ads for local businesses and runs them on Facebook, Instagram, TikTok and WhatsApp. A visitor watches a short motion graphics film inside a phone, scrolls through an animated story of a founder and a pink brain character, tries a daily limit slider, taps example ads to watch them in a small player, and reads about the CA$500 free trial and FAQs. Sky blue, cream and navy landing page with wide bold headings.">
<meta name="description" content="You build the business, AdBrain brings the customers. It makes your ads and runs them on Facebook, Instagram, TikTok and WhatsApp. Start with a free trial worth CA$500. You pay $0 for it.">
<meta name="theme-color" content="#8FD2F6">
<meta property="og:type" content="website">
<meta property="og:title" content="AdBrain: you build the business, we bring the customers">
<meta property="og:description" content="Ads for local businesses, made and run for you. Customers message you on WhatsApp.">
<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/icon-180.png">
<link rel="preload" href="assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/archivo-latin-wdth-italic.woff2" as="font" type="font/woff2" crossorigin>
<style>
@@CSS@@
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="top" id="bar" data-theme="light">
  <a class="logo" href="#top" aria-label="AdBrain, back to top"><img class="l-light" src="assets/img/logo-on-light.png" alt="AdBrain" width="935" height="390"><img class="l-dark" src="assets/img/logo-on-dark.png" alt="" width="935" height="390"></a>
  <nav class="pillnav" aria-label="Sections"><a href="#how">How it works</a><a href="#ads">Example ads</a><a href="#pricing">Pricing</a><a href="#faq">FAQs</a></nav>
  <div class="top-act"><a class="signin" href="{SIGNIN}">Sign in</a><a class="btn btn-top" href="{START}">Start free {ARROW}</a><button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="menu" aria-label="Menu"><i></i></button></div>
</header>
<nav class="menu" id="menu" aria-label="Menu" hidden>
  <a href="#how">How it works</a><a href="#ads">Example ads</a><a href="#pricing">Pricing</a><a href="#faq">FAQs</a><a href="{SIGNIN}">Sign in</a>
  <a class="btn btn-navy" href="{START}">Start my free trial {ARROW}</a>
</nav>
<div class="menu-shade" id="menu-shade" hidden></div>

<main id="main">

<!-- 1. HERO: the whole product in one picture -->
<section class="hero" id="top" data-head="light">
  <div class="hero-word" aria-hidden="true"><span>your</span><span>ads.</span></div>
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="chip"><i></i>Ads for local businesses</p>
      <h1 class="h h1"><span>You build the business.</span><em>We bring the customers.</em></h1>
      <p class="lead">Tell AdBrain about your business. It makes your ads, runs them on Facebook, Instagram, TikTok and WhatsApp, and brings customers to you. You do not need to know any ads manager.</p>
      <p class="hint" aria-hidden="true">Write about your business here <svg viewBox="0 0 54 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5c16-2 30 6 33 28"/><path d="M27 25l9 9 8-10"/></svg></p>
      <a class="linkbar" href="{START}" aria-label="Tell AdBrain about your business and start your free trial">
        <span class="lb-ico">{PENCIL}</span>
        <span class="lb-text" aria-hidden="true"><span class="lb-clip"><span id="typed">We sell healthy dog treats</span><i class="caret"></i></span></span>
        <span class="lb-go">Make my ad {ARROW}</span>
      </a>
      <p class="fine"><b>Free trial worth CA$500.</b> You pay $0 to start. <a href="#pricing">See what you get</a></p>
    </div>
    <div class="hero-art live c1 c2" id="hero-art" aria-hidden="true">
      {brain('h', 'hero-m')}
      <svg class="spark s1" viewBox="-12 -12 24 24"><path d="{STAR}" fill="currentColor"/></svg>
      <svg class="spark s2" viewBox="-12 -12 24 24"><path d="{STAR}" fill="currentColor"/></svg>
      <svg class="spark s3" viewBox="-12 -12 24 24"><path d="{STAR}" fill="currentColor"/></svg>
      <div class="phone">
        <div class="ph-in">
          <div class="ph-top"><img class="ph-av" src="assets/img/favicon.png" alt="" width="64" height="64"><span class="ph-name"><b>AdBrain</b><small>Sponsored</small></span><span class="ph-dots"></span></div>
          <div class="ph-media"><video id="hero-vid" muted playsinline loop preload="metadata" poster="assets/film/adbrain-film-poster.webp" src="assets/film/adbrain-film.mp4"></video></div>
          <div class="ph-cta"><span>Free trial<br>worth CA$500</span><b>Start now</b></div>
        </div>
      </div>
      <div class="float h-live"><i></i><span>Live on Facebook, Instagram, TikTok and WhatsApp</span></div>
      <div class="float bubble h-b1">{CHAT}<span>Hi, I saw your ad. Is this available today?</span></div>
      <div class="float bubble h-b2">{CHAT}<span>Can I order two?</span></div>
    </div>
  </div>
  {WAVE('#FBF6EE')}
</section>

<!-- 2. CONTROL: one object, three short labels -->
<section class="control" id="control" data-head="light">
  <div class="wrap control-grid">
    <div class="ctl-copy rv">
      <p class="eyebrow">You are the boss</p>
      <h2 class="h h2">You stay <em>in control.</em></h2>
      <p class="sub">AdBrain does the work. You make the decisions. Nothing is spent until you say yes.</p>
      <a class="btn btn-navy" href="#how">See how it works {ARROW}</a>
    </div>
    <div class="panel-wrap rv d1">
      <div class="ring" aria-hidden="true"><svg viewBox="0 0 120 120"><defs><path id="rp" d="M60 60m-50 0a50 50 0 1 1 100 0a50 50 0 1 1-100 0"/></defs><text font-family="Archivo,sans-serif" font-size="10.5" font-weight="600" fill="#14263F"><textPath href="#rp" textLength="306" lengthAdjust="spacing">WORTH CA$500 · YOU PAY $0 ·</textPath></text></svg><b>free<br>trial</b></div>
      <div class="panel rv" id="panel">
        <div class="p-ad"><img src="assets/ads/pupwise.webp" alt="Example ad waiting for approval" loading="lazy" width="540" height="960"><span>Ad 2 of 3</span></div>
        <div class="p-row"><label for="limit">Daily limit</label>
          <span class="p-amt"><button type="button" class="p-step" id="lim-dn" aria-label="Lower the daily limit">−</button><output id="lim-out" for="limit">$20</output><button type="button" class="p-step" id="lim-up" aria-label="Raise the daily limit">+</button></span></div>
        <input class="p-range" id="limit" type="range" min="5" max="100" step="5" value="20" aria-describedby="lim-week">
        <p class="p-week" id="lim-week">About <b id="lim-wk">$140</b> for 7 days. Change it any time.</p>
        <div class="p-row"><span class="p-state" id="p-state">Paused</span><button type="button" class="p-sw" id="p-sw" role="switch" aria-checked="false" aria-label="Ad is live"></button></div>
        <button type="button" class="p-btn" id="p-btn">Approve and go live</button>
        <p class="p-try" aria-hidden="true">Try it. This is a demo.</p>
      </div>
    </div>
    <ol class="callouts">
      <li class="rv d1"><small>01</small><b>You approve every ad</b><span>Nothing goes live without your yes.</span></li>
      <li class="rv d2"><small>02</small><b>You set the daily limit</b><span>Raise it, lower it or pause from your phone at any time.</span></li>
      <li class="rv d3"><small>03</small><b>Your page, your money</b><span>Ad money goes straight to the platforms. AdBrain takes no cut.</span></li>
    </ol>
  </div>
  {WAVE('#0669C8')}
</section>

<!-- 3. THE STORY: scroll to watch it happen -->
<section class="story" id="how" data-head="dark" data-step="4">
  <div class="stage">
    <div class="wrap stage-in">
      <div class="st-head">
        <p class="eyebrow">How it works</p>
        <h2 class="h h2 two">Tell us once.<em>We do the rest.</em></h2>
      </div>
      <div class="st-scene">{SCENE}</div>
      <ol class="steps">
        <li><span class="n" aria-hidden="true">01</span><h3>Shared</h3><p>Tell AdBrain about your business in a few lines: what you sell, where, and your offer.</p></li>
        <li><span class="n" aria-hidden="true">02</span><h3>Made</h3><p>AdBrain writes and designs three ads for you in about a minute.</p></li>
        <li><span class="n" aria-hidden="true">03</span><h3>Approved</h3><p>You pick the one you like and set a daily limit. Nothing runs without your yes.</p></li>
        <li><span class="n" aria-hidden="true">04</span><h3>Live</h3><p>Your ad runs on Facebook, Instagram, TikTok and WhatsApp. Customers tap it and message you.</p></li>
      </ol>
      <div class="prog" aria-hidden="true">
        <div class="cnt"><b id="st-num">04</b> <span>/ 04</span></div>
        <div class="track"><i class="fill" id="st-fill"></i><ol><li class="on"><span>Shared</span></li><li class="on"><span>Made</span></li><li class="on"><span>Approved</span></li><li class="on"><span>Live</span></li></ol></div>
      </div>
    </div>
  </div>
  {WAVE('#FFFFFF')}
</section>

<!-- 4. EXAMPLE ADS -->
<section class="ads" id="ads" data-head="light">
  <div class="wrap ads-head">
    <p class="eyebrow rv">Example ads</p>
    <h2 class="h h2 rv">Ads that <em>stop the scroll.</em></h2>
    <p class="sub rv d1">Sized for Facebook, Instagram, TikTok and WhatsApp. Tap any ad to watch it.</p>
  </div>
  <div class="rail" id="rail" tabindex="0" aria-label="Example ads"><ul class="rail-track">{TILES}</ul></div>
  <p class="ads-note wrap">These example ads were made by <a href="{EYY}" target="_blank" rel="noopener">eyyditors.com {EXT}</a></p>
</section>

<!-- 5. PRICING -->
<section class="pricing" id="pricing" data-head="light">
  <div class="wrap">
    <div class="pr-head">
      <p class="eyebrow rv">Pricing</p>
      <h2 class="h h2 rv">See it work <em>before you pay.</em></h2>
      <p class="sub rv d1">You start with a trial. If it works for your business, you pick a plan and keep going.</p>
    </div>
    <div class="offer rv">
      <div class="offer-copy">
        <h3 class="offer-h">Free trial <em>worth CA$500.</em></h3>
        <p>We do CA$500 worth of work for you: your ads made and your first campaigns run. It starts with a consultation call.</p>
      </div>
      <div class="offer-pay">
        <span class="offer-lab">You pay</span>
        <p class="offer-num" aria-label="0 dollars, instead of 500 Canadian dollars"><s>CA$500</s><b>$0</b></p>
        <a class="btn btn-white" href="{START}">Start my free trial {ARROW}</a>
      </div>
    </div>
    <ol class="pr-steps">
      <li class="rv"><span class="pr-top"><small>1</small><i>$0</i></span><b>Talk to us</b><p>A consultation call. We learn about your business and plan your first ads.</p></li>
      <li class="rv d1"><span class="pr-top"><small>2</small><i>$0</i></span><b>Try it</b><p>We make your ads and run your first campaigns. That is the CA$500 of work, and it is on us.</p></li>
      <li class="rv d2"><span class="pr-top"><small>3</small><i class="alt">Your choice</i></span><b>Like it? Pick a plan</b><p>Keep going on a plan that fits your budget. If not, you stop there and owe nothing.</p></li>
    </ol>
    <p class="pr-note rv">CA$500 is the value of the work AdBrain does in your trial. It is not a charge. Ad spend is separate: you set the amount and pay it straight to the platforms.</p>
  </div>
</section>

<!-- 6. FAQ -->
<section class="faq" id="faq" data-head="light">
  <div class="wrap faq-grid">
    <div class="rv">
      <p class="eyebrow">Questions</p>
      <h2 class="h h2">Before <em>you start.</em></h2>
    </div>
    <div class="qa rv d1">
      <details open><summary>Do I have to pay CA$500?<i></i></summary><p>No. CA$500 is the value of the work we do for you in the trial. You pay $0 for it.</p></details>
      <details><summary>What do I get in the trial?<i></i></summary><p>A consultation call, then your ads made and your first campaigns run. Ad spend is separate.</p></details>
      <details><summary>What happens after the trial?<i></i></summary><p>If you like the results, you pick a plan and keep going. If not, you stop there.</p></details>
      <details><summary>Do I need to know how to run ads?<i></i></summary><p>No. AdBrain sets up your campaigns on Facebook, Instagram, TikTok and WhatsApp for you. You only need your own ad accounts, and we help you with those.</p></details>
      <details><summary>When does my ad money start getting spent?<i></i></summary><p>Only after you approve an ad and choose to go live. Every campaign is created paused, with the daily limit you set.</p></details>
      <details><summary>Do you take a cut of my ad money?<i></i></summary><p>No. Your ad spend goes straight to the platforms from your own ad account.</p></details>
      <details><summary>Can you promise customers?<i></i></summary><p>No. That is why you start with a trial: you see what your ads bring before you pay for a plan.</p></details>
    </div>
  </div>
</section>

<!-- 7. CLOSING CARD -->
<section class="close" data-head="light">
  <div class="wrap">
    <div class="cta rv">
      <div class="cta-copy">
        <p class="eyebrow">Free trial worth CA$500</p>
        <h2 class="h h2">Ready for <em>more customers?</em></h2>
        <p>It starts with a consultation call. You pay $0, and nothing runs until you approve it.</p>
        <a class="btn btn-white" href="{START}">Start my free trial {ARROW}</a>
      </div>
      <div class="cta-art" aria-hidden="true">
        <div class="cta-ph"><img src="assets/ads/neckreset-ugc.webp" alt="" loading="lazy" width="540" height="960"></div>
        {brain('c', 'cta-m')}
      </div>
    </div>
  </div>
</section>

</main>

<footer class="foot" data-head="dark">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <a class="logo" href="#top" aria-label="AdBrain, back to top"><img src="assets/img/logo-on-dark.png" alt="AdBrain" width="935" height="390" loading="lazy"></a>
        <p class="tagline">You build the business. We bring the customers.</p>
      </div>
      <div><h3>Explore</h3><ul><li><a href="#how">How it works</a></li><li><a href="#ads">Example ads</a></li><li><a href="#pricing">Pricing</a></li><li><a href="#faq">FAQs</a></li></ul></div>
      <div><h3>Start</h3><ul><li><a href="{START}">Start my free trial</a></li><li><a href="{SIGNIN}">Sign in</a></li></ul></div>
      <div><h3>Legal</h3><ul><li><a href="{LEGAL}/privacy">Privacy</a></li><li><a href="{LEGAL}/terms">Terms</a></li><li><a href="{LEGAL}/data-deletion">Data deletion</a></li></ul></div>
    </div>
    <div class="foot-base"><span>© 2026 AdBrain</span><a href="#top">Back to top ↑</a></div>
  </div>
  <div class="foot-word" aria-hidden="true">adbrain</div>
</footer>

<div class="viewer" id="viewer" hidden>
  <div class="v-card" role="dialog" aria-modal="true" aria-label="Example ad">
    <video id="v-video" playsinline controls preload="none"></video>
    <button type="button" class="v-x" id="v-x" aria-label="Close"></button>
    <a class="v-by" href="{EYY}" target="_blank" rel="noopener">Made by <b>eyyditors.com</b> {EXT}</a>
  </div>
</div>

<div class="dock" id="dock"><a class="btn btn-navy" href="{START}">Start my free trial {ARROW}</a></div>

<script>
@@JS@@
</script>
</body>
</html>
'''

html = PAGE.replace('@@CSS@@', (HERE / 'style.css').read_text()).replace('@@JS@@', (HERE / 'app.js').read_text())
html = re.sub(r'assets/(img|fonts|ads|film)/', ASSET + r'assets/\1/', html)
OUT.write_text(html)
print('wrote', OUT, len(html), 'bytes')
