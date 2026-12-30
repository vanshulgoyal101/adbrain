# Stabilise and grade

Handheld phone B-roll becomes usable when the shake is removed, a gentle move is added on purpose, and every shot of a section shares one look.

## Stabilising

### 1. Track

For each frame, measure the shift against the previous frame (phase correlation on 640x360 grey frames is enough for most handheld shots; add rotation from feature matching when the camera rolls). Summing the shifts gives the camera path.

### 2. Choose a mode per shot

| Mode | What it does | Use for |
|---|---|---|
| `smooth` | replaces the path with a Gaussian-smoothed path. Sigma 20 to 25 frames at 30 fps | walking shots, pans, slides: the move stays, the jitter goes |
| `lock` | removes all motion | shots that should look like a tripod: signs, screens, end shots |

### 3. Warp with a planned zoom

- Correct each frame with an affine warp (`cv2.warpAffine`, cubic) that applies the difference between the real path and the target path.
- Add the shot's own slow zoom on top: 1.00 to 1.03 for small moves, up to 1.06 for emphasis, 1.0 to 1.0 for locked end shots.
- Work out the **zoom needed** to hide the empty borders the correction creates, and print it. If a shot needs more than about 1.15, drop the shot.
- Use reflected borders as a safety net for a stray pixel row. They are not a substitute for enough zoom.

### 4. Speed changes

- Slow a shot by sampling source frames at a fractional step and blending neighbours (`cv2.addWeighted`) when the speed is below 1.
- An end shot was slowed to about a third (115 source frames over 335 output frames) to hold on a sign under the outro text.

### 5. Measure again

Run `scripts/shot_quality.py` on the stabilised test shot. A shot that still reads as shaky is left out. One entrance shot was dropped for this reason even though the reference reel had it.

### Shot entry in the edit list

```python
S('J03', '2386', t0=1.1, bar=52, beats=1, mode='smooth', zoom=(1.0, 1.04), grade='blue', sigma=20, nf=84)
# id, source clip, start in source, start bar, length, stabiliser mode, zoom from-to, look, smoothing, frame count override
```

## Grading

### One look per location

Name a look for each place or light, not for each shot.

| Look | Where | White balance multipliers (R, G, B) |
|---|---|---|
| `cream` | warm office and desk areas | 1.060, 1.000, 0.965 |
| `cream2` | warmer reference footage brought into line | 1.10, 1.00, 0.945 |
| `blue` | robot cells, cool industrial light | cooler balance, slightly lifted blacks |
| `dark` | neon sign and outro shots | no vignette, deep blacks |

Each look is: white balance, a gentle contrast curve, a saturation trim, a vignette, and a sharpen of about 0.30.

### Process

1. Pull one frame from every area of the location.
2. Apply the candidate look and build a before and after sheet: raw on the left, graded on the right, labelled.
3. Look at the sheets. Adjust the multipliers in small steps (the `cream` green channel moved from 0.985 to 1.000 after one look).
4. Render six test shots through stabiliser and grade, and measure them.
5. Only then render the full edit list.

### Rules

- Grade into the mezzanine folder once. Do not grade on every render.
- A clip that cannot be graded to match its neighbours is dropped.
- For upscaled presenter footage, do not grade at all unless asked. Keep the original colours.
- Convert HDR to SDR before any grade (`footage-prep`, section 2).

## Extras

- **Sharpness for full-frame shots.** Prepare sources at 1440p and scale down to 1080p in the scene.
- **Flicker in a recorded background.** Smooth it over time or replace it with a still plate.
- **Reflections of the camera operator.** Drop the shot. Do not try to paint it out.
- **Crop for privacy.** A simulation close-up was cropped because the window title showed a customer's site name.
