# HTML engine: a page that can draw any moment

A film is a web page. Every motion is a CSS animation with an absolute start time. A `seek(t)` function sets every animation clock to `t`, so any frame can be drawn on demand. Headless Chrome screenshots each frame and ffmpeg encodes them.

Starter: `templates/film-starter.html`. Filming: `scripts/render_html_frames.py`.

## Contents
1. Why a page
2. Canvas and setup
3. Scenes
4. Motion building blocks
5. Seeking
6. Footage inside the page
7. Captions inside the page
8. Filming
9. Motion blur
10. Design rules for this kind of film

## 1. Why a page

- It uses the brand's real fonts, colours and vector art, so it matches the website and the posts exactly.
- Text changes are text edits.
- Any frame can be checked as a still before rendering.
- One scene can be filmed again without touching the others.

## 2. Canvas and setup

- Fix `html`, `body` and the film box to the frame size (1080x1920, 720x1280, 1920x1080) with `overflow:hidden`.
- Device scale 1 for the final size. Render at the real target size instead of scaling a small render up: a film re-rendered at 1080p has truly sharp type.
- Load fonts from local files.
- Serve the folder locally while working (`python3 -m http.server 8794 --bind 127.0.0.1`) or open it as a file with Chrome's `--allow-file-access-from-files` flag.
- `page.html#play` runs in real time for a quick look.

## 3. Scenes

```html
<div class="sc in milk" style="--at:3s">     <!-- this scene slides in at 3.0 s -->
  <div class="x" style="--xt:6.3s">          <!-- its content drifts up when the next scene arrives at 6.3 s -->
    ... elements, each with its own start time ...
  </div>
</div>
```

- `.sc` fills the frame. Background colours are classes that alternate between scenes.
- `.sc.in` slides up from below over 0.78 s with `cubic-bezier(.72,0,.16,1)`, starting at `--at`. The first scene has no `in`.
- The outgoing content moves up 170 px at the same moment (`--xt` equals the next scene's `--at`). Together they read as one push.
- A shaped edge on the incoming scene (a wave drawn as SVG on its top edge) makes the wipe feel designed.
- Scenes stack in document order. Later scenes cover earlier ones.
- For a loop, the last element is a copy of the first background sliding in, so the last frame matches the first. For social export, trim that tail and end on the logo scene.

## 4. Motion building blocks

```css
.a   {animation-fill-mode:both; animation-delay:var(--d)}
.pop {animation-name:pop;  animation-duration:.72s; animation-timing-function:cubic-bezier(.3,1.55,.5,1)}  /* scale .25 to 1 with overshoot */
.rise{animation-name:rise; animation-duration:.85s; animation-timing-function:cubic-bezier(.16,.84,.22,1)} /* up 80px and fade in */
.fade{animation-name:fade; animation-duration:.5s}
```

```html
<div class="h a rise" style="top:930px;font-size:112px;--d:1.7s">Ads feel <em>hard?</em></div>
```

- `animation-fill-mode:both` keeps an element invisible before its start and in place after its end.
- `--d` is in absolute film seconds, so the whole timeline can be read off the markup.
- General easing: `cubic-bezier(.2,.7,.2,1)`.
- Idle motion: float 9 px up and down forever (3.3 s, alternate). Give neighbours a negative delay so they are out of phase.
- **One transform per element.** An element that is placed, tilted, floating and popping in is built as nested boxes, each with one job. Two animations on the same element's `transform` overwrite each other.

```html
<div class="abs" style="left:54px;top:286px;rotate:-5deg">   <!-- place and tilt (static) -->
  <div class="fl">                                            <!-- float (loop) -->
    <div class="card a pop" style="--d:.25s">...</div>        <!-- entrance (once) -->
  </div>
</div>
```

Pieces that were built this way: a cursor that travels in, presses (scales to 0.82 for a moment) and leaves, with the button answering with a press and a ripple ring; a progress ring (SVG circle whose `stroke-dashoffset` runs from its length to 0); cards fanning out from a point; a slider and a switch that turns green when pressed; a label that swaps by cross-fading two stacked spans.

## 5. Seeking

```js
function seek(t) {
  document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; });
  tick(t);   // everything that is not a CSS animation: typing, counters, video frames, captions
}
```

This only works if **all** motion is CSS animation or is driven from `tick(t)`. No CSS transitions, no `setTimeout`, no free-running `requestAnimationFrame`.

`tick(t)` examples: typing shows the first n characters of a sentence between two times and blinks a caret; a counter shows `round(target * ease((t - t0) / d))`.

## 6. Footage inside the page

Video elements cannot be seeked frame-accurately while filming. Use image sequences instead.

1. Extract the needed part of each clip to a JPEG folder at the film's frame rate and size:
   `ffmpeg -ss START -i clip.mov -frames:v N -vf "fps=30,scale=1080:1920:flags=lanczos,format=yuvj420p" -q:v 3 b/name/%03d.jpg`
   (add the HDR chain from `footage-prep` in front when the clip is HDR; `setpts=2*PTS` for half speed).
2. In `tick(t)`, work out which clip and which frame number belong to time `t`, load that image, draw it to a canvas, and resolve a promise when it has loaded. The filming script awaits `seek`.
3. The plan lists B-roll as data: `{a: 6.80, b: 8.68, clip: "w0544", n: 120, o: 20}` meaning start time, end time, clip folder, frames available, frame offset.
4. A talking-head track is the same: a frame folder plus a keep list of source ranges with a zoom value for each (see `speech-and-timing`).

## 7. Captions inside the page

- Captions are built as groups of lines from the word timing data. Each group shows from its first word's time until the next group starts. Each word appears at its own start time.
- Measure text after fonts load and scale down any line wider than the safe width. One ad scaled big keyword lines to fit 950 px of a 1080 px frame.
- Big keyword line style used on a product ad: 132 px, line height 1, letter spacing -0.04em, slightly wide (`font-stretch:106%`), no wrapping.

## 8. Filming

- For each frame `i`: `seek(i / fps)`, take a JPEG screenshot at quality 92, write it to ffmpeg's standard input.
- ffmpeg reads `image2pipe` as MJPEG and encodes H.264: `-c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30`.
- Cut the film into chunks. A 19.8 s film was cut into six chunks of 3.3 s (99 frames each). On two cores without a GPU one 720x1280 chunk took about 7 s.
- All chunks share size, frame rate and encoder settings, which lets the concat step copy without encoding again.

## 9. Motion blur

For fast pushes and whip moves, render 4 to 8 sub-frame samples per frame across the shutter time and average them (`--samples 6 --shutter 0.5` in the script). It gives real motion blur on type and shapes. It multiplies render time, so use it on short reels and on transition frames.

## 10. Design rules for this kind of film

- One idea per scene, about 3.3 s a scene for a fast promo.
- Each scene: a small label ("Step 2"), one visual event, one big line with one emphasised word.
- The big line arrives after the visual has started, not before.
- End on the logo, the headline and the offer, in that order, with the music's biggest hit on the logo.
- Words and numbers shown in the film must match the page, the post and the ad copy.
