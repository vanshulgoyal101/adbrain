# 12. Testing

Nothing is called done until it has passed the script checks and the screenshots have been looked at.

## Contents
1. Setup
2. What `check.py` verifies
3. The overflow scan
4. Screen sizes
5. Looking at screenshots
6. Testing things that follow a video
7. Testing the story
8. Known false alarms
9. Checklist before delivery

---

## 1. Setup

- Playwright for Python driving the installed Chrome: `p.chromium.launch(channel='chrome', args=ARGS)`.
- Launch flags for a machine without a GPU:
  ```python
  ARGS = ['--autoplay-policy=no-user-gesture-required',   # lets video start in a headless test
          '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
  ```
- A phone is emulated with `has_touch=True, is_mobile=True, device_scale_factor=2`. Reduced motion with `reduced_motion='reduce'`. No scripts with `java_script_enabled=False`.
- Serve the site with `example/tools/serve.py <folder> 8795` (it supports video seeking). Local servers stop between work sessions; start them again before testing.
- Collect console errors and page errors on every page object and treat any as a failure.

Run: `python3 example/tools/check.py http://127.0.0.1:8795/index.html shots`. It prints `problems: 0` and exits 0 when clean.

## 2. What `check.py` verifies

1. **Overflow** at 11 screen sizes, at the top and at each section.
2. **Errors**: none in the console.
3. **Phone behaviour** at 390×844 with touch:
   - menu opens, closes after a link, and the link reaches its section
   - bottom button is shown in the middle of the page, hidden during the story and at the footer
   - example row is a swipe row (no moving row), with at most two clips playing
   - story is on step 3 at 58% of its length, and dot 4 jumps to step 4
   - slider buttons are at least 40px and change the value
4. **Player** at every size: fits inside the screen with 8px to spare, covers no more than 70% of it, plays, is not muted, closes with Esc.
5. **Desktop**: the row is moving.
6. **Reduced motion**: the film is paused.
7. **No scripts**: a full-page screenshot to look at.

Screenshots are saved for phone (hero, menu, pricing, ads, story, panel, footer), desktop (each section), reduced motion and no scripts.

When the page gains a new interactive part, add a check for it in the same round.

## 3. The overflow scan

```js
() => { const w = document.documentElement.clientWidth, out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.rail, .hero-word, .foot-word, .wave, svg')) continue;      // meant to bleed or scroll
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.right > w + 1.5 || r.left < -1.5) out.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  } return out.slice(0, 10); }
```

It names the exact element that sticks out, which `scrollWidth > clientWidth` alone cannot do. Both are checked: the scan finds the culprit, the scroll width confirms the page really scrolls sideways.

## 4. Screen sizes

| Size | Stands for |
|---|---|
| 320×568 | smallest phone still in use |
| 360×740, 390×844, 430×932 | common phones |
| 700×900 | just under the phone breakpoint |
| 768×1024 | tablet upright |
| 900×700 | first width with the desktop layout, and short |
| 1024×768 | tablet sideways, small laptop |
| 1366×600 | short laptop screen (the pinned story must fit) |
| 1440×900 | common laptop |
| 1920×1080 | desktop |

Most mistakes show at 320, at 900 to 1024 (floats leaving their column) and at 1366×600 (stage too tall).

## 5. Looking at screenshots

Numbers do not see ugliness. After each round open the screenshots, or put several side by side on one sheet:

```python
from PIL import Image
def sheet(names, out, h=700):
    ims = [Image.open(n) for n in names]; ims = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in ims]
    s = Image.new('RGB', (sum(i.width for i in ims) + 8 * (len(ims) - 1), h), (60, 60, 70)); x = 0
    for i in ims: s.paste(i.convert('RGB'), (x, 0)); x += i.width + 8
    s.save(out)
```

Look for: text over text, a heading that breaks badly, a float covering something, uneven spacing, a picture cropped at a face, a button that wraps, contrast on gradients, anything touching a line or an edge that should have air.

Take a screenshot of a single element when a small part matters: `page.query_selector('.ring').screenshot(path=…)`.

Wait before the shot: 900ms after load, 300 to 500ms after a scroll, 1.5 to 2.5s after anything animated.

## 6. Testing things that follow a video

The hero's side pieces depend on `video.currentTime`. To test them, set the clock and look:

```python
pg.evaluate("(() => { const v = document.querySelector('#hero-vid'); v.pause(); v.currentTime = 15.8 })()")
pg.wait_for_timeout(900); pg.screenshot(path='hero-late.png')
```

This needs a server that answers Range requests. With the plain Python server the video cannot seek and the time stays 0. Check several moments: before typing, during typing, while thinking, after going live, after each bubble.

## 7. Testing the story

Jump to a fraction of the story's length and read the attribute:

```python
JUMP = "(f) => { const s = document.querySelector('#how'); const top = s.getBoundingClientRect().top + scrollY; scrollTo(0, top + (s.offsetHeight - document.querySelector('.stage').offsetHeight) * f) }"
for f in (.1, .35, .6, .9):
    pg.evaluate(JUMP, f); pg.wait_for_timeout(2200); pg.query_selector('.st-scene').screenshot(path=f'step-{f}.png')
```

Check all four poses on desktop and on a phone, and at 1366×600 and 844×390 (a phone held sideways, where the story should fall back to the plain list).

## 8. Known false alarms

- The typed sentence in the hero bar reports as overflowing: it is clipped on purpose. The scan result that starts with `SPAN.` is ignored.
- With reduced motion, the film's request can be reported as failed because the browser cancels a download it does not need. That is not an error of the page.
- Headless Chrome may log refused connections to its own update servers. They have nothing to do with the page; the page itself makes no outside requests.

## 9. Checklist before delivery

- [ ] `python3 build/build.py` ran after the last edit
- [ ] the inlined script parses
- [ ] words check passed (file 11)
- [ ] every referenced file exists, including files whose path the script builds
- [ ] `check.py` prints `problems: 0`
- [ ] screenshots looked at: phone and desktop, every section
- [ ] the film was filmed again if any words in it changed
- [ ] links go where they should (constants at the top of `build.py`)
- [ ] the published preview is the same build as the zip
