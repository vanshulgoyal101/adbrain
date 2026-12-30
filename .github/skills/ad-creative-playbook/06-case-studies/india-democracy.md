# Canvas explainer: style analysis, stage rebuild and recap

A 14 minute documentary-style explainer built on one top-down stadium canvas. Work done: a frame-by-frame style analysis of part 1, a vector rebuild of the stage for part 2, and a 30 s recap. December 2026.

The full build kit (every position and matrix) is kept in the project's own documents. This file keeps what another job can reuse.

## Source video

3840x2160, 30 fps, H.264 High, BT.709, about 31.7 Mbps, AAC stereo 48 kHz, 847.9 s (14:08). Voice-over of about 1,900 words, about 135 words a minute.

## How it was analysed

- First pass through a web player at 1080p: one frame every 4 s (about 210 frames), close-ups of 20 key designs, bursts on transitions. Colours and fonts were read by eye and pixel sampling, timestamps to about 2 s.
- Second pass from the downloaded 4K file: exact colours, the look matrix, the vignette, camera scales, the dot grid.
- Large files could not come through the file connector (limit about 10 MB). They were downloaded only after the owner allowed the file host for the workspace.

## Canvas zones

Centre strip: the thesis. Field: "how it works" explainers. Boundary ring: 23 period names. Track: the timeline, one segment per period. Part 1 filled 10 segments. Thirteen were left for part 2 and teased near the end.

## Running order of part 1

| Time | Content |
|---|---|
| 0:00 to 1:45 | thesis with highlighter bars, zoom out to four question callouts, first explainers on the field, whip to the first period |
| 1:45 to 2:01 | title sequence on black, three cards of about 4 s |
| 2:01 to 12:26 | periods along the track, with jumps to the field for flow diagrams and tilted 3D views for emphasis |
| 12:26 to 13:29 | the year dial slides past the empty periods while questions appear |
| 13:29 to 14:08 | pull back and rotate to the full canvas, a question card, a "stay tuned" card |

## Colours measured from 4K

| Use | Hex |
|---|---|
| Track | `#F74E00` |
| Field, light and dark stripe | `#516C20`, `#465E15` |
| Background and dots | `#05132B`, `#222D43` |
| Component navy | `#051A3A` |
| Cream | `#FEF7EC` |
| Period tag orange, orange label | `#FFB318`, `#FEB216` |
| Blue label, teal label | `#2171ED`, `#009EC4` |
| End card | `#FFF8ED` |

Values read earlier from the 1080p stream differed (for example track `#F44503`, navy `#0A1230`). Measure from the file.

## Look and vignette

- Raw artwork colours are flatter than the video. A 3x4 RGB matrix fitted on 8 flat colours maps raw to video with an error under 1.5 levels:

```
[ 1.1681, -0.1620, -0.0191,  0.0096]
[ 0.1820,  0.7009,  0.1135, -0.0007]
[-0.2720,  0.1085,  1.1538, -0.0087]
```
  out = M[:, :3] x in + M[:, 3], on sRGB values from 0 to 1, then clipped.
- Vignette: gain = exp(0.20 r^2 - 1.07 r^4), r = distance from frame centre divided by the half diagonal. About 0.42 at the extreme corner. Off on the full reveal and the end card.
- Order: render, apply the look to the whole frame, composite content, apply the vignette.

## Camera scales (canvas points per 4K pixel)

Full canvas 2.18. Wide explainer view 0.326. Standard track and field scenes 0.141. Close diagrams 0.096. Thesis close-up 0.116. Track scenes rotate the camera so each segment reads upright, about 10 degrees more per segment.

## Stage rebuild

- Source: an Illustrator file, PDF compatible, one artboard of 7179.72 x 5752.3 pt, 30 MB.
- `pdftocairo -svg` gives a 23 MB SVG in about 14 s. Headless Chrome renders it correctly at 10x and 22x zoom. One PDF renderer failed at high zoom on a gradient size limit.
- 63 low resolution raster floodlight posts (about 67 ppi, 84 percent opacity) were replaced by vector posts from one fitted template. Overlap with the originals: 96 percent.
- 53 raster roof panels are soft by design and only seen in wide shots. Turning their masked groups into plain images speeds up rendering.
- Background colour and a square dot grid (spacing 127.67 pt, radius 6.9 pt) were added far beyond the artboard, as part of the world.
- Render: about 5 s per frame before optimising. Big images in tiles of 2400 px with a 600 s screenshot timeout.

## Placing part 1 on the new stage

- The stage in the video is the same artwork at a uniform scale with no rotation (axes agree within 0.2 percent).
- Each finished block was cut from the last 4K hold frame of its scene with the vignette removed, and registered to the master to within 1 to 3 px. 125 pieces in 21 tiles with a manifest of matrices.
- Kept only what is still there in the final wide frame. Overlays (period tags, the sources tag, temporary cards) were dropped.
- Check: rebuilt frames differ from the real ones by about 5 levels on average.
- Limit: blocks are as sharp as the video showed them (0.141 pt per pixel). Zooming closer softens them unless the original assets arrive.
- One block straddles two periods, so part 2 content starts to its right.

## Recap

30 s, 4K at 30 fps, plus a 1080p preview and the music alone. Original music at 120 BPM with a hit on every cut. Flow: the stage, the thesis, the system view, one fast stop per period, the full canvas and the closing question, then a landing on the first empty period with a "PART 2" stamp and a 1.5 s hold. Captions are the video's own on-screen words. Only the title cards and two short lines were written by the editor.

## Needed before editing part 2

Voice-over and script; the earlier music and SFX or stems; the font files (the embedded subset lacks some capitals); the title mono font name; the logo; the icon set; B-roll and screenshots with sources; the export spec.

## Lessons

- Get the file. A stream is not enough for exact work.
- Fit the look and the vignette. Do not judge them by eye.
- Rebuild raster parts as vector before zooming.
- Save the build kit in a durable place. The working folder can reset.
