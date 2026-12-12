# 09. The motion graphics film in the hero

A 9:16 film, 19.8 seconds, silent, looping, made in the site's own colours and type. It plays inside the phone in the hero and explains the whole product without a word of narration. It is built as a web page and filmed frame by frame, so it needs no video editor and stays editable as text.

Code: `example/film/film.py` (writes `film.html`) and `example/film/render.py`.

## Contents
1. Why a web page
2. Canvas and setup
3. Structure of a scene
4. Building blocks for motion
5. The timeline of the example film
6. Seeking: how any moment can be drawn
7. Filming it
8. Changing a finished film
9. Tying the page to the film
10. Design rules for this kind of film

---

## 1. Why a web page

- It uses the same fonts, colours, mascot and pictures as the site, so it matches exactly.
- Every motion is a CSS animation with an absolute start time. Text changes are text edits.
- Any frame can be drawn on demand, so the film can be checked as stills before any rendering.
- One scene can be filmed again without touching the others.

## 2. Canvas and setup

- Size 720×1280 (9:16). `html, body` and `#film` are fixed to that size with `overflow:hidden`.
- Fonts load from `assets/fonts` through a link in the film folder that points at the site's assets: `ln -s ../site/assets assets`.
- `film.py` takes the mascot markup from the site's `build.py` (it extracts the `brain_inner` function with a regular expression and runs it), so the mascot cannot drift between site and film.
- Small helpers return repeated markup: `cap(colour)` (the wave on top of an incoming scene), `star(x, y, size, delay, colour)`, `mascot(uid)`.
- Serve the folder locally while working: `python3 -m http.server 8794 --bind 127.0.0.1`. Open `film.html#play` to watch it run in real time.

## 3. Structure of a scene

```html
<div class="sc in milk" style="--at:3s">          <!-- scene slides in at 3.0 s -->
  CAP                                              <!-- wave shape sitting on the scene's top edge -->
  <div class="x" style="--xt:6.3s">                <!-- everything inside drifts up 170px when the next scene arrives at 6.3 s -->
    … elements, each with its own start time …
  </div>
</div>
```

- `.sc` fills the frame. Backgrounds are classes: `sky`, `milk`, `blue`, `navy`, alternating like the page sections.
- `.sc.in` slides up from below over .78s with `cubic-bezier(.72,0,.16,1)` starting at `--at`. The first scene has no `in`.
- The wave cap is a 720×140 SVG placed at `top:-139px` of the incoming scene, in the scene's colour, so the edge that wipes over the old scene is a liquid wave, the same idea as the wave dividers on the page.
- `.x` moves the old scene's content up 170px at the moment the next scene comes in (`--xt` equals the next scene's `--at`). The two movements together read as one push.
- Scenes are stacked in document order; later scenes cover earlier ones.
- The last element is a copy of the first scene's empty background sliding in at 19.02s, so the final frame matches the first and the loop has no jump.

## 4. Building blocks for motion

**Entrances.** Every animated element has class `a` and a start time as a variable:

```css
.a   {animation-fill-mode:both;animation-delay:var(--d)}
.pop {animation-name:pop; animation-duration:.72s;animation-timing-function:cubic-bezier(.3,1.55,.5,1)}   /* scale .25 to 1 with overshoot */
.rise{animation-name:rise;animation-duration:.85s;animation-timing-function:cubic-bezier(.16,.84,.22,1)}  /* up 80px and fade in */
.fade{animation-name:fade;animation-duration:.5s}
```
```html
<div class="h a rise" style="top:930px;font-size:112px;--d:1.7s">Ads feel<em>hard?</em></div>
```

`animation-fill-mode:both` keeps an element invisible before its start and in place after its end. `--d` is in absolute film seconds, so the whole timeline can be read off the markup.

**Idle motion.** `.fl` floats an element 9px up and down forever (3.3s, alternate); `.fl.f2` is a faster variant with a negative delay so neighbours are out of phase. Stars twinkle with `.st`. The mascot wiggles with `.wig`.

**One transform per element.** An element that is positioned, tilted, floating and popping in is built as nested boxes, each with one job:

```html
<div class="abs" style="left:54px;top:286px;rotate:-5deg">     <!-- place and tilt (static) -->
  <div class="fl">                                              <!-- float (loop) -->
    <div class="q shadow a pop" style="--d:.25s">…</div>        <!-- entrance (once) -->
  </div></div>
```

Two animations on the same element's `transform` would overwrite each other.

**Special pieces in the example**
- A cursor (`.cur`) that travels in, presses (scales to .82 for a moment) and leaves, with keyframe percentages for each phase. The pressed button answers with a `press` animation and a ripple ring at the same time.
- Typing: the only script-driven part. `tick(t)` writes the first n characters of the sentence between 3.95s and 5.05s and blinks a caret.
- A progress ring: an SVG circle whose `stroke-dashoffset` runs from its full length (1257) to 0.
- Cards fanning out of the mascot: `fan` animates from an offset (`--fx`, `--fy`), tiny scale and no rotation to place with a final rotation (`--r`).
- A slider that moves (`trk` scales the fill, `knob` moves the thumb) and a switch that turns green when the cursor presses it; a label that swaps by cross-fading two stacked spans.

## 5. The timeline of the example film

Six scenes of 3.3 seconds each (the first is 3.0), then a short return to the start.

| Time | Background | What appears | Big words |
|---|---|---|---|
| 0 to 3.0 | sky | a pale giant word "ads?", a chip, three worry bubbles popping in at .25, .7 and 1.15 and floating, then leaving upward at 2.35 | "Ads feel *hard?*" at 1.7 |
| 3.0 to 6.3 | cream | label "Step 1", an input bar and a button popping in at 3.7 and 3.85; the sentence types itself 3.95 to 5.05; a cursor arrives and presses the button at 5.42 | "Tell us about *your business.*" |
| 6.3 to 9.6 | blue | label "Step 2", the mascot pops in at 6.8 and wiggles, a ring fills from 7.0, stars twinkle, three ad cards fan out at 7.5, 7.65, 7.8 | "3 ads. *1 minute.*" at 8.2 |
| 9.6 to 12.9 | cream | label "Step 3", the chosen ad at 10.25, a control panel rising at 10.4, the limit slider moving at 10.7, a cursor pressing the switch at about 11.8 (it turns green and the label changes), a green tick at 12.0 | "You *approve.*" |
| 12.9 to 16.2 | blue | label "Step 4", a phone with the ad rising at 13.4, a LIVE pill at 13.8, four platform chips at 13.9 to 14.26, three chat bubbles at 14.55, 14.95, 15.35 | "Customers on *WhatsApp.*" at 14.15 |
| 16.2 to 19.02 | navy | stars, the logo at 16.8, the offer pill at 17.6 | the site's headline at 17.2 |
| 19.02 to 19.8 | sky | the first background slides back in | |

The film tells the same four steps as the story section and ends on the same headline and offer as the page.

## 6. Seeking: how any moment can be drawn

```js
function seek(t) {
  document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; });
  tick(t);
}
```

Because every motion is a CSS animation whose delay is its absolute start, setting every animation's clock to `t` draws the exact frame for time `t`. Looping animations take the same clock. The page loads paused at 0 unless the address ends with `#play`.

This only works if **all** motion is CSS animation (or driven from `tick`). No transitions, no `setTimeout`.

## 7. Filming it

**First, stills.** Draw four to six frames at the busiest moments at full size and look at them before any full render:

```python
pg.goto('http://127.0.0.1:8794/film.html'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(700)
for t in [1.9, 5.3, 8.6, 12.3, 15.9, 18.7]:
    pg.evaluate(f'seek({t})'); pg.screenshot(path=f'still-{t}.jpg', type='jpeg', quality=92)
```

Check for text that overflows, elements that overlap, anything cut by the frame edge.

**Then film** (`render.py`):
- Playwright page 720×1280, device scale 1.
- For each frame: `seek(i / 30)`, take a JPEG screenshot at quality 92, write it to ffmpeg's standard input.
- ffmpeg reads `image2pipe` as MJPEG and encodes H.264: `-c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30`.
- The film is cut into six chunks of 3.3s (99 frames each), one file per chunk, written to a temporary name and renamed when ffmpeg exits cleanly.
- On two CPU cores without a GPU one chunk takes about 7 seconds.

**Join and shrink**

```bash
printf "file 'chunks/c%d.mp4'\n" 0 1 2 3 4 5 > list.txt
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy -movflags +faststart film-9x16.mp4          # no second encode
ffmpeg -v error -y -i film-9x16.mp4 -vf scale=540:960:flags=lanczos -c:v libx264 -crf 25 -preset slow \
       -pix_fmt yuv420p -an -movflags +faststart ../site/assets/film/film.mp4                          # web copy, about 820 KB
ffmpeg -v error -y -ss 9.2 -i film-9x16.mp4 -frames:v 1 -vf scale=540:960 -c:v libwebp -quality 80 ../site/assets/film/film-poster.webp
```

All chunks share size, frame rate and encoder settings, which is what lets the concat step copy without encoding again.

## 8. Changing a finished film

1. Edit `film.py`, run it, draw stills of the changed moments, look.
2. Film only the chunks whose time range contains the change: `python3 render.py 3 4 5`. Chunk k covers `k × 3.3` to `(k + 1) × 3.3` seconds.
3. Join again and make the web copy again.
4. The poster needs a new frame only if its moment changed.

Example: changing the offer text on the last scene (16.2s onward) needs chunk 5 only and takes about a quarter of a minute.

Words and numbers that also appear on the page (offer, price, platform names, headline) must be changed in the film in the same round. List the film in the "places to update" every time a claim changes.

## 9. Tying the page to the film

The pieces around the phone on the page follow `video.currentTime` (file 07). The values in `app.js` come straight from the timeline above:

| Page reaction | Film moment | Value in `app.js` |
|---|---|---|
| The sentence types itself in the page's input bar | typing in scene 2 | from 3.95 over 1.1 s |
| Mascot wiggles, sparkles on | scene 3 | 6.8 to 9.6 |
| Live chip | LIVE pill in scene 5 | after 13.8 |
| First chat bubble | first chat in scene 5 | after 14.55 |
| Second chat bubble | third chat in scene 5 | after 15.35 |
| Everything resets | film is about to loop | at 19.3 |

Use the same sentence in both places. A plain test server cannot seek video, so this sync can only be tested with a server that answers Range requests (`example/tools/serve.py`).

## 10. Design rules for this kind of film

- **One idea per scene**, about three seconds each, five or six scenes. The film must make sense with the sound off, because it has none.
- **Start with the problem** in the visitor's own words, end with the brand, the promise and the offer.
- **Big words low in the frame**: headings 72px to 112px on the 720px canvas, in the lower third, two lines, second line in the italic accent. Nothing important within 44px of an edge.
- **Smallest text 22px** on the canvas. It will be shown about 200px wide on the page, so anything smaller is noise.
- **Reuse the site's parts**: the input bar, the panel, the phone, the mascot, the chat bubbles. The film is the page acted out.
- **Alternate backgrounds** scene by scene in the page's own order of colours.
- **Something always moves**: floats, twinkles, a cursor. No scene sits still.
- **Loop cleanly**: return to the first background before the end.
- **No audio track**. The hero video must autoplay, and autoplay requires muted video.
