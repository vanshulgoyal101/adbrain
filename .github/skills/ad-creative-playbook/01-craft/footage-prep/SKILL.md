---
name: footage-prep
description: "How to prepare source footage and photos before editing: probing, HDR to SDR conversion, frame rate fixes, frame extraction, AI upscaling and face restoration, clean background plates, cut-outs, and choosing usable B-roll by measurement. Use it whenever raw clips arrive, when footage looks washed out or soft, when a low resolution AI clip must reach 1080p or 4K, or when many B-roll clips need sorting."
---

# Footage prep

Bad input cannot be edited into a good ad. Fix it here, once, and write the result to a mezzanine folder that the renderer reads.

Stabilising and grading: `references/stabilise-and-grade.md`.

## 1. Probe everything

`scripts/probe_media.sh in/*` prints size, frame rate, pixel format, colour transfer, rotation and audio. Act on what it says:

| Finding | Action |
|---|---|
| `color_transfer` is `arib-std-b67` or `smpte2084` | HDR. Convert first (section 2) |
| `r_frame_rate` differs from `avg_frame_rate` | variable frame rate. Force a constant rate (`fps=30`) on extraction |
| Rotation side data | let ffmpeg auto-rotate, then check the frame size |
| 24 fps talking footage | edit at 24. Do not convert to 30 |
| Below 720 px wide | plan an upscale (section 4) |
| Audio at 44.1 kHz | resample to 48 kHz for video work |

## 2. HDR phone footage to normal colour

iPhone HDR clips look grey or blown out in an SDR edit unless tone mapped. This chain gave correct colour:

```
zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,eq=gamma=1.10:saturation=0.90
```

- Use `scripts/hdr_to_sdr.sh IN OUT.mp4 1080:1920`, or put the chain in front of `scale` when extracting frames.
- Clips that are not HDR get only `eq=saturation=0.95`, so they sit with the converted ones.
- Compare one converted frame with the phone's own display of the clip before batch converting.

## 3. Extract what the edit needs

Extract only the ranges in the plan, at the film's frame rate and size.

```bash
# talking part: N frames from a start frame, as JPEGs
ffmpeg -ss SS -i talk.mov -frames:v N -vf "$TM,format=yuvj420p" -q:v 3 -start_number F t1/%04d.jpg

# B-roll: 110 frames from 0.5 s, vertical, constant 30 fps
ffmpeg -ss 0.5 -i broll.mov -frames:v 110 -vf "fps=30,$TM,scale=1080:1920:flags=lanczos,format=yuvj420p" -r 30 -q:v 3 b/name/%03d.jpg

# half speed B-roll
... -vf "setpts=2*PTS,$TM,scale=1080:1920:flags=lanczos" ...

# landscape lesson clip cropped to vertical, with a light sharpen
... -vf "fps=30,crop=518:920:760:16,scale=540:960:flags=lanczos,unsharp=5:5:0.5" ...
```

Use Lanczos for scaling. Extract split-screen tiles at their own size (540x960 for half tiles) instead of scaling full frames in the page.

## 4. Upscale and restore faces

For low resolution sources (AI presenter clips arrive near 480x848).

| Step | Tool that worked | Notes |
|---|---|---|
| Upscale each frame 4x | SPAN x4 (ClearReality x4, ONNX) | then scale down to the target size |
| Restore the face | GFPGAN 1.4, blended at 80 percent | smooth the face alignment over time, or the face jitters |
| Finish | light film grain | hides the plastic look and helps the encoder |

- GPEN gave more skin texture but flickered from frame to frame. It was dropped.
- Cost on two CPU cores: about 4 s per frame. A 4K pass on a 30 s clip took about 1.5 hours. Upscale only the frames that reach the screen. If the presenter is covered by B-roll for 70 percent of the film, do not upscale those frames.
- Keep the colours exactly as they are. The client's words: "the colours are right, keep them".
- Tell the client the extra detail is made by AI.
- Where AI models cannot run, the fallback is Lanczos scaling with a light unsharp mask. It will not add detail. Say so.
- Do 4K last, after the edit is approved at 1080p.

## 5. Clean background plate

To resize and move a speaker around the frame, a clean copy of the background is needed.

- With a locked camera and a plain wall, build the plate from the per-pixel median over frames where the speaker moves, then paint the area the speaker never leaves from the surrounding wall.
- Composite: plate everywhere, speaker cut by a soft mask. Scale and shift the speaker freely. Ease every move. There must be no visible seam.
- Typical framings: smaller and lower when graphics sit on top, shifted right when text sits on the left, full size for direct address.

## 6. Cut-outs

- People and products: a matting model (`rembg`, or the `isnet-general-use` model) on a 4x upscaled still, then face restore.
- Check edges at full size on a large screen. Hair and fingers fail first.
- Workers cut from a client's outro clip came out clean enough for a 3D parallax outro, with a note asking the client to check the edges.

## 7. Voice and music separation

When a source video already has music under the voice and pauses must be cut, separate the stems, cut the voice, and lay the music back as one continuous piece. A vocal model (UVR MDX-Net "Voc FT") gave the voice. An instrumental model ("Inst HQ 3") gave cleaner music. Tell the client it was done and ask for a listen.

## 8. Sort B-roll by measurement

With dozens of clips (82 on one job), do not trust thumbnails.

1. **Contact sheets.** Four frames per clip at 8, 36, 64 and 92 percent of its length, labelled with clip name and time, tiled 4x6.
2. **Scores.** `scripts/shot_quality.py clip.mov` for every clip. Sharpness under 60 is soft. Shake over 1.2 is shaky. 0.7 to 1.2 needs stabilising.
3. **Catalogue.** For each clip: place or section, subject, usable ranges, verdict.
4. **Drop** clips with reflections, blur, a person who should not be in frame, or shake that survives stabilising. Not every clip must be used: 37 of 82 made the cut on one tour, 21 of 23 photos on one ad.
5. **Match section to place.** Each section of the film uses footage from its own location.

## 9. Small fixes

- Still photos used as shots: add a slow zoom. Do not drop stills into the middle of moving live action as full-frame shots. Put them in a small card instead.
- Crop window titles, tool names and customer names out of screen recordings.
- Use a mix of different people in B-roll, not one person again and again.
- Use B-roll where the speaker looks away from the camera.
- When one person in the B-roll must go (the client asked for one clip to be replaced), replace the clip in the plan and rebuild only those chunks.
