---
name: code-render-pipeline
description: "How an AI editor turns a plan into video frames with code: the HTML engine (pages filmed in headless Chrome) and the Python engine (OpenCV and Pillow compositing), with chunked rendering, stills-first checks and fast re-renders. Use it when building or debugging the renderer, choosing an engine for a job, speeding up renders, or changing one scene of a finished video."
---

# Render pipeline

There is no timeline editor. The video is described as data and drawn frame by frame. Two engines were used. Pick by what fills most of the frame.

| Engine | Best for | Used on |
|---|---|---|
| **HTML engine**: a web page that can draw any moment, filmed in headless Chrome | type, layout, vector graphics, CSS motion, motion graphics films, captions over footage | brand films, promo film, presenter reels, talking-head ads, text sprites |
| **Python engine**: OpenCV and Pillow drawing into a frame buffer | heavy footage work: stabilising, grading, cross-fades, cards with live video, per-pixel effects | voice-over ad, brand explainer, lab tour |

They combine well: render premium text as transparent PNG sprites in Chrome, then composite those in Python.

Details: `references/html-engine.md` and `references/python-engine.md`. Script: `scripts/render_html_frames.py`. Starter page: `templates/film-starter.html`.

## The shape of a job on disk

```
job/
  in/            source files, never edited
  mez/           prepared footage (SDR, constant frame rate, graded), or JPEG frame folders
  cfg/           ad config as JSON: cuts, word times, captions, B-roll plan, graphics, cues
  page/ or edit/ the page (HTML engine) or scene scripts (Python engine)
  audio/         voice, music, sfx stems, mix
  chunks/        one MP4 per scene or per time slice
  stills/        check frames and contact sheets
  out/           versioned deliveries
  notes.md       edit notes
```

Keep the config separate from the renderer. One renderer, many ads.

## The loop

1. **Plan as data.** Times come from the word timings, not from guesses.
2. **Stills.** Draw 4 to 6 frames at the busiest moments at full size. Look at them. Fix overflow, overlaps, anything cut by the frame edge or sitting in the unsafe zone.
3. **Chunks.** Render one chunk per scene (or per 3 to 4 s slice). Same size, frame rate and encoder settings for every chunk. Write to a temporary name and rename only when the encoder exits cleanly.
4. **Join without re-encoding.** `ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart video.mp4`
5. **Mux the audio.** `ffmpeg -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -af apad -c:a aac -b:a 256k -shortest -movflags +faststart final.mp4`
6. **Check the final file**, not the chunks: contact sheet from the delivered MP4.

## Changing a finished video

- Find the chunk whose time range holds the change. Chunk k of a film cut into 3.3 s slices covers k x 3.3 to (k + 1) x 3.3 seconds.
- Edit, draw stills of the changed moments, look, render only those chunks, join again.
- A change of offer text on the last scene of a 20 s film took about a quarter of a minute.
- If a word or number also appears elsewhere (page, poster, other cut), list every place and change them in the same round.

## Encoder settings

| Use | Setting |
|---|---|
| Delivery | `-c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r FPS -movflags +faststart` |
| Higher bitrate on request | CRF 12. One 1080p explainer went from 118 MB to 218 MB, about 5.7 to 10.9 Mbps |
| Chunks | the same as delivery, so the join can copy |
| Web copy | 540x960, CRF 25, preset slow, no audio. About 820 KB for 20 s |
| Poster frame | one frame as WebP, quality 80 |
| Audio | AAC 48 kHz stereo, 192 to 256 kbps |

## Speed rules (two CPU cores, no GPU)

- Look at stills first, encode once. Never render a full film to find a typo.
- Seek with `-ss` before `-i` when pulling check frames.
- Draw layers that do not change once and reuse them: backgrounds, scrims, static cards.
- Do wide blurs and glows at quarter size and scale up.
- Keep full-size frames as 8-bit arrays and use OpenCV operations (`addWeighted`, `warpAffine`, `LUT`), not floating point maths on whole frames.
- Send raw frames to ffmpeg as `rgb24`. For pages, send JPEG screenshots (quality 92) to ffmpeg as MJPEG.
- Render chunks in parallel, one process per core.
- Motion blur by sub-frame sampling costs 4 to 8 renders per frame. Use it for short reels where it shows, not by default.
- Heavy vector art in Chrome can take 5 s a frame. Turn masked groups into plain images, render big images in tiles of about 2400 px, and give screenshots a long timeout.

## Fonts

- Install fonts as files (for example from the `@fontsource` packages) because the render machine often cannot reach font CDNs.
- Wait for fonts before the first frame: `document.fonts.ready`, and `document.fonts.load('700 40px Inter')` for each weight used.
- Check that the font has every glyph needed: the rupee sign, quotes, lining figures.
- For scripts that need shaping (Devanagari and others) in Pillow, check that Raqm support is present. If not, render that text in Chrome.

## Preview tools worth having

- `render_all sN`: render one scene.
- `preview sN t1 t2 ...`: a sheet of stills from one scene.
- A test mode that prints which plan entry is active at each time, to catch a wrong B-roll on a timecode.
- `scripts/contact_sheet.sh` on the final file.

## Failure notes

- A workspace reset destroyed helper scripts and models twice. Source files survived in the upload folder. Keep rebuild files (page template, config builder, audio builder, prep script, render script) small and saved outside the working folder.
- After a rebuild, small details differ (exact B-roll moments, regenerated voice timing). Tell the client the edit was rebuilt, not patched.
