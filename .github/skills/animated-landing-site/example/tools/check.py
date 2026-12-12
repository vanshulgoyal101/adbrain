#!/usr/bin/env python3
"""Checks a built site in a real browser (Playwright driving the installed Chrome).
Usage: python3 check.py [url] [folder for screenshots]
       default url http://127.0.0.1:8795/index.html (start serve.py first), default folder ./shots

What it checks:
  1. Nothing sticks out of the screen sideways, at 11 screen sizes and at every section.
  2. No console errors, no page errors.
  3. Phone behaviour with touch emulation: menu, bottom button, swipe row, story steps, slider buttons.
  4. The ad player opens, plays with sound, stays smaller than the screen and closes.
  5. Reduced motion: the film is paused and the page still works.
  6. The page without scripts still shows every section.
It also saves screenshots to look at. Looking at them is part of the check: a page can pass every number and still look wrong.

The selectors below are the ones of the example site. Change them if the page uses other names."""
import sys, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8795/index.html'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'shots'
os.makedirs(OUT, exist_ok=True)
# SwiftShader draws without a GPU. The autoplay flag lets muted and unmuted video start in a headless test.
ARGS = ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
SIZES = [(320, 568, True), (360, 740, True), (390, 844, True), (430, 932, True), (700, 900, True), (768, 1024, True),
         (900, 700, False), (1024, 768, False), (1366, 600, False), (1440, 900, False), (1920, 1080, False)]
SECTIONS = [None, '#control', '#how', '#ads', '#pricing', '#faq', '.cta', '.foot']
# every visible element whose box leaves the screen sideways. Rows that are meant to scroll or bleed are skipped.
SCAN = """() => { const w = document.documentElement.clientWidth, out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.rail, .hero-word, .foot-word, .wave, svg')) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.right > w + 1.5 || r.left < -1.5) out.push(el.tagName + '.' + (el.className || '').toString().slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  } return out.slice(0, 10); }"""
IGNORE = ('SPAN.',)   # the typed sentence in the hero bar is clipped on purpose

def page(b, w, h, touch=False, dpr=1, reduce=False, js=True):
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=touch, is_mobile=touch,
                      reduced_motion='reduce' if reduce else 'no-preference', java_script_enabled=js)
    p = c.new_page(); p.errs = []
    p.on('console', lambda m: p.errs.append(m.text[:160]) if m.type == 'error' else None)
    p.on('pageerror', lambda e: p.errs.append(str(e)[:160]))
    p.goto(URL, wait_until='load'); p.wait_for_timeout(900); return p

problems = 0
def bad(*a):
    global problems; problems += 1; print('PROBLEM', *a)

with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=ARGS)

    # 1 and 2: overflow and errors at every size and section; 4: player box at every size
    for w, h, t in SIZES:
        p = page(b, w, h, touch=t)
        for sel in SECTIONS:
            if sel and not p.query_selector(sel): continue
            if sel: p.evaluate("s => document.querySelector(s).scrollIntoView()", sel)
            p.wait_for_timeout(300)
            r = [x for x in p.evaluate(SCAN) if not x.startswith(IGNORE)]
            sw = p.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            if r or sw > 1: bad(w, h, sel, 'overflow', sw, r[:4])
        if p.query_selector('.tile button'):
            p.evaluate("document.querySelector('#ads').scrollIntoView()"); p.wait_for_timeout(300)
            p.evaluate("document.querySelector('.tile button').click()"); p.wait_for_timeout(1200)
            c = p.evaluate("(() => { const c = document.querySelector('.v-card').getBoundingClientRect(), x = document.querySelector('#v-x').getBoundingClientRect(), v = document.querySelector('#v-video'); return [c.left, c.top, c.right, c.bottom, x.right, x.top, v.paused, v.muted].map(n => typeof n === 'number' ? Math.round(n) : n) })()")
            fits = c[0] >= 8 and c[1] >= 8 and c[2] <= w - 8 and c[3] <= h - 8 and c[4] <= w and c[5] >= 0
            share = round((c[2] - c[0]) * (c[3] - c[1]) / (w * h) * 100)
            if not fits or share > 70 or c[6] or c[7]: bad(w, h, 'player', c, 'covers', share, '%')
            p.keyboard.press('Escape'); p.wait_for_timeout(500)
            if not p.evaluate("document.querySelector('#viewer').hidden"): bad(w, h, 'player did not close')
        if p.errs: bad(w, h, 'errors', p.errs[:3])
        p.context.close()
    print('sizes checked:', len(SIZES))

    # 3: a phone, with touch
    p = page(b, 390, 844, touch=True, dpr=2)
    p.screenshot(path=f'{OUT}/phone-hero.png')
    if p.query_selector('#menu-btn'):
        p.click('#menu-btn'); p.wait_for_timeout(800); p.screenshot(path=f'{OUT}/phone-menu.png')
        if not p.evaluate("document.querySelector('#menu').classList.contains('open')"): bad('menu did not open')
        p.click('#menu a[href="#pricing"]'); p.wait_for_timeout(1800)
        if not p.evaluate("document.querySelector('#menu').hidden"): bad('menu stayed open after a link')
        if abs(p.evaluate("document.querySelector('#pricing').getBoundingClientRect().top")) > 60: bad('menu link did not reach its section')
        p.screenshot(path=f'{OUT}/phone-pricing.png')
        if not p.evaluate("document.querySelector('#dock').classList.contains('show')"): bad('bottom button missing in the middle of the page')
    if p.query_selector('#rail'):
        p.evaluate("document.querySelector('#ads').scrollIntoView({behavior:'instant'})"); p.wait_for_timeout(2600); p.screenshot(path=f'{OUT}/phone-ads.png')
        if p.evaluate("document.querySelector('#rail').classList.contains('go')"): bad('phone got the moving row instead of the swipe row')
        n = p.evaluate("[...document.querySelectorAll('.tile video')].filter(v => !v.paused).length")
        if n > 2: bad('phone plays', n, 'clips at once')
    if p.query_selector('#how'):
        p.evaluate("(f) => { const s = document.querySelector('#how'); const top = s.getBoundingClientRect().top + scrollY; scrollTo(0, top + (s.offsetHeight - document.querySelector('.stage').offsetHeight) * f) }", .58)
        p.wait_for_timeout(1800); p.screenshot(path=f'{OUT}/phone-story.png')
        if p.evaluate("document.querySelector('#how').dataset.step") != '3': bad('story step at 58% is not 3')
        if p.evaluate("document.querySelector('#dock').classList.contains('show')"): bad('bottom button covers the story')
        p.evaluate("document.querySelectorAll('.track li')[3].click()"); p.wait_for_timeout(1800)
        if p.evaluate("document.querySelector('#how').dataset.step") != '4': bad('story dot 4 did not jump to step 4')
    if p.query_selector('#lim-up'):
        p.evaluate("document.querySelector('.panel-wrap').scrollIntoView({behavior:'instant',block:'center'})"); p.wait_for_timeout(3400)
        box = p.evaluate("(() => { const r = document.querySelector('#lim-up').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })()")
        if min(box) < 40: bad('slider button smaller than 40 px on touch', box)
        before = p.evaluate("document.querySelector('#limit').value"); p.tap('#lim-up'); p.wait_for_timeout(500)
        if p.evaluate("document.querySelector('#limit').value") == before: bad('slider button did nothing')
        p.screenshot(path=f'{OUT}/phone-panel.png')
    p.evaluate('scrollTo(0, document.body.scrollHeight)'); p.wait_for_timeout(900); p.screenshot(path=f'{OUT}/phone-footer.png')
    if p.query_selector('#dock') and p.evaluate("document.querySelector('#dock').classList.contains('show')"): bad('bottom button shown at the footer')
    if p.errs: bad('phone errors', p.errs[:3])
    p.context.close()

    # desktop pictures
    p = page(b, 1440, 900); p.screenshot(path=f'{OUT}/desktop-hero.png')
    for i, sel in enumerate(SECTIONS[1:]):
        if not p.query_selector(sel): continue
        p.evaluate("s => document.querySelector(s).scrollIntoView()", sel); p.wait_for_timeout(1500); p.screenshot(path=f'{OUT}/desktop-{i + 1}.png')
    if p.query_selector('#rail') and not p.evaluate("document.querySelector('#rail').classList.contains('go')"): bad('desktop row is not moving')
    p.context.close()

    # 5: reduced motion
    p = page(b, 390, 844, touch=True, reduce=True)
    if p.query_selector('#hero-vid') and not p.evaluate("document.querySelector('#hero-vid').paused"): bad('film plays with reduced motion')
    p.screenshot(path=f'{OUT}/reduced.png', full_page=True); p.context.close()

    # 6: no scripts
    p = page(b, 1440, 900, js=False)
    # scripts are off inside the page, so only take the picture and look at it
    p.screenshot(path=f'{OUT}/noscript.png', full_page=True); p.context.close()
    b.close()

print('problems:', problems)
sys.exit(1 if problems else 0)
