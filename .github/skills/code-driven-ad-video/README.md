# Code-driven ad video kit

A vertical ad film made entirely in code: clay-style 3D in Blender driven from Python, an original score and sound effects synthesised with numpy, and a post pass that adds camera drift, grain and a concept label before encoding. Use it with [code-driven-ad-video](SKILL.md) when no image or video generator is reachable, or when every frame must be deterministic and re-renderable.

The example is a real 18.25 s prospect mockup ("Table for two": two enzyme characters eat a dirty plate clean, then an end card) with the brand name replaced by `Brand Name`. It was rendered, measured and delivered; see [the incident record](https://github.com/vanshulgoyal101/skills/blob/d0fb4318433818ab2696158ecf4b1f47890652b9/incidents/procedural-ad-render-pipeline.md) for what broke on the way.

## Files

| File | What it does |
| --- | --- |
| [example/scene.py](example/scene.py) | Procedural clay materials, lathe-profile characters with a `pose()` rig, heightfield food with signed-distance bites, extruded letters |
| [example/film.py](example/film.py) | Timing table, camera shots, acting, render settings and the three render modes (`still`, `ani`, `seq`) |
| [example/audio.py](example/audio.py) | Music and every sound effect synthesised at 48 kHz, two buses, room reverb, writes the mix |
| [example/post.py](example/post.py) | Per-shot push-in at 24 fps from 12 fps drawings, film grain, burned-in "Unofficial concept" label, ffmpeg encode |

Not included: the font (Bagel Fat One, OFL, from `google/fonts` at `ofl/bagelfatone/BagelFatOne-Regular.ttf`) and the rendered `mix.wav`. Paths in the scripts assume `/home/user/film` with frames in `fr/`; change them for your machine.

## Environment that worked

```bash
uv venv -q -p 3.11 v
uv pip install -q -p v/bin/python bpy==4.5.* pillow "numpy==1.26.4" "scipy<1.14"
# post.py runs outside the Blender venv: opencv-python-headless, numpy, pillow, ffmpeg on PATH
```

- `bpy` wheels exist for Python 3.11 (about 370 MB) and 3.13 (about 430 MB). `pip install bpy` worked in a sandbox where image and video generator sites were blocked.
- Pin numpy 1.26.4 and scipy below 1.14 inside the Blender venv. Newer builds stopped rendering partway; mixing OpenCV into the same venv raised `numpy.core.multiarray failed to import`.
- Cycles on CPU, 2 fixed threads per process (the run later dropped to 1 for stability), two processes in parallel (`xargs -P2`) on a 4-core, 15 GB machine.

## Pipeline

1. **Story and timing first.** A beat table in seconds (`T_POUR`, `T_PRO`, `T_AMY`, `T_LICK`, `T_END`, `T_LOGO`) drives acting, letters, camera and sound, so picture and audio share one clock.
2. **Stills.** `python film.py still <spp> <res%> 1.0,3.5,7.2` renders chosen moments to `st/`. Assemble a contact sheet with ffmpeg and look at it before any sequence render. Fix framing, mouths, eyes, text size and end-card layout here.
3. **Animatic.** `python film.py ani <start>` renders every 4th frame at 25% size and 4 samples to `an/` to judge motion cheaply.
4. **Final frames.** `python film.py seq <a> <b> 8` renders frames `a..b-1` to `fr/` at 8 samples. Split the range across processes.
5. **Sound.** `python audio.py` writes the mix; then normalise:

   ```bash
   ffmpeg -i mix0.wav -af "highpass=f=35,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000" mix.wav
   ```

6. **Post and encode.** `python post.py out.mp4`. `python post.py out.mp4 12,40,90` skips the encode and writes only those post-processed frames to `st/` for checking.
7. **Measure.** `ffprobe`, the playbook's `validate_export.py`, `pacing_report.py --profile ad`, and `ffmpeg -af ebur128`. A person listens; the model cannot hear.

## Techniques worth reusing

- **Animate on twos.** 219 drawings at 12 fps, exported at 24 fps. `post.py` writes each drawing twice with the push-in advanced half a frame, so motion stays smooth while render cost halves.
- **Clay look.** Principled BSDF with subsurface, two noise textures (scale and 9× scale) driving colour mottle and bump; the noise mapping is jittered every 2 frames so the surface "boils" like stop motion. Three area lights, depth of field at f/1.1, view transform `Khronos PBR Neutral` (AgX looked worse), exposure −0.12, OpenImageDenoise.
- **Acting.** Characters from lathe profiles with squash and stretch, blinks on independent timers, chew cycles and an overshoot "pop" ease, `1 + 2.4(x−1)^3 + 1.4(x−1)^2`. Letters pop in one by one with a wood tick each.
- **Incremental render.** For each frame, project every object's bounding box to the screen and hash its world matrix (plus sampled vertex heights for deforming food). Render only the union of boxes that changed, using `use_border` + `use_crop_to_border`, and paste the crop into the previous frame through a 26 px feathered mask. Any camera change forces a full frame. Most frames render a small region.
- **Write frames atomically.** Save to `NNNN.png.t`, then `os.replace` to the final name, so a killed render never leaves a half-written PNG that a resumed run trusts.
- **Synth audio.** Karplus–Strong plucks and bass, a kazoo-like reed lead with vibrato, brush noise, wood ticks per letter, pitched pops, band-passed whooshes, chomps, lick squeaks, a plate ding and a burp, all placed on the same beat table; a 0.5 s noise impulse response for room; no licensing questions.
- **Post.** Push-in restarts at each shot boundary; 5 pre-blurred grain frames cycled; the label sits at y = 150–210 px; borders use `BORDER_REFLECT` (replicate smeared the edges during zoom). Encode `libx264 -crf 17 -preset medium -pix_fmt yuv420p` with bt709 tags, AAC 224 kbps at 48 kHz, `-movflags +faststart`.

## Result and what the checks said

1080×1920, 24 fps, 18.25 s, about 19 MB. Audio −14.6 LUFS integrated, −1.5 dBTP. The export passed every Instagram Reels check (container, ratio, duration, codec, pixel format, constant frame rate, AAC); 1440×2560 is the recommended size, 1080×1920 accepted. The pacing report warned: first clear change at 1.17 s against a 1.0 s target, no cut in the first 3 s, 3 shots averaging 6.08 s. Fix those first on the next film. Final frames took roughly 20–55 minutes depending on parallelism; the encode took 37 s.
