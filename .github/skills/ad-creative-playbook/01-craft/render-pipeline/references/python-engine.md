# Python engine: drawing frames with OpenCV and Pillow

Use this engine when footage does most of the work: stabilised and graded shots, cross-fades, live video inside cards, tracked overlays. Each scene is a function that draws one frame for a time `t`. Frames are piped to ffmpeg as raw video.

## Files

| File | Job |
|---|---|
| `lib.py` | palette, easing, text sprites, compositing helpers, shot reader, background, cards |
| `scenes_a.py`, `scenes_b.py` | one function per scene: `s1()`, `s2()` ... each returns a duration and a `draw(frame, t)` |
| `audio.py` | builds the voice track, music, SFX and the mix from the same timing data |
| `render_all.py` | `render_all.py s3` renders one scene to `out/s3.mp4` |
| `preview.py` | `preview.py s3 1.0 4.5 9.0` writes a sheet of stills from scene 3 |

Back up a script before patching it (`lib.bak.py`). Keep the previous delivery's scene files (`out_v1/`).

## Easing and envelopes

```python
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eo3(t):  t = clamp(t); return 1 - (1 - t) ** 3                     # ease out, for entrances
def eo5(t):  t = clamp(t); return 1 - (1 - t) ** 5                     # stronger ease out
def eio3(t): t = clamp(t); return 4*t*t*t if t < 0.5 else 1 - (-2*t + 2) ** 3 / 2   # ease in and out, for moves and fades
def sm5(p):  p = clamp(p); return p*p*p*(p*(p*6 - 15) + 10)            # smootherstep, for long smooth camera moves
def prog(t, start, dur): return clamp((t - start) / dur)

def vis(t, t_in, t_out, d_in=0.55, d_out=0.4):
    """opacity of an element that fades in at t_in and is gone at t_out"""
    if t <= t_in or t >= t_out: return 0.0
    return min(eo3((t - t_in) / d_in), 1 - eio3((t - (t_out - d_out)) / d_out))
```

- Entrance of a text line: opacity from `vis`, plus a rise of about 14 px that eases out.
- Lines of a block start 0.08 s apart.
- Cross-fade between two shots: 0.6 s with `eio3`.
- Smooth transitions in an ad: 0.8 s with `sm5`. The derivative of `sm5` gives the speed, which drives directional blur if wanted.

## Text

- Use variable fonts and set the weight axis: Montserrat at weight 200 for large titles, 300 for subtitles and captions, 500 for small tracked labels.
- Render each text string once into an RGBA sprite and cache it. Composite sprites with an opacity and an offset.
- For the finest type, or for scripts Pillow cannot shape, render sprites in Chrome as transparent PNGs and load those.
- Check glyph coverage before rendering (rupee sign, curly quotes). Use lining figures for prices.

## Shots

A `Shot` wraps a prepared clip from the mezzanine folder:

```python
A = Shot("IMG_2464.mp4", t0=0.15, show_from=2.7, show_to=7.7, size=(1920, 1080), zoom=(1.0, 1.06))
frame = A.frame(t)      # decodes forward, applies the slow zoom for time t
A.release()             # free the decoder when the shot is over
```

- Clips are graded once into the mezzanine folder, not on every render.
- Every shot carries a slow zoom, for example 1.0 to 1.06 across its time, or 1.07 to 1.0 to pull back.
- For full-frame shots, prepare the mezzanine at 1440p and scale down in the scene. It stays sharper than a 1080p mezzanine.
- Still photos used as shots also get a slow zoom.

## Background, cards and scrims

Brand background for a premium explainer (1920x1080):

- base colour near black `rgb(3,7,14)`
- two soft elliptical glows in a brand blue `rgb(8,54,96)`: a large one upper right, a smaller one lower left, blurred heavily (draw at quarter size, blur, scale up)
- a fine grid: lines every 96 px in a pale blue at alpha 8 of 255
- a vignette of about 30 percent from 0.45 of the radius outward
- a touch of noise so gradients do not band

Card with footage: cover-fit crop, rounded corners (radius 28), a soft dark shadow offset down and blurred, and a thin glowing outline in the accent colour.

Standard layout for an explainer scene: text column starting at x = 96, one main card of 1056x594 at (768, 228).

Scrim for titles over full-frame footage: a gradient that darkens the bottom (from about y = 520 downward, up to 86 percent) and slightly darkens the top (to 35 percent). Build it once.

## Scene skeleton

```python
def s1():
    DUR = 13.0
    A = Shot("wide.mp4", 0.15, 2.7, 7.7, (1920, 1080), zoom=(1.0, 1.06))
    title = text("Laser-Based Scanning", 96, 200, WHITE)       # size 96, weight 200
    sub   = text("Capturing Real-World Geometry", 31, 300, ICE)
    def draw(f, t):
        ...                                                     # logo reveal, then footage with scrim
        o = vis(t, 4.0, 12.3, 0.8, 0.5)
        if o > 0:
            k = eo3(prog(t, 4.0, 0.9))
            fill_rect(f, LX, 792, 72 * k, 2, CYAN, o)           # a thin accent line that grows to 72 px
            put_in(f, title, LX - 6, 812, t, 4.1, 12.3)
            put_in(f, sub,   LX,     930, t, 4.4, 12.3)
        return f
    return DUR, draw
```

## Writing frames

- Open one ffmpeg process per scene: raw video in, H.264 out. Write each frame's bytes to its standard input.
- Pipe frames as `rgb24`.
- Render scenes in parallel, one process per core, then join with the concat demuxer and `-c copy`.
- Mux the audio mix last.

## Speed

- Keep frames as `uint8`. Blend with `cv2.addWeighted`. Warp with `cv2.warpAffine`.
- Precompute anything static: background, scrim, card shadows, sprites.
- Blur at quarter size.
- Release decoders as soon as a shot ends.
- Preview with stills. Encode a scene once it looks right.

## Fixes learned

- **Flicker in a background behind a point cloud recording**: smooth the background over time, or replace it with a still plate and keep only the moving subject.
- **A blurry close-up**: replace the shot. Sharpening does not rescue it.
- **Only one camera angle approved**: keep a per-shot source list in the scene data, so a swap is a one-line change.
- **A card showing the wrong moment of a move**: shift the clip's start time in the data. Do not re-cut the footage.
- **Screenshots with internal tool names**: crop them in the card definition.
